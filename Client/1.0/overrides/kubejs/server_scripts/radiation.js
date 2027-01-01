// Disable Mekanism Hazmat suit items and hide from JEI
ServerEvents.recipes(event => {
    // Mekanism Hazmat suit
    event.remove({ output: 'mekanism:hazmat_mask' });
    event.remove({ output: 'mekanism:hazmat_gown' });
    event.remove({ output: 'mekanism:hazmat_pants' });
    event.remove({ output: 'mekanism:hazmat_boots' });
    event.remove({ output: 'mekanism:module_radiation_shielding_unit' });
    event.remove({ output: 'mekanism:geiger_counter' });
    event.remove({ output: 'mekanism:module_geiger_unit' });
    event.remove({ output: 'mekanism:module_dosimeter_unit' });
    event.remove({ output: 'nuclearcraft:hazmat_mask' });
    event.remove({ output: 'nuclearcraft:hazmat_chest' });
    event.remove({ output: 'nuclearcraft:hazmat_pants' });
    event.remove({ output: 'nuclearcraft:hazmat_boots' });
    event.remove({ output: 'nuclearcraft:light' });

    // Fix: Use correct NuclearCraft hazmat item IDs and ensure all are valid
    event.shaped(
    Item.of('nuclearcraft:hazmat_boots', '{Damage:0}'),
    [
      'LWL',
      'BAB',
      'LWL'
    ],
    {
      A: 'minecraft:leather_boots',
      B: 'nuclearcraft:bioplastic',
      L: 'nuclearcraft:light',
      W: '#minecraft:wool'
    }
    ).id('kubejs:hazmat_boots_modified');

    event.shaped(
    Item.of('nuclearcraft:hazmat_pants', '{Damage:0}'),
    [
      'LWL',
      'BAB',
      'LWL'
    ],
    {
      A: 'minecraft:leather_leggings',
      B: 'nuclearcraft:bioplastic',
      L: 'nuclearcraft:light',
      W: '#minecraft:wool'
    }
    ).id('kubejs:hazmat_pants_modified');

    event.shaped(
    Item.of('nuclearcraft:hazmat_chest', '{Damage:0}'),
    [
      'LWL',
      'BAB',
      'LWL'
    ],
    {
      A: 'minecraft:leather_chestplate',
      B: 'nuclearcraft:bioplastic',
      L: 'nuclearcraft:light',
      W: '#minecraft:wool'
    }
    ).id('kubejs:hazmat_chest_modified');

    event.shaped(
    Item.of('nuclearcraft:hazmat_mask', '{Damage:0}'),
    [
      'LWL',
      'BAB',
      'LWL'
    ],
    {
      A: 'minecraft:leather_helmet',
      B: 'nuclearcraft:bioplastic',
      L: 'nuclearcraft:light',
      W: '#minecraft:wool'
    }
    ).id('kubejs:hazmat_helmet_modified');

    event.shaped(
    Item.of('nuclearcraft:light', 2),
    [
      'III',
      'GGG',
      'LLL'
    ],
    {
      I: '#forge:ingots/iron',
      G: '#forge:ingots/graphite',
      L: '#forge:ingots/lead'
    }
    ).id('kubejs:light_shielding_modified');

    // Remove original chassis recipe
    event.remove({ output: 'nuclearcraft:chassis' });

    // Shaped recipe for nuclearcraft:chassis
    event.shaped(
      'nuclearcraft:chassis',
      [
        'LSL',
        'SIS',
        'LSL'
      ],
      {
        L: '#forge:ingots/lead',
        S: '#forge:ingots/steel',
        I: '#forge:ingots/iron'
      }
    ).id('kubejs:nuclearcraft_chassis');

    // Remove original melter recipe
    event.remove({ output: 'nuclearcraft:melter' });

    // Shaped recipe for nuclearcraft:melter
    event.shaped(
      'nuclearcraft:melter',
      [
        'PSP',
        'SCS',  
        'PVP'
      ],
      {
        P: 'nuclearcraft:plate_basic',
        S: '#forge:ingots/steel',
        C: 'nuclearcraft:chassis',
        V: 'nuclearcraft:servo'
      }
    ).id('kubejs:nuclearcraft_melter');

    // Remove original fluid_infuser recipe
    event.remove({ output: 'nuclearcraft:fluid_infuser' });

    // Shaped recipe for nuclearcraft:fluid_infuser
    event.shaped(
      'nuclearcraft:fluid_infuser',
      [
        'PBP',
        'SCS',  
        'PVP'
      ],
      {
        P: 'nuclearcraft:plate_basic',
        S: '#forge:ingots/steel',
        C: 'nuclearcraft:chassis',
        V: 'nuclearcraft:servo',
        B: 'minecraft:bucket'
      }
    ).id('kubejs:fluid_infuser');

    // Remove original fluid_enricher recipe
    event.remove({ output: 'nuclearcraft:fluid_enricher' });

    // Shaped recipe for nuclearcraft:fluid_enricher
    event.shaped(
      'nuclearcraft:fluid_enricher',
      [
        'PHP',
        'SCS',  
        'PVP'
      ],
      {
        P: 'nuclearcraft:plate_basic',
        S: '#forge:ingots/steel',
        C: 'nuclearcraft:chassis',
        V: 'nuclearcraft:motor',
        H: 'minecraft:hopper'
      }
    ).id('kubejs:fluid_enricher');

    // Remove original chemical_reactor recipe
    event.remove({ output: 'nuclearcraft:chemical_reactor' });

    // Shaped recipe for nuclearcraft:chemical_reactor
    event.shaped(
      'nuclearcraft:chemical_reactor',
      [
        'PVP',
        'SCS',  
        'PMP'
      ],
      {
        P: 'nuclearcraft:plate_basic',
        S: '#forge:ingots/steel',
        C: 'nuclearcraft:chassis',
        V: 'nuclearcraft:motor',
        M: 'nuclearcraft:servo'
      }
    ).id('kubejs:chemical_reactor');


    // Add shapeless recipe: iceandfire:ice_dragon_blood + iceandfire:fire_lily -> iceandfire:frost_lily
    event.shapeless(
      Item.of('iceandfire:frost_lily'),
      [
        'iceandfire:ice_dragon_blood',
        'iceandfire:fire_lily'
      ]
    ).id('kubejs:frost_lily_from_ice_dragon_blood_and_fire_lily');

    // Add shapeless recipe: iceandfire:lightning_dragon_blood + iceandfire:fire_lily -> iceandfire:lightning_lily
    event.shapeless(
      Item.of('iceandfire:lightning_lily'),
      [
        'iceandfire:lightning_dragon_blood',
        'iceandfire:fire_lily'
      ]
    ).id('kubejs:lightning_lily_from_lightning_dragon_blood_and_fire_lily');

    
});


PlayerEvents.tick(event => {
  let player = event.player;
  let uuid = player.uuid;

  let hevSlots = [
    { slot: 'head', id: 'nuclearcraft:hev_helmet' },
    { slot: 'chest', id: 'nuclearcraft:hev_chest' },
    { slot: 'legs', id: 'nuclearcraft:hev_pants' },
    { slot: 'feet', id: 'nuclearcraft:hev_boots' }
  ];

  let hevPieces = 0;
  let hevCharged = true;

  for (let s of hevSlots) {
    let item = player.getItemBySlot(s.slot);
    if (item && item.id === s.id) {
      hevPieces++;
      // Check for charge: require at least 1 FE in each piece (change key if your mod uses a different NBT key)
      if (!item.nbt || typeof item.nbt.energy !== 'number' || item.nbt.energy <= 0) {
        hevCharged = false;
      }
    } else {
      hevCharged = false;
    }
  }

  // If full HEV suit and all pieces charged, clear poison and add fire resistance
  if (hevPieces === 4 && hevCharged) {
    if (player.hasEffect('minecraft:poison')) {
      player.removeEffect('minecraft:poison');
    }
    player.potionEffects.add('minecraft:fire_resistance', 60, 0, false, false);
  }
});


// Wasteland Radiation dose. The lethal dose is 500,000,000.
const $PlayerRadiationProvider = Java.loadClass('igentuman.nc.radiation.data.PlayerRadiationProvider');
const HEV_SUIT = {
  head: 'nuclearcraft:hev_helmet',
  chest: 'nuclearcraft:hev_chest',
  legs: 'nuclearcraft:hev_pants',
  feet: 'nuclearcraft:hev_boots'
};
const HEV_CLEANSE_PER_SECOND = 100000;
const DEATH_DOSE = 499000000;

PlayerEvents.tick(event => {
  let player = event.player;
  if (player.level.isClientSide() || player.age % 20 !== 0 || !player.isAlive()) return;
  let dose = player.getCapability($PlayerRadiationProvider.PLAYER_RADIATION).orElse(null);
  if (!dose) return;

  // NuclearCraft kills from a background thread, which can break the Corpse mod.
  // Do it here just before that happens.
  if (dose.getRadiation() >= DEATH_DOSE && !player.isCreative() && !player.isSpectator()) {
    player.server.runCommandSilent(`damage ${player.uuid} 10000 nuclearcraft:radiation`);
    return;
  }

  // A full HEV suit slowly cleans the wearer, charged or not
  for (let slot in HEV_SUIT) {
    if (player.getItemBySlot(slot).id != HEV_SUIT[slot]) return;
  }
  dose.setRadiation(Math.max(0, dose.getRadiation() - HEV_CLEANSE_PER_SECOND));
});


// Dying is not a cure. NuclearCraft resets the dose on death, so give most of it back:
// three quarters, but capped just below the first symptoms (110,000,000), so nobody respawns sick.
const DOSE_KEPT_ON_DEATH = 0.75;
const MAX_DOSE_AFTER_DEATH = 100000000;

EntityEvents.death('minecraft:player', event => {
  let player = event.entity;
  let dose = player.getCapability($PlayerRadiationProvider.PLAYER_RADIATION).orElse(null);
  if (!dose) return;
  let kept = Math.floor(Math.min(dose.getRadiation() * DOSE_KEPT_ON_DEATH, MAX_DOSE_AFTER_DEATH));
  player.server.persistentData.putLong(`dose_after_death_${player.uuid}`, kept);
});

PlayerEvents.respawned(event => {
  let player = event.player;
  let key = `dose_after_death_${player.uuid}`;
  let data = player.server.persistentData;
  if (!data.contains(key)) return;
  let dose = player.getCapability($PlayerRadiationProvider.PLAYER_RADIATION).orElse(null);
  if (!dose) return;
  dose.setRadiation(data.getLong(key));
  data.remove(key);
});
