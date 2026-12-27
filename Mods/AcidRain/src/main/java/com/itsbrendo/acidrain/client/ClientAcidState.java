package com.itsbrendo.acidrain.client;

import com.itsbrendo.acidrain.AcidRain;
import com.itsbrendo.acidrain.AcidRainConfig;
import com.itsbrendo.acidrain.AcidWeather;
import net.minecraft.client.Minecraft;
import net.minecraft.core.BlockPos;
import net.minecraft.resources.ResourceLocation;

import java.util.Locale;

/** What this client knows about the acid rain in its dimension. */
public final class ClientAcidState {
    private static boolean acid;

    private ClientAcidState() {}

    public static void set(boolean value) {
        acid = value;
    }

    public static boolean isAcidAt(BlockPos pos) {
        Minecraft minecraft = Minecraft.getInstance();
        return acid && minecraft.level != null && AcidWeather.isAcidBiome(minecraft.level, pos);
    }

    public static boolean isAcidAtCamera() {
        return isAcidAt(Minecraft.getInstance().gameRenderer.getMainCamera().getBlockPosition());
    }

    public static boolean useAcidTexture() {
        return acid && AcidRainConfig.CUSTOM_RAIN.get() && isAcidAtCamera();
    }

    public static ResourceLocation rainTexture() {
        return AcidRain.id("textures/environment/acid_rain_"
                + AcidRainConfig.RAIN_COLOR.get().name().toLowerCase(Locale.ROOT) + ".png");
    }
}
