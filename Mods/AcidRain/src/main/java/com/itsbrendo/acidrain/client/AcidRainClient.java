package com.itsbrendo.acidrain.client;

import com.itsbrendo.acidrain.AcidRain;
import com.itsbrendo.acidrain.AcidRainConfig;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.core.BlockPos;
import net.minecraft.sounds.SoundSource;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.material.FogType;
import net.minecraftforge.client.event.ClientPlayerNetworkEvent;
import net.minecraftforge.client.event.RegisterParticleProvidersEvent;
import net.minecraftforge.client.event.ViewportEvent;
import net.minecraftforge.common.MinecraftForge;
import net.minecraftforge.event.TickEvent;
import net.minecraftforge.eventbus.api.EventPriority;
import net.minecraftforge.eventbus.api.IEventBus;

public final class AcidRainClient {
    private static final int EFFECT_RADIUS = 10;

    private AcidRainClient() {}

    public static void init(IEventBus modBus) {
        modBus.addListener(AcidRainClient::registerParticles);
        MinecraftForge.EVENT_BUS.addListener(AcidRainClient::onClientTick);
        MinecraftForge.EVENT_BUS.addListener(AcidRainClient::onLogout);
        // Low priority, so the tint goes on top of fog colours that other mods set
        MinecraftForge.EVENT_BUS.addListener(EventPriority.LOW, AcidRainClient::onFogColor);
    }

    private static void registerParticles(RegisterParticleProvidersEvent event) {
        event.registerSpriteSet(AcidRain.ACID_SPLASH.get(), AcidSplashParticle.Provider::new);
        event.registerSpriteSet(AcidRain.ACID_FUME.get(), AcidFumeParticle.Provider::new);
    }

    private static void onLogout(ClientPlayerNetworkEvent.LoggingOut event) {
        ClientAcidState.set(false);
    }

    private static void onFogColor(ViewportEvent.ComputeFogColor event) {
        Minecraft minecraft = Minecraft.getInstance();
        if (minecraft.level == null || !AcidRainConfig.TINT_FOG.get() || event.getCamera().getFluidInCamera() != FogType.NONE) return;
        float rain = minecraft.level.getRainLevel((float) event.getPartialTick());
        if (rain <= 0.0F || !ClientAcidState.isAcidAtCamera()) return;

        float strength = rain * AcidRainConfig.TINT_STRENGTH.get().floatValue();
        int rgb = AcidRainConfig.RAIN_COLOR.get().rgb;
        // Keeps the brightness of the fog, so nights stay dark
        float brightness = Math.max(event.getRed(), Math.max(event.getGreen(), event.getBlue()));
        event.setRed(blend(event.getRed(), (rgb >> 16 & 255) / 255.0F * brightness, strength));
        event.setGreen(blend(event.getGreen(), (rgb >> 8 & 255) / 255.0F * brightness, strength));
        event.setBlue(blend(event.getBlue(), (rgb & 255) / 255.0F * brightness, strength));
    }

    private static float blend(float from, float to, float amount) {
        return from + (to - from) * amount;
    }

    private static void onClientTick(TickEvent.ClientTickEvent event) {
        Minecraft minecraft = Minecraft.getInstance();
        ClientLevel level = minecraft.level;
        if (event.phase != TickEvent.Phase.END || level == null || minecraft.isPaused() || !level.isRaining()) return;
        if (!ClientAcidState.isAcidAtCamera()) return;

        RandomSource random = level.random;
        if (AcidRainConfig.FUMES.get() && random.nextInt(2) == 0) {
            BlockPos pos = randomSurface(minecraft, level, random);
            if (level.isRainingAt(pos)) {
                level.addParticle(AcidRain.ACID_FUME.get(), pos.getX() + random.nextDouble(), pos.getY() + 0.05,
                        pos.getZ() + random.nextDouble(), 0.0, 0.0, 0.0);
            }
        }
        float volume = AcidRainConfig.SIZZLE_VOLUME.get().floatValue();
        if (volume > 0.0F && random.nextInt(25) == 0) {
            BlockPos pos = randomSurface(minecraft, level, random);
            if (level.isRainingAt(pos)) {
                level.playLocalSound(pos, AcidRain.SIZZLE.get(), SoundSource.WEATHER, volume, 0.8F + random.nextFloat() * 0.4F, false);
            }
        }
    }

    private static BlockPos randomSurface(Minecraft minecraft, ClientLevel level, RandomSource random) {
        BlockPos camera = minecraft.gameRenderer.getMainCamera().getBlockPosition();
        return level.getHeightmapPos(Heightmap.Types.MOTION_BLOCKING, camera.offset(
                random.nextInt(EFFECT_RADIUS * 2 + 1) - EFFECT_RADIUS, 0, random.nextInt(EFFECT_RADIUS * 2 + 1) - EFFECT_RADIUS));
    }
}
