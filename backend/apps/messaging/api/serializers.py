from rest_framework import serializers

from ..models import Message


class MessageSerializer(serializers.ModelSerializer):
    sender = serializers.UUIDField(source="sender_id", read_only=True)
    sender_name = serializers.SerializerMethodField()
    recipient = serializers.UUIDField(source="recipient_id")
    recipient_name = serializers.SerializerMethodField()

    class Meta:
        model = Message
        fields = [
            "id",
            "sender",
            "sender_name",
            "recipient",
            "recipient_name",
            "subject",
            "body",
            "read_at",
            "created_at",
        ]
        read_only_fields = ["id", "read_at", "created_at"]
        extra_kwargs = {"subject": {"max_length": 200}}

    def get_sender_name(self, message) -> str:
        return message.sender.get_full_name() or message.sender.get_username()

    def get_recipient_name(self, message) -> str:
        return message.recipient.get_full_name() or message.recipient.get_username()


class RecipientSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()
    staff_type = serializers.CharField()
    title = serializers.CharField(allow_blank=True)


class UnreadCountSerializer(serializers.Serializer):
    unread = serializers.IntegerField()
