"""Staff operations: shifts, licence verification and the licence watcher."""

from datetime import timedelta

from django.conf import settings
from django.db import IntegrityError, transaction
from django.utils import timezone

from apps.accounts import selectors as accounts
from apps.audit import services as audit
from apps.core.errors import DomainError
from apps.core.roles import Role
from apps.notifications import services as notifications

from .models import (
    LeaveRequest,
    LeaveStatus,
    LicenceFlag,
    LicenceVerification,
    Shift,
    StaffProfile,
    StaffType,
)


class ShiftError(DomainError):
    code = "shift_error"
    status_code = 409


_STAFF_TYPE_OF_ROLE = {
    Role.DOCTOR: StaffType.PHYSICIAN,
    Role.NURSE: StaffType.NURSE,
    Role.PHARMACIST: StaffType.PHARMACIST,
    Role.LAB_TECHNICIAN: StaffType.LAB_SCIENTIST,
}


def ensure_profile(user, role: str | None = None) -> StaffProfile | None:
    """Make sure a user of the organisation is on the staff list.

    Everyone who is invited, and everyone given a role, is staff, except patients. The
    profile starts with what the role tells us (a doctor is a physician); HR completes the
    licence details later. A clinical role upgrades a profile that was only non-clinical.
    Safe to call repeatedly. Returns None for patients.
    """
    if role == Role.PATIENT:
        return None
    wanted = _STAFF_TYPE_OF_ROLE.get(role, StaffType.NON_CLINICAL)
    profile, created = StaffProfile.objects.get_or_create(
        user=user, defaults={"staff_type": wanted, "tenant_id": user.tenant_id}
    )
    upgrade = profile.staff_type == StaffType.NON_CLINICAL and wanted != StaffType.NON_CLINICAL
    if not created and upgrade:
        profile.staff_type = wanted
        profile.save(update_fields=["staff_type", "updated_at", "updated_by"])
    return profile


def _profile_of(user) -> StaffProfile:
    profile = StaffProfile.objects.filter(user=user).first()
    if profile is None:
        raise ShiftError("You have no staff profile in this organisation.")
    return profile


def clock_in(user) -> Shift:
    profile = _profile_of(user)
    try:
        with transaction.atomic():
            return Shift.objects.create(staff=profile, started_at=timezone.now())
    except IntegrityError:
        raise ShiftError("You are already on duty.") from None


def clock_out(user) -> Shift:
    profile = _profile_of(user)
    shift = Shift.objects.filter(staff=profile, ended_at__isnull=True).first()
    if shift is None:
        raise ShiftError("You are not on duty.")
    shift.ended_at = timezone.now()
    shift.save(update_fields=["ended_at", "updated_at", "updated_by"])
    return shift


@transaction.atomic
def record_licence_verification(
    profile: StaffProfile, *, outcome: str, reference: str, verified_by
) -> StaffProfile:
    """Record a check against the council register, done by a person for now.

    No council offers an API we can call yet; this stores who checked, when and the
    register reference so it can be shown to auditors.
    """
    if outcome not in (LicenceVerification.VERIFIED, LicenceVerification.REJECTED):
        raise DomainError("Outcome must be verified or rejected.")
    if not reference.strip():
        raise DomainError("Give the register reference.", details={"reference": ["Required."]})
    profile.licence_verification = outcome
    profile.licence_verified_by = verified_by
    profile.licence_verified_at = timezone.now()
    profile.licence_verification_reference = reference.strip()
    profile.save()
    return profile


def licence_flag_for(expires_on, today) -> str:
    if expires_on is None:
        return LicenceFlag.OK
    if expires_on < today:
        return LicenceFlag.EXPIRED
    if expires_on <= today + timedelta(days=settings.LICENCE_EXPIRY_WARNING_DAYS):
        return LicenceFlag.EXPIRING
    return LicenceFlag.OK


def watch_licences() -> list[StaffProfile]:
    """Flag licences that expire soon or have expired, in the current tenant.

    Notifies HR and tenant admins once per change of flag. Returns the newly flagged
    profiles. Safe to run repeatedly.
    """
    today = timezone.localdate()
    changed = []
    for profile in StaffProfile.objects.exclude(licence_expires_on=None).select_related("user"):
        flag = licence_flag_for(profile.licence_expires_on, today)
        if flag == profile.licence_flag:
            continue
        StaffProfile.objects.filter(pk=profile.pk).update(
            licence_flag=flag, licence_flagged_at=timezone.now()
        )
        audit.record(
            action=audit.AuditAction.UPDATE,
            resource="staff.staffprofile",
            object_id=profile.pk,
            reason="licence_watcher",
            details={"licence_flag": flag},
        )
        if flag != LicenceFlag.OK:
            profile.licence_flag = flag
            changed.append(profile)
            _notify_licence(profile)
    return changed


def _notify_licence(profile: StaffProfile) -> None:
    state = "has expired" if profile.licence_flag == LicenceFlag.EXPIRED else "expires soon"
    subject = f"Licence {state}: {profile}"
    body = (
        f"The {profile.get_licensing_body_display()} licence of {profile} {state} "
        f"(expiry {profile.licence_expires_on:%d %B %Y}). Please follow up on renewal."
    )
    for email in accounts.emails_of_role_holders({Role.HR, Role.TENANT_ADMIN}):
        notifications.queue_email(
            to=email,
            subject=subject,
            body=body,
            purpose="licence_watch",
            related_object=f"staff.staffprofile:{profile.pk}",
        )


# -- leave ---------------------------------------------------------------------------

LEAVE_DECIDERS = frozenset({Role.HR, Role.TENANT_ADMIN, Role.CLINICAL_DIRECTOR})


class LeaveError(DomainError):
    code = "leave_error"
    status_code = 409


@transaction.atomic
def request_leave(user, *, leave_type, start_date, end_date, reason="") -> LeaveRequest:
    """The caller asks for time off. Dates may not overlap leave that is waiting or granted."""
    profile = ensure_profile(user)
    if profile is None:
        raise LeaveError("Patients cannot request leave.")
    if end_date < start_date:
        raise DomainError(
            "The last day cannot be before the first day.", details={"end_date": ["Too early."]}
        )
    clash = LeaveRequest.objects.filter(
        staff=profile,
        status__in=[LeaveStatus.PENDING, LeaveStatus.APPROVED],
        start_date__lte=end_date,
        end_date__gte=start_date,
    ).exists()
    if clash:
        raise LeaveError("You already have leave requested or approved on some of those days.")
    leave = LeaveRequest.objects.create(
        staff=profile,
        leave_type=leave_type,
        start_date=start_date,
        end_date=end_date,
        reason=reason.strip(),
    )
    for email in accounts.emails_of_role_holders(LEAVE_DECIDERS):
        if email != user.email:
            notifications.queue_email(
                to=email,
                subject=f"Leave request: {profile}",
                body=(
                    f"{profile} asks for {leave.get_leave_type_display().lower()} from "
                    f"{leave.start_date:%d %B %Y} to {leave.end_date:%d %B %Y} "
                    f"({leave.days} days). Open Leave in the app to decide."
                ),
                purpose="leave_requested",
                related_object=f"staff.leaverequest:{leave.pk}",
            )
    return leave


@transaction.atomic
def decide_leave(leave: LeaveRequest, *, approve: bool, decided_by, note: str = "") -> LeaveRequest:
    if leave.status != LeaveStatus.PENDING:
        raise LeaveError("Only a pending request can be decided.")
    if leave.staff.user_id == decided_by.pk:
        raise LeaveError("You cannot decide your own leave request.")
    leave.status = LeaveStatus.APPROVED if approve else LeaveStatus.REJECTED
    leave.decided_by = decided_by
    leave.decided_at = timezone.now()
    leave.decision_note = note.strip()[:500]
    leave.save()
    word = "approved" if approve else "not approved"
    if leave.staff.user.email:
        notifications.queue_email(
            to=leave.staff.user.email,
            subject=f"Your leave request was {word}",
            body=(
                f"Your {leave.get_leave_type_display().lower()} from "
                f"{leave.start_date:%d %B %Y} to {leave.end_date:%d %B %Y} was {word}."
                + (f"\n\nNote: {leave.decision_note}" if leave.decision_note else "")
            ),
            purpose="leave_decided",
            related_object=f"staff.leaverequest:{leave.pk}",
        )
    return leave


@transaction.atomic
def cancel_leave(leave: LeaveRequest, *, by) -> LeaveRequest:
    """The requester withdraws a request that is still pending, or approved leave that has
    not started."""
    if leave.staff.user_id != by.pk:
        raise LeaveError("Only the person who asked can cancel a request.")
    open_ = leave.status == LeaveStatus.PENDING or (
        leave.status == LeaveStatus.APPROVED and leave.start_date > timezone.localdate()
    )
    if not open_:
        raise LeaveError("This request can no longer be cancelled.")
    leave.status = LeaveStatus.CANCELLED
    leave.save()
    return leave
