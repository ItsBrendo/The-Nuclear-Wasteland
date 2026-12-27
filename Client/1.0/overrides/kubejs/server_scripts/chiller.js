ServerEvents.recipes(event => {
  event.shaped('thermal:machine_chiller', [
    ' G ',
    'BMB',
    'IRI'
  ], {
    G: '#forge:glass',
    I: 'thermal:invar_gear',
    B: 'minecraft:water_bucket',
    M: 'thermal:machine_frame',
    R: 'thermal:rf_coil'
  }).id('kubejs:machine_chiller_iron_bucket');
});