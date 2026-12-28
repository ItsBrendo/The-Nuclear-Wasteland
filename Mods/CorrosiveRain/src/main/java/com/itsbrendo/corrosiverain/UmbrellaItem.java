package com.itsbrendo.corrosiverain;

import com.itsbrendo.corrosiverain.client.UmbrellaPose;
import net.minecraft.ChatFormatting;
import net.minecraft.network.chat.Component;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.TooltipFlag;
import net.minecraft.world.level.Level;
import net.minecraftforge.client.extensions.common.IClientItemExtensions;

import javax.annotation.Nullable;
import java.util.List;
import java.util.function.Consumer;

/** Keeps the holder dry until the acid eats through it. Any item in the tag corrosiverain:umbrellas does the same. */
public class UmbrellaItem extends Item {
    static final int DEFAULT_DURABILITY = 60;

    public UmbrellaItem(Properties properties) {
        super(properties);
    }

    /** The config is only loaded inside a world, and this is also asked in menus outside one. */
    @Override
    public int getMaxDamage(ItemStack stack) {
        return CorrosiveRainConfig.SERVER_SPEC.isLoaded() ? CorrosiveRainConfig.UMBRELLA_DURABILITY.get() : DEFAULT_DURABILITY;
    }

    @Override
    public boolean isDamageable(ItemStack stack) {
        return getMaxDamage(stack) > 0;
    }

    @Override
    public void appendHoverText(ItemStack stack, @Nullable Level level, List<Component> tooltip, TooltipFlag flag) {
        tooltip.add(Component.translatable("item.corrosiverain.umbrella.tooltip").withStyle(ChatFormatting.GRAY));
    }

    @Override
    public void initializeClient(Consumer<IClientItemExtensions> consumer) {
        consumer.accept(new UmbrellaPose());
    }
}
