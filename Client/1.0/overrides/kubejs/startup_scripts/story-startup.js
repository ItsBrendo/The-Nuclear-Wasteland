// Story items and blocks for 1.1: Dead Air, Protocol Ash and Kestrel.
StartupEvents.registry('item', event => {
  event.create('field_radio').displayName('Field Radio').maxStackSize(1)
    .tooltip('§7Right-click to hear the last transmission again')

  const tapes = {
    tape_1: ['Tape One: Ten Past Four', 'Relay 4, day one'],
    tape_2: ['Tape Two: The Overseer', 'Shelter 9, day two hundred and six'],
    tape_3: ['Tape Three: Protocol Ash', 'Silo 17, the last night'],
    tape_4: ['Tape Four: Key B', 'Meridian, Shaft 17'],
    tape_5: ['Tape Five: One Lander Left', 'Kestrel Station']
  }
  for (let id in tapes) {
    event.create(id).displayName(tapes[id][0]).maxStackSize(1)
      .texture('kubejs:item/data_tape')
      .tooltip('§7' + tapes[id][1]).tooltip('§8Right-click to play')
  }

  event.create('launch_key').displayName('Launch Key').maxStackSize(1).rarity('rare')
    .tooltip('§7Silo 17. Use it on the Launch Console.').tooltip('§cNobody should ever turn it again.')
  event.create('personnel_file').displayName('Personnel File').maxStackSize(1).rarity('rare')
    .tooltip('§7Meridian, Shaft 17. Shift foreman.').tooltip('§8The photograph is you.')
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
