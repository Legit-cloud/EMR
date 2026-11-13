"""Write operations. Other modules call this module only through these functions."""

from django.db import transaction
from django.utils.text import slugify

from apps.core.tenancy import tenant_context

from .models import Facility, Tenant


def _free_slug(name: str) -> str:
    base = slugify(name)[:50] or "clinic"
    slug, n = base, 1
    while Tenant.objects.filter(slug=slug).exists():
        n += 1
        slug = f"{base}-{n}"
    return slug


def open_clinic(name: str) -> Tenant:
    """A new tenant with one main facility named after it."""
    name = name.strip()
    with transaction.atomic():
        tenant = Tenant.objects.create(name=name, slug=_free_slug(name))
        with tenant_context(tenant.id):
            Facility.objects.create(name=name, code="main")
    return tenant
