"""Building kit for the landmarks and ruins: a sparse block grid, smooth weathering and tilted shapes."""
import json
import math
import random
from pathlib import Path

import nbtlib
from nbtlib import Byte, Compound, Double, File, Int, List, String

DATA = Path(__file__).resolve().parents[2] / "overrides/kubejs/data/tnw"
DATA_VERSION = 3465  # Minecraft 1.20.1


def full(name):
    return name if ":" in name else "minecraft:" + name


class Build:
    """Cells that are never set keep the world's own terrain. y=0 is the top layer of the ground."""

    def __init__(self, seed):
        self.cells = {}
        self.entities = []
        self.rng = random.Random(seed)
        self.seed = seed

    # --- weathering -----------------------------------------------------------------------------
    def _h(self, x, y, z):
        n = (x * 374761393 + y * 668265263 + z * 1274126177 + self.seed * 144269) & 0xFFFFFFFF
        n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
        return ((n ^ (n >> 16)) & 0xFFFF) / 65535

    def noise(self, x, y, z, s=4.0):
        x, y, z = x / s, y / s, z / s
        i, j, k = math.floor(x), math.floor(y), math.floor(z)
        f = [t * t * (3 - 2 * t) for t in (x - i, y - j, z - k)]
        v = 0
        for a in (0, 1):
            for b in (0, 1):
                for c in (0, 1):
                    w = (f[0] if a else 1 - f[0]) * (f[1] if b else 1 - f[1]) * (f[2] if c else 1 - f[2])
                    v += w * self._h(i + a, j + b, k + c)
        return v

    def worn(self, *shades, s=4.0, grit=0.18):
        """Shades from common to rare, in soft patches instead of a checkerboard."""
        def pick(x, y, z):
            v = self.noise(x, y, z, s) + (self.rng.random() - 0.5) * grit
            v = max(0.0, min(0.999, (v - 0.22) / 0.56))
            return shades[int(len(shades) * v ** 1.5)]
        return pick

    # --- placing --------------------------------------------------------------------------------
    def set(self, x, y, z, block, tag=None):
        x, y, z = int(x), int(y), int(z)
        if callable(block):
            block = block(x, y, z)
        if block is None:
            return
        self.cells[x, y, z] = (full(block), tag)

    def get(self, x, y, z):
        c = self.cells.get((x, y, z))
        return c and c[0]

    def fill(self, x1, y1, z1, x2, y2, z2, block, keep=False, chance=1.0):
        for x in range(min(x1, x2), max(x1, x2) + 1):
            for y in range(min(y1, y2), max(y1, y2) + 1):
                for z in range(min(z1, z2), max(z1, z2) + 1):
                    if keep and (x, y, z) in self.cells:
                        continue
                    if chance < 1 and self.rng.random() > chance:
                        continue
                    self.set(x, y, z, block)

    def cut(self, x1, y1, z1, x2, y2, z2):
        for x in range(x1, x2 + 1):
            for y in range(y1, y2 + 1):
                for z in range(z1, z2 + 1):
                    self.cells.pop((x, y, z), None)

    def line(self, a, b, block, r=0):
        n = max(1, int(max(abs(p - q) for p, q in zip(a, b)) * 2))
        for i in range(n + 1):
            x, y, z = (p + (q - p) * i / n for p, q in zip(a, b))
            for dx in range(-r, r + 1):
                for dz in range(-r, r + 1):
                    self.set(round(x) + dx, round(y), round(z) + dz, block)

    def shape(self, size, fn, at=(0, 0, 0), yaw=0, pitch=0, roll=0, over=True):
        """fn(x, y, z) -> block or None in the shape's own space, then turned and moved to `at`.
        size is (x1, y1, z1, x2, y2, z2) in the shape's own space."""
        cy, sy = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
        cp, sp = math.cos(math.radians(pitch)), math.sin(math.radians(pitch))
        cr, sr = math.cos(math.radians(roll)), math.sin(math.radians(roll))

        def out(x, y, z):
            y, z = y * cr - z * sr, y * sr + z * cr
            x, y = x * cp - y * sp, x * sp + y * cp
            return x * cy + z * sy, y, -x * sy + z * cy

        def back(x, y, z):
            x, z = x * cy - z * sy, x * sy + z * cy
            x, y = x * cp + y * sp, -x * sp + y * cp
            return x, y * cr + z * sr, -y * sr + z * cr
        c = [out(x, y, z) for x in size[::3] for y in size[1::3] for z in size[2::3]]
        lo = [math.floor(min(p[i] for p in c)) - 1 for i in range(3)]
        hi = [math.ceil(max(p[i] for p in c)) + 1 for i in range(3)]
        for x in range(lo[0], hi[0] + 1):
            for y in range(lo[1], hi[1] + 1):
                for z in range(lo[2], hi[2] + 1):
                    p = back(x, y, z)
                    if not all(size[i] - 0.5 <= p[i] <= size[i + 3] + 0.5 for i in range(3)):
                        continue
                    block = fn(*p)
                    q = (x + at[0], y + at[1], z + at[2])
                    if block and (over or q not in self.cells):
                        self.set(*q, block)

    def heap(self, cx, cz, r, h, block, flat=1.0):
        """A rubble pile."""
        for x in range(cx - r - 1, cx + r + 2):
            for z in range(cz - r - 1, cz + r + 2):
                d = math.hypot(x - cx, (z - cz) * flat) / r
                top = h * (1 - d) + (self.noise(x, 7, z, 2.2) - 0.5) * h * 0.9
                for y in range(0, max(0, round(top)) + 1):
                    if d < 1.05 and (y > 0 or top > 0.2) and (x, y, z) not in self.cells:
                        self.set(x, y, z, block)

    def ground(self, cx, cz, rx, rz, block, chance=1.0, edge=0.35, y=0):
        """Repaint the ground in a ragged oval."""
        for x in range(cx - rx - 2, cx + rx + 3):
            for z in range(cz - rz - 2, cz + rz + 3):
                d = math.hypot((x - cx) / rx, (z - cz) / rz) + (self.noise(x, 3, z, 3) - 0.5) * edge * 2
                if d < 1 and self.rng.random() < chance and (x, y, z) not in self.cells:
                    self.set(x, y, z, block)

    def clear(self, x1, y1, z1, x2, y2, z2):
        self.fill(x1, y1, z1, x2, y2, z2, "air", keep=True)

    # --- things ---------------------------------------------------------------------------------
    def chest(self, x, y, z, facing, table, kind="chest"):
        st = f"minecraft:{kind}[facing={facing}]"
        self.set(x, y, z, st, f'{{id:"minecraft:{kind}",LootTable:"tnw:chests/{table}"}}')

    def ghouls(self, x, y, z, count=2, cap=4):
        entity = ('{entity:{id:"nuclearcraft:feral_ghoul"},'
                  "custom_spawn_rules:{block_light_limit:{min_inclusive:0,max_inclusive:15},"
                  "sky_light_limit:{min_inclusive:0,max_inclusive:15}}}")
        self.set(x, y, z, "minecraft:spawner",
                 '{id:"minecraft:mob_spawner",Delay:40s,MinSpawnDelay:400s,MaxSpawnDelay:800s,'
                 f"SpawnCount:{count}s,MaxNearbyEntities:{cap}s,RequiredPlayerRange:12s,SpawnRange:3s,"
                 f"SpawnData:{entity},SpawnPotentials:[{{weight:1,data:{entity}}}]}}")

    def sign(self, x, y, z, facing, *lines, wood="oak", color="black", glow=False, standing=None):
        msgs = ",".join("'" + json.dumps({"text": t}).replace("\\", "\\\\").replace("'", "\\'") + "'" for t in (list(lines) + [""] * 4)[:4])
        block = f"{wood}_sign[rotation={standing}]" if standing is not None else f"{wood}_wall_sign[facing={facing}]"
        self.set(x, y, z, block, '{id:"minecraft:sign",front_text:{messages:[%s],color:"%s",has_glowing_text:%db},is_waxed:1b}'
                 % (msgs, color, glow))

    def book(self, x, y, z, facing, title, author, pages):
        self.set(x, y, z, f"minecraft:lectern[facing={facing},has_book=true]", Compound({
            "id": String("minecraft:lectern"), "Page": Int(0),
            "Book": Compound({"id": String("minecraft:written_book"), "Count": Byte(1), "tag": Compound({
                "title": String(title), "author": String(author), "resolved": Byte(1),
                "pages": List[String]([String(json.dumps({"text": p})) for p in pages])})})}))

    def link(self):
        """Give bars, panes and fences the right connections to their neighbours."""
        side = {"north": (0, 0, -1), "south": (0, 0, 1), "west": (-1, 0, 0), "east": (1, 0, 0)}
        thin = ("_bars", "_pane", "_fence")
        soft = ("air", "carpet", "sign", "lantern", "chain", "ladder", "torch", "slab", "stairs", "skull", "leaves", "chest",
                "button", "cobweb", "campfire", "bush", "door", "bed", "rod", "cauldron", "barrel_", "lectern", "vine", "cluster",
                "grass", "flower", "shroom", "branch", "anvil", "hopper", "head", "candle", "pressure", "pot", "sapling", "rail")
        for (x, y, z), (b, t) in list(self.cells.items()):
            if "[" in b or not b.endswith(thin):
                continue
            on = []
            for s, (dx, dy, dz) in side.items():
                n = self.get(x + dx, y, z + dz)
                if n and (n.split("[")[0].endswith(thin) or not any(w in n for w in soft)):
                    on.append(s + "=true")
            if not on and b.endswith("_bars"):
                on = ["east=true", "west=true", "north=true", "south=true"]
            if on:
                self.cells[x, y, z] = (f"{b}[{','.join(on)}]", t)

    def decay(self, keep, rubble=None, floor=1):
        """Break away every cell above ground where keep(x, y, z) is false. Some of it lands as rubble."""
        for (x, y, z) in [c for c in self.cells if c[1] >= floor]:
            if not keep(x, y, z):
                self.cells.pop((x, y, z))
        if rubble:
            for (x, y, z) in [c for c in self.cells if c[1] == floor - 1]:
                if not self.cells.get((x, floor, z)) and not keep(x, floor + 3, z) and self.noise(x, 50, z, 2) > 0.55:
                    self.set(x, floor, z, rubble)
                    if self.noise(x, 50, z, 2) > 0.75:
                        self.set(x, floor + 1, z, rubble)

    def jigsaw(self, x, y, z, facing, pool, name="tnw:street", target="tnw:street", final="structure_void"):
        self.set(x, y, z, f"minecraft:jigsaw[orientation={facing}_up]",
                 f'{{id:"minecraft:jigsaw",name:"{name}",target:"{target}",pool:"{pool}",'
                 f'final_state:"{full(final)}",joint:"aligned"}}')

    def save(self, name):
        self.link()
        cells = self.cells
        xs, ys, zs = zip(*cells)
        lo = min(xs), min(ys), min(zs)
        size = [max(a) - m + 1 for a, m in zip((xs, ys, zs), lo)]
        palette, states, blocks = {}, [], []
        for (x, y, z), (block, tag) in sorted(cells.items(), key=lambda c: (c[0][1], c[0][2], c[0][0])):
            if block not in palette:
                palette[block] = len(states)
                base, _, props = block.partition("[")
                state = Compound({"Name": String(base)})
                if props:
                    state["Properties"] = Compound({k: String(v) for k, v in (p.split("=") for p in props[:-1].split(","))})
                states.append(state)
            entry = Compound({"pos": List[Int]([Int(x - lo[0]), Int(y - lo[1]), Int(z - lo[2])]), "state": Int(palette[block])})
            if tag is not None:
                entry["nbt"] = nbtlib.parse_nbt(tag) if isinstance(tag, str) else tag
            blocks.append(entry)
        entities = [Compound({
            "pos": List[Double]([Double(x - lo[0]), Double(y - lo[1]), Double(z - lo[2])]),
            "blockPos": List[Int]([Int(int(x) - lo[0]), Int(int(y) - lo[1]), Int(int(z) - lo[2])]),
            "nbt": nbtlib.parse_nbt(tag)}) for x, y, z, tag in self.entities]
        path = DATA / f"structures/{name}.nbt"
        path.parent.mkdir(parents=True, exist_ok=True)
        File({"DataVersion": Int(DATA_VERSION), "size": List[Int]([Int(s) for s in size]),
              "palette": List[Compound](states), "blocks": List[Compound](blocks),
              "entities": List[Compound](entities)}, gzipped=True).save(path)
        return lo[1], size


def rust(b):
    return b.worn("brown_terracotta", "orange_terracotta", "gray_concrete", "terracotta", s=3)


def concrete(b, s=5):
    return b.worn("light_gray_concrete", "light_gray_concrete", "andesite", "stone", "gray_concrete", s=s + 1, grit=0.08)


def ash(b):
    return b.worn("coarse_dirt", "coarse_dirt", "gray_concrete_powder", "black_concrete_powder", s=5, grit=0.25)


SALT = "biomesoplenty:dried_salt"
