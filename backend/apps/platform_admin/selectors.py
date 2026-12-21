"""What the platform console shows. Counts and identities only: never a patient, a chart, an
invoice or a message. Cross-organisation reads go through each module's selectors."""

from collections import Counter, defaultdict
from datetime import timedelta

from django.db import connection
from django.utils import timezone

from apps.accounts import selectors as accounts
from apps.audit import selectors as audit
from apps.notifications import selectors as notifications
from apps.onboarding import selectors as onboarding
from apps.patients import selectors as patients
from apps.scheduling import selectors as scheduling
from apps.tenants import selectors as tenants

from .countries import COUNTRIES, country_name
from .models import (
    Announcement,
    FeatureFlag,
    FeatureOverride,
    Plan,
    PlatformSettings,
    Subscription,
    SubscriptionStatus,
    SupportNote,
    Ticket,
)

STALLED_AFTER_DAYS = 5


def _stage(setup: dict | None, last_login) -> str:
    """live (setup finished or set up outside the questions), setting_up, or not_started
    (an administrator who has never signed in)."""
    if last_login is None:
        return "not_started"
    if setup is not None and not setup["complete"]:
        return "setting_up"
    return "live"


def health_score(row: dict, now) -> int:
    """0 to 100, from four things anyone can explain to a customer: how recently they were
    active, how many staff use it, how many appointments they ran, and whether setup finished.
    A switched-off hospital scores 0."""
    if not row["is_active"]:
        return 0
    last = row["last_active"]
    days = (now - last).days if last else None
    recency = (
        0
        if days is None
        else 40
        if days <= 2
        else 30
        if days <= 7
        else 15
        if days <= 14
        else 5
        if days <= 30
        else 0
    )
    people = 20 if row["staff"] >= 5 else 10 if row["staff"] >= 2 else 0
    visits = row["appointments_30d"]
    usage = 25 if visits >= 100 else 15 if visits >= 20 else 8 if visits >= 1 else 0
    setup = {"live": 15, "setting_up": 7}.get(row["stage"], 0)
    return recency + people + usage + setup


def health_label(row: dict) -> str:
    """onboarding (not live yet), off, healthy (70+), steady (40 to 69) or at_risk (below 40)."""
    if not row["is_active"]:
        return "off"
    if row["stage"] != "live":
        return "onboarding"
    score = row["health"]
    return "healthy" if score >= 70 else "steady" if score >= 40 else "at_risk"


def _subscriptions() -> dict:
    rows = Subscription.objects.select_related("plan")
    return {s.tenant_id: s for s in rows}


def _rows() -> list[dict]:
    now = timezone.now()
    since = now - timedelta(days=30)
    staff = accounts.staff_counts()
    sign_ins = accounts.last_sign_ins()
    patient_n = patients.patient_counts()
    visits = scheduling.appointment_counts(since)
    departments = tenants.department_counts()
    setup = onboarding.setup_status()
    subs = _subscriptions()
    rows = []
    for org in tenants.organisations():
        tid = org["id"]
        profile = setup.get(tid)
        last = sign_ins.get(tid)
        sub = subs.get(tid)
        row = {
            **org,
            "country_name": country_name(org["country"]),
            "stage": _stage(profile, last),
            "city": (profile or {}).get("city", ""),
            "facility_type": (profile or {}).get("facility_type", ""),
            "modules": (profile or {}).get("modules", []),
            "staff": staff.get(tid, 0),
            "patients": patient_n.get(tid, 0),
            "appointments_30d": visits.get(tid, 0),
            "departments": departments.get(tid, 0),
            "last_active": last,
            "plan_name": sub.plan.name if sub else "",
            "subscription_status": sub.status if sub else "",
            "renews_on": sub.renews_on if sub else None,
            "monthly_price_minor": sub.plan.monthly_price_minor if sub else 0,
            "plan_currency": sub.plan.currency if sub else "",
        }
        row["health"] = health_score(row, now)
        row["health_label"] = health_label(row)
        rows.append(row)
    return rows


def _bucket(row: dict) -> str:
    if not row["is_active"]:
        return "off"
    return "live" if row["stage"] == "live" else "setup"


def hospital_list(*, status: str = "", query: str = "", country: str = "") -> list[dict]:
    rows = _rows()
    if status in {"live", "setup", "off"}:
        rows = [r for r in rows if _bucket(r) == status]
    if country:
        rows = [r for r in rows if r["country"] == country.upper()]
    q = query.strip().lower()
    if q:
        rows = [
            r
            for r in rows
            if q in r["name"].lower() or q in r["city"].lower() or q in r["country_name"].lower()
        ]
    return rows


def hospital_detail(tenant_id) -> dict | None:
    row = next((r for r in _rows() if r["id"] == tenant_id), None)
    if row is None:
        return None
    row["administrators"] = accounts.tenant_administrators(tenant_id)
    sub = Subscription.objects.select_related("plan").filter(tenant_id=tenant_id).first()
    row["subscription"] = (
        {
            "plan": sub.plan_id,
            "plan_name": sub.plan.name,
            "status": sub.status,
            "started_on": sub.started_on,
            "renews_on": sub.renews_on,
            "monthly_price_minor": sub.plan.monthly_price_minor,
            "currency": sub.plan.currency,
        }
        if sub
        else None
    )
    return row


def notes(tenant_id) -> list[SupportNote]:
    return list(SupportNote.objects.filter(tenant_id=tenant_id).select_related("author")[:100])


def sign_ins(tenant_id, limit: int = 30) -> list:
    """Recent sign-ins at one hospital: who, when, where from and on what device."""
    return audit.sign_ins(tenant_id=tenant_id, limit=limit)


def activity(tenant_id=None) -> list:
    return audit.platform_actions(tenant_id=tenant_id)


# -- the overview ----------------------------------------------------------------------------


def _months(now, count=6) -> list:
    months, cursor = [], now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    for _ in range(count):
        months.append(cursor)
        cursor = (cursor - timedelta(days=1)).replace(day=1)
    return list(reversed(months))


def revenue(rows: list[dict] | None = None) -> dict:
    """Monthly recurring revenue per currency (active subscriptions only; trials do not count),
    plus the money at risk from past-due accounts. Currencies are never added together."""
    rows = rows if rows is not None else _rows()
    mrr, at_risk = defaultdict(int), defaultdict(int)
    counts = Counter()
    for r in rows:
        status = r["subscription_status"]
        if not status or not r["is_active"]:
            continue
        counts[status] += 1
        if status == SubscriptionStatus.ACTIVE:
            mrr[r["plan_currency"]] += r["monthly_price_minor"]
        elif status == SubscriptionStatus.PAST_DUE:
            at_risk[r["plan_currency"]] += r["monthly_price_minor"]
    return {
        "mrr": [{"currency": c, "minor": v} for c, v in sorted(mrr.items())],
        "past_due_value": [{"currency": c, "minor": v} for c, v in sorted(at_risk.items())],
        "active": counts[SubscriptionStatus.ACTIVE],
        "trialing": counts[SubscriptionStatus.TRIALING],
        "past_due": counts[SubscriptionStatus.PAST_DUE],
        "without_plan": sum(1 for r in rows if r["is_active"] and not r["subscription_status"]),
    }


def overview() -> dict:
    rows = _rows()
    now = timezone.now()
    on = [r for r in rows if r["is_active"]]
    stalled = [
        r
        for r in on
        if r["stage"] != "live"
        and (now - (r["last_active"] or r["created_at"])).days >= STALLED_AFTER_DAYS
    ]
    stages = Counter(r["stage"] for r in on)
    months = _months(now)
    new_by_month = Counter((r["created_at"].year, r["created_at"].month) for r in rows)
    running = sum(
        n for (y, m), n in new_by_month.items() if (y, m) < (months[0].year, months[0].month)
    )
    growth = []
    for m in months:
        n = new_by_month.get((m.year, m.month), 0)
        running += n
        growth.append({"month": m.strftime("%Y-%m"), "new": n, "total": running})
    at_risk = sorted((r for r in on if r["health_label"] == "at_risk"), key=lambda r: r["health"])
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
            "countries": len({r["country"] for r in on}),
        },
        "revenue": revenue(rows),
        "stages": [
            {"stage": s, "count": stages.get(s, 0)} for s in ("not_started", "setting_up", "live")
        ],
        "growth": growth,
        "needs_attention": stalled,
        "at_risk": at_risk[:8],
        "pending_signups": onboarding.pending_signups()[:10],
        "regions": regions()[:6],
    }


def regions() -> list[dict]:
    """One row per country: hospitals, people and activity, biggest first."""
    rows = _rows()
    out = {}
    for r in rows:
        c = out.setdefault(
            r["country"],
            {
                "country": r["country"],
                "name": r["country_name"],
                "currency": COUNTRIES.get(r["country"], ("", r["currency"], ""))[1],
                "timezone": r["timezone"],
                "hospitals": 0,
                "live": 0,
                "switched_off": 0,
                "staff": 0,
                "patients": 0,
                "appointments_30d": 0,
            },
        )
        c["hospitals"] += 1
        c["live"] += 1 if r["is_active"] and r["stage"] == "live" else 0
        c["switched_off"] += 0 if r["is_active"] else 1
        if r["is_active"]:
            c["staff"] += r["staff"]
            c["patients"] += r["patients"]
            c["appointments_30d"] += r["appointments_30d"]
    return sorted(out.values(), key=lambda c: (-c["hospitals"], c["name"]))


# -- plans, announcements, health, team ------------------------------------------------------


def plans() -> list[dict]:
    counts = Counter(
        Subscription.objects.filter(tenant__is_active=True).values_list("plan_id", flat=True)
    )
    return [
        {
            "id": p.pk,
            "code": p.code,
            "name": p.name,
            "description": p.description,
            "monthly_price_minor": p.monthly_price_minor,
            "currency": p.currency,
            "included_staff": p.included_staff,
            "is_active": p.is_active,
            "hospitals": counts.get(p.pk, 0),
        }
        for p in Plan.objects.all()
    ]


def renewals(days: int = 30) -> list[dict]:
    """Subscriptions renewing in the next ``days`` days, soonest first."""
    today = timezone.now().date()
    limit = today + timedelta(days=days)
    rows = (
        Subscription.objects.select_related("plan", "tenant")
        .filter(renews_on__range=(today, limit), tenant__is_active=True)
        .exclude(status=SubscriptionStatus.CANCELLED)
        .order_by("renews_on")
    )
    return [
        {
            "hospital_id": s.tenant_id,
            "hospital": s.tenant.name,
            "plan_name": s.plan.name,
            "status": s.status,
            "renews_on": s.renews_on,
            "monthly_price_minor": s.plan.monthly_price_minor,
            "currency": s.plan.currency,
        }
        for s in rows
    ]


def announcements() -> list[Announcement]:
    return list(Announcement.objects.all()[:100])


def is_live(a: Announcement, now=None) -> bool:
    now = now or timezone.now()
    return a.ended_at is None and a.starts_at <= now and (a.ends_at is None or a.ends_at > now)


def announcements_for(*, country: str) -> list[Announcement]:
    """What a signed-in person at a hospital in ``country`` sees now."""
    now = timezone.now()
    return [
        a
        for a in Announcement.objects.filter(starts_at__lte=now, ended_at__isnull=True)
        if is_live(a, now) and a.country in ("", country)
    ]


def system_health() -> dict:
    """Is the platform itself well? The database, the cache, and whether email is leaving."""
    import time

    from django.core.cache import cache

    checks = []
    started = time.perf_counter()
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
        checks.append(
            {
                "name": "Database",
                "status": "ok",
                "detail": "Answering",
                "ms": round((time.perf_counter() - started) * 1000),
            }
        )
    except Exception:  # noqa: BLE001 - any failure is a failed check, never a crash
        checks.append({"name": "Database", "status": "down", "detail": "Not answering", "ms": None})
    started = time.perf_counter()
    try:
        cache.set("platform:health", "1", 5)
        ok = cache.get("platform:health") == "1"
        checks.append(
            {
                "name": "Cache and queue",
                "status": "ok" if ok else "down",
                "detail": "Answering" if ok else "Not answering",
                "ms": round((time.perf_counter() - started) * 1000),
            }
        )
    except Exception:  # noqa: BLE001
        checks.append(
            {"name": "Cache and queue", "status": "down", "detail": "Not answering", "ms": None}
        )
    sent = notifications.delivery_health(since=timezone.now() - timedelta(hours=24))
    total = sum(sent.values())
    failed = sent.get("failed", 0)
    waiting = sent.get("queued", 0)
    if total == 0:
        status, detail = "ok", "No email in the last 24 hours"
    elif failed / total > 0.2:
        status, detail = "down", f"{failed} of {total} emails failed in the last 24 hours"
    elif failed or waiting > 20:
        status, detail = (
            "degraded",
            f"{failed} failed, {waiting} waiting, {total} in the last 24 hours",
        )
    else:
        status, detail = "ok", f"{total} sent in the last 24 hours"
    checks.append({"name": "Email delivery", "status": status, "detail": detail, "ms": None})
    worst = (
        "down"
        if any(c["status"] == "down" for c in checks)
        else "degraded"
        if any(c["status"] == "degraded" for c in checks)
        else "ok"
    )
    return {"status": worst, "checked_at": timezone.now(), "checks": checks}


def team() -> list[dict]:
    return accounts.platform_staff()


def platform_settings() -> dict:
    """The current settings (defaults until someone saves them)."""
    row = PlatformSettings.objects.first()
    return {
        "support_email": row.support_email if row else "",
        "default_country": row.default_country if row else "NG",
        "default_trial_days": row.default_trial_days if row else 14,
        "self_signup_open": row.self_signup_open if row else True,
        "updated_at": row.updated_at if row else None,
    }


def self_signup_open() -> bool:
    return platform_settings()["self_signup_open"]


# -- support tickets ---------------------------------------------------------------------------


def _hospital_names() -> dict:
    return {r["id"]: r["name"] for r in tenants.organisations()}


def _ticket_row(t: Ticket, *, names: dict, count: int) -> dict:
    who = ""
    if t.created_by:
        who = f"{t.created_by.first_name} {t.created_by.last_name}".strip() or t.created_by.username
    return {
        "id": t.pk,
        "subject": t.subject,
        "status": t.status,
        "priority": t.priority,
        "hospital_id": t.tenant_id,
        "hospital": names.get(t.tenant_id, ""),
        "created_by": who,
        "created_at": t.created_at,
        "last_activity_at": t.last_activity_at,
        "messages": count,
    }


def tickets(*, status: str = "", tenant_id=None, created_by=None) -> list[dict]:
    from django.db.models import Count

    qs = Ticket.objects.select_related("created_by").annotate(n=Count("messages"))
    if status:
        qs = qs.filter(status=status)
    if tenant_id is not None:
        qs = qs.filter(tenant_id=tenant_id)
    if created_by is not None:
        qs = qs.filter(created_by=created_by)
    names = _hospital_names()
    return [_ticket_row(t, names=names, count=t.n) for t in qs]


def ticket_detail(ticket_id, *, tenant_id=None, created_by=None) -> dict | None:
    qs = Ticket.objects.select_related("created_by").filter(pk=ticket_id)
    if tenant_id is not None:
        qs = qs.filter(tenant_id=tenant_id)
    if created_by is not None:
        qs = qs.filter(created_by=created_by)
    t = qs.first()
    if t is None:
        return None
    row = _ticket_row(t, names=_hospital_names(), count=t.messages.count())
    thread = []
    for m in t.messages.select_related("author"):
        if m.from_platform:
            author = "Platform team"
        elif m.author:
            author = f"{m.author.first_name} {m.author.last_name}".strip() or m.author.username
        else:
            author = "Someone"
        thread.append(
            {
                "id": m.pk,
                "body": m.body,
                "from_platform": m.from_platform,
                "author": author,
                "created_at": m.created_at,
            }
        )
    row["thread"] = thread
    return row


# -- feature flags -----------------------------------------------------------------------------


def flags() -> list[dict]:
    names = _hospital_names()
    return [
        {
            "id": f.pk,
            "key": f.key,
            "name": f.name,
            "description": f.description,
            "enabled": f.enabled,
            "overrides": [
                {
                    "hospital_id": o.tenant_id,
                    "hospital": names.get(o.tenant_id, ""),
                    "enabled": o.enabled,
                }
                for o in f.overrides.all()
            ],
        }
        for f in FeatureFlag.objects.prefetch_related("overrides")
    ]


def enabled_features(tenant_id) -> list[str]:
    """The flag keys switched on for one hospital: its own setting, else the flag's default."""
    own = {o.flag_id: o.enabled for o in FeatureOverride.objects.filter(tenant_id=tenant_id)}
    return [f.key for f in FeatureFlag.objects.all() if own.get(f.pk, f.enabled)]


def support_info() -> dict:
    return {"support_email": platform_settings()["support_email"]}


def export_hospital(tenant_id) -> dict | None:
    """A hospital's account record for offboarding or a data request: the organisation, its
    people (names, emails, roles), plan, notes and tickets. Never patient or clinical data."""
    detail = hospital_detail(tenant_id)
    if detail is None:
        return None
    return {
        "organisation": {
            k: detail[k]
            for k in ("name", "slug", "city", "country", "timezone", "currency", "created_at")
        },
        "subscription": detail["subscription"],
        "people": accounts.staff_directory(tenant_id),
        "notes": [
            {"body": n.body, "created_at": n.created_at}
            for n in SupportNote.objects.filter(tenant_id=tenant_id)
        ],
        "tickets": [ticket_detail(t["id"]) for t in tickets(tenant_id=tenant_id)],
        "counts": {k: detail[k] for k in ("staff", "patients", "appointments_30d", "departments")},
    }
