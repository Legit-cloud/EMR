"""The demo data a tester needs for leave, messaging, and HMO and NHIS cover."""

import pytest
from django.contrib.auth import get_user_model
from django.core.management import call_command

from apps.billing.models import Insurer
from apps.core.tenancy import tenant_context
from apps.coverage import services as coverage
from apps.coverage.models import Membership
from apps.patients.models import Patient
from apps.scheduling.models import Appointment
from apps.staff.models import StaffProfile

pytestmark = pytest.mark.django_db


@pytest.fixture
def seeded(settings):
    settings.DEBUG = True
    call_command("seed_demo_data", "--password", "demo-pass-123456", "--patients", "5")
    user = get_user_model().objects.get(username="demo-doctor")
    return user.tenant_id, user


def patient(name):
    return Patient.objects.get(last_name=name)


def test_everyone_on_the_demo_staff_is_on_the_staff_list(seeded):
    tenant_id, _ = seeded
    with tenant_context(tenant_id):
        users = get_user_model().objects.filter(tenant_id=tenant_id)
        on_list = set(StaffProfile.objects.values_list("user__username", flat=True))
    names = {u.username for u in users}
    assert names == on_list
    assert {"demo-hr", "demo-director", "demo-nurse", "demo-lab"} <= names


def test_there_is_an_hmo_and_an_nhis_with_their_own_rules(seeded):
    tenant_id, _ = seeded
    with tenant_context(tenant_id):
        hmo = Insurer.objects.get(code="demo-hmo")
        nhis = Insurer.objects.get(code="demo-nhis")
    assert hmo.kind == "hmo" and "consultation" in hmo.approval_steps
    assert nhis.kind == "nhis" and nhis.default_coverage_bp == 9_000
    assert "referral" in nhis.approval_steps and "drugs" not in nhis.approval_steps


def test_each_test_patient_is_in_the_state_it_is_named_for(seeded):
    tenant_id, doctor = seeded
    with tenant_context(tenant_id, doctor.pk):
        # An HMO member with nothing approved is held at the first step.
        with pytest.raises(coverage.ApprovalRequired) as caught:
            coverage.authorise(patient("Hmo-Verified").pk, "laboratory")
        assert caught.value.details["step"] == "laboratory"
        # One whose codes are on file goes straight through.
        assert coverage.authorise(patient("Hmo-Approved").pk, "laboratory").code == "LAB-2001"
        # One not yet verified must be verified first.
        with pytest.raises(coverage.ApprovalRequired) as caught:
            coverage.authorise(patient("Hmo-Unverified").pk, "consultation")
        assert caught.value.details["step"] == "eligibility"
        # NHIS secondary care needs the referral, which one patient has and one does not.
        with pytest.raises(coverage.ApprovalRequired) as caught:
            coverage.authorise(patient("Nhis-No-Referral").pk, "imaging")
        assert caught.value.details["step"] == "referral"
        with pytest.raises(coverage.ApprovalRequired) as caught:
            coverage.authorise(patient("Nhis-Referred").pk, "imaging")
        assert caught.value.details["step"] == "imaging"
        # Self-pay is never held.
        assert coverage.authorise(patient("Self-Pay").pk, "laboratory") is None
        assert Membership.objects.get(patient=patient("Hmo-Dependant")).relation == "child"


def test_each_case_has_a_checked_in_appointment_with_the_demo_doctor(seeded):
    tenant_id, doctor = seeded
    with tenant_context(tenant_id):
        rows = Appointment.objects.filter(status="checked_in", physician=doctor)
        assert rows.count() == 7
        assert rows.filter(patient__last_name="Hmo-Approved").exists()


def test_running_the_top_up_again_adds_nothing_twice(seeded):
    tenant_id, _ = seeded
    call_command("seed_demo_data", "--password", "demo-pass-123456", "--add-hospital")
    with tenant_context(tenant_id):
        assert Patient.objects.filter(last_name__startswith="Hmo-").count() == 4
        assert Insurer.objects.filter(code="demo-nhis").count() == 1
        assert Membership.objects.count() == 6
