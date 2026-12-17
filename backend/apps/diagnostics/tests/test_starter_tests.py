"""The built-in catalogue of common tests and scans an administrator can add with one button.
Requirement IDs: SEC-02, SEC-07."""

import pytest

from apps.core.roles import Role
from apps.core.tenancy import tenant_context
from apps.diagnostics.models import Investigation
from apps.diagnostics.starter import starter_tests

pytestmark = pytest.mark.django_db

LOAD = "/api/diagnostics/investigations/load-starter/"


@pytest.fixture
def admin(make_user, signed_in, tenant_a):
    return signed_in(make_user("starter-admin", tenant_a, [Role.TENANT_ADMIN]))


def test_the_list_has_laboratory_and_imaging_tests_without_repeats():
    rows = starter_tests()
    assert {r["kind"] for r in rows} == {"lab", "imaging"}
    assert len({(r["kind"], r["name"].casefold()) for r in rows}) == len(rows)
    coded = [r["code"] for r in rows if r["code"]]
    assert len(coded) == len(set(coded)) and all("-" in c for c in coded)
    assert {"718-7", "2345-7", "2160-0"} <= set(coded)


def test_it_adds_each_test_once_unpriced_and_switched_off(admin, tenant_a):
    total = len(starter_tests())
    assert admin.post(LOAD).json() == {"added": total}
    assert admin.post(LOAD).json() == {"added": 0}
    with tenant_context(tenant_a.id):
        assert Investigation.objects.count() == total
        haemoglobin = Investigation.objects.get(name="Haemoglobin")
        assert not Investigation.objects.filter(active=True).exists()
        assert not Investigation.objects.exclude(price_minor=0).exists()
    assert haemoglobin.code == "718-7" and haemoglobin.unit == "g/dL"


def test_tests_the_facility_already_has_are_left_as_they_are(admin, tenant_a):
    with tenant_context(tenant_a.id):
        mine = Investigation.objects.create(
            kind="lab", name="haemoglobin", price_minor=250_000, active=True
        )
    assert admin.post(LOAD).json() == {"added": len(starter_tests()) - 1}
    with tenant_context(tenant_a.id):
        mine.refresh_from_db()
        assert mine.price_minor == 250_000 and mine.active


def test_sec_02_a_doctor_cannot_add_the_list(make_user, signed_in, tenant_a):
    doctor = signed_in(make_user("starter-doc", tenant_a, [Role.DOCTOR]))
    assert doctor.post(LOAD).status_code == 403
