ServerEvents.recipes(event => {
  event.recipes.thermal.pulverizer([
    Item.of('minecraft:netherrack')
  ], 'deeperdarker:gloomy_sculk').energy(4000);

  event.custom({
    type: 'mekanism:crushing',
    input: {
      ingredient: {
        item: 'deeperdarker:gloomy_sculk'
      }
    },
    output: {
      item: 'minecraft:netherrack'
    }
  });

  event.shaped('minecraft:netherite_upgrade_smithing_template', [
    'NSN',
    'NDN',
    'NNN'
  ], {
    S: 'minecraft:netherite_scrap',
    N: 'minecraft:netherrack',
    D: 'minecraft:diamond'
  });

  event.remove({ output: 'minecraft:netherite_upgrade_smithing_template' });

  event.shaped('4x minecraft:netherite_upgrade_smithing_template', [
    'DSD',
    'DND',
    'DDD'
  ], {
    S: 'minecraft:netherite_upgrade_smithing_template',
    N: 'minecraft:netherrack',
    D: 'minecraft:diamond'
  });

  
});