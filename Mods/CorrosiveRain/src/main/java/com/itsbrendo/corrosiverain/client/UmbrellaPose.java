package com.itsbrendo.corrosiverain.client;

import net.minecraft.client.model.HumanoidModel;
import net.minecraft.client.model.geom.ModelPart;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.entity.HumanoidArm;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.item.ItemStack;
import net.minecraftforge.client.extensions.common.IClientItemExtensions;

/** Raises the arm that holds an umbrella, so that the umbrella stands above the player's head. */
public class UmbrellaPose implements IClientItemExtensions {
    private static final HumanoidModel.ArmPose HOLD_UP = HumanoidModel.ArmPose.create("CORROSIVERAIN_UMBRELLA", false,
            (model, entity, arm) -> {
                ModelPart part = arm == HumanoidArm.RIGHT ? model.rightArm : model.leftArm;
                part.xRot = -1.35F;
                part.yRot = arm == HumanoidArm.RIGHT ? -0.35F : 0.35F;
            });

    @Override
    public HumanoidModel.ArmPose getArmPose(LivingEntity entity, InteractionHand hand, ItemStack stack) {
        return HOLD_UP;
    }
}
