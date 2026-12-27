package com.itsbrendo.acidrain;

import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.effect.MobEffect;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.monster.Enemy;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ArmorItem;
import net.minecraft.world.item.ItemStack;
import net.minecraftforge.registries.ForgeRegistries;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

/** Hurts players and mobs that stand in acid rain. */
public final class AcidExposure {
    private static final int CHECK_TICKS = 5;
    private static final float LAST_HEALTH = 1.0F;
    private static final Map<UUID, Exposure> PLAYERS = new HashMap<>();

    private static final class Exposure {
        int wetTicks;
        int ticksSinceHit;
    }

    private AcidExposure() {}

    static void forget(Player player) {
        PLAYERS.remove(player.getUUID());
    }

    static void tick(ServerLevel level, LivingEntity entity) {
        if (entity instanceof ServerPlayer player) {
            if (player.tickCount % CHECK_TICKS == 0) tickPlayer(level, player);
        } else if (entity instanceof Mob mob && (mob.tickCount + mob.getId()) % AcidRainConfig.MOB_INTERVAL.get() == 0) {
            tickMob(level, mob);
        }
    }

    private static void tickPlayer(ServerLevel level, ServerPlayer player) {
        boolean vulnerable = AcidRainConfig.HURT_PLAYERS.get() && player.isAlive() && !player.isCreative() && !player.isSpectator();
        if (!vulnerable || !isExposed(level, player)) {
            // Drying off takes half as long as getting wet, so hopping between trees does not reset the grace period
            Exposure exposure = PLAYERS.get(player.getUUID());
            if (exposure != null && (exposure.wetTicks -= CHECK_TICKS * 2) <= 0) forget(player);
            return;
        }

        int interval = AcidRainConfig.PLAYER_INTERVAL.get();
        int grace = AcidRainConfig.GRACE_SECONDS.get() * 20;
        Exposure exposure = PLAYERS.computeIfAbsent(player.getUUID(), id -> new Exposure());
        exposure.wetTicks = Math.min(exposure.wetTicks + CHECK_TICKS, grace + interval);
        exposure.ticksSinceHit += CHECK_TICKS;
        if (exposure.wetTicks < grace || exposure.ticksSinceHit < interval) return;
        exposure.ticksSinceHit = 0;

        if (shelteredByUmbrella(player)) return;
        float exposed = 1.0F - armorProtection(player);
        if (exposed <= 0.001F) return;

        hurt(level, player, (float) (AcidRainConfig.PLAYER_DAMAGE.get() * exposed), AcidRainConfig.PLAYERS_CAN_DIE.get());
        applyEffects(player);
    }

    private static void tickMob(ServerLevel level, Mob mob) {
        AcidRainConfig.MobTargets targets = AcidRainConfig.MOB_TARGETS.get();
        if (targets == AcidRainConfig.MobTargets.NONE || !AcidWeather.get(level).isAcid()) return;
        boolean hostile = mob instanceof Enemy;
        if (targets == AcidRainConfig.MobTargets.PEACEFUL && hostile || targets == AcidRainConfig.MobTargets.HOSTILE && !hostile) return;
        if (mob.getType().is(AcidRain.IMMUNE) || !isExposed(level, mob)) return;
        hurt(level, mob, AcidRainConfig.MOB_DAMAGE.get().floatValue(), AcidRainConfig.MOBS_CAN_DIE.get());
    }

    private static boolean isExposed(ServerLevel level, LivingEntity entity) {
        return AcidWeather.isAcidRainingAt(level, BlockPos.containing(entity.getX(), entity.getEyeY(), entity.getZ()));
    }

    private static void hurt(ServerLevel level, LivingEntity entity, float amount, boolean canDie) {
        if (!canDie) amount = Math.min(amount, entity.getHealth() - LAST_HEALTH);
        if (amount <= 0.0F) return;
        entity.hurt(new DamageSource(level.registryAccess().registryOrThrow(Registries.DAMAGE_TYPE)
                .getHolderOrThrow(AcidRain.ACID_DAMAGE)), amount);
    }

    private static boolean shelteredByUmbrella(Player player) {
        if (!AcidRainConfig.UMBRELLA_PROTECTS.get()) return false;
        for (InteractionHand hand : InteractionHand.values()) {
            ItemStack stack = player.getItemInHand(hand);
            if (stack.is(AcidRain.UMBRELLAS)) {
                stack.hurtAndBreak(AcidRainConfig.UMBRELLA_WEAR.get(), player, p -> p.broadcastBreakEvent(hand));
                return true;
            }
        }
        return false;
    }

    /** Returns the share of acid that armour keeps off, from 0 to 1, and wears down ordinary armour. */
    private static float armorProtection(Player player) {
        return protection(player, EquipmentSlot.HEAD, AcidRainConfig.HEAD_SHARE.get())
                + protection(player, EquipmentSlot.CHEST, AcidRainConfig.CHEST_SHARE.get())
                + protection(player, EquipmentSlot.LEGS, AcidRainConfig.LEGS_SHARE.get())
                + protection(player, EquipmentSlot.FEET, AcidRainConfig.FEET_SHARE.get());
    }

    private static float protection(Player player, EquipmentSlot slot, double share) {
        ItemStack stack = player.getItemBySlot(slot);
        if (stack.is(AcidRain.ACID_PROOF_ARMOR) || stack.getEnchantmentLevel(AcidRain.ACID_WARD.get()) > 0) return (float) share;
        if (!(stack.getItem() instanceof ArmorItem)) return 0.0F;
        stack.hurtAndBreak(AcidRainConfig.ARMOR_WEAR.get(), player, p -> p.broadcastBreakEvent(slot));
        return (float) (share * AcidRainConfig.ORDINARY_ARMOR.get());
    }

    private static void applyEffects(Player player) {
        for (String entry : AcidRainConfig.EFFECTS.get()) {
            String[] parts = entry.split(",");
            MobEffect effect = ForgeRegistries.MOB_EFFECTS.getValue(new ResourceLocation(parts[0]));
            // Letting a running effect finish keeps poison and wither ticking instead of restarting their timer
            if (effect != null && !player.hasEffect(effect)) {
                player.addEffect(new MobEffectInstance(effect, Integer.parseInt(parts[1]) * 20, Integer.parseInt(parts[2]) - 1));
            }
        }
    }
}
