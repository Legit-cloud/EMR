"""The built-in list of HMOs and schemes an administrator can add with one button."""

import pytest

from apps.billing.models import Insurer
from apps.billing.starter import starter_insurers
from apps.core.roles import Role

pytestmark = pytest.mark.django_db

LOAD = "/api/billing/insurers/load-starter/"


@pytest.fixture
def billing_officer(make_user, tenant_a, signed_in):
    return signed_in(make_user("starter-billing", tenant_a, [Role.BILLING_OFFICER]))


def test_the_list_has_no_repeats_and_both_kinds():
    rows = starter_insurers()
    assert len({r["code"] for r in rows}) == len(rows)
    assert len({r["name"].casefold() for r in rows}) == len(rows)
    assert {r["kind"] for r in rows} == {"hmo", "nhis"}


def test_it_adds_each_payer_once_with_the_rules_for_its_kind(billing_officer, tenant_a, as_tenant):
    total = len(starter_insurers())
    assert billing_officer.post(LOAD).json() == {"added": total}
    assert billing_officer.post(LOAD).json() == {"added": 0}
    with as_tenant(tenant_a):
        assert Insurer.objects.count() == total
        nhia = Insurer.objects.get(code="nhia")
    assert nhia.kind == "nhis"
    assert nhia.default_coverage_bp == 9_000
    assert "referral" in nhia.approval_steps


def test_payers_already_there_are_left_as_they_are(billing_officer, tenant_a, as_tenant):
    with as_tenant(tenant_a):
        mine = Insurer.objects.create(
            name="reliance hmo", code="our-reliance", default_coverage_bp=5_000
        )
    assert billing_officer.post(LOAD).json() == {"added": len(starter_insurers()) - 1}
    with as_tenant(tenant_a):
        mine.refresh_from_db()
        assert not Insurer.objects.filter(code="reliance").exists()
    assert mine.default_coverage_bp == 5_000


def test_the_front_desk_cannot_add_the_list(make_user, tenant_a, signed_in):
    desk = signed_in(make_user("starter-desk", tenant_a, [Role.FRONT_DESK]))
    assert desk.post(LOAD).status_code == 403
