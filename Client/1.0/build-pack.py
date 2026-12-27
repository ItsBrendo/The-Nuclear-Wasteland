"""Build an importable CurseForge pack zip from manifest.json and overrides/.

Usage: python build-pack.py
"""
import zipfile
from pathlib import Path

here = Path(__file__).resolve().parent
out = here / "The-Nuclear-Wasteland-1.0-dev.zip"

with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as pack:
    pack.write(here / "manifest.json", "manifest.json")
    for path in sorted((here / "overrides").rglob("*")):
        if path.is_file() and "customadvancements" not in path.relative_to(here).parts:
            pack.write(path, path.relative_to(here).as_posix())

print(f"Wrote {out.name} ({out.stat().st_size / 1024 / 1024:.1f} MB)")
