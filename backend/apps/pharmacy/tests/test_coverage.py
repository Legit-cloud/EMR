"""A covered patient's prescription is signed only once the payer has approved the drugs.
Requirement IDs: SEC-02, coverage rules (ADR 0028)."""

import pytest

from apps.billing.models import Insurer
from apps.coverage.models import Membership

pytestmark = pytest.mark.django_db

PRESCRIPTIONS = "/api/pharmacy/prescriptions/"
APPROVALS = "/api/coverage/approvals/"


@pytest.fixture
def covered(tenant_a, as_tenant, patient):
    with as_tenant(tenant_a):
        insurer = Insurer.objects.create(
            name="Hygeia", code="hygeia", kind="hmo", approval_steps=["drugs"]
        )
        return Membership.objects.create(
            patient=patient, insurer=insurer, member_number="HYG-1", status="verified"
        )


def authorise(client, draft, **extra):
    return client.post(f"{PRESCRIPTIONS}{draft['id']}/authorise/", extra, format="json")


def test_signing_waits_for_the_payers_drug_approval_and_stays_a_draft(
    doctor, prescribe, covered, patient
):
    draft = prescribe("paracetamol")
    refused = authorise(doctor, draft)
    assert refused.status_code == 409 and refused.json()["error"]["code"] == "approval_required"
    assert doctor.get(f"{PRESCRIPTIONS}{draft['id']}/").json()["status"] == "draft"

    recorded = doctor.post(
        APPROVALS, {"patient": str(patient.pk), "step": "drugs", "code": "DRG-1"}, format="json"
    )
    assert recorded.status_code == 201
    assert authorise(doctor, draft).status_code == 200


def test_a_doctor_may_sign_in_an_emergency_and_the_code_follows(doctor, prescribe, covered):
    draft = prescribe("paracetamol")
    signed = authorise(
        doctor,
        draft,
        coverage_emergency=True,
        coverage_override_reason="Status asthmaticus, treat now",
    )
    assert signed.status_code == 200


def test_a_self_pay_patient_signs_as_before(doctor, prescribe):
    assert authorise(doctor, prescribe("paracetamol")).status_code == 200
