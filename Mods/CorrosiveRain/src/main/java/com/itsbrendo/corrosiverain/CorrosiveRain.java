package com.itsbrendo.corrosiverain;

import com.itsbrendo.corrosiverain.client.CorrosiveRainClient;
import net.minecraft.core.particles.ParticleType;
import net.minecraft.core.particles.SimpleParticleType;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.tags.TagKey;
import net.minecraft.world.damagesource.DamageType;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.item.CreativeModeTabs;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.enchantment.Enchantment;
import net.minecraft.world.level.block.Block;
import net.minecraftforge.api.distmarker.Dist;
import net.minecraftforge.event.BuildCreativeModeTabContentsEvent;
import net.minecraftforge.eventbus.api.IEventBus;
import net.minecraftforge.fml.DistExecutor;
import net.minecraftforge.fml.ModLoadingContext;
import net.minecraftforge.fml.common.Mod;
import net.minecraftforge.fml.config.ModConfig;
import net.minecraftforge.fml.javafmlmod.FMLJavaModLoadingContext;
import net.minecraftforge.registries.DeferredRegister;
import net.minecraftforge.registries.ForgeRegistries;
import net.minecraftforge.registries.RegistryObject;

@Mod(CorrosiveRain.MODID)
public class CorrosiveRain {
    public static final String MODID = "corrosiverain";

    private static final DeferredRegister<Item> ITEMS = DeferredRegister.create(ForgeRegistries.ITEMS, MODID);
    private static final DeferredRegister<Enchantment> ENCHANTMENTS = DeferredRegister.create(ForgeRegistries.ENCHANTMENTS, MODID);
    private static final DeferredRegister<ParticleType<?>> PARTICLES = DeferredRegister.create(ForgeRegistries.PARTICLE_TYPES, MODID);
    private static final DeferredRegister<SoundEvent> SOUNDS = DeferredRegister.create(ForgeRegistries.SOUND_EVENTS, MODID);

    public static final RegistryObject<Item> UMBRELLA =
            ITEMS.register("umbrella", () -> new UmbrellaItem(new Item.Properties().durability(UmbrellaItem.DEFAULT_DURABILITY)));
    public static final RegistryObject<Enchantment> ACID_WARD = ENCHANTMENTS.register("acid_ward", AcidWardEnchantment::new);
    public static final RegistryObject<SimpleParticleType> ACID_SPLASH =
            PARTICLES.register("acid_splash", () -> new SimpleParticleType(false));
    public static final RegistryObject<SimpleParticleType> ACID_FUME =
            PARTICLES.register("acid_fume", () -> new SimpleParticleType(false));
    public static final RegistryObject<SoundEvent> SIZZLE =
            SOUNDS.register("sizzle", () -> SoundEvent.createVariableRangeEvent(id("sizzle")));

    public static final ResourceKey<DamageType> ACID_DAMAGE = ResourceKey.create(Registries.DAMAGE_TYPE, id("acid_rain"));
    public static final TagKey<Item> ACID_PROOF_ARMOR = TagKey.create(Registries.ITEM, id("acid_proof_armor"));
    public static final TagKey<Item> UMBRELLAS = TagKey.create(Registries.ITEM, id("umbrellas"));
    public static final TagKey<Block> CORROSION_PROOF = TagKey.create(Registries.BLOCK, id("corrosion_proof"));
    public static final TagKey<EntityType<?>> IMMUNE = TagKey.create(Registries.ENTITY_TYPE, id("immune"));

    public CorrosiveRain() {
        IEventBus modBus = FMLJavaModLoadingContext.get().getModEventBus();
        ITEMS.register(modBus);
        ENCHANTMENTS.register(modBus);
        PARTICLES.register(modBus);
        SOUNDS.register(modBus);
        modBus.addListener(CorrosiveRain::addToCreativeTabs);

        ModLoadingContext.get().registerConfig(ModConfig.Type.SERVER, CorrosiveRainConfig.SERVER_SPEC);
        ModLoadingContext.get().registerConfig(ModConfig.Type.CLIENT, CorrosiveRainConfig.CLIENT_SPEC);
        CorrosiveRainNetwork.register();
        DistExecutor.unsafeRunWhenOn(Dist.CLIENT, () -> () -> CorrosiveRainClient.init(modBus));
    }

    public static ResourceLocation id(String path) {
        return new ResourceLocation(MODID, path);
    }

    private static void addToCreativeTabs(BuildCreativeModeTabContentsEvent event) {
        if (event.getTabKey() == CreativeModeTabs.TOOLS_AND_UTILITIES) {
            event.accept(UMBRELLA);
        }
    }
}
