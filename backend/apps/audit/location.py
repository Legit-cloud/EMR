"""Where a request came from, as a short readable place name (for the audit log).

No lookup ever leaves the server: a person's address is never sent to a third-party service.
The place comes from, in order:

1. the edge network's own headers (Cloudflare's country, city and region), read only when the
   deployment trusts its proxy (``AUDIT_TRUST_X_FORWARDED_FOR``), since anyone else could forge
   them; then
2. a local MaxMind-format city database, if ``GEOIP_CITY_DB`` names one and the ``geoip2``
   package is installed (neither is required).

Private and loopback addresses read as "Local network". An unknown place is an empty string.
"""

from __future__ import annotations

import ipaddress
import logging
from functools import lru_cache

from django.conf import settings

logger = logging.getLogger(__name__)

_UNKNOWN_COUNTRIES = {"", "XX", "T1"}


def _clean(value: str | None) -> str:
    return (value or "").strip().replace("\n", " ")[:60]


@lru_cache(maxsize=1)
def _reader(path: str):
    try:
        import geoip2.database  # type: ignore[import-not-found]

        return geoip2.database.Reader(path)
    except Exception:  # missing package or file: location simply stays empty
        logger.warning("The GeoIP city database could not be opened; locations stay empty.")
        return None


def _from_database(ip: str) -> str:
    path = getattr(settings, "GEOIP_CITY_DB", "")
    if not path:
        return ""
    reader = _reader(path)
    if reader is None:
        return ""
    try:
        found = reader.city(ip)
    except Exception:
        return ""
    parts = [
        found.city.name,
        found.subdivisions.most_specific.name if found.subdivisions else None,
        found.country.iso_code,
    ]
    return ", ".join(_clean(p) for p in parts if p)


def describe(request, ip: str | None) -> str:
    """A place such as ``Lagos, Lagos, NG`` for the request, or an empty string."""
    if not ip:
        return ""
    try:
        address = ipaddress.ip_address(ip)
    except ValueError:
        return ""
    if address.is_private or address.is_loopback or address.is_link_local:
        return "Local network"
    if getattr(settings, "AUDIT_TRUST_X_FORWARDED_FOR", False):
        meta = request.META
        country = _clean(meta.get("HTTP_CF_IPCOUNTRY")).upper()
        if country not in _UNKNOWN_COUNTRIES:
            parts = [
                _clean(meta.get("HTTP_CF_IPCITY")),
                _clean(meta.get("HTTP_CF_REGION")),
                country,
            ]
            return ", ".join(p for p in parts if p)
    return _from_database(ip)
