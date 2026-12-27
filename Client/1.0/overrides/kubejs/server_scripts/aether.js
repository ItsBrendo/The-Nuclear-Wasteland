// Prevent Mystical Agriculture and AgriCraft seeds/soils from being used outside the Aether

BlockEvents.rightClicked(event => {
    if (event.level.dimension != 'aether:the_aether') {
        let item = event.item;
        if (!item || !item.id) return;

        // Block Mystical Agriculture seeds
        if (item.id.startsWith('mysticalagriculture:') && item.id.endsWith('_seeds')) {
            event.cancel();
        }

        // Block AgriCraft seeds for Mystical Agriculture crops
        if (
            item.id.startsWith('agricraft:seed') &&
            item.nbt &&
            (
                (item.nbt.Crop && item.nbt.Crop.startsWith('mysticalagriculture:')) ||
                (item.nbt.crops && item.nbt.crops.id && item.nbt.crops.id.startsWith('mysticalagriculture:')) ||
                (item.nbt.genes && item.nbt.genes.species && (
                    (item.nbt.genes.species.dom && item.nbt.genes.species.dom.startsWith('mysticalagriculture:')) ||
                    (item.nbt.genes.species.rec && item.nbt.genes.species.rec.startsWith('mysticalagriculture:'))
                ))
            )
        ) {
            event.cancel();
        }

        // Block Mystical Agriculture soils
        if (item.id.startsWith('mysticalagriculture:') && item.id.endsWith('_farmland')) {
            event.cancel();
        }

        // Block specific AgriCraft seeds by crop id
        const blockedSeeds = [
            'carbonation',
            'lapender',
            'amathyllis',
            'redstodendron',
            'ferranium',
            'aurigold',
            'nitor_wart',
            'diamahlia',
            'quartzanthemum'
        ];
        if (
            item.id.startsWith('agricraft:seed') &&
            item.nbt &&
            (
                (item.nbt.Crop && blockedSeeds.includes(item.nbt.Crop)) ||
                (item.nbt.crops && item.nbt.crops.id && blockedSeeds.includes(item.nbt.crops.id)) ||
                (item.nbt.genes && item.nbt.genes.species && (
                    (item.nbt.genes.species.dom && blockedSeeds.includes(item.nbt.genes.species.dom)) ||
                    (item.nbt.genes.species.rec && blockedSeeds.includes(item.nbt.genes.species.rec))
                ))
            )
        ) {
            event.cancel();
        }
    }
});

ServerEvents.recipes(event => {
  event.recipes.thermal.pulverizer([
    Item.of('minecraft:cobblestone'),
    Item.of('mysticalagriculture:prosperity_shard', 1).withChance(0.05)
  ], 'aether:holystone').energy(4000);
});