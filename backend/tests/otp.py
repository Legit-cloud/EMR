"""Authenticator codes for tests: what the user's phone would show right now."""

from django_otp.oath import totp
from django_otp.plugins.otp_totp.models import TOTPDevice


def current_code(device: TOTPDevice) -> str:
    """The six digits the authenticator app shows for ``device`` at this moment."""
    value = totp(device.bin_key, step=device.step, t0=device.t0, digits=device.digits)
    return str(value).zfill(device.digits)


def code_for(user, *, confirmed=None) -> str:
    """The current code for the user's authenticator (the pending one, if none is confirmed)."""
    devices = TOTPDevice.objects.filter(user=user)
    if confirmed is not None:
        devices = devices.filter(confirmed=confirmed)
    return current_code(devices.order_by("-confirmed").first())
