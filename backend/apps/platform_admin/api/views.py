import uuid

from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import exceptions
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.api.mixins import TenantScopedAPIMixin
from apps.core.api.permissions import PlatformAdminPermission, TenantUserPermission
from apps.core.tenancy import get_current_tenant_id
from apps.tenants import selectors as tenant_selectors

from .. import selectors, services
from ..countries import COUNTRIES
from . import serializers as s


class PlatformView(APIView):
    permission_classes = [PlatformAdminPermission]


class OverviewView(PlatformView):
    @extend_schema(responses=s.OverviewSerializer)
    def get(self, request):
        return Response(s.OverviewSerializer(selectors.overview()).data)


class HospitalListView(PlatformView):
    @extend_schema(
        parameters=[
            OpenApiParameter("status", OpenApiTypes.STR, enum=["live", "setup", "off"]),
            OpenApiParameter("q", OpenApiTypes.STR),
            OpenApiParameter("country", OpenApiTypes.STR),
        ],
        responses=s.HospitalSerializer(many=True),
    )
    def get(self, request):
        rows = selectors.hospital_list(
            status=request.query_params.get("status", ""),
            query=request.query_params.get("q", ""),
            country=request.query_params.get("country", ""),
        )
        return Response(s.HospitalSerializer(rows, many=True).data)

    @extend_schema(request=s.ProvisionSerializer, responses={201: s.HospitalDetailSerializer})
    def post(self, request):
        data = s.ProvisionSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        tenant = services.provision(request, **data.validated_data)
        detail = selectors.hospital_detail(tenant.id)
        return Response(s.HospitalDetailSerializer(detail).data, status=201)


class HospitalDetailView(PlatformView):
    @extend_schema(responses=s.HospitalDetailSerializer)
    def get(self, request, pk: uuid.UUID):
        detail = selectors.hospital_detail(pk)
        if detail is None:
            raise services.HospitalNotFound()
        return Response(s.HospitalDetailSerializer(detail).data)


SUPPORT = ("owner", "support")
FINANCE = ("owner", "finance")


class _Switch(PlatformView):
    perform = None

    @extend_schema(request=s.SwitchReasonSerializer, responses=s.HospitalDetailSerializer)
    def post(self, request, pk: uuid.UUID):
        data = s.SwitchReasonSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        self.perform(request, tenant_id=pk, reason=data.validated_data["reason"])
        return Response(s.HospitalDetailSerializer(selectors.hospital_detail(pk)).data)


class SwitchOffView(_Switch):
    perform = staticmethod(services.switch_off)


class SwitchOnView(_Switch):
    perform = staticmethod(services.switch_on)


class ResendInviteView(PlatformView):
    platform_write_roles = SUPPORT

    @extend_schema(request=None, responses={204: None})
    def post(self, request, pk: uuid.UUID, user_id: uuid.UUID):
        services.resend_invite(request, tenant_id=pk, user_id=user_id)
        return Response(status=204)


class NotesView(PlatformView):
    platform_write_roles = SUPPORT

    @extend_schema(responses=s.NoteSerializer(many=True))
    def get(self, request, pk: uuid.UUID):
        return Response(s.NoteSerializer(selectors.notes(pk), many=True).data)

    @extend_schema(request=s.NoteInputSerializer, responses={201: s.NoteSerializer})
    def post(self, request, pk: uuid.UUID):
        data = s.NoteInputSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        note = services.add_note(request, tenant_id=pk, body=data.validated_data["body"])
        return Response(s.NoteSerializer(note).data, status=201)


class HospitalSignInsView(PlatformView):
    @extend_schema(responses=s.HospitalSignInSerializer(many=True))
    def get(self, request, pk: uuid.UUID):
        return Response(s.HospitalSignInSerializer(selectors.sign_ins(pk), many=True).data)


class ActivityView(PlatformView):
    @extend_schema(
        parameters=[OpenApiParameter("hospital", OpenApiTypes.UUID)],
        responses=s.ActivitySerializer(many=True),
    )
    def get(self, request):
        hospital = request.query_params.get("hospital")
        rows = selectors.activity(tenant_id=hospital or None)
        return Response(s.ActivitySerializer(rows, many=True).data)


class SubscriptionView(PlatformView):
    platform_write_roles = FINANCE

    @extend_schema(request=s.SubscriptionInputSerializer, responses=s.HospitalDetailSerializer)
    def put(self, request, pk: uuid.UUID):
        data = s.SubscriptionInputSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        v = data.validated_data
        services.set_subscription(
            request, tenant_id=pk, plan_id=v["plan"], status=v["status"], renews_on=v["renews_on"]
        )
        return Response(s.HospitalDetailSerializer(selectors.hospital_detail(pk)).data)


class RegionsView(PlatformView):
    @extend_schema(responses=s.RegionSerializer(many=True))
    def get(self, request):
        return Response(s.RegionSerializer(selectors.regions(), many=True).data)


class CountriesView(PlatformView):
    @extend_schema(responses=s.CountrySerializer(many=True))
    def get(self, request):
        rows = [
            {"code": code, "name": name, "currency": cur, "timezone": tz}
            for code, (name, cur, tz) in COUNTRIES.items()
        ]
        return Response(s.CountrySerializer(rows, many=True).data)


class PlanListView(PlatformView):
    platform_write_roles = FINANCE

    @extend_schema(responses=s.PlanSerializer(many=True))
    def get(self, request):
        return Response(s.PlanSerializer(selectors.plans(), many=True).data)

    @extend_schema(request=s.PlanSerializer, responses={201: s.PlanSerializer})
    def post(self, request):
        data = s.PlanSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        plan = services.create_plan(request, **data.validated_data)
        row = next(p for p in selectors.plans() if p["id"] == plan.pk)
        return Response(s.PlanSerializer(row).data, status=201)


class PlanDetailView(PlatformView):
    platform_write_roles = FINANCE

    @extend_schema(request=s.PlanUpdateSerializer, responses=s.PlanSerializer)
    def patch(self, request, pk: uuid.UUID):
        data = s.PlanUpdateSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        services.update_plan(request, plan_id=pk, **data.validated_data)
        row = next(p for p in selectors.plans() if p["id"] == pk)
        return Response(s.PlanSerializer(row).data)


class RenewalsView(PlatformView):
    @extend_schema(responses=s.RenewalSerializer(many=True))
    def get(self, request):
        return Response(s.RenewalSerializer(selectors.renewals(), many=True).data)


class AnnouncementListView(PlatformView):
    @extend_schema(responses=s.AnnouncementSerializer(many=True))
    def get(self, request):
        return Response(s.AnnouncementSerializer(selectors.announcements(), many=True).data)

    @extend_schema(request=s.AnnouncementInputSerializer, responses={201: s.AnnouncementSerializer})
    def post(self, request):
        data = s.AnnouncementInputSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        notice = services.publish_announcement(request, **data.validated_data)
        return Response(s.AnnouncementSerializer(notice).data, status=201)


class AnnouncementEndView(PlatformView):
    @extend_schema(request=None, responses=s.AnnouncementSerializer)
    def post(self, request, pk: uuid.UUID):
        notice = services.end_announcement(request, announcement_id=pk)
        return Response(s.AnnouncementSerializer(notice).data)


class CurrentAnnouncementsView(TenantScopedAPIMixin, APIView):
    """What a signed-in person at a hospital sees: the platform's notices for their country."""

    permission_classes = [TenantUserPermission]

    @extend_schema(responses=s.CurrentAnnouncementSerializer(many=True))
    def get(self, request):
        tenant = tenant_selectors.organisation(get_current_tenant_id())
        rows = selectors.announcements_for(country=tenant["country"] if tenant else "")
        return Response(s.CurrentAnnouncementSerializer(rows, many=True).data)


class HealthView(PlatformView):
    @extend_schema(responses=s.SystemHealthSerializer)
    def get(self, request):
        return Response(s.SystemHealthSerializer(selectors.system_health()).data)


class TeamView(PlatformView):
    platform_read_roles = ("owner",)

    @extend_schema(responses=s.TeamMemberSerializer(many=True))
    def get(self, request):
        return Response(s.TeamMemberSerializer(selectors.team(), many=True).data)

    @extend_schema(request=s.InviteTeamMemberSerializer, responses={201: s.TeamMemberSerializer})
    def post(self, request):
        data = s.InviteTeamMemberSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        user = services.invite_team_member(request, **data.validated_data)
        member = next(m for m in selectors.team() if m["id"] == user.pk)
        return Response(s.TeamMemberSerializer(member).data, status=201)


class ResendTeamInviteView(PlatformView):
    @extend_schema(request=None, responses={204: None})
    def post(self, request, pk: uuid.UUID):
        services.resend_team_invite(request, user_id=pk)
        return Response(status=204)


class SettingsView(PlatformView):
    platform_read_roles = ("owner",)

    @extend_schema(responses=s.PlatformSettingsSerializer)
    def get(self, request):
        return Response(s.PlatformSettingsSerializer(selectors.platform_settings()).data)

    @extend_schema(request=s.PlatformSettingsSerializer, responses=s.PlatformSettingsSerializer)
    def put(self, request):
        data = s.PlatformSettingsSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        services.update_settings(request, **data.validated_data)
        return Response(s.PlatformSettingsSerializer(selectors.platform_settings()).data)


class TeamAccessView(PlatformView):
    platform_write_roles = ("owner",)

    @extend_schema(request=s.TeamAccessSerializer, responses={204: None})
    def put(self, request, pk: uuid.UUID):
        data = s.TeamAccessSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        services.set_team_access(request, user_id=pk, **data.validated_data)
        return Response(status=204)


class TeamRoleView(PlatformView):
    @extend_schema(request=s.TeamRoleSerializer, responses={204: None})
    def put(self, request, pk: uuid.UUID):
        data = s.TeamRoleSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        services.set_team_role(request, user_id=pk, **data.validated_data)
        return Response(status=204)


class TicketListView(PlatformView):
    platform_write_roles = SUPPORT

    @extend_schema(
        parameters=[OpenApiParameter("status", OpenApiTypes.STR)],
        responses=s.TicketSerializer(many=True),
    )
    def get(self, request):
        rows = selectors.tickets(status=request.query_params.get("status", ""))
        return Response(s.TicketSerializer(rows, many=True).data)


class TicketDetailView(PlatformView):
    platform_write_roles = SUPPORT

    @extend_schema(responses=s.TicketDetailSerializer)
    def get(self, request, pk: uuid.UUID):
        row = selectors.ticket_detail(pk)
        if row is None:
            raise services.HospitalNotFound("That ticket does not exist.")
        return Response(s.TicketDetailSerializer(row).data)

    @extend_schema(request=s.TicketStatusSerializer, responses=s.TicketDetailSerializer)
    def put(self, request, pk: uuid.UUID):
        data = s.TicketStatusSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        services.set_ticket_status(request, ticket_id=pk, status=data.validated_data["status"])
        return Response(s.TicketDetailSerializer(selectors.ticket_detail(pk)).data)


class TicketReplyView(PlatformView):
    platform_write_roles = SUPPORT

    @extend_schema(request=s.TicketReplySerializer, responses=s.TicketDetailSerializer)
    def post(self, request, pk: uuid.UUID):
        data = s.TicketReplySerializer(data=request.data)
        data.is_valid(raise_exception=True)
        services.reply_as_platform(request, ticket_id=pk, **data.validated_data)
        return Response(s.TicketDetailSerializer(selectors.ticket_detail(pk)).data)


class FlagListView(PlatformView):
    @extend_schema(responses=s.FeatureFlagSerializer(many=True))
    def get(self, request):
        return Response(s.FeatureFlagSerializer(selectors.flags(), many=True).data)

    @extend_schema(request=s.FeatureFlagInputSerializer, responses={201: s.FeatureFlagSerializer})
    def post(self, request):
        data = s.FeatureFlagInputSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        flag = services.create_flag(request, **data.validated_data)
        row = next(f for f in selectors.flags() if f["id"] == flag.pk)
        return Response(s.FeatureFlagSerializer(row).data, status=201)


class FlagDetailView(PlatformView):
    @extend_schema(request=s.FeatureFlagToggleSerializer, responses=s.FeatureFlagSerializer)
    def patch(self, request, pk: uuid.UUID):
        data = s.FeatureFlagToggleSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        services.set_flag(request, flag_id=pk, enabled=data.validated_data["enabled"])
        row = next(f for f in selectors.flags() if f["id"] == pk)
        return Response(s.FeatureFlagSerializer(row).data)


class FlagOverrideView(PlatformView):
    @extend_schema(request=s.FlagOverrideInputSerializer, responses=s.FeatureFlagSerializer)
    def put(self, request, pk: uuid.UUID, hospital_id: uuid.UUID):
        data = s.FlagOverrideInputSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        services.set_flag_override(
            request, flag_id=pk, tenant_id=hospital_id, enabled=data.validated_data["enabled"]
        )
        row = next(f for f in selectors.flags() if f["id"] == pk)
        return Response(s.FeatureFlagSerializer(row).data)


class ExportHospitalView(PlatformView):
    """A hospital's account record as a download. A POST, so it needs a recent code; owner only.
    Never carries patient or clinical data."""

    @extend_schema(request=None, responses={200: OpenApiTypes.OBJECT})
    def post(self, request, pk: uuid.UUID):
        data = services.export_hospital(request, tenant_id=pk)
        response = Response(data)
        response["Content-Disposition"] = 'attachment; filename="hospital-export.json"'
        return response


# -- for people at a hospital -------------------------------------------------------------------


class HospitalSupportMixin(TenantScopedAPIMixin):
    permission_classes = [TenantUserPermission]

    def _own_only(self, request) -> bool:
        from apps.accounts import selectors as accounts_selectors
        from apps.core.roles import Role

        roles = accounts_selectors.roles_of(request.user.pk)
        if set(roles) <= {Role.PATIENT}:
            raise exceptions.PermissionDenied("Support is for the hospital's staff.")
        return not ({Role.TENANT_ADMIN, Role.CLINICAL_DIRECTOR} & set(roles))


class SupportTicketListView(HospitalSupportMixin, APIView):
    @extend_schema(responses=s.TicketSerializer(many=True))
    def get(self, request):
        rows = selectors.tickets(
            tenant_id=get_current_tenant_id(),
            created_by=request.user if self._own_only(request) else None,
        )
        return Response(s.TicketSerializer(rows, many=True).data)

    @extend_schema(request=s.OpenTicketSerializer, responses={201: s.TicketDetailSerializer})
    def post(self, request):
        data = s.OpenTicketSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        ticket = services.open_ticket(
            tenant_id=get_current_tenant_id(), user=request.user, **data.validated_data
        )
        return Response(
            s.TicketDetailSerializer(selectors.ticket_detail(ticket.pk)).data, status=201
        )


class SupportTicketDetailView(HospitalSupportMixin, APIView):
    def _row(self, request, pk):
        row = selectors.ticket_detail(
            pk,
            tenant_id=get_current_tenant_id(),
            created_by=request.user if self._own_only(request) else None,
        )
        if row is None:
            raise services.HospitalNotFound("That request does not exist.")
        return row

    @extend_schema(responses=s.TicketDetailSerializer)
    def get(self, request, pk: uuid.UUID):
        return Response(s.TicketDetailSerializer(self._row(request, pk)).data)


class SupportTicketReplyView(SupportTicketDetailView):
    @extend_schema(request=s.NoteInputSerializer, responses=s.TicketDetailSerializer)
    def post(self, request, pk: uuid.UUID):
        from ..models import Ticket

        self._row(request, pk)
        data = s.NoteInputSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        services.reply_as_hospital(
            ticket=Ticket.objects.get(pk=pk), user=request.user, body=data.validated_data["body"]
        )
        return Response(s.TicketDetailSerializer(selectors.ticket_detail(pk)).data)


class SupportInfoView(HospitalSupportMixin, APIView):
    @extend_schema(responses=s.SupportInfoSerializer)
    def get(self, request):
        return Response(s.SupportInfoSerializer(selectors.support_info()).data)


class CurrentFeaturesView(HospitalSupportMixin, APIView):
    @extend_schema(responses=s.CurrentFeaturesSerializer)
    def get(self, request):
        keys = selectors.enabled_features(get_current_tenant_id())
        return Response(s.CurrentFeaturesSerializer({"keys": keys}).data)
