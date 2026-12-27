// Recipes for items that nothing in the pack could make, drop or grow.
// Most of them come from biomes, dimensions and structures that don't exist here.
ServerEvents.recipes(event => {
  const around = (result, count, outer, middle) =>
    event.shaped(Item.of(result, count), ['OOO', 'OMO', 'OOO'], { O: outer, M: middle })
      .id(`kubejs:dead_ends/${result.replace(':', '_')}`);
  const mix = (result, count, ingredients) =>
    event.shapeless(Item.of(result, count), ingredients).id(`kubejs:dead_ends/${result.replace(':', '_')}`);

  // Stone
  around('quark:limestone', 8, 'minecraft:stone', 'minecraft:white_dye');
  around('quark:jasper', 8, 'minecraft:stone', 'minecraft:red_dye');
  around('quark:shale', 8, 'minecraft:stone', 'minecraft:light_blue_dye');
  around('quark:myalite', 8, 'minecraft:stone', 'minecraft:magenta_dye');
  around('quark:permafrost', 8, 'minecraft:stone', 'minecraft:snowball');
  around('ad_astra:permafrost', 8, 'minecraft:deepslate', 'minecraft:snowball');
  around('ad_astra:conglomerate', 8, 'minecraft:stone', 'minecraft:gravel');
  around('ad_astra:moon_deepslate', 8, 'minecraft:deepslate', 'ad_astra:moon_sand');
  around('biomesoplenty:brimstone', 8, 'minecraft:netherrack', 'thermal:sulfur');

  // Sand
  around('biomesoplenty:white_sand', 8, 'minecraft:sand', 'minecraft:white_dye');
  around('biomesoplenty:orange_sand', 8, 'minecraft:sand', 'minecraft:orange_dye');
  around('biomesoplenty:black_sand', 8, 'minecraft:sand', 'minecraft:black_dye');

  // Crystals
  mix('biomesoplenty:rose_quartz_chunk', 1, ['minecraft:amethyst_shard', 'minecraft:pink_dye']);
  mix('quark:blue_corundum', 1, ['minecraft:amethyst_block', 'minecraft:blue_dye']);
  mix('quark:yellow_corundum', 1, ['minecraft:amethyst_block', 'minecraft:yellow_dye']);
  mix('quark:indigo_corundum', 1, ['minecraft:amethyst_block', 'minecraft:lapis_lazuli']);

  // Saplings, in the same style as plants.js
  const saplings = {
    'quark:ancient_sapling': 'minecraft:echo_shard',
    'quark:blue_blossom_sapling': 'minecraft:blue_dye',
    'quark:lavender_blossom_sapling': 'minecraft:amethyst_shard',
    'quark:orange_blossom_sapling': 'minecraft:carrot',
    'quark:yellow_blossom_sapling': 'minecraft:glowstone_dust',
    'quark:red_blossom_sapling': 'minecraft:beetroot',
    'thermal:rubberwood_sapling': 'minecraft:slime_ball',
    'minecraft:azalea': 'minecraft:moss_block'
  };
  for (let sapling in saplings) mix(sapling, 1, ['#minecraft:saplings', 'minecraft:bone_meal', saplings[sapling]]);
  mix('minecraft:flowering_azalea', 1, ['minecraft:azalea', 'minecraft:pink_dye']);

  // Wood from Glacio and the giant mushrooms of Venus and Mars
  around('ad_astra:glacian_log', 8, '#minecraft:logs', 'ad_astra:ice_shard');
  mix('ad_astra:aeronos_stem', 2, ['ad_astra:aeronos_mushroom', 'minecraft:bone_meal', '#minecraft:logs']);
  mix('ad_astra:aeronos_cap', 2, ['ad_astra:aeronos_mushroom', 'minecraft:bone_meal', 'minecraft:red_mushroom']);
  mix('ad_astra:strophar_stem', 2, ['ad_astra:strophar_mushroom', 'minecraft:bone_meal', '#minecraft:logs']);
  mix('ad_astra:strophar_cap', 2, ['ad_astra:strophar_mushroom', 'minecraft:bone_meal', 'minecraft:red_mushroom']);

  // Flowers. The stick keeps them apart from the Biomes O' Plenty flowers in plants.js.
  const flowers = {
    dandelion: 'minecraft:yellow_dye',
    poppy: 'minecraft:red_dye',
    blue_orchid: 'minecraft:light_blue_dye',
    allium: 'minecraft:magenta_dye',
    azure_bluet: 'minecraft:light_gray_dye',
    orange_tulip: 'minecraft:orange_dye',
    pink_tulip: 'minecraft:pink_dye',
    red_tulip: ['minecraft:red_dye', 'minecraft:lime_dye'],
    white_tulip: ['minecraft:white_dye', 'minecraft:lime_dye'],
    oxeye_daisy: ['minecraft:white_dye', 'minecraft:yellow_dye'],
    cornflower: 'minecraft:blue_dye',
    lily_of_the_valley: 'minecraft:white_dye',
    sunflower: ['minecraft:yellow_dye', 'minecraft:yellow_dye'],
    lilac: ['minecraft:magenta_dye', 'minecraft:magenta_dye'],
    rose_bush: ['minecraft:red_dye', 'minecraft:red_dye'],
    peony: ['minecraft:pink_dye', 'minecraft:pink_dye'],
    pink_petals: ['minecraft:pink_dye', 'minecraft:white_dye'],
    torchflower: ['minecraft:orange_dye', 'minecraft:blaze_powder'],
    pitcher_plant: ['minecraft:cyan_dye', 'minecraft:purple_dye']
  };
  for (let flower in flowers) {
    mix(`minecraft:${flower}`, 2, ['minecraft:dirt', 'minecraft:bone_meal', 'minecraft:stick'].concat(flowers[flower]));
  }

  // Biomes O' Plenty ground plants
  const foliage = {
    barley: 'minecraft:wheat',
    bush: 'minecraft:green_dye',
    bramble: ['minecraft:vine', 'minecraft:red_dye'],
    dune_grass: 'minecraft:sand',
    high_grass: ['minecraft:wheat_seeds', 'minecraft:lime_dye'],
    reed: 'minecraft:sugar_cane',
    sea_oats: ['minecraft:sand', 'minecraft:wheat'],
    tundra_shrub: ['minecraft:snowball', 'minecraft:green_dye'],
    watergrass: ['minecraft:sugar_cane', 'minecraft:lime_dye'],
    tall_lavender: ['biomesoplenty:lavender', 'biomesoplenty:lavender'],
    glowing_moss_block: ['minecraft:moss_block', 'minecraft:glowstone_dust'],
    glowworm_silk: ['minecraft:string', 'minecraft:glowstone_dust'],
    hanging_cobweb: ['minecraft:string', 'minecraft:string']
  };
  for (let plant in foliage) mix(`biomesoplenty:${plant}`, 2, ['minecraft:stick', 'minecraft:bone_meal'].concat(foliage[plant]));

  // Planet globes
  const globes = {
    earth: 'minecraft:dirt', moon: 'ad_astra:moon_stone', mars: 'ad_astra:mars_stone', venus: 'ad_astra:venus_stone',
    mercury: 'ad_astra:mercury_stone', glacio: 'ad_astra:glacio_stone'
  };
  for (let planet in globes) mix(`ad_astra:${planet}_globe`, 1, ['minecraft:iron_ingot', 'minecraft:glass', globes[planet]]);

  mix('minecraft:torchflower_seeds', 1, ['minecraft:torchflower']);
  mix('minecraft:pitcher_pod', 1, ['minecraft:pitcher_plant']);

  // Cave and Nether plants
  mix('minecraft:moss_block', 2, ['minecraft:dirt', 'minecraft:vine', 'minecraft:bone_meal']);
  mix('minecraft:hanging_roots', 2, ['minecraft:moss_block', 'minecraft:stick']);
  mix('minecraft:rooted_dirt', 1, ['minecraft:dirt', 'minecraft:hanging_roots']);
  mix('minecraft:small_dripleaf', 2, ['minecraft:moss_block', 'minecraft:clay_ball']);
  mix('minecraft:big_dripleaf', 1, ['minecraft:small_dripleaf', 'minecraft:bone_meal']);
  mix('minecraft:spore_blossom', 1, ['minecraft:moss_block', 'minecraft:pink_dye', 'minecraft:glowstone_dust']);
  mix('minecraft:weeping_vines', 1, ['minecraft:vine', 'minecraft:red_dye']);
  mix('minecraft:twisting_vines', 1, ['minecraft:vine', 'minecraft:cyan_dye']);
  mix('minecraft:crimson_roots', 1, ['minecraft:crimson_fungus', 'minecraft:bone_meal']);
  mix('minecraft:warped_roots', 1, ['minecraft:warped_fungus', 'minecraft:bone_meal']);
  mix('minecraft:nether_sprouts', 1, ['minecraft:warped_roots', 'minecraft:bone_meal']);
  around('minecraft:shroomlight', 4, 'minecraft:red_mushroom', 'minecraft:glowstone');
  around('minecraft:warped_wart_block', 4, 'minecraft:warped_fungus', 'minecraft:cyan_dye');
  mix('quark:glow_shroom', 1, ['minecraft:brown_mushroom', 'minecraft:glowstone_dust']);
  mix('biomesoplenty:glowshroom', 1, ['minecraft:red_mushroom', 'minecraft:glowstone_dust']);
  mix('biomesoplenty:toadstool', 1, ['minecraft:brown_mushroom', 'minecraft:orange_dye']);

  // Vanilla treasure that only existed in the Nether, the End, villages and mansions
  event.shaped('minecraft:elytra', ['MNM', 'MCM', 'M M'], {
    M: 'minecraft:phantom_membrane', N: 'minecraft:nether_star', C: 'deeperdarker:soul_crystal'
  }).id('kubejs:dead_ends/elytra');
  event.shaped('minecraft:totem_of_undying', ['GEG', 'GAG', ' G '], {
    G: 'minecraft:gold_block', E: 'minecraft:emerald_block', A: 'minecraft:enchanted_golden_apple'
  }).id('kubejs:dead_ends/totem_of_undying');
  event.shaped(Item.of('minecraft:shulker_shell', 2), ['EPE', 'O O'], {
    E: 'minecraft:echo_shard', P: 'minecraft:ender_pearl', O: 'minecraft:obsidian'
  }).id('kubejs:dead_ends/shulker_shell');
  event.shaped('minecraft:golden_horse_armor', ['G G', 'GLG', 'G G'], {
    G: 'minecraft:gold_ingot', L: 'minecraft:leather'
  }).id('kubejs:dead_ends/golden_horse_armor');
  event.shaped('minecraft:bell', ['SSS', 'GGG', 'GNG'], {
    S: 'minecraft:stick', G: 'minecraft:gold_ingot', N: 'minecraft:gold_nugget'
  }).id('kubejs:dead_ends/bell');
  event.shaped('minecraft:goat_horn', ['B  ', 'BB ', ' BB'], { B: 'minecraft:bone' }).id('kubejs:dead_ends/goat_horn');
  event.shaped('minecraft:bundle', ['SLS', 'L L', 'LLL'], {
    S: 'minecraft:string', L: 'minecraft:leather'
  }).id('kubejs:dead_ends/bundle');

  // Armour trims: any trim from the Ancient City can be recut into the others
  const trims = {
    coast: 'minecraft:prismarine_shard', dune: 'minecraft:sandstone', eye: 'minecraft:ender_eye', host: 'minecraft:terracotta',
    raiser: 'minecraft:iron_block', rib: 'minecraft:bone_block', sentry: 'minecraft:cobblestone', shaper: 'minecraft:clay',
    snout: 'minecraft:gold_block', spire: 'minecraft:amethyst_block', tide: 'minecraft:lapis_block', vex: 'minecraft:emerald',
    wayfinder: 'minecraft:compass', wild: 'minecraft:mossy_cobblestone'
  };
  for (let trim in trims) {
    mix(`minecraft:${trim}_armor_trim_smithing_template`, 1, [
      ['minecraft:ward_armor_trim_smithing_template', 'minecraft:silence_armor_trim_smithing_template'],
      trims[trim], 'minecraft:diamond'
    ]);
  }

  // Pottery sherds, carved from brick
  ['angler', 'archer', 'arms_up', 'blade', 'brewer', 'burn', 'danger', 'explorer', 'friend', 'heart', 'heartbreak',
    'howl', 'miner', 'mourner', 'plenty', 'prize', 'sheaf', 'shelter', 'skull', 'snort'].forEach(sherd =>
    event.stonecutting(`minecraft:${sherd}_pottery_sherd`, 'minecraft:brick').id(`kubejs:dead_ends/${sherd}_pottery_sherd`));

  // Rats
  mix('rats:garbage_pile', 1, ['minecraft:dirt', 'minecraft:rotten_flesh', 'minecraft:bone']);
  mix('rats:charged_creeper_chunk', 1, ['minecraft:gunpowder', 'minecraft:gunpowder', 'minecraft:redstone_block', 'minecraft:rotten_flesh']);
  mix('rats:raw_plastic', 2, ['minecraft:slime_ball', 'minecraft:coal', 'minecraft:bone_meal']);
});
