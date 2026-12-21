"""Read-only patient queries that other modules may use."""

import re

from django.db.models import Q

from apps.core.models import RecordState

from .models import Allergy, Patient, PatientStatus
from .normalize import name_key


def patient_exists(patient_id) -> bool:
    return Patient.objects.active_chart().filter(pk=patient_id).exists()


def is_deceased(patient_id) -> bool:
    return Patient.objects.filter(pk=patient_id, status=PatientStatus.DECEASED).exists()


def active_allergies(patient_id) -> list[dict]:
    """Allergies on the active chart, for the prescription allergy check."""
    return list(
        Allergy.objects.active_chart()
        .filter(patient_id=patient_id)
        .values("id", "substance", "substance_code", "category", "reaction", "severity")
    )


def contact_details(patient_id) -> dict | None:
    """Name and contact channels for appointment messages."""
    return (
        Patient.objects.active_chart()
        .filter(pk=patient_id)
        .values("first_name", "last_name", "phone", "email", "email_reminders")
        .first()
    )


def summaries(patient_ids) -> dict:
    """``{patient_id: {"name", "mrn"}}`` for lists such as the physician queue.

    ``mrn`` is the number people see: the hospital's own number when the patient has one, the
    generated MRN otherwise. The key keeps its name so the other modules' fields do not change.
    """
    rows = Patient.objects.filter(pk__in=list(patient_ids)).values(
        "id", "first_name", "last_name", "mrn", "hospital_number"
    )
    return {
        row["id"]: {
            "name": f"{row['first_name']} {row['last_name']}",
            "mrn": row["hospital_number"] or row["mrn"],
        }
        for row in rows
    }


_TRAILING_NUMBER = re.compile(r"^(.*?)(\d+)$")


def next_hospital_number() -> str:
    """The next number in the format the hospital already uses, for the "use next" button.

    It reads the most recently added number that ends in digits, keeps its prefix and width, and
    adds one to the highest number with that prefix: OYO-00041 gives OYO-00042. With no numbers
    yet it starts at 00001. It is a suggestion only; saving still refuses a number in use.
    """
    numbers = Patient.objects.filter(
        record_state=RecordState.ACTIVE, hospital_number__regex=r"[0-9]$"
    )
    latest = numbers.order_by("-created_at").values_list("hospital_number", flat=True).first()
    if not latest:
        return "00001"
    prefix, digits = _TRAILING_NUMBER.match(latest).groups()
    highest = max(
        int(m.group(2))
        for value in numbers.filter(hospital_number__startswith=prefix).values_list(
            "hospital_number", flat=True
        )
        if (m := _TRAILING_NUMBER.match(value)) and m.group(1) == prefix
    )
    return f"{prefix}{highest + 1:0{len(digits)}d}"


def search_ids(text: str) -> list:
    """Ids of patients whose MRN, phone or name matches. Every word must match a name."""
    text = text.strip()[:100]
    if not text:
        return []
    words = name_key(text).split()
    names = Q()
    for word in words:
        names &= Q(first_name_key__icontains=word) | Q(last_name_key__icontains=word)
    return list(
        Patient.objects.filter(
            Q(mrn__iexact=text) | Q(hospital_number__iexact=text) | Q(phone=text) | names
        ).values_list("pk", flat=True)[:500]
    )


def registered_before_count(patient_ids, moment) -> int:
    """How many of these patients were registered before ``moment`` (returning patients)."""
    return Patient.objects.filter(pk__in=patient_ids, created_at__lt=moment).count()


def portal_profile(patient_id) -> dict | None:
    """What a patient may see and correct about themselves in the portal."""
    return (
        Patient.objects.filter(pk=patient_id)
        .values(
            "first_name", "last_name", "mrn", "date_of_birth", "phone", "email", "email_reminders"
        )
        .first()
    )


def patient_counts() -> dict:
    """Patients on the active chart per organisation. A count only, never a record."""
    from django.db.models import Count

    rows = (
        Patient.all_tenants.filter(record_state=RecordState.ACTIVE)
        .values("tenant_id")
        .annotate(n=Count("id"))
    )
    return {row["tenant_id"]: row["n"] for row in rows}
