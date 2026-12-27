ServerEvents.recipes(event => {
  event.recipes.thermal.pulverizer([
    Item.of('minecraft:glowstone_dust'),
    Item.of('minecraft:sweet_berries')
  ], 'deeperdarker:bloom_berries').energy(4000);

  event.custom({
    type: 'mekanism:crushing',
    input: {
      ingredient: {
        item: 'minecraft:sweet_berries'
      }
    },
    output: {
      item: 'minecraft:glowstone_dust'
    }
  });

  event.recipes.thermal.pulverizer([
    Item.of('minecraft:glowstone_dust')
  ], 'deeperdarker:glowing_roots').energy(4000);

  event.custom({
    type: 'mekanism:crushing',
    input: {
      ingredient: {
        item: 'deeperdarker:glowing_roots'
      }
    },
    output: {
      item: 'minecraft:glowstone_dust'
    }
  });

  event.recipes.thermal.pulverizer([
    Item.of('minecraft:glowstone_dust')
  ], 'deeperdarker:glowing_flowers').energy(4000);

  event.custom({
    type: 'mekanism:crushing',
    input: {
      ingredient: {
        item: 'deeperdarker:glowing_flowers'
      }
    },
    output: {
      item: 'minecraft:glowstone_dust'
    }
  });

  // Remove specific recipes
  event.remove({ id: 'mekanism:processing/refined_glowstone/ingot_to_dust' });
  event.remove({ id: 'create:crushing/prismarine_crystals' });
  event.remove({ id: 'create:filling/glowstone' });
});

LootJS.modifiers(event => {
    event.addLootTableModifier('monsterplus:entities/glow_skeleton').removeLoot('minecraft:glowstone_dust');
});