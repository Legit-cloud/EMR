"""The hospital's own patient number, and who may register a patient."""

import pytest

from apps.core.roles import Role

pytestmark = pytest.mark.django_db

PATIENTS = "/api/patients/patients/"


@pytest.fixture
def desk(make_user, tenant_a, signed_in):
    return signed_in(make_user("desk", tenant_a, [Role.FRONT_DESK]))


def _body(first="Ada", **extra):
    return {"first_name": first, "last_name": "Obi", "date_of_birth": "1990-04-12", **extra}


def test_the_front_desk_registers_a_patient_with_the_hospitals_number(desk):
    response = desk.post(PATIENTS, _body(hospital_number="  fh/2041 "), format="json")
    assert response.status_code == 201, response.json()
    patient = response.json()
    assert patient["hospital_number"] == "FH/2041"
    assert patient["mrn"] and patient["mrn"] != "FH/2041"
    found = desk.get(PATIENTS, {"q": "fh/2041"}).json()["results"]
    assert [p["id"] for p in found] == [patient["id"]]


def test_two_patients_cannot_share_a_number(desk):
    assert desk.post(PATIENTS, _body(hospital_number="A1"), format="json").status_code == 201
    other = {"last_name": "Bello", "date_of_birth": "1975-01-02"}
    clash = desk.post(PATIENTS, _body("Musa", hospital_number="a1", **other), format="json")
    assert clash.status_code == 400
    assert "hospital_number" in clash.json()["error"]["details"]


@pytest.mark.parametrize("extra", [{}, {"hospital_number": ""}, {"hospital_number": "   "}])
def test_a_new_patient_needs_a_number(desk, extra):
    response = desk.post(PATIENTS, _body(**extra), format="json")
    assert response.status_code == 400
    assert "hospital_number" in response.json()["error"]["details"]


def test_a_number_cannot_be_removed_once_set(desk):
    patient = desk.post(PATIENTS, _body(hospital_number="K5"), format="json").json()
    response = desk.patch(f"{PATIENTS}{patient['id']}/", {"hospital_number": ""}, format="json")
    assert response.status_code == 400


def test_an_older_patient_without_a_number_can_be_given_one(desk, make_patient):
    patient = make_patient(first_name="Old", last_name="Record")
    assert patient.hospital_number == ""
    response = desk.patch(f"{PATIENTS}{patient.pk}/", {"hospital_number": "c9"}, format="json")
    assert response.status_code == 200
    assert response.json()["hospital_number"] == "C9"


NEXT = f"{PATIENTS}next-number/"


def test_the_next_number_starts_at_one_when_there_are_none(desk):
    assert desk.get(NEXT).json() == {"number": "00001"}


def test_the_next_number_follows_the_hospitals_own_format(desk, make_patient):
    for name, number in (("Ada", "OYO-00009"), ("Bola", "OYO-00041"), ("Chidi", "OYO-00007")):
        make_patient(first_name=name, hospital_number=number)
    assert desk.get(NEXT).json() == {"number": "OYO-00042"}


def test_the_next_number_widens_past_its_width(desk, make_patient):
    make_patient(hospital_number="B-99")
    assert desk.get(NEXT).json() == {"number": "B-100"}


def test_only_those_who_register_patients_are_offered_a_number(make_user, tenant_a, signed_in):
    pharmacist = signed_in(make_user("rx", tenant_a, [Role.PHARMACIST]))
    assert pharmacist.get(NEXT).status_code == 403


def test_other_screens_show_the_hospital_number(make_patient, tenant_a, as_tenant):
    from apps.patients import selectors

    numbered = make_patient(first_name="Ada", last_name="Obi", hospital_number="FH/1")
    plain = make_patient(first_name="Bayo", last_name="Eze")
    with as_tenant(tenant_a):
        shown = selectors.summaries([numbered.pk, plain.pk])
    assert shown[numbered.pk]["mrn"] == "FH/1"
    assert shown[plain.pk]["mrn"] == plain.mrn


def test_the_number_can_be_added_later(desk):
    patient = desk.post(PATIENTS, _body(hospital_number="z 1"), format="json").json()
    url = f"{PATIENTS}{patient['id']}/"
    response = desk.patch(url, {"hospital_number": "b 77"}, format="json")
    assert response.status_code == 200, response.json()
    assert response.json()["hospital_number"] == "B 77"
    # Saving the same patient's own number again is not a clash.
    assert desk.patch(url, {"hospital_number": "B 77"}, format="json").status_code == 200
