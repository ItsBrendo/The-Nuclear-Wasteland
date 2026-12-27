// Configuration
const OTHERSIDE_DIM = 'deeperdarker:otherside';
const EFFECT_START_TICKS = 6000; // 5 minutes in ticks
const EFFECT_INTERVAL_TICKS = 3000; // 2.5 minutes in ticks

// Map to track time spent in Otherside per player (by UUID)
let othersideTimers = {};
let lastEffectCount = {};

PlayerEvents.tick(event => {
    let player = event.player;
    let uuid = player.uuid;

    // Only track for real players
    if (!player || !uuid) return;

    // Initialize timer and effect count if not present
    if (!(uuid in othersideTimers)) othersideTimers[uuid] = 0;
    if (!(uuid in lastEffectCount)) lastEffectCount[uuid] = 0;

    if (player.level.dimension === OTHERSIDE_DIM) {
        othersideTimers[uuid]++;

        // Show tip after 30 seconds (600 ticks) if not wearing full Warden armor and not already shown
        if (
            othersideTimers[uuid] === 600 &&
            !isWearingFullWarden(player)
        ) {
            player.tell(Text.of("Upon entering the Otherside, you feel some strange energy. Maybe you should only be here when you are truly ready.").yellow().italic());
        }

        // Only affect players in survival mode
        if (
            player.gameMode.isSurvival() &&
            othersideTimers[uuid] > EFFECT_START_TICKS &&
            !isWearingFullWarden(player)
        ) {
            applyOthersideEffects(player, uuid);
        }
    } else {
        // Reset timer and effect count if player leaves dimension
        othersideTimers[uuid] = 0;
        lastEffectCount[uuid] = 0;
    }
});

function isWearingFullWarden(player) {
    return player.getItemBySlot('head').id === 'deeperdarker:warden_helmet' &&
           player.getItemBySlot('chest').id === 'deeperdarker:warden_chestplate' &&
           player.getItemBySlot('legs').id === 'deeperdarker:warden_leggings' &&
           player.getItemBySlot('feet').id === 'deeperdarker:warden_boots';
}

// Update: Pass uuid to applyOthersideEffects for correct per-player tracking
function applyOthersideEffects(player, uuid) {
    // List of effects and lore messages to apply, in order
    const effects = [
        { id: 'minecraft:hunger', duration: 120, amplifier: 0, lore: 'An unnatural hunger gnaws at your insides, never satisfied.' },
        { id: 'minecraft:weakness', duration: 120, amplifier: 0, lore: 'Your strength fades, sapped by the oppressive atmosphere.' },
        { id: 'minecraft:mining_fatigue', duration: 120, amplifier: 0, lore: 'Your limbs feel heavy, every movement a struggle.' },
        { id: 'minecraft:nausea', duration: 120, amplifier: 0, lore: 'A strange dizziness overtakes you as the Otherside warps your senses.' },
        { id: 'minecraft:blindness', duration: 120, amplifier: 0, lore: 'Darkness closes in, blotting out the last traces of hope. You should leave while you still can.' }
    ];

    let ticksIn = othersideTimers[uuid] - EFFECT_START_TICKS;
    let effectCount = Math.floor(ticksIn / EFFECT_INTERVAL_TICKS) + 1;
    effectCount = Math.min(effectCount, effects.length);

    if (effectCount > lastEffectCount[uuid]) {
        let newEffect = effects[effectCount - 1];
        if (newEffect && newEffect.lore) {
            player.tell(Text.of(newEffect.lore).gray().italic());
        }
        lastEffectCount[uuid] = effectCount;
    }

    for (let i = 0; i < effectCount; i++) {
        let eff = effects[i];
        player.potionEffects.add(eff.id, eff.duration, eff.amplifier, false, false);
    }
}
