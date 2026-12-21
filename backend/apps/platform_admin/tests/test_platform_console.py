"""The platform console: who may use it, what it changes, and what it never shows.
Requirement IDs: SEC-02 (super admin only), SEC-03 (every action audited with its reason),
SEC-07 (no patient data crosses to the platform), DG-01 (counts, not records)."""

import pytest

from apps.accounts.models import User
from apps.audit.models import AuditEntry
from apps.core.errors import TenantInactive
from apps.core.roles import Role
from apps.notifications.models import Notification
from apps.onboarding.models import OnboardingProfile
from apps.tenants import selectors as tenant_selectors

pytestmark = pytest.mark.django_db

BASE = "/api/platform/"


@pytest.fixture
def owner(db):
    return User.objects.create_superuser(
        "platform.owner", "owner@example.test", "x-synthetic-pass-1"
    )


@pytest.fixture
def platform(owner, token_client):
    return token_client(owner)


def switch_off(client, tenant, reason="Unpaid account for ninety days"):
    return client.post(
        f"{BASE}hospitals/{tenant.id}/switch-off/", {"reason": reason}, format="json"
    )


# -- who may use it (SEC-02) -----------------------------------------------------------------


def test_sec_02_anonymous_callers_are_refused(api_client):
    assert api_client.get(f"{BASE}overview/").status_code in (401, 403)


@pytest.mark.parametrize("role", [Role.TENANT_ADMIN, Role.CLINICAL_DIRECTOR, Role.DOCTOR])
def test_sec_02_hospital_staff_cannot_use_the_console(role, make_user, tenant_a, token_client):
    client = token_client(make_user("staff", tenant_a, [role]))
    for path in ("overview/", "hospitals/", f"hospitals/{tenant_a.id}/", "activity/"):
        assert client.get(BASE + path).status_code == 403, path
    assert switch_off(client, tenant_a).status_code == 403
    tenant_a.refresh_from_db()
    assert tenant_a.is_active


def test_sec_02_a_super_admin_needs_the_authenticator_code(owner, token_client):
    assert token_client(owner, mfa=False).get(f"{BASE}overview/").status_code == 403


def test_sec_02_changes_need_a_recently_confirmed_code(owner, token_client, tenant_a):
    client = token_client(owner, fresh=False)
    assert client.get(f"{BASE}overview/").status_code == 200
    response = switch_off(client, tenant_a)
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "step_up_required"


def test_me_says_who_is_a_platform_admin(owner, make_user, tenant_a, token_client):
    assert token_client(owner).get("/api/accounts/auth/me/").json()["is_platform_admin"] is True
    staff = token_client(make_user("a", tenant_a, [Role.TENANT_ADMIN]))
    assert staff.get("/api/accounts/auth/me/").json()["is_platform_admin"] is False


# -- switching a hospital off and on (SEC-03) ------------------------------------------------


def test_switching_off_needs_a_reason_and_changes_nothing_without_one(platform, tenant_a):
    response = switch_off(platform, tenant_a, reason=" ")
    assert response.status_code == 400
    assert response.json()["error"]["code"] == "reason_required"
    tenant_a.refresh_from_db()
    assert tenant_a.is_active


def test_sec_03_switching_off_is_audited_with_the_reason(platform, owner, tenant_a):
    response = switch_off(platform, tenant_a)
    assert response.status_code == 200
    assert response.json()["is_active"] is False
    entry = AuditEntry.objects.get(resource="platform.organisation.switch_off")
    assert entry.reason == "Unpaid account for ninety days"
    assert entry.actor_label == "platform.owner"
    assert entry.object_id == str(tenant_a.id)
    assert entry.tenant_id is None  # the platform's own chain


def test_a_switched_off_hospital_is_refused_and_keeps_its_records(
    platform, tenant_a, user_a, token_client
):
    from apps.tenants.selectors import resolve_tenant_id

    assert resolve_tenant_id(user_a, "") == tenant_a.id
    switch_off(platform, tenant_a)
    with pytest.raises(TenantInactive):
        resolve_tenant_id(user_a, "")
    assert User.objects.filter(pk=user_a.pk).exists()
    platform.post(
        f"{BASE}hospitals/{tenant_a.id}/switch-on/", {"reason": "Paid in full"}, format="json"
    )
    assert resolve_tenant_id(user_a, "") == tenant_a.id


def test_switching_off_twice_is_refused(platform, tenant_a):
    assert switch_off(platform, tenant_a).status_code == 200
    assert switch_off(platform, tenant_a).status_code == 400


def test_an_unknown_hospital_is_not_found(platform):
    response = platform.get(f"{BASE}hospitals/00000000-0000-4000-8000-000000000000/")
    assert response.status_code == 404


# -- setting a hospital up by hand ----------------------------------------------------------


def test_provisioning_creates_the_hospital_its_administrator_and_an_invitation(platform, owner):
    response = platform.post(
        f"{BASE}hospitals/",
        {
            "name": "Palm Grove Clinic",
            "admin_email": "Admin@PalmGrove.example.test",
            "admin_first_name": "Osas",
            "admin_last_name": "Igbinedion",
        },
        format="json",
    )
    assert response.status_code == 201
    body = response.json()
    assert body["name"] == "Palm Grove Clinic"
    assert body["stage"] == "not_started"
    assert [a["email"] for a in body["administrators"]] == ["admin@palmgrove.example.test"]
    admin = User.objects.get(email="admin@palmgrove.example.test")
    assert not admin.has_usable_password()
    assert OnboardingProfile.all_tenants.filter(tenant_id=body["id"]).exists()
    assert Notification.all_tenants.filter(tenant_id=body["id"], purpose="password_link").exists()
    assert AuditEntry.objects.filter(resource="platform.organisation.provision").count() == 1


def test_provisioning_refuses_an_email_that_is_already_in_use(platform, make_user, tenant_a):
    make_user("taken", tenant_a, [Role.NURSE], email="taken@example.test")
    response = platform.post(
        f"{BASE}hospitals/",
        {
            "name": "Another",
            "admin_email": "taken@example.test",
            "admin_first_name": "A",
            "admin_last_name": "B",
        },
        format="json",
    )
    assert response.status_code == 400
    assert not tenant_selectors.organisations() or all(
        o["name"] != "Another" for o in tenant_selectors.organisations()
    )


def test_the_invitation_can_be_sent_again_until_the_administrator_signs_in(platform):
    created = platform.post(
        f"{BASE}hospitals/",
        {
            "name": "Riverbend Health",
            "admin_email": "admin@riverbend.example.test",
            "admin_first_name": "Effiong",
            "admin_last_name": "Etim",
        },
        format="json",
    ).json()
    admin_id = created["administrators"][0]["id"]
    url = f"{BASE}hospitals/{created['id']}/administrators/{admin_id}/resend-invite/"
    assert platform.post(url).status_code == 204
    User.objects.filter(pk=admin_id).update(last_login="2026-12-01T09:00:00Z")
    assert platform.post(url).status_code == 400


# -- what the console shows (SEC-07, DG-01) -------------------------------------------------


def test_the_list_counts_staff_and_filters_by_status(platform, tenant_a, tenant_b, make_user):
    make_user("n1", tenant_a, [Role.NURSE])
    make_user("d1", tenant_a, [Role.DOCTOR])
    make_user("p1", tenant_a, [Role.PATIENT])
    switch_off(platform, tenant_b)
    rows = {r["name"]: r for r in platform.get(f"{BASE}hospitals/").json()}
    assert rows["Clinic A"]["staff"] == 2  # the patient login is not staff
    assert rows["Clinic B"]["is_active"] is False
    off = platform.get(f"{BASE}hospitals/?status=off").json()
    assert [r["name"] for r in off] == ["Clinic B"]
    found = platform.get(f"{BASE}hospitals/?q=clinic a").json()
    assert [r["name"] for r in found] == ["Clinic A"]


def test_dg_01_the_console_carries_counts_never_patient_details(platform, tenant_a):
    from apps.core.tenancy import tenant_context
    from apps.patients.models import Patient

    with tenant_context(tenant_a.id):
        Patient.objects.create(
            first_name="Zainab", last_name="Distinctivename", date_of_birth="1990-01-01"
        )
    detail = platform.get(f"{BASE}hospitals/{tenant_a.id}/")
    assert detail.json()["patients"] == 1
    for path in ("overview/", "hospitals/", f"hospitals/{tenant_a.id}/", "activity/"):
        assert "Distinctivename" not in platform.get(BASE + path).content.decode()


def test_the_overview_adds_up_and_leaves_out_switched_off_hospitals(
    platform, tenant_a, tenant_b, make_user
):
    make_user("n1", tenant_a, [Role.NURSE])
    make_user("n2", tenant_b, [Role.NURSE])
    switch_off(platform, tenant_b)
    totals = platform.get(f"{BASE}overview/").json()["totals"]
    assert totals["hospitals"] == 2
    assert totals["switched_off"] == 1
    assert totals["staff"] == 1


def test_notes_are_kept_per_hospital_and_audited(platform, tenant_a, tenant_b):
    url = f"{BASE}hospitals/{tenant_a.id}/notes/"
    assert platform.post(url, {"body": "  "}, format="json").status_code == 400
    created = platform.post(url, {"body": "Asked for a bed module demo"}, format="json")
    assert created.status_code == 201
    assert created.json()["author"] == "platform.owner"
    assert [n["body"] for n in platform.get(url).json()] == ["Asked for a bed module demo"]
    assert platform.get(f"{BASE}hospitals/{tenant_b.id}/notes/").json() == []
    assert AuditEntry.objects.filter(resource="platform.organisation.note").count() == 1


def test_the_activity_list_shows_platform_actions_newest_first(platform, tenant_a, tenant_b):
    switch_off(platform, tenant_a)
    platform.post(
        f"{BASE}hospitals/{tenant_a.id}/switch-on/", {"reason": "Paid in full"}, format="json"
    )
    rows = platform.get(f"{BASE}activity/").json()
    assert [r["what"] for r in rows] == ["organisation.switch_on", "organisation.switch_off"]
    assert rows[0]["reason"] == "Paid in full"
    only_b = platform.get(f"{BASE}activity/?hospital={tenant_b.id}").json()
    assert only_b == []
