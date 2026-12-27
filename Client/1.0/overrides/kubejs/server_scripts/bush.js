LootJS.modifiers(event => {
  event
    .addLootTableModifier('biomesoplenty:blocks/bush')
    .addLoot({item: 'minecraft:stick', count: 3});
});