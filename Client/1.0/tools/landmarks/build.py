"""Build the landmarks, the dead town, the small ruins and the coloured ground of the surface.

Usage: pip install nbtlib, then python tools/landmarks/build.py
Writes to overrides/kubejs/data/tnw/. The older 22 ruins in ruins.json are kept as they are.
Leave a build out of the pack by adding its name to SKIP.
"""
import json

from big import BIG
from kit import DATA
from small import SMALL
from town import ENDS, HOUSES, STREETS, square

SKIP = set()
WASTELAND = ["biomesoplenty:wasteland"]
WEIGHTS = {"cooling_tower": 2, "plane": 2, "ferris_wheel": 2, "ship": 2, "highway": 3, "pylons": 3, "water_tower": 3, "town": 4}
KEEP_AWAY = 3  # chunks between a landmark and a story place or small ruin


def write(path, value):
    path = DATA / path
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, indent=2) + "\n")


def pool(name, elements):
    write(f"worldgen/template_pool/{name}.json", {"name": f"tnw:{name}", "fallback": "minecraft:empty", "elements": [
        {"weight": w, "element": {"element_type": "minecraft:single_pool_element", "location": f"tnw:{loc}",
                                  "projection": "rigid", "processors": "tnw:keep_water"}} for loc, w in elements]})


DEEP = {"dud_bomb", "hatch"}  # dug into the ground on purpose


def made(make, name=None):
    """Nothing below y=0: the game shapes the ground to the lowest layer of a piece, so a footing would leave a pit."""
    b = make()
    if name not in DEEP:
        b.cells = {k: v for k, v in b.cells.items() if k[1] >= 0}
    return b


def structure(name, start, lowest, size=1, adapt="beard_thin"):
    write(f"worldgen/structure/{name}.json", {
        "type": "minecraft:jigsaw", "biomes": WASTELAND, "step": "surface_structures", "spawn_overrides": {},
        "terrain_adaptation": adapt, "start_pool": f"tnw:{start}", "size": size,
        "start_height": {"absolute": lowest}, "project_start_to_heightmap": "OCEAN_FLOOR_WG",
        "max_distance_from_center": 80, "use_expansion_hack": False})


# air inside a build turns into water where the build stands in a lake or in the sea
write("worldgen/processor_list/keep_water.json", {"processors": [{"processor_type": "minecraft:rule", "rules": [{
    "input_predicate": {"predicate_type": "minecraft:block_match", "block": "minecraft:air"},
    "location_predicate": {"predicate_type": "minecraft:block_match", "block": "minecraft:water"},
    "output_state": {"Name": "minecraft:water", "Properties": {"level": "0"}}}]}]})

entries = []
for name, make in BIG.items():
    if name in SKIP:
        continue
    lowest, size = made(make).save(f"landmarks/{name}")
    pool(f"landmarks/{name}", [(f"landmarks/{name}", 1)])
    structure(f"landmarks/{name}", f"landmarks/{name}", lowest)
    entries.append({"structure": f"tnw:landmarks/{name}", "weight": WEIGHTS[name]})
if "town" not in SKIP:
    lowest, _ = made(square).save("town/square")
    pool("town/square", [("town/square", 1)])
    for group, builds in (("houses", HOUSES), ("streets", STREETS), ("ends", ENDS)):
        for name, (make, _) in builds.items():
            if name not in SKIP:
                made(make).save(f"town/{name}")
        pool(f"town/{group}", [(f"town/{n}", w) for n, (_, w) in builds.items() if n not in SKIP])
    structure("landmarks/town", "town/square", lowest, size=3, adapt="beard_box")
    entries.append({"structure": "tnw:landmarks/town", "weight": WEIGHTS["town"]})
write("worldgen/structure_set/landmarks.json", {"structures": entries, "placement": {
    "type": "minecraft:random_spread", "spacing": 36, "separation": 14, "salt": 751104106}})
for name in ("ruins", "story_relay", "story_shelter", "story_silo"):
    path = DATA / f"worldgen/structure_set/{name}.json"
    value = json.loads(path.read_text())
    value["placement"]["exclusion_zone"] = {"other_set": "tnw:landmarks", "chunk_count": KEEP_AWAY}
    write(f"worldgen/structure_set/{name}.json", value)

# small ruins: the ones dug into the ground need their own start height, so they are structures of their own
path = DATA / "worldgen/template_pool/ruins.json"
ruins = json.loads(path.read_text())
ruins["elements"] = [e for e in ruins["elements"] if e["element"]["location"].split("/")[-1] not in SMALL]
deep = {}
for name, (make, weight) in SMALL.items():
    if name in SKIP:
        continue
    lowest, _ = made(make, name).save(f"ruins/{name}")
    if lowest == 0:
        ruins["elements"].append({"weight": weight, "element": {
            "element_type": "minecraft:single_pool_element", "location": f"tnw:ruins/{name}",
            "processors": "tnw:dry_land_only", "projection": "rigid"}})
    else:
        deep.setdefault(lowest, []).append((name, weight))
write("worldgen/template_pool/ruins.json", ruins)
total = sum(e["weight"] for e in ruins["elements"])
sets = [{"structure": "tnw:ruins", "weight": total}]
for lowest, items in deep.items():
    n = f"ruins_{-lowest}"
    write(f"worldgen/template_pool/{n}.json", {"name": f"tnw:{n}", "fallback": "minecraft:empty", "elements": [
        {"weight": w, "element": {"element_type": "minecraft:single_pool_element", "location": f"tnw:ruins/{i}",
                                  "processors": "tnw:dry_land_only", "projection": "rigid"}} for i, w in items]})
    structure(n, n, lowest, adapt="none")
    sets.append({"structure": f"tnw:{n}", "weight": sum(w for _, w in items)})
value = json.loads((DATA / "worldgen/structure_set/ruins.json").read_text())
value["structures"] = sets
value["placement"].update(spacing=15, separation=7)
write("worldgen/structure_set/ruins.json", value)


# --- coloured ground --------------------------------------------------------------------------------------
def state(block, **props):
    s = {"Name": block if ":" in block else "minecraft:" + block}
    if props:
        s["Properties"] = props
    return s


def bands(*blocks):
    """Blocks in soft bands from common to rare, instead of a random speckle."""
    return {"type": "minecraft:noise_provider", "seed": 4242, "noise": {"firstOctave": -3, "amplitudes": [1.0, 0.6]},
            "scale": 1.0, "states": [state(b) for b in blocks]}


def ground(name, blocks, plants, tries, rarity, radius=(4, 8)):
    """A few overlapping discs of coloured ground, and the plants that only grow on that ground."""
    write(f"worldgen/configured_feature/ground/{name}.json", {"type": "minecraft:disk", "config": {
        "state_provider": {"fallback": bands(*blocks), "rules": []},
        "target": {"type": "minecraft:all_of", "predicates": [
            {"type": "minecraft:matching_block_tag", "tag": "tnw:wasteland_ground"},
            {"type": "minecraft:not", "predicate": {"type": "minecraft:solid", "offset": [0, 1, 0]}},
            {"type": "minecraft:not", "predicate": {"type": "minecraft:matching_fluids", "offset": [0, 1, 0],
                                                    "fluids": ["minecraft:water", "minecraft:flowing_water"]}}]},
        "radius": {"type": "minecraft:uniform", "value": {"min_inclusive": radius[0], "max_inclusive": radius[1]}},
        "half_height": 4}})
    spread = {"type": "minecraft:uniform", "value": {"min_inclusive": -6, "max_inclusive": 6}}
    write(f"worldgen/placed_feature/ground/{name}.json", {"feature": f"tnw:ground/{name}", "placement": [
        {"type": "minecraft:rarity_filter", "chance": rarity}, {"type": "minecraft:in_square"},
        {"type": "minecraft:count", "count": 3},
        {"type": "minecraft:random_offset", "xz_spread": spread, "y_spread": 0},
        {"type": "minecraft:heightmap", "heightmap": "WORLD_SURFACE_WG"}, {"type": "minecraft:biome"}]})
    write(f"worldgen/configured_feature/plants/{name}.json", {"type": "minecraft:random_patch", "config": {
        "tries": tries, "xz_spread": 7, "y_spread": 3, "feature": {
            "feature": {"type": "minecraft:simple_block", "config": {"to_place": {
                "type": "minecraft:weighted_state_provider", "entries": [{"weight": w, "data": state(b)} for b, w in plants]}}},
            "placement": [{"type": "minecraft:block_predicate_filter", "predicate": {"type": "minecraft:all_of", "predicates": [
                {"type": "minecraft:matching_blocks", "blocks": "minecraft:air"},
                {"type": "minecraft:matching_blocks", "offset": [0, -1, 0], "blocks": [state(b)["Name"] for b in blocks]}]}}]}}})
    write(f"worldgen/placed_feature/plants/{name}.json", {"feature": f"tnw:plants/{name}", "placement": [
        {"type": "minecraft:in_square"}, {"type": "minecraft:heightmap", "heightmap": "WORLD_SURFACE_WG"},
        {"type": "minecraft:biome"}]})


BOP = "biomesoplenty:"
GROUND = {
    "toxic": (["moss_block", "lime_concrete_powder", "moss_block", "quark:green_corundum", "lime_concrete_powder", "moss_block"],
              [("quark:green_corundum_cluster", 4), (BOP + "glowshroom", 2), (BOP + "toadstool", 2), ("moss_carpet", 3)], 48, 90),
    "sulphur": ([BOP + "brimstone", "yellow_concrete_powder", BOP + "orange_sand", BOP + "brimstone"],
                [(BOP + "brimstone_fumarole", 3), (BOP + "brimstone_bud", 2)], 40, 130),
    "blue_glow": ([BOP + "glowing_moss_block", BOP + "glowing_moss_block", "cyan_terracotta"],
                  [(BOP + "glowflower", 3), (BOP + "glowing_moss_carpet", 4)], 48, 170, (3, 5)),
    "burnt": ([BOP + "black_sand", "gray_concrete_powder", BOP + "black_sand", "coarse_dirt"], [("dead_bush", 1)], 10, 120),
    "rust": ([BOP + "orange_sand", "red_sand", BOP + "orange_sand", "orange_terracotta"], [("dead_bush", 1)], 10, 90, (5, 8)),
    "salt": ([BOP + "white_sand", BOP + "white_sand", "calcite"], [("dead_bush", 1)], 4, 120, (5, 8)),
}
for name, args in GROUND.items():
    ground(name, *args)
write("tags/blocks/wasteland_ground.json", {"values": [BOP + "dried_salt", "minecraft:gravel", "minecraft:sand",
      "minecraft:dirt", "minecraft:coarse_dirt", "minecraft:grass_block", {"id": "nuclearcraft:wasteland_earth", "required": False}]})
write("forge/biome_modifier/ground.json", {"type": "forge:add_features", "biomes": WASTELAND,
      "features": [f"tnw:ground/{n}" for n in GROUND], "step": "top_layer_modification"})
write("forge/biome_modifier/ground_plants.json", {"type": "forge:add_features", "biomes": WASTELAND,
      "features": [f"tnw:plants/{n}" for n in GROUND], "step": "top_layer_modification"})


# --- loot -------------------------------------------------------------------------------------------------
def item(name, low=1, high=1, weight=1):
    return {"type": "minecraft:item", "name": name if ":" in name else "minecraft:" + name, "weight": weight, "functions": [
        {"function": "minecraft:set_count", "count": {"min": low, "max": high}}]}


def rolls(low, high, *entries):
    return {"rolls": {"min": low, "max": high}, "entries": list(entries)}


WATER = item("pamhc2foodcore:freshwateritem", 1, 3, 6)
TOAST = item("pamhc2foodextended:vegemiteontoastitem", 1, 2, 4)
SNACKS = [WATER, TOAST, item("bread", 1, 3, 6), item("dried_kelp", 2, 6, 3), item("baked_potato", 1, 3, 4)]
RADAWAY = item("nuclearcraft:radaway", weight=1)
SCRAP = [item("iron_nugget", 2, 6, 4), item("copper_ingot", 2, 6, 5), item("redstone", 2, 6, 3), item("string", 1, 4, 4),
         item("leather", 1, 3, 4), item("coal", 2, 6, 5), item("torch", 3, 9, 6)]
LOOT = {
    "wreck": [rolls(1, 2, *SNACKS), rolls(2, 3, *SCRAP)],
    "home": [rolls(2, 3, *SNACKS), rolls(2, 4, item("candle", 1, 3, 4), item("book", 1, 3, 4), item("glass_bottle", 1, 3, 4),
             item("flint_and_steel", weight=2), item("leather_boots", weight=2), item("clock", weight=1), item("cookie", 2, 6, 3),
             item("string", 1, 4, 3), item("paper", 1, 4, 3), RADAWAY)],
    "shop": [rolls(3, 5, *SNACKS, item("cookie", 3, 8, 4), item("pumpkin_pie", 1, 2, 3), item("golden_carrot", 1, 2, 1)),
             rolls(1, 2, item("torch", 4, 12, 5), item("bucket", weight=1), item("shears", weight=1), item("coal", 3, 8, 4))],
    "luggage": [rolls(1, 2, *SNACKS), rolls(2, 4, item("leather_chestplate", weight=3), item("leather_leggings", weight=3),
                item("compass", weight=3), item("map", weight=2), item("spyglass", weight=1), item("gold_nugget", 3, 9, 4),
                item("book", 1, 2, 4), item("name_tag", weight=1), RADAWAY)],
    "cargo": [rolls(3, 5, item("iron_ingot", 1, 1, 2), item("copper_ingot", 4, 10, 5), item("coal", 4, 12, 5), item("glass", 4, 12, 3),
              item("slime_ball", 1, 4, 2), item("rail", 4, 10, 2), item("redstone", 3, 8, 3), item("wheat_seeds", 2, 6, 3)),
              rolls(1, 2, *SNACKS)],
    "works": [rolls(1, 1, item("nuclearcraft:radaway")), rolls(3, 5, item("iron_ingot", 1, 2, 2), item("redstone", 4, 10, 5),
              item("nuclearcraft:lead_ingot", 2, 6, 4), item("mekanism:ingot_osmium", 1, 4, 3), item("copper_ingot", 4, 10, 4),
              item("nuclearcraft:rad_x", weight=2))],
    "army": [rolls(2, 3, *SNACKS), rolls(2, 4, item("arrow", 6, 16, 6), item("bow", weight=2), item("shield", weight=1),
             item("chainmail_helmet", weight=1), item("chainmail_boots", weight=1), item("iron_ingot", 1, 1, 2),
             item("gunpowder", 1, 4, 3), RADAWAY)],
    "stash": [rolls(3, 4, *SNACKS, item("golden_carrot", 1, 3, 3)), rolls(2, 4, item("torch", 6, 16, 5), item("iron_ingot", 1, 1, 2),
              item("golden_apple", weight=1), item("arrow", 4, 12, 4), item("experience_bottle", 1, 3, 2), item("nuclearcraft:radaway", weight=2))],
}
for name, pools in LOOT.items():
    write(f"loot_tables/chests/{name}.json", {"type": "minecraft:chest", "pools": pools})
print("done:", len(entries), "landmarks,", total + sum(w for v in deep.values() for _, w in v), "ruin weight,", dict(deep))
