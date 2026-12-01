from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("accounts", "0003_apitoken_breakglassgrant_roleassignment"),
    ]

    operations = [
        migrations.AlterField(
            model_name="roleassignment",
            name="role",
            field=models.CharField(
                choices=[
                    ("tenant_admin", "Tenant admin"),
                    ("clinical_director", "Clinical director"),
                    ("doctor", "Doctor"),
                    ("nurse", "Nurse"),
                    ("pharmacist", "Pharmacist"),
                    ("lab_technician", "Lab / imaging technician"),
                    ("front_desk", "Front desk / receptionist"),
                    ("billing_officer", "Billing officer"),
                    ("finance", "Finance / accountant"),
                    ("hr", "HR"),
                    ("compliance_officer", "Compliance officer"),
                    ("patient", "Patient"),
                ],
                max_length=32,
            ),
        ),
    ]
