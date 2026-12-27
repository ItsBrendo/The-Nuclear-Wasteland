// Add custom brewing: Fire Dragon Blood + Ice Dragon Heart -> Ice Dragon Blood
MoreJSEvents.registerPotionBrewing(event => {
    event.addCustomBrewing(
        "iceandfire:ice_dragon_heart",
        "iceandfire:fire_dragon_blood",
        "iceandfire:ice_dragon_blood"
    );

    event.addCustomBrewing(
        "iceandfire:lightning_dragon_heart",
        "iceandfire:fire_dragon_blood",
        "iceandfire:lightning_dragon_blood"
    );
});