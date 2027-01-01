// Cave-ins: dig for long enough below y 40 and the roof may come down. You hear it coming:
// a first crack, a louder one if you keep digging, then a groan, and three seconds later
// it falls. Stop digging at the cracks and it settles.
// Only natural stone moves. Delete this file to take it out.

const FALL_TOP = 40
// Chance for each block dug that the roof starts to crack, by height.
const FALL_CHANCE = [[0, 1 / 260], [-40, 1 / 190], [-999, 1 / 150]]
// Seconds from one to the next for the same player, also when it settled.
const FALL_REST = 420
// Minutes a player must have played before the first one: two days.
const FALL_GRACE = 40
// How many blocks of roof come down, by height.
const FALL_SIZE = [[0, 5], [-40, 8], [-999, 12]]
const FALL_CRACK = 6    // seconds from one crack to the next, at least, while digging goes on
const FALL_SETTLE = 8   // seconds without breaking a block until the roof settles
const FALL_WARNING = 60 // ticks from the groan to the fall
const FALL_DAMAGE = 6   // three hearts before armour, and never the last one
// Nothing falls this near to something that was built: blocks to the sides, up and down.
const FALL_HOME = [4, 3]

const FALL_ROCK = /^minecraft:(stone|deepslate|tuff|granite|diorite|andesite|calcite|gravel|dirt|coarse_dirt)$/
const FALL_INTO = { 'minecraft:stone': 'minecraft:cobblestone', 'minecraft:deepslate': 'minecraft:cobbled_deepslate' }
const fallNext = {}
const fallTick = {}
// Roofs that are cracking, by player: how many cracks so far, and the last block broken.
const fallCracks = {}

HINTS.cavein = ['The roof is cracking. Stop digging for a few seconds and it settles.',
  'If you hear it groan, run. It comes down three seconds later.']

const byHeight = (list, y) => list.find(e => y >= e[0])[1]
const isRock = block => FALL_ROCK.test(String(block.id))

function fallInOverworld(level) { return String(level.dimension) == 'minecraft:overworld' }

// True near somebody's home or an old mine.
function roofHeld(level, x, y, z) {
  const side = FALL_HOME[0], up = FALL_HOME[1]
  for (let dy = -up; dy <= up; dy++) {
    for (let dx = -side; dx <= side; dx++) {
      for (let dz = -side; dz <= side; dz++) {
        let block = level.getBlock(x + dx, y + dy, z + dz)
        if (block.blockState.isAir()) continue
        if (block.hasTag('minecraft:logs') || block.hasTag('minecraft:fences') || block.hasTag('minecraft:beds') || block.entity) return true
      }
    }
  }
  return false
}

// A piece of roof that can come down: rock with air below it, and nothing wet behind it.
function looseRoof(level, x, y, z) {
  for (let up = 0; up <= 5; up++) {
    let block = level.getBlock(x, y + up, z)
    if (block.blockState.isAir()) continue
    if (up < 2 || !isRock(block)) return null
    for (let side of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]]) {
      if (!level.getBlock(x + side[0], y + up + side[1], z + side[2]).blockState.fluidState.isEmpty()) return null
    }
    // It has to land on rock, not on something that was built.
    let floor = level.getBlock(x, y - 1, z)
    return isRock(floor) || /cobble|_ore$/.test(String(floor.id)) ? { x: x, y: y + up, z: z } : null
  }
  return null
}

function findRoof(level, player, size) {
  const px = Math.floor(player.x), py = Math.floor(player.y + 0.01), pz = Math.floor(player.z)
  const found = []
  for (let dx = -3; dx <= 3; dx++) {
    for (let dz = -3; dz <= 3; dz++) {
      let cell = looseRoof(level, px + dx, py, pz + dz)
      if (cell) found.push({ cell: cell, far: dx * dx + dz * dz + Math.random() * 3 })
    }
  }
  return found.sort((a, b) => a.far - b.far).slice(0, size).map(f => f.cell)
}

function fallCommand(server, text) { server.runCommandSilent('execute in minecraft:overworld run ' + text) }

function roofDust(server, cells, ids) {
  cells.forEach((c, i) => {
    if (Math.random() < 0.6) fallCommand(server, 'particle minecraft:block ' + ids[i] + ' ' + (c.x + 0.5) + ' ' + (c.y - 0.1) + ' ' + (c.z + 0.5) + ' 0.3 0 0.3 0 4')
  })
}

// One block of roof. Returns false if it changed in the meantime.
function dropRoof(level, x, y, z) {
  const block = level.getBlock(x, y, z)
  if (!isRock(block) || !level.getBlock(x, y - 1, z).blockState.isAir()) return false
  const id = FALL_INTO[String(block.id)] || String(block.id)
  block.set('minecraft:air')
  fallCommand(level.server, 'summon minecraft:falling_block ' + (x + 0.5) + ' ' + y + ' ' + (z + 0.5) +
    ' {BlockState:{Name:"' + id + '"},Time:1,DropItem:1b,HurtEntities:0b}')
  return true
}

function bringDown(level, cells) {
  const server = level.server
  const hit = {}
  const mid = cells[0]
  fallCommand(server, 'playsound tnw:cave_fall block @a[x=' + mid.x + ',y=' + mid.y + ',z=' + mid.z + ',distance=..40] ' + mid.x + ' ' + mid.y + ' ' + mid.z + ' 2 1')
  cells.forEach((c, i) => {
    server.scheduleInTicks(1 + Math.floor(i * 1.5), () => {
      if (!dropRoof(level, c.x, c.y, c.z)) return
      fallCommand(server, 'particle minecraft:campfire_cosy_smoke ' + (c.x + 0.5) + ' ' + (c.y - 1) + ' ' + (c.z + 0.5) + ' 0.4 0.4 0.4 0.01 2')
      level.getPlayers().forEach(p => {
        const name = p.username
        if (hit[name] || p.creative || p.spectator || p.y > c.y || c.y - p.y > 7) return
        if (Math.abs(p.x - c.x - 0.5) > 0.8 || Math.abs(p.z - c.z - 0.5) > 0.8) return
        hit[name] = true
        const hurt = Math.min(FALL_DAMAGE, p.health - 1)
        if (hurt > 0) fallCommand(server, 'damage ' + name + ' ' + hurt.toFixed(1) + ' minecraft:falling_block')
      })
      // Where nobody stands, a second block follows, so the tunnel is blocked.
      server.scheduleInTicks(14, () => {
        if (level.getPlayers().some(p => !p.spectator && Math.abs(p.x - c.x - 0.5) < 1.6 && Math.abs(p.z - c.z - 0.5) < 1.6)) return
        if (!level.getBlock(c.x, c.y + 2, c.z).blockState.fluidState.isEmpty() || !looseSides(level, c.x, c.y + 1, c.z)) return
        dropRoof(level, c.x, c.y + 1, c.z)
      })
    })
  })
}

function looseSides(level, x, y, z) {
  return [[1, 0], [-1, 0], [0, 1], [0, -1]].every(s => level.getBlock(x + s[0], y, z + s[1]).blockState.fluidState.isEmpty())
}

function roofAt(player) {
  const level = player.level
  if (roofHeld(level, Math.floor(player.x), Math.floor(player.y + 1), Math.floor(player.z))) return []
  return findRoof(level, player, byHeight(FALL_SIZE, player.y))
}

function roofSound(server, id, at, volume, pitch) {
  fallCommand(server, 'playsound ' + id + ' block @a[x=' + at.x + ',y=' + at.y + ',z=' + at.z + ',distance=..32] ' +
    at.x + ' ' + at.y + ' ' + at.z + ' ' + volume + ' ' + pitch)
}

function roofHint(player) {
  player.level.getPlayers().forEach(p => {
    if (!p.creative && !p.spectator && p.distanceToSqr(player) < 144) hint(p, 'cavein')
  })
}

// The first or second crack. Returns false where no roof is loose.
function crackRoof(player, count) {
  const level = player.level, server = level.server, tick = server.tickCount
  const cells = roofAt(player)
  if (cells.length < 2) return false
  const ids = cells.map(c => String(level.getBlock(c.x, c.y, c.z).id))
  fallCracks[String(player.uuid)] = { count: count, since: tick, dug: tick }
  roofSound(server, 'tnw:cave_crack', cells[0], count == 1 ? 0.7 : 1.5, count == 1 ? 1.1 : 0.85)
  for (let t = 1; t < 10 + count * 15; t += 6) server.scheduleInTicks(t, () => roofDust(server, cells, ids))
  roofHint(player)
  return true
}

// Another block broken under a cracking roof.
function digOn(player, tick) {
  const id = String(player.uuid), crack = fallCracks[id]
  crack.dug = tick
  if (tick - crack.since < FALL_CRACK * 20) return
  if (crack.count < 2 && crackRoof(player, 2)) return
  delete fallCracks[id]
  fallNext[id] = tick + FALL_REST * 20
  if (crack.count == 2) startCaveIn(player)
}

// Returns false where no roof is loose.
function startCaveIn(player) {
  const level = player.level, server = level.server
  const cells = roofAt(player)
  if (cells.length < 2) return false
  const ids = cells.map(c => String(level.getBlock(c.x, c.y, c.z).id))
  const mid = cells[0]
  roofSound(server, 'tnw:cave_groan', mid, 2, 1)
  roofHint(player)
  for (let t = 1; t < FALL_WARNING; t += 4) server.scheduleInTicks(t, () => roofDust(server, cells, ids))
  server.scheduleInTicks(FALL_WARNING, () => bringDown(level, cells))
  return true
}

BlockEvents.broken(event => {
  const { player, block, level, server } = event
  if (!player || player.isFake() || player.creative || player.y >= FALL_TOP || !fallInOverworld(level)) return
  if (!isRock(block) && !/_ore$/.test(String(block.id))) return
  const id = String(player.uuid), tick = server.tickCount
  // Vein mining breaks many blocks at once. They count as one.
  if (fallTick[id] == tick) return
  fallTick[id] = tick
  if (fallCracks[id]) {
    digOn(player, tick)
    return
  }
  if (tick < (fallNext[id] || 0) || Math.random() >= byHeight(FALL_CHANCE, player.y)) return
  if (player.stats.playTime < FALL_GRACE * 1200) return
  if (level.getBrightness('sky', player.blockPosition().above()) > 0) return
  crackRoof(player, 1)
})

// Nobody dug for a while: a last trickle of stones, and it is over.
ServerEvents.tick(event => {
  const { server } = event
  const tick = server.tickCount
  if (tick % 10 != 0) return
  server.overworld().getPlayers().forEach(player => {
    const id = String(player.uuid), crack = fallCracks[id]
    if (!crack || tick - crack.dug < FALL_SETTLE * 20) return
    delete fallCracks[id]
    fallNext[id] = tick + FALL_REST * 20
    roofSound(server, 'tnw:cave_settle', { x: Math.floor(player.x), y: Math.floor(player.y + 2), z: Math.floor(player.z) }, 0.7, 1)
  })
})

PlayerEvents.loggedOut(event => { delete fallCracks[String(event.player.uuid)] })
