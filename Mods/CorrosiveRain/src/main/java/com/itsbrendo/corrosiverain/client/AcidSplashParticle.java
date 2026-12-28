package com.itsbrendo.corrosiverain.client;

import com.itsbrendo.corrosiverain.CorrosiveRainConfig;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.particle.Particle;
import net.minecraft.client.particle.ParticleProvider;
import net.minecraft.client.particle.SpriteSet;
import net.minecraft.client.particle.WaterDropParticle;
import net.minecraft.core.particles.SimpleParticleType;

/** A rain splash in the colour of the acid. */
public class AcidSplashParticle extends WaterDropParticle {
    protected AcidSplashParticle(ClientLevel level, double x, double y, double z) {
        super(level, x, y, z);
        int rgb = CorrosiveRainConfig.RAIN_COLOR.get().rgb;
        setColor((rgb >> 16 & 255) / 255.0F, (rgb >> 8 & 255) / 255.0F, (rgb & 255) / 255.0F);
    }

    public record Provider(SpriteSet sprites) implements ParticleProvider<SimpleParticleType> {
        @Override
        public Particle createParticle(SimpleParticleType type, ClientLevel level, double x, double y, double z,
                                       double dx, double dy, double dz) {
            AcidSplashParticle particle = new AcidSplashParticle(level, x, y, z);
            particle.pickSprite(sprites);
            return particle;
        }
    }
}
