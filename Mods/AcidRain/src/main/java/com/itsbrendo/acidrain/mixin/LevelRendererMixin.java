package com.itsbrendo.acidrain.mixin;

import com.itsbrendo.acidrain.AcidRain;
import com.itsbrendo.acidrain.AcidRainConfig;
import com.itsbrendo.acidrain.client.ClientAcidState;
import net.minecraft.client.renderer.LevelRenderer;
import net.minecraft.core.BlockPos;
import net.minecraft.core.particles.ParticleOptions;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.resources.ResourceLocation;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyArg;
import org.spongepowered.asm.mixin.injection.Redirect;

@Mixin(LevelRenderer.class)
public abstract class LevelRendererMixin {
    @Shadow @Final private static ResourceLocation RAIN_LOCATION;

    /** Swaps the falling rain texture. If another mod changes the same thing, that mod wins. */
    @Redirect(method = "renderSnowAndRain", require = 0, at = @At(value = "FIELD",
            target = "Lnet/minecraft/client/renderer/LevelRenderer;RAIN_LOCATION:Lnet/minecraft/resources/ResourceLocation;"))
    private ResourceLocation acidrain$rainTexture() {
        return ClientAcidState.useAcidTexture() ? ClientAcidState.rainTexture() : RAIN_LOCATION;
    }

    /** Swaps the splashes where rain lands. */
    @ModifyArg(method = "tickRain", require = 0, at = @At(value = "INVOKE",
            target = "Lnet/minecraft/client/multiplayer/ClientLevel;addParticle(Lnet/minecraft/core/particles/ParticleOptions;DDDDDD)V"))
    private ParticleOptions acidrain$splash(ParticleOptions particle, double x, double y, double z, double dx, double dy, double dz) {
        if (particle == ParticleTypes.RAIN && AcidRainConfig.SPLASHES.get() && ClientAcidState.isAcidAt(BlockPos.containing(x, y, z))) {
            return AcidRain.ACID_SPLASH.get();
        }
        return particle;
    }
}
