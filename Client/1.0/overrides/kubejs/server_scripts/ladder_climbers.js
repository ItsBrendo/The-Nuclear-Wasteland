// Monsters climb ladders, up and down, to get to a player they are hunting.
// The game's own monsters never plan a way over a ladder. Here a monster that has no other way
// looks for a ladder near the player, walks to it, climbs it and steps off at the player's height.
//
// What still keeps them out:
//   - a closed trapdoor over the ladder, or a closed door behind it
//   - a ladder that starts one block above the floor (you can jump to it, they can't)
//   - a hit knocks them off
// Monsters that shoot only climb when they can't see you.
// Only the server needs this file. To switch it off, delete it.

// true = it shoots.
const CLIMB_MOBS = {
  'minecraft:husk': false, 'minecraft:zombie_villager': false, 'nuclearcraft:feral_ghoul': false,
  'quark:forgotten': true, 'minecraft:stray': true, 'monsterplus:glow_skeleton': true
}
const CLIMB_SPEED = 0.12   // blocks per tick, the same as a player
const CLIMB_LOOK = 16      // how far away from the monster a ladder may be
const CLIMB_HEIGHT = 2     // height difference to the player that makes it look for one

const ClimbLadder = Java.loadClass('net.minecraft.world.level.block.LadderBlock')
const ClimbHatch = Java.loadClass('net.minecraft.world.level.block.TrapDoorBlock')
const ClimbFlag = Java.loadClass('net.minecraft.world.entity.ai.goal.Goal$Flag')
const ClimbPlayer = Java.loadClass('net.minecraft.world.entity.player.Player')
const ClimbPos = Java.loadClass('net.minecraft.core.BlockPos')
const ClimbHand = Java.loadClass('net.minecraft.world.InteractionHand')
const ClimbVec = Java.loadClass('net.minecraft.world.phys.Vec3')
const ClimbSounds = Java.loadClass('net.minecraft.sounds.SoundEvents')
const CLIMB_SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]]

// list: every monster that can climb. ladders: found near a player, kept for 5 seconds.
const climb = { list: [], ladders: {}, tick: 0, looking: 0, started: false, told: false }

function climbIsLadder(level, x, y, z) {
  return level.getBlockState(new ClimbPos(x, y, z)).getBlock() instanceof ClimbLadder
}

function climbFree(level, x, y, z) {
  let pos = new ClimbPos(x, y, z)
  let state = level.getBlockState(pos)
  if (state.getBlock() instanceof ClimbLadder) return true
  if (state.getBlock() instanceof ClimbHatch) return state.getValue(ClimbHatch.OPEN) == true
  return state.getCollisionShape(level, pos).isEmpty()
}

// Somebody could stand here.
function climbFloor(level, x, y, z) {
  if (!climbFree(level, x, y, z) || !climbFree(level, x, y + 1, z)) return false
  let below = new ClimbPos(x, y - 1, z)
  let state = level.getBlockState(below)
  return !(state.getBlock() instanceof ClimbLadder) && !state.getCollisionShape(level, below).isEmpty()
}

// From one ladder block: the whole ladder, and every place where you can step on or off it.
function climbColumn(level, x, y, z) {
  let bottom = y
  let top = y
  let stops = []
  while (climbIsLadder(level, x, bottom - 1, z)) bottom--
  while (climbIsLadder(level, x, top + 1, z)) top++
  let facing = level.getBlockState(new ClimbPos(x, y, z)).getValue(ClimbLadder.FACING)
  for (let h = bottom; h <= top + 1; h++) {
    if (h == top + 1 && !climbFree(level, x, h, z)) break
    if (!climbFree(level, x, h + 1, z)) continue
    CLIMB_SIDES.forEach(side => {
      if (climbFloor(level, x + side[0], h, z + side[1])) stops.push({ x: x + side[0] + 0.5, y: h, z: z + side[1] + 0.5 })
    })
  }
  return { x: x, z: z, bottom: bottom, top: top, fx: facing.x, fz: facing.z, stops: stops }
}

function climbScanSection(level, section, cx, sy, cz, found, seen) {
  for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) for (let y = 0; y < 16; y++) {
    if (!(section.getBlockState(x, y, z).getBlock() instanceof ClimbLadder)) continue
    let wx = cx * 16 + x
    let wy = sy * 16 + y
    let wz = cz * 16 + z
    let key = wx + ',' + wz
    if (seen[key] && seen[key].some(c => wy >= c.bottom && wy <= c.top)) continue
    let column = climbColumn(level, wx, wy, wz)
    if (!seen[key]) seen[key] = []
    seen[key].push(column)
    if (column.stops.length > 1) found.push(column)
  }
}

// The game keeps a short list of the kinds of block in every 16x16x16 cube. Asking that list
// first means that places without ladders cost next to nothing.
function climbLadders(level, player) {
  let id = String(player.stringUuid)
  let known = climb.ladders[id]
  if (known && climb.tick - known.at < 100 && known.dim == String(level.dimension)) return known.found
  let found = []
  let seen = {}
  let px = Math.floor(player.x / 16)
  let py = Math.floor(player.y / 16)
  let pz = Math.floor(player.z / 16)
  for (let cx = px - 1; cx <= px + 1; cx++) for (let cz = pz - 1; cz <= pz + 1; cz++) {
    let chunk = level.getChunkSource().getChunkNow(cx, cz)
    if (!chunk) continue
    for (let sy = py - 1; sy <= py + 1; sy++) {
      let index = chunk.getSectionIndexFromSectionY(sy)
      if (index < 0 || index >= chunk.getSectionsCount()) continue
      let section = chunk.getSection(index)
      if (section.maybeHas(state => state.getBlock() instanceof ClimbLadder)) climbScanSection(level, section, cx, sy, cz, found, seen)
    }
  }
  climb.ladders[id] = { at: climb.tick, dim: String(level.dimension), found: found }
  return found
}

function climbFar(a, b) {
  return Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y) + (a.z - b.z) * (a.z - b.z))
}

function climbBest(stops, score) {
  let best = null
  let low = 1e9
  stops.forEach(stop => {
    let value = score(stop)
    if (value < low) { low = value; best = stop }
  })
  return best
}

// Is there a ladder worth taking? Called about once a second for each hunting monster.
function climbPlan(climber) {
  let mob = climber.mob
  let target = mob.getTarget()
  if (!(target instanceof ClimbPlayer) || mob.isPassenger() || mob.isInWater()) return
  let gap = Math.abs(target.y - mob.y)
  if (gap < CLIMB_HEIGHT || (climber.shoots && mob.hasLineOfSight(target))) return
  let ladders = climbLadders(mob.level, target)
  if (!ladders.length) return
  let nav = mob.getNavigation()
  let way = nav.getPath()
  if (way && way.canReach()) return
  let plans = []
  ladders.forEach(ladder => {
    let on = climbBest(ladder.stops.filter(s => Math.abs(s.y - mob.y) <= 1.2), s => climbFar(s, mob))
    if (!on || climbFar(on, mob) > CLIMB_LOOK) return
    let off = climbBest(ladder.stops, s => Math.abs(s.y - target.y) * 4 + climbFar(s, target))
    if (Math.abs(off.y - target.y) > gap - CLIMB_HEIGHT + 0.5) return
    plans.push({ ladder: ladder, on: on, off: off, cost: climbFar(on, mob) + climbFar(off, target) })
  })
  if (!plans.length) return
  // Stairs or a ramp are still better than a ladder.
  way = nav.createPath(target.x, target.y, target.z, 0)
  if (way && way.canReach()) return
  plans.sort((a, b) => a.cost - b.cost)
  for (let i = 0; i < plans.length && i < 3; i++) {
    way = nav.createPath(plans[i].on.x, plans[i].on.y, plans[i].on.z, 0)
    if (!way || !way.canReach()) continue
    climber.plan = plans[i]
    climber.target = target
    climber.step = 'go'
    climber.since = climb.tick
    return
  }
}

function climbStop(climber, rest) {
  climber.plan = null
  climber.next = climb.tick + rest
  climber.mob.goalSelector.enableControlFlag(ClimbFlag.MOVE)
}

function climbPush(mob, x, z, up, speed) {
  let dx = x - mob.x
  let dz = z - mob.z
  let far = Math.sqrt(dx * dx + dz * dz)
  let scale = far > speed ? speed / far : 1
  mob.setDeltaMovement(new ClimbVec(dx * scale, up, dz * scale))
  mob.fallDistance = 0
  return far
}

// A monster on the ladder can still reach for somebody right above it.
function climbHit(climber) {
  let mob = climber.mob
  if (climber.shoots || climb.tick < (climber.hit || 0) || !mob.isWithinMeleeAttackRange(climber.target)) return
  if (!mob.hasLineOfSight(climber.target)) return
  climber.hit = climb.tick + 20
  mob.swing(ClimbHand.MAIN_HAND)
  mob.doHurtTarget(climber.target)
}

// Every tick, for the few that are on their way.
function climbMove(climber) {
  let mob = climber.mob
  let plan = climber.plan
  let target = climber.target
  let age = climb.tick - climber.since
  if (!target.isAlive() || target.isSpectator() || target.isCreative() || String(target.level.dimension) != String(mob.level.dimension) || climbFar(target, mob) > 48) return climbStop(climber, 20)
  // Its own legs rest while this file moves it, and it doesn't forget whom it is after.
  mob.goalSelector.disableControlFlag(ClimbFlag.MOVE)
  if (climb.tick % 10 == 0 && mob.getTarget() != target) mob.setTarget(target)

  if (climber.step == 'go') {
    if (age > 200 || (climber.shoots && mob.hasLineOfSight(target))) return climbStop(climber, 60)
    let dx = plan.on.x - mob.x
    let dz = plan.on.z - mob.z
    if (dx * dx + dz * dz < 2.9 && Math.abs(mob.y - plan.on.y) < 0.6) {
      mob.getNavigation().stop()
      climber.step = 'near'
      climber.since = climb.tick
      return
    }
    if (age % 10 == 0) mob.getNavigation().moveTo(plan.on.x, plan.on.y, plan.on.z, 1)
    return
  }

  // Its path ends about a block short, so this takes it the rest of the way.
  if (climber.step == 'near') {
    if (climbPush(mob, plan.on.x, plan.on.z, mob.onGround() ? 0 : -0.3, 0.15) < 0.3) {
      climber.step = 'climb'
      climber.since = climb.tick
      climber.last = mob.y
    } else if (age > 40) climbStop(climber, 60)
    return
  }

  // A hit throws it off.
  if (mob.hurtTime > 0) climber.fell = true
  if (climber.fell) {
    if (mob.hurtTime > 0) return
    return climbStop(climber, 20)
  }
  let ladder = plan.ladder
  // Broad monsters don't fit between the rungs and the middle of the block.
  let out = Math.min(0.48, Math.max(0, 0.2 + mob.getBbWidth() / 2 - 0.5))
  let lx = ladder.x + 0.5 + ladder.fx * out
  let lz = ladder.z + 0.5 + ladder.fz * out
  climbHit(climber)
  if (climber.step == 'climb') {
    mob.getLookControl().setLookAt(target.x, target.eyeY, target.z, 30, 30)
    let left = plan.off.y + 0.05 - mob.y
    let side = Math.sqrt((lx - mob.x) * (lx - mob.x) + (lz - mob.z) * (lz - mob.z))
    let up = side > 0.35 ? 0 : Math.max(-CLIMB_SPEED, Math.min(CLIMB_SPEED, left))
    climbPush(mob, lx, lz, up, 0.12)
    if (age % 8 == 0 && up != 0) mob.playSound(ClimbSounds.LADDER_STEP, 0.6, 0.8)
    if (Math.abs(left) < 0.06 && side < 0.35) { climber.step = 'off'; climber.since = climb.tick; return }
    // Stuck behind another one, under something new, or too big for the shaft.
    if (age % 60 == 59) {
      if (Math.abs(mob.y - climber.last) < 0.5) return climbStop(climber, 100)
      climber.last = mob.y
    }
    return
  }
  // The flap of an open trapdoor stands in the way; it goes over it.
  if (climbPush(mob, plan.off.x, plan.off.z, mob.horizontalCollision ? 0.15 : 0, 0.15) < 0.35 || age > 30) climbStop(climber, 20)
}

// An error in here must not stop the server.
function climbSafely(climber, work) {
  try {
    work(climber)
  } catch (error) {
    if (!climb.told) console.error('ladder_climbers.js: ' + error)
    climb.told = true
    climber.plan = null
    climber.next = climb.tick + 1200
  }
}

function climbAdd(entity) {
  let shoots = CLIMB_MOBS[String(entity.type)]
  if (shoots === undefined) return
  climb.list.push({ mob: entity, shoots: shoots, plan: null, next: climb.tick + 20 + climb.list.length % 20 })
}

EntityEvents.spawned(event => climbAdd(event.entity))

ServerEvents.tick(event => {
  climb.tick++
  climb.looking = 0
  // After /reload the list is empty, but the monsters are still there.
  if (!climb.started) {
    climb.started = true
    event.server.getAllLevels().forEach(level => level.getEntities().forEach(entity => {
      if (!climb.list.some(c => c.mob == entity)) climbAdd(entity)
    }))
  }
  if (climb.tick % 100 == 0) climb.list = climb.list.filter(c => !c.mob.isRemoved())
  climb.list.forEach(climber => {
    if (!climber.plan && climb.tick < climber.next) return
    if (climber.mob.isRemoved() || !climber.mob.isAlive()) return
    if (climber.plan) return climbSafely(climber, climbMove)
    // Looking for a way is the slow part, so only a few do it at the same moment.
    if (climb.looking >= 3) return
    climber.next = climb.tick + 20
    if (!climber.mob.getTarget()) return
    climb.looking++
    climbSafely(climber, climbPlan)
  })
})
