from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.middleware.csrf import get_token
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import ensure_csrf_cookie
from drf_spectacular.utils import extend_schema
from rest_framework import permissions, serializers, status
from rest_framework.authentication import SessionAuthentication
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.core import policy
from apps.core.api.mixins import TenantModelViewSet, TenantReadOnlyViewSet
from apps.core.api.permissions import TenantUserPermission
from apps.core.policy import Action
from apps.core.tenancy import get_current_tenant_id
from apps.staff import services as staff_services

from .. import selectors, services
from ..models import BreakGlassGrant, RoleAssignment, User
from . import serializers as s


class AuthThrottleMixin:
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"


class LoginView(AuthThrottleMixin, APIView):
    """Sign in with the password, then the code from the authenticator app.

    Without ``otp_token`` the answer is ``mfa_required``, or ``mfa_setup_required`` with the QR
    code on a first sign-in; send the same credentials again with the code. A recovery code works
    in place of an app code. Session or bearer token."""

    authentication_classes = []
    permission_classes = [permissions.AllowAny]

    @extend_schema(request=s.LoginSerializer, responses=s.LoginResultSerializer)
    def post(self, request):
        data = s.LoginSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        if data.validated_data["mode"] == "session":
            # Session sign-in sets a cookie, so it must carry the CSRF token (login CSRF).
            SessionAuthentication().enforce_csrf(request._request)
        user, raw_token, recovery_codes = services.sign_in(request, **data.validated_data)
        body = {"user_id": str(user.pk)}
        if raw_token:
            body["token"] = raw_token
        if recovery_codes:
            body["recovery_codes"] = recovery_codes
        return Response(body)


class CsrfTokenSerializer(serializers.Serializer):
    csrf_token = serializers.CharField()


@method_decorator(ensure_csrf_cookie, name="dispatch")
class CsrfView(APIView):
    """Sets the CSRF cookie for the web app before a session sign-in."""

    authentication_classes = []
    permission_classes = [permissions.AllowAny]

    @extend_schema(responses=CsrfTokenSerializer)
    def get(self, request):
        return Response({"csrf_token": get_token(request)})


class LogoutView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(request=None, responses={204: None})
    def post(self, request):
        services.sign_out(request)
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(responses=s.MeSerializer)
    def get(self, request):
        user = request.user
        context = {
            "subject": policy.subject_for(user, get_current_tenant_id()),
            "mfa_enabled": selectors.confirmed_device(user) is not None,
        }
        return Response(s.MeSerializer(user, context=context).data)


class StepUpView(AuthThrottleMixin, APIView):
    """Confirm the signed-in user's code again so risky actions are allowed for a while."""

    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(request=s.StepUpSerializer, responses={204: None})
    def post(self, request):
        data = s.StepUpSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        services.step_up(request, otp_token=data.validated_data["otp_token"])
        return Response(status=status.HTTP_204_NO_CONTENT)


class SignInsView(APIView):
    """Your own recent sign-ins: when, from where and on what device."""

    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(responses=s.SignInSerializer(many=True))
    def get(self, request):
        return Response(s.SignInSerializer(selectors.recent_sign_ins(request.user), many=True).data)


class ChangePasswordView(AuthThrottleMixin, APIView):
    """Change your own password. Needs the current password and a fresh authenticator code."""

    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(request=s.ChangePasswordSerializer, responses={204: None})
    def post(self, request):
        data = s.ChangePasswordSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        services.change_password(request, **data.validated_data)
        return Response(status=status.HTTP_204_NO_CONTENT)


class PasswordResetRequestView(AuthThrottleMixin, APIView):
    authentication_classes = []
    permission_classes = [permissions.AllowAny]

    @extend_schema(request=s.PasswordResetRequestSerializer, responses={202: None})
    def post(self, request):
        data = s.PasswordResetRequestSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        services.request_password_reset(request, data.validated_data["email"])
        return Response(status=status.HTTP_202_ACCEPTED)


class PasswordResetConfirmView(AuthThrottleMixin, APIView):
    authentication_classes = []
    permission_classes = [permissions.AllowAny]

    @extend_schema(request=s.PasswordResetConfirmSerializer, responses={204: None})
    def post(self, request):
        data = s.PasswordResetConfirmSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        try:
            services.reset_password(request, **data.validated_data)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"new_password": exc.messages}) from exc
        return Response(status=status.HTTP_204_NO_CONTENT)


class BreakGlassRequestView(APIView):
    """A clinician opens one record outside their scope by giving a reason."""

    permission_classes = [TenantUserPermission]

    @extend_schema(
        request=s.BreakGlassRequestSerializer, responses={201: s.BreakGlassGrantSerializer}
    )
    def post(self, request):
        data = s.BreakGlassRequestSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        grant = services.request_break_glass(
            request,
            resource_name=data.validated_data["resource"],
            object_id=str(data.validated_data["object_id"]),
            reason=data.validated_data["reason"],
        )
        return Response(s.BreakGlassGrantSerializer(grant).data, status=status.HTTP_201_CREATED)


class PatientBreakGlassView(APIView):
    """Tells the chart whether some of a patient's records are outside the user's access,
    so it can offer patient-level break-glass, and shows any grant already open."""

    permission_classes = [TenantUserPermission]

    @extend_schema(responses=s.PatientBreakGlassSerializer)
    def get(self, request, patient_id):
        if (
            not policy.get_resource(policy.PATIENT_RESOURCE)
            .model.objects.filter(pk=patient_id)
            .exists()
        ):
            raise NotFound()
        subject = policy.subject_for(request.user, request.tenant_id)
        data = {
            "patient": patient_id,
            "hidden_records": policy.has_hidden_records(subject, patient_id),
            "can_break_glass": subject.can_break_glass(),
            "grant": selectors.active_patient_grant(request.user.pk, patient_id),
        }
        return Response(s.PatientBreakGlassSerializer(data).data)


class BreakGlassGrantViewSet(TenantReadOnlyViewSet):
    """Compliance review queue for break-glass access."""

    model = BreakGlassGrant
    policy_resource = "accounts.breakglassgrant"
    policy_actions = {"review": Action.UPDATE}
    serializer_class = s.BreakGlassGrantSerializer

    def get_base_queryset(self):
        queryset = super().get_base_queryset()
        review_status = self.request.query_params.get("review_status")
        return queryset.filter(review_status=review_status) if review_status else queryset

    @extend_schema(request=s.BreakGlassReviewSerializer, responses=s.BreakGlassGrantSerializer)
    @action(detail=True, methods=["post"])
    def review(self, request, pk=None):
        grant = self.get_object()
        data = s.BreakGlassReviewSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        services.review_break_glass(request, grant, **data.validated_data)
        return Response(s.BreakGlassGrantSerializer(grant).data)


class UserViewSet(TenantModelViewSet):
    """Tenant admins manage the users of their organisation. Users are deactivated, not deleted."""

    model = User
    policy_resource = "accounts.user"
    policy_actions = {
        "deactivate": Action.UPDATE,
        "roles": Action.VIEW,
        "reset_authenticator": Action.UPDATE,
    }
    step_up_actions = {"create", "partial_update", "deactivate", "reset_authenticator"}
    serializer_class = s.UserSerializer
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_base_queryset(self):
        return User.objects.filter(tenant_id=get_current_tenant_id()).order_by("username")

    def perform_create(self, serializer):
        role = serializer.validated_data.pop("role", None)
        with transaction.atomic():
            user = serializer.save(tenant_id=get_current_tenant_id())
            user.set_unusable_password()
            user.save(update_fields=["password"])
            if role:
                RoleAssignment.objects.create(user=user, role=role)
            self.audit_write(
                Action.CREATE,
                user,
                sorted([*serializer.validated_data, *(["role"] if role else [])]),
            )
            staff_services.ensure_profile(user, role)  # anyone invited is staff
            services.invite_user(user)  # queued: delivered after commit by a worker

    @extend_schema(responses=s.RoleInfoSerializer(many=True))
    @action(detail=False, methods=["get"], pagination_class=None)
    def roles(self, request):
        """The roles that can be given, and what each one may do. Built from the live rules."""
        return Response(selectors.role_catalogue())

    @extend_schema(request=None, responses=s.UserSerializer)
    @action(detail=True, methods=["post"], url_path="reset-authenticator")
    def reset_authenticator(self, request, pk=None):
        """For a lost phone: they set up a new authenticator at their next sign-in."""
        user = self.get_object()
        services.reset_authenticator(user)
        self.audit_write(Action.UPDATE, user, ["authenticator"])
        return Response(s.UserSerializer(user).data)

    @extend_schema(request=None, responses=s.UserSerializer)
    @action(detail=True, methods=["post"])
    def deactivate(self, request, pk=None):
        user = self.get_object()
        services.deactivate_user(user)
        self.audit_write(Action.UPDATE, user, ["is_active"])
        return Response(s.UserSerializer(user).data)


class RoleAssignmentViewSet(TenantModelViewSet):
    model = RoleAssignment
    policy_resource = "accounts.roleassignment"
    step_up_actions = {"create", "destroy"}
    serializer_class = s.RoleAssignmentSerializer
    http_method_names = ["get", "post", "delete", "head", "options"]

    def perform_create(self, serializer):
        try:
            with transaction.atomic():
                super().perform_create(serializer)
                assignment = serializer.instance
                staff_services.ensure_profile(assignment.user, assignment.role)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.message_dict) from exc
