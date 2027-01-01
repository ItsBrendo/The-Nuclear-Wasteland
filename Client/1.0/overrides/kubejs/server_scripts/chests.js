// Quark swaps the vanilla chest recipe for one per kind of wood, but only for the woods it knows.
// Eight planks of dead wood, fir, redwood and other mods' trees made nothing, so they make a plain
// chest here, and eight logs make four, as with the other woods.
ServerEvents.recipes(event => {
  const planks = /^((biomesoplenty|ad_astra|deeperdarker|thermal):.*_planks|quark:vertical_.*_planks)$/
  const logs = /^(biomesoplenty|ad_astra|thermal):.*_(log|wood)$/
  event.shaped('minecraft:chest', ['PPP', 'P P', 'PPP'], { P: planks }).id('tnw:chest_from_modded_planks')
  event.shaped('4x minecraft:chest', ['LLL', 'L L', 'LLL'], { L: logs }).id('tnw:chests_from_modded_logs')
})
