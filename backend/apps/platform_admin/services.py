"""Actions the platform team takes on customer organisations. Each one is written to the
platform audit chain (tenant-less) with the person's reason."""

from datetime import timedelta

from django.db import transaction
from django.utils import timezone

from apps.accounts import selectors as accounts_selectors
from apps.accounts import services as accounts
from apps.audit import services as audit
from apps.core.errors import DomainError
from apps.onboarding import services as onboarding
from apps.tenants import selectors as tenant_selectors
from apps.tenants import services as tenants

from . import selectors
from .countries import COUNTRIES, defaults_for
from .models import (
    Announcement,
    Plan,
    PlatformSettings,
    Subscription,
    SubscriptionStatus,
    SupportNote,
)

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
def provision(
    request,
    *,
    name: str,
    admin_email: str,
    admin_first_name: str,
    admin_last_name: str,
    country: str = "NG",
):
    """Set a hospital up by hand (enterprise or custom deals): the organisation, its first
    administrator and the setup questions. The administrator is emailed a link to choose a
    password."""
    name = (name or "").strip()
    if not name:
        raise PlatformError("A hospital name is required.")
    if accounts.email_in_use(admin_email):
        raise PlatformError("That email address already belongs to another account.")
    if country not in COUNTRIES:
        raise PlatformError("Choose a country from the list.")
    currency, tz = defaults_for(country)
    tenant, _facility = tenants.create_organisation(
        name=name, country=country, timezone=tz, currency=currency
    )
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
        details={"name": name, "country": country, "administrator": admin_email.strip().lower()},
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


# -- plans, subscriptions and announcements ---------------------------------------------------


def _record_other(request, *, what: str, object_id, details=None) -> None:
    audit.record(
        action=audit.AuditAction.UPDATE,
        request=request,
        tenant_id=None,
        resource=f"platform.{what}",
        object_id=object_id,
        details=details or {},
    )


def _clean_price(minor) -> int:
    if minor is None or int(minor) < 0:
        raise PlatformError("Enter a price of zero or more.")
    return int(minor)


@transaction.atomic
def create_plan(
    request, *, code, name, monthly_price_minor, currency, description="", included_staff=None
) -> Plan:
    code = code.strip().lower()
    if Plan.objects.filter(code=code).exists():
        raise PlatformError("A plan with that code already exists.")
    plan = Plan.objects.create(
        code=code,
        name=name.strip(),
        description=description.strip(),
        monthly_price_minor=_clean_price(monthly_price_minor),
        currency=currency.upper(),
        included_staff=included_staff,
    )
    _record_other(
        request, what="plan.create", object_id=plan.pk, details={"name": plan.name, "code": code}
    )
    return plan


@transaction.atomic
def update_plan(request, *, plan_id, **fields) -> Plan:
    plan = Plan.objects.filter(pk=plan_id).first()
    if plan is None:
        raise HospitalNotFound("That plan does not exist.")
    changed = {}
    for key in ("name", "description", "included_staff", "is_active"):
        if key in fields and fields[key] != getattr(plan, key):
            changed[key] = fields[key]
    if "monthly_price_minor" in fields:
        price = _clean_price(fields["monthly_price_minor"])
        if price != plan.monthly_price_minor:
            changed["monthly_price_minor"] = price
    for key, value in changed.items():
        setattr(plan, key, value)
    plan.save()
    _record_other(
        request,
        what="plan.update",
        object_id=plan.pk,
        details={"name": plan.name, "changed": sorted(changed)},
    )
    return plan


@transaction.atomic
def set_subscription(request, *, tenant_id, plan_id, status: str, renews_on=None) -> Subscription:
    row = _organisation(tenant_id)
    plan = Plan.objects.filter(pk=plan_id, is_active=True).first()
    if plan is None:
        raise PlatformError("Choose a plan that is on sale.")
    if status not in SubscriptionStatus.values:
        raise PlatformError("Choose a valid status.")
    if status == SubscriptionStatus.TRIALING and renews_on is None:
        # A trial with no end date runs for the number of days set in the platform settings.
        renews_on = timezone.now().date() + timedelta(
            days=selectors.platform_settings()["default_trial_days"]
        )
    sub, created = Subscription.objects.get_or_create(
        tenant_id=tenant_id,
        defaults={
            "plan": plan,
            "status": status,
            "started_on": timezone.now().date(),
            "renews_on": renews_on,
        },
    )
    if not created:
        sub.plan, sub.status, sub.renews_on = plan, status, renews_on
        sub.save()
    _record(
        request,
        tenant_id=tenant_id,
        what="subscription",
        details={"name": row["name"], "plan": plan.name, "status": status},
    )
    return sub


@transaction.atomic
def publish_announcement(
    request, *, title, body, severity, country="", starts_at=None, ends_at=None
) -> Announcement:
    country = (country or "").upper()
    if country and country not in COUNTRIES:
        raise PlatformError("Choose a country from the list, or leave it for everyone.")
    starts_at = starts_at or timezone.now()
    if ends_at is not None and ends_at <= starts_at:
        raise PlatformError("The end must be after the start.")
    notice = Announcement.objects.create(
        title=title.strip(),
        body=body.strip(),
        severity=severity,
        country=country,
        starts_at=starts_at,
        ends_at=ends_at,
        created_by=request.user,
    )
    _record_other(
        request,
        what="announcement.publish",
        object_id=notice.pk,
        details={"name": notice.title, "country": country or "all"},
    )
    return notice


@transaction.atomic
def end_announcement(request, *, announcement_id) -> Announcement:
    notice = Announcement.objects.filter(pk=announcement_id).first()
    if notice is None:
        raise HospitalNotFound("That announcement does not exist.")
    if notice.ended_at is None:
        notice.ended_at = timezone.now()
        notice.save(update_fields=["ended_at", "updated_at"])
        _record_other(
            request, what="announcement.end", object_id=notice.pk, details={"name": notice.title}
        )
    return notice


def update_settings(
    request,
    *,
    support_email: str,
    default_country: str,
    default_trial_days: int,
    self_signup_open: bool,
) -> PlatformSettings:
    if default_country not in COUNTRIES:
        raise PlatformError("Choose a country from the list.")
    if not 0 <= default_trial_days <= 90:
        raise PlatformError("A trial runs from 0 to 90 days.")
    row = PlatformSettings.objects.first() or PlatformSettings()
    before = {
        "support_email": row.support_email,
        "default_country": row.default_country,
        "default_trial_days": row.default_trial_days,
        "self_signup_open": row.self_signup_open,
    }
    row.support_email = (support_email or "").strip().lower()
    row.default_country = default_country
    row.default_trial_days = default_trial_days
    row.self_signup_open = self_signup_open
    row.updated_by = request.user
    row.save()
    after = {
        "support_email": row.support_email,
        "default_country": row.default_country,
        "default_trial_days": row.default_trial_days,
        "self_signup_open": row.self_signup_open,
    }
    changed = sorted(k for k in after if after[k] != before[k])
    _record_other(request, what="settings.update", object_id=row.pk, details={"changed": changed})
    return row


def invite_team_member(request, *, email: str, first_name: str, last_name: str):
    user = accounts.invite_platform_member(email=email, first_name=first_name, last_name=last_name)
    _record_other(request, what="team.invite", object_id=user.pk, details={"name": user.email})
    return user


def resend_team_invite(request, *, user_id):
    user = accounts_selectors.platform_member(user_id)
    if user is None:
        raise HospitalNotFound("That person is not on the platform team.")
    if user.last_login is not None:
        raise PlatformError("This person has already signed in.")
    accounts.send_platform_invite(user)
    _record_other(
        request, what="team.resend_invite", object_id=user.pk, details={"name": user.email}
    )
