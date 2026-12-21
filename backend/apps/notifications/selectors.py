"""Read-only notification queries."""

from .models import Notification


def notifications_for(related_object: str) -> list[dict]:
    return list(
        Notification.objects.filter(related_object=related_object).values(
            "channel", "purpose", "status", "recipient_masked"
        )
    )


def delivery_health(*, since) -> dict:
    """Email deliveries across every organisation since ``since``: how many were sent, failed or
    are still waiting. Counts only, for the platform console."""
    from django.db.models import Count

    rows = (
        Notification.all_tenants.filter(created_at__gte=since)
        .values("status")
        .annotate(n=Count("id"))
    )
    return {row["status"]: row["n"] for row in rows}
