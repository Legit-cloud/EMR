from django.apps import AppConfig


class MessagingConfig(AppConfig):
    name = "apps.messaging"
    label = "messaging"

    def ready(self):
        from apps.core import policy
        from apps.core.policy import Action
        from apps.core.roles import STAFF_ROLES

        from .models import Message

        # Staff write to each other. The view narrows the rows to the user's own mail:
        # nobody, administrators included, reads another person's messages.
        policy.register(
            "messaging.message",
            model=Message,
            grants=[policy.grant(STAFF_ROLES, {Action.VIEW, Action.CREATE, Action.UPDATE})],
        )
