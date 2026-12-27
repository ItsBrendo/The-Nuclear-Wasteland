// Items and the Siren block for the sieges and missions after the story.
StartupEvents.registry('item', event => {
  event.create('supply_token').displayName('Supply Token').rarity('uncommon')
    .tooltip('§7Earned from sieges and missions').tooltip('§8Trade it in the quest book: The Long Watch')
  const medals = { 1: ['Bronze', 'uncommon'], 5: ['Silver', 'rare'], 10: ['Gold', 'epic'] }
  for (let level in medals) {
    event.create('siege_medal_' + level).displayName(medals[level][0] + ' Siege Medal').maxStackSize(1).rarity(medals[level][1])
      .tooltip('§7Survived a level ' + level + ' siege')
  }
})

StartupEvents.registry('block', event => {
  event.create('siren').displayName('Siren').soundType('metal').hardness(3).resistance(1200).lightLevel(0.3)
    .tagBlock('minecraft:mineable/pickaxe')
    .textureAll('kubejs:block/siren')
    .textureSide('up', 'kubejs:block/machine_plate').textureSide('down', 'kubejs:block/machine_plate')
    .item(i => i.tooltip('§7Right-click at night, under open sky, to call a siege')
      .tooltip('§7Sneak and right-click to repeat your best level').tooltip('§8Place it outside. Things will come.'))
})
