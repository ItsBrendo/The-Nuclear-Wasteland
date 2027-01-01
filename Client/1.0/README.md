# The Nuclear Wasteland 1.0 (client, in development)

Minecraft 1.20.1, Forge 47.4.1. Mod files are not stored here. The CurseForge app downloads them from `manifest.json`.

## Set up on another computer

1. Download `The-Nuclear-Wasteland-1.0-dev.zip` from this folder.
2. In the CurseForge app, open Minecraft, choose **Create Custom Profile**, then **Import**, and pick the zip.
3. Give it at least 8 GB of memory.

## What is where

- `overrides/config/checklist/tasks.txt`: the survivor's diary task book (days 1 to 3 so far)
- `overrides/kubejs/`: recipes, loot, radiation and Otherside scripts
- `overrides/config/ftbquests/`: the FTB Quests chapters (213 quests with rewards, in 17 chapters and four sections), shown beside the diary
- `overrides/kubejs/server_scripts/story.js`: the story events (radio, tapes, the boss at the silo, Wren). What Wren says after each quest is in `story_lines.js`.
- `overrides/kubejs/server_scripts/mine_start.js`: the start. New worlds get a small sealed mine 40 blocks or more from the world spawn. New players wake up in it, and so do players who die without a bed. Older worlds keep the surface start.
- `overrides/kubejs/server_scripts/night_spawns.js`: monsters spawn 30 blocks or more from every player (15 in caves), never on lit ground, and on the surface only in the dark.
- `overrides/kubejs/startup_scripts/no_metal_structures.js`: swaps iron and other metal blocks, anvils, cauldrons, hoppers and blast furnaces in every newly generated structure for plain blocks. `server_scripts/chest_metal.js` cuts the metal in other mods' chests.
- `overrides/kubejs/server_scripts/tnw_debug.js`: `/tnwdebug`, a log for test servers. Delete it before the release.
- `overrides/kubejs/server_scripts/storm_siren.js`: when acid storms come (every 35 to 50 minutes of play, counted in the world), and the siren 30 seconds before each one. Weather Settings no longer starts storms.
- `overrides/kubejs/server_scripts/black_fog.js` and `startup_scripts/black_fog.js`: the black fog night. The first can come on night 5, then about one night in six.
- `overrides/kubejs/server_scripts/boats.js`: the poisoned water eats wooden boats after 90 seconds with a player on board (`BOAT_SECONDS`). The Scrap Raft lasts: it is the vanilla bamboo raft with a new recipe, name and textures (`assets/minecraft`).
- `overrides/kubejs/server_scripts/hotspots.js` and `client_scripts/hotspots.js`: radiation hotspots (toxic green ground, the silo, the cooling tower, leaking barrels, the unexploded bomb and the middle of an Ancient City). The list at the top sets how hot each one is. To take the feature out, delete both files.
- `tools/make-sounds.py` makes the siren and fog sounds (needs numpy, scipy and ffmpeg).
- `overrides/kubejs/data/tnw/`: the ruins, plus the five story places with their loot and maps. `tools/build-story-places.py` makes the story places (needs `pip install nbtlib`).
- `tools/landmarks/build.py` makes the landmarks, the dead town, the 18 newer small ruins and the coloured ground in the same folder (needs `pip install nbtlib`). To leave one out, add its name to `SKIP`.
- `mods.json`: the file name of every mod, and whether the server needs it
- `overrides/config/bhmenu-client.toml`: the BisectHosting entry on the multiplayer screen. `pack_id` is the pack's number at BisectHosting, and `partner_id` is the partner number that orders are credited to.
- `menu/`: what the FancyMenu menus are made from, with its own readme
- `server/`: start files and readme for the server pack
- `overrides/customadvancements/`: an earlier copy of the quests as advancements. That mod is not in the pack, so `build-pack.py` leaves the folder out of the zip.

After changing anything, run `python build-pack.py` to rebuild the zip.

## Server pack

Run `python build-server-pack.py` to build the server zip (about 490 MB, so it is not stored here). It leaves out the 18 mods that only do something in the game client. When a mod is added or updated in `manifest.json`, update `mods.json` too. Upload the zip on CurseForge as the server pack of the matching client file.
