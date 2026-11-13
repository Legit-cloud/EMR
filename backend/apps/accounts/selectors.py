"""Read-only account queries used by the policy layer and other modules."""

import uuid

from django.conf import settings
from django.utils import timezone
from django_otp.plugins.otp_email.models import EmailDevice

from apps.core.policy import PATIENT_RESOURCE, Assignment
from apps.core.roles import Role

from .models import ApiToken, BreakGlassGrant, RoleAssignment


def role_assignments(user_id) -> list[Assignment]:
    """The user's role assignments in the current tenant."""
    rows = RoleAssignment.objects.filter(user_id=user_id).values_list(
        "role", "facility_id", "department_id"
    )
    return [
        Assignment(role, facility_id, department_id) for role, facility_id, department_id in rows
    ]


def roles_of(user_id) -> set[str]:
    return {a.role for a in role_assignments(user_id)}


def active_break_glass_grant_id(user_id, resource: str, object_id: str) -> uuid.UUID | None:
    return (
        BreakGlassGrant.objects.filter(
            user_id=user_id,
            resource=resource,
            object_id=object_id,
            expires_at__gt=timezone.now(),
        )
        .values_list("id", flat=True)
        .first()
    )


def active_patient_grants(user_id) -> dict[str, uuid.UUID]:
    """The user's unexpired patient-level break-glass grants, as {patient id: grant id}."""
    rows = BreakGlassGrant.objects.filter(
        user_id=user_id, resource=PATIENT_RESOURCE, expires_at__gt=timezone.now()
    ).values_list("object_id", "id")
    return dict(rows)


def active_patient_grant(user_id, patient_id) -> BreakGlassGrant | None:
    return (
        BreakGlassGrant.objects.filter(
            user_id=user_id,
            resource=PATIENT_RESOURCE,
            object_id=str(patient_id),
            expires_at__gt=timezone.now(),
        )
        .order_by("-expires_at")
        .first()
    )


def confirmed_device(user) -> EmailDevice | None:
    return EmailDevice.objects.filter(user=user, confirmed=True).first()


def mfa_required(user) -> bool:
    """MFA applies once a device is confirmed, and always for roles that must use it.

    It does not apply while sign-in codes are switched off (``SIGNIN_CODE_REQUIRED``)."""
    if not settings.SIGNIN_CODE_REQUIRED:
        return False
    if confirmed_device(user) is not None:
        return True
    return bool(roles_of(user.pk) & set(settings.MFA_REQUIRED_ROLES))


def is_mfa_verified(request) -> bool:
    if isinstance(request.auth, ApiToken):
        return request.auth.mfa_verified
    is_verified = getattr(request.user, "is_verified", None)
    return bool(is_verified and is_verified())


def emails_of_role_holders(roles) -> list[str]:
    """Email addresses of active users holding any of ``roles`` in the current tenant."""
    rows = (
        RoleAssignment.objects.filter(role__in=[str(r) for r in roles], user__is_active=True)
        .exclude(user__email="")
        .values_list("user__email", flat=True)
    )
    return sorted(set(rows))


def email_of(user_id) -> str:
    """A user's email address, or an empty string."""
    return (
        RoleAssignment.objects.filter(user_id=user_id, user__is_active=True)
        .values_list("user__email", flat=True)
        .first()
        or ""
    )


def is_session_mfa_verified(session, user) -> bool:
    """MFA check for WebSocket connections, which do not pass through OTPMiddleware."""
    from django_otp import DEVICE_ID_SESSION_KEY
    from django_otp.models import Device

    persistent_id = (session or {}).get(DEVICE_ID_SESSION_KEY)
    if not persistent_id:
        return False
    device = Device.from_persistent_id(persistent_id)
    return device is not None and device.user_id == user.pk and device.confirmed


def staff_user_ids(user_ids) -> set:
    """Of ``user_ids``, those that are active staff (any role but patient) in the current tenant."""
    rows = (
        RoleAssignment.objects.filter(user_id__in=list(user_ids), user__is_active=True)
        .exclude(role=Role.PATIENT)
        .values_list("user_id", flat=True)
    )
    return set(rows)


def display_names(user_ids) -> dict:
    """``{user id: full name or username}`` for users of the current tenant."""
    rows = RoleAssignment.objects.filter(user_id__in=list(user_ids)).values_list(
        "user_id", "user__first_name", "user__last_name", "user__username"
    )
    return {uid: f"{first} {last}".strip() or username for uid, first, last, username in rows}


def role_catalogue() -> list[dict]:
    """Every role an administrator can give, with what it may do."""
    from .role_info import catalogue

    return catalogue()
