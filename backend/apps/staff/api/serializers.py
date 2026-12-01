from rest_framework import serializers

from apps.core.api.serializers import CleanModelSerializer, HideBillingFieldsMixin

from ..models import LeaveRequest, LicenceVerification, Shift, StaffProfile


class StaffProfileSerializer(HideBillingFieldsMixin, CleanModelSerializer):
    billing_fields = ("consultation_fee_minor", "consultation_fee_currency")

    display_name = serializers.CharField(source="__str__", read_only=True)
    on_duty = serializers.SerializerMethodField()

    class Meta:
        model = StaffProfile
        fields = [
            "id",
            "user",
            "display_name",
            "staff_type",
            "title",
            "specialty",
            "licensing_body",
            "licence_number",
            "licence_expires_on",
            "licence_verification",
            "licence_verified_at",
            "licence_verification_reference",
            "licence_flag",
            "consultation_fee_minor",
            "consultation_fee_currency",
            "on_duty",
        ]
        read_only_fields = [
            "id",
            "licence_verification",
            "licence_verified_at",
            "licence_verification_reference",
            "licence_flag",
        ]

    def get_on_duty(self, profile) -> bool:
        return any(s.ended_at is None for s in profile.shifts.all())

    def validate(self, attrs):
        if self.instance is not None and "user" in attrs and attrs["user"] != self.instance.user:
            raise serializers.ValidationError({"user": "A profile keeps its user."})
        return attrs


class LicenceVerificationSerializer(serializers.Serializer):
    outcome = serializers.ChoiceField(
        choices=[LicenceVerification.VERIFIED, LicenceVerification.REJECTED]
    )
    reference = serializers.CharField(max_length=200)


class ShiftSerializer(serializers.ModelSerializer):
    class Meta:
        model = Shift
        fields = ["id", "staff", "started_at", "ended_at"]
        read_only_fields = fields


class StaffSummarySerializer(serializers.Serializer):
    doctors = serializers.IntegerField()
    general = serializers.IntegerField()
    licences_expiring = serializers.IntegerField()
    licences_expired = serializers.IntegerField()


class LeaveRequestSerializer(serializers.ModelSerializer):
    staff_name = serializers.CharField(source="staff.__str__", read_only=True)
    staff_user = serializers.UUIDField(source="staff.user_id", read_only=True)
    leave_type_label = serializers.CharField(source="get_leave_type_display", read_only=True)
    days = serializers.IntegerField(read_only=True)
    decided_by_name = serializers.SerializerMethodField()

    class Meta:
        model = LeaveRequest
        fields = [
            "id",
            "staff_name",
            "staff_user",
            "leave_type",
            "leave_type_label",
            "start_date",
            "end_date",
            "days",
            "reason",
            "status",
            "decided_by_name",
            "decided_at",
            "decision_note",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "status",
            "decided_at",
            "decision_note",
            "created_at",
        ]

    def get_decided_by_name(self, leave) -> str:
        user = leave.decided_by
        return (user.get_full_name() or user.get_username()) if user else ""

    def validate(self, attrs):
        if self.instance is not None:
            raise serializers.ValidationError("A leave request cannot be edited; cancel it.")
        if attrs["end_date"] < attrs["start_date"]:
            raise serializers.ValidationError(
                {"end_date": "The last day cannot be before the first day."}
            )
        return attrs


class LeaveDecisionSerializer(serializers.Serializer):
    note = serializers.CharField(max_length=500, allow_blank=True, default="")
