#!/usr/bin/env python3
"""Helper for whoever writes the fixes. Needs only Python and git. Run it from the pack repository.

  playtest.py identify <fingerprint>
      Which commit is the test server running? The fingerprint is at the top of each report.

  playtest.py make <playtest repo folder> <id> --from <commit> [--to <commit>] --title "..." --why "..."
      Makes fixes/<id>/ from what changed in Client/1.0/overrides between two commits.
      --from is what the server runs now (its build, plus fixes that are already in).
      --to is the changed version. Leave it out to use the files in your working folder.
"""
import argparse
import hashlib
import json
import re
import subprocess
import sys
import tomllib
from pathlib import Path

PACK = "Client/1.0/overrides/"
WATCHED = ("kubejs/server_scripts/", "config/incontrol/")
LIVE = re.compile(r"kubejs/server_scripts/.+\.js|kubejs/data/[^/]+/(?!worldgen/|dimension|damage_type/|chat_type/|trim_)[^/]+/.+\.(json|nbt|mcfunction)|config/incontrol/.+\.json|config/ftbquests/quests/.+\.snbt")
RESTART = re.compile(r"kubejs/data/.+\.(json|nbt|mcfunction)|(?!config/(?:incontrol|ftbquests/quests)/)(config|defaultconfigs|world/serverconfig)/.+\.(toml|json|json5|cfg|snbt|properties)")


def git(*args, binary=False):
    out = subprocess.run(["git", *args], capture_output=True, check=True).stdout
    return out if binary else out.decode()


def tree(commit):
    files = {}
    for line in git("ls-tree", "-r", "-z", commit, "--", PACK).split("\0"):
        if line:
            info, path = line.split("\t", 1)
            files[path[len(PACK):]] = info.split()[2]
    return files


def fingerprint(files):
    lines = [f"{h} {p}\n" for p, h in sorted(files.items()) if p.startswith(WATCHED) and p.endswith((".js", ".json"))]
    text = "".join(lines).encode()
    return hashlib.sha1(b"blob %d\0" % len(text) + text).hexdigest()[:12]


def differences(old, new, key=()):
    """Single settings that differ, or None when something was removed or can't be changed one by one."""
    if isinstance(old, dict) and isinstance(new, dict):
        if old.keys() - new.keys():
            return None
        out = []
        for name in new:
            part = differences(old.get(name), new[name], (*key, name))
            if part is None:
                return None
            out += part
        return out
    if old == new and type(old) is type(new):
        return []
    simple = lambda v: isinstance(v, (str, int, float)) or isinstance(v, list) and all(isinstance(x, (str, int, float)) for x in v)
    if not key or not simple(new) or not (old is None or simple(old)):
        return None
    return [{"key": list(key), "from": old, "to": new}]


def settings(path, old, new):
    """Mods rewrite their config files on every start, so these are changed setting by setting."""
    if old is None or path.startswith("kubejs/") or not path.endswith((".toml", ".json")):
        return None
    parse = tomllib.loads if path.endswith(".toml") else json.loads
    try:
        return differences(parse(old.decode()), parse(new.decode())) or None
    except ValueError:
        return None


def identify(args):
    seen = set()
    for commit in git("log", "--all", "--format=%H", "-n", "400", "--", PACK).split():
        files = tree(commit)
        print_ = fingerprint(files)
        if print_ in seen:
            continue
        seen.add(print_)
        if print_ == args.fingerprint:
            print(git("log", "-1", "--format=%h %cd %s", commit).strip())
            return
    sys.exit("No commit has these scripts and rules. Fixes may be in, or files were changed by hand.")


def make(args):
    if not re.fullmatch(r"[0-9]{3}-[a-z0-9]+(-[a-z0-9]+)*", args.id):
        sys.exit("The id looks like 007-short-name")
    before = tree(args.from_)
    if args.to:
        after = tree(args.to)
        read = lambda p: git("cat-file", "blob", after[p], binary=True)
    else:
        top = Path(git("rev-parse", "--show-toplevel").strip()) / PACK
        names = [n for n in git("-C", str(top), "ls-files", "-z", "-co", "--exclude-standard").split("\0") if n and (top / n).exists()]
        read = lambda p: (top / p).read_bytes()
        after = {}
        for name in names:
            data = read(name)
            after[name] = hashlib.sha1(b"blob %d\0" % len(data) + data).hexdigest()
    changed = [p for p in sorted(before.keys() | after.keys()) if before.get(p) != after.get(p)]
    if args.only:
        changed = [p for p in changed if any(p.startswith(o) for o in args.only)]
    bad = [p for p in changed if not LIVE.fullmatch(p) and not RESTART.fullmatch(p)]
    if bad:
        sys.exit("These can't be sent as a fix, they need a new build (or use --only):\n  " + "\n  ".join(bad))
    if not changed:
        sys.exit("Nothing changed")
    folder = Path(args.repo) / "fixes" / args.id
    if folder.exists():
        sys.exit(f"{folder} exists already")
    single = {}
    for path in changed:
        if path in after and path in before and not LIVE.fullmatch(path):
            found = settings(path, git("cat-file", "blob", before[path], binary=True), read(path))
            if found:
                single[path] = found
                # A world that exists already has its own copy of these.
                if path.startswith("defaultconfigs/") and path.endswith("-server.toml"):
                    single["world/serverconfig/" + path.split("/", 1)[1]] = found
    whole = [p for p in changed if p not in single]
    risky = [p for p in whole if not LIVE.fullmatch(p) and p.startswith("config/")]
    if risky:
        print("Warning: sent as whole files, which only fits if the mod never rewrote them:", ", ".join(risky))
    fix = {"title": args.title, "why": args.why, "base": {p: before.get(p, "new") for p in whole}}
    if single:
        fix["set"] = single
    gone = [p for p in whole if p not in after]
    if gone:
        fix["delete"] = gone
    for path in whole:
        if path in after:
            target = folder / "files" / path
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(read(path))
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "fix.json").write_text(json.dumps(fix, indent=2) + "\n")
    late = [p for p in changed if not LIVE.fullmatch(p)]
    print(f"Wrote {folder} with {len(changed)} files.", "It needs a restart because of " + late[0] if late else "It works while people play.")


parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
sub = parser.add_subparsers(required=True)
p = sub.add_parser("identify")
p.add_argument("fingerprint")
p.set_defaults(run=identify)
p = sub.add_parser("make")
p.add_argument("repo")
p.add_argument("id")
p.add_argument("--from", dest="from_", required=True)
p.add_argument("--to")
p.add_argument("--title", required=True)
p.add_argument("--why", required=True)
p.add_argument("--only", nargs="*")
p.set_defaults(run=make)
args = parser.parse_args()
args.run(args)
