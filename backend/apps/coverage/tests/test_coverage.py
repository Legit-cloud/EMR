"""HMO and NHIS membership, and the payer's approval code for each step of care.
Requirement IDs: SEC-02, SEC-03, SEC-07, FR-BILL (insurer split), coverage rules (ADR 0028)."""

from datetime import date, timedelta

import pytest
from django.utils import timezone

from apps.billing import services as billing_services
from apps.billing.models import Insurer, Invoice
from apps.core.money import Money
from apps.core.roles import Role
from apps.core.tenancy import tenant_context
from apps.coverage import selectors, services
from apps.coverage.models import Approval, ApprovalStatus, Membership
from apps.patients.models import Patient

pytestmark = pytest.mark.django_db

MEMBERSHIPS = "/api/coverage/memberships/"
APPROVALS = "/api/coverage/approvals/"
HMO_STEPS = ["eligibility", "consultation", "laboratory", "imaging", "drugs", "admission"]


@pytest.fixture
def patient(tenant_a):
    with tenant_context(tenant_a.id):
        return Patient.objects.create(
            first_name="Ngozi", last_name="Eze", date_of_birth=date(1985, 6, 1)
        )


@pytest.fixture
def hmo(tenant_a):
    with tenant_context(tenant_a.id):
        return Insurer.objects.create(
            name="Hygeia", code="hygeia", kind="hmo", approval_steps=HMO_STEPS
        )


@pytest.fixture
def nhis(tenant_a):
    with tenant_context(tenant_a.id):
        return Insurer.objects.create(
            name="NHIS",
            code="nhis",
            kind="nhis",
            default_coverage_bp=9_000,
            approval_steps=["eligibility", "referral", "imaging", "admission"],
        )


@pytest.fixture
def desk(make_user, signed_in, tenant_a):
    user = make_user("desk-cv", tenant_a, [Role.FRONT_DESK])
    return user, signed_in(user)


@pytest.fixture
def doctor(make_user, signed_in, tenant_a):
    user = make_user("doctor-cv", tenant_a, [Role.DOCTOR])
    return user, signed_in(user)


@pytest.fixture
def billing_officer(make_user, signed_in, tenant_a):
    user = make_user("billing-cv", tenant_a, [Role.BILLING_OFFICER])
    return user, signed_in(user)


def enrol(client, patient, insurer, number="HYG-001", **extra):
    return client.post(
        MEMBERSHIPS,
        {"patient": str(patient.pk), "insurer": str(insurer.pk), "member_number": number, **extra},
        format="json",
    )


def run_as(tenant, user):
    return tenant_context(tenant.id, user.pk)


def verified(client, patient, insurer, code="ELIG-1"):
    created = enrol(client, patient, insurer).json()
    done = client.post(f"{MEMBERSHIPS}{created['id']}/verify/", {"code": code}, format="json")
    assert done.status_code == 200
    return created["id"]


# -- registration: taking the membership --------------------------------------------


def test_the_front_desk_enrols_a_patient_with_an_hmo_at_registration(desk, patient, hmo):
    created = enrol(desk[1], patient, hmo, plan_name="Gold", employer="Acme Ltd")
    assert created.status_code == 201
    body = created.json()
    assert body["status"] == "pending" and body["insurer_name"] == "Hygeia"
    assert body["share_bp"] == 10_000


def test_an_nhis_member_keeps_the_nhis_number_and_primary_provider(desk, patient, nhis):
    body = enrol(desk[1], patient, nhis, "NHIS-77", primary_provider="Ikeja PHC").json()
    assert body["insurer_kind"] == "nhis" and body["share_bp"] == 9_000
    assert body["primary_provider"] == "Ikeja PHC"


def test_a_dependant_must_name_the_principal_member(desk, patient, hmo):
    assert enrol(desk[1], patient, hmo, relation="child").status_code == 400
    assert (
        enrol(desk[1], patient, hmo, relation="child", principal_name="Obi Eze").status_code == 201
    )


def test_a_member_number_is_required_and_the_share_cannot_pass_100_percent(desk, patient, hmo):
    assert enrol(desk[1], patient, hmo, "  ").status_code == 400
    assert enrol(desk[1], patient, hmo, coverage_bp_override=10_001).status_code == 400


def test_enrolling_again_ends_the_old_membership_and_keeps_the_history(
    desk, patient, hmo, nhis, tenant_a
):
    enrol(desk[1], patient, hmo)
    enrol(desk[1], patient, nhis, "NHIS-1")
    with tenant_context(tenant_a.id):
        states = sorted(Membership.objects.values_list("status", flat=True))
    assert states == ["ended", "pending"]


def test_an_inactive_payer_cannot_be_enrolled(desk, patient, hmo, tenant_a):
    with tenant_context(tenant_a.id):
        Insurer.objects.filter(pk=hmo.pk).update(is_active=False)
    assert enrol(desk[1], patient, hmo).status_code == 400


# -- verifying eligibility -----------------------------------------------------------


def test_verifying_needs_the_payers_code_when_the_payer_asks_for_one(desk, patient, hmo):
    created = enrol(desk[1], patient, hmo).json()
    url = f"{MEMBERSHIPS}{created['id']}/verify/"
    assert desk[1].post(url, {}, format="json").status_code == 400
    done = desk[1].post(url, {"code": "ELIG-9"}, format="json").json()
    assert done["status"] == "verified" and done["verified_at"]


def test_the_summary_shows_each_step_the_payer_wants_approved(desk, patient, hmo):
    verified(desk[1], patient, hmo)
    summary = desk[1].get(f"{MEMBERSHIPS}summary/?patient={patient.pk}").json()
    states = {s["step"]: s["state"] for s in summary["steps"]}
    assert summary["covered"] is True
    assert states["eligibility"] == "approved" and states["laboratory"] == "missing"


def test_a_self_pay_patient_has_no_cover_and_no_steps(desk, patient):
    summary = desk[1].get(f"{MEMBERSHIPS}summary/?patient={patient.pk}").json()
    assert summary == {"covered": False, "membership": None, "steps": [], "waiting_for_code": []}


# -- approval codes ------------------------------------------------------------------


def test_staff_record_the_code_the_payer_gave_and_it_expires(desk, doctor, patient, hmo):
    verified(desk[1], patient, hmo)
    recorded = doctor[1].post(
        APPROVALS,
        {"patient": str(patient.pk), "step": "laboratory", "code": "LAB-123"},
        format="json",
    )
    assert recorded.status_code == 201
    body = recorded.json()
    assert body["status"] == "approved" and body["code"] == "LAB-123" and body["valid_until"]


def test_asking_the_payer_is_noted_then_filled_in_when_the_code_arrives(desk, patient, hmo):
    verified(desk[1], patient, hmo)
    asked = (
        desk[1]
        .post(
            APPROVALS,
            {"patient": str(patient.pk), "step": "drugs", "note": "Phoned 10:05"},
            format="json",
        )
        .json()
    )
    assert asked["status"] == "pending" and asked["code"] == ""
    again = (
        desk[1].post(APPROVALS, {"patient": str(patient.pk), "step": "drugs"}, format="json").json()
    )
    assert again["id"] == asked["id"]
    filled = (
        desk[1]
        .post(
            APPROVALS, {"patient": str(patient.pk), "step": "drugs", "code": "DRG-5"}, format="json"
        )
        .json()
    )
    assert filled["id"] == asked["id"] and filled["status"] == "approved"


def test_a_code_with_a_past_expiry_is_refused(desk, patient, hmo):
    verified(desk[1], patient, hmo)
    past = (timezone.now() - timedelta(hours=1)).isoformat()
    refused = desk[1].post(
        APPROVALS,
        {"patient": str(patient.pk), "step": "imaging", "code": "X", "valid_until": past},
        format="json",
    )
    assert refused.status_code == 400


def test_a_declined_request_needs_the_payers_reason(desk, patient, hmo):
    verified(desk[1], patient, hmo)
    asked = (
        desk[1]
        .post(APPROVALS, {"patient": str(patient.pk), "step": "imaging"}, format="json")
        .json()
    )
    url = f"{APPROVALS}{asked['id']}/decline/"
    assert desk[1].post(url, {"note": " "}, format="json").status_code == 400
    declined = desk[1].post(url, {"note": "Not covered under this plan"}, format="json").json()
    assert declined["status"] == "declined"


def test_recording_a_code_for_a_self_pay_patient_is_refused(desk, patient):
    refused = desk[1].post(
        APPROVALS, {"patient": str(patient.pk), "step": "drugs", "code": "X"}, format="json"
    )
    assert refused.status_code == 400


# -- the check other modules make ----------------------------------------------------


def test_a_self_pay_patient_needs_no_approval(tenant_a, desk, patient):
    with run_as(tenant_a, desk[0]):
        assert services.authorise(patient.pk, "laboratory") is None


def test_a_step_the_payer_does_not_ask_for_needs_no_approval(tenant_a, desk, patient, nhis):
    verified(desk[1], patient, nhis, "NHIS-CODE")
    with run_as(tenant_a, desk[0]):
        services.record_approval(patient_id=patient.pk, step="referral", code="REF-1")
        assert services.authorise(patient.pk, "laboratory") is None  # NHIS does not ask for it


def test_a_covered_step_without_a_code_is_refused_with_what_is_needed(tenant_a, desk, patient, hmo):
    verified(desk[1], patient, hmo)
    with run_as(tenant_a, desk[0]), pytest.raises(services.ApprovalRequired) as caught:
        services.authorise(patient.pk, "laboratory")
    assert caught.value.details["step"] == "laboratory"
    assert caught.value.details["insurer"] == "Hygeia"


def test_an_unverified_member_must_be_verified_before_any_step(tenant_a, desk, patient, hmo):
    enrol(desk[1], patient, hmo)
    with run_as(tenant_a, desk[0]), pytest.raises(services.ApprovalRequired) as caught:
        services.authorise(patient.pk, "consultation")
    assert caught.value.details["step"] == "eligibility"
    assert caught.value.details["for_step"] == "consultation"


def test_nhis_secondary_care_needs_the_referral_first(tenant_a, desk, patient, nhis):
    verified(desk[1], patient, nhis, "NHIS-CODE")
    with run_as(tenant_a, desk[0]):
        with pytest.raises(services.ApprovalRequired) as caught:
            services.authorise(patient.pk, "imaging")
        assert caught.value.details["step"] == "referral"
        services.record_approval(patient_id=patient.pk, step="referral", code="REF-2")
        with pytest.raises(services.ApprovalRequired) as caught:
            services.authorise(patient.pk, "imaging")
        assert caught.value.details["step"] == "imaging"
        services.record_approval(patient_id=patient.pk, step="imaging", code="IMG-2")
        assert services.authorise(patient.pk, "imaging").code == "IMG-2"


def test_one_approval_covers_several_items_of_its_step_until_it_expires(
    tenant_a, desk, patient, hmo
):
    verified(desk[1], patient, hmo)
    with run_as(tenant_a, desk[0]):
        services.record_approval(patient_id=patient.pk, step="laboratory", code="LAB-1")
        first = services.authorise(patient.pk, "laboratory")
        second = services.authorise(patient.pk, "laboratory")
        assert first.pk == second.pk
        Approval.objects.filter(pk=first.pk).update(
            valid_until=timezone.now() - timedelta(minutes=1)
        )
        with pytest.raises(services.ApprovalRequired):
            services.authorise(patient.pk, "laboratory")


def test_a_suspended_or_expired_membership_does_not_pay(tenant_a, desk, patient, hmo):
    member_id = verified(desk[1], patient, hmo)
    desk_client = desk[1]
    with tenant_context(tenant_a.id):
        Membership.objects.filter(pk=member_id).update(expires_on=date(2020, 1, 1))
    with run_as(tenant_a, desk[0]):
        assert services.authorise(patient.pk, "laboratory") is None
        assert selectors.billing_terms(patient.pk) is None
    assert desk_client.get(f"{MEMBERSHIPS}summary/?patient={patient.pk}").json()["covered"] is False


# -- going ahead without approval ----------------------------------------------------


def test_only_a_supervisor_can_override_and_it_needs_a_real_reason(
    tenant_a, desk, billing_officer, patient, hmo
):
    verified(desk[1], patient, hmo)
    with run_as(tenant_a, desk[0]), pytest.raises(services.CoverageError):
        services.authorise(patient.pk, "laboratory", override_reason="Patient is waiting here")
    with run_as(tenant_a, billing_officer[0]):
        with pytest.raises(services.CoverageError):
            services.authorise(patient.pk, "laboratory", override_reason="because")
        approval = services.authorise(
            patient.pk, "laboratory", override_reason="Payer line was down all morning"
        )
    assert approval.status == ApprovalStatus.OVERRIDDEN and approval.code == ""


def test_a_doctor_may_go_ahead_in_an_emergency_and_the_code_follows(
    tenant_a, desk, doctor, patient, hmo
):
    verified(desk[1], patient, hmo)
    with run_as(tenant_a, doctor[0]):
        emergency = services.authorise(
            patient.pk, "imaging", emergency=True, override_reason="Suspected bleed, scan now"
        )
        assert emergency.status == ApprovalStatus.EMERGENCY
        # Until the code arrives, the step counts as approved so later items are not held up.
        assert services.authorise(patient.pk, "imaging").pk == emergency.pk
        filled = services.record_approval(patient_id=patient.pk, step="imaging", code="IMG-9")
    assert filled.pk == emergency.pk and filled.status == ApprovalStatus.APPROVED


def test_an_emergency_cannot_be_declared_by_the_front_desk(tenant_a, desk, patient, hmo):
    verified(desk[1], patient, hmo)
    with run_as(tenant_a, desk[0]), pytest.raises(services.CoverageError):
        services.authorise(
            patient.pk, "imaging", emergency=True, override_reason="Suspected bleed, scan now"
        )


def test_sec_03_an_override_is_audited_with_its_reason(
    tenant_a, desk, billing_officer, patient, hmo
):
    from apps.audit.models import AuditEntry

    verified(desk[1], patient, hmo)
    with run_as(tenant_a, billing_officer[0]):
        services.authorise(patient.pk, "drugs", override_reason="Payer line was down all morning")
    entry = AuditEntry.objects.filter(resource="coverage.approval").latest("occurred_at")
    assert entry.reason == "Payer line was down all morning" and entry.details["step"] == "drugs"


# -- billing -------------------------------------------------------------------------


def charge(patient, key, source="test.source"):
    return billing_services.add_line(
        patient_id=patient.pk,
        source=source,
        source_id=key,
        description="Charge",
        quantity=1,
        unit_price=Money(10_000, "NGN"),
        idempotency_key=f"cv:{key}",
    )


def test_a_covered_patients_bill_starts_with_the_payer_and_its_share(tenant_a, desk, patient, nhis):
    verified(desk[1], patient, nhis, "NHIS-CODE")
    with run_as(tenant_a, desk[0]):
        line = charge(patient, "a")
        invoice = Invoice.objects.get(pk=line.invoice_id)
    assert invoice.insurer_id == nhis.pk and invoice.insurer_coverage_bp == 9_000
    assert (line.insurer_amount_minor, line.patient_amount_minor) == (9_000, 1_000)


def test_a_step_done_by_override_is_billed_to_the_patient_alone(
    tenant_a, desk, billing_officer, patient, hmo
):
    verified(desk[1], patient, hmo)
    with run_as(tenant_a, billing_officer[0]):
        approval = services.authorise(
            patient.pk, "laboratory", override_reason="Payer line was down all morning"
        )
        services.link(approval, "test.source", "o1")
        overridden = charge(patient, "o1")
        normal = charge(patient, "o2")
    assert (overridden.insurer_amount_minor, overridden.patient_amount_minor) == (0, 10_000)
    assert (normal.insurer_amount_minor, normal.patient_amount_minor) == (10_000, 0)


# -- who may do what -----------------------------------------------------------------


def test_sec_02_the_lab_and_pharmacy_may_read_cover_but_not_enrol(
    make_user, signed_in, tenant_a, patient, hmo
):
    pharmacist = signed_in(make_user("pharm-cv", tenant_a, [Role.PHARMACIST]))
    assert pharmacist.get(f"{MEMBERSHIPS}?patient={patient.pk}").status_code == 200
    assert enrol(pharmacist, patient, hmo).status_code == 403


def test_sec_02_finance_cannot_record_approval_codes(make_user, signed_in, tenant_a, patient):
    finance = signed_in(make_user("fin-cv", tenant_a, [Role.FINANCE]))
    refused = finance.post(
        APPROVALS, {"patient": str(patient.pk), "step": "drugs", "code": "X"}, format="json"
    )
    assert refused.status_code == 403


def test_sec_07_another_tenant_sees_no_cover(desk, patient, hmo, make_user, signed_in, tenant_b):
    enrol(desk[1], patient, hmo)
    other = signed_in(make_user("desk-b", tenant_b, [Role.FRONT_DESK]))
    assert other.get(MEMBERSHIPS).json()["results"] == []
    assert other.get(f"{MEMBERSHIPS}summary/?patient={patient.pk}").json()["covered"] is False


def test_sec_03_enrolment_and_approvals_are_audited(desk, patient, hmo):
    from apps.audit.models import AuditEntry

    verified(desk[1], patient, hmo)
    desk[1].post(
        APPROVALS, {"patient": str(patient.pk), "step": "drugs", "code": "DRG-1"}, format="json"
    )
    resources = set(AuditEntry.objects.values_list("resource", flat=True))
    assert {"coverage.membership", "coverage.approval"} <= resources


def test_the_insurer_api_gives_a_new_payer_the_usual_rules_for_its_kind(
    make_user, signed_in, tenant_a
):
    admin = signed_in(make_user("admin-cv", tenant_a, [Role.TENANT_ADMIN]))
    created = admin.post(
        "/api/billing/insurers/",
        {"name": "NHIA Lagos", "code": "nhia", "kind": "nhis"},
        format="json",
    )
    assert created.status_code == 201
    body = created.json()
    assert body["default_coverage_bp"] == 9_000
    assert body["approval_steps"] == ["eligibility", "referral", "imaging", "admission"]
