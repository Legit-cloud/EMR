from django.conf import settings
from django.db import models
from django.db.models import F, Q

from apps.core.models import TenantModel


class Message(TenantModel):
    """A private message from one staff member to another in the same organisation."""

    sender = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+"
    )
    subject = models.CharField(max_length=200)
    body = models.TextField()
    read_at = models.DateTimeField(null=True, blank=True)

    class Meta(TenantModel.Meta):
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(condition=~Q(sender=F("recipient")), name="message_not_to_self")
        ]
        indexes = [models.Index(fields=["recipient", "read_at"], name="message_recipient_read_idx")]

    def __str__(self) -> str:
        return f"{self.subject} ({self.sender} to {self.recipient})"
