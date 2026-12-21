"""What the platform console shows. Counts and identities only: never a patient, a chart, an
invoice or a message. Cross-organisation reads go through each module's selectors."""

from collections import Counter
from datetime import timedelta

from django.utils import timezone

from apps.accounts import selectors as accounts
from apps.audit import selectors as audit
from apps.onboarding import selectors as onboarding
from apps.patients import selectors as patients
from apps.scheduling import selectors as scheduling
from apps.tenants import selectors as tenants

from .models import SupportNote

STALLED_AFTER_DAYS = 5


def _stage(row: dict, setup: dict | None, last_login) -> str:
    """live (setup finished or set up outside the questions), setting_up, or not_started
    (an administrator who has never signed in)."""
    if last_login is None:
        return "not_started"
    if setup is not None and not setup["complete"]:
        return "setting_up"
    return "live"


def _rows() -> list[dict]:
    since = timezone.now() - timedelta(days=30)
    staff = accounts.staff_counts()
    sign_ins = accounts.last_sign_ins()
    patient_n = patients.patient_counts()
    visits = scheduling.appointment_counts(since)
    departments = tenants.department_counts()
    setup = onboarding.setup_status()
    rows = []
    for org in tenants.organisations():
        tid = org["id"]
        profile = setup.get(tid)
        last = sign_ins.get(tid)
        rows.append(
            {
                **org,
                "stage": _stage(org, profile, last),
                "city": (profile or {}).get("city", ""),
                "facility_type": (profile or {}).get("facility_type", ""),
                "modules": (profile or {}).get("modules", []),
                "staff": staff.get(tid, 0),
                "patients": patient_n.get(tid, 0),
                "appointments_30d": visits.get(tid, 0),
                "departments": departments.get(tid, 0),
                "last_active": last,
            }
        )
    return rows


def _status(row: dict) -> str:
    return (
        "live"
        if row["is_active"] and row["stage"] == "live"
        else ("off" if not row["is_active"] else "setup")
    )


def hospital_list(*, status: str = "", query: str = "") -> list[dict]:
    rows = _rows()
    if status in {"live", "setup", "off"}:
        rows = [r for r in rows if _status(r) == status]
    q = query.strip().lower()
    if q:
        rows = [r for r in rows if q in r["name"].lower() or q in r["city"].lower()]
    return rows


def hospital_detail(tenant_id) -> dict | None:
    row = next((r for r in _rows() if r["id"] == tenant_id), None)
    if row is None:
        return None
    row["administrators"] = accounts.tenant_administrators(tenant_id)
    return row


def notes(tenant_id) -> list[SupportNote]:
    return list(SupportNote.objects.filter(tenant_id=tenant_id).select_related("author")[:100])


def activity(tenant_id=None) -> list:
    return audit.platform_actions(tenant_id=tenant_id)


def overview() -> dict:
    rows = _rows()
    on = [r for r in rows if r["is_active"]]
    today = timezone.now()
    stalled = [
        r
        for r in on
        if r["stage"] != "live"
        and (today - (r["last_active"] or r["created_at"])).days >= STALLED_AFTER_DAYS
    ]
    stages = Counter(r["stage"] for r in on)
    # New hospitals per month over the last six months, oldest first.
    months = []
    cursor = today.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    for _ in range(6):
        months.append(cursor)
        cursor = (cursor - timedelta(days=1)).replace(day=1)
    months.reverse()
    signups = [
        {
            "month": m.strftime("%Y-%m"),
            "count": sum(
                1
                for r in rows
                if (r["created_at"].year, r["created_at"].month) == (m.year, m.month)
            ),
        }
        for m in months
    ]
    return {
        "totals": {
            "hospitals": len(rows),
            "live": sum(1 for r in on if r["stage"] == "live"),
            "setting_up": sum(1 for r in on if r["stage"] != "live"),
            "switched_off": len(rows) - len(on),
            "staff": sum(r["staff"] for r in on),
            "patients": sum(r["patients"] for r in on),
            "appointments_30d": sum(r["appointments_30d"] for r in on),
            "pending_signups": len(onboarding.pending_signups()),
        },
        "stages": [
            {"stage": s, "count": stages.get(s, 0)} for s in ("not_started", "setting_up", "live")
        ],
        "signups": signups,
        "needs_attention": stalled,
        "pending_signups": onboarding.pending_signups()[:10],
    }
