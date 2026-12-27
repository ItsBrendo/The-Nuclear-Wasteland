package com.itsbrendo.acidrain;

import com.itsbrendo.acidrain.client.UmbrellaPose;
import net.minecraft.world.item.Item;
import net.minecraftforge.client.extensions.common.IClientItemExtensions;

import java.util.function.Consumer;

/** Keeps the holder dry. Any item in the tag acidrain:umbrellas does the same. */
public class UmbrellaItem extends Item {
    public UmbrellaItem(Properties properties) {
        super(properties);
    }

    @Override
    public void initializeClient(Consumer<IClientItemExtensions> consumer) {
        consumer.accept(new UmbrellaPose());
    }
}
