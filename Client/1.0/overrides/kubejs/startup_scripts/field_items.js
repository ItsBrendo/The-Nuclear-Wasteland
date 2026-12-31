// Items and the block for falling_satellite.js, flares.js, life_report.js, living_land.js and radio_forecast.js: dog tags, the Weather Card, flares and Wren's tin.
StartupEvents.registry('item', event => {
  event.create('dog_tag').displayName('Dog Tag').maxStackSize(1)
    .tooltip('§8Hang it in an item frame, so somebody remembers.')
  event.create('weather_card').displayName('Weather Card').maxStackSize(1).rarity('rare')
    .tooltip('§7Right-click with a Field Radio on you.').tooltip('§7Your forecast gives storms to the minute.')
  event.create('red_flare').displayName('Red Flare').maxStackSize(16)
    .tooltip('§7Throw it. The dead walk to it, not to you.')
  event.create('green_flare').displayName('Green Flare').maxStackSize(16)
    .tooltip('§7Throw it under open sky.').tooltip('§7The next supply drone drops its crate there.')
  event.create('seed_tin').displayName('Wren\'s Seed Tin').maxStackSize(1).rarity('epic')
    .tooltip('§7Plant it on open ground in the Overworld.').tooltip('§8"Bring back the land there once was." - Wren')
})

StartupEvents.registry('block', event => {
  event.create('wrens_sapling').displayName('Wren\'s Sapling').noItem().noDrops()
    .hardness(1.5).resistance(1200).grassSoundType().lightLevel(0.5)
    .box(3, 0, 3, 13, 14, 13).noCollision().notSolid().renderType('cutout')
    .modelJson = { parent: 'minecraft:block/cross', textures: { cross: 'kubejs:block/wrens_sapling' } }
})
