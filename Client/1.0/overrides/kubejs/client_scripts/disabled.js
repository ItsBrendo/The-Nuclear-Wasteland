const blockedSeeds = [
    'mysticalagriculture:carbonation_seed',
    'mysticalagriculture:lapender_seed',
    'mysticalagriculture:amathyllis_seed',
    'mysticalagriculture:redstodendron_seed',
    'mysticalagriculture:ferranium_seed',
    'mysticalagriculture:aurigold_seed',
    'mysticalagriculture:nitor_wart_seed',
    'mysticalagriculture:diamahlia_seed',
    'mysticalagriculture:quartzanthemum_seed'
];

JEIEvents.hideItems(event => {
    event.hide(blockedSeeds);
});

ItemEvents.tooltip(event => {
    blockedSeeds.forEach(seed => {
        event.add(seed, [Text.of('Seed disabled').red()]);
    });
});