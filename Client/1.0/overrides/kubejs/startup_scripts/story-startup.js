// Story items and blocks for 1.1: Dead Air, The Silo and Wren.
StartupEvents.registry('item', event => {
  event.create('field_radio').displayName('Field Radio').maxStackSize(1)
    .tooltip('§eSneak + right-click: weather forecast').tooltip('§7Keep clicking for the other stations.')
    .tooltip('§7Right-click: the last message again')

  const tapes = {
    tape_1: ['Tape One: The Mast', 'From the radio mast'],
    tape_2: ['Tape Two: Hale', 'From the shelter'],
    tape_3: ['Tape Three: The Order', 'From the silo'],
    tape_4: ['Tape Four: The Mine', 'From the mine'],
    tape_5: ['Tape Five: Wren', 'From Wren']
  }
  for (let id in tapes) {
    event.create(id).displayName(tapes[id][0]).maxStackSize(1)
      .texture('kubejs:item/data_tape')
      .tooltip('§7' + tapes[id][1]).tooltip('§8Right-click to play')
  }

  event.create('launch_key').displayName('Launch Key').maxStackSize(1).rarity('rare')
    .tooltip('§7Use it on the Launch Console in the silo.').tooltip('§cNobody should ever turn it again.')
  event.create('personnel_file').displayName('Personnel File').maxStackSize(1).rarity('rare')
    .tooltip('§7Night shift foreman, the mine').tooltip('§8The photograph is you.')
  event.create('guidance_computer').displayName('Guidance Computer').maxStackSize(1).rarity('rare')
    .tooltip('§7Out of the last rocket. A NASA Workbench needs one.').tooltip('§8It still knows the way up.')
  event.create('gold_dog_tag').displayName('Gold Dog Tag').maxStackSize(1).rarity('epic').glow(true)
    .tooltip('§8Nothing left to do. Stay a while anyway.')
  event.create('wren_photo').displayName('Photograph of Two People').maxStackSize(1).rarity('epic')
    .tooltip('§7Glacio, by the fire').tooltip('§8"So you remember it happened." - Wren')
})

StartupEvents.registry('block', event => {
  for (let i = 1; i <= 5; i++) {
    event.create('tape_deck_' + i).displayName('Tape Deck').unbreakable().noDrops().lightLevel(0.4)
      .textureAll('kubejs:block/machine_plate')
      .textureSide('north', 'kubejs:block/tape_deck').textureSide('south', 'kubejs:block/tape_deck')
      .textureSide('east', 'kubejs:block/tape_deck').textureSide('west', 'kubejs:block/tape_deck')
  }
  event.create('launch_console').displayName('Launch Console').unbreakable().noDrops().lightLevel(0.5)
    .textureAll('kubejs:block/launch_console')
    .textureSide('up', 'kubejs:block/machine_plate').textureSide('down', 'kubejs:block/machine_plate')
})
