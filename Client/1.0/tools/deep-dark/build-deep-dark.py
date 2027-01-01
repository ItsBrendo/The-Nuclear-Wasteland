# Builds the Ancient City loot and puts the vault chest into the three city centres.
#   python3 build-deep-dark.py <folder with vanilla city_center_*.nbt> <kubejs/data folder>
import json, os, sys
import nbtlib
from nbtlib import Compound, Int, List, String
SRC, OUT = sys.argv[1:3]
n = lambda a, b: {"function": "minecraft:set_count", "count": {"min": a, "max": b}}
def item(name, w, a=1, b=1, *fn):
    e = {"type": "minecraft:item", "name": name if ":" in name else "minecraft:" + name, "weight": w}
    f = ([n(a, b)] if (a, b) != (1, 1) else []) + list(fn)
    if f: e["functions"] = f
    return e
empty = lambda w: {"type": "minecraft:empty", "weight": w}
levels = lambda a, b: {"function": "minecraft:enchant_with_levels", "levels": {"min": a, "max": b}, "treasure": True}
worn = {"function": "minecraft:set_damage", "damage": {"min": 0.4, "max": 0.8}}
ench = lambda *e: {"function": "minecraft:enchant_randomly", **({"enchantments": list(e)} if e else {})}
book = lambda w, *l: {**item("enchanted_book", w), "functions": [{"function": "minecraft:set_nbt", "tag": "{StoredEnchantments:[%s]}" % ",".join('{id:"%s",lvl:%ds}' % x for x in l)}]}
regen = {"function": "minecraft:set_potion", "id": "minecraft:strong_regeneration"}
pool = lambda rolls, *e: {"rolls": rolls, "entries": list(e)}

city = [
    # One good find in every chest
    pool(1, item("diamond", 4, 1, 2), item("gold_ingot", 4, 3, 7), item("experience_bottle", 5, 3, 8), item("golden_apple", 4),
         item("book", 4, 1, 1, levels(20, 35)), item("echo_shard", 4, 2, 4), item("nuclearcraft:radaway", 3, 1, 2), item("nuclearcraft:rad_x", 2),
         item("golden_carrot", 3, 3, 6), item("ender_pearl", 3, 2, 4), item("mekanism:advanced_control_circuit", 2),
         item("mekanism:alloy_reinforced", 2, 1, 3), item("emerald", 2, 2, 5)),
    # What belongs to the city
    pool({"min": 3, "max": 5}, item("echo_shard", 4, 1, 3), item("disc_fragment_5", 4, 1, 3), item("potion", 5, 1, 2, regen), item("book", 4, 1, 1, ench()),
         item("book", 3, 1, 1, ench("minecraft:swift_sneak")), item("quark:ancient_tome", 3, 1, 1, {"function": "quark:tome_enchant"}),
         item("sculk", 3, 4, 10), item("sculk_sensor", 3, 1, 3), item("sculk_catalyst", 2, 1, 2), item("candle", 3, 1, 4),
         item("amethyst_shard", 3, 4, 12), item("experience_bottle", 3, 1, 3), item("glow_berries", 3, 3, 12), item("soul_torch", 3, 4, 12),
         item("bone", 3, 2, 8), item("coal", 3, 6, 15), item("name_tag", 2), item("saddle", 1), item("lead", 1),
         item("music_disc_13", 1), item("music_disc_cat", 1), item("music_disc_otherside", 1)),
    # Now and then something great
    pool(1, empty(85), item("enchanted_golden_apple", 7), item("diamond_leggings", 2, 1, 1, levels(30, 45), worn),
         item("diamond_boots", 1, 1, 1, levels(30, 45), worn), item("diamond_helmet", 1, 1, 1, levels(30, 45), worn),
         item("diamond_sword", 1, 1, 1, levels(30, 45), worn), item("diamond_pickaxe", 1, 1, 1, levels(30, 45), worn),
         item("diamond_hoe", 1, 1, 1, levels(30, 45), worn), item("diamond_horse_armor", 1)),
    pool(1, empty(35), item("ward_armor_trim_smithing_template", 4), item("silence_armor_trim_smithing_template", 1)),
]
vault = [
    pool(1, item("netherite_scrap", 1, 1, 2)),
    pool(1, item("diamond", 1, 3, 6)),
    pool(1, item("deeperdarker:warden_upgrade_smithing_template", 1)),
    pool(1, item("nuclearcraft:radaway", 1, 2, 3)),
    # The book somebody died for
    pool(1, book(3, ("minecraft:swift_sneak", 3)), book(3, ("minecraft:mending", 1)), book(3, ("deeperdarker:sculk_smite", 4)),
         book(2, ("minecraft:protection", 4), ("minecraft:unbreaking", 3)), book(2, ("minecraft:sharpness", 5)),
         book(2, ("minecraft:efficiency", 5)), book(2, ("minecraft:fortune", 3)), book(2, ("veinmining:vein_mining", 1))),
    # What the people before you carried
    pool(2, item("mekanism:advanced_control_circuit", 4, 2, 3), item("mekanism:alloy_reinforced", 4, 3, 6), item("nuclearcraft:plate_basic", 3, 2, 4),
         item("enchanted_golden_apple", 2), item("nuclearcraft:hazmat_mask", 1), item("nuclearcraft:hazmat_chest", 1),
         item("nuclearcraft:hazmat_pants", 1), item("nuclearcraft:hazmat_boots", 1)),
    pool({"min": 2, "max": 3}, item("echo_shard", 3, 3, 6), item("experience_bottle", 3, 6, 12), item("golden_apple", 2, 1, 2), item("ender_pearl", 2, 2, 5)),
]
for path, pools in (("minecraft/loot_tables/chests/ancient_city.json", city), ("tnw/loot_tables/chests/deep_vault.json", vault)):
    os.makedirs(os.path.dirname(f"{OUT}/{path}"), exist_ok=True)
    with open(f"{OUT}/{path}", "w") as f: f.write(json.dumps({"type": "minecraft:chest", "pools": pools}, indent=1) + "\n")

# The small room behind the piston door, the same in all three centres
PUT = {(4, 3, 38): ("chest", {"facing": "north", "type": "single", "waterlogged": "false"}, {"id": "minecraft:chest", "LootTable": "tnw:chests/deep_vault"}),
       (3, 3, 38): ("skeleton_skull", {"rotation": "14"}, None),
       (5, 3, 38): ("candle", {"candles": "3", "lit": "true", "waterlogged": "false"}, None)}
os.makedirs(f"{OUT}/minecraft/structures/ancient_city/city_center", exist_ok=True)
for i in (1, 2, 3):
    t = nbtlib.load(f"{SRC}/city_center_{i}.nbt")
    for pos, (name, props, nbt) in PUT.items():
        assert not any(tuple(map(int, b["pos"])) == pos for b in t["blocks"]), (i, pos)
        t["palette"].append(Compound({"Name": String("minecraft:" + name), "Properties": Compound({k: String(v) for k, v in props.items()})}))
        b = Compound({"pos": List[Int](map(Int, pos)), "state": Int(len(t["palette"]) - 1)})
        if nbt: b["nbt"] = Compound({k: String(v) for k, v in nbt.items()})
        t["blocks"].append(b)
    t.save(f"{OUT}/minecraft/structures/ancient_city/city_center/city_center_{i}.nbt", gzipped=True)
