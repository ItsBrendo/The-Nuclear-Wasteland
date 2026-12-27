ServerEvents.recipes(event => {
  // Red Dragon Egg + 8 Lightning Rods -> Amethyst Dragon Egg
  event.shaped('iceandfire:dragonegg_amythest', [
    'LRL',
    'RER',
    'LRL'
  ], {
    L: 'minecraft:lightning_rod',
    R: 'minecraft:lightning_rod',
    E: 'iceandfire:dragonegg_red'
  }).id('kubejs:dragonegg_amythest');

  // Red Dragon Egg + 8 Packed Ice -> Blue Dragon Egg
  event.shaped('iceandfire:dragonegg_blue', [
    'IPI',
    'PEP',
    'IPI'
  ], {
    I: 'minecraft:packed_ice',
    P: 'minecraft:packed_ice',
    E: 'iceandfire:dragonegg_red'
  }).id('kubejs:dragonegg_blue');

  // Fire Dragon Heart + 8 Lightning Rods -> Lightning Dragon Heart
  event.shaped('iceandfire:lightning_dragon_heart', [
    'LRL',
    'RHR',
    'LRL'
  ], {
    L: 'minecraft:lightning_rod',
    R: 'minecraft:lightning_rod',
    H: 'iceandfire:fire_dragon_heart'
  }).id('kubejs:dragonheart_lightning');

  // Fire Dragon Heart + 8 Packed Ice -> Ice Dragon Heart
  event.shaped('iceandfire:ice_dragon_heart', [
    'IPI',
    'PHP',
    'IPI'
  ], {
    I: 'minecraft:packed_ice',
    P: 'minecraft:packed_ice',
    H: 'iceandfire:fire_dragon_heart'
  }).id('kubejs:dragonheart_ice');

  // Craft Rotten Egg using Bio Fuel and Egg
  event.shaped('iceandfire:rotten_egg', [
    'BBB',
    'BEB',
    'BBB'
  ], {
    B: 'mekanism:bio_fuel',
    E: 'minecraft:egg'
  }).id('kubejs:rottenegg_biofuel_egg');
});

// Give killer a red dragon egg with 25% chance when killing a fire dragon, show title/subtitle longer, and play sound
EntityEvents.death(event => {
  const entity = event.entity;
  const killer = event.source.player;
  if (killer && entity.type == 'iceandfire:fire_dragon') {
    // Show the title for 3 seconds (60 ticks fade in, 120 ticks stay, 40 ticks fade out)
    event.server.runCommand(
      `execute as "${killer.username}" run title @s times 60 120 40`
    );
    event.server.runCommand(
      `execute as "${killer.username}" run title @s title {"text":"Dragon Slain","color":"gold"}`
    );
    if (Math.random() < 0.25) {
      killer.give('iceandfire:dragonegg_red');
      event.server.runCommand(
        `execute as "${killer.username}" run title @s subtitle {"text":"You received a Fire Dragon Egg!","color":"green"}`
      );
      event.server.scheduleInTicks(100, () => {
        event.server.runCommand(
          `execute as "${killer.username}" run title @s subtitle {"text":"Congratulations!","color":"green"}`
        );
      });
    } else {
      killer.give('iceandfire:rotten_egg');
      event.server.runCommand(
        `execute as "${killer.username}" run title @s subtitle {"text":"You received a Rotten Egg.","color":"red"}`
      );
      event.server.scheduleInTicks(100, () => {
        event.server.runCommand(
          `execute as "${killer.username}" run title @s subtitle {"text":"Better luck next time!","color":"red"}`
        );
      });
    }
  }
});
