"""Read-only staff queries that other modules may use."""

from .models import Shift, StaffProfile, StaffType


def is_on_duty(user_id) -> bool:
    """Shift status for the policy layer: On-Duty while a shift is open."""
    return Shift.objects.filter(staff__user_id=user_id, ended_at__isnull=True).exists()


def physician(user_id) -> dict | None:
    """The physician's booking details, or None if the user is not an active physician."""
    profile = (
        StaffProfile.objects.select_related("user")
        .filter(user_id=user_id, staff_type=StaffType.PHYSICIAN, user__is_active=True)
        .first()
    )
    if profile is None:
        return None
    return {
        "user_id": profile.user_id,
        "display_name": str(profile),
        "specialty": profile.specialty,
        "consultation_fee": profile.consultation_fee,
        "licence_flag": profile.licence_flag,
    }


def licence_expiry(user_id):
    """The date the user's practising licence expires, or None if none is recorded."""
    return (
        StaffProfile.objects.filter(user_id=user_id)
        .values_list("licence_expires_on", flat=True)
        .first()
    )


def active_staff(*, exclude_user_id=None) -> list[dict]:
    """Active members of the staff list in the current tenant, for pickers."""
    profiles = StaffProfile.objects.filter(user__is_active=True).select_related("user")
    if exclude_user_id is not None:
        profiles = profiles.exclude(user_id=exclude_user_id)
    profiles = profiles.order_by("user__first_name", "user__last_name", "user__username")
    return [
        {
            "id": p.user_id,
            "name": p.user.get_full_name() or p.user.get_username(),
            "staff_type": p.staff_type,
            "title": p.title,
        }
        for p in profiles
    ]


def is_active_staff(user_id) -> bool:
    return StaffProfile.objects.filter(user_id=user_id, user__is_active=True).exists()
