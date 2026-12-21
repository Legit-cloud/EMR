from rest_framework import serializers

from .. import selectors
from ..models import Announcement, SupportNote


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
    country = serializers.CharField()
    country_name = serializers.CharField()
    timezone = serializers.CharField()
    currency = serializers.CharField()
    plan_name = serializers.CharField()
    subscription_status = serializers.CharField()
    renews_on = serializers.DateField(allow_null=True)
    health = serializers.IntegerField()
    health_label = serializers.ChoiceField(
        choices=["healthy", "steady", "at_risk", "onboarding", "off"]
    )


class AdministratorSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()
    email = serializers.CharField()
    is_active = serializers.BooleanField()
    last_login = serializers.DateTimeField(allow_null=True)


class SubscriptionSerializer(serializers.Serializer):
    plan = serializers.UUIDField()
    plan_name = serializers.CharField()
    status = serializers.CharField()
    started_on = serializers.DateField()
    renews_on = serializers.DateField(allow_null=True)
    monthly_price_minor = serializers.IntegerField()
    currency = serializers.CharField()


class HospitalDetailSerializer(HospitalSerializer):
    administrators = AdministratorSerializer(many=True)
    subscription = SubscriptionSerializer(allow_null=True)


class SwitchReasonSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=500, allow_blank=True, default="")


class ProvisionSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=200)
    admin_email = serializers.EmailField()
    admin_first_name = serializers.CharField(max_length=80)
    admin_last_name = serializers.CharField(max_length=80)
    country = serializers.CharField(max_length=2, default="NG")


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
        return entry.resource.removeprefix("platform.")


class HospitalSignInSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    occurred_at = serializers.DateTimeField()
    person = serializers.CharField(source="actor_label")
    succeeded = serializers.SerializerMethodField()
    ip_address = serializers.CharField(allow_null=True)
    location = serializers.CharField(allow_blank=True)
    user_agent = serializers.CharField(allow_blank=True)

    def get_succeeded(self, entry) -> bool:
        return entry.action == "login"


class StageCountSerializer(serializers.Serializer):
    stage = serializers.CharField()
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
    countries = serializers.IntegerField()


class GrowthSerializer(serializers.Serializer):
    month = serializers.CharField()
    new = serializers.IntegerField()
    total = serializers.IntegerField()


class MoneySerializer(serializers.Serializer):
    currency = serializers.CharField()
    minor = serializers.IntegerField()


class RevenueSerializer(serializers.Serializer):
    mrr = MoneySerializer(many=True)
    past_due_value = MoneySerializer(many=True)
    active = serializers.IntegerField()
    trialing = serializers.IntegerField()
    past_due = serializers.IntegerField()
    without_plan = serializers.IntegerField()


class RegionSerializer(serializers.Serializer):
    country = serializers.CharField()
    name = serializers.CharField()
    currency = serializers.CharField()
    timezone = serializers.CharField()
    hospitals = serializers.IntegerField()
    live = serializers.IntegerField()
    switched_off = serializers.IntegerField()
    staff = serializers.IntegerField()
    patients = serializers.IntegerField()
    appointments_30d = serializers.IntegerField()


class OverviewSerializer(serializers.Serializer):
    totals = TotalsSerializer()
    revenue = RevenueSerializer()
    stages = StageCountSerializer(many=True)
    growth = GrowthSerializer(many=True)
    needs_attention = HospitalSerializer(many=True)
    at_risk = HospitalSerializer(many=True)
    pending_signups = PendingSignupSerializer(many=True)
    regions = RegionSerializer(many=True)


class PlanSerializer(serializers.Serializer):
    id = serializers.UUIDField(read_only=True)
    code = serializers.SlugField(max_length=40)
    name = serializers.CharField(max_length=80)
    description = serializers.CharField(max_length=300, allow_blank=True, default="")
    monthly_price_minor = serializers.IntegerField(min_value=0)
    currency = serializers.RegexField(r"^[A-Za-z]{3}$")
    included_staff = serializers.IntegerField(min_value=1, allow_null=True, default=None)
    is_active = serializers.BooleanField(read_only=True)
    hospitals = serializers.IntegerField(read_only=True)


class PlanUpdateSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=80, required=False)
    description = serializers.CharField(max_length=300, allow_blank=True, required=False)
    monthly_price_minor = serializers.IntegerField(min_value=0, required=False)
    included_staff = serializers.IntegerField(min_value=1, allow_null=True, required=False)
    is_active = serializers.BooleanField(required=False)


class SubscriptionInputSerializer(serializers.Serializer):
    plan = serializers.UUIDField()
    status = serializers.CharField(max_length=12)
    renews_on = serializers.DateField(allow_null=True, default=None)


class RenewalSerializer(serializers.Serializer):
    hospital_id = serializers.UUIDField()
    hospital = serializers.CharField()
    plan_name = serializers.CharField()
    status = serializers.CharField()
    renews_on = serializers.DateField()
    monthly_price_minor = serializers.IntegerField()
    currency = serializers.CharField()


class AnnouncementSerializer(serializers.ModelSerializer):
    live = serializers.SerializerMethodField()

    class Meta:
        model = Announcement
        fields = [
            "id",
            "title",
            "body",
            "severity",
            "country",
            "starts_at",
            "ends_at",
            "ended_at",
            "live",
        ]
        read_only_fields = ["id", "ended_at", "live"]

    def get_live(self, notice) -> bool:
        return selectors.is_live(notice)


class AnnouncementInputSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=120)
    body = serializers.CharField(max_length=600)
    severity = serializers.ChoiceField(choices=["info", "maintenance", "warning"], default="info")
    country = serializers.CharField(max_length=2, allow_blank=True, default="")
    starts_at = serializers.DateTimeField(required=False, allow_null=True, default=None)
    ends_at = serializers.DateTimeField(required=False, allow_null=True, default=None)


class CurrentAnnouncementSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    title = serializers.CharField()
    body = serializers.CharField()
    severity = serializers.CharField()


class HealthCheckSerializer(serializers.Serializer):
    name = serializers.CharField()
    status = serializers.CharField()
    detail = serializers.CharField()
    ms = serializers.IntegerField(allow_null=True)


class SystemHealthSerializer(serializers.Serializer):
    status = serializers.CharField()
    checked_at = serializers.DateTimeField()
    checks = HealthCheckSerializer(many=True)


class TeamMemberSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()
    username = serializers.CharField()
    email = serializers.CharField()
    is_active = serializers.BooleanField()
    last_login = serializers.DateTimeField(allow_null=True)
    has_authenticator = serializers.BooleanField()
    role = serializers.CharField()


class CountrySerializer(serializers.Serializer):
    code = serializers.CharField()
    name = serializers.CharField()
    currency = serializers.CharField()
    timezone = serializers.CharField()


class PlatformSettingsSerializer(serializers.Serializer):
    support_email = serializers.EmailField(allow_blank=True)
    default_country = serializers.CharField(max_length=2)
    default_trial_days = serializers.IntegerField(min_value=0, max_value=90)
    self_signup_open = serializers.BooleanField()
    updated_at = serializers.DateTimeField(read_only=True, allow_null=True)


class InviteTeamMemberSerializer(serializers.Serializer):
    email = serializers.EmailField()
    role = serializers.CharField(max_length=16, default="support")
    first_name = serializers.CharField(max_length=150)
    last_name = serializers.CharField(max_length=150)


class TeamAccessSerializer(serializers.Serializer):
    active = serializers.BooleanField()
    reason = serializers.CharField(max_length=500, allow_blank=True, default="")


class TeamRoleSerializer(serializers.Serializer):
    role = serializers.CharField(max_length=16)


class TicketSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    subject = serializers.CharField()
    status = serializers.CharField()
    priority = serializers.CharField()
    hospital_id = serializers.UUIDField()
    hospital = serializers.CharField()
    created_by = serializers.CharField()
    created_at = serializers.DateTimeField()
    last_activity_at = serializers.DateTimeField()
    messages = serializers.IntegerField()


class TicketMessageSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    body = serializers.CharField()
    from_platform = serializers.BooleanField()
    author = serializers.CharField()
    created_at = serializers.DateTimeField()


class TicketDetailSerializer(TicketSerializer):
    thread = TicketMessageSerializer(many=True)


class OpenTicketSerializer(serializers.Serializer):
    subject = serializers.CharField(max_length=160)
    body = serializers.CharField(max_length=4000)
    priority = serializers.CharField(max_length=10, default="normal")


class TicketReplySerializer(serializers.Serializer):
    body = serializers.CharField(max_length=4000)
    status = serializers.CharField(max_length=10, default="pending")


class TicketStatusSerializer(serializers.Serializer):
    status = serializers.CharField(max_length=10)


class FlagOverrideSerializer(serializers.Serializer):
    hospital_id = serializers.UUIDField()
    hospital = serializers.CharField()
    enabled = serializers.BooleanField()


class FeatureFlagSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    key = serializers.CharField()
    name = serializers.CharField()
    description = serializers.CharField()
    enabled = serializers.BooleanField()
    overrides = FlagOverrideSerializer(many=True)


class FeatureFlagInputSerializer(serializers.Serializer):
    key = serializers.CharField(max_length=60)
    name = serializers.CharField(max_length=80)
    description = serializers.CharField(max_length=300, allow_blank=True, default="")


class FeatureFlagToggleSerializer(serializers.Serializer):
    enabled = serializers.BooleanField()


class FlagOverrideInputSerializer(serializers.Serializer):
    enabled = serializers.BooleanField(allow_null=True)


class CurrentFeaturesSerializer(serializers.Serializer):
    keys = serializers.ListField(child=serializers.CharField())


class SupportInfoSerializer(serializers.Serializer):
    support_email = serializers.CharField(allow_blank=True)
