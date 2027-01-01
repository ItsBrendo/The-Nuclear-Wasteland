// The poisoned water of the Overworld eats wooden boats: each one carries a player for BOAT_SECONDS
// in all, and then falls apart. Only a few seconds, as a deterrent. Asked for by Brendan, 2027-01-01.
// The Scrap Raft is the way across that lasts. It is the vanilla bamboo raft with another recipe,
// name and texture (assets/minecraft), so a client without those can still join and use it.
const BoatClass = Java.loadClass('net.minecraft.world.entity.vehicle.Boat')

const BOAT_SECONDS = 5
// Seconds left at which the players on board are told.
const BOAT_WARN = [4, 3, 2, 1]

HINTS.boat = ['The water eats wood. A wooden boat falls apart after about ' + BOAT_SECONDS + ' seconds. Get back to the shore.',
  'A Scrap Raft does not rot: three iron ingots on top of three barrels.']

function boatIsScrap(boat) {
  return /^minecraft:(chest_)?boat$/.test(String(boat.type)) && String(boat.variant.getSerializedName()) == 'bamboo'
}

function boatSay(boat, text) {
  boat.passengers.forEach(rider => { if (rider.isPlayer()) rider.setStatusMessage(Text.of(text)) })
}

function boatSound(boat, sound, volume, pitch) {
  boat.server.runCommandSilent('execute in minecraft:overworld run playsound ' + sound + ' neutral @a ' + boat.x + ' ' + boat.y + ' ' + boat.z + ' ' + volume + ' ' + pitch)
}

PlayerEvents.tick(event => {
  const { player, level } = event
  if (player.age % 20 != 0 || player.creative || player.spectator) return
  const boat = player.vehicle
  if (!boat || !(boat instanceof BoatClass)) return
  if (String(level.dimension) != 'minecraft:overworld' || !boat.isInWater() || boatIsScrap(boat)) return
  // With two players on board, only the first one counts.
  const first = boat.passengers.stream().filter(rider => rider.isPlayer()).findFirst()
  if (!first.isPresent() || String(first.get().uuid) != String(player.uuid)) return
  hint(player, 'boat')

  const used = boat.persistentData.getInt('tnw_rot') + 1
  boat.persistentData.putInt('tnw_rot', used)
  const left = BOAT_SECONDS - used
  if (left <= 0) {
    boatSay(boat, '§cThe boat has fallen apart!')
    boatSound(boat, 'minecraft:entity.zombie.break_wooden_door', 0.6, 1.1)
    boat.server.runCommandSilent('execute in minecraft:overworld run particle minecraft:block minecraft:oak_planks ' + boat.x + ' ' + (boat.y + 0.4) + ' ' + boat.z + ' 0.6 0.2 0.6 0.1 60')
    // A chest on board spills what is in it.
    boat.discard()
  } else if (BOAT_WARN.indexOf(left) >= 0) {
    boatSay(boat, '§c' + 'The water is eating the boat: ' + left + (left == 1 ? ' second' : ' seconds') + ' left')
    boatSound(boat, 'minecraft:block.wood.break', 0.8, 0.6)
  }
})

// Picking a boat up and putting it down again does not mend it: the item remembers.
EntityEvents.spawned('minecraft:item', event => {
  const { entity, level } = event
  const stack = entity.item
  if (!/_boat$/.test(stack.id) || stack.nbt) return
  const near = level.getEntitiesWithin(entity.boundingBox.inflate(1.5)).filter(found => found instanceof BoatClass && found.persistentData.getInt('tnw_rot') > 0)
  if (near.length == 0) return
  const used = near[0].persistentData.getInt('tnw_rot')
  stack.orCreateTag.putInt('tnw_rot', used)
  stack.orCreateTag.merge({ display: { Lore: ['{"text":"Eaten by the water: about ' + Math.max(1, BOAT_SECONDS - used) + (BOAT_SECONDS - used > 1 ? ' seconds' : ' second') + ' left","color":"gray","italic":false}'] } })
})

EntityEvents.spawned(event => {
  const { entity, level } = event
  if (!(entity instanceof BoatClass) || entity.persistentData.getInt('tnw_rot') > 0) return
  level.getPlayers().forEach(player => {
    if (player.distanceToEntity(entity) > 8) return
    const held = [player.mainHandItem, player.offHandItem].filter(stack => /_boat$/.test(stack.id) && stack.nbt && stack.nbt.getInt('tnw_rot') > 0)
    if (held.length > 0) entity.persistentData.putInt('tnw_rot', held[0].nbt.getInt('tnw_rot'))
  })
})

ServerEvents.recipes(event => {
  event.remove({ id: 'minecraft:bamboo_raft' })
  event.shaped('minecraft:bamboo_raft', ['III', 'BBB'], { I: 'minecraft:iron_ingot', B: 'minecraft:barrel' })
})
