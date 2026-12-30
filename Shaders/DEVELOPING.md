# Nuclear Wasteland Shaders

Written from scratch for Minecraft 1.20.1 with Oculus or Iris. Do not copy code or textures from other shader packs into it.

- `shaders/lib` and `shaders/programs` hold the code. `python3 build.py out.zip` writes the small loader files and the zip.
- `blocks.py` writes `block.properties` (what sways, glows and shines) from `blocks.json`, a list of every block in the 1.0 pack.
- `world0` is the Overworld and has `WASTELAND` defined: own sky, dust, storm and black fog. Every other world keeps its own sky and fog.
- Black fog nights must never show more than the game's own fog does. `blackFog()` in `lib/common.glsl` reads it from `fogEnd`.
- `fogStart` is lost by the time the picture is put together; use `fogAmount()`.
