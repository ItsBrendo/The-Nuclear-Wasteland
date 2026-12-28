package com.itsbrendo.corrosiverain.client;

import com.itsbrendo.corrosiverain.CorrosiveRain;
import com.itsbrendo.corrosiverain.CorrosiveRainConfig;
import com.itsbrendo.corrosiverain.AcidWeather;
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
        return acid && CorrosiveRainConfig.CUSTOM_RAIN.get() && isAcidAtCamera();
    }

    public static ResourceLocation rainTexture() {
        return CorrosiveRain.id("textures/environment/acid_rain_"
                + CorrosiveRainConfig.RAIN_COLOR.get().name().toLowerCase(Locale.ROOT) + ".png");
    }
}
