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


def test_two_patients_cannot_share_a_number_but_many_can_have_none(desk):
    assert desk.post(PATIENTS, _body(hospital_number="A1"), format="json").status_code == 201
    other = {"last_name": "Bello", "date_of_birth": "1975-01-02"}
    clash = desk.post(PATIENTS, _body("Musa", hospital_number="a1", **other), format="json")
    assert clash.status_code == 400
    assert "hospital_number" in clash.json()["error"]["details"]
    assert desk.post(PATIENTS, _body("Musa", **other), format="json").status_code == 201
    third = _body("Kemi", last_name="Ade", date_of_birth="2001-07-30")
    assert desk.post(PATIENTS, third, format="json").status_code == 201


def test_the_number_can_be_added_later(desk):
    patient = desk.post(PATIENTS, _body(), format="json").json()
    url = f"{PATIENTS}{patient['id']}/"
    response = desk.patch(url, {"hospital_number": "b 77"}, format="json")
    assert response.status_code == 200, response.json()
    assert response.json()["hospital_number"] == "B 77"
    # Saving the same patient's own number again is not a clash.
    assert desk.patch(url, {"hospital_number": "B 77"}, format="json").status_code == 200
