"""Countries the platform can set a hospital up in, with the currency and time zone each one
starts from. A hospital can change them later; these are only the starting values."""

COUNTRIES = {
    "NG": ("Nigeria", "NGN", "Africa/Lagos"),
    "GH": ("Ghana", "GHS", "Africa/Accra"),
    "KE": ("Kenya", "KES", "Africa/Nairobi"),
    "UG": ("Uganda", "UGX", "Africa/Kampala"),
    "TZ": ("Tanzania", "TZS", "Africa/Dar_es_Salaam"),
    "RW": ("Rwanda", "RWF", "Africa/Kigali"),
    "ZA": ("South Africa", "ZAR", "Africa/Johannesburg"),
    "EG": ("Egypt", "EGP", "Africa/Cairo"),
    "AE": ("United Arab Emirates", "AED", "Asia/Dubai"),
    "IN": ("India", "INR", "Asia/Kolkata"),
    "GB": ("United Kingdom", "GBP", "Europe/London"),
    "US": ("United States", "USD", "America/New_York"),
}


def country_name(code: str) -> str:
    return COUNTRIES.get(code, (code,))[0]


def defaults_for(code: str) -> tuple[str, str]:
    """(currency, time zone) a new hospital in this country starts with."""
    _name, currency, timezone = COUNTRIES[code]
    return currency, timezone
