from django.db import transaction
from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.core.api.mixins import TenantReadOnlyViewSet
from apps.core.api.schema import list_filters, query
from apps.core.payers import ApprovalStep
from apps.core.policy import Action

from .. import selectors, services
from ..models import Approval, ApprovalStatus, Membership
from . import serializers as s


def _patient_param(request) -> str | None:
    value = request.query_params.get("patient")
    if not value:
        return None
    try:
        return str(serializers.UUIDField().to_internal_value(value))
    except serializers.ValidationError:
        raise serializers.ValidationError({"patient": "Not a valid patient id."}) from None


@list_filters("patient")
class MembershipViewSet(TenantReadOnlyViewSet):
    """A patient's HMO or NHIS membership, taken when they register."""

    model = Membership
    policy_resource = "coverage.membership"
    policy_actions = {
        "verify": Action.UPDATE,
        "end": Action.UPDATE,
        "suspend": Action.UPDATE,
        "reinstate": Action.UPDATE,
        "summary": Action.VIEW,
    }
    serializer_class = s.MembershipSerializer

    def get_base_queryset(self):
        queryset = super().get_base_queryset().select_related("insurer")
        patient = _patient_param(self.request)
        return queryset.filter(patient_id=patient) if patient else queryset

    @extend_schema(request=s.EnrolSerializer, responses={201: s.MembershipSerializer})
    def create(self, request):
        data = s.EnrolSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        v = data.validated_data
        with transaction.atomic():
            membership = services.enrol(
                patient_id=v["patient"],
                insurer_id=v["insurer"],
                member_number=v["member_number"],
                plan_name=v["plan_name"],
                relation=v["relation"],
                principal_name=v["principal_name"],
                employer=v["employer"],
                primary_provider=v["primary_provider"],
                coverage_bp_override=v["coverage_bp_override"],
                effective_from=v["effective_from"],
                expires_on=v["expires_on"],
            )
            self.audit_write(Action.CREATE, membership, ["member_number", "insurer", "patient"])
        return Response(self._one(membership), status=201)

    def _one(self, membership):
        membership = Membership.objects.select_related("insurer").get(pk=membership.pk)
        return s.MembershipSerializer(membership, context=self.get_serializer_context()).data

    @extend_schema(request=s.VerifyMembershipSerializer, responses=s.MembershipSerializer)
    @action(detail=True, methods=["post"])
    def verify(self, request, pk=None):
        data = s.VerifyMembershipSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        with transaction.atomic():
            membership = services.verify(self.get_object(), **data.validated_data)
            self.audit_write(Action.UPDATE, membership, ["status"])
        return Response(self._one(membership))

    @extend_schema(request=s.ReasonSerializer, responses=s.MembershipSerializer)
    @action(detail=True, methods=["post"])
    def end(self, request, pk=None):
        data = s.ReasonSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        with transaction.atomic():
            membership = services.end(self.get_object(), reason=data.validated_data["reason"])
            self.audit_write(Action.UPDATE, membership, ["status"])
        return Response(self._one(membership))

    @extend_schema(request=s.ReasonSerializer, responses=s.MembershipSerializer)
    @action(detail=True, methods=["post"])
    def suspend(self, request, pk=None):
        data = s.ReasonSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        with transaction.atomic():
            membership = services.suspend(self.get_object(), reason=data.validated_data["reason"])
            self.audit_write(Action.UPDATE, membership, ["status"])
        return Response(self._one(membership))

    @extend_schema(request=None, responses=s.MembershipSerializer)
    @action(detail=True, methods=["post"])
    def reinstate(self, request, pk=None):
        with transaction.atomic():
            membership = services.reinstate(self.get_object())
            self.audit_write(Action.UPDATE, membership, ["status"])
        return Response(self._one(membership))

    @extend_schema(parameters=[query("patient")], responses=s.CoverageSummarySerializer)
    @action(detail=False, methods=["get"], pagination_class=None)
    def summary(self, request):
        """A patient's cover today and where each approval stands (``?patient=``)."""
        patient = _patient_param(request)
        if patient is None:
            raise serializers.ValidationError({"patient": "Say which patient."})
        membership = selectors.open_membership(patient)
        usable = selectors.usable_membership(patient)
        steps = selectors.step_states(patient, usable) if usable is not None else []
        waiting = selectors.approvals_for(patient).filter(
            status__in=[ApprovalStatus.PENDING, ApprovalStatus.EMERGENCY]
        )
        context = self.get_serializer_context()
        return Response(
            {
                "covered": usable is not None,
                "membership": (
                    s.MembershipSerializer(membership, context=context).data if membership else None
                ),
                "steps": steps,
                "waiting_for_code": s.ApprovalSerializer(waiting, many=True).data,
            }
        )


@list_filters("patient", "step", "status")
class ApprovalViewSet(TenantReadOnlyViewSet):
    """The payer's approval codes, step by step."""

    model = Approval
    policy_resource = "coverage.approval"
    policy_actions = {"decline": Action.UPDATE, "steps": Action.VIEW}
    serializer_class = s.ApprovalSerializer

    def get_base_queryset(self):
        queryset = super().get_base_queryset()
        patient = _patient_param(self.request)
        params = self.request.query_params
        if patient:
            queryset = queryset.filter(patient_id=patient)
        if params.get("step"):
            queryset = queryset.filter(step=params["step"])
        if params.get("status"):
            queryset = queryset.filter(status=params["status"])
        return queryset

    @extend_schema(request=s.ApprovalRequestSerializer, responses={201: s.ApprovalSerializer})
    def create(self, request):
        """Record the payer's code for a step, or note that the payer has been asked."""
        data = s.ApprovalRequestSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        v = data.validated_data
        with transaction.atomic():
            if v["override_reason"].strip():
                approval = services.override(
                    patient_id=v["patient"], step=v["step"], reason=v["override_reason"]
                )
            elif v["emergency_reason"].strip():
                approval = services.emergency(
                    patient_id=v["patient"], step=v["step"], reason=v["emergency_reason"]
                )
            elif v["code"].strip():
                approval = services.record_approval(
                    patient_id=v["patient"],
                    step=v["step"],
                    code=v["code"],
                    valid_until=v["valid_until"],
                    amount_limit_minor=v["amount_limit_minor"],
                    note=v["note"],
                )
            else:
                approval = services.request_approval(
                    patient_id=v["patient"], step=v["step"], note=v["note"]
                )
            self.audit_write(Action.CREATE, approval, ["step", "status"])
        return Response(s.ApprovalSerializer(approval).data, status=201)

    @extend_schema(request=s.DeclineSerializer, responses=s.ApprovalSerializer)
    @action(detail=True, methods=["post"])
    def decline(self, request, pk=None):
        data = s.DeclineSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        with transaction.atomic():
            approval = services.decline(self.get_object(), note=data.validated_data["note"])
            self.audit_write(Action.UPDATE, approval, ["status"])
        return Response(s.ApprovalSerializer(approval).data)

    @extend_schema(responses=s.StepInfoSerializer(many=True))
    @action(detail=False, methods=["get"], pagination_class=None)
    def steps(self, request):
        """The steps an approval can be for."""
        return Response([{"step": value, "label": label} for value, label in ApprovalStep.choices])
