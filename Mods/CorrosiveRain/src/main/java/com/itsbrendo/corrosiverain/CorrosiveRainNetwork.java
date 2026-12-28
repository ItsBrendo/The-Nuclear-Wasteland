package com.itsbrendo.corrosiverain;

import com.itsbrendo.corrosiverain.client.ClientAcidState;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraftforge.api.distmarker.Dist;
import net.minecraftforge.fml.DistExecutor;
import net.minecraftforge.network.NetworkDirection;
import net.minecraftforge.network.NetworkRegistry;
import net.minecraftforge.network.PacketDistributor;
import net.minecraftforge.network.simple.SimpleChannel;

import java.util.Optional;

/** Tells clients whether the rain in their dimension is acid. */
public final class CorrosiveRainNetwork {
    private static final String VERSION = "1";
    private static final SimpleChannel CHANNEL = NetworkRegistry.newSimpleChannel(
            CorrosiveRain.id("main"), () -> VERSION, VERSION::equals, VERSION::equals);

    private record AcidState(boolean acid) {}

    private CorrosiveRainNetwork() {}

    static void register() {
        CHANNEL.registerMessage(0, AcidState.class,
                (message, buffer) -> buffer.writeBoolean(message.acid),
                buffer -> new AcidState(buffer.readBoolean()),
                (message, context) -> {
                    context.get().enqueueWork(() -> DistExecutor.unsafeRunWhenOn(Dist.CLIENT,
                            () -> () -> ClientAcidState.set(message.acid)));
                    context.get().setPacketHandled(true);
                },
                Optional.of(NetworkDirection.PLAY_TO_CLIENT));
    }

    public static void sendTo(ServerPlayer player) {
        CHANNEL.send(PacketDistributor.PLAYER.with(() -> player),
                new AcidState(AcidWeather.get(player.serverLevel()).isAcid()));
    }

    public static void sendToAll(ServerLevel level) {
        CHANNEL.send(PacketDistributor.DIMENSION.with(level::dimension), new AcidState(AcidWeather.get(level).isAcid()));
    }
}
