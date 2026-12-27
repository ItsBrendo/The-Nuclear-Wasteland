package com.itsbrendo.acidrain.mixin;

import net.minecraft.world.level.Level;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Redirect;

/**
 * The Nuclear Wasteland mod poisons players in any Overworld rain. Acid Rain replaces that, so the two do not stack.
 * Its poison from standing in water is left alone. Without that mod, this does nothing.
 */
@Pseudo
@Mixin(targets = "com.itsbrendo.thenuclearwasteland.CommonEffectHandler", remap = false)
public abstract class NuclearWastelandRainMixin {
    @Redirect(method = "applyWaterPoisonEffect", remap = false, require = 0,
            at = @At(value = "INVOKE", target = "Lnet/minecraft/world/level/Level;m_46471_()Z", remap = false))
    private static boolean acidrain$rainIsHandledByAcidRain(Level level) {
        return false;
    }
}
