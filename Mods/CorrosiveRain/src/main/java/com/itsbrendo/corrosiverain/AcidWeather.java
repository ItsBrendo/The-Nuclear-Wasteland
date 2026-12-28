package com.itsbrendo.corrosiverain;

import net.minecraft.core.BlockPos;
import net.minecraft.core.Holder;
import net.minecraft.core.registries.Registries;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.network.chat.Component;
import net.minecraft.ChatFormatting;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.tags.TagKey;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.biome.Biome;
import net.minecraft.world.level.saveddata.SavedData;

/** Remembers, for each dimension, whether the current rain is acid. */
public class AcidWeather extends SavedData {
    private boolean raining;
    private boolean acid;

    public static AcidWeather get(ServerLevel level) {
        return level.getDataStorage().computeIfAbsent(AcidWeather::load, AcidWeather::new, CorrosiveRain.MODID);
    }

    private static AcidWeather load(CompoundTag tag) {
        AcidWeather weather = new AcidWeather();
        weather.raining = tag.getBoolean("raining");
        weather.acid = tag.getBoolean("acid");
        return weather;
    }

    @Override
    public CompoundTag save(CompoundTag tag) {
        tag.putBoolean("raining", raining);
        tag.putBoolean("acid", acid);
        return tag;
    }

    public boolean isAcid() {
        return acid;
    }

    /** Decides once, when rain starts, whether it is acid. The result holds until the last drop has faded out. */
    void tick(ServerLevel level) {
        boolean nowRaining = level.getRainLevel(1.0F) > 0.0F;
        if (nowRaining == raining) return;
        raining = nowRaining;
        setDirty();
        double chance = level.getLevelData().isThundering()
                ? CorrosiveRainConfig.THUNDER_ACID_CHANCE.get() : CorrosiveRainConfig.ACID_CHANCE.get();
        setAcid(level, raining && isAcidDimension(level) && level.random.nextDouble() < chance);
    }

    /** Changes the current rain. Used when rain starts and by /corrosiverain. */
    public void setAcid(ServerLevel level, boolean value) {
        if (acid == value) return;
        acid = value;
        setDirty();
        CorrosiveRainNetwork.sendToAll(level);
        if (acid) announce(level);
    }

    /** Makes rain that a command has just started acid, whatever the configured chance is. */
    void startNow(ServerLevel level) {
        raining = true;
        level.setRainLevel(Math.max(level.getRainLevel(1.0F), 0.01F));
        setDirty();
        setAcid(level, true);
    }

    private static void announce(ServerLevel level) {
        CorrosiveRainConfig.Announce mode = CorrosiveRainConfig.ANNOUNCE.get();
        if (mode == CorrosiveRainConfig.Announce.OFF) return;
        Component message = Component.translatable("message.corrosiverain.start").withStyle(ChatFormatting.GREEN);
        for (ServerPlayer player : level.players()) {
            player.displayClientMessage(message, mode == CorrosiveRainConfig.Announce.ACTION_BAR);
        }
    }

    public static boolean isAcidDimension(Level level) {
        return CorrosiveRainConfig.DIMENSIONS.get().contains(level.dimension().location().toString());
    }

    /** Whether the biome at this position is one where acid rain falls. Works on both sides. */
    public static boolean isAcidBiome(Level level, BlockPos pos) {
        boolean listed = false;
        if (!CorrosiveRainConfig.BIOMES.get().isEmpty()) {
            Holder<Biome> biome = level.getBiome(pos);
            for (String entry : CorrosiveRainConfig.BIOMES.get()) {
                listed = entry.startsWith("#")
                        ? biome.is(TagKey.create(Registries.BIOME, new ResourceLocation(entry.substring(1))))
                        : biome.is(new ResourceLocation(entry));
                if (listed) break;
            }
        }
        return listed != CorrosiveRainConfig.BIOMES_IS_BLOCKLIST.get();
    }

    /** Whether acid rain is landing on this exact position right now. */
    public static boolean isAcidRainingAt(ServerLevel level, BlockPos pos) {
        return get(level).acid && level.isRainingAt(pos) && isAcidBiome(level, pos);
    }
}
