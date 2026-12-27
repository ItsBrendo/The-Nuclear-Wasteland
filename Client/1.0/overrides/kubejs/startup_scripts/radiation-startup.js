// HEV suit item properties. Must be a startup script: KubeJS rejects ItemEvents.modification in client scripts.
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
