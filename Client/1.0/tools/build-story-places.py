"""Build the 1.1 story places (radio relay, Shelter 9, missile silo, Kestrel
Station on the Moon, Kestrel Camp on Glacio) as normal Minecraft structures.

Usage: pip install nbtlib, then python tools/build-story-places.py
Writes to overrides/kubejs/data/tnw/.
"""
import json
import math
import random
from pathlib import Path

import nbtlib
from nbtlib import Compound, Double, File, Int, List, String

DATA = Path(__file__).resolve().parent.parent / "overrides/kubejs/data/tnw"
DATA_VERSION = 3465  # Minecraft 1.20.1


def nbt(text):
    return nbtlib.parse_nbt(text)


class Build:
    """A sparse block grid. Cells that are never set keep the world's own terrain."""

    def __init__(self, seed):
        self.cells = {}
        self.entities = []
        self.rng = random.Random(seed)

    def set(self, x, y, z, block, tag=None):
        self.cells[x, y, z] = (block, tag)

    def fill(self, x1, y1, z1, x2, y2, z2, block):
        for x in range(x1, x2 + 1):
            for y in range(y1, y2 + 1):
                for z in range(z1, z2 + 1):
                    self.set(x, y, z, block() if callable(block) else block)

    def room(self, x1, y1, z1, x2, y2, z2, wall, floor=None, roof=None):
        """A hollow box: walls all round, air inside."""
        self.fill(x1, y1, z1, x2, y2, z2, wall)
        self.fill(x1 + 1, y1 + 1, z1 + 1, x2 - 1, y2 - 1, z2 - 1, "minecraft:air")
        if floor:
            self.fill(x1 + 1, y1, z1 + 1, x2 - 1, y1, z2 - 1, floor)
        if roof:
            self.fill(x1 + 1, y2, z1 + 1, x2 - 1, y2, z2 - 1, roof)

    def mix(self, *weighted):
        names = [n for n, _ in weighted]
        weights = [w for _, w in weighted]
        return lambda: self.rng.choices(names, weights)[0]

    def chest(self, x, y, z, facing, table):
        self.set(x, y, z, f"minecraft:chest[facing={facing}]",
                 f'{{id:"minecraft:chest",LootTable:"tnw:chests/{table}"}}')

    def ghouls(self, x, y, z, count=2, cap=5):
        entity = ('{entity:{id:"nuclearcraft:feral_ghoul"},'
                  "custom_spawn_rules:{block_light_limit:{min_inclusive:0,max_inclusive:15},"
                  "sky_light_limit:{min_inclusive:0,max_inclusive:15}}}")
        self.set(x, y, z, "minecraft:spawner",
                 '{id:"minecraft:mob_spawner",Delay:40s,MinSpawnDelay:300s,MaxSpawnDelay:700s,'
                 f"SpawnCount:{count}s,MaxNearbyEntities:{cap}s,RequiredPlayerRange:14s,SpawnRange:4s,"
                 f"SpawnData:{entity},SpawnPotentials:[{{weight:1,data:{entity}}}]}}")

    def book(self, x, y, z, facing, title, author, pages):
        tag = Compound({
            "id": String("minecraft:lectern"),
            "Page": Int(0),
            "Book": Compound({
                "id": String("minecraft:written_book"),
                "Count": nbtlib.Byte(1),
                "tag": Compound({
                    "title": String(title), "author": String(author), "resolved": nbtlib.Byte(1),
                    "pages": List[String]([String(json.dumps({"text": p})) for p in pages]),
                }),
            }),
        })
        self.set(x, y, z, f"minecraft:lectern[facing={facing},has_book=true]", tag)

    def save(self, name):
        xs, ys, zs = zip(*self.cells)
        lo = min(xs), min(ys), min(zs)
        size = [max(a) - m + 1 for a, m in zip((xs, ys, zs), lo)]
        palette, order, blocks = {}, [], []
        for (x, y, z), (block, tag) in sorted(self.cells.items(), key=lambda c: (c[0][1], c[0][2], c[0][0])):
            if block not in palette:
                palette[block] = len(order)
                order.append(block)
            entry = Compound({"pos": List[Int]([Int(x - lo[0]), Int(y - lo[1]), Int(z - lo[2])]),
                              "state": Int(palette[block])})
            if tag is not None:
                entry["nbt"] = nbt(tag) if isinstance(tag, str) else tag
            blocks.append(entry)
        states = []
        for block in order:
            base, _, props = block.partition("[")
            state = Compound({"Name": String(base)})
            if props:
                state["Properties"] = Compound(
                    {k: String(v) for k, v in (p.split("=") for p in props[:-1].split(","))})
            states.append(state)
        entities = [Compound({
            "pos": List[Double]([Double(x - lo[0]), Double(y - lo[1]), Double(z - lo[2])]),
            "blockPos": List[Int]([Int(int(x) - lo[0]), Int(int(y) - lo[1]), Int(int(z) - lo[2])]),
            "nbt": nbt(tag)}) for x, y, z, tag in self.entities]
        path = DATA / f"structures/story/{name}.nbt"
        path.parent.mkdir(parents=True, exist_ok=True)
        File({"DataVersion": Int(DATA_VERSION), "size": List[Int]([Int(s) for s in size]),
              "palette": List[Compound](states), "blocks": List[Compound](blocks),
              "entities": List[Compound](entities)}, gzipped=True).save(path)
        print(f"{name}: {size[0]}x{size[1]}x{size[2]}, {len(blocks)} blocks, lowest y {lo[1]}")
        return lo[1]


def relay():
    b = Build(1)
    old = b.mix(("minecraft:light_gray_concrete", 6), ("minecraft:gray_concrete", 2),
                ("minecraft:andesite", 2), ("minecraft:cracked_stone_bricks", 1))
    b.fill(0, -3, 0, 14, 0, 14, old)                       # footing
    for x in (0, 13):                                      # legs, for a site in shallow sea
        for z in (0, 13):
            b.fill(x, -14, z, x + 1, -4, z + 1, old)
    b.fill(0, 1, 0, 14, 5, 14, "minecraft:air")
    # fence with gaps
    for i in range(15):
        for x, z in ((i, 0), (i, 14), (0, i), (14, i)):
            if b.rng.random() < 0.8 and not (z == 0 and 6 <= x <= 8):
                b.set(x, 1, z, "minecraft:iron_bars[%s]" % (
                    "east=true,west=true" if z in (0, 14) else "north=true,south=true"))
    # hut
    b.room(2, 0, 6, 8, 5, 12, old, floor="minecraft:polished_andesite", roof="minecraft:smooth_stone_slab[type=top]")
    b.set(5, 1, 6, "minecraft:iron_door[facing=south,half=lower]")
    b.set(5, 2, 6, "minecraft:iron_door[facing=south,half=upper]")
    b.set(4, 2, 5, "minecraft:stone_button[facing=north,face=wall]")
    b.set(4, 2, 7, "minecraft:stone_button[facing=south,face=wall]")
    for z in (8, 9, 10):
        b.set(8, 3, z, "minecraft:glass_pane[north=true,south=true]")
    b.set(8, 3, 9, "minecraft:air")
    b.set(3, 1, 11, "kubejs:tape_deck_1")
    b.set(4, 1, 11, "ad_astra:radio[facing=north]")
    b.set(5, 1, 11, "minecraft:smooth_stone")
    b.book(6, 1, 11, "north", "Relay 4 Logbook", "Wren", [
        "RELAY 4\nKestrel network\n\nDay 1\nEvery screen went white at 04:10. Then the ground moved. The mast is still up. I don't know how.",
        "Day 3\nThe other relays have gone quiet one at a time. 1, 2, then 6. I read their call signs out every hour anyway.",
        "Day 9\nShelter 9 answered! The Overseer says they have four hundred people and the doors are holding.\n\nHe asked me not to broadcast their position. He asked twice.",
        "Day 11\nThey sent a lander for me. One seat. I left the repeater running and the door unlocked.\n\nIf you can read this, take the tape. Then call me. I'll be listening.\n\n- Wren"])
    b.chest(7, 1, 11, "north", "relay")
    b.set(3, 1, 8, "minecraft:white_bed[facing=south,part=foot]")
    b.set(3, 1, 9, "minecraft:white_bed[facing=south,part=head]")
    b.set(7, 1, 8, "minecraft:cauldron")
    b.set(5, 4, 9, "minecraft:soul_lantern[hanging=true]")
    # mast
    for y in range(1, 30):
        w = 2 if y < 12 else 1
        for dx in (-w, w):
            for dz in (-w, w):
                b.set(11 + dx, y, 4 + dz, "minecraft:iron_bars" if y % 6 else "minecraft:red_concrete")
        if y % 6 == 0:
            for i in range(-w, w + 1):
                for x, z in ((11 + i, 4 - w), (11 + i, 4 + w), (11 - w, 4 + i), (11 + w, 4 + i)):
                    b.set(x, y, z, "minecraft:red_concrete" if y % 12 else "minecraft:white_concrete")
        b.set(11, y, 4, "minecraft:chain[axis=y]")
    b.set(11, 30, 4, "minecraft:redstone_lamp[lit=false]")
    b.set(11, 31, 4, "minecraft:lightning_rod")
    for x, y, z in ((9, 18, 4), (13, 21, 4)):
        b.set(x, y, z, "minecraft:white_concrete")
        b.set(x, y + 1, z, "minecraft:white_concrete")
    b.set(12, 1, 12, "minecraft:barrel[facing=up]", '{id:"minecraft:barrel",LootTable:"tnw:chests/supplies"}')
    b.set(12, 1, 11, "minecraft:skeleton_skull[rotation=6]")
    return b


def shelter():
    b = Build(9)
    wall = b.mix(("minecraft:gray_concrete", 7), ("minecraft:light_gray_concrete", 2),
                 ("minecraft:cracked_stone_bricks", 1))
    floor = b.mix(("minecraft:polished_andesite", 8), ("minecraft:andesite", 2), ("minecraft:gravel", 1))
    f = 0        # shelter floor
    top = 20     # ground level
    # corridor (x) and cross corridor (z)
    b.room(0, f, 12, 32, f + 5, 16, wall, floor)
    b.room(14, f, 0, 18, f + 5, 28, wall, floor)
    b.fill(1, f + 1, 13, 31, f + 4, 15, "minecraft:air")
    b.fill(15, f + 1, 1, 17, f + 4, 27, "minecraft:air")
    rooms = {
        "dorm": (1, 1, 13, 11), "mess": (19, 1, 31, 11),
        "infirmary": (1, 17, 13, 27), "generator": (19, 17, 31, 27)}
    for x1, z1, x2, z2 in rooms.values():
        b.room(x1, f, z1, x2, f + 5, z2, wall, floor)
    # doorways off the main corridor
    for x, z in ((7, 11), (25, 11), (7, 17), (25, 17)):
        for zz in ((11, 12) if z == 11 else (16, 17)):
            b.fill(x, f + 1, zz, x + 1, f + 3, zz, "minecraft:air")
    # dormitory: bunks, spawner
    for x in (3, 6, 9, 12):
        for z in (2, 6):
            if b.rng.random() < 0.85:
                b.set(x, f + 1, z, "minecraft:gray_bed[facing=north,part=head]")
                b.set(x, f + 1, z + 1, "minecraft:gray_bed[facing=north,part=foot]")
    b.ghouls(5, f + 1, 4)
    b.chest(2, f + 1, 10, "north", "supplies")
    b.book(11, f + 1, 10, "north", "Letter Home", "Bunk 14", [
        "Mum,\n\nThey say nobody attacked us. A man from the mine said it at dinner, loudly, and in the morning his bunk was empty.",
        "The water tastes like coins. My gums bleed. The Overseer goes from bed to bed and tells us it's nerves.\n\nHe has stopped eating with us. I heard him coughing behind the office door. It didn't sound like a cough."])
    # mess hall
    for x in (21, 24, 27):
        for z in (4, 5, 6, 7):
            b.set(x, f + 1, z, "minecraft:spruce_fence")
            b.set(x, f + 2, z, "minecraft:spruce_pressure_plate")
    b.ghouls(29, f + 1, 3)
    b.set(30, f + 1, 10, "minecraft:barrel[facing=up]", '{id:"minecraft:barrel",LootTable:"tnw:chests/supplies"}')
    for z in (2, 4, 6):
        b.set(30, f + 1, z, "minecraft:smoker[facing=west]")
    # infirmary
    for z in (19, 22, 25):
        b.set(2, f + 1, z, "minecraft:white_bed[facing=west,part=head]")
        b.set(3, f + 1, z, "minecraft:white_bed[facing=west,part=foot]")
        b.set(2, f + 1, z + 1, "minecraft:white_carpet")
    b.chest(12, f + 1, 26, "north", "infirmary")
    b.set(11, f + 1, 26, "minecraft:brewing_stand")
    b.set(10, f + 1, 26, "minecraft:cauldron")
    b.ghouls(9, f + 1, 23)
    # generator room
    for x in (22, 25, 28):
        b.fill(x, f + 1, 21, x, f + 3, 23, "minecraft:iron_block")
        b.set(x, f + 2, 20, "minecraft:redstone_lamp[lit=false]")
    b.fill(20, f + 4, 18, 30, f + 4, 18, "minecraft:chain[axis=x]")
    b.chest(30, f + 1, 26, "north", "machines")
    # overseer's office at the end of the cross corridor
    b.room(11, f, 28, 21, f + 5, 37, wall, "minecraft:dark_oak_planks")
    b.fill(16, f + 1, 27, 16, f + 2, 28, "minecraft:air")
    b.set(16, f + 1, 28, "minecraft:iron_door[facing=south,half=lower]")
    b.set(16, f + 2, 28, "minecraft:iron_door[facing=south,half=upper]")
    b.set(17, f + 2, 27, "minecraft:stone_button[facing=north,face=wall]")
    b.set(17, f + 2, 29, "minecraft:stone_button[facing=south,face=wall]")
    b.fill(15, f + 1, 33, 17, f + 1, 33, "minecraft:dark_oak_slab[type=top]")
    b.set(16, f + 1, 34, "minecraft:dark_oak_stairs[facing=south]")
    b.set(12, f + 1, 36, "kubejs:tape_deck_2")
    b.set(13, f + 1, 36, "ad_astra:radio[facing=north]")
    b.chest(20, f + 1, 36, "north", "overseer")
    b.fill(18, f + 1, 36, 19, f + 3, 36, "minecraft:bookshelf")
    b.fill(12, f + 1, 30, 12, f + 1, 32, "minecraft:red_carpet")
    b.book(14, f + 1, 36, "north", "Overseer's Notes", "Hale", [
        "They call it an attack upstairs. Let them. A man can forgive an enemy.\n\nThe order was ours. Protocol Ash. Our own warheads, on our own soil, to burn shut what Meridian dug open.",
        "I turned the key at 04:10. I have written that sentence forty times and it still looks like someone else's hand.",
        "The dose has done something to the ones who got the most of it. They don't die. They don't sleep.\n\nI got the most of it.",
        "I am going back to the silo. If I change, I want it to be there, with a locked door above me.\n\nThe spare key is in my chest. Nobody should ever turn it again."])
    b.set(16, f + 4, 32, "minecraft:soul_lantern[hanging=true]")
    # corridor dressing
    for x in range(3, 31, 7):
        b.set(x, f + 4, 14, "minecraft:soul_lantern[hanging=true]")
    for x, z in ((4, 13), (22, 15), (28, 13), (15, 4), (17, 22)):
        b.set(x, f + 1, z, "minecraft:cobweb")
    b.set(10, f + 1, 15, "minecraft:skeleton_skull[rotation=3]")
    b.ghouls(1, f + 1, 14, 1, 3)
    # stairwell up to the hut: x 29..31, z 13..15 is the landing, ladder on the far wall
    b.fill(29, f + 5, 12, 33, top, 16, wall)
    b.fill(30, f + 1, 13, 32, top + 3, 15, "minecraft:air")
    b.fill(33, f, 12, 33, top, 16, wall)
    b.fill(30, f, 13, 32, f, 15, "minecraft:polished_andesite")
    for y in range(f + 1, top + 1):
        b.set(32, y, 14, "minecraft:ladder[facing=west]")
        if y % 6 == 0:
            b.fill(30, y, 13, 30, y, 15, "minecraft:iron_bars[north=true,south=true]")
    # hut on the surface with a deep footing
    b.fill(26, top - 4, 9, 36, top - 1, 11, wall)
    b.fill(26, top - 4, 17, 36, top - 1, 19, wall)
    b.fill(26, top - 4, 12, 28, top - 1, 16, wall)
    b.fill(34, top - 4, 12, 36, top - 1, 16, wall)
    b.fill(26, top, 9, 36, top + 6, 19, "minecraft:air")
    b.fill(26, top, 9, 36, top, 19, wall)
    b.fill(30, top, 13, 32, top, 15, "minecraft:air")
    b.set(32, top, 14, "minecraft:ladder[facing=west]")
    for x in range(27, 36):
        for z in range(10, 19):
            edge = x in (27, 35) or z in (10, 18)
            if edge:
                b.fill(x, top + 1, z, x, top + 4, z, wall)
            b.set(x, top + 5, z, wall())
    b.fill(27, top + 1, 13, 27, top + 3, 15, "minecraft:air")
    b.fill(27, top + 4, 13, 27, top + 4, 15, "minecraft:yellow_concrete")
    b.set(26, top + 4, 14, "minecraft:oak_wall_sign[facing=west]",
          '{id:"minecraft:sign",front_text:{messages:[\'{"text":"SHELTER 9"}\',\'{"text":"CAPACITY 400"}\',\'{"text":""}\',\'{"text":"FULL"}\']},is_waxed:1b}')
    return b


def silo():
    b = Build(17)
    wall = b.mix(("minecraft:gray_concrete", 6), ("minecraft:light_gray_concrete", 3), ("minecraft:black_concrete", 1))
    burnt = b.mix(("minecraft:black_concrete", 3), ("minecraft:blackstone", 3), ("minecraft:gray_concrete", 2),
                  ("minecraft:magma_block", 1))
    c, r, top = 14, 10, 36
    for y in range(0, top + 1):
        for x in range(c - r - 1, c + r + 2):
            for z in range(c - r - 1, c + r + 2):
                d = math.hypot(x - c, z - c)
                if d <= r + 0.5:
                    if d > r - 1.0 or y == 0:
                        b.set(x, y, z, burnt() if y < 8 else wall())
                    else:
                        b.set(x, y, z, "minecraft:air")
    # walkways every 9 blocks, with a gap that shifts, and a ladder all the way
    for y in (9, 18, 27, top):
        for x in range(c - r, c + r + 1):
            for z in range(c - r, c + r + 1):
                d = math.hypot(x - c, z - c)
                if r - 3.6 < d <= r - 1.0:
                    if b.rng.random() < 0.94 or x <= c - r + 3:
                        b.set(x, y, z, "minecraft:smooth_stone_slab[type=top]")
                elif r - 4.5 < d <= r - 3.6:
                    b.set(x, y + 1, z, "minecraft:iron_bars[north=true,south=true,east=true,west=true]")
    for y in range(1, top + 1):
        b.set(c - r + 1, y, c, wall())
        b.set(c - r + 2, y, c, "minecraft:ladder[facing=east]")
    # blast deck and launch cradle
    b.fill(c - 1, 0, c - 1, c + 1, 0, c + 1, "minecraft:magma_block")
    for dx, dz in ((-3, -3), (-3, 3), (3, -3), (3, 3)):
        b.fill(c + dx, 1, c + dz, c + dx, 5, c + dz, "minecraft:iron_bars[north=true,south=true,east=true,west=true]")
        b.set(c + dx, 6, c + dz, "minecraft:red_concrete")
    # control room, level with the lowest walkway
    y0 = 9
    b.room(c + r - 1, y0, c - 5, c + r + 11, y0 + 5, c + 5, wall, "minecraft:polished_andesite")
    b.fill(c + r - 2, y0 + 1, c - 1, c + r, y0 + 3, c, "minecraft:air")
    b.fill(c + r - 3, y0, c - 2, c + r - 1, y0, c + 1, "minecraft:smooth_stone_slab[type=top]")
    for z in (c - 4, c - 3, c + 2, c + 3):
        b.set(c + r - 1, y0 + 2, z, "minecraft:tinted_glass")
    b.fill(c + r + 10, y0 + 1, c - 3, c + r + 10, y0 + 1, c + 3, "minecraft:polished_deepslate")
    b.set(c + r + 10, y0 + 1, c, "kubejs:launch_console")
    b.set(c + r + 10, y0 + 1, c - 3, "kubejs:tape_deck_3")
    b.set(c + r + 10, y0 + 1, c + 3, "kubejs:tape_deck_4")
    b.fill(c + r + 10, y0 + 2, c - 2, c + r + 10, y0 + 3, c + 2, "minecraft:redstone_lamp[lit=false]")
    b.chest(c + r + 1, y0 + 1, c + 4, "north", "silo")
    b.book(c + r + 5, y0 + 1, c + 4, "north", "Launch Card 17", "Protocol Ash", [
        "PROTOCOL ASH\n\nTarget: Meridian Shaft 17 and everything within 900 km.\n\nReason: BREACH.\n\nAuthorised at 03:52.",
        "TWO KEYS.\n\nKey A: Overseer Hale.\nKey B: Shift foreman, Shaft 17.\n\nKey B did not report. Override accepted.",
        "Under it, in pencil:\n\nTHE FOREMAN WAS STILL DOWN THERE.\nTHEY KNEW."])
    for x in (c + r + 3, c + r + 7):
        b.set(x, y0 + 4, c, "minecraft:soul_lantern[hanging=true]")
    b.ghouls(c + 6, 28, c + 5, 2, 4)
    b.ghouls(c - 5, 19, c - 6, 2, 4)
    # surface: ring, half-open blast doors, a way in to the ladder
    for x in range(c - r - 3, c + r + 4):
        for z in range(c - r - 3, c + r + 4):
            d = math.hypot(x - c, z - c)
            if r + 0.5 < d <= r + 3.2:
                b.fill(x, top - 4, z, x, top, z, wall)
                b.fill(x, top + 1, z, x, top + 4, z, "minecraft:air")
                if d > r + 2.2 and b.rng.random() < 0.6:
                    b.set(x, top + 1, z, "minecraft:yellow_concrete" if (x + z) % 2 else "minecraft:black_concrete")
            elif d <= r + 0.5:
                b.fill(x, top + 1, z, x, top + 4, z, "minecraft:air")
                if x > c + 3 and d <= r - 1.0:
                    b.set(x, top + 1, z, "minecraft:iron_block" if b.rng.random() < 0.3 else "minecraft:light_gray_concrete")
    return b


def station():
    b = Build(23)
    c, r = 8, 7
    b.fill(1, -3, 1, 15, 0, 15, "minecraft:light_gray_concrete")
    for x in range(0, 17):
        for z in range(0, 17):
            for y in range(1, 9):
                d = math.sqrt((x - c) ** 2 + (z - c) ** 2 + (y - 0.5) ** 2 * 0.9)
                if d <= r - 0.6:
                    b.set(x, y, z, "minecraft:air")
                elif d <= r + 0.5:
                    b.set(x, y, z, "minecraft:white_concrete" if (y < 4 and (x + z) % 5) else "minecraft:light_blue_stained_glass")
    b.fill(2, 0, 2, 14, 0, 14, "minecraft:smooth_quartz")
    for z in (0, 1, 2):
        b.fill(7, 1, z, 9, 3, z, "minecraft:white_concrete")
        b.fill(8, 1, z, 8, 2, z, "minecraft:air")
    b.set(8, 1, 1, "minecraft:iron_door[facing=south,half=lower]")
    b.set(8, 2, 1, "minecraft:iron_door[facing=south,half=upper]")
    b.set(9, 2, 0, "minecraft:stone_button[facing=north,face=wall]")
    b.fill(9, 1, 0, 9, 1, 0, "minecraft:white_concrete")
    b.set(9, 2, 0, "minecraft:white_concrete")
    b.set(9, 2, -1, "minecraft:stone_button[facing=north,face=wall]")
    b.fill(7, 0, -2, 9, 0, 0, "minecraft:light_gray_concrete")
    b.set(7, 2, 2, "minecraft:white_concrete")
    b.set(7, 2, 3, "minecraft:stone_button[facing=south,face=wall]")
    b.set(8, 1, 13, "kubejs:tape_deck_5")
    b.set(7, 1, 13, "ad_astra:radio[facing=north]")
    b.set(9, 1, 13, "minecraft:quartz_block")
    b.set(8, 1, 11, "minecraft:quartz_stairs[facing=north]")
    b.chest(11, 1, 11, "west", "station")
    b.set(3, 1, 8, "minecraft:light_blue_bed[facing=north,part=head]")
    b.set(3, 1, 9, "minecraft:light_blue_bed[facing=north,part=foot]")
    b.set(13, 1, 8, "minecraft:potted_dead_bush")
    b.book(5, 1, 12, "north", "Kestrel Station Log", "Wren", [
        "Day 12\nSo this is where the one seat went. Six bunks, one of me.\n\nI can see the whole wasteland from the window. It looks like a bruise.",
        "Day 130\nI still read the call signs. Relay 1. Relay 2. It isn't for them any more. It's so I remember how to talk.",
        "Day 902\nRelay 4 clicked today. A switch. Somebody's HAND.\n\nI have practised what to say for two and a half years and all I managed was hello.",
        "Last entry\nThe air here won't last two people. There's snow on Glacio, and clean water, and I have one lander left.\n\nI'll go first and light the fire. Follow me when you can.\n\n- Wren"])
    b.set(8, 6, 8, "minecraft:sea_lantern")
    b.set(8, 7, 8, "minecraft:white_concrete")
    return b


def camp():
    b = Build(31)
    plank = b.mix(("minecraft:spruce_planks", 5), ("minecraft:stripped_spruce_log", 1))
    b.fill(0, -4, 0, 18, 0, 14, b.mix(("minecraft:packed_ice", 1), ("minecraft:stone", 3)))
    b.fill(0, 0, 0, 18, 0, 14, "minecraft:snow_block")
    b.fill(0, 1, 0, 18, 8, 14, "minecraft:air")
    # cabin
    b.room(1, 0, 4, 9, 5, 12, plank, "minecraft:spruce_planks")
    for i in range(0, 5):
        for z in range(3, 14):
            b.set(0 + i + 0, 5 + i // 1 if i < 5 else 9, z, "minecraft:spruce_stairs[facing=east]")
            b.set(10 - i, 5 + i, z, "minecraft:spruce_stairs[facing=west]")
        for z in (4, 12):
            for x in range(i + 1, 10 - i):
                b.set(x, 5 + i, z, "minecraft:spruce_planks")
        for z in range(5, 12):
            for x in range(i + 1, 10 - i):
                b.set(x, 5 + i, z, "minecraft:air")
    b.fill(5, 9, 3, 5, 10, 13, "minecraft:spruce_slab[type=bottom]")
    b.fill(5, 10, 3, 5, 10, 13, "minecraft:air")
    b.set(5, 1, 4, "minecraft:spruce_door[facing=south,half=lower]")
    b.set(5, 2, 4, "minecraft:spruce_door[facing=south,half=upper]")
    for z in (7, 8, 9):
        b.set(1, 2, z, "minecraft:glass_pane[north=true,south=true]")
        b.set(9, 2, z, "minecraft:glass_pane[north=true,south=true]")
    b.set(2, 1, 11, "minecraft:light_blue_bed[facing=south,part=head]")
    b.set(2, 1, 10, "minecraft:light_blue_bed[facing=south,part=foot]")
    b.set(4, 1, 11, "minecraft:white_bed[facing=south,part=head]")
    b.set(4, 1, 10, "minecraft:white_bed[facing=south,part=foot]")
    b.set(8, 1, 11, "minecraft:furnace[facing=north]")
    b.set(7, 1, 11, "minecraft:crafting_table")
    b.chest(8, 1, 6, "west", "camp")
    b.set(6, 1, 11, "ad_astra:radio[facing=north]")
    b.set(5, 4, 8, "minecraft:lantern[hanging=true]")
    b.set(5, 5, 8, "minecraft:spruce_planks")
    # fire, two seats, a first field
    b.set(13, 1, 4, "minecraft:campfire[lit=true]")
    b.set(11, 1, 4, "minecraft:spruce_stairs[facing=west]")
    b.set(15, 1, 4, "minecraft:spruce_stairs[facing=east]")
    b.fill(12, 0, 8, 17, 0, 12, "minecraft:farmland[moisture=7]")
    b.fill(12, 0, 10, 17, 0, 10, "minecraft:water")
    for x in range(12, 18):
        for z in (8, 9, 11, 12):
            b.set(x, 1, z, f"minecraft:wheat[age={b.rng.randint(1, 7)}]")
    b.set(11, 1, 1, "minecraft:lantern")
    b.entities.append((11.5, 1.0, 5.5,
        '{id:"minecraft:villager",Tags:["tnw_wren"],CustomName:\'{"text":"Wren","color":"aqua"}\','
        "CustomNameVisible:1b,Invulnerable:1b,PersistenceRequired:1b,NoAI:1b,Silent:1b,Rotation:[-60f,0f],"
        'VillagerData:{level:5,profession:"minecraft:cartographer",type:"minecraft:snow"},Offers:{Recipes:[]}}'))
    return b


OVERWORLD = ["biomesoplenty:wasteland"]
MOON = ["ad_astra:lunar_wastelands"]
GLACIO = ["ad_astra:glacio_snowy_barrens", "ad_astra:glacio_ice_peaks"]

# name: (builder, biomes, spacing, separation, salt, terrain adaptation, map title)
PLACES = {
    "relay": (relay, OVERWORLD, 26, 10, 751104101, "beard_thin", "Map to Relay 4"),
    "shelter": (shelter, OVERWORLD, 32, 12, 751104102, "none", "Map to Shelter 9"),
    "silo": (silo, OVERWORLD, 38, 16, 751104103, "none", "Map to the Silo"),
    "station": (station, MOON, 22, 8, 751104104, "beard_thin", "Map to Kestrel Station"),
    "camp": (camp, GLACIO, 22, 8, 751104105, "beard_thin", "Map to Wren's Fire"),
}
# ground level inside each build, so that it sits level with the terrain
GROUND = {"relay": 0, "shelter": 20, "silo": 36, "station": 0, "camp": 0}


def write(path, value):
    path = DATA / path
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, indent=2) + "\n")


for name, (make, biomes, spacing, separation, salt, adapt, title) in PLACES.items():
    lowest = make().save(name)
    write(f"worldgen/template_pool/story/{name}.json", {
        "fallback": "minecraft:empty",
        "elements": [{"weight": 1, "element": {
            "element_type": "minecraft:single_pool_element", "location": f"tnw:story/{name}",
            "projection": "rigid", "processors": "minecraft:empty"}}]})
    write(f"worldgen/structure/story/{name}.json", {
        "type": "minecraft:jigsaw", "biomes": biomes, "step": "surface_structures", "spawn_overrides": {},
        "terrain_adaptation": adapt, "start_pool": f"tnw:story/{name}", "size": 1,
        "start_height": {"absolute": lowest - GROUND[name]},
        "project_start_to_heightmap": "WORLD_SURFACE_WG", "max_distance_from_center": 80,
        "use_expansion_hack": False})
    write(f"worldgen/structure_set/story_{name}.json", {
        "structures": [{"structure": f"tnw:story/{name}", "weight": 1}],
        "placement": {"type": "minecraft:random_spread", "spacing": spacing, "separation": separation, "salt": salt}})
    write(f"tags/worldgen/structure/story_{name}.json", {"values": [f"tnw:story/{name}"]})
    write(f"loot_tables/maps/{name}.json", {"type": "minecraft:chest", "pools": [{"rolls": 1, "entries": [{
        "type": "minecraft:item", "name": "minecraft:map", "functions": [
            {"function": "minecraft:exploration_map", "destination": f"tnw:story_{name}", "decoration": "red_x",
             "zoom": 2, "search_radius": 60, "skip_existing_chunks": False},
            {"function": "minecraft:set_name", "name": {"text": title, "italic": False, "color": "gold"}}]}]}]})


def item(name, low=1, high=None, weight=1, tag=None):
    entry = {"type": "minecraft:item", "name": name, "weight": weight, "functions": []}
    if high:
        entry["functions"].append({"function": "minecraft:set_count", "count": {"min": low, "max": high}})
    if tag:
        entry["functions"].append({"function": "minecraft:set_nbt", "tag": tag})
    return entry


def pool(low, high, *entries):
    return {"rolls": {"min": low, "max": high}, "entries": list(entries)}


VEIN_BOOK = item("minecraft:enchanted_book", weight=2,
                 tag='{StoredEnchantments:[{id:"veinmining:vein_mining",lvl:1s}]}')
FOOD = [item("pamhc2foodextended:vegemiteontoastitem", 1, 3, 6), item("minecraft:bread", 2, 5, 8),
        item("pamhc2foodcore:freshwateritem", 2, 4, 8), item("minecraft:golden_carrot", 1, 4, 4),
        item("minecraft:cooked_beef", 2, 5, 6)]
LOOT = {
    "supplies": [pool(3, 5, *FOOD), pool(2, 4, item("minecraft:torch", 8, 24, 6), item("minecraft:arrow", 8, 20, 5),
                 item("minecraft:string", 2, 6, 4), item("minecraft:leather", 2, 5, 4), item("minecraft:coal", 4, 12, 5))],
    "relay": [pool(1, 1, item("minecraft:compass")), pool(3, 5, *FOOD),
              pool(3, 5, item("minecraft:redstone", 6, 16, 5), item("minecraft:copper_ingot", 6, 14, 5),
                   item("mekanism:ingot_osmium", 2, 6, 4), item("minecraft:iron_ingot", 3, 8, 5),
                   item("nuclearcraft:radaway", 1, 1, 3), VEIN_BOOK)],
    "infirmary": [pool(2, 3, item("nuclearcraft:radaway", 1, 2)), pool(2, 4, item("minecraft:golden_apple", 1, 2, 4),
                  item("minecraft:golden_carrot", 2, 6, 5), item("minecraft:glass_bottle", 1, 4, 3),
                  item("minecraft:paper", 2, 6, 3), item("nuclearcraft:rad_x", 1, 1, 3))],
    "machines": [pool(4, 7, item("mekanism:ingot_steel", 4, 10, 6), item("mekanism:alloy_infused", 2, 6, 5),
                 item("mekanism:basic_control_circuit", 1, 3, 4), item("minecraft:redstone", 8, 20, 5),
                 item("nuclearcraft:lead_ingot", 4, 12, 5), item("mekanism:energy_tablet", 1, 2, 3),
                 item("mekanism:basic_universal_cable", 4, 8, 4))],
    "overseer": [pool(1, 1, item("minecraft:golden_apple", 1, 3)), pool(3, 5, item("minecraft:diamond", 1, 4, 4),
                 item("minecraft:emerald", 2, 6, 5), item("minecraft:gold_ingot", 4, 10, 5),
                 item("nuclearcraft:radaway", 1, 2, 4), item("minecraft:experience_bottle", 2, 6, 4), VEIN_BOOK)],
    "silo": [pool(4, 6, item("mekanism:alloy_reinforced", 2, 5, 4), item("minecraft:diamond", 2, 5, 4),
             item("mekanism:advanced_control_circuit", 1, 3, 4), item("nuclearcraft:plate_basic", 2, 6, 4),
             item("nuclearcraft:radaway", 1, 3, 4), item("minecraft:netherite_scrap", 1, 2, 1), VEIN_BOOK)],
    "station": [pool(4, 6, item("ad_astra:desh_ingot", 2, 6, 5), item("ad_astra:steel_plate", 4, 10, 5),
                item("minecraft:golden_apple", 1, 3, 4), item("minecraft:diamond", 2, 6, 4),
                item("minecraft:name_tag", 1, 1, 2), item("minecraft:spyglass", 1, 1, 2))],
    "camp": [pool(4, 6, item("minecraft:wheat_seeds", 6, 16, 5), item("minecraft:oak_sapling", 2, 4, 5),
             item("minecraft:cake", 1, 1, 3), item("minecraft:honey_bottle", 1, 3, 3),
             item("minecraft:poppy", 1, 3, 4), item("minecraft:carrot", 3, 8, 5))],
}
for name, pools in LOOT.items():
    write(f"loot_tables/chests/{name}.json", {"type": "minecraft:chest", "pools": pools})

write("loot_tables/entities/overseer_hale.json", {"type": "minecraft:entity", "pools": [
    pool(1, 1, item("nuclearcraft:radaway", 2, 4)), pool(1, 1, item("minecraft:netherite_scrap", 1, 2)),
    pool(1, 1, item("minecraft:rotten_flesh", 1, 3))]})
