"""The built-in starter drug list and drug search.
Requirement IDs: SEC-02, SEC-07, FR-PHARM (allergy and interaction checks need ingredients)."""

import pytest

from apps.core.roles import Role
from apps.core.tenancy import tenant_context
from apps.pharmacy.models import DosageForm, Drug
from apps.pharmacy.starter import starter_drugs

pytestmark = pytest.mark.django_db

DRUGS = "/api/pharmacy/drugs/"


@pytest.fixture
def pharm(make_user, signed_in, tenant_a):
    return signed_in(make_user("pharm-sd", tenant_a, [Role.PHARMACIST]))


@pytest.fixture
def doctor(make_user, signed_in, tenant_a):
    return signed_in(make_user("doctor-sd", tenant_a, [Role.DOCTOR]))


def test_every_starter_drug_has_a_valid_form_and_active_ingredients():
    rows = starter_drugs()
    assert len(rows) >= 80
    forms = set(DosageForm.values)
    for row in rows:
        assert row["form"] in forms, row
        assert row["ingredients"], row
        assert all(i == i.strip() for i in row["ingredients"] + row["classes"]), row
    keys = [(r["name"].casefold(), r["strength"], r["form"]) for r in rows]
    assert len(keys) == len(set(keys))


def test_penicillins_carry_the_classes_the_allergy_check_matches_on():
    by_name = {r["name"]: r for r in starter_drugs()}
    for name in ("Amoxicillin", "Ampicillin", "Flucloxacillin", "Amoxicillin/Clavulanic acid"):
        assert "penicillin" in by_name[name]["classes"], name


def test_the_pharmacist_loads_the_starter_list_unpriced_and_off_the_formulary(pharm, tenant_a):
    added = pharm.post(f"{DRUGS}load-starter/", format="json").json()["added"]
    assert added == len(starter_drugs())
    with tenant_context(tenant_a.id):
        assert Drug.objects.filter(on_formulary=True).count() == 0
        assert Drug.objects.filter(unit_price_minor__gt=0).count() == 0
    assert pharm.post(f"{DRUGS}load-starter/", format="json").json() == {"added": 0}


def test_nobody_but_the_pharmacy_loads_drugs(doctor):
    assert doctor.post(f"{DRUGS}load-starter/", format="json").status_code == 403


def test_a_drug_cannot_go_on_the_formulary_without_a_price(pharm):
    pharm.post(f"{DRUGS}load-starter/", format="json")
    drug = pharm.get(DRUGS, {"q": "Metformin"}).json()["results"][0]
    refused = pharm.patch(f"{DRUGS}{drug['id']}/", {"on_formulary": True}, format="json")
    assert refused.status_code == 400
    ok = pharm.patch(
        f"{DRUGS}{drug['id']}/", {"on_formulary": True, "unit_price_minor": 150_000}, format="json"
    )
    assert ok.status_code == 200 and ok.json()["on_formulary"] is True


def test_drugs_are_found_by_name_brand_ingredient_or_class(pharm, doctor):
    pharm.post(f"{DRUGS}load-starter/", format="json")

    def found(term):
        return {row["name"] for row in doctor.get(DRUGS, {"q": term}).json()["results"]}

    assert "Amoxicillin" in found("amoxi")  # part of a name
    assert {"Amoxicillin", "Ampicillin"} <= found("penicillin")  # a class
    assert "Artemether/Lumefantrine" in found("lumefantrine")  # an ingredient
    assert "Warfarin" in found("anticoagulant")


def test_doctors_never_see_starter_drug_prices(pharm, doctor):
    pharm.post(f"{DRUGS}load-starter/", format="json")
    row = doctor.get(DRUGS).json()["results"][0]
    assert "unit_price_minor" not in row
