package com.itsbrendo.corrosiverain;

import net.minecraft.ResourceLocationException;
import net.minecraft.resources.ResourceLocation;
import net.minecraftforge.common.ForgeConfigSpec;
import net.minecraftforge.common.ForgeConfigSpec.BooleanValue;
import net.minecraftforge.common.ForgeConfigSpec.ConfigValue;
import net.minecraftforge.common.ForgeConfigSpec.DoubleValue;
import net.minecraftforge.common.ForgeConfigSpec.EnumValue;
import net.minecraftforge.common.ForgeConfigSpec.IntValue;

import java.util.List;

/**
 * SERVER settings are stored per world and sent to every player who joins, so clients always agree with the server.
 * CLIENT settings only change how the rain looks and sounds on that computer.
 */
public final class CorrosiveRainConfig {
    public enum Announce { OFF, ACTION_BAR, CHAT }

    public enum MobTargets { NONE, PEACEFUL, HOSTILE, ALL }

    public enum BuildingCorrosion { OFF, COSMETIC, FULL }

    public enum RainColor {
        GREEN(0x9BD62F), YELLOW(0xD9CC33), BROWN(0xA9793A);

        public final int rgb;

        RainColor(int rgb) {
            this.rgb = rgb;
        }
    }

    // When it rains acid
    public static final DoubleValue ACID_CHANCE;
    public static final DoubleValue THUNDER_ACID_CHANCE;
    public static final ConfigValue<List<? extends String>> DIMENSIONS;
    public static final ConfigValue<List<? extends String>> BIOMES;
    public static final BooleanValue BIOMES_IS_BLOCKLIST;
    public static final EnumValue<Announce> ANNOUNCE;

    // Damage
    public static final BooleanValue HURT_PLAYERS;
    public static final DoubleValue PLAYER_DAMAGE;
    public static final IntValue PLAYER_INTERVAL;
    public static final IntValue GRACE_SECONDS;
    public static final BooleanValue PLAYERS_CAN_DIE;
    public static final ConfigValue<List<? extends String>> EFFECTS;
    public static final EnumValue<MobTargets> MOB_TARGETS;
    public static final DoubleValue MOB_DAMAGE;
    public static final IntValue MOB_INTERVAL;
    public static final BooleanValue MOBS_CAN_DIE;

    // Protection
    public static final BooleanValue UMBRELLA_PROTECTS;
    public static final IntValue UMBRELLA_DURABILITY;
    public static final DoubleValue ORDINARY_ARMOR;
    public static final IntValue ARMOR_WEAR;
    public static final DoubleValue HEAD_SHARE;
    public static final DoubleValue CHEST_SHARE;
    public static final DoubleValue LEGS_SHARE;
    public static final DoubleValue FEET_SHARE;

    // World
    public static final IntValue CHECKS_PER_SECOND;
    public static final IntValue CORROSION_RADIUS;
    public static final BooleanValue WITHER_PLANTS;
    public static final ConfigValue<List<? extends String>> PLANT_RULES;
    public static final BooleanValue KEEP_PLACED_LEAVES;
    public static final DoubleValue BUILD_CHANCE;
    public static final EnumValue<BuildingCorrosion> BUILDING_CORROSION;
    public static final ConfigValue<List<? extends String>> COSMETIC_RULES;
    public static final ConfigValue<List<? extends String>> FULL_RULES;

    // Client
    public static final BooleanValue CUSTOM_RAIN;
    public static final EnumValue<RainColor> RAIN_COLOR;
    public static final BooleanValue SPLASHES;
    public static final BooleanValue FUMES;
    public static final BooleanValue TINT_FOG;
    public static final DoubleValue TINT_STRENGTH;
    public static final DoubleValue SIZZLE_VOLUME;

    public static final ForgeConfigSpec SERVER_SPEC;
    public static final ForgeConfigSpec CLIENT_SPEC;

    static {
        ForgeConfigSpec.Builder b = new ForgeConfigSpec.Builder();

        b.comment("When and where rain is acid").push("rain");
        ACID_CHANCE = b.comment("Chance that a rain shower is acid. 1.0 = every shower, 0.25 = one in four, 0 = never.")
                .defineInRange("acidChance", 1.0, 0.0, 1.0);
        THUNDER_ACID_CHANCE = b.comment("The same chance for thunderstorms.")
                .defineInRange("thunderstormAcidChance", 1.0, 0.0, 1.0);
        DIMENSIONS = b.comment("Dimensions where acid rain can fall.")
                .defineListAllowEmpty(List.of("dimensions"), () -> List.of("minecraft:overworld"), CorrosiveRainConfig::isId);
        BIOMES = b.comment("Biomes, such as \"minecraft:plains\", or biome tags, such as \"#minecraft:is_forest\".",
                        "How the list is used depends on biomesIsBlocklist.")
                .defineListAllowEmpty(List.of("biomes"), List::of, CorrosiveRainConfig::isIdOrTag);
        BIOMES_IS_BLOCKLIST = b.comment("true = acid rain falls everywhere except the biomes listed above.",
                        "false = acid rain falls only in the biomes listed above.")
                .define("biomesIsBlocklist", true);
        ANNOUNCE = b.comment("How players are told that acid rain has started.").defineEnum("announce", Announce.ACTION_BAR);
        b.pop();

        b.comment("What acid rain does to players and mobs").push("damage");
        HURT_PLAYERS = b.comment("Whether acid rain hurts players.").define("hurtPlayers", true);
        PLAYER_DAMAGE = b.comment("Damage per hit, before protection. 1.0 = half a heart.")
                .defineInRange("playerDamage", 1.0, 0.0, 1000.0);
        PLAYER_INTERVAL = b.comment("Ticks between hits. 20 ticks = 1 second.")
                .defineInRange("playerIntervalTicks", 40, 5, 12000);
        GRACE_SECONDS = b.comment("How long a player can stand in the rain before it starts to burn.")
                .defineInRange("graceSeconds", 3, 0, 600);
        PLAYERS_CAN_DIE = b.comment("If false, acid rain stops hurting players at half a heart.")
                .define("playersCanDie", true);
        EFFECTS = b.comment("Extra effects given to a player with every hit, as \"effect,seconds,level\".",
                        "Example: [\"minecraft:poison,5,1\", \"minecraft:slowness,3,1\"]")
                .defineListAllowEmpty(List.of("extraEffects"), List::of, CorrosiveRainConfig::isEffect);
        MOB_TARGETS = b.comment("Which mobs acid rain hurts. PEACEFUL includes animals, villagers and other non-monsters.",
                        "Mobs in the entity tag corrosiverain:immune are never hurt.")
                .defineEnum("mobs", MobTargets.PEACEFUL);
        MOB_DAMAGE = b.comment("Damage per hit to mobs.").defineInRange("mobDamage", 1.0, 0.0, 1000.0);
        MOB_INTERVAL = b.comment("Ticks between hits to mobs.").defineInRange("mobIntervalTicks", 80, 5, 12000);
        MOBS_CAN_DIE = b.comment("If false, acid rain weakens mobs but leaves them at half a heart, so farms survive.")
                .define("mobsCanDie", false);
        b.pop();

        b.comment("What keeps the acid off. Items in the tag corrosiverain:acid_proof_armor and armour with the",
                "Acid Ward enchantment block all acid for the part of the body they cover.").push("protection");
        UMBRELLA_PROTECTS = b.comment("Whether holding an umbrella, in either hand, keeps a player dry.")
                .define("umbrellaProtects", true);
        UMBRELLA_DURABILITY = b.comment("Durability of the umbrella. It loses 1 for every hit of acid it blocks. 0 = it never wears out.")
                .defineInRange("umbrellaDurability", UmbrellaItem.DEFAULT_DURABILITY, 0, 100000);
        ORDINARY_ARMOR = b.comment("How well ordinary armour blocks acid, compared with acid-proof armour.",
                        "0 = no protection, 1 = as good as acid-proof armour.")
                .defineInRange("ordinaryArmorProtection", 0.5, 0.0, 1.0);
        ARMOR_WEAR = b.comment("Durability that each ordinary armour piece loses per hit. Acid-proof armour is not worn down.")
                .defineInRange("armorWear", 1, 0, 1000);
        HEAD_SHARE = b.comment("Share of the damage that each armour slot covers. A total of 1.0 or more makes a full acid-proof set immune.")
                .defineInRange("headShare", 0.4, 0.0, 1.0);
        CHEST_SHARE = b.defineInRange("chestShare", 0.3, 0.0, 1.0);
        LEGS_SHARE = b.defineInRange("legsShare", 0.2, 0.0, 1.0);
        FEET_SHARE = b.defineInRange("feetShare", 0.1, 0.0, 1.0);
        b.pop();

        b.comment("What acid rain does to blocks under the open sky.",
                "Rules are \"from=to\". \"from\" is a block or a block tag, and the first rule that matches is used.",
                "\"to\" is a block, or \"wither\", which takes one growth stage off a crop and kills it at the first stage.",
                "Blocks in the tag corrosiverain:corrosion_proof and blocks that store things, such as chests, never change.").push("world");
        CHECKS_PER_SECOND = b.comment("How many random surface blocks around each player are tested every second. Higher = faster damage.")
                .defineInRange("checksPerSecond", 4, 0, 1000);
        CORROSION_RADIUS = b.comment("How far from each player blocks can change, in blocks.")
                .defineInRange("radius", 48, 1, 128);
        WITHER_PLANTS = b.comment("Whether grass, crops, flowers and leaves wither.").define("witherPlants", true);
        KEEP_PLACED_LEAVES = b.comment("Whether leaves placed by players are safe.").define("keepPlacedLeaves", true);
        PLANT_RULES = b.comment("Rules for plants and soft ground.")
                .defineListAllowEmpty(List.of("plantRules"), () -> List.of(
                        "#minecraft:crops=wither",
                        "#minecraft:leaves=minecraft:air",
                        "#minecraft:saplings=minecraft:dead_bush",
                        "#minecraft:small_flowers=minecraft:dead_bush",
                        "#minecraft:tall_flowers=minecraft:dead_bush",
                        "minecraft:sweet_berry_bush=minecraft:dead_bush",
                        "minecraft:tall_grass=minecraft:grass",
                        "minecraft:large_fern=minecraft:fern",
                        "minecraft:grass=minecraft:air",
                        "minecraft:fern=minecraft:air",
                        "minecraft:lily_pad=minecraft:air",
                        "minecraft:moss_carpet=minecraft:air",
                        "minecraft:moss_block=minecraft:dirt",
                        "minecraft:grass_block=minecraft:dirt",
                        "minecraft:mycelium=minecraft:dirt"), CorrosiveRainConfig::isRule);
        BUILD_CHANCE = b.comment("Chance that a tested building block changes. Lower = buildings last longer.")
                .defineInRange("buildCorrosionChance", 0.25, 0.0, 1.0);
        BUILDING_CORROSION = b.comment("What acid rain does to building blocks. Plants have their own setting, witherPlants.",
                        "OFF = nothing.",
                        "COSMETIC = blocks look worn but stay: copper turns green and bricks crack. Waxed copper is safe.",
                        "FULL = also eats blocks away: wood, wool and iron bars vanish and stone crumbles. Affects natural stone too.")
                .defineEnum("buildingCorrosion", BuildingCorrosion.COSMETIC);
        COSMETIC_RULES = b.comment("Rules for building blocks, used by COSMETIC and FULL.")
                .defineListAllowEmpty(List.of("cosmeticRules"), () -> List.of(
                        "minecraft:copper_block=minecraft:exposed_copper",
                        "minecraft:exposed_copper=minecraft:weathered_copper",
                        "minecraft:weathered_copper=minecraft:oxidized_copper",
                        "minecraft:cut_copper=minecraft:exposed_cut_copper",
                        "minecraft:exposed_cut_copper=minecraft:weathered_cut_copper",
                        "minecraft:weathered_cut_copper=minecraft:oxidized_cut_copper",
                        "minecraft:cut_copper_stairs=minecraft:exposed_cut_copper_stairs",
                        "minecraft:exposed_cut_copper_stairs=minecraft:weathered_cut_copper_stairs",
                        "minecraft:weathered_cut_copper_stairs=minecraft:oxidized_cut_copper_stairs",
                        "minecraft:cut_copper_slab=minecraft:exposed_cut_copper_slab",
                        "minecraft:exposed_cut_copper_slab=minecraft:weathered_cut_copper_slab",
                        "minecraft:weathered_cut_copper_slab=minecraft:oxidized_cut_copper_slab",
                        "minecraft:stone_bricks=minecraft:cracked_stone_bricks",
                        "minecraft:deepslate_bricks=minecraft:cracked_deepslate_bricks",
                        "minecraft:deepslate_tiles=minecraft:cracked_deepslate_tiles",
                        "minecraft:nether_bricks=minecraft:cracked_nether_bricks",
                        "minecraft:polished_blackstone_bricks=minecraft:cracked_polished_blackstone_bricks"), CorrosiveRainConfig::isRule);
        FULL_RULES = b.comment("Extra rules for building blocks, used only by FULL.")
                .defineListAllowEmpty(List.of("fullRules"), () -> List.of(
                        "#minecraft:planks=minecraft:air",
                        "#minecraft:wooden_stairs=minecraft:air",
                        "#minecraft:wooden_slabs=minecraft:air",
                        "#minecraft:wooden_fences=minecraft:air",
                        "#minecraft:wool=minecraft:air",
                        "#minecraft:wool_carpets=minecraft:air",
                        "minecraft:iron_bars=minecraft:air",
                        "minecraft:chain=minecraft:air",
                        "minecraft:cracked_stone_bricks=minecraft:cobblestone",
                        "minecraft:smooth_stone=minecraft:stone",
                        "minecraft:stone=minecraft:cobblestone"), CorrosiveRainConfig::isRule);
        b.pop();
        SERVER_SPEC = b.build();

        b = new ForgeConfigSpec.Builder();
        b.comment("How acid rain looks and sounds").push("visuals");
        CUSTOM_RAIN = b.comment("Use the acid rain texture. false keeps the normal blue rain.").define("acidRainTexture", true);
        RAIN_COLOR = b.comment("Colour of the rain, splashes and fog.").defineEnum("color", RainColor.GREEN);
        SPLASHES = b.comment("Coloured splashes where the rain lands.").define("acidSplashes", true);
        FUMES = b.comment("Small fumes rising from the ground.").define("fumes", true);
        TINT_FOG = b.comment("Tint the fog and horizon while acid rain falls.").define("tintFog", true);
        TINT_STRENGTH = b.comment("How strong the fog tint is.").defineInRange("fogTintStrength", 0.3, 0.0, 1.0);
        SIZZLE_VOLUME = b.comment("Volume of the sizzling sound. 0 turns it off.").defineInRange("sizzleVolume", 0.35, 0.0, 1.0);
        b.pop();
        CLIENT_SPEC = b.build();
    }

    private CorrosiveRainConfig() {}

    private static boolean isId(Object value) {
        return value instanceof String s && s.contains(":") && ResourceLocation.isValidResourceLocation(s);
    }

    private static boolean isIdOrTag(Object value) {
        return value instanceof String s && isId(s.startsWith("#") ? s.substring(1) : s);
    }

    private static boolean isRule(Object value) {
        if (!(value instanceof String s)) return false;
        String[] parts = s.split("=");
        return parts.length == 2 && isIdOrTag(parts[0]) && (parts[1].equals("wither") || isId(parts[1]));
    }

    private static boolean isEffect(Object value) {
        if (!(value instanceof String s)) return false;
        String[] parts = s.split(",");
        try {
            return parts.length == 3 && isId(parts[0]) && Integer.parseInt(parts[1]) > 0 && Integer.parseInt(parts[2]) > 0;
        } catch (NumberFormatException | ResourceLocationException e) {
            return false;
        }
    }
}
