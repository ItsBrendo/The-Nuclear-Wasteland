ServerEvents.recipes(event => {
  // Replace diamond tools with warden tools in mysticalagriculture gear recipes
  event.replaceInput(
    { id: 'mysticalagriculture:gear/inferium_axe' },
    'minecraft:diamond_axe',
    'deeperdarker:warden_axe'
  );
  event.replaceInput(
    { id: 'mysticalagriculture:gear/inferium_pickaxe' },
    'minecraft:diamond_pickaxe',
    'deeperdarker:warden_pickaxe'
  );
  event.replaceInput(
    { id: 'mysticalagriculture:gear/inferium_shovel' },
    'minecraft:diamond_shovel',
    'deeperdarker:warden_shovel'
  );
  event.replaceInput(
    { id: 'mysticalagriculture:gear/inferium_hoe' },
    'minecraft:diamond_hoe',
    'deeperdarker:warden_hoe'
  );
  event.replaceInput(
    { id: 'mysticalagriculture:gear/inferium_sword' },
    'minecraft:diamond_sword',
    'deeperdarker:warden_sword'
  );

  // Replace diamond armor with warden armor in mysticalagriculture gear recipes
  event.replaceInput(
    { id: 'mysticalagriculture:gear/inferium_helmet' },
    'minecraft:diamond_helmet',
    'deeperdarker:warden_helmet'
  );
  event.replaceInput(
    { id: 'mysticalagriculture:gear/inferium_chestplate' },
    'minecraft:diamond_chestplate',
    'deeperdarker:warden_chestplate'
  );
  event.replaceInput(
    { id: 'mysticalagriculture:gear/inferium_leggings' },
    'minecraft:diamond_leggings',
    'deeperdarker:warden_leggings'
  );
  event.replaceInput(
    { id: 'mysticalagriculture:gear/inferium_boots' },
    'minecraft:diamond_boots',
    'deeperdarker:warden_boots'
  );

  // New recipe: soulium_dust surrounding a stone block
  event.shaped(
    Item.of('mysticalagriculture:soulstone', 1),
    [
      'DDD',
      'DSD',
      'DDD'
    ],
    {
      D: 'mysticalagriculture:soulium_dust',
      S: 'aether:holystone'
    }
  ).id('kubejs:soulstone_from_soulium_dust_and_stone');
});
