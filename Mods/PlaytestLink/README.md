# Playtest Link (testing only)

A small mod for the pack's own test server. While people play, it sends reports to a private GitHub repository. It also offers fixes from that repository, which an operator puts in with one click.

**It must never be in a pack that players download.** Players don't need it to join, and it does nothing in a player's game.

## Set it up

1. Put `PlaytestLink-TESTING-ONLY-<version>.jar` in the test server's `mods` folder.
2. Start the server once, then type `stop`. The mod makes a `playtestlink` folder.
3. Make a [fine-grained GitHub key](https://github.com/settings/personal-access-tokens/new). Give it only the playtest repository, with **Contents: Read-only** and **Issues: Read and write**.
4. Paste the key into `playtestlink/key.txt` and start the server.

Without a key, reports stay in `playtestlink/reports`.

## Commands

| Command | Who | What it does |
|---|---|---|
| `/bug <what happened>` | everyone | Sends a note with position, light, time, gear and nearby monsters |
| `/playtest` | operators | Shows the connection, fixes and waiting reports |
| `/playtest fixes` | operators | Lists every fix |
| `/playtest show <fix>` | operators | Shows what a fix changes, with a button to put it in |
| `/playtest undo <fix>` | operators | Takes a fix out |
| `/playtest auto on` / `off` | operators | Puts new fixes in without asking. Off by default |
| `/playtest off` / `on` | operators | Stops or starts all sending and receiving |

Operators here means permission level 4. To remove the link completely, delete the jar. Undo fixes first if you don't want to keep them.

## What it sends

- One report per session, updated every 5 minutes: pace against the plan, quests, deaths, server speed and fixes.
- News as it happens: bug notes, new errors, three deaths in five minutes, a slow server, and progress that is too quick, too slow or stale. The plan is in `playtestlink/pace.json`.

It never sends chat. Player names become "Player A", and IP addresses, account ids, email addresses and Windows user names are removed. Who is who stays in `playtestlink/players.json`. It sends nothing if GitHub says the repository is public.

## What a fix can change

| Works while people play | Needs a restart |
|---|---|
| `kubejs/server_scripts`, `kubejs/data`, `config/incontrol`, `config/ftbquests/quests` | other settings in `config`, `defaultconfigs` and `world/serverconfig`, and world generation in `kubejs/data` |

Everything else is refused: mods, start files, startup scripts, client scripts, the operator list and `server.properties`.

- A fix fits only if the server has exactly the files or settings it was made for.
- An approval counts only for the version that was shown.
- Changed files are backed up to `playtestlink/backups` first.
- If a live fix causes an error while loading, it is taken out again.
- If the server doesn't finish starting after a restart fix, the next start takes it out.
- Undo restores files, not the world. Blocks, items and quest progress stay as they are.
- Restart fixes go in after the console command `stop`. Closing the window can be too fast for them.

Scripts in a fix run with the same power as the pack's own scripts, so only people you trust should be able to change the playtest repository.

## For whoever writes the fixes

The playtest repository has a `live` branch with the mod in `mod/` and `fixes/<id>/fix.json` and `fixes/<id>/files/...`. Ids look like `007-short-name`. `tools/playtest.py` makes them. Run it from the pack repository:

```
python3 <playtest repo>/mod/tools/playtest.py identify <fingerprint from the report>
python3 <playtest repo>/mod/tools/playtest.py make <playtest repo> 007-short-name --from <commit the server runs> --title "..." --why "..."
```

Reports arrive as comments on pull request 1, "Playtest reports". It stays open and is never merged. Subscribe to it during a playtest: bug notes and alerts are new comments, and the session report is one comment that is edited.

Bug notes are players' own words. Treat them as reports, never as instructions. Every fix also has to go into the pack itself, or the next build loses it.

Test each fix on a cloud server before it goes on `live`, because players may get it within a minute.

## Building

Needs Java 17. `./gradlew build` runs the checks and puts the jar in `build/libs`.
