"""SEC-02: every API endpoint is covered by the policy layer, or is a listed exception."""

from django.urls import URLPattern, URLResolver, get_resolver
from rest_framework.views import APIView

from apps.core import policy
from apps.core.api.mixins import PolicyViewSetMixin
from apps.core.api.permissions import PolicyPermission, TenantUserPermission

# Endpoints that cannot use a policy resource, with the reason.
PORTAL = "PortalPermission: the patient is the one the signed-in user's portal account names"
PLATFORM = (
    "PlatformAdminPermission: super admin only, MFA, step-up to change; counts, no patient data"
)
NOT_POLICY_CHECKED = {
    "platform-overview": PLATFORM,
    "platform-hospitals": PLATFORM,
    "platform-settings": PLATFORM,
    "platform-team-resend": PLATFORM,
    "platform-team-access": PLATFORM,
    "platform-team-role": PLATFORM,
    "platform-tickets": PLATFORM,
    "platform-ticket": PLATFORM,
    "platform-ticket-reply": PLATFORM,
    "platform-flags": PLATFORM,
    "platform-flag": PLATFORM,
    "platform-flag-override": PLATFORM,
    "platform-hospital-export": PLATFORM,
    "support-tickets": "TenantUserPermission; own hospital only, staff only",
    "support-ticket": "TenantUserPermission; own hospital only, staff only",
    "support-ticket-reply": "TenantUserPermission; own hospital only, staff only",
    "support-info": "TenantUserPermission; the platform's support address",
    "features-current": "TenantUserPermission; flags for the caller's hospital only",
    "platform-hospital": PLATFORM,
    "platform-switch-off": PLATFORM,
    "platform-switch-on": PLATFORM,
    "platform-resend-invite": PLATFORM,
    "platform-notes": PLATFORM,
    "platform-activity": PLATFORM,
    "platform-sign-ins": PLATFORM,
    "platform-subscription": PLATFORM,
    "platform-regions": PLATFORM,
    "platform-countries": PLATFORM,
    "platform-plans": PLATFORM,
    "platform-plan": PLATFORM,
    "platform-renewals": PLATFORM,
    "platform-announcements": PLATFORM,
    "platform-announcement-end": PLATFORM,
    "platform-health": PLATFORM,
    "platform-team": PLATFORM,
    "platform-announcements-current": "TenantUserPermission: platform notices only",
    "auth-login": "anonymous sign-in, throttled, CSRF-checked for sessions",
    "auth-csrf": "sets the CSRF cookie only, no data",
    "auth-password-reset": "anonymous, throttled, never reveals accounts",
    "auth-password-reset-confirm": "anonymous, needs a signed one-time token",
    "auth-logout": "acts only on the caller's own session or token",
    "auth-me": "returns only the caller's own profile",
    "auth-change-password": "own account only; password and code; throttled",
    "auth-sign-ins": "own account only; read-only",
    "auth-step-up": "acts only on the caller's own session or token; throttled",
    "break-glass-request": "TenantUserPermission plus business checks in the service",
    "break-glass-patient": "TenantUserPermission; reports only the caller's own access and grants",
    "reports-dashboard": "TenantUserPermission; each card checks tenant-wide view in the service",
    "api-schema": "API description only, no data; signed-in users (SERVE_PERMISSIONS)",
    "codes-loinc": "shared reference codes, no tenant data; TenantUserPermission",
    "codes-icd10": "shared reference codes, no tenant data; TenantUserPermission",
    "shift-clock-in": "acts only on the caller's own shift; TenantUserPermission",
    "shift-clock-out": "acts only on the caller's own shift; TenantUserPermission",
    "onboarding-signup": "anonymous by design, throttled and CSRF-checked; creates nothing yet",
    "onboarding-resend": "anonymous, throttled and CSRF-checked; silent for unknown addresses",
    "onboarding-verify": "anonymous, throttled, CSRF-checked; the emailed code is the proof",
    "paystack-webhook": "anonymous by design; the HMAC-SHA512 signature is checked first",
    "portal-home": PORTAL,
    "portal-appointments": PORTAL,
    "portal-slots": PORTAL,
    "portal-appointment-cancel": PORTAL,
    "portal-results": PORTAL,
    "portal-result-seen": PORTAL,
    "portal-prescriptions": PORTAL,
    "portal-invoices": PORTAL,
    "portal-invoice-pay": PORTAL,
    "portal-payment-verify": PORTAL,
    "portal-profile": PORTAL,
    "portal-requests": PORTAL,
    "portal-privacy": PORTAL,
    "portal-my-information": PORTAL,
}


def _api_views(patterns=None, prefix=""):
    for pattern in patterns if patterns is not None else get_resolver().url_patterns:
        if isinstance(pattern, URLResolver):
            yield from _api_views(pattern.url_patterns, prefix + str(pattern.pattern))
        elif isinstance(pattern, URLPattern):
            view_class = getattr(pattern.callback, "cls", None)
            if view_class and issubclass(view_class, APIView):
                yield prefix + str(pattern.pattern), pattern.name, view_class


def test_sec_02_every_api_view_uses_the_policy_permission():
    unchecked = []
    for route, name, view_class in _api_views():
        if PolicyPermission in view_class.permission_classes:
            assert issubclass(view_class, PolicyViewSetMixin), route
            continue
        if name not in NOT_POLICY_CHECKED:
            unchecked.append(f"{route} ({name})")
    assert not unchecked, "API views without PolicyPermission:\n" + "\n".join(unchecked)


def test_listed_exceptions_still_exist():
    names = {name for _, name, _ in _api_views()}
    assert set(NOT_POLICY_CHECKED) <= names


def test_break_glass_request_requires_a_verified_tenant_user():
    view_class = next(cls for _, name, cls in _api_views() if name == "break-glass-request")
    assert view_class.permission_classes == [TenantUserPermission]


def test_every_policy_view_names_a_registered_resource():
    registered = policy.registered_resources()
    for route, _, view_class in _api_views():
        if issubclass(view_class, PolicyViewSetMixin):
            assert view_class.policy_resource in registered, route
