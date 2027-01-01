// What each early generator gives, on the item itself. Measured on a server, 2027-01-01.
// A basic machine (infuser, crusher, smelter, enrichment chamber) uses 50 J a tick and
// 10,000 J for one item. The Heat Generator's numbers are in config/Mekanism/generators.toml.
ItemEvents.tooltip(event => {
  event.add('mekanismgenerators:heat_generator', [
    Text.gold('1 coal = about 2 items in a basic machine'),
    Text.gray('Strong, but hungry. Power comes out of the front.')
  ])
  event.add('ad_astra:coal_generator', [
    Text.gold('1 coal = 8 items in a basic machine'),
    Text.gray('Runs one machine. Power comes out of every side.')
  ])
  event.add('thermal:dynamo_stirling', [
    Text.gold('1 coal = 4 items in a basic machine'),
    Text.gray('Runs two machines')
  ])
  event.add('mekanismgenerators:wind_generator', [
    Text.gold('No fuel, works day and night'),
    Text.gray('Needs open sky. Runs two basic machines near the ground, more the higher it stands.')
  ])
  event.add('mekanismgenerators:solar_generator', [
    Text.gold('No fuel, daylight only'),
    Text.gray('Almost runs one basic machine')
  ])
  event.add('mekanismgenerators:advanced_solar_generator', [
    Text.gold('No fuel, daylight only'),
    Text.gray('Runs five basic machines')
  ])
  event.add('nuclearcraft:solar_panel_basic', [
    Text.gold('No fuel, daylight only'),
    Text.gray('Runs one basic machine. Makes nothing in the rain.')
  ])
  event.add('nuclearcraft:decay_generator', [
    Text.gold('Put blocks of uranium against it: no coal, works day and night'),
    Text.gray('Each block runs two basic machines for 30 minutes, then turns to lead'),
    Text.red('Radioactive. Keep it away from your bed.')
  ])
  event.add('mekanism:metallurgic_infuser', [
    Text.gold('Needs power from a generator next to it'),
    Text.gray('The coal you put in here is an ingredient, not fuel')
  ])
})
