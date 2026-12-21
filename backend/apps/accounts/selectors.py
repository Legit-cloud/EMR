"""Read-only account queries used by the policy layer and other modules."""

import time
import uuid
from datetime import timedelta

from django.conf import settings
from django.utils import timezone
from django_otp.plugins.otp_totp.models import TOTPDevice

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


def confirmed_device(user) -> TOTPDevice | None:
    return TOTPDevice.objects.filter(user=user, confirmed=True).first()


def mfa_required(user) -> bool:
    """Every account needs its authenticator code, unless the second step is switched off
    for local development (``SIGNIN_CODE_REQUIRED``)."""
    return settings.SIGNIN_CODE_REQUIRED


def is_mfa_verified(request) -> bool:
    if isinstance(request.auth, ApiToken):
        return request.auth.mfa_verified
    is_verified = getattr(request.user, "is_verified", None)
    return bool(is_verified and is_verified())


STEP_UP_SESSION_KEY = "stepped_up_at"


def is_stepped_up(request) -> bool:
    """Whether the user confirmed an authenticator code recently enough for a risky action."""
    if not settings.SIGNIN_CODE_REQUIRED:
        return True
    if isinstance(request.auth, ApiToken):
        when = request.auth.stepped_up_at
        seconds = (timezone.now() - when).total_seconds() if when else None
    else:
        at = request.session.get(STEP_UP_SESSION_KEY) if hasattr(request, "session") else None
        seconds = time.time() - at if at else None
    return (
        seconds is not None
        and 0 <= seconds < timedelta(minutes=settings.STEP_UP_MINUTES).total_seconds()
    )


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


def staff_counts() -> dict:
    """Active staff accounts per organisation (everyone with a role other than patient)."""
    from django.db.models import Count

    rows = (
        RoleAssignment.all_tenants.exclude(role=Role.PATIENT)
        .filter(user__is_active=True)
        .values("tenant_id")
        .annotate(n=Count("user_id", distinct=True))
    )
    return {row["tenant_id"]: row["n"] for row in rows}


def last_sign_ins() -> dict:
    """The latest sign-in per organisation."""
    from django.db.models import Max

    from .models import User

    rows = (
        User.objects.filter(tenant__isnull=False, last_login__isnull=False)
        .values("tenant_id")
        .annotate(at=Max("last_login"))
    )
    return {row["tenant_id"]: row["at"] for row in rows}


def tenant_administrators(tenant_id) -> list[dict]:
    """The people who hold the tenant admin role: name, email and whether they ever signed in."""
    ids = RoleAssignment.all_tenants.filter(tenant_id=tenant_id, role=Role.TENANT_ADMIN).values(
        "user_id"
    )
    from .models import User

    rows = User.objects.filter(pk__in=ids).order_by("date_joined")
    return [
        {
            "id": u.pk,
            "name": f"{u.first_name} {u.last_name}".strip() or u.username,
            "email": u.email,
            "is_active": u.is_active,
            "last_login": u.last_login,
        }
        for u in rows
    ]


def recent_sign_ins(user, limit: int = 20) -> list:
    """The signed-in person's own recent sign-ins, with where and on what device."""
    from apps.audit import selectors as audit_selectors

    return audit_selectors.sign_ins(actor_id=user.pk, limit=limit)


PLATFORM_ROLES = ("owner", "support", "finance")


def platform_role_of(user) -> str:
    """ "owner", "support" or "finance" for a platform team member, "" for everyone else."""
    if getattr(user, "tenant_id", None) is not None or not user.is_active:
        return ""
    if user.is_superuser:
        return "owner"
    return user.platform_role if user.platform_role in PLATFORM_ROLES else ""


def platform_member(user_id):
    """One platform team member of any role, or None."""
    from django.db.models import Q

    from .models import User

    return User.objects.filter(
        Q(is_superuser=True) | Q(platform_role__in=PLATFORM_ROLES), pk=user_id, tenant__isnull=True
    ).first()


def staff_directory(tenant_id) -> list[dict]:
    """Every account at a hospital with its roles. Identities only, no clinical data."""
    from .models import User

    roles: dict = {}
    for a in RoleAssignment.all_tenants.filter(tenant_id=tenant_id):
        roles.setdefault(a.user_id, set()).add(a.role)
    rows = User.objects.filter(tenant_id=tenant_id).order_by("date_joined")
    return [
        {
            "name": f"{u.first_name} {u.last_name}".strip() or u.username,
            "email": u.email,
            "roles": sorted(roles.get(u.pk, set())),
            "is_active": u.is_active,
            "last_login": u.last_login,
        }
        for u in rows
    ]


def platform_staff() -> list[dict]:
    """The platform team: super admins, who belong to no organisation."""
    from django.db.models import Q

    from .models import User

    rows = User.objects.filter(
        Q(is_superuser=True) | Q(platform_role__in=PLATFORM_ROLES), tenant__isnull=True
    ).order_by("date_joined")
    return [
        {
            "id": u.pk,
            "name": f"{u.first_name} {u.last_name}".strip() or u.username,
            "username": u.username,
            "email": u.email,
            "is_active": u.is_active,
            "last_login": u.last_login,
            "has_authenticator": confirmed_device(u) is not None,
            "role": platform_role_of(u) or ("owner" if u.is_superuser else u.platform_role),
        }
        for u in rows
    ]
