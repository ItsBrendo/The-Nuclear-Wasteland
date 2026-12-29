"""Small ruins and roadside objects. They join the pool of 22 that the pack already had."""
import math

from big import car
from kit import SALT, Build, ash, rust
from town import burger, bus


def wreck_red():
    b = Build(301)
    b.ground(3, 0, 5, 3, "gravel", 0.7)
    car(b, (0, 1, 0), 12, "red_concrete")
    b.chest(-2, 1, 1, "west", "wreck")
    b.set(7, 1, 3, "black_concrete")
    return b


def wreck_taxi():
    b = Build(302)
    b.ground(3, 0, 6, 4, ash(b), 0.8)
    car(b, (0, 1, 0), -20, "yellow_concrete", pitch=9)
    car(b, (8, 1, 2), 115, "light_blue_concrete")
    b.set(3, 1, 3, "campfire[lit=true,signal_fire=false]")
    b.sign(2, 1, 4, None, "TAXI", "", "Meter's still", "running", standing=9)
    return b


def school_bus():
    b = Build(303)
    b.ground(5, 0, 8, 4, "gravel", 0.7)
    bus(b, (0, 1, 0), -14)
    b.chest(4, 1, 5, "south", "wreck")
    b.set(6, 1, 5, "red_wool"); b.set(7, 1, 4, "blue_wool")
    b.sign(12, 1, 5, None, "SCHOOL BUS", "", "Next stop:", "home", standing=2, wood="birch")
    return b


def helicopter():
    b = Build(304)
    g = b.worn("green_terracotta", "green_terracotta", "gray_concrete", "black_concrete", s=3, grit=0.1)
    b.ground(3, 0, 8, 5, ash(b), 0.85)

    def fn(x, y, z):
        d = math.sqrt(((x - 2.5) / 4) ** 2 + ((y - 2) / 2.4) ** 2 + (z / 2.1) ** 2)
        if d < 1:
            if d < 0.62:
                return "air"
            return "black_stained_glass" if x < 1 and y > 1.6 else (None if abs(z) > 1.4 and 2 < x < 4.6 and y < 3 else g(x, y, z))
        if 6 < x < 14 and abs(z) < 0.6 and abs(y - 2.8) < 0.6:
            return g(x, y, z)
        if 13 <= x <= 14.4 and abs(z) < 0.6 and 3 < y < 6:
            return "red_concrete"
        if abs(y - 5) < 0.5 and abs(x - 2.5) < 0.6 and abs(z) < 0.6:
            return "gray_concrete"
        if abs(y - 6) < 0.5 and (abs(z) < 0.6 and -5 < x < 4 or abs(x - 2.5) < 0.6 and 0 < z < 7):
            return "light_gray_concrete"
        return None
    b.shape((-5, 0, -3, 15, 7, 7), fn, (0, 0, 0), yaw=20, roll=14, pitch=-4)
    b.shape((0, 0, 0, 6, 0, 0), lambda *_: "light_gray_concrete", (-5, 1, -5), yaw=60)
    b.set(3, 1, 5, "campfire[lit=true,signal_fire=true]"); b.set(3, 0, 5, "hay_block")
    b.chest(-2, 1, 4, "west", "wreck")
    return b


def tank():
    b = Build(305)
    g = b.worn("green_concrete", "green_concrete", "green_terracotta", "brown_terracotta", s=3, grit=0.1)
    b.ground(4, 0, 7, 4, "coarse_dirt", 0.7)

    def fn(x, y, z):
        X, Y, Z = round(x), round(y), round(z)
        if 0 <= X <= 8 and abs(Z) in (2, 3) and 0 <= Y <= 1 + (abs(Z) == 2):
            if Y == 2:
                return g(x, y, z)
            return None if (X, Y) in ((0, 0), (8, 0)) else ("black_concrete" if (X + Y) % 2 else "gray_concrete")
        if 0 <= X <= 8 and abs(Z) <= 1 and 1 <= Y <= 2:
            return g(x, y, z)
        if 2 <= X <= 6 and abs(Z) <= 2 and Y in (3, 4) and not (X in (2, 6) and abs(Z) == 2):
            return g(x, y, z) if Y == 3 or abs(Z) < 2 else None
        if X > 6 and X < 13 and Z == 0 and Y == 3:
            return "gray_concrete"
        return None
    b.shape((0, 0, -3, 13, 5, 3), fn, (0, 1, 0), yaw=-25, pitch=4)
    b.set(3, 6, -1, "iron_trapdoor[open=true,facing=north]") if b.get(3, 5, -1) else None
    b.chest(6, 1, -4, "north", "army")
    b.fill(9, 1, 4, 10, 1, 4, "mud_bricks"); b.set(9, 2, 4, "mud_brick_slab"); b.set(11, 1, 4, "mud_bricks")
    return b


def barrels():
    b = Build(306)
    b.ground(0, 0, 5, 5, "moss_block", 0.95)
    b.ground(0, 0, 3, 3, "lime_concrete")
    for x in range(-6, 7):
        for z in range(-6, 7):
            d = math.hypot(x, z) + b.noise(x, 0, z, 2) * 2
            if d < 3.6:
                b.set(x, 0, z, "quark:green_corundum")
            elif d < 6:
                b.set(x, 0, z, "moss_block")
    for x, z, h, up in ((-3, -1, 2, 1), (-2, -3, 2, 1), (0, -3, 2, 1), (2, 2, 1, 0), (3, -1, 2, 1), (-1, 3, 1, 0), (-4, 2, 2, 1)):
        for y in range(1, h + 1):
            b.set(x, y, z, "yellow_concrete")
        if not up:
            b.set(x + 1, 1, z, "yellow_concrete")
        elif b.rng.random() < 0.6:
            b.set(x, h + 1, z, "gray_carpet")
        else:
            b.set(x, h + 1, z, "lime_carpet")
    b.sign(-3, 2, -2, "north", "HARMLESS", "", "(sticker says", "otherwise)")
    b.set(0, 1, 1, "biomesoplenty:toadstool"); b.set(1, 1, -4, "biomesoplenty:glowshroom")
    b.set(1, 0, -4, "moss_block"); b.set(0, 0, 1, "moss_block")
    return b


def billboard():
    b = Build(307)
    for x in (-4, 4):
        b.fill(x, -2, 0, x, 9, 0, "gray_concrete")
    for x in range(-6, 7):
        for y in range(4, 11):
            c = "yellow_concrete" if y > 6 else "orange_concrete"
            if (x + 3) ** 2 + (y - 8) ** 2 < 4:
                c = "white_concrete"
            if y < 5 + (abs(x - 2) < 3) + (abs(x - 2) < 2):
                c = "light_blue_concrete" if y < 5 else "lime_concrete"
            b.set(x, y, 0, c)
            if x in (-6, 6) or y in (4, 10):
                b.set(x, y, 0, "gray_concrete")
            b.set(x, y, 1, "gray_concrete")
    b.decay(lambda x, y, z: not (math.hypot(x - 6, y - 10) < 3 + b.noise(x, y, z, 2)) or y < 4, None)
    b.fill(-6, 3, -1, 6, 3, 0, "spruce_slab[type=top]", chance=0.85)
    b.sign(-1, 9, -1, "north", "A BRIGHT", "FUTURE", "POWERED BY", "ATOMS!", color="red", glow=True)
    b.sign(0, 9, -1, "north", "Your friendly", "local reactor", "", "UNIT 3", color="red", glow=True)
    b.set(3, 3, -2, "ochre_froglight")
    b.ground(0, -1, 5, 3, "gravel", 0.5)
    b.heap(6, -1, 2, 2, "yellow_concrete")
    return b


def graveyard():
    b = Build(308)
    b.ground(0, 0, 6, 5, "coarse_dirt", 0.8)
    names = [("Sam", "Fixed radios"), ("Mrs Okoro", "Fed us all"), ("Unknown", "Nice boots"), ("Little Joe", ""), ("Dr Lind", "Kept trying"), ("Ada", "Kept singing")]
    for i, (n, t) in enumerate(names):
        x, z = -4 + (i % 3) * 4, -2 + (i // 3) * 4
        b.set(x, 1, z + 1, "stone_bricks" if i % 2 else "mossy_stone_bricks")
        b.set(x, 2, z + 1, "stone_brick_slab" if i % 2 else "mossy_stone_brick_slab")
        b.sign(x, 1, z, "north", n, "", t, wood="spruce")
        b.set(x, 0, z, "podzol")
        b.set(x, 0, z - 1, "podzol")
        if i in (1, 5):
            b.set(x, 1, z - 1, "poppy" if i == 1 else "cornflower")
    for x in range(-7, 8):
        for z in (-5, 5):
            if b.rng.random() < 0.7 and abs(x) > 1:
                b.set(x, 0, z, SALT); b.set(x, 1, z, "iron_bars")
    b.set(0, 1, 5, "soul_lantern"); b.set(0, 0, 5, SALT)
    b.set(6, 1, 0, "cauldron")
    return b


def carriage():
    b = Build(309)
    b.ground(5, 0, 11, 3, "gravel", 0.95, y=0)
    for x in range(-4, 17):
        if b.rng.random() < 0.85:
            b.fill(x, 0, -2, x, 0, 2, "spruce_planks") if x % 2 == 0 else None
    c = b.worn("red_concrete", "red_concrete", "red_terracotta", "brown_terracotta", s=4, grit=0.1)

    def fn(x, y, z):
        X, Y, Z = round(x), round(y), round(z)
        if not (0 <= X <= 13 and abs(Z) <= 2 and 0 <= Y <= 5):
            return None
        if Y == 0:
            return "black_concrete" if abs(Z) == 1 and X in (1, 2, 11, 12) else None
        if Y == 1:
            return "gray_concrete"
        if Y == 5:
            return "light_gray_concrete" if abs(Z) < 2 else None
        if abs(Z) == 2 or X in (0, 13):
            if X in (4, 5) and Z == -2 and Y < 4:
                return "air"
            if Y == 3 and X % 3 and abs(Z) == 2:
                return "gray_stained_glass" if b.rng.random() < 0.7 else "air"
            return "white_concrete" if Y == 4 else c(x, y, z)
        if Y == 2 and X in (2, 7, 9, 11) and abs(Z) == 1:
            return "blue_wool"
        return "air"
    b.shape((0, 0, -2, 13, 5, 2), fn, (0, 0, 0), roll=9, yaw=4)
    b.chest(3, 2, 0, "east", "luggage")
    b.set(12, 2, 0, "skeleton_skull[rotation=4]")
    return b


def siren():
    b = Build(310)
    b.fill(-1, 0, -1, 1, 0, 1, "stone_bricks")
    b.fill(0, 1, 0, 0, 10, 0, "gray_concrete")
    b.fill(-1, 11, -1, 1, 11, 1, "red_concrete")
    b.fill(0, 11, -2, 0, 11, 2, "yellow_concrete"); b.fill(-2, 11, 0, 2, 11, 0, "yellow_concrete")
    b.set(0, 12, 0, "red_concrete"); b.set(0, 13, 0, "lightning_rod")
    for y in range(1, 9):
        b.set(0, y, -1, "ladder[facing=north]")
    b.set(1, 1, 0, "smooth_stone")
    b.set(1, 2, 0, "lever[face=floor,facing=east]")
    b.sign(-1, 2, 0, "west", "IF YOU HEAR", "THIS, RUN", "", "It's broken.", color="red")
    return b


def phone_box():
    b = Build(311)
    b.fill(-1, 0, -1, 1, 0, 1, "smooth_stone")
    for x in (-1, 1):
        for z in (-1, 1):
            b.fill(x, 1, z, x, 4, z, "red_concrete")
    b.fill(-1, 4, -1, 1, 4, 1, "red_concrete"); b.set(0, 5, 0, "red_concrete")
    for x, z in ((-1, 0), (1, 0), (0, 1)):
        b.set(x, 1, z, "red_concrete"); b.fill(x, 2, z, x, 3, z, "glass_pane")
    b.fill(0, 1, 0, 0, 3, 0, "air")
    b.sign(0, 2, 0, "north", "Dial tone:", "none", "Coins:", "stuck", glow=True)
    b.set(0, 1, 0, "barrel[facing=up]", '{id:"minecraft:barrel",LootTable:"tnw:chests/wreck"}')
    b.cells.pop((0, 3, 0)); b.set(0, 3, 0, "lantern[hanging=true]")
    b.set(3, 0, 0, SALT); b.set(3, 1, 0, "spruce_stairs[facing=south]"); b.set(4, 1, 0, "spruce_stairs[facing=south]")
    b.set(4, 0, 0, SALT)
    return b


def living_room():
    b = Build(312)
    for x in range(-4, 5):
        for z in range(-3, 5):
            if b.noise(x, 0, z, 3) > 0.3 or abs(x) + abs(z) < 5:
                b.set(x, 0, z, "oak_planks")
    b.fill(-3, 1, -1, 2, 1, 1, "orange_carpet", chance=0.95)
    b.fill(-2, 1, -2, 1, 1, -2, "blue_wool"); b.fill(-2, 2, -3, 1, 2, -3, "blue_wool"); b.fill(-3, 1, -3, 2, 1, -3, "blue_wool")
    b.set(-3, 1, -2, "blue_wool"); b.set(2, 1, -2, "blue_wool")
    b.fill(-1, 1, 3, 0, 1, 3, "dark_oak_planks"); b.fill(-1, 2, 3, 0, 3, 3, "black_concrete")
    b.fill(-1, 2, 2, 0, 3, 2, "air")
    b.set(1, 2, 3, "air")
    b.set(0, 2, -2, "skeleton_skull[rotation=0]"); b.set(-1, 2, -2, "skeleton_skull[rotation=15]")
    b.set(3, 1, 3, "potted_dead_bush"); b.set(-3, 1, 3, "lantern")
    b.set(2, 1, 0, "spruce_slab")
    b.chest(4, 1, -1, "west", "home")
    b.sign(-1, 1, 2, "north", "NO SIGNAL", "since 16:10", glow=True, wood="dark_oak", color="white")
    # one wall left standing
    w = b.worn("lime_terracotta", "lime_terracotta", "white_concrete", s=3)
    for x in range(-4, 5):
        for y in range(1, 5):
            if y < 5 - abs(x + 2) * 0.7 + b.noise(x, y, 0, 2) * 1.4:
                b.set(x, y, 4, w)
    return b


def dud_bomb():
    b = Build(313)
    r = 6
    for x in range(-9, 10):
        for z in range(-9, 10):
            d = math.hypot(x, z) + (b.noise(x, 0, z, 3) - 0.5) * 2
            if d < r:
                dep = round((1 - (d / r) ** 2) * 3)
                b.fill(x, -dep + 1, z, x, 1, z, "air") if dep else None
                b.set(x, -dep, z, ash(b))
            elif d < r + 2:
                b.set(x, 1, z, SALT); b.set(x, 0, z, SALT)

    def fn(x, y, z):
        d = math.hypot(x, z)
        rad = 1.9 if y > 2 else 1.9 * math.sqrt(max(0, 1 - ((2 - y) / 4) ** 2))
        if y <= 8 and d <= (rad if y < 6 else 1.9 - (y - 6) * 0.45):
            return "yellow_concrete" if 3.5 < y < 4.5 else ("red_concrete" if y < 0 else "green_concrete")
        if 7 < y < 11 and (abs(x) < 0.55 and abs(z) < 2.4 or abs(z) < 0.55 and abs(x) < 2.4):
            return "gray_concrete"
        return None
    b.shape((-3, -2, -3, 3, 11, 3), fn, (0, -1, 0), roll=18, pitch=12)
    b.sign(-6, 2, -3, None, "PLEASE", "DO NOT", "LICK", standing=6)
    b.set(-6, 1, -3, SALT)
    b.set(5, 2, 4, "skeleton_skull[rotation=6]"); b.set(5, 1, 4, SALT)
    return b


def satellite():
    b = Build(314)
    b.ground(0, 0, 7, 5, ash(b), 0.9)
    gold = b.worn("yellow_concrete", "orange_concrete", "yellow_terracotta", s=2)

    def fn(x, y, z):
        if abs(x) <= 1.6 and abs(z) <= 1.6 and 0 <= y <= 4:
            return gold(x, y, z) if y < 3.6 else "white_concrete"
        if abs(y - 2) < 1.6 and abs(z) < 0.55 and 2.5 <= abs(x) <= 7.5:
            return "blue_concrete" if round(x) % 3 else "white_concrete"
        if abs(y - 2) < 0.5 and abs(z) < 0.5 and abs(x) < 3:
            return "gray_concrete"
        d = math.hypot(x, z)
        if 4 <= y <= 7 and abs(d - (y - 4) * 0.9 - 0.4) < 0.6:
            return "white_concrete"
        return None
    b.shape((-8, 0, -3, 8, 7, 3), fn, (0, 0, 0), roll=-28, pitch=20)
    b.set(3, 1, 4, "lightning_rod[facing=up]")
    b.chest(-4, 1, 4, "south", "works")
    for x, z in ((4, -4), (-5, -3), (6, 3)):
        b.set(x, 1, z, b.rng.choice(["yellow_concrete", "gray_concrete"]))
    return b


def hatch():
    b = Build(315)
    wall = b.worn("light_gray_concrete", "light_gray_concrete", "andesite", "stone", s=4, grit=0.1)
    b.fill(-3, -6, -3, 4, 0, 4, wall)
    b.fill(-2, -5, -2, 3, -2, 3, "air")
    b.fill(-2, -6, -2, 3, -6, 3, "spruce_planks")
    b.fill(-1, 1, -1, 1, 1, 1, "gray_concrete")
    b.fill(0, -5, 0, 0, 1, 0, "ladder[facing=north]")
    b.fill(0, -5, 1, 0, 1, 1, wall)
    b.set(0, 2, 0, "iron_trapdoor[facing=north,open=true,half=bottom]")
    b.set(-1, 2, 1, "yellow_concrete"); b.set(1, 2, 1, "yellow_concrete")
    b.set(-2, -5, -2, "green_bed[facing=east,part=foot]"); b.set(-1, -5, -2, "green_bed[facing=east,part=head]")
    b.chest(3, -5, 3, "west", "stash"); b.set(3, -5, 2, "barrel[facing=up]", '{id:"minecraft:barrel",LootTable:"tnw:chests/wreck"}')
    b.fill(3, -4, -2, 3, -4, 0, "spruce_slab[type=top]")
    b.set(3, -3, -2, "red_candle[candles=3]"); b.set(3, -3, -1, "potted_cactus"); b.set(3, -3, 0, "lantern")
    b.set(2, -5, -2, "crafting_table")
    b.book(-2, -5, 3, "east", "Day 212", "Nobody Important", [
        "Knocked back today. Three knocks. I waited four hours to answer, and by then they had gone.\n\nI will not wait next time.",
        "Leaving the hatch open. There is food for one more."])
    b.sign(0, 1, -2, "north", "NOBODY", "LIVES HERE")
    return b


def checkpoint():
    b = Build(316)
    b.fill(-6, 0, -2, 6, 0, 2, b.worn("gray_concrete", "gray_concrete", "coarse_dirt", s=3))
    for x in range(-6, 7):
        if abs(x) != 6:
            b.set(x, 2, 0, "red_concrete" if x % 2 else "white_concrete") if x > -5 and x < 3 else None
    b.fill(-5, 1, 0, -5, 3, 0, "gray_concrete")
    b.fill(4, 1, 0, 6, 4, 0, "air")
    b.fill(4, 0, -2, 7, 0, 1, "smooth_stone")
    for x in range(4, 8):
        for z in range(-2, 2):
            if x in (4, 7) or z in (-2, 1):
                b.set(x, 1, z, "white_concrete"); b.set(x, 2, z, "glass_pane" if b.rng.random() < 0.5 and not (x in (4, 7) and z in (-2, 1)) else "air")
                if x in (4, 7) and z in (-2, 1):
                    b.fill(x, 2, z, x, 3, z, "white_concrete")
            b.set(x, 4, z, "red_concrete")
    b.fill(5, 1, 1, 5, 2, 1, "air"); b.fill(5, 1, -1, 6, 3, 0, "air")
    b.chest(6, 1, 0, "north", "army")
    for x in (-3, -2, 0, 1):
        b.set(x, 1, -3, "mud_bricks"); b.set(x, 0, -3, SALT)
        b.set(x, 2, -3, "mud_brick_slab")
    b.sign(-5, 3, -1, "north", "ROAD CLOSED", "BY ORDER", "", "TURN BACK", color="red")
    b.set(2, 1, 2, "skeleton_skull[rotation=3]")
    return b


def burger_sign():
    b = Build(317)
    b.fill(0, -2, 0, 0, 7, 0, "red_concrete")
    b.fill(-1, 0, -1, 1, 0, 1, "smooth_stone")
    burger(b, 0, 8, 0, 3)
    b.sign(0, 4, -1, "north", "BIG BOB'S", "BURGERS", "400 M", glow=True, color="yellow", wood="dark_oak")
    b.set(0, 3, -1, "air")
    b.fill(3, 1, 2, 5, 1, 2, "spruce_slab"); b.fill(3, 0, 2, 5, 0, 2, SALT)
    b.set(4, 2, 2, "skeleton_skull[rotation=8]")
    b.chest(-3, 1, 1, "north", "wreck"); b.set(-3, 0, 1, SALT)
    return b


def rowing_boat():
    b = Build(318)
    b.ground(4, 0, 8, 4, "sand", 0.9)

    def fn(x, y, z):
        w = 2.3 * math.sin(math.pi * min(1, (x + 1.5) / 11)) ** 0.6
        if not 0 <= x <= 9 or abs(z) > w or not 0 <= y <= 2.4:
            return None
        if y < 0.6:
            return "blue_concrete" if abs(z) < w - 0.4 else None
        if abs(z) > w - 1 or x < 0.6 or x > 8.4:
            return "white_concrete" if y > 1.4 else "blue_concrete"
        return "spruce_slab" if round(x) in (3, 6) and y < 1.5 else "air"
    b.shape((0, 0, -3, 9, 3, 3), fn, (0, 0, 0), yaw=28, roll=16)
    b.set(-3, 1, 3, "stone_brick_wall"); b.set(-3, 0, 3, SALT)
    b.chest(6, 1, 4, "south", "wreck"); b.set(6, 0, 4, SALT)
    b.sign(8, 1, 4, None, "NO FISHING", "", "(no fish)", standing=15); b.set(8, 0, 4, SALT)
    return b


SMALL = {f.__name__: (f, 2) for f in (
    wreck_red, wreck_taxi, school_bus, helicopter, tank, barrels, billboard, graveyard, carriage, siren, phone_box,
    living_room, dud_bomb, satellite, hatch, checkpoint, burger_sign, rowing_boat)}
