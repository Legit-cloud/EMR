"""Read-only queries that other modules may use."""


def platform_actions(*, tenant_id=None, limit: int = 100) -> list:
    """Actions taken from the platform console, newest first. ``tenant_id`` narrows to one
    organisation they were taken on (kept in ``object_id``)."""
    from .models import AuditEntry

    rows = AuditEntry.objects.filter(resource__startswith="platform.")
    if tenant_id is not None:
        rows = rows.filter(object_id=str(tenant_id))
    return list(rows.order_by("-occurred_at")[:limit])
