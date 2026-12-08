"""Tenant admins manage users and role assignments of their own organisation."""

import pytest
from django.core import mail

from apps.accounts.models import ApiToken, RoleAssignment, User
from apps.audit.models import AuditEntry
from apps.core.roles import Role
from apps.tenants.models import Department, Facility

pytestmark = pytest.mark.django_db

USERS = "/api/accounts/users/"
ASSIGNMENTS = "/api/accounts/role-assignments/"


@pytest.fixture
def admin(make_user, tenant_a, signed_in):
    return signed_in(make_user("admin", tenant_a, [Role.TENANT_ADMIN]))


def test_tenant_admin_invites_a_user_into_their_tenant(
    admin, tenant_a, django_capture_on_commit_callbacks
):
    with django_capture_on_commit_callbacks(execute=True):
        response = admin.post(
            USERS, {"username": "newdoc", "email": "newdoc@example.test"}, format="json"
        )
    assert response.status_code == 201
    user = User.objects.get(username="newdoc")
    assert user.tenant_id == tenant_a.id
    assert not user.has_usable_password()
    assert mail.outbox[0].to == ["newdoc@example.test"]
    assert AuditEntry.objects.filter(action="create", resource="accounts.user").exists()


def test_tenant_admin_lists_only_their_tenants_users(admin, user_a, user_b):
    usernames = [u["username"] for u in admin.get(USERS).json()["results"]]
    assert "alice" in usernames and "bola" not in usernames
    assert admin.get(f"{USERS}{user_b.id}/").status_code == 404


def test_deactivating_a_user_revokes_their_tokens(admin, user_a, token_client):
    client = token_client(user_a)
    response = admin.post(f"{USERS}{user_a.id}/deactivate/")
    assert response.status_code == 200
    assert response.json()["is_active"] is False
    assert not ApiToken.objects.usable().filter(user=user_a).exists()
    assert client.get("/api/accounts/auth/me/").status_code == 401


def test_users_cannot_be_deleted(admin, user_a):
    assert admin.delete(f"{USERS}{user_a.id}/").status_code == 405


@pytest.fixture
def newcomer(make_user, tenant_a):
    """Someone with no role yet: a person holds only one."""
    return make_user("newcomer", tenant_a)


def test_other_roles_cannot_manage_users(signed_in, user_a, make_user, tenant_a):
    assert signed_in(user_a).get(USERS).status_code == 403
    hr = signed_in(make_user("hr", tenant_a, [Role.HR]))
    assert hr.get(USERS).status_code == 200
    assert hr.post(USERS, {"username": "x"}, format="json").status_code == 403


def test_tenant_admin_assigns_roles_with_attributes(admin, newcomer, tenant_a, as_tenant):
    with as_tenant(tenant_a):
        facility = Facility.objects.create(name="Main", code="main")
        dept = Department.objects.create(facility=facility, name="Cardiology")
    response = admin.post(
        ASSIGNMENTS,
        {"user": str(newcomer.id), "role": "nurse", "department": str(dept.id)},
        format="json",
    )
    assert response.status_code == 201
    with as_tenant(tenant_a):
        assignment = RoleAssignment.objects.get(user=newcomer, role=Role.NURSE)
    assert assignment.facility_id == facility.id  # filled in from the department


def test_roles_cannot_be_assigned_to_another_tenants_user(admin, user_b):
    response = admin.post(ASSIGNMENTS, {"user": str(user_b.id), "role": "doctor"}, format="json")
    assert response.status_code == 400
    assert "user" in response.json()["error"]["details"]


def test_invitation_survives_a_mail_outage(admin, django_capture_on_commit_callbacks):
    """The email is queued: an unreachable mail server never fails the request."""
    from unittest import mock

    from apps.notifications.models import Notification

    with (
        mock.patch("django.core.mail.EmailMessage.send", side_effect=ConnectionRefusedError()),
        django_capture_on_commit_callbacks(execute=True),
    ):
        response = admin.post(
            USERS, {"username": "mailless", "email": "mailless@example.test"}, format="json"
        )
    assert response.status_code == 201, response.json()
    assert User.objects.filter(username="mailless").exists()
    note = Notification.all_tenants.get(purpose="password_link")
    assert note.recipient_masked == "m***@example.test"


# -- everyone invited is staff ---------------------------------------------------------


def test_an_invited_user_is_on_the_staff_list(admin, tenant_a, as_tenant):
    from apps.staff.models import StaffProfile, StaffType

    response = admin.post(
        USERS, {"username": "newhire", "email": "newhire@example.test"}, format="json"
    )
    assert response.status_code == 201
    with as_tenant(tenant_a):
        profile = StaffProfile.objects.get(user__username="newhire")
    assert profile.staff_type == StaffType.NON_CLINICAL
    listed = [p["user"] for p in admin.get("/api/staff/profiles/").json()["results"]]
    assert str(profile.user_id) in listed


def test_giving_a_clinical_role_sets_the_staff_type(admin, newcomer, tenant_a, as_tenant):
    from apps.staff.models import StaffProfile, StaffType

    admin.post(ASSIGNMENTS, {"user": str(newcomer.id), "role": "nurse"}, format="json")
    with as_tenant(tenant_a):
        profiles = StaffProfile.objects.filter(user=newcomer)
        assert profiles.count() == 1
        assert profiles.get().staff_type == StaffType.NURSE


def test_a_person_can_hold_only_one_role(admin, newcomer, tenant_a, as_tenant):
    first = admin.post(ASSIGNMENTS, {"user": str(newcomer.id), "role": "nurse"}, format="json")
    assert first.status_code == 201
    second = admin.post(
        ASSIGNMENTS, {"user": str(newcomer.id), "role": "pharmacist"}, format="json"
    )
    assert second.status_code == 400
    assert "already has" in second.json()["error"]["details"]["user"][0]
    with as_tenant(tenant_a):
        assert list(
            RoleAssignment.objects.filter(user=newcomer).values_list("role", flat=True)
        ) == [Role.NURSE]
    # Removing the role makes room for another.
    assignment_id = first.json()["id"]
    assert admin.delete(f"{ASSIGNMENTS}{assignment_id}/").status_code == 204
    again = admin.post(ASSIGNMENTS, {"user": str(newcomer.id), "role": "pharmacist"}, format="json")
    assert again.status_code == 201


def test_a_patient_is_not_staff(admin, newcomer, tenant_a, as_tenant):
    from apps.staff.models import StaffProfile

    admin.post(ASSIGNMENTS, {"user": str(newcomer.id), "role": "patient"}, format="json")
    with as_tenant(tenant_a):
        assert not StaffProfile.objects.filter(user=newcomer).exists()


def test_the_clinical_director_role_can_be_assigned(admin, newcomer, tenant_a, as_tenant):
    response = admin.post(
        ASSIGNMENTS, {"user": str(newcomer.id), "role": "clinical_director"}, format="json"
    )
    assert response.status_code == 201
    with as_tenant(tenant_a):
        assert RoleAssignment.objects.filter(user=newcomer, role=Role.CLINICAL_DIRECTOR).exists()


def test_a_doctor_sees_no_consultation_fee_but_hr_does(admin, make_user, tenant_a, signed_in):
    doctor_user = make_user("doc-fee", tenant_a)
    admin.post(ASSIGNMENTS, {"user": str(doctor_user.id), "role": "doctor"}, format="json")
    doctor = signed_in(doctor_user)
    hr = signed_in(make_user("hr-fee", tenant_a, [Role.HR]))
    assert "consultation_fee_minor" not in doctor.get("/api/staff/profiles/").json()["results"][0]
    assert "consultation_fee_minor" in hr.get("/api/staff/profiles/").json()["results"][0]
