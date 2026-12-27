// Grow Biomes O' Plenty saplings and plants from what the wasteland still has.
// Dead Leaves drop Dead Saplings, which count as a sapling here.
ServerEvents.recipes(event => {
  const saplings = {
    fir: 'minecraft:green_dye',
    redwood: 'minecraft:brown_dye',
    mahogany: 'minecraft:red_dye',
    jacaranda: 'minecraft:purple_dye',
    palm: 'minecraft:sand',
    willow: 'minecraft:lime_dye',
    maple: 'minecraft:apple',
    orange_autumn: 'minecraft:orange_dye',
    yellow_autumn: 'minecraft:yellow_dye',
    flowering_oak: 'minecraft:white_dye',
    snowblossom: 'minecraft:pink_dye',
    rainbow_birch: 'minecraft:magenta_dye',
    umbran: 'minecraft:black_dye',
    magic: 'minecraft:lapis_lazuli',
    origin: 'minecraft:clay_ball',
    hellbark: 'minecraft:netherrack'
  };
  for (let tree in saplings) {
    event.shapeless(`biomesoplenty:${tree}_sapling`, [
      '#minecraft:saplings', 'minecraft:bone_meal', saplings[tree]
    ]).id(`kubejs:${tree}_sapling`);
  }

  const plants = {
    rose: 'minecraft:red_dye',
    violet: 'minecraft:purple_dye',
    lavender: 'minecraft:magenta_dye',
    goldenrod: 'minecraft:yellow_dye',
    orange_cosmos: 'minecraft:orange_dye',
    pink_daffodil: 'minecraft:pink_dye',
    pink_hibiscus: ['minecraft:pink_dye', 'minecraft:white_dye'],
    white_petals: 'minecraft:white_dye',
    wildflower: ['minecraft:magenta_dye', 'minecraft:white_dye'],
    blue_hydrangea: 'minecraft:light_blue_dye',
    icy_iris: ['minecraft:light_blue_dye', 'minecraft:snowball'],
    wilted_lily: 'minecraft:gray_dye',
    glowflower: ['minecraft:cyan_dye', 'minecraft:glowstone_dust'],
    burning_blossom: ['minecraft:orange_dye', 'minecraft:blaze_powder'],
    clover: 'minecraft:green_dye',
    sprout: 'minecraft:lime_dye',
    cattail: 'minecraft:brown_dye',
    waterlily: ['minecraft:lily_pad', 'minecraft:pink_dye'],
    huge_lily_pad: ['minecraft:lily_pad', 'minecraft:lily_pad', 'minecraft:lily_pad', 'minecraft:lily_pad'],
    willow_vine: ['minecraft:vine', 'minecraft:lime_dye'],
    spanish_moss: ['minecraft:vine', 'minecraft:gray_dye']
  };
  for (let plant in plants) {
    event.shapeless(Item.of(`biomesoplenty:${plant}`, 2), ['minecraft:dirt', 'minecraft:bone_meal'].concat(plants[plant]))
      .id(`kubejs:${plant}`);
  }
});
