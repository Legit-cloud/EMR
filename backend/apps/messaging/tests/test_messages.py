"""Staff-to-staff messages: pick a person from the staff list, read only your own mail."""

import pytest

from apps.core.roles import Role
from apps.staff.models import StaffProfile

pytestmark = pytest.mark.django_db

MESSAGES = "/api/messaging/messages/"


@pytest.fixture
def staffer(make_user, tenant_a, signed_in, as_tenant):
    def make(username, role=Role.NURSE, *, tenant=None, **kwargs):
        tenant = tenant or tenant_a
        user = make_user(username, tenant, [role], first_name=username.title(), **kwargs)
        with as_tenant(tenant):
            StaffProfile.objects.create(user=user, staff_type="non_clinical")
        return user, signed_in(user)

    return make


def send(client, to, subject="Ward round", text="Moved to 9am."):
    return client.post(
        MESSAGES, {"recipient": str(to.pk), "subject": subject, "body": text}, format="json"
    )


def test_the_recipient_list_is_the_staff_list_without_the_caller(staffer, make_user, tenant_a):
    _, client = staffer("ada")
    staffer("bola", Role.DOCTOR)
    staffer("chi", Role.BILLING_OFFICER)
    patient = make_user("pat", tenant_a, [Role.PATIENT])
    listed = client.get(f"{MESSAGES}recipients/").json()
    assert [r["name"] for r in listed] == ["Bola", "Chi"]
    assert str(patient.pk) not in str(listed)


def test_send_read_and_count_unread(staffer):
    _, ada_c = staffer("ada")
    bola, bola_c = staffer("bola", Role.DOCTOR)
    sent = send(ada_c, bola)
    assert sent.status_code == 201, sent.json()
    assert bola_c.get(f"{MESSAGES}unread/").json() == {"unread": 1}
    inbox = bola_c.get(MESSAGES, {"box": "inbox"}).json()["results"]
    assert [m["subject"] for m in inbox] == ["Ward round"] and inbox[0]["read_at"] is None
    assert bola_c.post(f"{MESSAGES}{sent.json()['id']}/read/").json()["read_at"]
    assert bola_c.get(f"{MESSAGES}unread/").json() == {"unread": 0}
    assert len(ada_c.get(MESSAGES, {"box": "sent"}).json()["results"]) == 1
    assert ada_c.get(MESSAGES, {"box": "inbox"}).json()["results"] == []


def test_only_the_recipient_marks_a_message_read(staffer):
    _, ada_c = staffer("ada")
    bola, _ = staffer("bola")
    sent = send(ada_c, bola).json()
    assert ada_c.post(f"{MESSAGES}{sent['id']}/read/").status_code == 400


@pytest.mark.parametrize("role", [Role.TENANT_ADMIN, Role.CLINICAL_DIRECTOR, Role.HR])
def test_nobody_reads_other_peoples_messages(role, staffer):
    ada, _ = staffer("ada")
    _, bola_c = staffer("bola")
    sent = send(bola_c, ada).json()
    _, snoop = staffer("snoop", role)
    assert snoop.get(MESSAGES).json()["results"] == []
    assert snoop.get(f"{MESSAGES}{sent['id']}/").status_code == 404


def test_recipient_must_be_other_active_staff_of_the_same_organisation(
    staffer, make_user, tenant_a, tenant_b
):
    ada, ada_c = staffer("ada")
    assert send(ada_c, ada).status_code == 400
    patient = make_user("pat", tenant_a, [Role.PATIENT])
    assert send(ada_c, patient).status_code == 400
    elsewhere, _ = staffer("zed", tenant=tenant_b)
    assert send(ada_c, elsewhere).status_code == 400
    gone, _ = staffer("gone")
    gone.is_active = False
    gone.save()
    assert send(ada_c, gone).status_code == 400


def test_a_subject_and_text_are_required(staffer):
    _, ada_c = staffer("ada")
    bola, _ = staffer("bola")
    assert send(ada_c, bola, subject="  ").status_code == 400
    assert send(ada_c, bola, text="").status_code == 400


def test_patients_have_no_staff_mailbox(make_user, tenant_a, signed_in):
    patient = signed_in(make_user("pat", tenant_a, [Role.PATIENT]))
    assert patient.get(MESSAGES).status_code == 403
