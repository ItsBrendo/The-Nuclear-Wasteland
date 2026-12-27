// Hide Mekanism radiation-related items from JEI

JEIEvents.hideItems(event => {
  event.hide('mekanism:hazmat_mask');
  event.hide('mekanism:hazmat_gown');
  event.hide('mekanism:hazmat_pants');
  event.hide('mekanism:hazmat_boots');
  event.hide('mekanism:module_radiation_shielding_unit');
  event.hide('mekanism:geiger_counter');
  event.hide('mekanism:module_geiger_unit');
  event.hide('mekanism:module_dosimeter_unit');
});


ItemEvents.tooltip(event => {
  // Hazmat Suit (NuclearCraft)
  event.add([
    'nuclearcraft:hazmat_mask',
    'nuclearcraft:hazmat_chest',
    'nuclearcraft:hazmat_pants',
    'nuclearcraft:hazmat_boots'
  ], [
    Text.gold('When worn as Full Set:'),
    Text.gold('- 70% Wasteland Radiation Reduction')
  ]);

  event.add([
    'nuclearcraft:hev_helmet',
    'nuclearcraft:hev_chest',
    'nuclearcraft:hev_pants',
    'nuclearcraft:hev_boots'
  ], [
    Text.gold('When worn as Full Set:'),
    Text.gold('- Full Wasteland Radiation protection'),
    Text.gold('- Passively removes Wasteland Radiation'),
    Text.gray(' '),
    Text.aqua('When charged:'),
    Text.aqua('- Full Protection from Fall Damage'),
    Text.aqua('- Full Protection from Fire & Lava'),
    Text.aqua('- Reduced Poison Effect from Toxic Sources')
  ]);

  event.add([
    'mekanism:hazmat_mask',
    'mekanism:hazmat_gown',
    'mekanism:hazmat_pants',
    'mekanism:hazmat_boots',
    'mekanism:module_radiation_shielding_unit',
    'mekanism:geiger_counter',
    'mekanism:dosimeter',
    'mekanism:module_geiger_unit',
    'mekanism:module_dosimeter_unit'
  ], [
    Text.red('This item is disabled in The Nuclear Wasteland. Use NuclearCraft Items instead.'),
    Text.red('This item can not be crafted or seen in the JEI.'),
  ]);

  // Add lore to radaway
  event.add('nuclearcraft:radaway', [
    Text.yellow('Please use the recipe from NuclearCraft (Create does not support this item)')
  ]);
});

ItemEvents.modification(event => {
  // HEV Suit (NuclearCraft)
  event.modify('nuclearcraft:hev_helmet', item => {
    item.fireResistant = true;
    item.rarity = 'EPIC';
  });
  event.modify('nuclearcraft:hev_chest', item => {
    item.fireResistant = true;
    item.rarity = 'EPIC';
  });
  event.modify('nuclearcraft:hev_pants', item => {
    item.fireResistant = true;
    item.rarity = 'EPIC';
  });
  event.modify('nuclearcraft:hev_boots', item => {
    item.fireResistant = true;
    item.rarity = 'EPIC';
  });

  // Hazmat Suit (NuclearCraft)
  event.modify('nuclearcraft:hazmat_mask', item => {
    item.rarity = 'RARE';
  });
  event.modify('nuclearcraft:hazmat_chest', item => {
    item.rarity = 'RARE';
  });
  event.modify('nuclearcraft:hazmat_pants', item => {
    item.rarity = 'RARE';
  });
  event.modify('nuclearcraft:hazmat_boots', item => {
    item.rarity = 'RARE';
  });
});