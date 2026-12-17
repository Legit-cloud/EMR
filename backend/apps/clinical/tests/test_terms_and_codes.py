"""The doctors' lists: common diagnoses, and the vocabulary for complaints, findings and advice.
Requirement IDs: SEC-02, SEC-03, SEC-07."""

import pytest

from apps.clinical.codes import icd10_rows, starter_terms
from apps.clinical.models import ClinicalTerm, Icd10Code
from apps.core.roles import Role
from apps.core.tenancy import tenant_context

pytestmark = pytest.mark.django_db

TERMS = "/api/clinical/terms/"
ICD10 = "/api/clinical/codes/icd10/"


@pytest.fixture
def doctor(make_user, signed_in, tenant_a):
    return signed_in(make_user("doctor-tm", tenant_a, [Role.DOCTOR]))


@pytest.fixture
def nurse(make_user, signed_in, tenant_a):
    return signed_in(make_user("nurse-tm", tenant_a, [Role.NURSE]))


@pytest.fixture
def admin(make_user, signed_in, tenant_a):
    return signed_in(make_user("admin-tm", tenant_a, [Role.TENANT_ADMIN]))


@pytest.fixture
def director(make_user, signed_in, tenant_a):
    return signed_in(make_user("director-tm", tenant_a, [Role.CLINICAL_DIRECTOR]))


def names(response):
    return [row["term"] for row in response.json()["results"]]


# -- diagnoses -----------------------------------------------------------------------


def test_the_diagnosis_list_has_the_everyday_conditions_with_valid_codes():
    rows = icd10_rows()
    codes = [row["code"] for row in rows]
    assert len(rows) >= 150 and len(codes) == len(set(codes))
    assert {"B50.9", "A01.0", "I10", "E11.9", "J18.9", "N39.0", "D57.1", "B20"} <= set(codes)
    for row in rows:
        assert row["display"] and len(row["code"]) <= 8


def test_doctors_get_the_common_diagnoses_first_and_can_search_the_rest(doctor):
    common = doctor.get(ICD10, {"common": "true"}).json()["results"]
    assert common and all(row["common"] for row in common)
    assert "B50.9" in {row["code"] for row in common}
    everything = doctor.get(ICD10).json()["results"]
    assert everything[0]["common"] is True  # common ones lead
    found = doctor.get(ICD10, {"q": "appendicitis"}).json()["results"]
    assert [row["code"] for row in found] == ["K35.8"]


def test_the_working_list_is_loaded_into_the_database():
    assert Icd10Code.objects.count() >= 150
    assert Icd10Code.objects.filter(common=True).count() >= 20


# -- clinical terms ------------------------------------------------------------------


def test_the_starter_vocabulary_has_every_category():
    terms = starter_terms()
    assert set(terms) == {
        "complaint",
        "sign",
        "history",
        "procedure",
        "advice",
        "allergen",
        "reaction",
        "direction",
        "test_reason",
        "visit_reason",
        "cancel_reason",
        "admission_reason",
        "stock_reason",
    }
    assert all(len(v) >= 10 for v in terms.values())
    for category, items in terms.items():
        assert len(items) == len(set(items)), category


def test_a_tenant_with_no_terms_gets_the_starter_list_when_a_doctor_first_looks(doctor, tenant_a):
    with tenant_context(tenant_a.id):
        assert ClinicalTerm.objects.count() == 0
    complaints = names(doctor.get(TERMS, {"category": "complaint"}))
    assert "Fever" in complaints and "Headache" in complaints


def test_a_hospital_that_already_has_terms_gets_a_category_added_later(doctor, tenant_a):
    with tenant_context(tenant_a.id):
        ClinicalTerm.objects.create(category="complaint", term="Own complaint")
    allergens = names(doctor.get(TERMS, {"category": "allergen"}))
    assert "Penicillin" in allergens and "Peanut" in allergens
    with tenant_context(tenant_a.id):
        # The category it already had is left exactly as it was.
        assert list(
            ClinicalTerm.objects.filter(category="complaint").values_list("term", flat=True)
        ) == ["Own complaint"]


def test_medicine_allergens_use_the_names_the_prescribing_check_looks_for():
    """An allergy is matched to a drug by its ingredients and classes, so the picker's names for
    medicines must be ones the starter drug list actually uses."""
    from apps.pharmacy.starter import starter_drugs

    known = set()
    for drug in starter_drugs():
        known |= {t.casefold() for t in drug["ingredients"] + drug["classes"]}
    medicines = [
        "Penicillin", "Amoxicillin", "Beta-lactam", "Cephalosporin", "Sulfonamide", "Macrolide",
        "Fluoroquinolone", "Tetracycline", "Metronidazole", "Artesunate", "Quinine", "NSAID",
        "Diclofenac", "Paracetamol", "Opioid", "Morphine", "Tramadol",
    ]  # fmt: skip
    offered = set(starter_terms()["allergen"])
    assert set(medicines) <= offered
    assert [m for m in medicines if m.casefold() not in known] == []


def test_terms_can_be_searched_and_filtered_by_category(doctor):
    found = names(doctor.get(TERMS, {"category": "advice", "q": "antibiotic"}))
    assert found == ["Complete the antibiotic course"]


def test_nurses_use_the_vocabulary_but_cannot_change_it(nurse, doctor):
    assert nurse.get(TERMS).status_code == 200
    new = {"category": "complaint", "term": "Hiccups"}
    assert nurse.post(TERMS, new, format="json").status_code == 403
    assert doctor.post(TERMS, new, format="json").status_code == 403


@pytest.mark.parametrize("who", ["admin", "director"])
def test_the_admin_and_the_clinical_director_keep_the_vocabulary(who, request, doctor):
    keeper = request.getfixturevalue(who)
    created = keeper.post(
        TERMS, {"category": "complaint", "term": "  Hiccups   that   persist "}, format="json"
    )
    assert created.status_code == 201 and created.json()["term"] == "Hiccups that persist"
    assert "Hiccups that persist" in names(doctor.get(TERMS, {"category": "complaint"}))
    again = keeper.post(
        TERMS, {"category": "complaint", "term": "Hiccups that persist"}, format="json"
    )
    assert again.status_code == 400  # once per category


def test_a_term_that_is_switched_off_leaves_the_doctors_list_but_stays_on_file(
    admin, doctor, tenant_a
):
    fever = next(
        r
        for r in admin.get(TERMS, {"category": "complaint"}).json()["results"]
        if r["term"] == "Fever"
    )
    assert (
        admin.patch(f"{TERMS}{fever['id']}/", {"active": False}, format="json").status_code == 200
    )
    assert "Fever" not in names(doctor.get(TERMS, {"category": "complaint"}))
    assert "Fever" in names(admin.get(TERMS, {"category": "complaint", "active": "all"}))
    with tenant_context(tenant_a.id):
        assert ClinicalTerm.objects.filter(term="Fever", active=False).exists()


def test_loading_the_starter_list_again_adds_only_what_is_missing(admin, tenant_a):
    admin.get(TERMS)  # seeds the first time
    with tenant_context(tenant_a.id):
        total = ClinicalTerm.objects.count()
    assert admin.post(f"{TERMS}load-starter/", format="json").json() == {"added": 0}
    with tenant_context(tenant_a.id):
        assert ClinicalTerm.objects.count() == total


def test_sec_07_each_tenant_has_its_own_vocabulary(admin, make_user, signed_in, tenant_b):
    admin.post(TERMS, {"category": "complaint", "term": "Only in clinic A"}, format="json")
    other = signed_in(make_user("doctor-b-tm", tenant_b, [Role.DOCTOR]))
    assert "Only in clinic A" not in names(other.get(TERMS, {"category": "complaint"}))


def test_sec_02_finance_has_no_use_for_the_vocabulary(make_user, signed_in, tenant_a):
    finance = signed_in(make_user("fin-tm", tenant_a, [Role.FINANCE]))
    assert finance.get(TERMS).status_code == 403


@pytest.mark.parametrize(
    ("role", "category"),
    [(Role.FRONT_DESK, "visit_reason"), (Role.PHARMACIST, "stock_reason")],
)
def test_the_front_desk_and_pharmacy_can_read_the_vocabulary_but_not_change_it(
    make_user, signed_in, tenant_a, role, category
):
    reader = signed_in(make_user(f"reader-{role}", tenant_a, [role]))
    assert names(reader.get(TERMS, {"category": category}))
    assert (
        reader.post(TERMS, {"category": category, "term": "Own"}, format="json").status_code == 403
    )
