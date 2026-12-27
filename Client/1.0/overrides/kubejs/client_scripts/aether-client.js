// Add lore to Mystical Agriculture and relevant AgriCraft seeds/soils indicating Aether-only usage

ItemEvents.tooltip(event => {
  event.add([
    /mysticalagriculture:.*_seeds/,
    /mysticalagriculture:.*_farmland/
  ], [
    Text.red('You can only use this item in the Aether!')
  ]);

  // Only AgriCraft seeds with mysticalagriculture crop NBT
  event.addAdvanced('agricraft:seed', (item, advanced, text) => {
    if (
      (item.nbt && (
        (item.nbt.Crop && item.nbt.Crop.startsWith('mysticalagriculture:')) ||
        (item.nbt.crops && item.nbt.crops.id && item.nbt.crops.id.startsWith('mysticalagriculture:')) ||
        (item.nbt.genes && item.nbt.genes.species && (
          (item.nbt.genes.species.dom && item.nbt.genes.species.dom.startsWith('mysticalagriculture:')) ||
          (item.nbt.genes.species.rec && item.nbt.genes.species.rec.startsWith('mysticalagriculture:'))
        ))
      ))
    ) {
      text.add(Text.red('You can only use this item in the Aether!'));
    }
  });
});
