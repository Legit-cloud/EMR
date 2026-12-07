"""Membership and approvals: the write side.

Other modules call ``authorise`` before they do a step of a covered patient's care, then ``link``
the approval to what they created. Approval codes are typed in by staff from the payer's answer:
no HMO or NHIS system is called from here.
"""

from datetime import timedelta

from django.db import transaction
from django.utils import timezone

from apps.accounts import selectors as accounts
from apps.audit import services as audit
from apps.billing import selectors as billing
from apps.core.errors import DomainError
from apps.core.payers import DEFAULT_VALIDITY_HOURS, FULL_SHARE_BP, ApprovalStep
from apps.core.roles import Role
from apps.core.tenancy import get_current_user_id
from apps.patients import selectors as patients

from . import selectors
from .models import (
    Approval,
    ApprovalStatus,
    ApprovalUse,
    Membership,
    MembershipStatus,
    Relation,
)

# Who may carry on without the payer's approval, and who may in an emergency.
OVERRIDE_ROLES = frozenset({Role.BILLING_OFFICER, Role.TENANT_ADMIN, Role.CLINICAL_DIRECTOR})
EMERGENCY_ROLES = frozenset({Role.DOCTOR, Role.NURSE})
MIN_REASON = 10


class CoverageError(DomainError):
    code = "coverage_error"
    status_code = 400


class ApprovalRequired(DomainError):
    """The payer's approval for this step has not been recorded yet."""

    code = "approval_required"
    status_code = 409


def _actor_id():
    actor = get_current_user_id()
    if actor is None:
        raise DomainError("This needs a signed-in user.")
    return actor


# -- membership --------------------------------------------------------------------


@transaction.atomic
def enrol(
    *,
    patient_id,
    insurer_id,
    member_number: str,
    plan_name: str = "",
    relation: str = Relation.PRINCIPAL,
    principal_name: str = "",
    employer: str = "",
    primary_provider: str = "",
    coverage_bp_override: int | None = None,
    effective_from=None,
    expires_on=None,
) -> Membership:
    """Record the patient's HMO or NHIS membership. It ends any membership they had."""
    member_number = member_number.strip()
    if not member_number:
        raise CoverageError("Enter the member or NHIS number.")
    if not patients.patient_exists(patient_id):
        raise CoverageError("That patient does not exist.")
    if patients.is_deceased(patient_id):
        raise CoverageError("A deceased patient cannot be enrolled.")
    terms = billing.insurer_terms(insurer_id)
    if terms is None or not terms["is_active"]:
        raise CoverageError("Choose an active HMO or NHIS payer.")
    if coverage_bp_override is not None and not 0 <= coverage_bp_override <= FULL_SHARE_BP:
        raise CoverageError("A share must be between 0% and 100%.")
    if effective_from and expires_on and expires_on < effective_from:
        raise CoverageError("The membership cannot end before it starts.")
    if relation != Relation.PRINCIPAL and not principal_name.strip():
        raise CoverageError("Name the principal member this person depends on.")
    for old in Membership.objects.filter(patient_id=patient_id).exclude(
        status=MembershipStatus.ENDED
    ):
        _end(old, "Replaced by a new enrolment.")
    return Membership.objects.create(
        patient_id=patient_id,
        insurer_id=insurer_id,
        member_number=member_number,
        plan_name=plan_name.strip(),
        relation=relation,
        principal_name=principal_name.strip(),
        employer=employer.strip(),
        primary_provider=primary_provider.strip(),
        coverage_bp_override=coverage_bp_override,
        effective_from=effective_from,
        expires_on=expires_on,
    )


def _end(membership: Membership, reason: str) -> None:
    membership.status = MembershipStatus.ENDED
    membership.ended_reason = reason[:300]
    membership.save(update_fields=["status", "ended_reason", "updated_at", "updated_by"])


@transaction.atomic
def end(membership: Membership, *, reason: str) -> Membership:
    membership = Membership.objects.select_for_update().get(pk=membership.pk)
    if membership.status == MembershipStatus.ENDED:
        raise CoverageError("This membership has already ended.")
    if not reason.strip():
        raise CoverageError("Say why the membership is ending.")
    _end(membership, reason.strip())
    return membership


@transaction.atomic
def suspend(membership: Membership, *, reason: str) -> Membership:
    membership = Membership.objects.select_for_update().get(pk=membership.pk)
    if membership.status not in (MembershipStatus.PENDING, MembershipStatus.VERIFIED):
        raise CoverageError("Only a current membership can be suspended.")
    if not reason.strip():
        raise CoverageError("Say why the membership is suspended.")
    membership.status = MembershipStatus.SUSPENDED
    membership.ended_reason = reason.strip()[:300]
    membership.save(update_fields=["status", "ended_reason", "updated_at", "updated_by"])
    return membership


@transaction.atomic
def reinstate(membership: Membership) -> Membership:
    membership = Membership.objects.select_for_update().get(pk=membership.pk)
    if membership.status != MembershipStatus.SUSPENDED:
        raise CoverageError("Only a suspended membership can be reinstated.")
    verified = membership.verified_at is not None
    membership.status = MembershipStatus.VERIFIED if verified else MembershipStatus.PENDING
    membership.ended_reason = ""
    membership.save(update_fields=["status", "ended_reason", "updated_at", "updated_by"])
    return membership


@transaction.atomic
def verify(membership: Membership, *, code: str = "", note: str = "") -> Membership:
    """The payer confirmed the member is eligible. A code is needed when the payer asks for one."""
    membership = Membership.objects.select_for_update().get(pk=membership.pk)
    if membership.status not in (MembershipStatus.PENDING, MembershipStatus.VERIFIED):
        raise CoverageError("Only a current membership can be verified.")
    code = code.strip()
    needed = ApprovalStep.ELIGIBILITY in selectors.required_steps(membership)
    if needed and not code:
        raise CoverageError("Enter the payer's eligibility code.")
    now = timezone.now()
    membership.status = MembershipStatus.VERIFIED
    membership.verified_at = now
    membership.verified_by_id = _actor_id()
    membership.save(
        update_fields=["status", "verified_at", "verified_by", "updated_at", "updated_by"]
    )
    if code:
        _approved(
            membership,
            ApprovalStep.ELIGIBILITY,
            code=code,
            valid_until=None,
            amount_limit_minor=None,
            note=note,
        )
    return membership


# -- approvals ---------------------------------------------------------------------


def _default_expiry(step: str):
    return timezone.now() + timedelta(hours=DEFAULT_VALIDITY_HOURS[step])


def _current_membership(patient_id) -> Membership:
    membership = selectors.usable_membership(patient_id)
    if membership is None:
        raise CoverageError("This patient has no current HMO or NHIS membership.")
    return membership


def _approved(membership, step, *, code, valid_until, amount_limit_minor, note) -> Approval:
    """Fill the waiting request for this step, or record a new approval."""
    code = code.strip()
    if not code:
        raise CoverageError("Enter the approval code the payer gave.")
    now = timezone.now()
    if valid_until is not None and valid_until <= now:
        raise CoverageError("That approval has already expired.")
    waiting = (
        Approval.objects.select_for_update()
        .filter(
            patient_id=membership.patient_id,
            step=step,
            status__in=[ApprovalStatus.PENDING, ApprovalStatus.EMERGENCY],
        )
        .order_by("-created_at")
        .first()
    )
    approval = waiting or Approval(
        patient_id=membership.patient_id, membership=membership, step=step
    )
    approval.status = ApprovalStatus.APPROVED
    approval.code = code
    approval.valid_until = valid_until or _default_expiry(step)
    approval.amount_limit_minor = amount_limit_minor
    approval.note = note.strip()[:500]
    approval.decided_at = now
    approval.decided_by_id = _actor_id()
    if waiting is not None and waiting.override_reason:
        approval.note = (
            approval.note + " " if approval.note else ""
        ) + "Approval after an emergency."
    approval.save()
    return approval


@transaction.atomic
def request_approval(*, patient_id, step: str, note: str = "") -> Approval:
    """Note that the payer has been asked, so the next person does not ask again."""
    membership = _current_membership(patient_id)
    if step not in ApprovalStep.values:
        raise CoverageError("Unknown step.")
    existing = selectors.approvals_for(patient_id, step=step, status=ApprovalStatus.PENDING).first()
    if existing is not None:
        return existing
    return Approval.objects.create(
        patient_id=patient_id, membership=membership, step=step, note=note.strip()[:500]
    )


@transaction.atomic
def record_approval(
    *,
    patient_id,
    step: str,
    code: str,
    valid_until=None,
    amount_limit_minor: int | None = None,
    note: str = "",
) -> Approval:
    """Record the code the payer gave for a step."""
    membership = _current_membership(patient_id)
    if step not in ApprovalStep.values:
        raise CoverageError("Unknown step.")
    if amount_limit_minor is not None and amount_limit_minor <= 0:
        raise CoverageError("The approved amount must be more than zero.")
    if step == ApprovalStep.ELIGIBILITY:
        # An eligibility code is how a membership becomes verified.
        verify(membership, code=code, note=note)
        return selectors.valid_approval(patient_id, step)
    return _approved(
        membership,
        step,
        code=code,
        valid_until=valid_until,
        amount_limit_minor=amount_limit_minor,
        note=note,
    )


@transaction.atomic
def decline(approval: Approval, *, note: str) -> Approval:
    approval = Approval.objects.select_for_update().get(pk=approval.pk)
    if approval.status not in (ApprovalStatus.PENDING, ApprovalStatus.EMERGENCY):
        raise CoverageError("Only a request that is waiting can be declined.")
    if not note.strip():
        raise CoverageError("Write down the payer's reason.")
    approval.status = ApprovalStatus.DECLINED
    approval.note = note.strip()[:500]
    approval.decided_at = timezone.now()
    approval.decided_by_id = _actor_id()
    approval.save()
    return approval


# -- the check other modules make --------------------------------------------------


def _has(patient_id, step: str) -> bool:
    return selectors.valid_approval(patient_id, step) is not None


def _missing_step(patient_id, membership: Membership, step: str, required: list[str]):
    """The first approval that is needed and not on file, in the order care follows."""
    if ApprovalStep.ELIGIBILITY in required and membership.status != MembershipStatus.VERIFIED:
        return ApprovalStep.ELIGIBILITY
    if (
        step != ApprovalStep.REFERRAL
        and ApprovalStep.REFERRAL in required
        and not _has(patient_id, ApprovalStep.REFERRAL)
    ):
        return ApprovalStep.REFERRAL
    if step in required and not _has(patient_id, step):
        return step
    return None


@transaction.atomic
def authorise(
    patient_id, step: str, *, override_reason: str = "", emergency: bool = False
) -> Approval | None:
    """Make sure the payer has approved this step before it happens.

    Returns the approval to ``link`` to what is created, or None when nothing is needed: a
    self-pay patient, or a step the payer does not ask to approve. Raises ``ApprovalRequired``
    when approval is missing. A supervisor may go ahead with a reason (billed to the patient);
    a doctor or nurse may in an emergency (billed to the payer, code to follow). Both are audited.
    """
    membership = selectors.usable_membership(patient_id)
    if membership is None:
        return None
    required = selectors.required_steps(membership)
    missing = _missing_step(patient_id, membership, step, required)
    if missing is None:
        return selectors.valid_approval(patient_id, step) if step in required else None
    reason = override_reason.strip()
    if reason or emergency:
        return _go_ahead(patient_id, membership, step, reason, emergency)
    raise ApprovalRequired(
        f"{ApprovalStep(missing).label} approval is needed from {membership.insurer.name}.",
        details={
            "step": missing,
            "step_label": ApprovalStep(missing).label,
            "patient": str(patient_id),
            "insurer": membership.insurer.name,
            "member_number": membership.member_number,
            "for_step": step,
        },
    )


@transaction.atomic
def override(*, patient_id, step: str, reason: str) -> Approval:
    """A supervisor lets a step go ahead without the payer's code. The patient pays for it.

    The clinician then does the step as usual; the override stands in for the code until it
    expires. Billing officers, the tenant admin and the clinical director may do this.
    """
    membership = _current_membership(patient_id)
    if step not in ApprovalStep.values:
        raise CoverageError("Unknown step.")
    return _go_ahead(patient_id, membership, step, reason.strip(), emergency=False)


@transaction.atomic
def emergency(*, patient_id, step: str, reason: str) -> Approval:
    """A doctor or nurse starts a step in an emergency. The payer is billed; the code follows."""
    membership = _current_membership(patient_id)
    if step not in ApprovalStep.values:
        raise CoverageError("Unknown step.")
    return _go_ahead(patient_id, membership, step, reason.strip(), emergency=True)


def _go_ahead(patient_id, membership, step, reason: str, emergency: bool) -> Approval:
    roles = accounts.roles_of(_actor_id())
    if emergency:
        if not roles & {str(r) for r in EMERGENCY_ROLES | OVERRIDE_ROLES}:
            raise CoverageError("Only a doctor or nurse can mark an emergency.")
        status = ApprovalStatus.EMERGENCY
    else:
        if not roles & {str(r) for r in OVERRIDE_ROLES}:
            raise CoverageError("Only a billing officer, administrator or director can override.")
        status = ApprovalStatus.OVERRIDDEN
    if len(reason) < MIN_REASON:
        raise CoverageError("Give the reason in a sentence (at least 10 characters).")
    approval = Approval.objects.create(
        patient_id=patient_id,
        membership=membership,
        step=step,
        status=status,
        override_reason=reason[:300],
        valid_until=_default_expiry(step),
        decided_at=timezone.now(),
        decided_by_id=_actor_id(),
    )
    audit.record(
        action=audit.AuditAction.CREATE,
        resource="coverage.approval",
        object_id=approval.pk,
        reason=reason,
        details={"step": step, "status": status},
    )
    return approval


def link(approval: Approval | None, subject_type: str, subject_id) -> None:
    """Note what an approval was used for (billing and claims read this)."""
    if approval is None:
        return
    ApprovalUse.objects.get_or_create(
        approval=approval, subject_type=subject_type, subject_id=str(subject_id)
    )
