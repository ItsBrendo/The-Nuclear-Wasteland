// New monsters for the later nights. After day 8 the waves in config/incontrol/spawner.json
// bring nothing new, so from day 10 on some of them are swapped for something worse.
// night_spawns.js asks this file about every monster it lets through, so these five appear
// only where the waves may: at night, 30 blocks from every player, where no torch reaches.
//
// They take the place of the normal dead instead of coming on top of them: while they are
// around, fewer husks, zombie villagers, strays, glow skeletons and cave spiders appear.
// Only the server needs this file. To take them out, delete it and the lateInstead line in
// night_spawns.js.

// One line per monster:
//   day:   from this day on. The first day of a world is 1, as on the day card.
//   most:  how many can be in the Overworld at once
//   group: how many come together
//   every: minutes until the next one can come, give or take half
//   worth: how many of the normal dead stay away for each one
//   fog:   true if it only comes in the black fog
//   hot:   until this day it only comes near a player who can hear a hotspot ticking
const LATE_MOBS = {
  'quark:wraith': { day: 10, most: 4, group: 2, every: 0.5, worth: 2, fog: true, hot: 0 },
  'nuclearcraft:feral_ghoul': { day: 12, most: 6, group: 2, every: 1, worth: 2, fog: false, hot: 15 },
  'iceandfire:stymphalian_bird': { day: 15, most: 4, group: 4, every: 5, worth: 2, fog: false, hot: 0 },
  'mutantmonsters:mutant_zombie': { day: 18, most: 1, group: 1, every: 8, worth: 10, fog: false, hot: 0 },
  'iceandfire:dread_scuttler': { day: 22, most: 2, group: 1, every: 2.5, worth: 5, fog: false, hot: 0 }
}
// The normal dead, and how many of each the last wave allows.
const LATE_NORMAL = ['minecraft:husk', 'minecraft:zombie_villager', 'minecraft:stray', 'monsterplus:glow_skeleton', 'minecraft:cave_spider']
const LATE_NORMAL_MOST = 25
// How far from a ticking player the first ghouls may come, in blocks.
const LATE_HOT_REACH = 80
// Birds never go away by themselves. By day they leave once nobody is this close.
const LATE_BIRD_LEAVES = 40
const LATE_FALL = 8

const LateTypes = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries').ENTITY_TYPE
const LateReason = Java.loadClass('net.minecraft.world.entity.MobSpawnType').EVENT
const LateHeights = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap$Types')
const LateHuntsAll = Java.loadClass('com.github.alexthe666.iceandfire.entity.ai.DreadAITargetNonDread')

// count: how many of each were on the surface, counted at most every two seconds.
const late = { count: {}, counted: -999, next: {}, throwers: [] }

function lateCount(level) {
  const now = level.server.tickCount
  if (now - late.counted < 40) return
  late.counted = now
  late.count = {}
  level.getEntities().forEach(entity => {
    const id = String(entity.type)
    if ((LATE_MOBS[id] || LATE_NORMAL.indexOf(id) >= 0) && entity.y >= SPAWN_SURFACE) late.count[id] = (late.count[id] || 0) + 1
  })
}

// Every half to one and a half times "every".
function lateWait(id) {
  return LATE_MOBS[id].every * 1200 * (0.5 + Math.random())
}

function lateMayCome(level, id, day, x, z) {
  const mob = LATE_MOBS[id]
  const now = level.server.tickCount
  if (day < mob.day || (late.count[id] || 0) + mob.group > mob.most) return false
  if (mob.fog && !global.tnwFogIn(level)) return false
  // Nobody meets all of them in the first minute after a start.
  if (late.next[id] === undefined) late.next[id] = now + lateWait(id) / 2
  if (now < late.next[id]) return false
  return day >= mob.hot || level.players.some(p => hotNear[String(p.uuid)] === true && Math.abs(p.x - x) < LATE_HOT_REACH && Math.abs(p.z - z) < LATE_HOT_REACH)
}

// On the ground near the spot, with room for the whole body, not just for the small monster
// whose place it takes. A few tries, because the ground is seldom flat.
function lateSpawn(level, id, x, y, z) {
  const type = LateTypes.get(new ResourceLocation(id))
  for (let i = 0; i < 6; i++) {
    let sx = x + Math.floor(Math.random() * 7) - 3, sz = z + Math.floor(Math.random() * 7) - 3
    let sy = level.getHeight(LateHeights.MOTION_BLOCKING_NO_LEAVES, sx, sz)
    if (Math.abs(sy - y) > 4 || !level.getBlock(sx, sy - 1, sz).blockState.fluidState.isEmpty()) continue
    if (level.noCollision(type.getAABB(sx + 0.5, sy, sz + 0.5))) return !!type.spawn(level, new BlockPos(sx, sy, sz), LateReason)
  }
  return false
}

// Called for each monster that is about to appear. True means: leave it out.
function lateInstead(level, entity, x, y, z) {
  const normal = String(entity.type)
  const day = Math.floor(level.dayTime() / 24000) + 1
  if (day < 10 || y < SPAWN_SURFACE || LATE_NORMAL.indexOf(normal) < 0) return false
  lateCount(level)
  const bx = Math.floor(x), by = Math.floor(y), bz = Math.floor(z)
  const id = Object.keys(LATE_MOBS).find(key => lateMayCome(level, key, day, x, z))
  if (id && level.canSeeSky(new BlockPos(bx, by, bz))) {
    late.next[id] = level.server.tickCount + lateWait(id)
    // One tick later: the game is still busy with the one that stays away.
    level.server.scheduleInTicks(1, () => {
      for (let i = 0; i < LATE_MOBS[id].group; i++) {
        if (lateSpawn(level, id, bx, by, bz)) late.count[id] = (late.count[id] || 0) + 1
      }
    })
    return true
  }
  const away = Object.keys(LATE_MOBS).reduce((sum, key) => sum + (late.count[key] || 0) * LATE_MOBS[key].worth, 0)
  return away > 0 && (late.count[normal] || 0) >= LATE_NORMAL_MOST - Math.ceil(away / LATE_NORMAL.length)
}

// In its own mod the giant spider kills everything that lives, and its victims rise as
// more of its kind. One of them emptied the whole night, so here it only hunts players.
EntityEvents.spawned('iceandfire:dread_scuttler', event => {
  const others = []
  event.entity.targetSelector.getAvailableGoals().forEach(goal => {
    if (goal.getGoal() instanceof LateHuntsAll) others.push(goal.getGoal())
  })
  others.forEach(goal => event.entity.targetSelector.removeGoal(goal))
})

// A Mutant Zombie throws players up to 15 blocks high, and no armour helps against the fall.
// That killed somebody in full diamond in two throws. Near one, a fall hurts like one of
// LATE_FALL blocks at most. Its health and blows are also cut, in config/incontrol/spawn.json.
EntityEvents.spawned('mutantmonsters:mutant_zombie', event => {
  late.throwers.push(event.entity)
})

ServerEvents.tick(event => {
  if (late.throwers.length == 0) return
  late.throwers = late.throwers.filter(zombie => zombie.isAlive() && !zombie.isRemoved())
  late.throwers.forEach(zombie => zombie.level.players.forEach(player => {
    if (player.fallDistance > LATE_FALL && player.distanceToEntity(zombie) < 32) player.fallDistance = LATE_FALL
  }))
})

ServerEvents.tick(event => {
  const { server } = event
  if (server.tickCount % 200 != 77) return
  const level = server.overworld()
  const time = level.dayTime() % 24000
  if (time >= 12500 && time < 23500) return
  level.getEntities().forEach(entity => {
    if (String(entity.type) != 'iceandfire:stymphalian_bird' || entity.hasCustomName()) return
    if (!level.players.some(p => p.distanceToEntity(entity) < LATE_BIRD_LEAVES)) entity.discard()
  })
})

// The birds would bring up to ten ingots each. Their feathers are the prize.
// A Wraith's soul bead leads to a Nether fortress, and there is none here.
LootJS.modifiers(event => {
  event.addLootTypeModifier('entity').matchEntity(entity => entity.anyType('iceandfire:stymphalian_bird'))
    .removeLoot(['minecraft:iron_ingot', 'minecraft:copper_ingot', 'iceandfire:copper_nugget'])
  event.addLootTypeModifier('entity').matchEntity(entity => entity.anyType('quark:wraith')).removeLoot('quark:soul_bead')
})
