package com.itsbrendo.corrosiverain.world;

import com.itsbrendo.corrosiverain.CorrosiveRain;
import com.itsbrendo.corrosiverain.CorrosiveRainConfig;
import com.itsbrendo.corrosiverain.CorrosiveRainConfig.BuildingCorrosion;
import com.itsbrendo.corrosiverain.AcidWeather;
import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.tags.TagKey;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.CropBlock;
import net.minecraft.world.level.block.LeavesBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.properties.BlockStateProperties;
import net.minecraft.world.level.block.state.properties.DoubleBlockHalf;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraftforge.registries.ForgeRegistries;

import javax.annotation.Nullable;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Withers plants and corrodes building blocks under the open sky. */
public final class Corrosion {
    private static final String WITHER = "wither";
    private static final int UPDATE_WITHOUT_DROPS = Block.UPDATE_ALL | Block.UPDATE_SUPPRESS_DROPS;

    /** Which rule applies to a block. target is null for "wither". */
    private record Rule(boolean plant, @Nullable Block target) {}

    private static final Rule NO_RULE = new Rule(false, Blocks.AIR);
    private static final Map<Block, Rule> RULES = new HashMap<>();

    private Corrosion() {}

    /** Forgets the looked-up rules, because the config or the tags changed. */
    public static synchronized void clearRules() {
        RULES.clear();
    }

    public static void tick(ServerLevel level) {
        if (!CorrosiveRainConfig.WITHER_PLANTS.get() && CorrosiveRainConfig.BUILDING_CORROSION.get() == BuildingCorrosion.OFF) return;
        int perSecond = CorrosiveRainConfig.CHECKS_PER_SECOND.get();
        int radius = CorrosiveRainConfig.CORROSION_RADIUS.get();
        // Spreads the checks evenly over the 20 ticks of a second
        int checks = perSecond / 20 + (level.random.nextInt(20) < perSecond % 20 ? 1 : 0);
        for (ServerPlayer player : level.players()) {
            for (int i = 0; i < checks; i++) {
                int x = player.getBlockX() + level.random.nextInt(radius * 2 + 1) - radius;
                int z = player.getBlockZ() + level.random.nextInt(radius * 2 + 1) - radius;
                if (level.hasChunk(x >> 4, z >> 4)) corrode(level, x, z);
            }
        }
    }

    private static void corrode(ServerLevel level, int x, int z) {
        BlockPos pos = new BlockPos(x, level.getHeight(Heightmap.Types.WORLD_SURFACE, x, z) - 1, z);
        BlockState state = level.getBlockState(pos);
        if (state.isAir() || state.hasBlockEntity() || state.is(CorrosiveRain.CORROSION_PROOF)) return;
        if (!AcidWeather.isAcidRainingAt(level, pos.above())) return;

        Rule rule = ruleFor(state);
        if (rule == NO_RULE) return;
        if (!rule.plant && level.random.nextDouble() >= CorrosiveRainConfig.BUILD_CHANCE.get()) return;
        if (rule.plant && CorrosiveRainConfig.KEEP_PLACED_LEAVES.get()
                && state.hasProperty(LeavesBlock.PERSISTENT) && state.getValue(LeavesBlock.PERSISTENT)) return;

        if (rule.target == null) {
            wither(level, pos, state);
        } else {
            replace(level, pos, state, rule.target);
        }
    }

    private static void wither(ServerLevel level, BlockPos pos, BlockState state) {
        if (state.getBlock() instanceof CropBlock crop && crop.getAge(state) > 0) {
            level.setBlock(pos, crop.getStateForAge(crop.getAge(state) - 1), Block.UPDATE_CLIENTS);
        } else {
            replace(level, pos, state, Blocks.AIR);
        }
    }

    private static void replace(ServerLevel level, BlockPos pos, BlockState state, Block target) {
        BlockPos base = pos;
        if (state.hasProperty(BlockStateProperties.DOUBLE_BLOCK_HALF)
                && state.getValue(BlockStateProperties.DOUBLE_BLOCK_HALF) == DoubleBlockHalf.UPPER) {
            // The top half of a tall plant goes too, and the replacement stands where the bottom half was
            base = pos.below();
            if (!level.getBlockState(base).is(state.getBlock())) return;
            level.setBlock(pos, Blocks.AIR.defaultBlockState(), Block.UPDATE_CLIENTS | Block.UPDATE_KNOWN_SHAPE);
        }
        BlockState result = target.withPropertiesOf(state);
        if (!result.canSurvive(level, base)) result = Blocks.AIR.defaultBlockState();
        level.setBlock(base, result, UPDATE_WITHOUT_DROPS);
    }

    private static synchronized Rule ruleFor(BlockState state) {
        return RULES.computeIfAbsent(state.getBlock(), block -> findRule(state));
    }

    private static Rule findRule(BlockState state) {
        if (CorrosiveRainConfig.WITHER_PLANTS.get()) {
            Rule rule = findRule(state, CorrosiveRainConfig.PLANT_RULES.get(), true);
            if (rule != NO_RULE) return rule;
        }
        BuildingCorrosion corrosion = CorrosiveRainConfig.BUILDING_CORROSION.get();
        if (corrosion == BuildingCorrosion.OFF) return NO_RULE;
        Rule rule = findRule(state, CorrosiveRainConfig.COSMETIC_RULES.get(), false);
        return rule == NO_RULE && corrosion == BuildingCorrosion.FULL
                ? findRule(state, CorrosiveRainConfig.FULL_RULES.get(), false) : rule;
    }

    private static Rule findRule(BlockState state, List<? extends String> rules, boolean plant) {
        for (String entry : rules) {
            String[] parts = entry.split("=");
            if (!matches(state, parts[0])) continue;
            if (parts[1].equals(WITHER)) return new Rule(plant, null);
            ResourceLocation target = new ResourceLocation(parts[1]);
            return ForgeRegistries.BLOCKS.containsKey(target) ? new Rule(plant, ForgeRegistries.BLOCKS.getValue(target)) : NO_RULE;
        }
        return NO_RULE;
    }

    private static boolean matches(BlockState state, String from) {
        if (from.startsWith("#")) return state.is(TagKey.create(Registries.BLOCK, new ResourceLocation(from.substring(1))));
        return new ResourceLocation(from).equals(ForgeRegistries.BLOCKS.getKey(state.getBlock()));
    }
}
