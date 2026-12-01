"""Staff-to-staff messages."""

from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone

from apps.core.errors import DomainError
from apps.staff import selectors as staff

from .models import Message


class MessageError(DomainError):
    code = "message_error"


def recipients_for(user) -> list[dict]:
    """The people ``user`` may write to: active staff of the organisation, except themselves."""
    return staff.active_staff(exclude_user_id=user.pk)


@transaction.atomic
def send(sender, *, recipient_id, subject: str, body: str) -> Message:
    if recipient_id == sender.pk:
        raise MessageError("You cannot send a message to yourself.")
    # The staff list is scoped to this organisation, so the recipient is a staff member
    # here: never a patient or someone in another organisation.
    if not staff.is_active_staff(recipient_id):
        raise MessageError(
            "Choose someone from the staff list.", details={"recipient": ["Not on the staff list."]}
        )
    if not subject.strip() or not body.strip():
        raise MessageError("Write a subject and a message.")
    recipient = get_user_model().objects.get(pk=recipient_id)
    return Message.objects.create(
        sender=sender, recipient=recipient, subject=subject.strip(), body=body.strip()
    )


def mark_read(message: Message, *, by) -> Message:
    if message.recipient_id != by.pk:
        raise MessageError("Only the person it was sent to can mark it read.")
    if message.read_at is None:
        message.read_at = timezone.now()
        message.save(update_fields=["read_at", "updated_at", "updated_by"])
    return message


def unread_count(user) -> int:
    return Message.objects.filter(recipient=user, read_at__isnull=True).count()
