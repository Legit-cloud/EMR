"""Read-only queries that other modules may use."""


def platform_actions(*, tenant_id=None, limit: int = 100) -> list:
    """Actions taken from the platform console, newest first. ``tenant_id`` narrows to one
    organisation they were taken on (kept in ``object_id``)."""
    from .models import AuditEntry

    rows = AuditEntry.objects.filter(resource__startswith="platform.")
    if tenant_id is not None:
        rows = rows.filter(object_id=str(tenant_id))
    return list(rows.order_by("-occurred_at")[:limit])


def sign_ins(*, actor_id=None, tenant_id=None, limit: int = 20) -> list:
    """Recent sign-ins and failed sign-ins, newest first, for one person or one organisation.
    Identities, times, places and devices only: no content of any kind."""
    from .models import AuditAction, AuditEntry

    rows = AuditEntry.objects.filter(action__in=[AuditAction.LOGIN, AuditAction.LOGIN_FAILED])
    if actor_id is not None:
        rows = rows.filter(actor_id=actor_id)
    if tenant_id is not None:
        rows = rows.filter(tenant_id=tenant_id)
    return list(rows.order_by("-occurred_at")[:limit])
