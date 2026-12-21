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


class Plan(TimestampedModel):
    """A commercial plan the platform sells. Prices are set by the owner in the console; none are
    built in (pricing is an open decision). Money is integer minor units plus a currency."""

    code = models.SlugField(max_length=40, unique=True)
    name = models.CharField(max_length=80)
    description = models.CharField(max_length=300, blank=True)
    monthly_price_minor = models.PositiveBigIntegerField()
    currency = models.CharField(max_length=3)
    included_staff = models.PositiveIntegerField(null=True, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["monthly_price_minor", "name"]

    def __str__(self) -> str:
        return self.name


class SubscriptionStatus(models.TextChoices):
    TRIALING = "trialing", "Trialing"
    ACTIVE = "active", "Active"
    PAST_DUE = "past_due", "Past due"
    CANCELLED = "cancelled", "Cancelled"


class Subscription(TimestampedModel):
    """Which plan a hospital is on and whether it is paying. One per hospital."""

    tenant = models.OneToOneField("tenants.Tenant", on_delete=models.CASCADE, related_name="+")
    plan = models.ForeignKey(Plan, on_delete=models.PROTECT, related_name="subscriptions")
    status = models.CharField(
        max_length=12, choices=SubscriptionStatus.choices, default=SubscriptionStatus.TRIALING
    )
    started_on = models.DateField()
    renews_on = models.DateField(null=True, blank=True)


class AnnouncementSeverity(models.TextChoices):
    INFO = "info", "Information"
    MAINTENANCE = "maintenance", "Planned maintenance"
    WARNING = "warning", "Important"


class Announcement(TimestampedModel):
    """A notice every signed-in person at the chosen hospitals sees until it ends. Never holds
    patient or hospital-specific information."""

    title = models.CharField(max_length=120)
    body = models.TextField(max_length=600)
    severity = models.CharField(
        max_length=12, choices=AnnouncementSeverity.choices, default=AnnouncementSeverity.INFO
    )
    # Blank means every country.
    country = models.CharField(max_length=2, blank=True)
    starts_at = models.DateTimeField()
    ends_at = models.DateTimeField(null=True, blank=True)
    ended_at = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="+"
    )

    class Meta:
        ordering = ["-starts_at"]


class PlatformSettings(TimestampedModel):
    """The platform team's own settings. One row, created on first use."""

    support_email = models.EmailField(blank=True)
    default_country = models.CharField(max_length=2, default="NG")
    default_trial_days = models.PositiveSmallIntegerField(default=14)
    self_signup_open = models.BooleanField(default=True)
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="+"
    )

    class Meta:
        verbose_name_plural = "platform settings"


class TicketStatus(models.TextChoices):
    OPEN = "open", "Open"
    PENDING = "pending", "Waiting for the hospital"
    SOLVED = "solved", "Solved"


class TicketPriority(models.TextChoices):
    NORMAL = "normal", "Normal"
    URGENT = "urgent", "Urgent"


class Ticket(TimestampedModel):
    """A support request from someone at a hospital to the platform team.

    Not tenant-scoped (it belongs to the platform) but always tied to the hospital that raised
    it. The hospital is told never to put patient information in it.
    """

    tenant = models.ForeignKey("tenants.Tenant", on_delete=models.CASCADE, related_name="+")
    subject = models.CharField(max_length=160)
    status = models.CharField(
        max_length=10, choices=TicketStatus.choices, default=TicketStatus.OPEN
    )
    priority = models.CharField(
        max_length=10, choices=TicketPriority.choices, default=TicketPriority.NORMAL
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="+"
    )
    last_activity_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-last_activity_at"]


class TicketMessage(TimestampedModel):
    ticket = models.ForeignKey(Ticket, on_delete=models.CASCADE, related_name="messages")
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="+"
    )
    from_platform = models.BooleanField(default=False)
    body = models.TextField(max_length=4000)

    class Meta:
        ordering = ["created_at"]


class FeatureFlag(TimestampedModel):
    """A switch the platform team can turn on for every hospital, or for chosen ones."""

    key = models.SlugField(max_length=60, unique=True)
    name = models.CharField(max_length=80)
    description = models.CharField(max_length=300, blank=True)
    enabled = models.BooleanField(default=False)

    class Meta:
        ordering = ["name"]


class FeatureOverride(TimestampedModel):
    """One hospital's own setting for a flag, which wins over the flag's default."""

    flag = models.ForeignKey(FeatureFlag, on_delete=models.CASCADE, related_name="overrides")
    tenant = models.ForeignKey("tenants.Tenant", on_delete=models.CASCADE, related_name="+")
    enabled = models.BooleanField()

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["flag", "tenant"], name="one_override_per_hospital")
        ]
