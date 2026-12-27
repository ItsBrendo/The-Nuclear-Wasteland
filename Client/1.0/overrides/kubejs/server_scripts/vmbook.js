ServerEvents.recipes(event => {
  event.shaped(
    Item.of('minecraft:enchanted_book').enchant('veinmining:vein_mining', 1),
    [
      'PDP',
      'DBD',
      'PDP'
    ],
    {
      P: 'minecraft:diamond_pickaxe',
      D: 'minecraft:deepslate_diamond_ore',
      B: 'minecraft:book'
    }
  ).id('kubejs:veinmining_enchanted_book');
});
