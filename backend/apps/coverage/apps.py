from django.apps import AppConfig


class CoverageConfig(AppConfig):
    name = "apps.coverage"
    label = "coverage"

    def ready(self):
        from apps.core import policy
        from apps.core.policy import Action
        from apps.core.roles import Role

        from .models import Approval, Membership

        view, create, update = Action.VIEW, Action.CREATE, Action.UPDATE
        # Everyone who registers, orders, prescribes or bills needs to see a patient's cover.
        readers = {
            Role.FRONT_DESK,
            Role.BILLING_OFFICER,
            Role.FINANCE,
            Role.DOCTOR,
            Role.NURSE,
            Role.PHARMACIST,
            Role.LAB_TECHNICIAN,
            Role.TENANT_ADMIN,
            Role.CLINICAL_DIRECTOR,
        }
        # Registration and the billing desk enrol members; clinical staff ask for and record
        # the codes for the steps they are about to do.
        enrollers = {Role.FRONT_DESK, Role.BILLING_OFFICER}
        recorders = enrollers | {Role.DOCTOR, Role.NURSE, Role.PHARMACIST, Role.LAB_TECHNICIAN}
        policy.register(
            "coverage.membership",
            model=Membership,
            grants=[policy.grant(readers, {view}), policy.grant(enrollers, {create, update})],
        )
        policy.register(
            "coverage.approval",
            model=Approval,
            grants=[
                policy.grant(readers, {view}),
                policy.grant(recorders, {create, update}),
                # Supervisors let a step go ahead without the payer's code (an audited override).
                policy.grant({Role.TENANT_ADMIN, Role.CLINICAL_DIRECTOR}, {create}),
            ],
        )
