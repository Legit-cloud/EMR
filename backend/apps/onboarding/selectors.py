"""Read-only queries."""

from .models import OnboardingProfile


def current_profile() -> OnboardingProfile | None:
    return OnboardingProfile.objects.first()


def setup_status() -> dict:
    """Per organisation: whether setup is finished, and what it told us about itself."""
    rows = OnboardingProfile.all_tenants.values(
        "tenant_id", "completed_at", "facility_type", "staff_band", "bed_band", "modules", "city"
    )
    return {
        row["tenant_id"]: {
            "complete": row["completed_at"] is not None,
            "completed_at": row["completed_at"],
            "facility_type": row["facility_type"],
            "staff_band": row["staff_band"],
            "bed_band": row["bed_band"],
            "modules": row["modules"],
            "city": row["city"],
        }
        for row in rows
    }


def pending_signups() -> list[dict]:
    """Sign-ups still waiting for their emailed code. No organisation exists yet."""
    from django.utils import timezone

    from .models import Signup

    now = timezone.now()
    return [
        {
            "organisation_name": s.organisation_name,
            "contact_name": f"{s.first_name} {s.last_name}".strip(),
            "email": s.email,
            "requested_at": s.created_at,
            "code_expired": s.code_expires_at < now,
        }
        for s in Signup.objects.all()[:100]
    ]
