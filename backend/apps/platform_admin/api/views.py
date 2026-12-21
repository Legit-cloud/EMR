import uuid

from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.api.permissions import PlatformAdminPermission

from .. import selectors, services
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
        ],
        responses=s.HospitalSerializer(many=True),
    )
    def get(self, request):
        rows = selectors.hospital_list(
            status=request.query_params.get("status", ""), query=request.query_params.get("q", "")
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
    @extend_schema(request=None, responses={204: None})
    def post(self, request, pk: uuid.UUID, user_id: uuid.UUID):
        services.resend_invite(request, tenant_id=pk, user_id=user_id)
        return Response(status=204)


class NotesView(PlatformView):
    @extend_schema(responses=s.NoteSerializer(many=True))
    def get(self, request, pk: uuid.UUID):
        return Response(s.NoteSerializer(selectors.notes(pk), many=True).data)

    @extend_schema(request=s.NoteInputSerializer, responses={201: s.NoteSerializer})
    def post(self, request, pk: uuid.UUID):
        data = s.NoteInputSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        note = services.add_note(request, tenant_id=pk, body=data.validated_data["body"])
        return Response(s.NoteSerializer(note).data, status=201)


class ActivityView(PlatformView):
    @extend_schema(
        parameters=[OpenApiParameter("hospital", OpenApiTypes.UUID)],
        responses=s.ActivitySerializer(many=True),
    )
    def get(self, request):
        hospital = request.query_params.get("hospital")
        rows = selectors.activity(tenant_id=hospital or None)
        return Response(s.ActivitySerializer(rows, many=True).data)
