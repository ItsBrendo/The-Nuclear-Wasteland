// A bowl used on a Mooshroom gave endless free stew, which made food trivial.
// Stew is now cooked: two mushrooms, a bowl and clean water. Mooshrooms still
// drop Red Mushrooms and Glowing Mushrooms (config/incontrol/loot.json).
ItemEvents.entityInteracted('minecraft:bowl', event => {
  if (String(event.target.type) != 'minecraft:mooshroom') return
  if (String(event.hand) == 'MAIN_HAND') event.player.statusMessage = Text.of('Its milk is not safe to eat. Cook a stew instead: mushrooms and Fresh Water.').yellow()
  // The player's own game has already shown a stew, so send the real inventory again.
  event.server.scheduleInTicks(1, () => event.player.containerMenu.sendAllDataToRemote())
  event.cancel()
})

ServerEvents.recipes(event => {
  event.remove({ id: 'minecraft:mushroom_stew' })
  event.shapeless('minecraft:mushroom_stew', [
    'minecraft:bowl',
    ['minecraft:red_mushroom', 'minecraft:brown_mushroom'],
    ['minecraft:red_mushroom', 'minecraft:brown_mushroom'],
    'pamhc2foodcore:freshwateritem'
  ]).id('tnw:mushroom_stew')
})
