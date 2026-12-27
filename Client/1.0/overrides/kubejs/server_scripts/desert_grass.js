LootJS.modifiers(function(event) {
  // Each item gets its own loot pool with a 5% chance
  var items = [
    'minecraft:sugar_cane',
    'minecraft:wheat_seeds',
    'minecraft:pumpkin_seeds',
    'minecraft:melon_seeds',
    'minecraft:beetroot_seeds',
    'minecraft:potato'
  ];
  for (var i = 0; i < items.length; i++) {
    event
      .addLootTableModifier('biomesoplenty:blocks/desert_grass')
      .randomChance(0.05)
      .addLoot({ item: items[i], count: 1 });

    event
      .addLootTableModifier('biomesoplenty:blocks/dead_grass')
      .randomChance(0.05)
      .addLoot({ item: items[i], count: 1 });
  }

  // 5% chance for normal minecraft grass to drop mysticalagriculture:inferium_seeds
  event
    .addLootTableModifier('minecraft:blocks/grass')
    .randomChance(0.05)
    .addLoot({ item: 'mysticalagriculture:inferium_seeds', count: 1 });
});