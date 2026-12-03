"""The built-in starter drug list: generic names with active ingredients and classes."""

from pathlib import Path

STARTER_FILE = Path(__file__).resolve().parent / "data" / "starter_drugs.txt"


def starter_drugs(path: Path = STARTER_FILE) -> list[dict]:
    """One dict per line: ``name|strength|form|ingredients (;)|classes (;)``."""
    rows = []
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line.strip() or line.startswith("#"):
            continue
        name, strength, form, ingredients, classes = line.split("|")
        rows.append(
            {
                "name": name,
                "strength": strength,
                "form": form,
                "ingredients": [i for i in ingredients.split(";") if i],
                "classes": [c for c in classes.split(";") if c],
            }
        )
    return rows
