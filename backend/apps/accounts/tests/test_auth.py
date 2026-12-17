"""Sign-in with an authenticator app and recovery codes, bearer tokens, sign-out and password
recovery."""

import re
from datetime import timedelta

import pytest
from django.core import mail
from django_otp.plugins.otp_static.models import StaticDevice
from django_otp.plugins.otp_totp.models import TOTPDevice
from rest_framework.test import APIClient

from apps.accounts.models import ApiToken
from apps.audit.models import AuditEntry
from apps.core.roles import Role
from tests.otp import code_for, current_code

pytestmark = pytest.mark.django_db

LOGIN = "/api/accounts/auth/login/"
ME = "/api/accounts/auth/me/"
PASSWORD = "not-a-real-password-123"
RECORDS = "/test-api/records/"
CREDENTIALS = {"username": "doc", "password": PASSWORD}


def error_code(response):
    return response.json()["error"]["code"]


def sign_in_with(client, code, **extra):
    return client.post(LOGIN, {**CREDENTIALS, "otp_token": code, **extra}, format="json")


@pytest.fixture
def doctor(make_user, tenant_a):
    return make_user("doc", tenant_a, [Role.DOCTOR])


@pytest.fixture
def enrolled(doctor, otp_device):
    """The doctor, with an authenticator already set up."""
    return otp_device(doctor)


# -- sign-in -----------------------------------------------------------------------


def test_wrong_password_is_refused_and_audited(api_client, doctor):
    response = api_client.post(LOGIN, {"username": "doc", "password": "wrong"}, format="json")
    assert response.status_code == 401
    assert error_code(response) == "invalid_credentials"
    entry = AuditEntry.objects.get(action="login_failed")
    assert entry.details == {"username": "doc"}
    assert entry.outcome == "failed"


def test_a_first_sign_in_asks_the_user_to_set_up_an_authenticator(api_client, doctor):
    response = api_client.post(LOGIN, CREDENTIALS, format="json")
    assert response.status_code == 401
    assert error_code(response) == "mfa_setup_required"
    details = response.json()["error"]["details"]
    assert details["qr"].startswith("data:image/svg+xml")
    assert len(details["secret"]) >= 16
    pending = TOTPDevice.objects.get(user=doctor)
    assert pending.confirmed is False
    # Asking again shows the same secret, so the QR code on screen stays valid.
    again = api_client.post(LOGIN, CREDENTIALS, format="json").json()["error"]["details"]
    assert again["secret"] == details["secret"]
    assert TOTPDevice.objects.filter(user=doctor).count() == 1
    # The password alone signs nobody in.
    assert api_client.get(ME).status_code in (401, 403)


def test_the_first_correct_code_confirms_the_authenticator_and_gives_recovery_codes(
    api_client, doctor
):
    api_client.post(LOGIN, CREDENTIALS, format="json")
    response = sign_in_with(api_client, code_for(doctor, confirmed=False))
    assert response.status_code == 200, response.json()
    recovery = response.json()["recovery_codes"]
    assert len(recovery) == 8 and len(set(recovery)) == 8
    assert TOTPDevice.objects.get(user=doctor).confirmed is True
    assert StaticDevice.objects.get(user=doctor).token_set.count() == 8
    assert api_client.get(RECORDS).status_code == 200
    assert AuditEntry.objects.filter(action="mfa_confirm", actor_id=doctor.pk).exists()


def test_a_wrong_code_during_set_up_signs_nobody_in(api_client, doctor):
    api_client.post(LOGIN, CREDENTIALS, format="json")
    response = sign_in_with(api_client, "000000")
    assert error_code(response) == "invalid_otp"
    assert TOTPDevice.objects.get(user=doctor).confirmed is False
    assert not StaticDevice.objects.filter(user=doctor).exists()
    assert api_client.get(RECORDS).status_code in (401, 403)


def test_later_sign_ins_ask_for_the_code_and_never_show_the_set_up_again(
    api_client, doctor, enrolled
):
    response = api_client.post(LOGIN, CREDENTIALS, format="json")
    assert error_code(response) == "mfa_required"
    assert "qr" not in response.json()["error"]["details"]
    signed = sign_in_with(api_client, current_code(enrolled))
    assert signed.status_code == 200
    assert "recovery_codes" not in signed.json()
    assert api_client.get(RECORDS).status_code == 200
    entry = AuditEntry.objects.get(action="login", actor_id=doctor.pk)
    assert entry.details["mfa"] is True and entry.details["recovery_code"] is False


def test_a_code_typed_with_a_space_is_accepted(api_client, doctor, enrolled):
    code = current_code(enrolled)
    assert sign_in_with(api_client, f"{code[:3]} {code[3:]}").status_code == 200


def test_a_wrong_code_is_refused_and_audited(api_client, doctor, enrolled):
    response = sign_in_with(api_client, "000000")
    assert response.status_code == 401
    assert error_code(response) == "invalid_otp"
    assert AuditEntry.objects.filter(action="login_failed", reason="invalid_otp").exists()
    assert api_client.get(RECORDS).status_code in (401, 403)


def test_a_code_works_once(api_client, doctor, enrolled):
    code = current_code(enrolled)
    assert sign_in_with(api_client, code).status_code == 200
    assert error_code(sign_in_with(APIClient(), code)) == "invalid_otp"


def test_a_recovery_code_signs_in_once_and_is_audited(api_client, doctor):
    api_client.post(LOGIN, CREDENTIALS, format="json")
    first = sign_in_with(api_client, code_for(doctor, confirmed=False)).json()
    recovery = first["recovery_codes"][0]
    other = APIClient()
    response = sign_in_with(other, recovery.upper())
    assert response.status_code == 200
    assert other.get(RECORDS).status_code == 200
    entry = AuditEntry.objects.filter(action="login", actor_id=doctor.pk).latest("occurred_at")
    assert entry.details["recovery_code"] is True
    assert error_code(sign_in_with(APIClient(), recovery)) == "invalid_otp"
    assert StaticDevice.objects.get(user=doctor).token_set.count() == 7


def test_every_role_must_set_up_an_authenticator(api_client, make_user, tenant_a):
    from django.core.cache import cache

    for role in Role:
        cache.clear()  # the sign-in rate limit
        make_user(f"u-{role}", tenant_a, [role])
        response = api_client.post(
            LOGIN, {"username": f"u-{role}", "password": PASSWORD}, format="json"
        )
        assert error_code(response) == "mfa_setup_required", role


def test_token_sign_in_returns_a_hashed_expiring_token(api_client, doctor):
    credentials = {**CREDENTIALS, "mode": "token"}
    api_client.post(LOGIN, credentials, format="json")
    response = APIClient().post(
        LOGIN, {**credentials, "otp_token": code_for(doctor, confirmed=False)}, format="json"
    )
    key = response.json()["token"]
    token = ApiToken.objects.get(user=doctor)
    assert token.mfa_verified is True and token.stepped_up_at is not None
    assert key not in (token.key_hash, token.prefix) and token.prefix == key[:8]

    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {key}")
    assert client.get(RECORDS).status_code == 200


def test_expired_or_unknown_token_is_rejected(token_client, doctor):
    expired = token_client(doctor, ttl=timedelta(seconds=-1))
    response = expired.get(ME)
    assert response.status_code == 401
    assert response["WWW-Authenticate"] == "Bearer"
    unknown = APIClient()
    unknown.credentials(HTTP_AUTHORIZATION="Bearer not-a-token")
    assert unknown.get(ME).status_code == 401


def test_token_of_deactivated_user_is_rejected(token_client, doctor):
    client = token_client(doctor)
    doctor.is_active = False
    doctor.save()
    assert client.get(ME).status_code == 401


def test_logout_revokes_the_token(token_client, doctor):
    client = token_client(doctor)
    assert client.post("/api/accounts/auth/logout/").status_code == 204
    assert client.get(ME).status_code == 401
    assert AuditEntry.objects.filter(action="logout", actor_id=doctor.pk).exists()


def test_logout_ends_the_session(signed_in, doctor):
    client = signed_in(doctor)
    assert client.post("/api/accounts/auth/logout/").status_code == 204
    assert client.get(ME).status_code in (401, 403)


def test_sign_in_is_rate_limited(api_client, doctor):
    payload = {"username": "doc", "password": "wrong"}
    statuses = [api_client.post(LOGIN, payload, format="json").status_code for _ in range(11)]
    assert statuses[:10] == [401] * 10
    assert statuses[10] == 429


def test_me_shows_roles_and_mfa_state(signed_in, doctor):
    body = signed_in(doctor).get(ME).json()
    assert body["roles"] == ["doctor"]
    assert body["mfa_enabled"] is True
    assert body["tenant"] == str(doctor.tenant_id)


# -- password recovery -------------------------------------------------------------


def test_password_reset_does_not_reveal_unknown_addresses(api_client, doctor):
    response = api_client.post(
        "/api/accounts/auth/password-reset/", {"email": "nobody@example.test"}, format="json"
    )
    assert response.status_code == 202
    assert mail.outbox == []


def test_password_reset_end_to_end(
    api_client, token_client, doctor, django_capture_on_commit_callbacks
):
    other_session_token = token_client(doctor)
    with django_capture_on_commit_callbacks(execute=True):
        response = api_client.post(
            "/api/accounts/auth/password-reset/", {"email": "DOC@example.test"}, format="json"
        )
    assert response.status_code == 202
    assert len(mail.outbox) == 1
    uid, token = re.search(r"uid=([^&\s]+)&token=(\S+)", mail.outbox[0].body).groups()

    confirm = "/api/accounts/auth/password-reset/confirm/"
    weak = api_client.post(
        confirm, {"uid": uid, "token": token, "new_password": "123"}, format="json"
    )
    assert weak.status_code == 400
    assert "new_password" in weak.json()["error"]["details"]

    new_password = "a-much-better-passphrase-42"
    payload = {"uid": uid, "token": token, "new_password": new_password}
    assert api_client.post(confirm, payload, format="json").status_code == 204
    doctor.refresh_from_db()
    assert doctor.check_password(new_password)
    assert other_session_token.get(ME).status_code == 401  # tokens revoked
    # The link works once only.
    assert api_client.post(confirm, payload, format="json").status_code == 400
    assert AuditEntry.objects.filter(action="password_reset", actor_id=doctor.pk).exists()


def test_password_reset_with_a_bad_token_fails(api_client, doctor):
    response = api_client.post(
        "/api/accounts/auth/password-reset/confirm/",
        {"uid": "bad", "token": "bad", "new_password": "a-much-better-passphrase-42"},
        format="json",
    )
    assert response.status_code == 400


# -- sign-in with the code switched off -------------------------------------------------


def test_with_codes_off_the_password_alone_signs_in(api_client, doctor, settings):
    settings.SIGNIN_CODE_REQUIRED = False
    response = api_client.post(LOGIN, CREDENTIALS, format="json")
    assert response.status_code == 200
    assert mail.outbox == []
    assert api_client.get(RECORDS).status_code == 200
    entry = AuditEntry.objects.get(action="login")
    assert entry.details["mfa"] is False


def test_with_codes_off_a_wrong_password_is_still_refused(api_client, doctor, settings):
    settings.SIGNIN_CODE_REQUIRED = False
    response = api_client.post(LOGIN, {"username": "doc", "password": "wrong"}, format="json")
    assert response.status_code == 401


def test_with_codes_off_token_sign_in_returns_a_token(api_client, doctor, settings):
    settings.SIGNIN_CODE_REQUIRED = False
    response = api_client.post(LOGIN, {**CREDENTIALS, "mode": "token"}, format="json")
    assert response.status_code == 200
    assert response.json()["token"]
