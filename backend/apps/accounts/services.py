"""Account operations: sign-in, tokens, password recovery, break-glass, invitations."""

import base64
import re
import time
from datetime import timedelta

import django_otp
import segno
from django.conf import settings
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.db import transaction
from django.utils import timezone
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from django_otp.plugins.otp_static.models import StaticDevice, StaticToken
from django_otp.plugins.otp_totp.models import TOTPDevice

from apps.audit import services as audit
from apps.core import policy
from apps.core.errors import DomainError
from apps.core.roles import Role
from apps.core.tenancy import get_current_tenant_id, tenant_context
from apps.notifications import services as notifications
from apps.tenants.selectors import tenant_name

from . import selectors
from .models import ApiToken, BreakGlassGrant, BreakGlassReview, RoleAssignment, User
from .role_info import ROLE_INFO

messages = notifications.messages  # the words of each email, kept in the notifications module


class AuthError(DomainError):
    code = "invalid_credentials"
    status_code = 401


class MFARequiredError(AuthError):
    """The authenticator code must be sent back with the password."""

    code = "mfa_required"


class InvalidOTP(AuthError):
    """The one-time code is not valid."""

    code = "invalid_otp"


class MFASetupRequired(AuthError):
    """First sign-in: the authenticator is not set up yet. Details carry the QR code."""

    code = "mfa_setup_required"


class InvalidStepUp(DomainError):
    """The code given to confirm a risky action is not valid (400, so it is not a sign-out)."""

    code = "invalid_otp"
    status_code = 400


class BreakGlassError(DomainError):
    code = "break_glass_refused"
    status_code = 403


# -- sign-in ---------------------------------------------------------------------


def _clean_code(value: str) -> str:
    """Authenticator apps show ``123 456`` and recovery codes may be typed with dashes."""
    return re.sub(r"[\s-]", "", value or "").lower()


def _pending_device(user: User) -> TOTPDevice:
    """The authenticator being set up: made on the first sign-in, kept until it is confirmed."""
    device = TOTPDevice.objects.filter(user=user, confirmed=False).first()
    return device or TOTPDevice.objects.create(user=user, name="Authenticator", confirmed=False)


def _setup_details(device: TOTPDevice) -> dict:
    """What the sign-in screen shows: the QR code and the same secret typed by hand."""
    return {
        "secret": base64.b32encode(device.bin_key).decode().rstrip("="),
        "qr": segno.make(device.config_url, error="m").svg_data_uri(scale=5, border=2),
    }


def _new_recovery_codes(user: User) -> list[str]:
    """Replace the user's recovery codes with a fresh set; the codes are shown once."""
    StaticDevice.objects.filter(user=user).delete()
    device = StaticDevice.objects.create(user=user, name="Recovery codes", confirmed=True)
    codes = [StaticToken.random_token() for _ in range(settings.RECOVERY_CODE_COUNT)]
    StaticToken.objects.bulk_create([StaticToken(device=device, token=c) for c in codes])
    return codes


def _refuse_code(request, user: User, *, reason: str = "invalid_otp") -> None:
    audit.record(
        action=audit.AuditAction.LOGIN_FAILED,
        outcome=audit.AuditOutcome.FAILED,
        request=request,
        actor=user,
        reason=reason,
    )


def sign_in(request, *, username: str, password: str, otp_token: str = "", mode: str):
    """Check the password, then the authenticator code. Returns (user, raw_token, recovery_codes).

    Without a code the answer is ``mfa_required`` (the account has an authenticator) or
    ``mfa_setup_required`` with the QR code (it has none yet); the client then sends the same
    credentials again with the code. The first correct code confirms the new authenticator, and
    the recovery codes are returned once. A recovery code works in place of an app code.
    """
    user = authenticate(request, username=username, password=password)
    if user is None:
        audit.record(
            action=audit.AuditAction.LOGIN_FAILED,
            outcome=audit.AuditOutcome.FAILED,
            request=request,
            tenant_id=None,
            details={"username": username[:150]},
        )
        raise AuthError("Invalid username or password.")

    if not settings.SIGNIN_CODE_REQUIRED:
        return (*_finish_sign_in(request, user, mode=mode, device=None), [])

    code = _clean_code(otp_token)
    if selectors.confirmed_device(user) is None:
        return _enrol(request, user, code, mode)
    if not code:
        raise MFARequiredError()
    device = django_otp.match_token(user, code)
    if device is None:
        _refuse_code(request, user)
        raise InvalidOTP()
    return (*_finish_sign_in(request, user, mode=mode, device=device), [])


def _enrol(request, user: User, code: str, mode: str):
    """First sign-in: set up the authenticator, confirm it with its first code."""
    device = _pending_device(user)
    if not code:
        raise MFASetupRequired(details=_setup_details(device))
    if not device.verify_token(code):
        _refuse_code(request, user)
        raise InvalidOTP()
    with transaction.atomic():
        device.confirmed = True
        device.save(update_fields=["confirmed"])
        recovery_codes = _new_recovery_codes(user)
    audit.record(action=audit.AuditAction.MFA_CONFIRM, request=request, actor=user)
    return (*_finish_sign_in(request, user, mode=mode, device=device), recovery_codes)


def _finish_sign_in(request, user, *, mode: str, device):
    """Start the session or issue the token. ``device`` is None when no code was asked for."""
    raw_token = None
    if mode == "token":
        _, raw_token = ApiToken.issue(
            user, ttl=timedelta(minutes=settings.API_TOKEN_TTL_MINUTES), mfa_verified=True
        )
    else:
        login(request, user)
        if device is not None:
            django_otp.login(request, device)
            request.session[selectors.STEP_UP_SESSION_KEY] = time.time()
    audit.record(
        action=audit.AuditAction.LOGIN,
        request=request,
        actor=user,
        details={
            "mode": mode,
            "mfa": device is not None,
            "recovery_code": isinstance(device, StaticDevice),
        },
    )
    return user, raw_token


def step_up(request, *, otp_token: str) -> None:
    """Confirm the signed-in user's code again, so risky actions are allowed for a while."""
    code = _clean_code(otp_token)
    device = django_otp.match_token(request.user, code) if code else None
    if device is None:
        _refuse_code(request, request.user, reason="invalid_step_up")
        raise InvalidStepUp("That code is not valid. Check the app and try again.")
    if isinstance(request.auth, ApiToken):
        ApiToken.objects.filter(pk=request.auth.pk).update(stepped_up_at=timezone.now())
    else:
        request.session[selectors.STEP_UP_SESSION_KEY] = time.time()
    audit.record(action=audit.AuditAction.MFA_CONFIRM, request=request, details={"step_up": True})


def reset_authenticator(user: User) -> None:
    """Forget a user's authenticator and recovery codes, for a lost phone.

    They sign in with their password and set up a new one. Their bearer tokens stop working; a
    browser session loses its verified state straight away because its device is gone.
    """
    TOTPDevice.objects.filter(user=user).delete()
    StaticDevice.objects.filter(user=user).delete()
    ApiToken.objects.filter(user=user, revoked_at__isnull=True).update(revoked_at=timezone.now())


def sign_out(request) -> None:
    user = request.user
    if isinstance(request.auth, ApiToken):
        ApiToken.objects.filter(pk=request.auth.pk).update(revoked_at=timezone.now())
    else:
        logout(request)
    audit.record(action=audit.AuditAction.LOGOUT, request=request, actor=user)


# -- password recovery and invitations -------------------------------------------


@transaction.atomic
def create_tenant_admin(
    *, tenant_id, email: str, first_name: str, last_name: str, password_hash: str
) -> User:
    """The first administrator of a new organisation. Signs in with the email as username."""
    email = email.strip().lower()
    if User.objects.filter(username__iexact=email).exists():
        raise DomainError("That email address already belongs to another account.")
    user = User(
        username=email,
        email=email,
        first_name=first_name.strip(),
        last_name=last_name.strip(),
        tenant_id=tenant_id,
        password=password_hash,
    )
    user.save()
    with tenant_context(tenant_id, user.pk):
        RoleAssignment.objects.create(user=user, role=Role.TENANT_ADMIN)
        from apps.staff import services as staff_services  # staff imports accounts

        staff_services.ensure_profile(user, Role.TENANT_ADMIN)
    return user


def email_in_use(email: str) -> bool:
    return User.objects.filter(email__iexact=email.strip(), is_active=True).exists()


def start_session(request, user: User, *, how: str) -> None:
    """Sign a user in without a password, because the caller has just proved the mailbox with a
    one-time code (account sign-up).

    While the authenticator is required nobody is signed in here: the new administrator signs in
    next and sets it up, like everyone else.
    """
    if settings.SIGNIN_CODE_REQUIRED:
        return
    login(request, user, backend="apps.accounts.backends.EmailOrUsernameBackend")
    audit.record(
        action=audit.AuditAction.LOGIN,
        request=request,
        actor=user,
        tenant_id=user.tenant_id,
        details={"mode": "session", "mfa": False, "how": how},
    )


def _queue_message(user: User, message, *, purpose: str) -> None:
    """Queue the email; a slow or unreachable mail server never fails the request.

    The delivery log keeps only a masked address and the purpose, never the body.
    """
    if user.tenant_id is None:
        # Platform staff have no tenant to log the delivery under.
        notifications.queue_untracked_message(to=user.email, message=message)
        return
    with tenant_context(user.tenant_id, user.pk):
        notifications.queue_message(
            to=user.email,
            message=message,
            purpose=purpose,
            related_object=f"accounts.user:{user.pk}",
        )


def _password_link(user: User) -> str:
    uid = urlsafe_base64_encode(force_bytes(user.pk))
    token = default_token_generator.make_token(user)
    return settings.PASSWORD_RESET_URL.format(uid=uid, token=token)


def _valid_hours() -> int:
    return max(1, settings.PASSWORD_RESET_TIMEOUT // 3600)


def _send_password_reset(user: User) -> None:
    message = messages.password_reset(user.first_name, _password_link(user), _valid_hours())
    _queue_message(user, message, purpose="password_link")


def request_password_reset(request, email: str) -> None:
    """Send a reset link if the address matches an active user. Never reveals whether it did."""
    users = list(User.objects.filter(email__iexact=email.strip(), is_active=True))
    for user in users:
        _send_password_reset(user)
    audit.record(
        action=audit.AuditAction.PASSWORD_RESET_REQUEST,
        request=request,
        actor=users[0] if len(users) == 1 else None,
        tenant_id=users[0].tenant_id if len(users) == 1 else None,
        details={"matched": len(users)},
    )


class WrongPassword(DomainError):
    code = "wrong_password"
    status_code = 400


def change_password(request, *, current_password: str, new_password: str, otp_token: str) -> None:
    """Change the signed-in user's own password.

    Needs the current password and a fresh authenticator code sent with this request, so a
    borrowed session cannot change it. The user stays signed in here; every other bearer token
    and browser session stops working.
    """
    user = request.user
    code = _clean_code(otp_token)
    device = django_otp.match_token(user, code) if code else None
    if device is None:
        _refuse_code(request, user, reason="invalid_password_change_code")
        raise InvalidStepUp("That code is not valid. Check the app and try again.")
    if not user.check_password(current_password):
        audit.record(
            action=audit.AuditAction.LOGIN_FAILED,
            request=request,
            actor=user,
            details={"reason": "wrong_current_password"},
        )
        raise WrongPassword("Your current password is not right.")
    if current_password == new_password:
        raise DomainError("Choose a password you have not used just now.")
    validate_password(new_password, user)
    with transaction.atomic():
        user.set_password(new_password)
        user.save(update_fields=["password"])
        others = ApiToken.objects.filter(user=user, revoked_at__isnull=True)
        if isinstance(request.auth, ApiToken):
            others = others.exclude(pk=request.auth.pk)
        others.update(revoked_at=timezone.now())
        audit.record(action=audit.AuditAction.PASSWORD_CHANGE, request=request, actor=user)
    if not isinstance(request.auth, ApiToken):
        from django.contrib.auth import update_session_auth_hash

        update_session_auth_hash(request, user)


def reset_password(request, *, uid: str, token: str, new_password: str) -> User:
    try:
        user = User.objects.get(pk=force_str(urlsafe_base64_decode(uid)), is_active=True)
    except (User.DoesNotExist, ValueError, TypeError, OverflowError):
        user = None
    if user is None or not default_token_generator.check_token(user, token):
        raise DomainError("This link is invalid or has expired.")
    validate_password(new_password, user)
    with transaction.atomic():
        user.set_password(new_password)
        user.save(update_fields=["password"])
        ApiToken.objects.filter(user=user, revoked_at__isnull=True).update(
            revoked_at=timezone.now()
        )
        audit.record(action=audit.AuditAction.PASSWORD_RESET, request=request, actor=user)
    return user


def invite_user(user: User) -> None:
    """New users get no password; they set one through an emailed link. Staff are told which
    organisation and role they were invited to; patients get the portal wording."""
    if not user.email:
        return
    organisation = tenant_name(user.tenant_id) or "your organisation"
    roles = selectors.roles_of(user.pk)
    if Role.PATIENT in roles:
        message = messages.patient_invitation(
            user.first_name, organisation, _password_link(user), _valid_hours()
        )
    else:
        label = next((ROLE_INFO[r][0] for r in Role if r in roles and r in ROLE_INFO), "")
        message = messages.staff_invitation(
            user.first_name, organisation, label, _password_link(user), _valid_hours()
        )
    _queue_message(user, message, purpose="password_link")


def invite_platform_member(
    *, email: str, first_name: str, last_name: str, role: str = "owner"
) -> User:
    """A new member of the platform team: a super admin with no organisation and no password.

    They set a password through the emailed link, then set up their authenticator at first
    sign-in like everyone else.
    """
    email = email.strip().lower()
    if role not in selectors.PLATFORM_ROLES:
        raise DomainError("Choose a role for them.")
    if not email:
        raise DomainError("Enter an email address.")
    if not first_name.strip() or not last_name.strip():
        raise DomainError("Enter their first and last name.")
    if (
        User.objects.filter(email__iexact=email).exists()
        or User.objects.filter(username__iexact=email).exists()
    ):
        raise DomainError("That email address already belongs to another account.")
    user = User(
        username=email,
        email=email,
        first_name=first_name.strip(),
        last_name=last_name.strip(),
        tenant=None,
        is_staff=False,
        is_superuser=role == "owner",
        platform_role="" if role == "owner" else role,
    )
    user.set_unusable_password()
    user.save()
    send_platform_invite(user)
    return user


def _owners_left(excluding) -> int:
    return (
        User.objects.filter(is_superuser=True, tenant__isnull=True, is_active=True)
        .exclude(pk=excluding.pk)
        .count()
    )


def set_platform_access(user: User, *, active: bool, by: User) -> None:
    """Switch a team member off or on. Nobody can switch themselves off, and the last active
    owner can never be switched off. Switching off ends their tokens."""
    if user.pk == by.pk:
        raise DomainError("You cannot switch off your own access.")
    if not active and user.is_superuser and _owners_left(user) == 0:
        raise DomainError("There must always be one active owner.")
    user.is_active = active
    user.save(update_fields=["is_active"])
    if not active:
        ApiToken.objects.filter(user=user, revoked_at__isnull=True).update(
            revoked_at=timezone.now()
        )


def set_platform_role(user: User, *, role: str, by: User) -> None:
    """Change a team member's role. Nobody changes their own, and the last owner stays one."""
    if role not in selectors.PLATFORM_ROLES:
        raise DomainError("Choose a role.")
    if user.pk == by.pk:
        raise DomainError("You cannot change your own role.")
    if user.is_superuser and role != "owner" and _owners_left(user) == 0:
        raise DomainError("There must always be one active owner.")
    user.is_superuser = role == "owner"
    user.platform_role = "" if role == "owner" else role
    user.save(update_fields=["is_superuser", "platform_role"])
    ApiToken.objects.filter(user=user, revoked_at__isnull=True).update(revoked_at=timezone.now())


def send_platform_invite(user: User) -> None:
    message = messages.staff_invitation(
        user.first_name,
        "the platform team",
        {
            "owner": "Platform owner",
            "support": "Platform support",
            "finance": "Platform finance",
        }.get(selectors.platform_role_of(user), "Platform team"),
        _password_link(user),
        _valid_hours(),
    )
    _queue_message(user, message, purpose="password_link")


def create_patient_user(*, username: str, email: str, first_name: str, last_name: str) -> User:
    """A sign-in for a patient, with the Patient role and no password.

    The patient sets a password through the emailed link, then signs in with an emailed code like
    everyone else. Which patient it is lives in the portal module, not here.
    """
    if not email.strip():
        raise DomainError("The patient needs an email address on file to be invited.")
    if User.objects.filter(email__iexact=email.strip(), is_active=True).exists():
        raise DomainError("That email address already belongs to another account.")
    tenant_id = get_current_tenant_id()
    with transaction.atomic():
        user = User(
            username=username,
            email=email.strip(),
            first_name=first_name,
            last_name=last_name,
            tenant_id=tenant_id,
        )
        user.set_unusable_password()
        user.save()
        RoleAssignment.objects.create(user=user, role=Role.PATIENT)
    invite_user(user)
    return user


def deactivate_user(user: User) -> None:
    with transaction.atomic():
        user.is_active = False
        user.save(update_fields=["is_active"])
        ApiToken.objects.filter(user=user, revoked_at__isnull=True).update(
            revoked_at=timezone.now()
        )


# -- break-glass -----------------------------------------------------------------


def request_break_glass(
    request, *, resource_name: str, object_id: str, reason: str
) -> BreakGlassGrant:
    """Open one record outside the user's scope for a limited time, with a logged reason."""
    resource = policy.get_resource(resource_name)
    user = request.user
    if not resource.break_glass:
        raise BreakGlassError("Break-glass is not available for this kind of record.")
    if not selectors.roles_of(user.pk) & set(settings.BREAK_GLASS_ROLES):
        raise BreakGlassError("Your role cannot use break-glass access.")
    reason = reason.strip()
    if len(reason) < settings.BREAK_GLASS_MIN_REASON_LENGTH:
        raise DomainError(
            "Give a fuller reason for break-glass access.",
            details={"reason": [f"At least {settings.BREAK_GLASS_MIN_REASON_LENGTH} characters."]},
        )
    if not resource.model.objects.filter(pk=object_id).exists():
        raise DomainError("Record not found.", details={"object_id": object_id})
    with transaction.atomic():
        grant = BreakGlassGrant.objects.create(
            user=user,
            resource=resource_name,
            object_id=object_id,
            reason=reason,
            expires_at=timezone.now() + timedelta(minutes=settings.BREAK_GLASS_MINUTES),
        )
        audit.record(
            action=audit.AuditAction.BREAK_GLASS,
            request=request,
            resource=resource_name,
            object_id=object_id,
            reason=reason,
            details={"grant_id": str(grant.id), "expires_at": grant.expires_at},
        )
    return grant


def review_break_glass(request, grant: BreakGlassGrant, *, outcome: str, note: str):
    if outcome not in (BreakGlassReview.APPROPRIATE, BreakGlassReview.INAPPROPRIATE):
        raise DomainError("Outcome must be appropriate or inappropriate.")
    if grant.user_id == request.user.pk:
        raise BreakGlassError("You cannot review your own break-glass access.")
    if grant.review_status != BreakGlassReview.PENDING:
        raise DomainError("This access has already been reviewed.")
    with transaction.atomic():
        grant.review_status = outcome
        grant.reviewed_by = request.user
        grant.reviewed_at = timezone.now()
        grant.review_note = note
        grant.save()
        audit.record(
            action=audit.AuditAction.BREAK_GLASS_REVIEW,
            request=request,
            resource="accounts.breakglassgrant",
            object_id=grant.pk,
            reason=note,
            details={"outcome": outcome},
        )
    return grant


def invite_first_administrator(*, tenant_id, email: str, first_name: str, last_name: str) -> User:
    """The first administrator of an organisation set up by the platform team: no password,
    an emailed link to choose one."""
    from django.contrib.auth.hashers import make_password

    user = create_tenant_admin(
        tenant_id=tenant_id,
        email=email,
        first_name=first_name,
        last_name=last_name,
        password_hash=make_password(None),
    )
    with tenant_context(tenant_id, user.pk):
        invite_user(user)
    return user


def resend_administrator_invite(*, tenant_id, user_id) -> User:
    """Send the password link again to an administrator who has not signed in yet."""
    user = User.objects.filter(pk=user_id, tenant_id=tenant_id).first()
    if user is None:
        raise DomainError("That administrator does not exist.")
    if user.last_login is not None:
        raise DomainError("This administrator has already signed in.")
    with tenant_context(tenant_id, user.pk):
        invite_user(user)
    return user
