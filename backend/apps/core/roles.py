"""Role vocabulary (CLAUDE.md Section 7), shared so every module can write policy grants.

The platform super admin is not a tenant role: it is a Django superuser with no tenant,
and gets no access to tenant data through the policy layer.
"""

from django.db import models


class Role(models.TextChoices):
    TENANT_ADMIN = "tenant_admin", "Tenant admin"
    CLINICAL_DIRECTOR = "clinical_director", "Clinical director"
    DOCTOR = "doctor", "Doctor"
    NURSE = "nurse", "Nurse"
    PHARMACIST = "pharmacist", "Pharmacist"
    LAB_TECHNICIAN = "lab_technician", "Lab / imaging technician"
    FRONT_DESK = "front_desk", "Front desk / receptionist"
    BILLING_OFFICER = "billing_officer", "Billing officer"
    FINANCE = "finance", "Finance / accountant"
    HR = "hr", "HR"
    COMPLIANCE_OFFICER = "compliance_officer", "Compliance officer"
    PATIENT = "patient", "Patient"


STAFF_ROLES = frozenset(r for r in Role if r != Role.PATIENT)
CLINICAL_ROLES = frozenset({Role.DOCTOR, Role.NURSE, Role.PHARMACIST, Role.LAB_TECHNICIAN})

# Organisation-wide oversight: the administrator and the clinical director see what the
# other roles do. Where a rule is stricter (doctors' notes), it names its roles itself.
OVERSIGHT_ROLES = frozenset({Role.TENANT_ADMIN, Role.CLINICAL_DIRECTOR})
# Roles that may see prices, charges and other money figures. Doctors are not among them.
BILLING_VISIBLE_ROLES = frozenset(
    {
        Role.TENANT_ADMIN,
        Role.CLINICAL_DIRECTOR,
        Role.BILLING_OFFICER,
        Role.FINANCE,
        Role.FRONT_DESK,
        Role.PHARMACIST,
    }
)


def billing_hidden(roles) -> bool:
    """Whether a user with these roles must not see prices, charges and fees.

    Doctors see none by default; a doctor who also holds a billing-capable role (the
    administrator, say) keeps what that role grants.
    """
    roles = {str(r) for r in roles}
    return str(Role.DOCTOR) in roles and not roles & {str(r) for r in BILLING_VISIBLE_ROLES}
