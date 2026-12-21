from django.conf import settings
from django.db import models

from apps.core.models import TimestampedModel


class SupportNote(TimestampedModel):
    """An internal note the platform team keeps about a customer (a call, a promise, a risk).

    Never shown to the customer and never holds patient information. Not tenant-scoped: it
    belongs to the platform, not to the organisation it is about.
    """

    tenant = models.ForeignKey("tenants.Tenant", on_delete=models.CASCADE, related_name="+")
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="+"
    )
    body = models.TextField(max_length=2000)

    class Meta:
        ordering = ["-created_at"]
