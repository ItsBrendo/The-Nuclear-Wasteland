"""Build the collapsed mine tunnels and the crew room that lie underground in the wasteland.

Usage: pip install nbtlib, then python tools/mine/build.py
Writes to overrides/kubejs/data/tnw/. Delete worldgen/structure_set/mine.json to switch the mine off.
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "landmarks"))
from kit import DATA, Build  # noqa: E402

WASTELAND = ["biomesoplenty:wasteland"]
W = 2  # the tunnel is 5 wide (z -2 to 2), 3 high (y 1 to 3) and runs along x


def write(path, value):
    path = DATA / path
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, indent=2) + "\n")


def door(b, x, y, z, facing, out=True, pool="tnw:mine/parts"):
    """Where two pieces meet. Every tunnel has one way in, and some have a way on."""
    b.jigsaw(x, y, z, facing, pool if out else "minecraft:empty", "tnw:mine", "tnw:mine", final="air")


def floor(b):
    return b.worn("gravel", "coarse_dirt", "cobbled_deepslate", "gravel", "packed_mud", s=3, grit=0.3)


def rubble(b):
    return b.worn("cobbled_deepslate", "gravel", "cobblestone", "coarse_dirt", s=2, grit=0.4)


def dig(b, x1, x2, z1=-W, z2=W, top=3):
    """Ragged edges: the corners under the roof are only open here and there."""
    ground = floor(b)
    for x in range(x1, x2 + 1):
        for z in range(z1, z2 + 1):
            b.set(x, 0, z, ground)
            for y in range(1, top + 1):
                if y == top and z in (z1, z2) and b.noise(x, y, z, 2) > 0.5:
                    continue
                b.set(x, y, z, "air")


def frame(b, x, broken=False, z1=-W, z2=W):
    """Two posts and a beam. A broken one has lost a post, and the beam hangs."""
    for z in (z1, z2):
        for y in (1, 2):
            if not (broken and z == z2 and y == 2):
                b.set(x, y, z, "dark_oak_log[axis=y]")
    for z in range(z1, z2 + 1):
        if not (broken and z > 0):
            b.set(x, 3, z, "dark_oak_log[axis=z]")
    if broken:
        b.set(x, 1, 1, "dark_oak_log[axis=z]")


def rails(b, x1, x2, z=0, gap=0.25):
    for x in range(x1, x2 + 1):
        if b.get(x, 1, z) == "minecraft:air" and b.rng.random() > gap:
            b.set(x, 1, z, "rail[shape=east_west]")
            b.set(x, 0, z, "gravel")


def webs(b, n, x1, x2):
    for _ in range(n):
        x, z = b.rng.randint(x1, x2), b.rng.choice((-W, W))
        if b.get(x, 3, z) == "minecraft:air":
            b.set(x, 3, z, "cobweb")


def fallen(b, x1, x2, slope):
    """A heap that closes the tunnel. slope(x) is how high it reaches."""
    r = rubble(b)
    for x in range(x1, x2 + 1):
        for z in range(-W, W + 1):
            for y in range(1, 4):
                if y <= slope(x) + (b.noise(x, 1, z, 2) - 0.5) * 1.6:
                    b.set(x, y, z, r)


def straight():
    b = Build(501)
    dig(b, 0, 13)
    for x in (2, 6, 10):
        frame(b, x, broken=x == 6)
    rails(b, 0, 13)
    webs(b, 4, 0, 13)
    b.set(9, 1, -1, "lantern")
    door(b, 0, 1, 0, "west", False)
    door(b, 13, 1, 0, "east")
    return b


def squeeze():
    """The roof came down here once. There is just room to climb over."""
    b = Build(502)
    dig(b, 0, 12)
    frame(b, 2); frame(b, 10, broken=True)
    fallen(b, 4, 8, lambda x: 2.2 - abs(x - 6) * 0.7)
    for x in range(3, 10):
        for y in (2, 3) if 4 < x < 8 else (1, 2, 3):
            b.set(x, y, -1, "air")
        b.set(x, 4, -1, "air")
    b.set(5, 1, 1, "skeleton_skull[rotation=5]")
    rails(b, 0, 3); rails(b, 10, 12)
    webs(b, 3, 0, 12)
    door(b, 0, 1, 0, "west", False)
    door(b, 12, 1, 0, "east")
    return b


def corner():
    b = Build(503)
    dig(b, 0, 6)
    dig(b, 2, 6, -W, 8)
    frame(b, 1)
    for x in (2, 6):
        for y in (1, 2):
            b.set(x, y, 5, "dark_oak_log[axis=y]")
    for x in range(2, 7):
        b.set(x, 3, 5, "dark_oak_log[axis=x]")
    b.sign(6, 2, 0, "west", "", "SHAFT 9", "crew room ->", "", wood="dark_oak", color="yellow")
    b.set(7, 2, 0, "deepslate")
    b.set(5, 1, 1, "barrel[facing=up]"); b.set(5, 1, 2, "composter")
    door(b, 0, 1, 0, "west", False)
    door(b, 4, 1, 8, "south")
    return b


def junction():
    """Where it starts: three ways off."""
    b = Build(504)
    dig(b, -4, 4, -4, 4)
    for x in (-3, 3):
        for z in (-3, 3):
            b.fill(x, 1, z, x, 3, z, "dark_oak_log[axis=y]")
    for i in range(-2, 3):
        b.set(i, 3, -3, "dark_oak_log[axis=x]"); b.set(i, 3, 3, "dark_oak_log[axis=x]")
        b.set(-3, 3, i, "dark_oak_log[axis=z]"); b.set(3, 3, i, "dark_oak_log[axis=z]")
    rails(b, -4, 4, gap=0.15)
    b.set(0, 3, 0, "lantern[hanging=true]")
    b.set(-4, 1, 3, "barrel[facing=up]"); b.set(-4, 1, 2, "barrel[facing=east]"); b.set(-4, 2, 3, "barrel[facing=south]")
    b.sign(3, 2, -2, "south", "DAYS WITHOUT", "AN ACCIDENT", "", "0", wood="dark_oak", color="red", glow=True)
    door(b, 4, 1, 0, "east")
    door(b, -4, 1, 0, "west")
    door(b, 0, 1, 4, "south", pool="tnw:mine/crew")
    return b


def dead_end():
    b = Build(505)
    dig(b, 0, 8)
    frame(b, 2); frame(b, 5, broken=True)
    fallen(b, 4, 8, lambda x: (x - 3) * 1.0)
    b.set(4, 1, -1, "skeleton_skull[rotation=12]")
    b.set(3, 1, 1, "lantern")
    rails(b, 0, 3)
    webs(b, 2, 0, 4)
    door(b, 0, 1, 0, "west", False)
    return b


def last_face():
    """The end of the seam, where somebody was still working."""
    b = Build(506)
    dig(b, 0, 7)
    frame(b, 2); frame(b, 6)
    for z, y in ((-1, 1), (0, 2), (1, 2), (2, 1)):
        b.set(8, y, z, "coal_ore" if z % 2 else "deepslate_coal_ore")
    for z in (-2, -1):
        b.set(7, 1, z, "cobbled_deepslate")
    b.set(7, 1, 1, "gravel")
    b.sign(7, 2, 0, "west", "", "STOP DIGGING", "it digs back", "", wood="dark_oak", color="white", glow=True)
    b.set(8, 2, 0, "deepslate")
    b.set(6, 1, 1, "lantern")
    rails(b, 0, 5)
    door(b, 0, 1, 0, "west", False)
    return b


def crew_room():
    b = Build(507)
    dig(b, 0, 3)
    frame(b, 2)
    wall = b.worn("spruce_planks", "stripped_spruce_log", "spruce_planks", "dark_oak_planks", s=3, grit=0.2)
    b.fill(4, 0, -5, 15, 5, 5, wall)
    b.fill(5, 0, -4, 14, 0, 4, b.worn("spruce_planks", "dark_oak_planks", "packed_mud", s=3))
    b.fill(5, 1, -4, 14, 4, 4, "air")
    for x in (7, 11):
        for z in range(-4, 5):
            b.set(x, 4, z, "dark_oak_log[axis=z]")
        for z in (-4, 4):
            b.fill(x, 1, z, x, 3, z, "dark_oak_fence")
    b.fill(4, 1, -1, 4, 3, 1, "air")
    # bunks along the back wall: planks and blankets, because nobody should sleep here for free
    for z in (-4, -2, 2, 4):
        for y in (1, 3):
            b.set(13, y, z, "spruce_slab[type=bottom]"); b.set(14, y, z, "spruce_slab[type=bottom]")
        b.set(13, 2, z, "gray_carpet" if z < 0 else "brown_carpet"); b.set(14, 2, z, "white_carpet")
    for z in (-4, -2, 2, 4):
        b.set(13, 1, z, "gray_wool" if z < 0 else "brown_wool"); b.set(14, 1, z, "white_wool")
    b.fill(12, 1, 0, 12, 1, 0, "dark_oak_fence")
    # the table, still set for four
    b.fill(8, 1, 0, 9, 1, 0, "spruce_trapdoor[half=top,facing=north,open=false]")
    b.set(8, 2, 0, "candle[candles=3,lit=true]"); b.set(9, 2, 0, "flower_pot")
    for x, z, f in ((8, -1, "north"), (9, -1, "north"), (8, 1, "south"), (9, 1, "south")):
        b.set(x, 1, z, f"dark_oak_stairs[facing={f}]")
    # lockers
    for x in (5, 6, 8, 9):
        b.set(x, 1, -4, "barrel[facing=south]"); b.set(x, 2, -4, "barrel[facing=south]")
    b.chest(9, 1, 4, "north", "crew", kind="barrel")
    b.set(8, 1, 4, "crafting_table"); b.set(6, 1, 4, "smoker[facing=north]")
    b.set(10, 4, 0, "lantern[hanging=true]")
    b.set(5, 4, -4, "cobweb"); b.set(14, 4, 4, "cobweb")
    b.book(12, 1, 1, "west", "Shift Book", "Shift 9", [
        "Day 1. The tunnel is down on both sides. There are six of us in here, and food for four days.",
        "Day 3. Somebody is digging behind the bunks. A rescue crew. We knocked, and they knocked back.",
        "Day 4. We counted again. All of our shift is in this room, and nobody else was underground.",
        "Day 5. It stops when we stop."])
    # the back wall, opened from the other side
    for y, z in ((1, 0), (2, 0), (1, 1), (2, 1), (2, -1), (3, 0)):
        b.set(15, y, z, "air")
        b.set(16, y, z, "air"); b.set(17, y, z, "air" if y < 3 else "cobbled_deepslate")
    for z in (-1, 0, 1):
        b.set(16, 0, z, "cobbled_deepslate"); b.set(17, 0, z, "gravel"); b.set(18, 1, z, "biomesoplenty:flesh"); b.set(18, 2, z, "biomesoplenty:flesh")
    b.set(14, 1, 0, "spruce_slab[type=bottom]"); b.set(13, 1, 1, "spruce_pressure_plate")
    b.set(17, 1, 1, "biomesoplenty:flesh"); b.set(17, 2, 0, "biomesoplenty:flesh_tendons")
    door(b, 0, 1, 0, "west", False)
    return b


PARTS = [("straight", straight, 4), ("squeeze", squeeze, 3), ("corner", corner, 4), ("dead_end", dead_end, 2),
         ("last_face", last_face, 2)]
ENDS = ["dead_end", "last_face"]


def element(name, weight):
    return {"weight": weight, "element": {"element_type": "minecraft:single_pool_element", "location": f"tnw:mine/{name}",
                                          "projection": "rigid", "processors": "minecraft:empty"}}


junction().save("mine/junction")
crew_room().save("mine/crew_room")
for name, make, _ in PARTS:
    make().save(f"mine/{name}")
write("worldgen/template_pool/mine/start.json", {"name": "tnw:mine/start", "fallback": "minecraft:empty", "elements": [element("junction", 1)]})
# Where nothing else fits, and at the last step, a dead end closes the tunnel.
write("worldgen/template_pool/mine/ends.json", {"name": "tnw:mine/ends", "fallback": "minecraft:empty", "elements": [element(n, 1) for n in ENDS]})
write("worldgen/template_pool/mine/parts.json", {"name": "tnw:mine/parts", "fallback": "tnw:mine/ends",
      "elements": [element(n, w) for n, _, w in PARTS]})
# The junction has one door for the crew room, so a mine never has two of them.
write("worldgen/template_pool/mine/crew.json", {"name": "tnw:mine/crew", "fallback": "tnw:mine/ends",
      "elements": [element("crew_room", 3), element("corner", 2)]})
write("worldgen/structure/mine.json", {
    "type": "minecraft:jigsaw", "biomes": WASTELAND, "step": "underground_structures", "spawn_overrides": {},
    "terrain_adaptation": "none", "start_pool": "tnw:mine/start", "size": 5,
    "start_height": {"type": "minecraft:uniform", "min_inclusive": {"absolute": -40}, "max_inclusive": {"absolute": 28}},
    "max_distance_from_center": 80, "use_expansion_hack": False})
write("worldgen/structure_set/mine.json", {"structures": [{"structure": "tnw:mine", "weight": 1}], "placement": {
    "type": "minecraft:random_spread", "spacing": 14, "separation": 6, "salt": 751104121}})


def item(name, low=1, high=1, weight=1):
    return {"type": "minecraft:item", "name": name if ":" in name else "minecraft:" + name, "weight": weight, "functions": [
        {"function": "minecraft:set_count", "count": {"min": low, "max": high}}]}


write("loot_tables/chests/crew.json", {"type": "minecraft:chest", "pools": [
    {"rolls": {"min": 1, "max": 2}, "entries": [item("bread", 1, 2, 5), item("baked_potato", 1, 3, 4),
                                                item("pamhc2foodcore:freshwateritem", 1, 2, 5)]},
    {"rolls": {"min": 2, "max": 3}, "entries": [item("torch", 3, 8, 6), item("coal", 2, 5, 5), item("candle", 1, 3, 4),
                                                item("leather_helmet", weight=2), item("string", 1, 3, 3),
                                                item("nuclearcraft:radaway", weight=1)]}]})
print("done")
