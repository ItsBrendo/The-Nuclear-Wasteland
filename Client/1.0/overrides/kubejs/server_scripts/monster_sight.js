// How far monsters notice players on the surface of the Overworld, and how long they keep
// looking after they lose sight of somebody. Both grow with the days of the world.
// Before this, strays and glow skeletons only saw 16 blocks, while the night waves put them
// at least 30 blocks away, so most of them never noticed anybody.
//
// They still need a clear line of sight, so walls and hills hide you. Sneaking shortens the
// distance by a fifth. In caves and in the black fog they only see as far as they always did.
// Only the server needs this file. Uses flares.js and startup_scripts/black_fog.js.

// From this day on (the first day is 0): blocks they see, seconds they remember you.
const SIGHT_DAYS = [
  { day: 0, blocks: 32, memory: 3 },
  { day: 1, blocks: 40, memory: 5 },
  { day: 2, blocks: 48, memory: 8 },
  { day: 4, blocks: 56, memory: 12 },
  { day: 7, blocks: 64, memory: 16 },
  { day: 14, blocks: 80, memory: 20 }
]
const SIGHT_MOBS = [
  'minecraft:husk', 'minecraft:zombie_villager', 'minecraft:stray', 'monsterplus:glow_skeleton',
  'minecraft:cave_spider', 'minecraft:spider',
  // From late_mobs.js. The giant spider only sees 12 blocks by itself.
  'nuclearcraft:feral_ghoul', 'mutantmonsters:mutant_zombie', 'iceandfire:dread_scuttler'
]
// Only add monsters that attack players on sight anyway. Spider pigs are calm until somebody
// hits them, and can be tamed. The first version of this file made them hunt players, and gave
// mutant skeletons more than their own 48 blocks. These are the normal ranges, to put back any
// that are still in a world, and how many player goals of priority 1 they have by themselves.
const SIGHT_UNDO = {
  'mutantmonsters:spider_pig': { blocks: 16, goals: 0 },
  'mutantmonsters:mutant_skeleton': { blocks: 48, goals: 1 }
}
// Below this height a player counts as underground.
const SIGHT_SURFACE = 60

const SightGoal = Java.loadClass('net.minecraft.world.entity.ai.goal.target.NearestAttackableTargetGoal')
const SightPlayer = Java.loadClass('net.minecraft.world.entity.player.Player')
const SightSpider = Java.loadClass('net.minecraft.world.entity.monster.Spider')
const SightRange = Java.loadClass('net.minecraft.world.entity.ai.attributes.Attributes').FOLLOW_RANGE

// Set after the first error, so the log is not filled with it.
const sightFailed = { told: false }

function sightToday(level) {
  const day = Math.floor(level.dayTime() / 24000)
  return SIGHT_DAYS.filter(step => step.day <= day).pop() || SIGHT_DAYS[0]
}

// A red flare has to keep pulling them away.
function sightFlare(mob) {
  return flares.some(flare => flare.red && flare.dimension == String(mob.level.dimension) &&
    Math.abs(mob.x - flare.x) < FLARE_CALLS && Math.abs(mob.z - flare.z) < FLARE_CALLS)
}

function canNotice(mob, player) {
  if (player.y < SIGHT_SURFACE || global.tnwFogIn(mob.level) || sightFlare(mob)) return false
  // Spiders are calm in daylight.
  if (mob instanceof SightSpider && mob.getLightLevelDependentMagicValue() >= 0.5) return false
  const far = sightToday(mob.level).blocks * player.getVisibilityPercent(mob)
  return mob.distanceToSqr(player) < far * far
}

// An error in here would stop the whole server, so a monster that runs into one just sees nobody.
function noticesSafely(mob, player) {
  try {
    return canNotice(mob, player)
  } catch (error) {
    if (!sightFailed.told) console.error('monster_sight.js: ' + error)
    sightFailed.told = true
    return false
  }
}

function undoSight(mob) {
  const normal = SIGHT_UNDO[String(mob.type)]
  if (!normal || mob.getAttribute(SightRange).getBaseValue() <= normal.blocks) return
  mob.getAttribute(SightRange).setBaseValue(normal.blocks)
  const extra = []
  mob.targetSelector.getAvailableGoals().forEach(goal => {
    if (goal.getPriority() == 1 && goal.getGoal() instanceof SightGoal) extra.push(goal.getGoal())
  })
  // The one from this file was added last.
  extra.slice(normal.goals).forEach(goal => mob.targetSelector.removeGoal(goal))
  mob.setTarget(null)
  if (mob.stopBeingAngry) mob.stopBeingAngry()
}

// Once after every start or /reload, for the ones that are already there.
const sightUndone = { done: false }
ServerEvents.tick(event => {
  if (sightUndone.done) return
  sightUndone.done = true
  event.server.overworld().getEntities().forEach(entity => undoSight(entity))
})

// The game fixes how far a monster looks when it is made, so a longer range alone does
// nothing. It gets a second pair of eyes instead. Monsters loaded from disk come by here too.
EntityEvents.spawned(event => {
  const { entity, level } = event
  undoSight(entity)
  if (SIGHT_MOBS.indexOf(String(entity.type)) < 0 || String(level.dimension) != 'minecraft:overworld') return
  const sight = sightToday(level)
  const range = entity.getAttribute(SightRange)
  // Otherwise it would give up as soon as the player is further than the old range.
  if (range.getBaseValue() < sight.blocks) range.setBaseValue(sight.blocks)
  const goal = new SightGoal(entity, SightPlayer, 10, true, false, player => noticesSafely(entity, player))
  goal.setUnseenMemoryTicks(sight.memory * 20)
  entity.targetSelector.addGoal(1, goal)
})
