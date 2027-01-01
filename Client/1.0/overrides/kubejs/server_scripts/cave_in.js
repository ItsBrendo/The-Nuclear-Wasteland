// Cave-ins: dig for long enough below y 40 and the roof may come down. It always groans
// and drops dust for three seconds first, and timber nearby holds it up.
// Only natural stone moves. Delete this file to take it out.

const FALL_TOP = 40
// Chance for each block dug without timber near, by height.
const FALL_CHANCE = [[0, 1 / 260], [-40, 1 / 190], [-999, 1 / 150]]
// Seconds between two cave-ins for the same player.
const FALL_REST = 420
// Minutes a player must have played before the first one: two days.
const FALL_GRACE = 40
// How many blocks of roof come down, by height.
const FALL_SIZE = [[0, 5], [-40, 8], [-999, 12]]
const FALL_WARNING = 60 // ticks
const FALL_DAMAGE = 6   // three hearts before armour, and never the last one
// Logs and fences this near hold the roof: blocks to the sides, up and down.
const FALL_TIMBER = [4, 3]

const FALL_ROCK = /^minecraft:(stone|deepslate|tuff|granite|diorite|andesite|calcite|gravel|dirt|coarse_dirt)$/
const FALL_INTO = { 'minecraft:stone': 'minecraft:cobblestone', 'minecraft:deepslate': 'minecraft:cobbled_deepslate' }
const fallNext = {}
const fallTick = {}

HINTS.cavein = ['That groan means the roof is coming down. Run when you hear it, you have about three seconds.',
  'Timber holds it up. Put a log or a fence every eight blocks or so and that stretch of tunnel is safe.']

const byHeight = (list, y) => list.find(e => y >= e[0])[1]
const isRock = block => FALL_ROCK.test(String(block.id))

function fallInOverworld(level) { return String(level.dimension) == 'minecraft:overworld' }

// True where timber or somebody's home is near.
function roofHeld(level, x, y, z) {
  const side = FALL_TIMBER[0], up = FALL_TIMBER[1]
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

// Returns false where timber holds the roof or none is loose.
function startCaveIn(player) {
  const level = player.level, server = level.server
  if (roofHeld(level, Math.floor(player.x), Math.floor(player.y + 1), Math.floor(player.z))) return false
  const cells = findRoof(level, player, byHeight(FALL_SIZE, player.y))
  if (cells.length < 2) return false
  const ids = cells.map(c => String(level.getBlock(c.x, c.y, c.z).id))
  const mid = cells[0]
  fallCommand(server, 'playsound tnw:cave_groan block @a[x=' + mid.x + ',y=' + mid.y + ',z=' + mid.z + ',distance=..32] ' + mid.x + ' ' + mid.y + ' ' + mid.z + ' 2 1')
  level.getPlayers().forEach(p => {
    if (!p.creative && !p.spectator && p.distanceToSqr(player) < 144) hint(p, 'cavein')
  })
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
  if (tick < (fallNext[id] || 0) || Math.random() >= byHeight(FALL_CHANCE, player.y)) return
  if (player.stats.playTime < FALL_GRACE * 1200) return
  if (level.getBrightness('sky', player.blockPosition().above()) > 0) return
  if (startCaveIn(player)) fallNext[id] = tick + FALL_REST * 20
})
