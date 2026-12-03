from rest_framework import serializers

from apps.billing import selectors as billing
from apps.core.payers import ApprovalStep

from ..models import Approval, Membership, Relation


class MembershipSerializer(serializers.ModelSerializer):
    patient = serializers.UUIDField(source="patient_id", read_only=True)
    insurer = serializers.UUIDField(source="insurer_id", read_only=True)
    insurer_name = serializers.SerializerMethodField()
    insurer_kind = serializers.CharField(source="insurer.kind", read_only=True)
    share_bp = serializers.SerializerMethodField()

    class Meta:
        model = Membership
        fields = [
            "id",
            "patient",
            "insurer",
            "insurer_name",
            "insurer_kind",
            "member_number",
            "plan_name",
            "relation",
            "principal_name",
            "employer",
            "primary_provider",
            "coverage_bp_override",
            "share_bp",
            "effective_from",
            "expires_on",
            "status",
            "verified_at",
            "ended_reason",
            "created_at",
        ]
        read_only_fields = fields

    def get_insurer_name(self, membership) -> str:
        return membership.insurer.name

    def get_share_bp(self, membership) -> int:
        override = membership.coverage_bp_override
        return override if override is not None else membership.insurer.default_coverage_bp


class EnrolSerializer(serializers.Serializer):
    patient = serializers.UUIDField()
    insurer = serializers.UUIDField()
    member_number = serializers.CharField(max_length=40)
    plan_name = serializers.CharField(max_length=100, required=False, allow_blank=True, default="")
    relation = serializers.ChoiceField(choices=Relation.choices, default=Relation.PRINCIPAL)
    principal_name = serializers.CharField(
        max_length=200, required=False, allow_blank=True, default=""
    )
    employer = serializers.CharField(max_length=200, required=False, allow_blank=True, default="")
    primary_provider = serializers.CharField(
        max_length=200, required=False, allow_blank=True, default=""
    )
    coverage_bp_override = serializers.IntegerField(
        min_value=0, max_value=10_000, required=False, allow_null=True, default=None
    )
    effective_from = serializers.DateField(required=False, allow_null=True, default=None)
    expires_on = serializers.DateField(required=False, allow_null=True, default=None)

    def validate_insurer(self, value):
        if billing.insurer_terms(value) is None:
            raise serializers.ValidationError("Choose a payer from the list.")
        return value


class VerifyMembershipSerializer(serializers.Serializer):
    code = serializers.CharField(max_length=64, required=False, allow_blank=True, default="")
    note = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")


class ReasonSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=300)


class ApprovalSerializer(serializers.ModelSerializer):
    patient = serializers.UUIDField(source="patient_id", read_only=True)
    step_label = serializers.CharField(source="get_step_display", read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = Approval
        fields = [
            "id",
            "patient",
            "step",
            "step_label",
            "status",
            "status_label",
            "code",
            "valid_until",
            "amount_limit_minor",
            "currency",
            "note",
            "override_reason",
            "decided_at",
            "created_at",
        ]
        read_only_fields = fields


class ApprovalRequestSerializer(serializers.Serializer):
    patient = serializers.UUIDField()
    step = serializers.ChoiceField(choices=ApprovalStep.choices)
    # Without a code this notes that the payer has been asked; with one it records the answer.
    code = serializers.CharField(max_length=64, required=False, allow_blank=True, default="")
    valid_until = serializers.DateTimeField(required=False, allow_null=True, default=None)
    amount_limit_minor = serializers.IntegerField(
        min_value=1, required=False, allow_null=True, default=None
    )
    note = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")
    # A supervisor's reason for letting the step go ahead without a code; the patient pays.
    override_reason = serializers.CharField(
        max_length=300, required=False, allow_blank=True, default=""
    )
    # A doctor or nurse's reason for starting in an emergency; the payer's code follows.
    emergency_reason = serializers.CharField(
        max_length=300, required=False, allow_blank=True, default=""
    )


class DeclineSerializer(serializers.Serializer):
    note = serializers.CharField(max_length=500)


class StepStateSerializer(serializers.Serializer):
    step = serializers.ChoiceField(choices=ApprovalStep.choices)
    label = serializers.CharField()
    state = serializers.ChoiceField(
        choices=["approved", "emergency", "overridden", "pending", "missing"]
    )
    code = serializers.CharField(allow_blank=True)
    valid_until = serializers.DateTimeField(allow_null=True)
    approval = serializers.UUIDField(allow_null=True)


class CoverageSummarySerializer(serializers.Serializer):
    """A patient's cover today and where each step the payer asks to approve stands."""

    covered = serializers.BooleanField()
    membership = MembershipSerializer(allow_null=True)
    steps = StepStateSerializer(many=True)
    waiting_for_code = ApprovalSerializer(many=True)


class StepInfoSerializer(serializers.Serializer):
    step = serializers.ChoiceField(choices=ApprovalStep.choices)
    label = serializers.CharField()
