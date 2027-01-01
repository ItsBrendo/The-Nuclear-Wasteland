# The main menu

FancyMenu draws the menus from the files in `../overrides/config/fancymenu/`. This folder holds what those files are made from, and is not part of the pack zip.

| To change | Edit | Then run |
| --- | --- | --- |
| Positions, links, which screens are themed | `build-menu.py` | `python build-menu.py` |
| Radio lines, survival notes, death lines | `text/` | `python build-menu.py` |
| The animated background | `scene.glsl` | `python build-menu.py` |
| Buttons, sliders, bars, panels, tick boxes, tabs | `ui_art.py` | `python ui_art.py fonts ../overrides/config/fancymenu/assets ../overrides/kubejs/assets/minecraft/textures/gui` |
| Music, click and hover sounds | `audio.py` | `python audio.py ../overrides/config/fancymenu/assets` |

Rebuild the zip with `python build-pack.py` afterwards.

You can also use the game's own layout editor: set `modpack_mode` to `'false'` in `config/fancymenu/options.txt`, then press Ctrl+Alt+C in a menu. Running `build-menu.py` again replaces layouts edited that way, so use one or the other.

## The picture

`scene/` renders the wasteland with Blender's Python module (`bpy`), from Minecraft's own block textures:

1. `python scene.py 2560 1600 <samples> <full path>/final.exr <block texture folder>` renders it and prints `SUNPOS x y`.
2. `python comp.py final.exr final.png <x> <y>` adds sky, fog, sun and colour.
3. `python maps.py final <assets folder>` writes `scene.jpg`, `scene_soft.jpg`, `scene_data.png` (depth, glow and sky masks) and `noise.png`.

`still.jpg` and `still_calm.jpg` are captures of the animated background, shown if a computer can't run it.

## Good to know

- `scene.glsl` must keep writing `gl_FragDepth = 1.`. Without it, the game's own buttons and text disappear behind the scene.
- Write colours as `#RRGGBB`. FancyMenu misreads the eight-digit form.
- The fonts are Saira Stencil One and Saira Condensed, under the licence in `fonts/OFL.txt`.
