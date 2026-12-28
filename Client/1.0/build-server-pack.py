"""Build the server pack zip from manifest.json, mods.json and overrides/.

Usage: python build-server-pack.py [output folder]

Downloads the mods marked "server": true in mods.json from CurseForge into
.mod-cache/ (kept between runs), then zips them with the configs, scripts and
start files from server/. The zip is too big for GitHub, so it is not committed.
"""
import json
import sys
import urllib.parse
import urllib.request
import zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

here = Path(__file__).resolve().parent
out_dir = Path(sys.argv[1]) if len(sys.argv) > 1 else here
cache = here / ".mod-cache"
cache.mkdir(exist_ok=True)

manifest = json.loads((here / "manifest.json").read_text())
mods = json.loads((here / "mods.json").read_text())

if {m["fileID"] for m in mods} != {f["fileID"] for f in manifest["files"]}:
    sys.exit("mods.json does not match manifest.json. Update mods.json first.")

server_mods = [m for m in mods if m["server"]]


def download(mod):
    target = cache / mod["file"]
    if target.exists() and zipfile.is_zipfile(target):
        return
    file_id = mod["fileID"]
    name = urllib.parse.quote(mod["file"])
    url = f"https://mediafilez.forgecdn.net/files/{file_id // 1000}/{file_id % 1000}/{name}"
    with urllib.request.urlopen(url, timeout=120) as response:
        target.write_bytes(response.read())


with ThreadPoolExecutor(8) as pool:
    list(pool.map(download, server_mods))

out = out_dir / f"The-Nuclear-Wasteland-{manifest['version']}-server.zip"
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as pack:
    for mod in server_mods:
        # Jars are already compressed.
        pack.write(cache / mod["file"], f"mods/{mod['file']}", zipfile.ZIP_STORED)
    # overrides/mods holds our own mods that have no CurseForge file ID yet.
    for folder in ("config", "defaultconfigs", "kubejs", "mods"):
        for path in sorted((here / "overrides" / folder).rglob("*")):
            if path.is_file():
                pack.write(path, path.relative_to(here / "overrides").as_posix())
    for path in sorted((here / "server").iterdir()):
        info = zipfile.ZipInfo.from_file(path, path.name)
        info.compress_type = zipfile.ZIP_DEFLATED
        if path.suffix == ".sh":
            info.external_attr = 0o100755 << 16
        pack.writestr(info, path.read_bytes())

print(f"Wrote {out.name} with {len(server_mods)} mods ({out.stat().st_size / 1024 / 1024:.0f} MB)")
