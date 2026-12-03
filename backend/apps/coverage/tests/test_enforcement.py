"""A covered patient's tests, scans and admissions wait for the payer's approval code.
Requirement IDs: SEC-02, SEC-03, SEC-07, coverage rules (ADR 0028)."""

from datetime import date

import pytest

from apps.billing.models import Insurer, InvoiceLine
from apps.core.roles import Role
from apps.core.tenancy import tenant_context
from apps.coverage.models import Membership
from apps.diagnostics.models import Investigation
from apps.inpatient.models import Bed, Ward
from apps.patients.models import Patient
from apps.tenants.models import Facility

pytestmark = pytest.mark.django_db

ORDERS = "/api/diagnostics/orders/"
APPROVALS = "/api/coverage/approvals/"
ADMISSIONS = "/api/inpatient/admissions/"


@pytest.fixture
def patient(tenant_a):
    with tenant_context(tenant_a.id):
        return Patient.objects.create(
            first_name="Ife", last_name="Bello", date_of_birth=date(1990, 3, 3)
        )


def cover(tenant_a, patient, steps, kind="hmo", status="verified"):
    with tenant_context(tenant_a.id):
        insurer = Insurer.objects.create(
            name="Hygeia", code=f"h-{kind}", kind=kind, approval_steps=steps
        )
        return Membership.objects.create(
            patient=patient, insurer=insurer, member_number="HYG-1", status=status
        )


@pytest.fixture
def doctor(make_user, signed_in, tenant_a):
    return signed_in(make_user("doctor-en", tenant_a, [Role.DOCTOR]))


@pytest.fixture
def nurse(make_user, signed_in, tenant_a):
    return signed_in(make_user("nurse-en", tenant_a, [Role.NURSE]))


@pytest.fixture
def supervisor(make_user, signed_in, tenant_a):
    return signed_in(make_user("billing-en", tenant_a, [Role.BILLING_OFFICER]))


@pytest.fixture
def fbc(tenant_a):
    with tenant_context(tenant_a.id):
        return Investigation.objects.create(
            kind="lab", name="Full blood count", price_minor=450_000
        )


@pytest.fixture
def xray(tenant_a):
    with tenant_context(tenant_a.id):
        return Investigation.objects.create(kind="imaging", name="Chest X-ray", price_minor=900_000)


def order(client, patient, test, **extra):
    return client.post(
        ORDERS,
        {
            "patient": str(patient.pk),
            "investigation": str(test.pk),
            "reason": "Fever for three days",
            **extra,
        },
        format="json",
    )


def approve(client, patient, step, code="CODE-1"):
    response = client.post(
        APPROVALS, {"patient": str(patient.pk), "step": step, "code": code}, format="json"
    )
    assert response.status_code == 201, response.json()


# -- tests and scans -----------------------------------------------------------------


def test_a_covered_test_is_refused_until_the_payer_code_is_recorded(tenant_a, doctor, patient, fbc):
    cover(tenant_a, patient, ["laboratory"])
    refused = order(doctor, patient, fbc)
    assert refused.status_code == 409
    error = refused.json()["error"]
    assert error["code"] == "approval_required"
    assert error["details"]["step"] == "laboratory" and error["details"]["insurer"] == "Hygeia"
    approve(doctor, patient, "laboratory", "LAB-77")
    assert order(doctor, patient, fbc).status_code == 201


def test_a_refused_order_leaves_nothing_behind(tenant_a, doctor, patient, fbc):
    from apps.diagnostics.models import DiagnosticOrder

    cover(tenant_a, patient, ["laboratory"])
    order(doctor, patient, fbc)
    with tenant_context(tenant_a.id):
        assert DiagnosticOrder.objects.count() == 0


def test_scans_need_their_own_approval_not_the_labs(tenant_a, doctor, patient, fbc, xray):
    cover(tenant_a, patient, ["laboratory", "imaging"])
    approve(doctor, patient, "laboratory")
    assert order(doctor, patient, fbc).status_code == 201
    refused = order(doctor, patient, xray)
    assert refused.status_code == 409 and refused.json()["error"]["details"]["step"] == "imaging"


def test_a_step_the_payer_does_not_ask_for_is_never_held_up(tenant_a, doctor, patient, fbc):
    cover(tenant_a, patient, ["admission"])
    assert order(doctor, patient, fbc).status_code == 201


def test_a_self_pay_patient_is_never_held_up(doctor, patient, fbc):
    assert order(doctor, patient, fbc).status_code == 201


def override(client, patient, step, reason="Payer line was down all morning"):
    return client.post(
        APPROVALS,
        {"patient": str(patient.pk), "step": step, "override_reason": reason},
        format="json",
    )


def test_a_supervisor_overrides_so_the_order_goes_ahead_and_the_patient_pays_it_alone(
    tenant_a, supervisor, doctor, patient, fbc, django_capture_on_commit_callbacks
):
    cover(tenant_a, patient, ["laboratory"])
    assert order(doctor, patient, fbc).status_code == 409
    assert override(supervisor, patient, "laboratory").status_code == 201
    with django_capture_on_commit_callbacks(execute=True):
        assert order(doctor, patient, fbc).status_code == 201
    with tenant_context(tenant_a.id):
        line = InvoiceLine.objects.get(source="diagnostics.order")
    assert (line.insurer_amount_minor, line.patient_amount_minor) == (0, 450_000)


def test_a_doctor_cannot_record_an_override_and_a_short_reason_is_refused(
    tenant_a, doctor, supervisor, patient
):
    cover(tenant_a, patient, ["laboratory"])
    assert override(doctor, patient, "laboratory").status_code == 400
    assert override(supervisor, patient, "laboratory", "no").status_code == 400


def test_a_real_code_wins_over_an_override_of_the_same_step(
    tenant_a, supervisor, doctor, patient, fbc, django_capture_on_commit_callbacks
):
    cover(tenant_a, patient, ["laboratory"])
    override(supervisor, patient, "laboratory")
    approve(doctor, patient, "laboratory", "LAB-9")
    with django_capture_on_commit_callbacks(execute=True):
        order(doctor, patient, fbc)
    with tenant_context(tenant_a.id):
        line = InvoiceLine.objects.get(source="diagnostics.order")
    assert line.insurer_amount_minor == 450_000


def test_an_override_by_a_doctor_is_refused_but_an_emergency_goes_ahead(
    tenant_a, doctor, patient, fbc
):
    cover(tenant_a, patient, ["laboratory"])
    no = order(doctor, patient, fbc, coverage_override_reason="The queue is long today")
    assert no.status_code == 400
    ok = order(
        doctor,
        patient,
        fbc,
        coverage_emergency=True,
        coverage_override_reason="Septic, bloods needed now",
    )
    assert ok.status_code == 201


def test_an_emergency_order_is_billed_to_the_payer_until_the_code_follows(
    tenant_a, doctor, patient, fbc, django_capture_on_commit_callbacks
):
    cover(tenant_a, patient, ["laboratory"])
    with django_capture_on_commit_callbacks(execute=True):
        response = order(
            doctor,
            patient,
            fbc,
            coverage_emergency=True,
            coverage_override_reason="Septic, bloods needed now",
        )
    assert response.status_code == 201
    with tenant_context(tenant_a.id):
        line = InvoiceLine.objects.get(source="diagnostics.order")
    assert line.insurer_amount_minor == 450_000 and line.patient_amount_minor == 0


def test_nhis_imaging_needs_the_referral_first(tenant_a, doctor, patient, xray):
    cover(tenant_a, patient, ["referral", "imaging"], kind="nhis")
    first = order(doctor, patient, xray)
    assert first.json()["error"]["details"]["step"] == "referral"
    approve(doctor, patient, "referral", "REF-1")
    second = order(doctor, patient, xray)
    assert second.json()["error"]["details"]["step"] == "imaging"
    approve(doctor, patient, "imaging", "IMG-1")
    assert order(doctor, patient, xray).status_code == 201


def test_sec_07_another_tenants_approval_never_unlocks_the_order(
    tenant_a, tenant_b, doctor, make_user, signed_in, patient, fbc
):
    cover(tenant_a, patient, ["laboratory"])
    other = signed_in(make_user("doctor-b", tenant_b, [Role.DOCTOR]))
    other.post(
        APPROVALS, {"patient": str(patient.pk), "step": "laboratory", "code": "X"}, format="json"
    )
    assert order(doctor, patient, fbc).status_code == 409


# -- admission -----------------------------------------------------------------------


@pytest.fixture
def bed(tenant_a):
    with tenant_context(tenant_a.id):
        ward = Ward.objects.create(
            facility=Facility.objects.create(name="Main", code="main"),
            name="Medical ward",
            daily_charge_minor=800_000,
        )
        return Bed.objects.create(ward=ward, label="Bed 1")


def admit(client, patient, bed, **extra):
    return client.post(
        ADMISSIONS,
        {"patient": str(patient.pk), "bed": str(bed.pk), "reason": "Severe malaria", **extra},
        format="json",
    )


def test_admission_waits_for_the_payers_code_and_the_bed_stays_vacant(
    tenant_a, nurse, patient, bed
):
    cover(tenant_a, patient, ["admission"])
    refused = admit(nurse, patient, bed)
    assert refused.status_code == 409 and refused.json()["error"]["details"]["step"] == "admission"
    with tenant_context(tenant_a.id):
        assert Bed.objects.get(pk=bed.pk).status == "vacant"
    approve(nurse, patient, "admission", "ADM-1")
    assert admit(nurse, patient, bed).status_code == 201


def test_a_nurse_may_admit_in_an_emergency_with_the_code_to_follow(tenant_a, nurse, patient, bed):
    cover(tenant_a, patient, ["admission"])
    response = admit(
        nurse,
        patient,
        bed,
        coverage_emergency=True,
        coverage_override_reason="Collapsed at the gate, admitted at once",
    )
    assert response.status_code == 201


def emergency(client, patient, step, reason="Septic, bloods needed now"):
    return client.post(
        APPROVALS,
        {"patient": str(patient.pk), "step": step, "emergency_reason": reason},
        format="json",
    )


def test_a_doctor_records_an_emergency_first_then_the_order_goes_ahead(
    tenant_a, doctor, patient, fbc, django_capture_on_commit_callbacks
):
    cover(tenant_a, patient, ["laboratory"])
    assert order(doctor, patient, fbc).status_code == 409
    made = emergency(doctor, patient, "laboratory")
    assert made.status_code == 201 and made.json()["status"] == "emergency"
    with django_capture_on_commit_callbacks(execute=True):
        assert order(doctor, patient, fbc).status_code == 201
    with tenant_context(tenant_a.id):
        line = InvoiceLine.objects.get(source="diagnostics.order")
    assert line.insurer_amount_minor == 450_000  # still the payer's, code to follow


def test_the_front_desk_cannot_declare_an_emergency_and_the_reason_must_be_real(
    tenant_a, doctor, make_user, signed_in, patient
):
    cover(tenant_a, patient, ["laboratory"])
    desk = signed_in(make_user("desk-em", tenant_a, [Role.FRONT_DESK]))
    assert emergency(desk, patient, "laboratory").status_code == 400
    assert emergency(doctor, patient, "laboratory", "no").status_code == 400
