package com.itsbrendo.corrosiverain;

import com.itsbrendo.corrosiverain.world.Corrosion;
import com.mojang.brigadier.arguments.IntegerArgumentType;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.commands.Commands;
import net.minecraft.core.BlockPos;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.LivingEntity;
import net.minecraftforge.event.RegisterCommandsEvent;
import net.minecraftforge.event.TagsUpdatedEvent;
import net.minecraftforge.event.TickEvent;
import net.minecraftforge.event.entity.living.LivingEvent;
import net.minecraftforge.event.entity.player.PlayerEvent;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;
import net.minecraftforge.fml.event.config.ModConfigEvent;

@Mod.EventBusSubscriber(modid = CorrosiveRain.MODID)
public final class CorrosiveRainEvents {
    private CorrosiveRainEvents() {}

    @SubscribeEvent
    public static void onLevelTick(TickEvent.LevelTickEvent event) {
        if (event.phase != TickEvent.Phase.END || !(event.level instanceof ServerLevel level)) return;
        AcidWeather weather = AcidWeather.get(level);
        weather.tick(level);
        if (weather.isAcid() && level.isRaining()) {
            Corrosion.tick(level);
        }
    }

    @SubscribeEvent
    public static void onLivingTick(LivingEvent.LivingTickEvent event) {
        LivingEntity entity = event.getEntity();
        if (entity.level() instanceof ServerLevel level) {
            AcidExposure.tick(level, entity);
        }
    }

    @SubscribeEvent
    public static void onLogin(PlayerEvent.PlayerLoggedInEvent event) {
        if (event.getEntity() instanceof ServerPlayer player) CorrosiveRainNetwork.sendTo(player);
    }

    @SubscribeEvent
    public static void onLogout(PlayerEvent.PlayerLoggedOutEvent event) {
        AcidExposure.forget(event.getEntity());
    }

    @SubscribeEvent
    public static void onChangeDimension(PlayerEvent.PlayerChangedDimensionEvent event) {
        if (event.getEntity() instanceof ServerPlayer player) CorrosiveRainNetwork.sendTo(player);
    }

    @SubscribeEvent
    public static void onRespawn(PlayerEvent.PlayerRespawnEvent event) {
        AcidExposure.forget(event.getEntity());
        if (event.getEntity() instanceof ServerPlayer player) CorrosiveRainNetwork.sendTo(player);
    }

    @SubscribeEvent
    public static void onTagsUpdated(TagsUpdatedEvent event) {
        Corrosion.clearRules();
    }

    @Mod.EventBusSubscriber(modid = CorrosiveRain.MODID, bus = Mod.EventBusSubscriber.Bus.MOD)
    public static final class ModBus {
        private ModBus() {}

        @SubscribeEvent
        public static void onConfig(ModConfigEvent event) {
            if (event.getConfig().getSpec() == CorrosiveRainConfig.SERVER_SPEC) Corrosion.clearRules();
        }
    }

    @SubscribeEvent
    public static void onRegisterCommands(RegisterCommandsEvent event) {
        event.getDispatcher().register(Commands.literal("corrosiverain")
                .requires(source -> source.hasPermission(2))
                .then(Commands.literal("start")
                        .executes(context -> start(context.getSource(), 300))
                        .then(Commands.argument("seconds", IntegerArgumentType.integer(1, 100000))
                                .executes(context -> start(context.getSource(), IntegerArgumentType.getInteger(context, "seconds")))))
                .then(Commands.literal("stop").executes(context -> stop(context.getSource())))
                .then(Commands.literal("status").executes(context -> status(context.getSource()))));
    }

    private static int start(CommandSourceStack source, int seconds) {
        ServerLevel level = source.getLevel();
        if (!AcidWeather.isAcidDimension(level)) {
            source.sendFailure(Component.translatable("commands.corrosiverain.wrong_dimension", level.dimension().location().toString()));
            return 0;
        }
        source.getServer().overworld().setWeatherParameters(0, seconds * 20, true, level.getLevelData().isThundering());
        AcidWeather.get(level).startNow(level);
        source.sendSuccess(() -> Component.translatable("commands.corrosiverain.start", seconds), true);
        return 1;
    }

    private static int stop(CommandSourceStack source) {
        ServerLevel level = source.getLevel();
        AcidWeather.get(level).setAcid(level, false);
        source.sendSuccess(() -> Component.translatable("commands.corrosiverain.stop"), true);
        return 1;
    }

    private static int status(CommandSourceStack source) {
        ServerLevel level = source.getLevel();
        boolean acid = AcidWeather.get(level).isAcid();
        boolean here = AcidWeather.isAcidRainingAt(level, BlockPos.containing(source.getPosition()));
        source.sendSuccess(() -> Component.translatable(!acid ? "commands.corrosiverain.status.clear"
                : here ? "commands.corrosiverain.status.here" : "commands.corrosiverain.status.sheltered"), false);
        return acid ? 1 : 0;
    }
}
