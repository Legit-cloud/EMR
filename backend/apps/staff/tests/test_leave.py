"""Leave requests: anyone on the staff list asks, HR, administrators and the clinical
director decide, and everyone else sees only their own."""

from datetime import timedelta

import pytest
from django.core import mail
from django.utils import timezone

from apps.core.roles import Role
from apps.staff.models import StaffProfile

pytestmark = pytest.mark.django_db

LEAVE = "/api/staff/leave/"


@pytest.fixture
def staff_client(make_user, tenant_a, signed_in, as_tenant):
    def make(username, role=Role.NURSE):
        user = make_user(username, tenant_a, [role], first_name=username.title(), last_name="T")
        with as_tenant(tenant_a):
            StaffProfile.objects.create(user=user, staff_type="non_clinical")
        return user, signed_in(user)

    return make


def body(start=None, days=3, **extra):
    start = start or timezone.localdate() + timedelta(days=10)
    return {
        "leave_type": "annual",
        "start_date": start.isoformat(),
        "end_date": (start + timedelta(days=days - 1)).isoformat(),
        "reason": "Family visit",
        **extra,
    }


def test_staff_ask_for_leave_and_see_only_their_own(staff_client):
    _, nurse = staff_client("nurse1")
    _, other = staff_client("nurse2")
    created = nurse.post(LEAVE, body(), format="json")
    assert created.status_code == 201, created.json()
    assert created.json()["status"] == "pending" and created.json()["days"] == 3
    assert len(nurse.get(LEAVE).json()["results"]) == 1
    assert other.get(LEAVE).json()["results"] == []
    assert other.get(f"{LEAVE}{created.json()['id']}/").status_code == 404


def test_a_user_with_no_profile_gets_one_when_asking(make_user, tenant_a, signed_in):
    user = make_user("fresh", tenant_a, [Role.PHARMACIST])
    assert signed_in(user).post(LEAVE, body(), format="json").status_code == 201
    assert StaffProfile.all_tenants.filter(user=user).exists()


def test_the_last_day_cannot_precede_the_first(staff_client):
    _, nurse = staff_client("nurse1")
    payload = body()
    payload["end_date"] = (timezone.localdate() + timedelta(days=1)).isoformat()
    assert nurse.post(LEAVE, payload, format="json").status_code == 400


def test_overlapping_requests_are_refused(staff_client):
    _, nurse = staff_client("nurse1")
    assert nurse.post(LEAVE, body(), format="json").status_code == 201
    assert nurse.post(LEAVE, body(), format="json").status_code == 409


@pytest.mark.parametrize("role", [Role.HR, Role.TENANT_ADMIN, Role.CLINICAL_DIRECTOR])
def test_deciders_see_everyones_requests_and_approve(role, staff_client):
    _, nurse = staff_client("nurse1")
    _, decider = staff_client("boss", role)
    leave = nurse.post(LEAVE, body(), format="json").json()
    assert [r["id"] for r in decider.get(LEAVE).json()["results"]] == [leave["id"]]
    response = decider.post(f"{LEAVE}{leave['id']}/approve/", {"note": "Enjoy"}, format="json")
    assert response.status_code == 200 and response.json()["status"] == "approved"
    assert response.json()["decision_note"] == "Enjoy"


def test_an_ordinary_member_of_staff_cannot_decide(staff_client):
    _, nurse = staff_client("nurse1")
    _, other = staff_client("nurse2")
    leave = nurse.post(LEAVE, body(), format="json").json()
    assert other.post(f"{LEAVE}{leave['id']}/approve/", {}, format="json").status_code == 403
    assert nurse.post(f"{LEAVE}{leave['id']}/reject/", {}, format="json").status_code == 403


def test_a_decision_emails_the_requester(staff_client, django_capture_on_commit_callbacks):
    _, nurse = staff_client("nurse1")
    _, hr = staff_client("hr1", Role.HR)
    leave = nurse.post(LEAVE, body(), format="json").json()
    with django_capture_on_commit_callbacks(execute=True):
        hr.post(f"{LEAVE}{leave['id']}/reject/", {"note": "Short staffed"}, format="json")
    assert any(m.to == ["nurse1@example.test"] and "not approved" in m.subject for m in mail.outbox)


def test_nobody_decides_their_own_request_or_decides_twice(staff_client):
    _, hr = staff_client("hr1", Role.HR)
    _, boss = staff_client("boss", Role.TENANT_ADMIN)
    mine = hr.post(LEAVE, body(), format="json").json()
    assert hr.post(f"{LEAVE}{mine['id']}/approve/", {}, format="json").status_code == 409
    assert boss.post(f"{LEAVE}{mine['id']}/approve/", {}, format="json").status_code == 200
    assert boss.post(f"{LEAVE}{mine['id']}/reject/", {}, format="json").status_code == 409


def test_only_the_requester_cancels(staff_client):
    _, nurse = staff_client("nurse1")
    _, hr = staff_client("hr1", Role.HR)
    leave = nurse.post(LEAVE, body(), format="json").json()
    assert hr.post(f"{LEAVE}{leave['id']}/cancel/").status_code == 409
    cancelled = nurse.post(f"{LEAVE}{leave['id']}/cancel/")
    assert cancelled.status_code == 200 and cancelled.json()["status"] == "cancelled"
    # The days are free again.
    assert nurse.post(LEAVE, body(), format="json").status_code == 201


def test_patients_and_other_tenants_never_see_leave(
    staff_client, make_user, tenant_a, tenant_b, signed_in
):
    _, nurse = staff_client("nurse1")
    nurse.post(LEAVE, body(), format="json")
    patient = signed_in(make_user("pat", tenant_a, [Role.PATIENT]))
    assert patient.get(LEAVE).status_code == 403
    outsider = signed_in(make_user("hr-b", tenant_b, [Role.HR]))
    assert outsider.get(LEAVE).json()["results"] == []
