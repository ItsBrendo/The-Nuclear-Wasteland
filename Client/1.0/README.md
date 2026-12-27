# The Nuclear Wasteland 1.0 (client, in development)

Minecraft 1.20.1, Forge 47.4.1. Mod files are not stored here. The CurseForge app downloads them from `manifest.json`.

## Set up on another computer

1. Download `The-Nuclear-Wasteland-1.0-dev.zip` from this folder.
2. In the CurseForge app, open Minecraft, choose **Create Custom Profile**, then **Import**, and pick the zip.
3. Give it at least 8 GB of memory.

## What is where

- `overrides/config/checklist/tasks.txt`: the survivor's diary task book (days 1 and 2 so far)
- `overrides/kubejs/`: recipes, loot, radiation and Otherside scripts
- `overrides/config/ftbquests/`: the FTB Quests chapters. FTB Quests is not in the current mod list, so these do not show in game until it is added back.
- `overrides/customadvancements/`: an earlier copy of the quests as advancements. That mod is not in the current mod list either.

After changing anything, run `python build-pack.py` to rebuild the zip.
