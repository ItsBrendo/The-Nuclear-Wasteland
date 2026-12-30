// priority: 10
// Ghoul: the last mutation. Two changes and one more very heavy dose, and the dead take
// you for one of their own. Radiation stops hurting you, but daylight burns, survivors
// will not talk to you and normal food is worth half.
// Prototype, not part of 1.0. Needs mutations.js. Delete this file to take it out: a
// ghoul is then a normal player with two mutations.

// 500,000,000 kills, so this is close to the edge.
const GHOUL_DOSE = 380000000
// A ghoul's dose never goes above this, which is just below the first sickness.
const GHOUL_CALM = 100000000
// Seconds the dead stay angry after you hit one.
const GHOUL_ANGER = 20

const GhoulMobs = Java.loadClass('net.minecraft.world.entity.Mob')
const GhoulTypes = Java.loadClass('net.minecraft.world.entity.MobType')

function ghoulIs(player) {
  return mutHas(player, 'ghoul')
}

function ghoulDead(e) {
  return e instanceof GhoulMobs && (e.mobType == GhoulTypes.UNDEAD || String(e.type) == 'nuclearcraft:feral_ghoul')
}

function ghoulDose(player) {
  const radiation = player.getCapability(MutRadiation.PLAYER_RADIATION).orElse(null)
  if (!radiation) return
  const dose = radiation.getRadiation()
  if (ghoulIs(player)) {
    if (dose > GHOUL_CALM) radiation.setRadiation(GHOUL_CALM)
  } else if (dose >= GHOUL_DOSE && mutList(player).length >= MUT_MOST && !player.creative) mutGive(player, 'ghoul')
}

function ghoulSun(player) {
  const level = player.level
  if (player.creative || level.raining || String(level.dimension) != 'minecraft:overworld' || level.dayTime() % 24000 > 12000) return
  if (player.headArmorItem.isEmpty() && level.canSeeSky(player.blockPosition().above())) {
    // Not setSecondsOnFire: something in the pack puts players out in the same tick.
    const who = player.username, server = player.server
    server.runCommandSilent('execute as ' + who + ' run damage @s 1 minecraft:on_fire')
    server.runCommandSilent('execute at ' + who + ' run particle minecraft:flame ~ ~1.6 ~ 0.25 0.3 0.25 0.02 8')
    server.runCommandSilent('execute at ' + who + ' run particle minecraft:smoke ~ ~1.9 ~ 0.2 0.3 0.2 0.02 10')
  }
}

function ghoulCalm(player) {
  if (player.server.tickCount < player.persistentData.getInt('tnw_ghoul_angry')) return
  const box = AABB.of(player.x - 40, player.y - 20, player.z - 40, player.x + 40, player.y + 20, player.z + 40)
  player.level.getEntitiesWithin(box).forEach(e => {
    if (ghoulDead(e) && e.target && String(e.target.uuid) == String(player.uuid)) e.setTarget(null)
  })
}

PlayerEvents.tick(event => {
  const player = event.player
  if (!player.alive || player.spectator || player.age % 4 != 1) return
  if (player.age % 20 == 5) ghoulDose(player)
  if (!ghoulIs(player)) return
  ghoulCalm(player)
  if (player.age % 20 == 5) ghoulSun(player)
})

// The dead can still swing once before they notice what you are.
EntityEvents.hurt(event => {
  const by = event.source.actual, player = event.entity
  if (!by || !player.isPlayer() || !ghoulIs(player) || !ghoulDead(by)) return
  if (player.server.tickCount >= player.persistentData.getInt('tnw_ghoul_angry')) event.cancel()
})

// Hit one of the dead and all of them remember for a while.
EntityEvents.hurt(event => {
  const by = event.source.actual
  if (!by || !by.isPlayer() || !ghoulDead(event.entity) || !ghoulIs(by)) return
  if (by.server.tickCount >= by.persistentData.getInt('tnw_ghoul_angry')) by.tell(Text.of('§cThe dead turn to look at you.'))
  by.persistentData.putInt('tnw_ghoul_angry', by.server.tickCount + GHOUL_ANGER * 20)
})

ItemEvents.entityInteracted(event => {
  const { player, target } = event
  if (!target.tags.contains('tnw_survivor') || !ghoulIs(player)) return
  if (String(event.hand) == 'MAIN_HAND') survTell(player, target, '§cStay back! What happened to your face?')
  event.cancel()
})

ItemEvents.foodEaten(event => {
  const { player, item } = event
  if (!player || !player.isPlayer() || !ghoulIs(player) || mutHas(player, 'ghoul_stomach') || /rotten_flesh/.test(String(item.id))) return
  const food = item.item.foodProperties
  if (food) player.server.scheduleInTicks(1, () => { player.foodData.foodLevel = Math.max(0, player.foodData.foodLevel - Math.floor(food.nutrition / 2)) })
})
