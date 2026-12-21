"""Actions the platform team takes on customer organisations. Each one is written to the
platform audit chain (tenant-less) with the person's reason."""

from django.db import transaction

from apps.accounts import services as accounts
from apps.audit import services as audit
from apps.core.errors import DomainError
from apps.onboarding import services as onboarding
from apps.tenants import selectors as tenant_selectors
from apps.tenants import services as tenants

from .models import SupportNote

RESOURCE = "platform.organisation"


class PlatformError(DomainError):
    """A platform action that cannot go ahead."""

    code = "platform_error"


class ReasonRequired(PlatformError):
    """Say why, in a few words. It is kept on record."""

    code = "reason_required"


class HospitalNotFound(PlatformError):
    """That hospital does not exist."""

    code = "not_found"
    status_code = 404


def _organisation(tenant_id) -> dict:
    row = tenant_selectors.organisation(tenant_id)
    if row is None:
        raise HospitalNotFound()
    return row


def _record(request, *, tenant_id, what: str, reason: str = "", details=None) -> None:
    audit.record(
        action=audit.AuditAction.UPDATE,
        request=request,
        tenant_id=None,
        resource=f"{RESOURCE}.{what}",
        object_id=tenant_id,
        reason=reason,
        details=details or {},
    )


def _need_reason(reason: str) -> str:
    reason = (reason or "").strip()
    if len(reason) < 5:
        raise ReasonRequired()
    return reason


@transaction.atomic
def switch_off(request, *, tenant_id, reason: str) -> dict:
    reason = _need_reason(reason)
    row = _organisation(tenant_id)
    if not row["is_active"]:
        raise PlatformError("This hospital is already switched off.")
    tenants.set_active(tenant_id, False)
    _record(
        request,
        tenant_id=tenant_id,
        what="switch_off",
        reason=reason,
        details={"name": row["name"]},
    )
    return _organisation(tenant_id)


@transaction.atomic
def switch_on(request, *, tenant_id, reason: str) -> dict:
    reason = _need_reason(reason)
    row = _organisation(tenant_id)
    if row["is_active"]:
        raise PlatformError("This hospital is already switched on.")
    tenants.set_active(tenant_id, True)
    _record(
        request, tenant_id=tenant_id, what="switch_on", reason=reason, details={"name": row["name"]}
    )
    return _organisation(tenant_id)


@transaction.atomic
def provision(request, *, name: str, admin_email: str, admin_first_name: str, admin_last_name: str):
    """Set a hospital up by hand (enterprise or custom deals): the organisation, its first
    administrator and the setup questions. The administrator is emailed a link to choose a
    password."""
    name = (name or "").strip()
    if not name:
        raise PlatformError("A hospital name is required.")
    if accounts.email_in_use(admin_email):
        raise PlatformError("That email address already belongs to another account.")
    tenant, _facility = tenants.create_organisation(name=name)
    accounts.invite_first_administrator(
        tenant_id=tenant.id,
        email=admin_email,
        first_name=admin_first_name,
        last_name=admin_last_name,
    )
    onboarding.start_profile(tenant_id=tenant.id, organisation_name=name)
    _record(
        request,
        tenant_id=tenant.id,
        what="provision",
        details={"name": name, "administrator": admin_email.strip().lower()},
    )
    return tenant


def resend_invite(request, *, tenant_id, user_id) -> None:
    _organisation(tenant_id)
    user = accounts.resend_administrator_invite(tenant_id=tenant_id, user_id=user_id)
    _record(
        request,
        tenant_id=tenant_id,
        what="resend_invite",
        details={"administrator": user.email},
    )


def add_note(request, *, tenant_id, body: str) -> SupportNote:
    _organisation(tenant_id)
    body = (body or "").strip()
    if not body:
        raise PlatformError("Write something first.")
    note = SupportNote.objects.create(tenant_id=tenant_id, author=request.user, body=body)
    _record(request, tenant_id=tenant_id, what="note", details={"note": str(note.pk)})
    return note
