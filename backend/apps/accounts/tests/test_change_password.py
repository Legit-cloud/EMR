"""Changing your own password needs the current password and a fresh authenticator code.
Requirement IDs: SEC-02 (own account only), SEC-03 (audited), SEC-06 (validated)."""

from datetime import timedelta

import pytest
from django_otp.plugins.otp_totp.models import TOTPDevice

from apps.accounts.models import ApiToken
from apps.audit.models import AuditEntry
from apps.core.roles import Role
from tests.otp import current_code

pytestmark = pytest.mark.django_db

URL = "/api/accounts/auth/change-password/"
OLD = "x-synthetic-pass-1"
NEW = "a-better-synthetic-pass-9"


@pytest.fixture
def user(make_user, tenant_a, otp_device):
    u = make_user("changer", tenant_a, [Role.NURSE])
    u.set_password(OLD)
    u.save()
    otp_device(u)
    return u


def body(user, **over):
    code = current_code(TOTPDevice.objects.get(user=user, confirmed=True))
    return {"current_password": OLD, "new_password": NEW, "otp_token": code, **over}


def test_sec_02_the_password_changes_with_the_old_one_and_a_code(signed_in, user):
    client = signed_in(user)
    assert client.post(URL, body(user), format="json").status_code == 204
    user.refresh_from_db()
    assert user.check_password(NEW)
    assert AuditEntry.objects.filter(action="password_change", actor_id=user.pk).exists()


def test_sec_02_a_wrong_code_changes_nothing(signed_in, user):
    client = signed_in(user)
    response = client.post(URL, body(user, otp_token="000000"), format="json")
    assert response.status_code == 400
    user.refresh_from_db()
    assert user.check_password(OLD)


def test_sec_02_a_wrong_current_password_changes_nothing(signed_in, user):
    client = signed_in(user)
    response = client.post(URL, body(user, current_password="not-it"), format="json")
    assert response.status_code == 400
    assert response.json()["error"]["code"] == "wrong_password"
    user.refresh_from_db()
    assert user.check_password(OLD)


def test_sec_06_a_weak_new_password_is_refused(signed_in, user):
    client = signed_in(user)
    response = client.post(URL, body(user, new_password="12345678"), format="json")
    assert response.status_code == 400
    user.refresh_from_db()
    assert user.check_password(OLD)


def test_sec_02_the_same_password_again_is_refused(signed_in, user):
    client = signed_in(user)
    assert client.post(URL, body(user, new_password=OLD), format="json").status_code == 400


def test_sec_02_other_bearer_tokens_stop_working_but_this_one_stays(token_client, user):
    mine = token_client(user)
    other_token, _ = ApiToken.issue(user, ttl=timedelta(hours=1), mfa_verified=True)
    assert mine.post(URL, body(user), format="json").status_code == 204
    other_token.refresh_from_db()
    assert other_token.revoked_at is not None
    assert mine.get("/api/accounts/auth/me/").status_code == 200


def test_sec_02_it_needs_a_signed_in_user(api_client, user):
    assert api_client.post(URL, body(user), format="json").status_code in (401, 403)
