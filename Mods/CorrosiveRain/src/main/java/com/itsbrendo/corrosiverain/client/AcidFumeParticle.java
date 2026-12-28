package com.itsbrendo.corrosiverain.client;

import com.itsbrendo.corrosiverain.CorrosiveRainConfig;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.particle.Particle;
import net.minecraft.client.particle.ParticleProvider;
import net.minecraft.client.particle.ParticleRenderType;
import net.minecraft.client.particle.SpriteSet;
import net.minecraft.client.particle.TextureSheetParticle;
import net.minecraft.core.particles.SimpleParticleType;

/** A small wisp that drifts up from where the acid lands and fades out. */
public class AcidFumeParticle extends TextureSheetParticle {
    private static final float START_ALPHA = 0.45F;
    private final SpriteSet sprites;

    protected AcidFumeParticle(ClientLevel level, double x, double y, double z, SpriteSet sprites) {
        super(level, x, y, z);
        this.sprites = sprites;
        int rgb = CorrosiveRainConfig.RAIN_COLOR.get().rgb;
        setColor((rgb >> 16 & 255) / 255.0F, (rgb >> 8 & 255) / 255.0F, (rgb & 255) / 255.0F);
        alpha = START_ALPHA;
        lifetime = 25 + random.nextInt(15);
        quadSize = 0.12F + random.nextFloat() * 0.1F;
        yd = 0.015 + random.nextDouble() * 0.015;
        hasPhysics = false;
        setSpriteFromAge(sprites);
    }

    @Override
    public void tick() {
        super.tick();
        setSpriteFromAge(sprites);
        alpha = START_ALPHA * (1.0F - (float) age / lifetime);
    }

    @Override
    public ParticleRenderType getRenderType() {
        return ParticleRenderType.PARTICLE_SHEET_TRANSLUCENT;
    }

    public record Provider(SpriteSet sprites) implements ParticleProvider<SimpleParticleType> {
        @Override
        public Particle createParticle(SimpleParticleType type, ClientLevel level, double x, double y, double z,
                                       double dx, double dy, double dz) {
            return new AcidFumeParticle(level, x, y, z, sprites);
        }
    }
}
