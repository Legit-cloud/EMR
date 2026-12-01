from django.db import transaction
from django.db.models import Q
from drf_spectacular.utils import extend_schema
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.core.api.mixins import TenantModelViewSet
from apps.core.api.pagination import PageSizePagination
from apps.core.api.schema import list_filters
from apps.core.policy import Action

from .. import services
from ..models import Message
from . import serializers as s


@list_filters("box", "page_size")
class MessageViewSet(TenantModelViewSet):
    """Private messages between staff. Everyone sees only their own inbox and sent mail."""

    model = Message
    policy_resource = "messaging.message"
    policy_actions = {"read": Action.UPDATE, "recipients": Action.VIEW, "unread": Action.VIEW}
    pagination_class = PageSizePagination
    serializer_class = s.MessageSerializer
    http_method_names = ["get", "post", "head", "options"]

    def get_base_queryset(self):
        user = self.request.user
        queryset = super().get_base_queryset().select_related("sender", "recipient")
        box = self.request.query_params.get("box")
        if box == "sent":
            return queryset.filter(sender=user)
        if box == "inbox":
            return queryset.filter(recipient=user)
        return queryset.filter(Q(sender=user) | Q(recipient=user))

    def perform_create(self, serializer):
        with transaction.atomic():
            message = services.send(self.request.user, **serializer.validated_data)
            serializer.instance = message
            self.audit_write(Action.CREATE, message, ["recipient", "subject", "body"])

    @extend_schema(request=None, responses=s.MessageSerializer)
    @action(detail=True, methods=["post"])
    def read(self, request, pk=None):
        message = services.mark_read(self.get_object(), by=request.user)
        return Response(self.get_serializer(message).data)

    @extend_schema(responses=s.RecipientSerializer(many=True))
    @action(detail=False, methods=["get"], pagination_class=None)
    def recipients(self, request):
        """Everyone the caller may write to, for the 'To' list."""
        return Response(
            s.RecipientSerializer(services.recipients_for(request.user), many=True).data
        )

    @extend_schema(responses=s.UnreadCountSerializer)
    @action(detail=False, methods=["get"], pagination_class=None)
    def unread(self, request):
        return Response({"unread": services.unread_count(request.user)})
