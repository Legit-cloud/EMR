from rest_framework import serializers

from ..models import SupportNote


class HospitalSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()
    slug = serializers.CharField()
    city = serializers.CharField()
    facility_type = serializers.CharField()
    is_active = serializers.BooleanField()
    stage = serializers.ChoiceField(choices=["not_started", "setting_up", "live"])
    created_at = serializers.DateTimeField()
    last_active = serializers.DateTimeField(allow_null=True)
    staff = serializers.IntegerField()
    patients = serializers.IntegerField()
    appointments_30d = serializers.IntegerField()
    departments = serializers.IntegerField()
    modules = serializers.ListField(child=serializers.CharField())


class AdministratorSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()
    email = serializers.CharField()
    is_active = serializers.BooleanField()
    last_login = serializers.DateTimeField(allow_null=True)


class HospitalDetailSerializer(HospitalSerializer):
    administrators = AdministratorSerializer(many=True)


class SwitchReasonSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=500, allow_blank=True, default="")


class ProvisionSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=200)
    admin_email = serializers.EmailField()
    admin_first_name = serializers.CharField(max_length=80)
    admin_last_name = serializers.CharField(max_length=80)


class NoteSerializer(serializers.ModelSerializer):
    author = serializers.SerializerMethodField()

    class Meta:
        model = SupportNote
        fields = ["id", "body", "author", "created_at"]
        read_only_fields = ["id", "author", "created_at"]

    def get_author(self, note) -> str:
        return note.author.get_username() if note.author else ""


class NoteInputSerializer(serializers.Serializer):
    body = serializers.CharField(max_length=2000)


class ActivitySerializer(serializers.Serializer):
    id = serializers.UUIDField()
    occurred_at = serializers.DateTimeField()
    actor = serializers.CharField(source="actor_label")
    what = serializers.SerializerMethodField()
    hospital_id = serializers.CharField(source="object_id")
    reason = serializers.CharField()
    details = serializers.DictField()

    def get_what(self, entry) -> str:
        return entry.resource.removeprefix("platform.organisation.")


class StageCountSerializer(serializers.Serializer):
    stage = serializers.CharField()
    count = serializers.IntegerField()


class SignupMonthSerializer(serializers.Serializer):
    month = serializers.CharField()
    count = serializers.IntegerField()


class PendingSignupSerializer(serializers.Serializer):
    organisation_name = serializers.CharField()
    contact_name = serializers.CharField()
    email = serializers.CharField()
    requested_at = serializers.DateTimeField()
    code_expired = serializers.BooleanField()


class TotalsSerializer(serializers.Serializer):
    hospitals = serializers.IntegerField()
    live = serializers.IntegerField()
    setting_up = serializers.IntegerField()
    switched_off = serializers.IntegerField()
    staff = serializers.IntegerField()
    patients = serializers.IntegerField()
    appointments_30d = serializers.IntegerField()
    pending_signups = serializers.IntegerField()


class OverviewSerializer(serializers.Serializer):
    totals = TotalsSerializer()
    stages = StageCountSerializer(many=True)
    signups = SignupMonthSerializer(many=True)
    needs_attention = HospitalSerializer(many=True)
    pending_signups = PendingSignupSerializer(many=True)
