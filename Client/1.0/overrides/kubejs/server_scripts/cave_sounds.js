// The other miner: things you only hear deep underground.
// While you dig, somebody digs on the other side of the rock. Stop, and they stop one
// hit later. Further down there are steps, breathing and knocks as well.
// Light, friends and going back up keep it quiet. Nothing here can hurt anybody.
// Delete this file to take it out. cave_in.js has its own copy of what it needs.

// Below this height it starts. The start mine is above it.
const CAVE_TOP = 40
// Unease goes from 0 to 100. What one second down here adds, by height:
const CAVE_UNEASE = [[0, 0.25], [-40, 0.4], [-999, 0.6]]
const CAVE_DARK = 1.6     // times this where no lamp reaches
const CAVE_FRIENDS = 0.4  // times this with somebody within 24 blocks
const CAVE_LIT = -0.5     // each second next to a bright lamp, instead of the above
const CAVE_AWAY = -2      // each second out of the caves
const CAVE_FIRST = 20     // unease before anything can be heard: about a minute
// Seconds from one thing to the next, and after that the same but at full unease.
const CAVE_WAIT = [150, 330]
const CAVE_WAIT_FULL = [70, 160]
// The other miner gives up after this many seconds.
const CAVE_COPY = 22

const caveMind = {}
function caveOf(player) {
  const id = String(player.uuid)
  if (!caveMind[id]) caveMind[id] = { unease: 0, next: 0, last: '', dug: -999, digs: 0, copy: null }
  return caveMind[id]
}

function inCave(player) {
  if (player.creative || player.spectator || !player.isAlive() || player.y >= CAVE_TOP) return false
  if (String(player.level.dimension) != 'minecraft:overworld') return false
  return player.level.getBrightness('sky', player.blockPosition().above()) == 0
}

function caveSound(server, id, x, y, z, volume, pitch) {
  const at = x.toFixed(1) + ' ' + y.toFixed(1) + ' ' + z.toFixed(1)
  server.runCommandSilent('execute in minecraft:overworld positioned ' + at + ' run playsound ' + id +
    ' hostile @a[distance=..40] ' + at + ' ' + volume + ' ' + pitch.toFixed(2))
}

// How many open blocks there are behind the player, up to 14, along one direction.
function caveOpen(player, dx, dz) {
  let free = 0
  while (free < 14) {
    let block = player.level.getBlock(Math.floor(player.x + dx * (free + 1)), Math.floor(player.y + 1), Math.floor(player.z + dz * (free + 1)))
    if (block.blockState.isSolidRender(block.level, block.pos)) break
    free++
  }
  return free
}

// Somewhere behind the player. Yaw 0 looks along +z.
function caveBehind(player) {
  let best = { free: -1, dx: 0, dz: 0 }
  for (let i = 0; i < 5; i++) {
    let angle = (player.yaw - 90) * 0.01745 + (Math.random() - 0.5) * 1.6
    let dx = Math.cos(angle), dz = Math.sin(angle)
    let free = caveOpen(player, dx, dz)
    if (free > best.free) best = { free: free, dx: dx, dz: dz }
  }
  return best
}

// Steps that come closer and stop. They need an open tunnel behind you.
function caveSteps(player, way) {
  const from = Math.min(way.free, 13)
  const count = Math.max(4, Math.round(from * 0.8))
  const x = player.x, y = player.y, z = player.z, server = player.server
  for (let i = 0; i < count; i++) {
    let far = from - (from - 2.5) * i / (count - 1)
    server.scheduleInTicks(1 + i * 11, () => caveSound(server, 'minecraft:block.gravel.step', x + way.dx * far, y, z + way.dz * far, 1, 0.65))
  }
}

function caveKnocks(player, way) {
  const far = Math.min(way.free, 6) + 0.5
  const x = player.x + way.dx * far, y = player.y + 1, z = player.z + way.dz * far, server = player.server
  for (let i = 0; i < 3; i++) {
    server.scheduleInTicks(1 + i * 18, () => caveSound(server, 'tnw:cave_pick', x, y, z, 0.5, 0.6))
  }
}

// The wall the player is digging at has another side.
function startCopy(player, mind, tick) {
  const look = (player.yaw + 90) * 0.01745 + (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.7)
  const far = 8 + Math.random() * 4
  mind.copy = { x: player.x + Math.cos(look) * far, y: player.y + 1, z: player.z + Math.sin(look) * far,
    until: tick + CAVE_COPY * 20, hit: tick + 20, left: 0, stopping: false }
}

function copyStep(player, mind, tick) {
  const copy = mind.copy
  if (!copy.stopping && (tick - mind.dug > 12 || tick > copy.until)) {
    // One more hit, a little too late.
    copy.stopping = true
    copy.hit = tick + 7
    copy.left = 1
  }
  if (tick < copy.hit) return
  caveSound(player.server, 'tnw:cave_pick', copy.x, copy.y, copy.z, 0.45, 0.95 + Math.random() * 0.1)
  if (copy.stopping) {
    mind.copy = null
    return
  }
  // Strokes in uneven groups, like somebody who is tired. A little closer with each one.
  copy.hit = tick + (Math.random() < 0.15 ? 20 : 8 + Math.floor(Math.random() * 3))
  copy.x += (player.x - copy.x) * 0.012
  copy.z += (player.z - copy.z) * 0.012
}

const CAVE_KINDS = {
  steps: { from: 35, weight: 30 }, knocks: { from: 30, weight: 20 }, breath: { from: 60, weight: 15 },
  whisper: { from: 75, weight: 10 }, metal: { from: 20, weight: 15 }
}

function cavePlay(player, kind, way) {
  const at = far => [player.x + way.dx * far, player.y + 1, player.z + way.dz * far]
  const near = at(Math.max(1, Math.min(way.free, 3))), away = at(Math.max(1, Math.min(way.free, 12)))
  switch (kind) {
    case 'steps': caveSteps(player, way); break
    case 'knocks': caveKnocks(player, way); break
    case 'breath': caveSound(player.server, 'tnw:fog_breath', near[0], near[1], near[2], 1, 0.9); break
    case 'whisper': caveSound(player.server, 'tnw:fog_whisper', near[0], near[1], near[2], 0.8, 0.9); break
    case 'metal': caveSound(player.server, 'tnw:fog_metal', away[0], away[1], away[2], 2, 0.8); break
  }
}

function caveHear(player, mind) {
  const way = caveBehind(player)
  const kinds = Object.keys(CAVE_KINDS).filter(k => CAVE_KINDS[k].from <= mind.unease && k != mind.last && (k != 'steps' || way.free >= 5))
  if (kinds.length == 0) return false
  let pick = Math.random() * kinds.reduce((sum, k) => sum + CAVE_KINDS[k].weight, 0)
  const kind = kinds.find(k => (pick -= CAVE_KINDS[k].weight) < 0) || kinds[0]
  mind.last = kind
  cavePlay(player, kind, way)
  return true
}

function caveRest(mind, tick) {
  const full = Math.min(1, mind.unease / 100)
  const least = CAVE_WAIT[0] + (CAVE_WAIT_FULL[0] - CAVE_WAIT[0]) * full
  const most = CAVE_WAIT[1] + (CAVE_WAIT_FULL[1] - CAVE_WAIT[1]) * full
  mind.next = tick + 20 * (least + Math.random() * (most - least))
}

function caveSecond(player, players, tick) {
  const mind = caveOf(player)
  // Tick counts start again with the server, the memory does not survive that either.
  if (!inCave(player)) {
    mind.unease = Math.max(0, mind.unease + CAVE_AWAY)
    mind.copy = null
    return
  }
  const light = player.level.getBrightness('block', player.blockPosition())
  const friends = players.filter(o => o.username != player.username && !o.spectator && o.distanceToSqr(player) < 576)
  let more = CAVE_UNEASE.find(u => player.y >= u[0])[1]
  if (light < 4) more *= CAVE_DARK
  if (friends.length) more *= CAVE_FRIENDS
  if (light >= 11) more = CAVE_LIT
  mind.unease = Math.max(0, Math.min(100, mind.unease + more))
  // How long the player has been digging without a break.
  mind.digs = tick - mind.dug <= 25 ? mind.digs + 1 : 0
  if (mind.next == 0) caveRest(mind, tick)
  if (mind.copy || mind.unease < CAVE_FIRST || tick < mind.next) return
  // Most of the time it is the other miner, and only while you dig.
  if (mind.digs >= 5) startCopy(player, mind, tick)
  else if (mind.digs > 0 || Math.random() > 0.2 || !caveHear(player, mind)) return
  caveRest(mind, tick)
  // Friends heard it too, so theirs waits.
  friends.forEach(o => { caveOf(o).next = Math.max(caveOf(o).next, tick + 20 * CAVE_WAIT_FULL[0]) })
}

ServerEvents.tick(event => {
  const { server } = event
  const tick = server.tickCount
  if (tick % 2 != 0) return
  const players = server.overworld().getPlayers()
  players.forEach(player => {
    const mind = caveMind[String(player.uuid)]
    // The arm keeps swinging for as long as the button is held.
    if (mind && player.swinging && player.mainHandItem.hasTag('minecraft:pickaxes')) mind.dug = tick
    if (mind && mind.copy) copyStep(player, mind, tick)
    if (tick % 20 == 0) caveSecond(player, players, tick)
  })
})

PlayerEvents.loggedOut(event => { delete caveMind[String(event.player.uuid)] })
