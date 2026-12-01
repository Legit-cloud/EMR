from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from apps.core.roles import billing_hidden


class CleanModelSerializer(serializers.ModelSerializer):
    """ModelSerializer that runs the model's ``full_clean`` before every save.

    Business rules that live on the model (status transitions, cross-field checks,
    constraints) then apply to API writes exactly as they do in services.
    """

    clean_exclude: tuple[str, ...] = ("created_by", "updated_by")

    def create(self, validated_data):
        instance = self.Meta.model(**validated_data)
        self.clean_instance(instance)
        instance.save()
        return instance

    def update(self, instance, validated_data):
        for field, value in validated_data.items():
            setattr(instance, field, value)
        self.clean_instance(instance)
        instance.save()
        return instance

    def clean_instance(self, instance) -> None:
        if hasattr(instance, "_assign_tenant"):
            instance._assign_tenant()
        try:
            instance.full_clean(exclude=list(self.clean_exclude))
        except DjangoValidationError as exc:
            raise serializers.ValidationError(_as_detail(exc)) from exc


def _as_detail(exc: DjangoValidationError):
    if hasattr(exc, "error_dict"):
        return {
            ("non_field_errors" if field == "__all__" else field): messages
            for field, messages in exc.message_dict.items()
        }
    return {"non_field_errors": exc.messages}


class EnteredInErrorSerializer(serializers.Serializer):
    """Request body of every Entered-in-Error action."""

    reason = serializers.CharField(max_length=1000)


class HideBillingFieldsMixin:
    """Drops money fields (``billing_fields``) from the output for users who may not see
    them, so doctors never receive a price, charge or fee."""

    billing_fields: tuple[str, ...] = ()

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get("request")
        if request is None or not request.user.is_authenticated:
            return data
        from apps.core import policy

        subject = getattr(request, "_policy_subject", None)
        if subject is None:
            subject = policy.subject_for(request.user, getattr(request, "tenant_id", None))
            request._policy_subject = subject
        if billing_hidden(subject.roles):
            for name in self.billing_fields:
                data.pop(name, None)
        return data
