"""Everyone invited to an organisation who is not a patient is staff: give the people who
were invited before this rule a staff profile."""

from django.db import migrations

TYPE_OF_ROLE = {
    "doctor": "physician",
    "nurse": "nurse",
    "pharmacist": "pharmacist",
    "lab_technician": "lab_scientist",
}


def backfill(apps, schema_editor):
    User = apps.get_model("accounts", "User")
    RoleAssignment = apps.get_model("accounts", "RoleAssignment")
    StaffProfile = apps.get_model("staff", "StaffProfile")

    have = set(StaffProfile.objects.values_list("user_id", flat=True))
    roles: dict = {}
    for user_id, role in RoleAssignment.objects.values_list("user_id", "role"):
        roles.setdefault(user_id, []).append(role)
    for user in User.objects.filter(tenant__isnull=False, is_superuser=False):
        user_roles = roles.get(user.pk, [])
        if user.pk in have or user_roles == ["patient"]:
            continue
        staff_type = next(
            (TYPE_OF_ROLE[r] for r in user_roles if r in TYPE_OF_ROLE), "non_clinical"
        )
        StaffProfile.objects.create(user=user, tenant_id=user.tenant_id, staff_type=staff_type)


class Migration(migrations.Migration):
    dependencies = [
        ("staff", "0001_initial"),
        ("accounts", "0004_clinical_director_role"),
    ]

    operations = [migrations.RunPython(backfill, migrations.RunPython.noop)]
