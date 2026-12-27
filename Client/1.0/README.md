# The Nuclear Wasteland 1.0 (client, in development)

Minecraft 1.20.1, Forge 47.4.1. Mod files are not stored here. The CurseForge app downloads them from `manifest.json`.

## Set up on another computer

1. Download `The-Nuclear-Wasteland-1.0-dev.zip` from this folder.
2. In the CurseForge app, open Minecraft, choose **Create Custom Profile**, then **Import**, and pick the zip.
3. Give it at least 8 GB of memory.

## What is where

- `overrides/config/checklist/tasks.txt`: the survivor's diary task book (days 1 to 3 so far)
- `overrides/kubejs/`: recipes, loot, radiation and Otherside scripts
- `overrides/config/ftbquests/`: the FTB Quests chapters (236 quests with rewards, in 18 chapters and five sections), shown beside the diary
- `overrides/kubejs/server_scripts/story.js`: the story events (radio, tapes, the boss at the silo, Wren). What Wren says after each quest is in `story_lines.js`.
- `overrides/kubejs/server_scripts/sieges.js`: the Siren and its ten siege levels, for after the ending. The numbers to tune are at the top of the file.
- `overrides/kubejs/data/tnw/`: the ruins, plus the five story places with their loot and maps. `tools/build-story-places.py` makes the story places (needs `pip install nbtlib`).
- `mods.json`: the file name of every mod, and whether the server needs it
- `overrides/config/bhmenu-client.toml`: the BisectHosting entry on the multiplayer screen. `pack_id` is the pack's number at BisectHosting, and `partner_id` is the partner number that orders are credited to.
- `menu/`: what the FancyMenu menus are made from, with its own readme
- `server/`: start files and readme for the server pack
- `overrides/customadvancements/`: an earlier copy of the quests as advancements. That mod is not in the pack, so `build-pack.py` leaves the folder out of the zip.

After changing anything, run `python build-pack.py` to rebuild the zip.

## Server pack

Run `python build-server-pack.py` to build the server zip (about 490 MB, so it is not stored here). It leaves out the 16 mods that only do something in the game client. When a mod is added or updated in `manifest.json`, update `mods.json` too. Upload the zip on CurseForge as the server pack of the matching client file.
