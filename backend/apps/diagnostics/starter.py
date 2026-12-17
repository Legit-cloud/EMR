"""The built-in starter catalogue of common tests and scans."""

from pathlib import Path

STARTER_FILE = Path(__file__).resolve().parent / "data" / "starter_tests.txt"


def starter_tests(path: Path = STARTER_FILE) -> list[dict]:
    """One dict per line: ``kind|name|code|unit|reference range``."""
    rows = []
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line.strip() or line.startswith("#"):
            continue
        kind, name, code, unit, reference_range = line.split("|")
        rows.append(
            {
                "kind": kind,
                "name": name,
                "code": code,
                "unit": unit,
                "reference_range": reference_range,
            }
        )
    return rows
