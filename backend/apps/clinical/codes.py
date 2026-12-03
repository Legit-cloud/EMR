"""Loading of reference code tables (LOINC vital signs, ICD-10) and the starter vocabulary."""

import json
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent / "data"
CODES_FILE = DATA_DIR / "codes.json"
ICD10_FILE = DATA_DIR / "icd10.txt"
TERMS_FILE = DATA_DIR / "terms.json"


def icd10_rows(path: Path = ICD10_FILE) -> list[dict]:
    """The ICD-10 working list: ``code|description|common`` per line, ``#`` for comments."""
    rows = []
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line.strip() or line.startswith("#"):
            continue
        code, display, common = line.split("|")
        rows.append({"code": code, "display": display, "common": common.strip() == "1"})
    return rows


def load_codes(loinc_model, icd10_model, path: Path = CODES_FILE) -> tuple[int, int]:
    """Insert or update codes from ``path``. Works with real or migration-state models."""
    data = json.loads(path.read_text(encoding="utf-8"))
    for row in data["loinc"]:
        loinc_model.objects.update_or_create(
            code=row["code"],
            defaults={
                "display": row["display"],
                "unit": row["unit"],
                "min_value": row["min"],
                "max_value": row["max"],
                "derived": row["derived"],
            },
        )
    rows = icd10_rows()
    has_common = any(f.name == "common" for f in icd10_model._meta.get_fields())
    for row in rows:
        defaults = {"display": row["display"]}
        if has_common:
            defaults["common"] = row["common"]
        icd10_model.objects.update_or_create(code=row["code"], defaults=defaults)
    return len(data["loinc"]), len(rows)


def starter_terms(path: Path = TERMS_FILE) -> dict[str, list[str]]:
    data = json.loads(path.read_text(encoding="utf-8"))
    return {category: terms for category, terms in data.items() if not category.startswith("_")}
