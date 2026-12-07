"""A covered patient's consultation starts once the payer has approved it.
Requirement IDs: SEC-02, coverage rules (ADR 0028)."""

from datetime import timedelta

import pytest

from apps.billing.models import Insurer
from apps.coverage.models import Membership
from apps.scheduling.models import Appointment

from .conftest import at

pytestmark = pytest.mark.django_db

APPOINTMENTS = "/api/scheduling/appointments/"
APPROVALS = "/api/coverage/approvals/"


@pytest.fixture
def make_appointment(tenant_a, as_tenant, patient, physician, org):
    def make(**overrides):
        start = at(1, 9)
        data = {
            "patient": patient,
            "physician": physician,
            "facility": org["facility"],
            "department": org["medicine"],
            "appointment_type": "new",
            "start_at": start,
            "end_at": start + timedelta(minutes=15),
            "status": "checked_in",
            **overrides,
        }
        with as_tenant(tenant_a):
            return Appointment.objects.create(**data)

    return make


@pytest.fixture
def covered(tenant_a, as_tenant, patient):
    with as_tenant(tenant_a):
        insurer = Insurer.objects.create(
            name="Hygeia", code="hygeia", kind="hmo", approval_steps=["consultation"]
        )
        return Membership.objects.create(
            patient=patient, insurer=insurer, member_number="HYG-1", status="verified"
        )


def start(client, appointment, **extra):
    return client.post(
        f"{APPOINTMENTS}{appointment.pk}/status/",
        {"status": "in_consultation", **extra},
        format="json",
    )


def test_the_consultation_waits_for_the_payers_code(
    signed_in, physician, make_appointment, covered, patient
):
    doctor = signed_in(physician)
    appointment = make_appointment()
    refused = start(doctor, appointment)
    assert (
        refused.status_code == 409 and refused.json()["error"]["details"]["step"] == "consultation"
    )
    doctor.post(
        APPROVALS,
        {"patient": str(patient.pk), "step": "consultation", "code": "CON-1"},
        format="json",
    )
    assert start(doctor, appointment).status_code == 200


def test_an_emergency_visit_is_never_held_up(signed_in, physician, make_appointment, covered):
    doctor = signed_in(physician)
    appointment = make_appointment(appointment_type="emergency")
    assert start(doctor, appointment).status_code == 200


def test_a_self_pay_consultation_starts_as_before(signed_in, physician, make_appointment):
    assert start(signed_in(physician), make_appointment()).status_code == 200
