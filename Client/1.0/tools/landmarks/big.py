"""The big landmarks: tall or long enough to show through the fog."""
import math

from kit import SALT, Build, ash, concrete, rust


def cooling_tower():
    b = Build(41)
    H = 46
    wall = b.worn("light_gray_concrete", "light_gray_concrete", "stone", "andesite", "gray_concrete", s=8, grit=0.08)

    def radius(y):
        t = y / H
        return 11.2 + 7.6 * abs(0.74 - t) ** 1.6 * (1.9 if t < 0.74 else 1.6)

    def rim(a):  # a deep bite out of one side, with ragged edges
        d = abs((a - 0.5 + math.pi) % (2 * math.pi) - math.pi)
        bite = max(0, 1 - d / 1.15) ** 0.7 * 33
        return H - bite - b.noise(a * 9, 0, 0, 2.0) * 3
    for y in range(-5, H + 1):
        r = radius(max(y, 0))
        for x in range(-22, 23):
            for z in range(-22, 23):
                d, a = math.hypot(x, z), math.atan2(z, x)
                thick = 1.9 if y < 12 else 1.2
                if not (r - thick < d <= r + 0.3):
                    continue
                if y < 1:
                    b.set(x, y, z, "andesite")
                elif y < 5:  # splayed legs
                    k = (a / (2 * math.pi) * 16) % 1
                    if abs(k - 0.5) < 0.13 + 0.05 * abs(y - 3):
                        b.set(x, y, z, wall)
                elif y <= rim(a):
                    m = b.noise(a * 14, y, 3, 3)
                    if y > 14 and m > 0.9:
                        continue
                    # one long crack
                    if y > 8 and abs(((a + 2.4) * 10) - math.sin(y * 0.6) * 1.6 - y * 0.05) < 0.55:
                        continue
                    band = H - 9 <= y <= H - 5
                    b.set(x, y, z, b.worn("red_terracotta", "red_concrete", "brown_terracotta") if band and int(a / (2 * math.pi) * 16 + 8) % 2 else wall)
    # inside: a glowing pool with a way out to the middle
    for x in range(-14, 15):
        for z in range(-14, 15):
            d = math.hypot(x, z)
            if d < 14.5:
                n = b.noise(x, 0, z, 3.5)
                if d < 11.5 + n * 2:
                    b.set(x, 0, z, "quark:green_corundum" if n > 0.4 else "lime_concrete")
                else:
                    b.set(x, 0, z, "moss_block" if n > 0.5 else "gravel")
                if b.rng.random() < 0.05:
                    b.set(x, 1, z, "quark:green_corundum_cluster[facing=up]" if d < 12 else "moss_carpet")
    # rubble that fell inwards and outwards from the bite
    cx, cz = round(17 * math.cos(0.5)), round(17 * math.sin(0.5))
    b.heap(cx + 4, cz + 2, 8, 5, wall)
    b.heap(6, 4, 5, 3, wall)
    for _ in range(9):
        x, z = cx + b.rng.randint(0, 13), cz + b.rng.randint(-9, 11)
        b.shape((-2, -1, -1, 2, 0, 1), lambda *_: wall(x, 0, z), (x, 1, z), yaw=b.rng.randint(0, 180), pitch=b.rng.randint(-35, 35), over=False)
    # pipes and a platform with the stores
    b.fill(-5, 1, -3, -2, 1, -1, "smooth_stone")
    b.chest(-4, 2, -2, "south", "works")
    b.set(-3, 2, -2, "barrel[facing=up]", '{id:"minecraft:barrel",LootTable:"tnw:chests/wreck"}')
    b.set(-5, 2, -3, "skeleton_skull[rotation=5]")
    b.ghouls(-2, 2, -3, 2, 4)
    for z in (-1, 1):
        b.line((-16, 2, z), (-26, 2, z), rust(b))
        b.line((-26, 2, z), (-26, -2, z), rust(b))
        b.line((-21, 1, z), (-21, -2, z), "gray_concrete")
    b.sign(-19, 2, -8, "west", "UNIT 3", "", "DO NOT", "SWIM", standing=4)
    b.set(-19, 1, -8, "gray_concrete")
    b.set(-19, 0, -8, "gray_concrete")
    return b


def plane():
    b = Build(52)
    white = b.worn("white_concrete", "white_concrete", "white_concrete", "light_gray_concrete", s=5)
    scorch = b.worn("gray_concrete", "black_concrete", "blackstone", s=3)

    def hull(x0, x1, burnt_low, burnt_high, nose=False, tail=False):
        def fn(x, y, z):
            r = 3.4
            cy = 0
            if nose and x < x0 + 6:
                k = (x0 + 6 - x) / 6
                r *= math.sqrt(max(0, 1 - k * k * 0.98))
                cy = -0.9 * k
            if tail and x > x1 - 12:
                k = (x - x1 + 12) / 12
                r *= 1 - 0.72 * k
                cy = 2.0 * k
            d = math.hypot(y - cy, z)
            if d > r + 0.1:
                return None
            if d < r - 1.05 and not (nose and x < x0 + 1.4):
                if -2.3 < y - cy < -1.2 and r > 3:
                    return "gray_concrete"
                return "air"
            if x < x0 + burnt_low + b.noise(0, y, z, 2) * 2 or x > x1 - burnt_high - b.noise(9, y, z, 2) * 3:
                if b.rng.random() < 0.35:
                    return None
                return scorch(x, y, z)
            if nose and x0 + 1.6 < x < x0 + 4 and y - cy > 0.6:
                return "black_stained_glass"
            if -0.2 < y < 0.9 and abs(z) > 2 and round(x) % 2 == 0:
                return "black_stained_glass"
            if -1.4 < y < -0.2 and abs(z) > 2:
                return "red_concrete"
            return white(x, y, z)
        return fn
    # furrow, front to back
    for x in range(-6, 62):
        w = (5 + b.noise(x, 0, 0, 6) * 3) * min(1, (x + 8) / 9)
        for z in range(-9, 16):
            c = 0 if x < 24 else (x - 24) * 0.16
            if abs(z - c) < w:
                b.set(x, 0, z, ash(b))
            elif abs(z - c) < w + 2 and b.rng.random() < 0.55:
                b.set(x, 1, z, SALT)
                b.set(x, 0, z, SALT)
    b.shape((0, -4, -4, 23, 4, 4), hull(0, 23, -9, 1.5, nose=True), (0, 2, 0), yaw=0, pitch=2, roll=-7)
    b.shape((0, -4, -4, 24, 5, 4), hull(0, 24, 1.5, -9, tail=True), (30, 3, 2), yaw=-13, pitch=5, roll=9)

    # wings: the left one still on, the right one torn off and lying behind
    def wing(x, y, z):  # root at z=0, tip at z=20, swept back
        lead = z * 0.55
        chord = 9 - z * 0.3
        if 0 <= z <= 20 and lead <= x <= lead + chord and abs(y - z * 0.06) < 0.62:
            return "light_gray_concrete" if x > lead + chord - 2 else ("red_concrete" if z > 18 else white(x, y, z))
    b.shape((0, -1, 0, 22, 2, 20), wing, (10, 1, 3), pitch=-3, roll=-3, over=False)
    b.shape((0, -1, 0, 22, 2, 17), wing, (33, 1, -11), yaw=128, roll=7, over=False)

    def engine(x, y, z):
        d = math.hypot(y, z)
        if d <= 2.2:
            return ("light_gray_concrete" if x < 0.6 else "white_concrete" if x < 4 else "gray_concrete") if d > 1.4 else ("black_concrete" if x > 0.6 else None) if x < 5.4 else None
    b.shape((0, -2, -2, 5, 2, 2), engine, (12, 2, 14), pitch=0)
    b.shape((0, -2, -2, 5, 2, 2), engine, (24, 2, -12), yaw=50, pitch=18)

    # tail fins, in the back half's own space
    def fin(x, y, z):
        if abs(z) < 0.6 and 2 <= y <= 13 and 14 + (y - 2) * 0.62 <= x <= 23.5 + (y - 2) * 0.12:
            return "red_concrete" if y > 5 else white(x, y, z)
        if abs(y - 2.6) < 0.6 and abs(z) < 8.5 and 18 + abs(z) * 0.5 <= x <= 23.5 + abs(z) * 0.15:
            return white(x, y, z)
    b.shape((14, 1, -9, 26, 13, 9), fin, (30, 3, 2), yaw=-13, pitch=5, roll=9, over=False)
    # cabin seats and luggage
    for x in range(8, 21, 3):
        for z in (-2, 2):
            if b.get(x, 1, z) == "minecraft:air" and b.rng.random() < 0.8:
                b.set(x, 1, z, "mangrove_stairs[facing=east]")
    b.chest(5, 1, 0, "east", "luggage")
    b.book(4, 1, 1, "east", "Flight Log", "First Officer", [
        "16:10. The whole horizon went white. No sound. Every instrument is dead, and the engines with them.",
        "We are gliding. The Captain says the fog looks soft.\n\nThe Captain always was an optimist."])
    b.chest(37, 2, 3, "west", "luggage")
    for x, z in ((26, -3), (28, 6), (25, 3), (34, 9), (27, -7)):
        b.set(x, 1, z, b.rng.choice(["brown_wool", "blue_wool", "barrel[facing=up]", "red_wool"]))
    for x, z in ((25, 0), (27, 1), (29, -2)):
        b.set(x, 0, z, "magma_block")
    b.set(26, 1, -1, "campfire[lit=true,signal_fire=true]")
    b.set(26, 0, -1, "hay_block")
    b.set(22, 1, 7, "skeleton_skull[rotation=9]")
    b.set(31, 1, -4, "skeleton_skull[rotation=2]")
    return b


def ferris_wheel():
    b = Build(63)
    R, cy = 14, 17
    steel = b.worn("brown_terracotta", "orange_terracotta", "terracotta", "gray_concrete", s=4)
    b.ground(0, 0, 13, 8, "cracked_stone_bricks", 0.35)
    b.ground(0, 0, 15, 9, "gravel", 0.7)
    for z in (-1, 1):
        for i in range(360):
            a = math.radians(i)
            if z == 1 and 200 < i < 238:   # a piece of the rim is gone
                continue
            b.set(round(R * math.cos(a)), cy + round(R * math.sin(a)), z, steel)
        for i in range(12):
            a = math.radians(i * 30 + 15)
            if (z, i) in ((1, 7), (-1, 2), (1, 3)):
                continue
            if z == 1:
                b.line((0, cy, 0), ((R - 1) * math.cos(a), cy + (R - 1) * math.sin(a), 0), "gray_concrete")
    for i in range(24):
        a = math.radians(i * 15)
        b.set(round(R * math.cos(a)), cy + round(R * math.sin(a)), 0, steel)
    b.fill(0, cy, -4, 0, cy, 4, "gray_concrete")
    b.fill(-1, cy - 1, -2, 1, cy + 1, -2, "red_terracotta")
    b.fill(-1, cy - 1, 2, 1, cy + 1, 2, "red_terracotta")
    for z in (-4, 4):
        for s in (-1, 1):
            b.line((0, cy, z), (8 * s, -4, z + (1 if z > 0 else -1)), steel)
        b.fill(-5, 5, z, 5, 5, z, "iron_bars", keep=True)

    def cab(x, y, z, broken=False):
        c = b.rng.choice(["yellow_concrete", "yellow_terracotta", "yellow_concrete"])
        b.fill(x - 1, y - 3, z - 1, x + 1, y - 3, z + 1, c)
        for dx, dz in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
            b.set(x + dx, y - 2, z + dz, c)
            b.set(x + dx, y - 1, z + dz, "iron_bars")
        for dx, dz in ((-1, 0), (1, 0), (0, 1), (0, -1)):
            b.set(x + dx, y - 2, z + dz, c if not (broken and dx == 1) else "air")
        b.fill(x - 1, y, z - 1, x + 1, y, z + 1, "yellow_concrete" if c != "yellow_concrete" else "orange_terracotta")
        b.set(x, y - 2, z, "air")
    for i in range(12):
        a = math.radians(i * 30)
        if i in (7, 10):
            continue
        x, y = round((R + 0.5) * math.cos(a)), cy + round((R + 0.5) * math.sin(a))
        cab(x, max(y, 5) if i != 9 else 5, 0, broken=i % 4 == 0)
    # the cabin that came down
    b.shape((-1, -1, -1, 1, 2, 1), lambda x, y, z: "yellow_concrete" if max(abs(x), abs(z)) > 0.6 or abs(y - 0.5) > 1.2 else "air",
            (-12, 1, 7), yaw=30, pitch=30, roll=20)
    # boarding deck and ticket booth
    b.fill(-3, 1, -7, 3, 1, -3, "dark_oak_planks", keep=True)
    b.fill(-3, 1, -8, 3, 1, -8, "dark_oak_stairs[facing=south]")
    b.fill(8, 0, -10, 12, 0, -6, "smooth_stone")
    b.fill(8, 1, -10, 12, 4, -6, "air")
    for x in range(8, 13):
        for z in range(-10, -5):
            if x in (8, 12) or z in (-10, -6):
                b.set(x, 1, z, "red_terracotta")
                if (x in (8, 12) and z in (-10, -6)) or z == -6:
                    b.fill(x, 2, z, x, 3, z, "white_concrete")
            b.set(x, 4, z, "red_terracotta" if (x + z) % 2 else "white_concrete")
    b.fill(10, 1, -6, 10, 2, -6, "air")
    b.set(11, 1, -9, "minecraft:chest[facing=south]", '{id:"minecraft:chest",LootTable:"tnw:chests/wreck"}')
    b.sign(10, 1, -11, "north", "RIDES", "2 COINS", "", "NO REFUNDS")
    b.set(4, 2, -5, "skeleton_skull[rotation=0]")
    b.set(4, 1, -5, "dark_oak_planks")
    for x in range(-14, 15, 2):
        if b.rng.random() < 0.6:
            b.set(x, 1, 10, "iron_bars")
            b.set(x + 1, 1, 10, "iron_bars")
        b.set(x, 0, 10, SALT)
        b.set(x + 1, 0, 10, SALT)
    return b


def ship():
    b = Build(74)
    L, W = 60, 7
    low = b.worn("red_terracotta", "red_terracotta", "brown_terracotta", "orange_terracotta", s=6)
    high = b.worn("cyan_terracotta", "gray_concrete", "cyan_terracotta", "brown_terracotta", s=6)
    deck = b.worn("brown_terracotta", "gray_terracotta", "gray_concrete", s=4)
    boxes = ["red_concrete", "blue_concrete", "green_concrete", "orange_concrete", "light_blue_terracotta", "yellow_terracotta", "lime_terracotta"]

    def half(x):
        w = W
        if x > L - 16:
            w = W * math.sqrt(max(0, 1 - ((x - L + 16) / 16) ** 2))
        elif x < 5:
            w = W - (5 - x) * 0.45
        return w

    def hull(x, y, z):
        flare = 1 - max(0, 3 - y) ** 2 * 0.045
        w = half(x - max(0, y - 6) * 0.25) * flare
        top = 11 if x < L - 12 else 13
        if y > top or w <= 0.2 or abs(z) > w:
            return None
        if 24 < x < 30 + y * 0.3 and z < 0 and 1.5 < y < 9 and b.noise(x, y, 0, 2.5) > 0.25:  # the hole
            return "air" if abs(z) > w - 1.2 else "air"
        edge = abs(z) > w - 1.15 or half(x + 1) * flare < abs(z) + 0.5 or x < 0.6 or y < 0.6
        if edge:
            if y > top - 1 and top == 11 and round(x) % 3 == 0:
                return None
            return low(x, y, z) if y < 5 else ("white_concrete" if 5 <= y < 5.9 else high(x, y, z))
        if abs(y - 10) < 0.55:
            return None if 14 < x < 17 and abs(z) < 2 else deck(x, y, z)
        if y > 10:
            return "air"
        if abs(x - 20) < 0.6 or abs(x - 40) < 0.6:
            return None if abs(z) < 1.2 and y < 4 else "gray_concrete"
        return "air"

    def tower(x, y, z):  # bridge at the stern
        if not (3 <= x <= 12 and abs(z) <= 5):
            return None
        floor = (y - 11) % 4 < 1
        wall = x < 3.8 or x > 11.2 or abs(z) > 4.2
        if y > 23.4:
            return None
        if y > 21 and abs(z) < 7 and wall or floor or wall:
            if wall and not floor and (y - 11) % 4 > 1.6 and (y - 11) % 4 < 3 and (round(x + z) % 3) and y < 23:
                return "black_stained_glass" if y > 19 else None if b._h(round(x), round(y), round(z)) < .15 else "gray_stained_glass"
            if floor and 5 < x < 7 and abs(z) < 1:
                return "air"
            return b.worn("white_concrete", "white_concrete", "white_concrete", "light_gray_concrete", "brown_terracotta", s=6, grit=0.05)(x, y, z)
        return "air"

    def funnel(x, y, z):
        if math.hypot(x - 1.2, z) < 1.9 and 10 < y < 20:
            return "orange_terracotta" if 15 < y < 18 else "black_concrete"

    def cargo(x, y, z):
        i = math.floor((x - 19) / 7)
        k = math.floor((z + 6) / 4)
        if not (0 <= i < 4 and 0 <= k < 3 and 10.6 < y):
            return None
        if (x - 19) % 7 > 6 or (z + 6) % 4 > 3.1:
            return None
        n = math.floor((y - 10.6) / 3)
        if n >= [[2, 1, 2], [1, 2, 0], [2, 1, 1], [0, 1, 2]][i][k]:
            return None
        return boxes[(i * 3 + k * 2 + n * 5) % 7]
    pose = dict(at=(0, -3, 0), yaw=0, pitch=5, roll=13)
    b.shape((0, 0, -8, L, 13, 8), hull, **pose)
    b.shape((0, 10, -8, 13, 24, 8), tower, **pose)
    b.shape((-1, 10, -2, 4, 20, 2), funnel, **pose)
    b.shape((19, 10, -7, 47, 18, 7), cargo, **pose)
    b.shape((50, 11, -1, 51, 22, 1), lambda x, y, z: "white_concrete" if abs(z) < 0.5 and x < 50.6 else None, **pose)
    b.shape((50, 17, -4, 51, 18, 4), lambda x, y, z: "white_concrete" if y < 17.6 and x < 50.6 else None, **pose)

    # containers that slid off, one burst open
    def box(c, open_end=False):
        def fn(x, y, z):
            inside = 0.6 < x < 6.4 and 0.5 < y < 2.4 and 0.5 < z < 2.4
            if inside or (open_end and x > 5.6 and 0.5 < y < 2.4):
                return "air"
            return c
        return fn
    b.shape((0, 0, 0, 6, 2, 2), box("orange_concrete", True), (26, 1, 13), yaw=20)
    b.shape((0, 0, 0, 6, 2, 2), box("blue_concrete"), (37, 1, 15), yaw=-35, pitch=14)
    b.shape((0, 0, 0, 6, 2, 2), box("green_concrete"), (18, 1, 18), yaw=70)
    b.chest(28, 2, 13, "east", "cargo")
    # crates and the way in through the hole
    b.heap(28, -11, 6, 2, b.worn(SALT, SALT, "gravel"))
    for x in range(22, 38):
        for z in range(-5, 6):
            if b.get(x, 1, z) == "minecraft:air" and b.get(x, 0, z) == "minecraft:air":
                b.set(x, 0, z, "gravel")
    b.set(33, 1, 1, "barrel[facing=up]", '{id:"minecraft:barrel",LootTable:"tnw:chests/cargo"}')
    b.set(34, 1, 1, "barrel[facing=up]")
    b.set(34, 1, 2, "barrel[facing=up]", '{id:"minecraft:barrel",LootTable:"tnw:chests/wreck"}')
    b.ghouls(30, 1, 3)
    return b


def highway():
    b = Build(85)
    con = concrete(b)
    road = b.worn("gray_concrete", "gray_concrete", "black_concrete", "cyan_terracotta", s=5)
    T = 13

    def deck(x, y, z):
        if abs(z) > 5.5:
            return None
        if y < -0.6:
            return con(x, y, z) if abs(z) < 4.6 else None
        if y < 0.5:
            if abs(z) > 4.5:
                return con(x, y, z)
            if abs(z) < 0.5 and round(x) % 5 < 3:
                return "white_concrete"
            return road(x, y, z)
        if abs(z) > 4.5 and y < 1.5 and b.noise(x, 0, z, 4) > 0.3:
            return con(x, y, z)
        return None

    def ragged(lo, hi):
        def fn(x, y, z):
            if x < lo + b.noise(0, 0, z, 2) * 3 or x > hi - b.noise(5, 0, z, 2) * 3:
                return "iron_bars" if y < -0.6 and b.rng.random() < 0.4 and abs(z) < 5 else None
            return deck(x, y, z)
        return fn
    b.shape((0, -1, -6, 25, 1, 6), ragged(0, 25), (0, T, 0))
    b.shape((36, -1, -6, 62, 1, 6), ragged(36, 62), (0, T, 0))
    b.shape((0, -1, -6, 15, 1, 6), ragged(0, 15), (24, T - 2, 0), pitch=-48, roll=4)   # the fallen slab, a ramp up
    for x in (6, 19, 43, 56):
        for z in (-3, 3):
            b.fill(x - 1, -8, z - 1, x, T - 2, z, con)
        b.fill(x - 1, T - 3, -5, x, T - 2, 5, con)
    b.fill(31, -8, -4, 32, 3, -3, con)
    b.heap(33, 2, 6, 3, con)
    for x, lit in ((3, 1), (15, 0), (41, 0), (52, 1)):  # street lights
        h = 7 if x != 41 else 3
        b.fill(x, T + 1, -5, x, T + h, -5, "gray_concrete" if h == 3 else "iron_bars")
        if h == 7:
            b.fill(x, T + 7, -5, x, T + 7, -3, "gray_concrete")
            b.set(x, T + 6, -3, "ochre_froglight" if lit else "gray_stained_glass")
    # overhead sign
    b.fill(47, T + 1, -5, 47, T + 7, -5, "gray_concrete")
    b.fill(47, T + 1, 5, 47, T + 7, 5, "gray_concrete")
    b.fill(47, T + 7, -5, 47, T + 7, 5, "gray_concrete")
    b.fill(46, T + 5, -4, 46, T + 8, 3, "green_concrete")
    for z, y, t in ((-3, 7, ("EXIT 17",)), (0, 7, ("CITY", "CLOSED")), (0, 6, ("MINE", "KEEP OUT")), (-3, 6, ("BEACH", "2 KM"))):
        b.sign(45, T + y, z, "west", *t, color="white", glow=True, wood="dark_oak")
    car(b, (3, T + 1, 2), 5, "red_concrete")
    car(b, (13, T + 1, -2), -14, "blue_concrete")
    car(b, (38, T + 1, 2), 0, "yellow_concrete")
    car(b, (50, T + 1, -2), 24, "white_concrete")
    car(b, (54, T + 1, 3), 176, "light_gray_concrete")
    car(b, (27, 1, 8), 40, "green_concrete", roll=180)
    b.chest(16, T + 1, 3, "north", "wreck")
    b.set(17, T + 1, 3, "skeleton_skull[rotation=8]")
    b.set(15, T + 1, 3, "campfire[lit=false]")
    b.set(15, T + 1, 4, "gray_wool")
    b.set(16, T + 1, 4, "gray_wool")
    return b


def car(b, at, yaw, color, roll=0, pitch=0):
    """7 long, 3 wide, 3 high, nose at +x."""
    burnt = b.rng.random() < 0.4

    def fn(x, y, z):
        if roll == 180:
            y, z = 2 - y, z
        if not (0 <= x <= 6.4 and abs(z) <= 1.4 and -0.4 <= y <= 2.4):
            return None
        X, Y, Z = round(x), round(y), round(z)
        if Y == 0:
            return "black_concrete" if X in (1, 5) and abs(Z) == 1 else ("gray_concrete" if abs(Z) < 1 else color)
        if Y == 1:
            if 2 <= X <= 4 and Z == 0:
                return "air"
            if X == 6:
                return "light_gray_concrete" if Z == 0 else "white_stained_glass"
            return "gray_concrete" if burnt and X > 3 else color
        if 1 <= X <= 4:
            return color if Z == 0 and 2 <= X <= 3 else "gray_stained_glass" if not burnt or X < 3 else None
    b.shape((0, 0, -2, 7, 3, 2), fn, at, yaw=yaw, pitch=pitch, over=roll == 0)


def pylons():
    b = Build(96)
    steel = b.worn("light_gray_concrete", "gray_concrete", "gray_concrete", "brown_terracotta", s=5, grit=0.08)

    def tower(x, y, z, H=33):
        X, Y, Z = round(x), round(y), round(z)
        w = 4 if Y < 9 else 3 if Y < 16 else 2 if Y < 21 else 1
        base = {4: 0, 3: 9, 2: 16, 1: 21}[w]
        if Y in (21, 26, 31) and abs(Z) <= (0 if abs(X) > 3 else 1) and abs(X) <= (9 if Y == 26 else 7):
            return steel(x, y, z)
        if Y in (22, 27, 32) and Z == 0 and 1 < abs(X) <= 5:
            return "iron_bars"
        if Y > H or max(abs(X), abs(Z)) != w:
            return "gray_concrete" if (X, Z) == (0, 0) and 20 < Y <= H + 2 else None
        if abs(X) == w and abs(Z) == w:
            return steel(x, y, z) if Y < H else None
        t = Y - base - w                                    # crossed braces on every side
        if w > 1 and Y >= 0 and t in ((Z, -Z) if abs(X) == w else (X, -X)):
            return steel(x, y, z)
        return None
    b.shape((-9, -7, -4, 9, 35, 4), tower, (0, 0, 0), yaw=90)
    b.shape((-9, 5, -4, 9, 35, 4), tower, (36, 0, 3), yaw=100, roll=76)
    for x, z in ((32, -1), (32, 7), (40, -1), (40, 7)):
        b.fill(x, -4, z, x, 2 + (x + z) % 3, z, steel)
    for y, w in ((21, 7), (26, 9), (31, 7)):                # insulators and torn cables
        for s in (-1, 1):
            b.fill(0, y - 2, w * s, 0, y - 1, w * s, "white_concrete")
            b.fill(0, y - 3 - b.rng.randint(5, 13), w * s, 0, y - 3, w * s, "chain[axis=y]")
    b.ground(0, 0, 7, 7, "gravel", 0.6)
    b.ground(38, 4, 12, 9, ash(b), 0.8)
    b.fill(-5, 1, 0, -5, 2, 0, "yellow_concrete")
    b.sign(-6, 2, 0, "west", "DANGER", "OF DEATH", "", "(expired)", color="red")
    b.chest(30, 1, 11, "west", "wreck")
    b.set(30, 1, 12, "skeleton_skull[rotation=4]")
    return b


def water_tower():
    b = Build(107)
    leg = rust(b)
    tank = b.worn("yellow_concrete", "yellow_concrete", "yellow_terracotta", "orange_terracotta", "brown_terracotta", s=4)
    top = 17
    for sx in (-1, 1):
        for sz in (-1, 1):
            b.line((6 * sx, -5, 6 * sz), (4 * sx, top, 4 * sz), leg)
    for y in (5, 11):
        w = 5
        for i in range(-w, w + 1):
            for x, z in ((i, -w), (i, w), (-w, i), (w, i)):
                b.set(x, y, z, "iron_bars" if abs(i) < w - 0 and b.get(x, y, z) is None else leg)
    for x in range(-8, 9):
        for z in range(-8, 9):
            d = math.hypot(x, z)
            if d <= 7.6:
                b.set(x, top, z, "spruce_planks" if d > 6 else leg)
            if 6.7 < d <= 7.6 and b.noise(x, 0, z, 3) > 0.32:
                b.set(x, top + 1, z, "iron_bars")
            for y in range(top + 1, top + 10):
                if d <= 6.2:
                    b.set(x, y, z, tank if d > 5.1 or y in (top + 1, top + 9) else "air")
            for k in range(6):
                if d <= 6.6 - k * 1.25 and (d > 5.0 - k * 1.25):
                    b.set(x, top + 10 + k // 2 + k % 2 * 0, z, leg)
    b.set(0, top + 13, 0, "lightning_rod")
    # a painted smile, on the side that faces north
    face = {(-2, 8), (2, 8), (-2, 7), (2, 7), (-3, 5), (3, 5), (-2, 4), (2, 4), (-1, 3), (0, 3), (1, 3)}
    for x, y in face:
        for z in range(-7, -3):
            c = b.get(x, top + y, z)
            if c and "air" not in c:
                b.set(x, top + y, z, "black_concrete")
                break
    # leak: a hole with green water stains below it
    for y in range(top + 1, top + 5):
        b.set(6, y, 1, "air")
    b.set(5, top + 1, 1, "lime_stained_glass")
    b.fill(7, top + 1, 1, 7, top + 1, 1, "air")
    b.ground(9, 1, 4, 4, "moss_block", 0.9)
    b.ground(9, 1, 2, 2, "lime_concrete", 1)
    for x, z in ((8, 3), (11, 0), (9, -1), (6, 3)):
        b.set(x, 1, z, "moss_carpet")
    for y in range(1, top + 1):  # ladder up the pipe
        b.set(0, y, 0, leg)
        b.set(0, y, -1, "ladder[facing=north]")
    b.set(0, top, -1, "ladder[facing=north]")
    b.fill(0, top + 1, -5, 0, top + 2, -5, "air")
    b.fill(0, top + 1, -6, 0, top + 2, -6, "air")
    b.fill(-1, top + 1, -4, 1, top + 1, 0, "spruce_planks")
    b.set(0, top + 1, -1, "ladder[facing=north]")
    b.set(0, top + 1, 0, leg)
    b.set(0, 0, 0, leg)
    b.chest(-3, top + 2, 1, "east", "stash")
    b.book(-3, top + 2, -1, "east", "House Rules", "Somebody Upstairs", [
        "1. Pull the ladder up at night.\n2. No fires.\n3. The smile stays. I repaint it every spring.",
        "4. If I am not here, the food is yours. Say thank you to the smile."])
    b.set(2, top + 2, 3, "orange_wool")
    b.set(1, top + 2, 3, "orange_wool")
    b.set(0, top + 2, 3, "white_wool")
    b.set(3, top + 2, -2, "lantern")
    return b


BIG = {"cooling_tower": cooling_tower, "plane": plane, "ferris_wheel": ferris_wheel, "ship": ship,
       "highway": highway, "pylons": pylons, "water_tower": water_tower}
