"""The dead town: a square with a stopped clock, four streets, and buildings picked at random along them.
Every building faces north (-z), stands on y=0 and joins the street at (0, 0, 0)."""
import math

from big import car
from kit import SALT, Build, concrete, rust

GLASS = "gray_stained_glass_pane"


def base(b, x1, z1, x2, z2, floor, deep=5):
    b.fill(x1, -deep, z1, x2, -1, z2, "stone")
    b.fill(x1, 0, z1, x2, 0, z2, floor)
    b.jigsaw(0, 0, 0, "north", "minecraft:empty", name="tnw:house", target="tnw:house", final="gravel")


def shell(b, x1, z1, x2, z2, h, wall, floor=None, inner=None, y=1):
    """Four walls and air inside."""
    for yy in range(y, y + h):
        for x in range(x1, x2 + 1):
            for z in range(z1, z2 + 1):
                if x in (x1, x2) or z in (z1, z2):
                    b.set(x, yy, z, wall)
                else:
                    b.set(x, yy, z, "air")
    if floor:
        b.fill(x1 + 1, y - 1, z1 + 1, x2 - 1, y - 1, z2 - 1, floor)


def door(b, x, y, z, wood="oak", facing="south", opened=False):
    for i, half in enumerate(("lower", "upper")):
        b.set(x, y + i, z, f"{wood}_door[facing={facing},half={half},open={'true' if opened else 'false'}]")


def window(b, x1, y1, z1, x2, y2, z2):
    for x in range(x1, x2 + 1):
        for y in range(y1, y2 + 1):
            for z in range(z1, z2 + 1):
                b.set(x, y, z, GLASS if b.rng.random() < 0.6 else "air")


def gable(b, x1, z1, x2, z2, y, roof, wall, over=1):
    """A pitched roof with the ridge along z, made of whole blocks and stairs."""
    lo, hi, k = x1 - over, x2 + over, 0
    while lo + k <= hi - k:
        for z in range(z1 - over, z2 + over + 1):
            if lo + k == hi - k:
                b.set(lo + k, y + k, z, roof + "_slab[type=bottom]")
            else:
                b.set(lo + k, y + k, z, roof + "_stairs[facing=east]")
                b.set(hi - k, y + k, z, roof + "_stairs[facing=west]")
        for z in (z1, z2):
            for x in range(max(x1, lo + k + 1), min(x2, hi - k - 1) + 1):
                b.set(x, y + k, z, wall)
        k += 1
    return y + k


def bed(b, x, y, z, color, facing="south"):
    dx, dz = {"south": (0, 1), "north": (0, -1), "east": (1, 0), "west": (-1, 0)}[facing]
    b.set(x, y, z, f"{color}_bed[facing={facing},part=foot]")
    b.set(x + dx, y, z + dz, f"{color}_bed[facing={facing},part=head]")


def cottage():
    b = Build(201)
    wall = b.worn("bricks", "bricks", "bricks", "granite", s=4, grit=0.1)
    base(b, -4, 0, 4, 10, SALT)
    b.fill(0, 0, 0, 0, 0, 2, "gravel")
    shell(b, -4, 3, 4, 10, 4, wall, "oak_planks")
    gable(b, -4, 3, 4, 10, 5, "dark_oak", wall, over=0)
    door(b, 0, 1, 3, opened=True)
    window(b, -3, 2, 3, -2, 3, 3)
    window(b, 2, 2, 3, 3, 3, 3)
    window(b, -4, 2, 6, -4, 3, 7)
    b.fill(3, 1, 9, 3, 9, 9, "bricks")
    b.set(3, 1, 9, "campfire[lit=false]")
    b.decay(lambda x, y, z: y < 3 + b.noise(x, 0, z, 3) * 3 + max(0, 9 - math.hypot(x - 5, z - 11)) * -1.0 + (12 if math.hypot(x - 5, z - 11) > 7 else 0) or (x, z) == (3, 9), "bricks")
    bed(b, -3, 1, 8, "red")
    b.set(-3, 1, 5, "oak_stairs[facing=west]")
    b.set(-2, 1, 5, "oak_fence")
    b.set(-2, 2, 5, "oak_pressure_plate")
    b.chest(-1, 1, 9, "north", "home")
    b.set(-3, 3, 9, "cobweb")
    for x in (-4, -3, -2, 2, 3, 4):
        if b.rng.random() < 0.8:
            b.set(x, 1, 0, "oak_fence")
    b.set(2, 1, 1, "dead_bush")
    b.set(2, 0, 1, "coarse_dirt")
    return b


def blue_house():
    b = Build(202)
    wall = b.worn("light_blue_concrete", "light_blue_concrete", "cyan_concrete", "cyan_terracotta", s=4, grit=0.1)
    base(b, -5, 0, 5, 11, SALT)
    b.fill(0, 0, 0, 0, 0, 2, "smooth_stone")
    b.fill(-5, 0, 2, 5, 0, 3, "spruce_planks")
    shell(b, -5, 4, 5, 11, 4, wall, "spruce_planks")
    for x in (-5, -2, 2, 5):
        b.fill(x, 1, 2, x, 3, 2, "spruce_fence")
    b.fill(-5, 4, 2, 5, 4, 3, "spruce_slab[type=top]", chance=0.85)
    for x in (-5, 5):
        for z in (4, 11):
            b.fill(x, 1, z, x, 4, z, "white_concrete")
    gable(b, -5, 4, 5, 11, 5, "deepslate_tile", wall, over=0)
    door(b, 0, 1, 4, "spruce")
    window(b, -4, 2, 4, -2, 3, 4)
    window(b, 2, 2, 4, 4, 3, 4)
    window(b, 5, 2, 7, 5, 3, 8)
    window(b, -5, 2, 7, -5, 3, 8)
    b.decay(lambda x, y, z: not (y > 4 and math.dist((x, y, z), (-3, 7, 9)) < 3.4))
    b.fill(-1, 1, 8, -1, 4, 10, "white_concrete")
    b.set(-1, 1, 8, "air"); b.set(-1, 2, 8, "air")
    bed(b, -4, 1, 9, "light_blue")
    b.chest(4, 1, 10, "west", "home")
    b.set(3, 1, 10, "smoker[facing=north]")
    b.set(2, 1, 10, "cauldron")
    b.set(3, 1, 6, "spruce_fence"); b.set(3, 2, 6, "spruce_pressure_plate")
    b.set(4, 1, 6, "spruce_stairs[facing=east]"); b.set(2, 1, 6, "spruce_stairs[facing=west]")
    b.set(-4, 1, 3, "spruce_stairs[facing=south]")
    b.set(-3, 1, 3, "potted_dead_bush")
    b.ghouls(-3, 1, 6, 1, 2)
    return b


def terrace():
    b = Build(203)
    wall = b.worn("yellow_terracotta", "yellow_terracotta", "yellow_concrete", "terracotta", s=4, grit=0.1)
    base(b, -4, 0, 4, 9, "gravel")
    shell(b, -4, 2, 4, 9, 4, wall, "dark_oak_planks")
    b.fill(-4, 5, 2, 4, 5, 9, "dark_oak_planks")
    shell(b, -4, 2, 4, 9, 4, wall, None, y=6)
    b.fill(-4, 10, 2, 4, 10, 9, "gray_concrete")
    b.fill(-4, 5, 2, 4, 5, 2, "stone_bricks")
    door(b, 0, 1, 2, "dark_oak", opened=True)
    for y in (2, 7):
        window(b, -3, y, 2, -2, y + 1, 2)
        window(b, 2, y, 2, 3, y + 1, 2)
        window(b, -2, y, 9, 2, y + 1, 9)
    for y in range(1, 6):
        b.set(-3, y, 8, "ladder[facing=north]")
    b.set(-3, 5, 8, "ladder[facing=north]")
    b.decay(lambda x, y, z: y < 6 or (x - 4) + (9 - z) * 0.5 + (y - 11) * 0.8 < -4.5 + b.noise(x, y, z, 2) * 1.6 or y == 5, None)
    b.heap(6, 6, 3, 2, wall)
    bed(b, -3, 6, 4, "yellow")
    b.chest(-3, 6, 3, "east", "home")
    b.set(-1, 6, 4, "orange_carpet"); b.set(0, 6, 4, "orange_carpet"); b.set(0, 6, 5, "orange_carpet")
    b.set(3, 1, 8, "bookshelf"); b.set(3, 2, 8, "bookshelf"); b.set(2, 1, 8, "bookshelf")
    b.set(3, 1, 4, "green_wool"); b.set(3, 1, 5, "green_wool")
    b.set(0, 1, 7, "skeleton_skull[rotation=12]")
    return b


def shop():
    b = Build(204)
    wall = b.worn("white_concrete", "white_concrete", "light_gray_concrete", "light_gray_concrete", s=5, grit=0.1)
    base(b, -6, 0, 6, 11, "smooth_stone")
    shell(b, -6, 2, 6, 11, 5, wall, "polished_andesite")
    b.fill(-6, 6, 2, 6, 6, 11, "gray_concrete")
    b.fill(-5, 2, 2, 5, 3, 2, "air")
    window(b, -5, 1, 2, -2, 3, 2)
    window(b, 2, 1, 2, 5, 3, 2)
    b.fill(-1, 1, 2, 1, 3, 2, "air")
    b.fill(-6, 5, 1, 6, 6, 1, "red_concrete")
    for x in range(-6, 7):
        b.set(x, 4, 1, "red_wool" if x % 2 else "white_wool")
    for x, t in ((-3, ("CORNER", "MART")), (3, ("OPEN", "24 HOURS"))):
        b.sign(x, 5, 0, "north", *t, wood="dark_oak", color="white", glow=True)
    for x in (-4, -1, 2):
        for z in (5, 6, 7, 8):
            b.set(x, 1, z, "barrel[facing=up]" if b.rng.random() < 0.3 else "spruce_planks")
            if b.rng.random() < 0.7:
                b.set(x, 2, z, b.rng.choice(["spruce_slab", "red_candle[candles=3]", "lime_candle[candles=2]", "yellow_candle[candles=4]"]))
    b.fill(4, 1, 4, 4, 1, 7, "quartz_block")
    b.set(4, 2, 5, "stone_button[face=floor]")
    b.set(5, 1, 5, "skeleton_skull[rotation=4]")
    b.chest(5, 1, 10, "west", "shop")
    b.set(-5, 1, 10, "barrel[facing=up]", '{id:"minecraft:barrel",LootTable:"tnw:chests/shop"}')
    b.decay(lambda x, y, z: not (y > 3 and math.hypot(x + 4, z - 9) < 3.6 + b.noise(x, y, z, 2)), "gray_concrete")
    b.set(0, 5, 6, "ochre_froglight")
    return b


def fuel_station():
    b = Build(205)
    base(b, -7, 0, 7, 13, b.worn("gray_concrete", "gray_concrete", "black_concrete", s=4, grit=0.1), deep=4)
    red = b.worn("red_concrete", "red_concrete", "red_terracotta", s=4, grit=0.1)
    # canopy, sagging at one corner
    for x in range(-7, 8):
        for z in range(1, 8):
            sag = 0 if x < 3 else -((x - 2) // 2)
            edge = x in (-7, 7) or z in (1, 7)
            b.set(x, 6 + sag, z, red if edge else "white_concrete")
            if edge:
                b.set(x, 7 + sag, z, "white_concrete")
    for x in (-4, 4):
        b.fill(x, 1, 4, x, 6 if x < 0 else 4, 4, "light_gray_concrete")
        for z in (2, 6):
            b.set(x, 0, z, "smooth_stone")
            b.set(x, 1, z, red)
            b.set(x, 2, z, "white_concrete")
            b.set(x, 3, z, "smooth_stone_slab")
            b.set(x + 1, 2, z, "lever[face=wall,facing=east]")
    b.set(-1, 6, 4, "ochre_froglight")
    # kiosk
    shell(b, -4, 9, 4, 13, 3, "white_concrete", "polished_andesite")
    b.fill(-4, 4, 9, 4, 4, 13, red)
    window(b, -3, 2, 9, -2, 2, 9)
    window(b, 2, 2, 9, 3, 2, 9)
    door(b, 0, 1, 9, "spruce", opened=True)
    b.chest(3, 1, 12, "west", "shop")
    b.fill(-3, 1, 11, -2, 1, 11, "quartz_block")
    b.fill(1, 1, 12, 2, 2, 12, "red_concrete")
    # price pole
    b.fill(-7, 1, 9, -7, 8, 9, "gray_concrete")
    b.fill(-7, 9, 8, -7, 12, 10, red)
    b.fill(-7, 10, 9, -7, 11, 9, "white_concrete")
    b.sign(-6, 10, 9, "east", "PETROL", "999.9", "", "SORRY", glow=True)
    car(b, (1, 1, 3), 8, "light_blue_concrete")
    return b


def flats():
    b = Build(206)
    wall = b.worn("light_gray_concrete", "light_gray_concrete", "andesite", "stone", s=6, grit=0.08)
    base(b, -6, 0, 6, 13, "gravel", deep=6)
    F = 5
    for f in range(F):
        y = 1 + f * 5
        shell(b, -6, 2, 6, 13, 4, wall, None, y=y)
        b.fill(-6, y + 4, 2, 6, y + 4, 13, "gray_concrete")
        b.fill(-5, y - 1, 3, 5, y - 1, 12, b.rng.choice(["birch_planks", "spruce_planks", "polished_andesite"]))
        b.fill(0, y, 3, 0, y + 3, 9, "white_concrete")
        b.fill(0, y, 6, 0, y + 1, 6, "air")
        c = ["lime_terracotta", "orange_terracotta", "light_blue_terracotta", "pink_terracotta", "yellow_terracotta"][f]
        for x in (-4, 3):
            window(b, x, y + 1, 2, x + 1, y + 2, 2)
            window(b, x, y + 1, 13, x + 1, y + 2, 13)
            b.fill(x - 1, y, 1, x + 2, y, 1, c)                       # balconies
            b.fill(x - 1, y - 1, 1, x + 2, y - 1, 1, "gray_concrete") if f else None
        for z in (5, 9):
            window(b, -6, y + 1, z, -6, y + 2, z + 1)
            window(b, 6, y + 1, z, 6, y + 2, z + 1)
        b.fill(-5, y, 3, -5, y + 3, 3, c)
        bed(b, -5, y, 6, b.rng.choice(["red", "blue", "green", "orange"]))
        b.set(4, y, 11, "barrel[facing=up]")
        b.set(3, y, 4, "oak_fence"); b.set(3, y + 1, 4, "oak_pressure_plate")
    b.fill(-1, 1, 1, 1, 3, 1, "air")
    b.fill(0, 1, 3, 0, 4, 4, "air")
    door(b, 0, 1, 2, "spruce", opened=True)
    for y in range(1, F * 5 + 1):
        b.set(0, y, 12, "ladder[facing=north]")
        b.set(0, y, 13, wall)
    b.fill(-6, F * 5 + 1, 2, 6, F * 5 + 1, 13, "air")

    def keep(x, y, z):  # the south-east corner has come down
        if x <= 1 and z == 12 or x <= 0 and z == 13:
            return True
        d = (6 - x) * 0.9 + abs(z - 9) * 0.55
        return d > (y - 3) * 0.40 + (b.noise(x, y, z, 2.5) - 0.5) * 3.4
    b.decay(keep, "gray_concrete")
    b.heap(8, 9, 5, 4, wall)
    for f, t in ((1, "home"), (4, "stash")):
        b.chest(-5, 1 + f * 5, 11, "east", t)
    b.ghouls(-3, 6, 9, 2, 3)
    b.sign(-2, 2, 1, "north", "BLOCK C", "", "LIFT OUT OF", "ORDER")
    return b


def chapel():
    b = Build(207)
    wall = b.worn("stone_bricks", "stone_bricks", "cracked_stone_bricks", "mossy_stone_bricks", s=4, grit=0.12)
    base(b, -4, 0, 4, 17, SALT, deep=5)
    b.fill(0, 0, 0, 0, 0, 2, "gravel")
    shell(b, -4, 5, 4, 17, 5, wall, "polished_deepslate")
    gable(b, -4, 5, 4, 17, 6, "deepslate_tile", wall, over=0)
    shell(b, -2, 2, 2, 6, 13, wall, "polished_deepslate")
    for i in range(3):
        b.fill(-2 + i, 14 + i * 2, 2 + i, 2 - i, 15 + i * 2, 6 - i, "deepslate_tiles")
    b.fill(0, 20, 4, 0, 22, 4, "gray_concrete")
    b.fill(-1, 21, 4, 1, 21, 4, "gray_concrete")
    for x, z in ((0, 2), (0, 6), (-2, 4), (2, 4)):
        b.fill(x, 11, z, x, 12, z, "air")
    b.set(0, 13, 4, "chain[axis=y]")
    b.set(0, 12, 4, "bell[attachment=ceiling]")
    door(b, 0, 1, 2, "dark_oak", opened=True)
    b.fill(0, 1, 6, 0, 3, 6, "air")
    colours = ["red", "yellow", "blue", "lime", "purple"]
    for z in (8, 11, 14):
        for x in (-4, 4):
            for y in (2, 3, 4):
                if b.rng.random() < 0.75:
                    b.set(x, y, z, b.rng.choice(colours) + "_stained_glass_pane[north=true,south=true]")
                else:
                    b.set(x, y, z, "air")
    b.set(0, 7, 17, "yellow_stained_glass"); b.fill(-1, 3, 17, 1, 5, 17, "red_stained_glass"); b.set(0, 4, 17, "yellow_stained_glass")
    for z in (8, 10, 12):
        for x in (-3, -2, 2, 3):
            if b.rng.random() < 0.8:
                b.set(x, 1, z, "spruce_stairs[facing=north]")
    b.fill(-1, 1, 15, 1, 1, 15, "polished_deepslate")
    b.set(0, 2, 15, "white_candle[candles=3,lit=true]")
    b.set(-1, 2, 15, "white_candle[candles=2,lit=true]")
    b.chest(2, 1, 16, "north", "home")
    b.book(-2, 1, 15, "north", "Visitors", "Many Hands", [
        "We rang the bell for an hour so people could find us in the fog.\n\nThirty one came.",
        "They say there is a shelter. We are walking there tomorrow.\n\nIf you are late, ring the bell. Somebody might still hear it."])
    b.decay(lambda x, y, z: z < 7 or not (y > 4 and math.dist((x, y, z), (3, 8, 12)) < 3.6 + b.noise(x, y, z, 2)), None)
    for x, z in ((-4, 2), (4, 2), (4, 0), (-4, 0)):   # graves
        b.set(x, 1, z, "mossy_cobblestone_wall")
        b.set(x, 0, z, "coarse_dirt")
    return b


def playground():
    b = Build(208)
    base(b, -6, 0, 6, 11, SALT, deep=3)
    b.ground(0, 6, 5, 4, "coarse_dirt")
    b.fill(-6, 0, 1, 6, 0, 11, b.worn("coarse_dirt", SALT, "sand", s=3), chance=0.9)
    b.jigsaw(0, 0, 0, "north", "minecraft:empty", name="tnw:house", target="tnw:house", final="gravel")
    # swings
    for x in (-5, 1):
        b.fill(x, 1, 8, x, 4, 8, "red_concrete")
    b.fill(-5, 5, 8, 1, 5, 8, "red_concrete")
    for x, n in ((-3, 3), (-1, 2)):
        b.fill(x, 5 - n, 8, x, 4, 8, "chain[axis=y]")
        b.set(x, 4 - n, 8, "oak_trapdoor[facing=north,half=top]")
    # slide
    b.fill(4, 1, 8, 5, 3, 9, "blue_concrete")
    b.fill(4, 4, 8, 5, 4, 9, "light_blue_concrete")
    for y in range(1, 5):
        b.set(4, y, 10, "ladder[facing=south]")
    for i in range(4):
        b.set(4, 4 - i, 7 - i, "yellow_concrete") if i else None
        b.set(5, 4 - i, 7 - i, "yellow_concrete") if i else None
    for x in (4, 5):
        b.set(x, 3, 6, "yellow_concrete"); b.set(x, 4, 7, "yellow_concrete"); b.fill(x, 1, 7, x, 3, 7, "blue_concrete")
        b.set(x, 2, 5, "yellow_concrete"); b.set(x, 1, 4, "yellow_concrete")
    # roundabout, sandpit, bench
    for x in range(-5, -1):
        for z in range(2, 6):
            b.set(x, 1, z, ["red", "yellow", "lime", "light_blue"][(x + z) % 4] + "_carpet")
            b.set(x, 0, z, "smooth_stone")
    b.set(-3, 1, 4, "gray_concrete"); b.set(-3, 2, 4, "iron_bars")
    b.fill(0, 1, 3, 2, 1, 3, "spruce_stairs[facing=south]")
    b.set(1, 1, 5, "creeper_head[rotation=8]")
    for x in range(-6, 7):
        for z in (1, 11):
            if abs(x) > 1 and b.rng.random() < 0.7:
                b.set(x, 1, z, "oak_fence")
    b.set(3, 1, 11, "chest[facing=north]", '{id:"minecraft:chest",LootTable:"tnw:chests/wreck"}')
    return b


def diner():
    b = Build(209)
    base(b, -6, 0, 6, 9, "smooth_stone")
    wall = b.worn("light_blue_concrete", "light_blue_concrete", "cyan_terracotta", s=4, grit=0.1)
    shell(b, -6, 2, 6, 9, 4, wall, "white_concrete")
    for x in range(-5, 6):
        for z in range(3, 9):
            b.set(x, 0, z, "white_concrete" if (x + z) % 2 else "red_concrete")
    b.fill(-6, 5, 1, 6, 5, 9, "white_concrete")
    b.fill(-6, 5, 1, 6, 5, 1, "red_concrete")
    window(b, -5, 2, 2, -2, 3, 2); window(b, 2, 2, 2, 5, 3, 2)
    door(b, 0, 1, 2, "birch", opened=True)
    b.fill(-5, 1, 7, 2, 1, 7, "quartz_block")
    for x in range(-4, 2, 2):
        b.set(x, 1, 6, "red_wool")
    b.fill(-5, 1, 8, -3, 1, 8, "smoker[facing=north]")
    for x in (4,):
        for z in (4, 7):
            b.set(x, 1, z, "birch_fence"); b.set(x, 2, z, "birch_pressure_plate")
            b.set(x, 1, z - 1, "mangrove_stairs[facing=north]"); b.set(x, 1, z + 1, "mangrove_stairs[facing=south]")
    b.set(4, 1, 8, "skeleton_skull[rotation=0]")
    b.set(4, 1, 5, "mangrove_stairs[facing=south]")
    b.chest(1, 1, 8, "north", "shop")
    burger(b, 0, 6, 5, 3)
    b.decay(lambda x, y, z: not (1 < y < 6 and math.hypot(x - 7, z - 9) < 3.8 + b.noise(x, y, z, 2)), "white_concrete")
    b.sign(-3, 5, 0, "north", "ATOMIC", "DINER", wood="dark_oak", color="yellow", glow=True)
    b.sign(3, 5, 0, "north", "TODAY:", "NOTHING", wood="dark_oak", color="yellow", glow=True)
    return b


def burger(b, cx, y, cz, r):
    for dx in range(-r, r + 1):
        for dz in range(-r, r + 1):
            d = math.hypot(dx, dz)
            if d <= r + 0.2:
                b.set(cx + dx, y, cz + dz, "orange_terracotta")
                b.set(cx + dx, y + 1, cz + dz, "brown_concrete")
                if d <= r - 0.1:
                    b.set(cx + dx, y + 2, cz + dz, "red_concrete" if (dx + dz) % 3 == 0 else "lime_concrete")
                b.set(cx + dx, y + 3, cz + dz, "orange_terracotta")
                if d <= r - 0.8:
                    b.set(cx + dx, y + 4, cz + dz, "orange_terracotta" if (dx * 2 + dz) % 3 else "yellow_terracotta")
            if r < d <= r + 0.8 and (dx + dz) % 2:
                b.set(cx + dx, y + 2, cz + dz, "yellow_concrete" if dx % 2 else "lime_concrete")


def square():
    b = Build(210)
    pave = b.worn("stone_bricks", "stone_bricks", "cracked_stone_bricks", "gravel", s=3, grit=0.2)
    road = b.worn("gray_concrete", "gray_concrete", "gray_concrete", "black_concrete", s=5, grit=0.1)
    b.fill(-9, -5, -9, 9, -1, 9, "stone")
    b.fill(-9, 0, -9, 9, 0, 9, road)
    b.fill(-6, 0, -6, 6, 0, 6, pave)
    b.fill(-9, 1, -9, 9, 3, 9, "air")
    # clock tower, stopped at ten past four
    wall = b.worn("bricks", "bricks", "bricks", "granite", s=4, grit=0.1)
    shell(b, -3, -3, 3, 3, 20, wall, "polished_andesite")
    for y in (5, 13):
        b.fill(-3, y, -3, 3, y, 3, "smooth_sandstone")
        b.fill(-2, y, -2, 2, y, 2, "spruce_planks")
    for sx in (-3, 3):
        for sz in (-3, 3):
            b.fill(sx, 1, sz, sx, 21, sz, "smooth_sandstone")
    for i in range(-2, 3):
        for j in range(-2, 3):
            # long hand to the 2, short hand to the 4
            on = (i, j) in {(0, 0), (1, 0), (2, 1), (1, -1)}
            c = "black_concrete" if on else "white_concrete" if (i, j) not in ((-2, -2), (2, -2), (-2, 2), (2, 2)) else "smooth_sandstone"
            b.set(-i, 17 + j, -3, c)
            b.set(i, 17 + j, 3, c)
            b.set(-3, 17 + j, i, c)
            b.set(3, 17 + j, -i, c)
    b.fill(-4, 20, -4, 4, 20, 4, "smooth_sandstone_slab[type=top]", keep=True)
    for k in range(4):
        b.fill(-3 + k, 21 + k * 2, -3 + k, 3 - k, 22 + k * 2, 3 - k, "cyan_terracotta")
    b.set(0, 29, 0, "lightning_rod")
    door(b, 0, 1, -3, "dark_oak", opened=True)
    b.fill(-1, 8, -3, 1, 10, -3, "gray_stained_glass"); b.fill(-1, 8, 3, 1, 10, 3, "gray_stained_glass")
    for y in range(1, 14):
        b.set(2, y, 2, "ladder[facing=north]")
    b.decay(lambda x, y, z: not (y > 19 and math.dist((x, y * 0.8, z), (4, 18.4, 4)) < 4.2), None)
    b.chest(-2, 14, 2, "east", "stash")
    b.set(-2, 14, 0, "gray_carpet"); b.set(-1, 14, 0, "gray_carpet")
    b.ghouls(-1, 6, 0, 2, 3)
    # benches, lamps, a dry tree and the notice board
    for sx in (-6, 6):
        for sz in (-6, 6):
            b.fill(sx, 1, sz, sx, 4, sz, "polished_blackstone_wall")
            b.set(sx, 5, sz, "ochre_froglight" if (sx, sz) != (6, 6) else "gray_stained_glass")
    for z in (-6, 6):
        b.fill(-3, 1, z, -2, 1, z, "spruce_stairs[facing=%s]" % ("south" if z > 0 else "north"))
    b.fill(3, 1, -6, 4, 2, -6, "spruce_planks")
    b.sign(3, 2, -7, "north", "EVACUATION", "BUSES 16:30", "", "BRING ONE BAG", wood="spruce")
    b.sign(4, 2, -7, "north", "MISSING:", "Biscuit, a dog.", "Very good.", "Please call.", wood="spruce")
    for i, (x, z, f) in enumerate(((0, -9, "north"), (0, 9, "south"), (-9, 0, "west"), (9, 0, "east"))):
        b.jigsaw(x, 0, z, f, "tnw:town/streets", final="gray_concrete")
    return b


def street(kind):
    """20 long towards +z, 7 wide, two plots on each side, joins the square at (0, 0, 0)."""
    b = Build(220 + kind)
    road = b.worn("gray_concrete", "gray_concrete", "gray_concrete", "black_concrete", s=5, grit=0.1)
    pave = b.worn("smooth_stone", "stone", "andesite", "gravel", s=3, grit=0.2)
    L = 25
    b.fill(-3, -5, 0, 3, -1, L, "stone")
    b.fill(-2, 0, 0, 2, 0, L, road)
    for z in range(1, L, 4):
        b.fill(0, 0, z, 0, 0, z + 1, "white_concrete")
    b.fill(-3, 0, 0, -3, 0, L, pave); b.fill(3, 0, 0, 3, 0, L, pave)
    b.fill(-3, 1, 0, 3, 4, L, "air")
    b.jigsaw(0, 0, 0, "north", "minecraft:empty", final="gray_concrete")
    b.jigsaw(0, 0, L, "south", "tnw:town/ends", name="tnw:x", target="tnw:end", final="gray_concrete")
    for z in (6, 19):
        for x, f in ((-3, "west"), (3, "east")):
            b.jigsaw(x, 0, z, f, "tnw:town/houses", name="tnw:x", target="tnw:house", final="gravel")
    b.fill(-3, 1, 12, -3, 5, 12, "polished_blackstone_wall")
    b.set(-3, 6, 12, "ochre_froglight" if kind == 0 else "gray_stained_glass")
    if kind == 0:
        car(b, (1, 1, 9), 96, "white_concrete")
        b.set(-1, 1, 20, "cauldron"); b.set(2, 1, 21, "dead_bush"); b.set(2, 0, 21, "coarse_dirt")
    elif kind == 1:
        car(b, (0, 1, 21), 70, "orange_concrete")
        b.fill(-1, 0, 8, 1, 0, 11, "coarse_dirt"); b.fill(-1, 0, 9, 0, 0, 10, "gravel")
        b.set(-2, 1, 3, "barrel[facing=up]")
    else:
        b.fill(-2, 1, 14, 2, 1, 14, "spruce_planks", chance=0.7)
        b.set(-2, 1, 13, "gray_wool"); b.set(1, 1, 13, "brown_wool"); b.set(0, 1, 15, "gray_wool")
        b.set(-1, 1, 17, "campfire[lit=false]")
        b.set(1, 1, 17, "skeleton_skull[rotation=7]")
    return b


def end_bus():
    b = Build(230)
    b.fill(-3, -4, 0, 3, -1, 13, "stone")
    b.fill(-3, 0, 0, 3, 0, 13, b.worn("gray_concrete", "gray_concrete", "coarse_dirt", SALT, s=4))
    b.fill(-3, 1, 0, 3, 5, 13, "air")
    b.jigsaw(0, 0, 0, "north", "minecraft:empty", name="tnw:end", target="tnw:end", final="gray_concrete")
    bus(b, (0, 1, 2), 84)
    return b


def bus(b, at, yaw, burnt=False):
    c = b.worn("yellow_concrete", "yellow_concrete", "yellow_terracotta", "orange_terracotta", s=4, grit=0.1)

    def fn(x, y, z):
        X, Y, Z = round(x), round(y), round(z)
        if not (0 <= X <= 11 and abs(Z) <= 1.4 and 0 <= Y <= 3):
            return None
        if Y == 0:
            return "black_concrete" if X in (2, 9) and abs(Z) == 1 else "gray_concrete"
        if X == 11 and Y == 2:
            return None
        if Y == 2 and X < 11:
            return "air" if Z == 0 and 0 < X < 10 else ("gray_stained_glass" if X % 3 else c(x, y, z))
        if Y == 1:
            return "air" if Z == 0 and 0 < X < 10 else c(x, y, z)
        if Y == 3:
            return c(x, y, z) if X < 10 else None
    b.shape((0, 0, -1, 11, 3, 1), fn, at, yaw=-yaw)


def end_sign():
    b = Build(231)
    b.fill(-3, -4, 0, 3, -1, 6, "stone")
    b.fill(-3, 0, 0, 3, 0, 6, b.worn("gray_concrete", "gray_concrete", "coarse_dirt", SALT, s=4))
    b.fill(-3, 1, 0, 3, 5, 6, "air")
    b.jigsaw(0, 0, 0, "north", "minecraft:empty", name="tnw:end", target="tnw:end", final="gray_concrete")
    for x in (-3, 3):
        b.fill(x, 1, 5, x, 5, 5, "spruce_log")
    b.fill(-3, 4, 5, 3, 6, 5, "spruce_planks")
    b.fill(-2, 5, 5, 2, 5, 5, "white_concrete")
    b.sign(-1, 5, 6, "south", "WELCOME TO", "PLEASANT", glow=True)
    b.sign(1, 5, 6, "south", "Population:", "4,812", "0", glow=True)
    b.sign(0, 5, 4, "north", "COME BACK", "SOON", glow=True)
    for x in (-2, 0, 2):
        b.set(x, 1, 3, "yellow_concrete" if x else "black_concrete")
    return b


HOUSES = {"cottage": (cottage, 3), "blue_house": (blue_house, 3), "terrace": (terrace, 3), "shop": (shop, 2),
          "fuel_station": (fuel_station, 2), "flats": (flats, 2), "chapel": (chapel, 1), "playground": (playground, 1),
          "diner": (diner, 2)}
STREETS = {f"street_{i}": (lambda i=i: street(i), 1) for i in range(3)}
ENDS = {"end_bus": (end_bus, 1), "end_sign": (end_sign, 1)}
