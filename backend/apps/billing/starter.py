"""The built-in starter list of HMOs and health insurance schemes."""

from pathlib import Path

STARTER_FILE = Path(__file__).resolve().parent / "data" / "starter_insurers.txt"


def starter_insurers(path: Path = STARTER_FILE) -> list[dict]:
    """One dict per line: ``kind|code|name``."""
    rows = []
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line.strip() or line.startswith("#"):
            continue
        kind, code, name = line.split("|")
        rows.append({"kind": kind, "code": code, "name": name})
    return rows
