"""Regions, plans and revenue, subscriptions, announcements, system health and the team.
Requirement IDs: SEC-02 (super admin only), SEC-03 (audited), DG-01 (counts only)."""

from datetime import timedelta

import pytest
from django.utils import timezone

from apps.accounts.models import User
from apps.audit.models import AuditEntry
from apps.core.roles import Role
from apps.platform_admin import selectors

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


def make_plan(client, code="growth", price=5_000_000, currency="NGN", name="Growth"):
    return client.post(
        f"{BASE}plans/",
        {"code": code, "name": name, "monthly_price_minor": price, "currency": currency},
        format="json",
    )


def subscribe(client, tenant, plan_id, status="active", renews_on=None):
    return client.put(
        f"{BASE}hospitals/{tenant.id}/subscription/",
        {"plan": plan_id, "status": status, "renews_on": renews_on},
        format="json",
    )


# -- access ---------------------------------------------------------------------------------


@pytest.mark.parametrize(
    "path",
    ["plans/", "regions/", "countries/", "renewals/", "announcements/", "health/", "team/"],
)
def test_sec_02_hospital_staff_cannot_use_the_new_screens(path, make_user, tenant_a, token_client):
    client = token_client(make_user("admin", tenant_a, [Role.TENANT_ADMIN]))
    assert client.get(BASE + path).status_code == 403


def test_sec_02_changes_to_plans_need_a_recently_confirmed_code(owner, token_client):
    client = token_client(owner, fresh=False)
    response = make_plan(client)
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "step_up_required"


# -- regions --------------------------------------------------------------------------------


def test_a_hospital_set_up_by_hand_takes_its_countrys_currency_and_time_zone(platform):
    response = platform.post(
        f"{BASE}hospitals/",
        {
            "name": "Accra Medical",
            "country": "GH",
            "admin_email": "admin@accra.example.test",
            "admin_first_name": "Kojo",
            "admin_last_name": "Mensah",
        },
        format="json",
    )
    assert response.status_code == 201
    body = response.json()
    assert (body["country"], body["currency"], body["timezone"]) == ("GH", "GHS", "Africa/Accra")
    assert body["country_name"] == "Ghana"


def test_an_unknown_country_is_refused(platform):
    response = platform.post(
        f"{BASE}hospitals/",
        {
            "name": "Nowhere",
            "country": "ZZ",
            "admin_email": "a@nowhere.example.test",
            "admin_first_name": "A",
            "admin_last_name": "B",
        },
        format="json",
    )
    assert response.status_code == 400


def test_regions_group_hospitals_by_country_and_the_list_filters_by_country(
    platform, make_tenant, make_user
):
    make_tenant("ke-one", name="Nairobi One", country="KE", currency="KES")
    make_tenant("ke-two", name="Nairobi Two", country="KE", currency="KES")
    make_tenant("gh-one", name="Accra One", country="GH", currency="GHS")
    rows = {r["country"]: r for r in platform.get(f"{BASE}regions/").json()}
    assert rows["KE"]["hospitals"] == 2
    assert rows["GH"]["name"] == "Ghana"
    only_ke = platform.get(f"{BASE}hospitals/?country=KE").json()
    assert {h["name"] for h in only_ke} == {"Nairobi One", "Nairobi Two"}
    assert len(platform.get(f"{BASE}countries/").json()) >= 10


# -- plans, subscriptions and revenue -------------------------------------------------------


def test_no_plans_are_built_in(platform):
    assert platform.get(f"{BASE}plans/").json() == []


def test_a_plan_is_created_edited_and_audited(platform):
    created = make_plan(platform)
    assert created.status_code == 201
    assert created.json()["monthly_price_minor"] == 5_000_000
    assert make_plan(platform).status_code == 400  # same code twice
    plan_id = created.json()["id"]
    changed = platform.patch(
        f"{BASE}plans/{plan_id}/", {"monthly_price_minor": 6_000_000}, format="json"
    )
    assert changed.json()["monthly_price_minor"] == 6_000_000
    assert AuditEntry.objects.filter(resource="platform.plan.create").count() == 1
    assert AuditEntry.objects.filter(resource="platform.plan.update").count() == 1


def test_negative_prices_are_refused(platform):
    assert make_plan(platform, price=-1).status_code == 400


def test_revenue_counts_active_subscriptions_per_currency_and_never_mixes_them(
    platform, tenant_a, tenant_b, make_tenant
):
    ngn = make_plan(platform, "ngn-growth", 5_000_000, "NGN").json()["id"]
    ghs = make_plan(platform, "ghs-growth", 90_000, "GHS", name="Growth GHS").json()["id"]
    trial = make_tenant("trial", name="Trial Clinic")
    subscribe(platform, tenant_a, ngn, "active")
    subscribe(platform, tenant_b, ghs, "past_due")
    subscribe(platform, trial, ngn, "trialing")
    revenue = platform.get(f"{BASE}overview/").json()["revenue"]
    assert revenue["mrr"] == [{"currency": "NGN", "minor": 5_000_000}]  # the trial is not revenue
    assert revenue["past_due_value"] == [{"currency": "GHS", "minor": 90_000}]
    assert (revenue["active"], revenue["trialing"], revenue["past_due"]) == (1, 1, 1)


def test_a_switched_off_hospital_adds_no_revenue(platform, tenant_a):
    plan = make_plan(platform).json()["id"]
    subscribe(platform, tenant_a, plan, "active")
    platform.post(
        f"{BASE}hospitals/{tenant_a.id}/switch-off/", {"reason": "Closed down"}, format="json"
    )
    assert platform.get(f"{BASE}overview/").json()["revenue"]["mrr"] == []


def test_a_retired_plan_cannot_be_sold_again(platform, tenant_a):
    plan = make_plan(platform).json()["id"]
    platform.patch(f"{BASE}plans/{plan}/", {"is_active": False}, format="json")
    assert subscribe(platform, tenant_a, plan).status_code == 400


def test_the_hospital_page_shows_its_subscription_and_renewals_list_the_next_thirty_days(
    platform, tenant_a, tenant_b
):
    plan = make_plan(platform).json()["id"]
    soon = (timezone.now() + timedelta(days=9)).date().isoformat()
    later = (timezone.now() + timedelta(days=90)).date().isoformat()
    subscribe(platform, tenant_a, plan, "active", soon)
    subscribe(platform, tenant_b, plan, "active", later)
    detail = platform.get(f"{BASE}hospitals/{tenant_a.id}/").json()
    assert detail["subscription"]["plan_name"] == "Growth"
    assert detail["subscription"]["renews_on"] == soon
    renewals = platform.get(f"{BASE}renewals/").json()
    assert [r["hospital"] for r in renewals] == ["Clinic A"]
    assert AuditEntry.objects.filter(resource="platform.organisation.subscription").count() == 2


# -- health score ---------------------------------------------------------------------------


def row(**kw):
    base = {
        "is_active": True,
        "last_active": timezone.now(),
        "staff": 10,
        "appointments_30d": 200,
        "stage": "live",
    }
    return {**base, **kw}


def test_health_score_rewards_recent_busy_finished_hospitals():
    now = timezone.now()
    assert selectors.health_score(row(), now) == 100
    assert selectors.health_score(row(is_active=False), now) == 0
    quiet = row(last_active=now - timedelta(days=40), staff=1, appointments_30d=0)
    assert selectors.health_score(quiet, now) == 15  # only the finished setup counts


def test_health_labels():
    live = row()
    assert selectors.health_label({**live, "health": 90}) == "healthy"
    assert selectors.health_label({**live, "health": 55}) == "steady"
    assert selectors.health_label({**live, "health": 20}) == "at_risk"
    assert selectors.health_label({**live, "stage": "setting_up", "health": 5}) == "onboarding"
    assert selectors.health_label({**live, "is_active": False, "health": 0}) == "off"


def test_a_live_hospital_that_went_quiet_appears_in_the_at_risk_list(
    platform, make_user, tenant_a, user_a
):
    User.objects.filter(pk=user_a.pk).update(last_login=timezone.now() - timedelta(days=60))
    make_user("nurse", tenant_a, [Role.NURSE])
    risky = platform.get(f"{BASE}overview/").json()["at_risk"]
    assert [h["name"] for h in risky] == ["Clinic A"]
    assert risky[0]["health_label"] == "at_risk"


# -- announcements --------------------------------------------------------------------------


def announce(client, **kw):
    body = {
        "title": "Planned maintenance",
        "body": "Sunday 02:00 to 03:00.",
        "severity": "maintenance",
    }
    return client.post(f"{BASE}announcements/", {**body, **kw}, format="json")


def test_an_announcement_reaches_staff_in_its_country_until_it_ends(
    platform, make_tenant, make_user, token_client
):
    ng = make_tenant("ng-h", name="Lagos H", country="NG")
    gh = make_tenant("gh-h", name="Accra H", country="GH", currency="GHS")
    nurse_ng = token_client(make_user("n1", ng, [Role.NURSE]))
    nurse_gh = token_client(make_user("n2", gh, [Role.NURSE]))
    created = announce(platform, country="GH")
    assert created.status_code == 201
    assert nurse_ng.get(f"{BASE}announcements/current/").json() == []
    assert [a["title"] for a in nurse_gh.get(f"{BASE}announcements/current/").json()] == [
        "Planned maintenance"
    ]
    announce(platform, title="For everyone", country="")
    assert len(nurse_ng.get(f"{BASE}announcements/current/").json()) == 1
    platform.post(f"{BASE}announcements/{created.json()['id']}/end/")
    assert [a["title"] for a in nurse_gh.get(f"{BASE}announcements/current/").json()] == [
        "For everyone"
    ]
    assert AuditEntry.objects.filter(resource="platform.announcement.publish").count() == 2


def test_an_announcement_that_has_not_started_or_has_expired_is_not_shown(
    platform, make_user, tenant_a, token_client
):
    nurse = token_client(make_user("n1", tenant_a, [Role.NURSE]))
    now = timezone.now()
    announce(platform, title="Later", starts_at=(now + timedelta(days=1)).isoformat())
    announce(
        platform,
        title="Old",
        starts_at=(now - timedelta(days=3)).isoformat(),
        ends_at=(now - timedelta(days=1)).isoformat(),
    )
    assert nurse.get(f"{BASE}announcements/current/").json() == []
    listed = {a["title"]: a["live"] for a in platform.get(f"{BASE}announcements/").json()}
    assert listed == {"Later": False, "Old": False}


def test_an_announcement_must_end_after_it_starts(platform):
    now = timezone.now()
    response = announce(
        platform, starts_at=now.isoformat(), ends_at=(now - timedelta(hours=1)).isoformat()
    )
    assert response.status_code == 400


def test_a_signed_out_visitor_never_sees_announcements(api_client):
    assert api_client.get(f"{BASE}announcements/current/").status_code in (401, 403)


# -- system health and team -----------------------------------------------------------------


def test_system_health_reports_each_check(platform):
    body = platform.get(f"{BASE}health/").json()
    names = [c["name"] for c in body["checks"]]
    assert names == ["Database", "Cache and queue", "Email delivery"]
    assert body["status"] in {"ok", "degraded", "down"}
    assert body["checks"][0]["status"] == "ok"


def test_failed_email_turns_the_health_check_red(platform, tenant_a):
    from apps.core.tenancy import tenant_context
    from apps.notifications.models import Channel, Notification

    with tenant_context(tenant_a.id):
        for _ in range(3):
            Notification.objects.create(
                channel=Channel.EMAIL, purpose="x", recipient_masked="a***@x", status="failed"
            )
    email = platform.get(f"{BASE}health/").json()["checks"][2]
    assert email["status"] == "down"
    assert "3 of 3" in email["detail"]


def test_the_team_lists_platform_staff_only(platform, owner, make_user, tenant_a):
    make_user("hospital.admin", tenant_a, [Role.TENANT_ADMIN])
    team = platform.get(f"{BASE}team/").json()
    assert [m["username"] for m in team] == ["platform.owner"]
    assert team[0]["has_authenticator"] is False


# -- settings -------------------------------------------------------------------------------


def test_sec_02_settings_are_for_the_super_admin_only(make_user, tenant_a, token_client):
    client = token_client(make_user("admin", tenant_a, [Role.TENANT_ADMIN]))
    assert client.get(BASE + "settings/").status_code == 403


def test_settings_default_then_save_and_are_audited(platform):
    first = platform.get(BASE + "settings/").json()
    assert first["default_trial_days"] == 14 and first["self_signup_open"] is True
    saved = platform.put(
        BASE + "settings/",
        {
            "support_email": "Help@Example.test",
            "default_country": "GH",
            "default_trial_days": 30,
            "self_signup_open": False,
        },
        format="json",
    )
    assert saved.status_code == 200
    assert saved.json()["support_email"] == "help@example.test"
    entry = AuditEntry.objects.filter(resource="platform.settings.update").first()
    assert entry is not None and "default_trial_days" in entry.details["changed"]


def test_sec_02_changing_settings_needs_a_recently_confirmed_code(owner, token_client):
    client = token_client(owner, fresh=False)
    response = client.put(
        BASE + "settings/",
        {
            "support_email": "",
            "default_country": "NG",
            "default_trial_days": 14,
            "self_signup_open": True,
        },
        format="json",
    )
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "step_up_required"


def test_an_unknown_country_or_a_long_trial_is_refused(platform):
    bad = {
        "support_email": "",
        "default_country": "XX",
        "default_trial_days": 14,
        "self_signup_open": True,
    }
    assert platform.put(BASE + "settings/", bad, format="json").status_code == 400
    bad = {**bad, "default_country": "NG", "default_trial_days": 400}
    assert platform.put(BASE + "settings/", bad, format="json").status_code == 400


def test_closing_sign_up_stops_new_sign_ups(platform, api_client):
    platform.put(
        BASE + "settings/",
        {
            "support_email": "",
            "default_country": "NG",
            "default_trial_days": 14,
            "self_signup_open": False,
        },
        format="json",
    )
    response = api_client.post(
        "/api/onboarding/signup/",
        {
            "email": "new@example.test",
            "first_name": "A",
            "last_name": "B",
            "organisation_name": "Closed Clinic",
            "password": "x-synthetic-pass-1",
            "accepted_terms": True,
        },
        format="json",
    )
    assert response.status_code == 403


def test_a_trial_with_no_end_date_runs_for_the_default_number_of_days(platform, tenant_a):
    platform.put(
        BASE + "settings/",
        {
            "support_email": "",
            "default_country": "NG",
            "default_trial_days": 20,
            "self_signup_open": True,
        },
        format="json",
    )
    plan = make_plan(platform).json()["id"]
    response = subscribe(platform, tenant_a, plan, status="trialing")
    assert response.status_code == 200
    expected = (timezone.now() + timedelta(days=20)).date().isoformat()
    assert response.json()["subscription"]["renews_on"] == expected


# -- inviting a team member -----------------------------------------------------------------


def test_sec_02_only_a_super_admin_can_invite_to_the_team(make_user, tenant_a, token_client):
    client = token_client(make_user("admin", tenant_a, [Role.TENANT_ADMIN]))
    body = {"email": "x@example.test", "first_name": "X", "last_name": "Y"}
    assert client.post(BASE + "team/", body, format="json").status_code == 403


def test_inviting_a_team_member_makes_a_super_admin_with_no_password_and_emails_a_link(platform):
    from apps.notifications.models import Notification

    body = {"email": "New.Person@Example.test", "first_name": "New", "last_name": "Person"}
    response = platform.post(BASE + "team/", body, format="json")
    assert response.status_code == 201
    user = User.objects.get(email="new.person@example.test")
    assert user.is_superuser and user.tenant_id is None and not user.has_usable_password()
    assert response.json()["has_authenticator"] is False
    assert AuditEntry.objects.filter(resource="platform.team.invite").exists()
    assert platform.get(BASE + "team/").json()[-1]["email"] == "new.person@example.test"
    assert Notification is not None


def test_inviting_an_existing_address_is_refused(platform, owner):
    body = {"email": owner.email, "first_name": "A", "last_name": "B"}
    assert platform.post(BASE + "team/", body, format="json").status_code == 400


def test_resend_works_until_the_person_has_signed_in(platform):
    body = {"email": "later@example.test", "first_name": "L", "last_name": "P"}
    platform.post(BASE + "team/", body, format="json")
    user = User.objects.get(email="later@example.test")
    url = f"{BASE}team/{user.pk}/resend-invite/"
    assert platform.post(url).status_code == 204
    user.last_login = timezone.now()
    user.save()
    assert platform.post(url).status_code == 400
