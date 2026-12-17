"""Risky actions ask for a recently confirmed authenticator code; admins can reset a lost one."""

import time

import pytest
from django_otp.plugins.otp_static.models import StaticDevice
from django_otp.plugins.otp_totp.models import TOTPDevice

from apps.accounts.models import ApiToken
from apps.audit.models import AuditEntry
from apps.core.roles import Role
from tests.otp import current_code

pytestmark = pytest.mark.django_db

STEP_UP = "/api/accounts/auth/step-up/"
ASSIGNMENTS = "/api/accounts/role-assignments/"
USERS = "/api/accounts/users/"
LOGIN = "/api/accounts/auth/login/"


@pytest.fixture
def admin_user(make_user, tenant_a):
    return make_user("step-admin", tenant_a, [Role.TENANT_ADMIN])


@pytest.fixture
def newcomer(make_user, tenant_a):
    return make_user("step-new", tenant_a)


def grant(client, user):
    return client.post(ASSIGNMENTS, {"user": str(user.id), "role": "nurse"}, format="json")


def code_of(user):
    return current_code(TOTPDevice.objects.get(user=user, confirmed=True))


def test_a_risky_action_asks_for_a_code_and_goes_ahead_once_it_is_given(
    signed_in, admin_user, newcomer
):
    client = signed_in(admin_user, fresh=False)
    refused = grant(client, newcomer)
    assert refused.status_code == 403
    assert refused.json()["error"]["code"] == "step_up_required"

    assert (
        client.post(STEP_UP, {"otp_token": code_of(admin_user)}, format="json").status_code == 204
    )
    assert grant(client, newcomer).status_code == 201
    assert AuditEntry.objects.filter(action="mfa_confirm", actor_id=admin_user.pk).exists()


def test_a_wrong_code_is_refused_without_signing_the_user_out(signed_in, admin_user, newcomer):
    client = signed_in(admin_user, fresh=False)
    response = client.post(STEP_UP, {"otp_token": "000000"}, format="json")
    assert response.status_code == 400  # not 401: the person stays signed in
    assert response.json()["error"]["code"] == "invalid_otp"
    assert AuditEntry.objects.filter(action="login_failed", reason="invalid_step_up").exists()
    assert grant(client, newcomer).status_code == 403


def test_the_confirmation_lasts_ten_minutes(signed_in, admin_user, newcomer):
    client = signed_in(admin_user)
    session = client.session
    session["stepped_up_at"] = time.time() - 11 * 60
    session.save()
    assert grant(client, newcomer).json()["error"]["code"] == "step_up_required"
    session["stepped_up_at"] = time.time() - 9 * 60
    session.save()
    assert grant(client, newcomer).status_code == 201


def test_everyday_actions_never_ask(signed_in, admin_user):
    client = signed_in(admin_user, fresh=False)
    assert client.get(USERS).status_code == 200


def test_someone_not_allowed_is_refused_plainly_not_asked_for_a_code(
    signed_in, make_user, tenant_a
):
    nurse = signed_in(make_user("step-nurse", tenant_a, [Role.NURSE]), fresh=False)
    response = nurse.post(ASSIGNMENTS, {"user": "x", "role": "nurse"}, format="json")
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "permission_denied"


def test_a_bearer_token_confirms_the_same_way(token_client, admin_user, newcomer):
    client = token_client(admin_user, fresh=False)
    TOTPDevice.objects.create(user=admin_user, name="phone", confirmed=True)
    assert grant(client, newcomer).json()["error"]["code"] == "step_up_required"
    assert (
        client.post(STEP_UP, {"otp_token": code_of(admin_user)}, format="json").status_code == 204
    )
    assert ApiToken.objects.get(user=admin_user).stepped_up_at is not None
    assert grant(client, newcomer).status_code == 201


def test_signing_in_counts_as_a_confirmation(api_client, admin_user, newcomer):
    from tests.otp import code_for

    credentials = {"username": "step-admin", "password": "not-a-real-password-123"}
    api_client.post(LOGIN, credentials, format="json")
    signed = api_client.post(
        LOGIN, {**credentials, "otp_token": code_for(admin_user, confirmed=False)}, format="json"
    )
    assert signed.status_code == 200
    assert grant(api_client, newcomer).status_code == 201


def test_the_rule_is_off_when_the_second_step_is_off(signed_in, admin_user, newcomer, settings):
    settings.SIGNIN_CODE_REQUIRED = False
    assert grant(signed_in(admin_user, mfa=False, fresh=False), newcomer).status_code == 201


# -- resetting a lost authenticator ----------------------------------------------------------


def test_an_admin_resets_a_lost_authenticator(
    signed_in, admin_user, make_user, tenant_a, api_client
):
    doctor = make_user("step-doc", tenant_a, [Role.DOCTOR])
    TOTPDevice.objects.create(user=doctor, name="phone", confirmed=True)
    StaticDevice.objects.create(user=doctor, name="Recovery codes", confirmed=True)
    ApiToken.issue(doctor, ttl=__import__("datetime").timedelta(hours=1), mfa_verified=True)

    response = signed_in(admin_user).post(f"{USERS}{doctor.id}/reset-authenticator/")
    assert response.status_code == 200
    assert not TOTPDevice.objects.filter(user=doctor).exists()
    assert not StaticDevice.objects.filter(user=doctor).exists()
    assert not ApiToken.objects.usable().filter(user=doctor).exists()
    assert AuditEntry.objects.filter(action="update", resource="accounts.user").exists()

    # They sign in with the password and set up a new one.
    credentials = {"username": "step-doc", "password": "not-a-real-password-123"}
    answer = api_client.post(LOGIN, credentials, format="json")
    assert answer.json()["error"]["code"] == "mfa_setup_required"


def test_only_an_admin_who_just_confirmed_may_reset(signed_in, admin_user, make_user, tenant_a):
    doctor = make_user("step-doc2", tenant_a, [Role.DOCTOR])
    url = f"{USERS}{doctor.id}/reset-authenticator/"
    assert signed_in(make_user("step-nurse2", tenant_a, [Role.NURSE])).post(url).status_code == 403
    stale = signed_in(admin_user, fresh=False).post(url)
    assert stale.json()["error"]["code"] == "step_up_required"
