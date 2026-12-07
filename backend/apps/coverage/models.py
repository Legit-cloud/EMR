from django.conf import settings
from django.db import models
from django.db.models import F, Q

from apps.core.models import TenantModel
from apps.core.payers import ApprovalStep


class Relation(models.TextChoices):
    PRINCIPAL = "principal", "Principal member"
    SPOUSE = "spouse", "Spouse"
    CHILD = "child", "Child"
    PARENT = "parent", "Parent"
    OTHER = "other", "Other dependant"


class MembershipStatus(models.TextChoices):
    PENDING = "pending", "Not yet verified"
    VERIFIED = "verified", "Verified"
    SUSPENDED = "suspended", "Suspended"
    ENDED = "ended", "Ended"


class Membership(TenantModel):
    """A patient's enrolment with an HMO or with NHIS, taken at registration.

    A patient has at most one open membership. Enrolling again ends the old one, so the history
    stays. The payer's own rules (its share and the steps it wants approved) live on the
    insurer, not here.
    """

    patient = models.ForeignKey("patients.Patient", on_delete=models.PROTECT, related_name="+")
    insurer = models.ForeignKey("billing.Insurer", on_delete=models.PROTECT, related_name="+")
    # The HMO enrollee number, or the NHIS number.
    member_number = models.CharField(max_length=40)
    plan_name = models.CharField(max_length=100, blank=True)
    relation = models.CharField(max_length=10, choices=Relation.choices, default=Relation.PRINCIPAL)
    principal_name = models.CharField(max_length=200, blank=True)
    employer = models.CharField(max_length=200, blank=True)
    # The facility the payer assigned the member to (NHIS primary care provider, HMO hospital).
    primary_provider = models.CharField(max_length=200, blank=True)
    # Overrides the insurer's usual share for this member, in basis points.
    coverage_bp_override = models.PositiveIntegerField(null=True, blank=True)
    effective_from = models.DateField(null=True, blank=True)
    expires_on = models.DateField(null=True, blank=True)
    status = models.CharField(
        max_length=10, choices=MembershipStatus.choices, default=MembershipStatus.PENDING
    )
    verified_at = models.DateTimeField(null=True, blank=True)
    verified_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, blank=True, related_name="+"
    )
    ended_reason = models.CharField(max_length=300, blank=True)

    class Meta(TenantModel.Meta):
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["patient"],
                condition=~Q(status="ended"),
                name="one_open_membership_per_patient",
            ),
            models.CheckConstraint(
                condition=Q(coverage_bp_override__isnull=True)
                | Q(coverage_bp_override__lte=10_000),
                name="membership_share_at_most_100",
            ),
            models.CheckConstraint(
                condition=Q(expires_on__isnull=True)
                | Q(effective_from__isnull=True)
                | Q(expires_on__gte=F("effective_from")),
                name="membership_ends_after_start",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.member_number} ({self.get_status_display()})"


class ApprovalStatus(models.TextChoices):
    PENDING = "pending", "Waiting for the payer"
    APPROVED = "approved", "Approved"
    DECLINED = "declined", "Declined"
    # Done without the payer's approval, for a stated reason, and billed to the patient.
    OVERRIDDEN = "overridden", "Overridden by a supervisor"
    EMERGENCY = "emergency", "Emergency, approval to follow"


class Approval(TenantModel):
    """The payer's approval, with its code, for one step of a covered patient's care.

    Staff ask the payer (phone, portal or email), then record the code the payer gives. One
    approval may cover several items of its step (three tests ordered together) until it
    expires or its ceiling is reached.
    """

    patient = models.ForeignKey("patients.Patient", on_delete=models.PROTECT, related_name="+")
    membership = models.ForeignKey(Membership, on_delete=models.PROTECT, related_name="approvals")
    step = models.CharField(max_length=16, choices=ApprovalStep.choices)
    status = models.CharField(
        max_length=10, choices=ApprovalStatus.choices, default=ApprovalStatus.PENDING
    )
    # The payer's code. Empty until approved; empty for an override or emergency.
    code = models.CharField(max_length=64, blank=True)
    valid_until = models.DateTimeField(null=True, blank=True)
    # The most the payer agreed to pay under this approval, when it says.
    amount_limit_minor = models.BigIntegerField(null=True, blank=True)
    currency = models.CharField(max_length=3, default="NGN")
    note = models.CharField(max_length=500, blank=True)
    # Why it went ahead without approval (override or emergency).
    override_reason = models.CharField(max_length=300, blank=True)
    decided_at = models.DateTimeField(null=True, blank=True)
    decided_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, blank=True, related_name="+"
    )

    class Meta(TenantModel.Meta):
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["patient", "step", "status"], name="approval_lookup_idx")]
        constraints = [
            models.CheckConstraint(
                condition=~Q(status="approved") | ~Q(code=""), name="approved_has_a_code"
            ),
            models.CheckConstraint(
                condition=~Q(status__in=["overridden", "emergency"]) | ~Q(override_reason=""),
                name="override_has_a_reason",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.get_step_display()}: {self.get_status_display()}"


class ApprovalUse(TenantModel):
    """What an approval was used for: an order, a prescription item, an admission."""

    approval = models.ForeignKey(Approval, on_delete=models.CASCADE, related_name="uses")
    # The same labels billing uses for a charge's source, e.g. "diagnostics.order".
    subject_type = models.CharField(max_length=40)
    subject_id = models.CharField(max_length=40)

    class Meta(TenantModel.Meta):
        ordering = ["created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["approval", "subject_type", "subject_id"], name="one_use_per_subject"
            )
        ]
        indexes = [models.Index(fields=["subject_type", "subject_id"], name="approval_use_idx")]
