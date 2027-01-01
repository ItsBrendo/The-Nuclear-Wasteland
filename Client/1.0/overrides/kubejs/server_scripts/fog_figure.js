// The figure in the black fog. On some fog nights an empty hazmat suit stands where the light
// ends and looks at you. Until you notice it, it walks after you. It is gone when you look away, and when you walk up to it. Stare for
// long enough and it goes back into the dark. It cannot hurt anyone or be hurt, and it takes
// no part in the game. Needs black_fog.js (fogSound, fogAround) and mine_start.js (isSolidGround).
//
// Only the server needs this file. To take the figure out of the pack, delete it.

// Share of fog nights that have a figure at all.
const FIGURE_NIGHTS = 0.7
// How often each player can meet it on such a night: once, or up to this often.
const FIGURE_MOST = 2
// It first comes this long after the fog, and not in the last minute. In ticks.
const FIGURE_AFTER = 1200, FIGURE_BEFORE_END = 1200
// How far away it stands, in blocks. Outside you see 11, but dark clothes are lost after 8.
const FIGURE_OUTSIDE = [6.2, 7.2]
const FIGURE_INSIDE = [8, 14]
// Walk closer than this and it is gone.
const FIGURE_TOO_CLOSE = 4.5
// Ticks it waits to be noticed, and ticks you can stare at it before it backs away.
const FIGURE_WAITS = 500, FIGURE_STARES = 110
const FIGURE_TAG = 'tnw_fog_figure'

const FigureClip = Java.loadClass('net.minecraft.world.level.ClipContext')
const FigureClipBlock = Java.loadClass('net.minecraft.world.level.ClipContext$Block')
const FigureClipFluid = Java.loadClass('net.minecraft.world.level.ClipContext$Fluid')
const FigureVec = Java.loadClass('net.minecraft.world.phys.Vec3')
const FigureHeights = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap$Types')

// The ones standing now. making: true only while one is put into the world.
const figures = { list: [], making: false }

// Nothing solid between the player's eyes and the head of something that stands there.
// You can see it through a window.
function figureInSight(player, x, y, z) {
  const clip = new FigureClip(player.eyePosition, new FigureVec(x, y + 1.6, z), FigureClipBlock.VISUAL, FigureClipFluid.NONE, player)
  return String(player.level.clip(clip).type) == 'MISS'
}

// 1 when the player looks straight at it, 0 when it is at their side, -1 behind them.
function figureFacing(player, x, y, z) {
  const to = new FigureVec(x - player.x, y + 1.4 - player.eyeY, z - player.z).normalize()
  return to.dot(player.lookAngle)
}

function figureDistance(player, x, z) {
  return Math.sqrt((player.x - x) * (player.x - x) + (player.z - z) * (player.z - z))
}

// A place outdoors that the player could see but is not looking at. Null when a few tries find none.
function findFigureSpot(player) {
  const level = player.level
  const range = level.getBrightness('sky', player.blockPosition().above()) < 13 ? FIGURE_INSIDE : FIGURE_OUTSIDE
  for (let i = 0; i < 12; i++) {
    let angle = Math.random() * 6.2832
    let distance = range[0] + Math.random() * (range[1] - range[0])
    let x = Math.floor(player.x + Math.cos(angle) * distance) + 0.5
    let z = Math.floor(player.z + Math.sin(angle) * distance) + 0.5
    let y = level.getHeight(FigureHeights.MOTION_BLOCKING_NO_LEAVES, Math.floor(x), Math.floor(z))
    if (Math.abs(y - player.y) > 3 || !isSolidGround(level.getBlock(Math.floor(x), y - 1, Math.floor(z)))) continue
    if (figureFacing(player, x, y, z) > 0.2 || !figureInSight(player, x, y, z)) continue
    if (level.getPlayers().some(other => figureDistance(other, x, z) < FIGURE_TOO_CLOSE + 1)) continue
    return [x, y, z]
  }
  return null
}

function figureYaw(player, x, z) {
  return Math.atan2(x - player.x, player.z - z) * 57.2958
}

function showFigure(player) {
  const spot = findFigureSpot(player)
  if (spot) placeFigure(player, spot)
  return !!spot
}

function placeFigure(player, spot) {
  const x = spot[0], y = spot[1], z = spot[2]
  const entity = player.level.createEntity('minecraft:armor_stand')
  const suit = part => ({ id: 'nuclearcraft:hazmat_' + part, Count: 1 })
  // A marker has no size: nothing can touch it, and looking at it shows no name.
  entity.mergeNbt({
    Marker: true, Invisible: true, Invulnerable: true, Silent: true, NoGravity: true, Tags: [FIGURE_TAG],
    ArmorItems: [suit('boots'), suit('pants'), suit('chest'), suit('mask')],
    Pose: { Head: NBT.listTag([NBT.floatTag(4), NBT.floatTag(0), NBT.floatTag(Math.random() < 0.5 ? 14 : -14)]) }
  })
  entity.setPositionAndRotation(x, y, z, figureYaw(player, x, z), 0)
  figures.making = true
  entity.spawn()
  figures.making = false
  figures.list.push({ entity: entity, player: player, x: x, y: y, z: z, keep: figureDistance(player, x, z), steps: 0, age: 0, seen: 0, away: 0 })
  // Something to turn around for.
  fogSound(player.server, 'minecraft:block.gravel.step', x, y, z, 1, 0.6)
  player.server.scheduleInTicks(11, () => fogSound(player.server, 'minecraft:block.gravel.step', x, y, z, 1, 0.55))
}

function figureMet(figure) {
  // Friends who stood there saw it too, so it was their turn as well.
  figure.player.level.getPlayers().forEach(other => {
    if (other.distanceToSqr(figure.player) > 1024) return
    const data = other.persistentData
    data.putInt('tnw_figure_left', Math.max(0, data.getInt('tnw_figure_left') - 1))
  })
}

// While nobody has noticed it, it walks after a player who walks on, always behind them.
// Without this a walking player has left it behind in the dark before they turn round.
function followPlayer(figure, distance) {
  const { player, keep } = figure
  if (keep > FIGURE_OUTSIDE[1] + 1 || distance < keep + 0.3) return
  const x = player.x + (figure.x - player.x) / distance * keep
  const z = player.z + (figure.z - player.z) / distance * keep
  const y = player.level.getHeight(FigureHeights.MOTION_BLOCKING_NO_LEAVES, Math.floor(x), Math.floor(z))
  if (Math.abs(y - player.y) > 3 || !isSolidGround(player.level.getBlock(Math.floor(x), y - 1, Math.floor(z)))) return
  if (player.level.getPlayers().some(other => figureFacing(other, x, y, z) > 0.2 && figureDistance(other, x, z) < 16)) return
  figure.steps += figureDistance(figure, x, z)
  if (figure.steps > 2.2) {
    figure.steps = 0
    fogSound(player.server, 'minecraft:block.gravel.step', x, y, z, 0.8, 0.6)
  }
  figure.x = x
  figure.y = y
  figure.z = z
}

// Moves one figure on. Returns false when it is gone. Runs every second tick.
function moveFigure(figure, foggy) {
  const { entity, player, x, y, z } = figure
  const gone = met => {
    entity.discard()
    if (met) figureMet(figure)
    return false
  }
  if (entity.isRemoved()) return false
  if (!foggy || !player.isAlive() || player.isRemoved() || String(player.level.dimension) != 'minecraft:overworld') return gone(figure.seen > 0)
  const near = player.level.getPlayers().find(other => !other.spectator && figureDistance(other, x, z) < FIGURE_TOO_CLOSE && Math.abs(other.y - y) < 5)
  if (near) {
    // Right behind your ear.
    fogAround(near, 'tnw:fog_whisper', (near.yaw - 90) * 0.01745, 1, 0.7, 0.8)
    return gone(true)
  }
  figure.age += 2
  const distance = Math.max(0.1, figureDistance(player, x, z))
  const facing = figureFacing(player, x, y, z)
  const visible = figureInSight(player, x, y, z)
  if (visible && facing > 0.65) {
    figure.seen += 2
    figure.away = 0
  } else if (figure.seen > 0 && (!visible || facing < 0.35)) figure.away += 2
  if (figure.away >= 8) return gone(true)
  if (figure.seen == 0 && (figure.age > FIGURE_WAITS || distance > 18)) return gone(false)
  if (figure.seen > FIGURE_STARES) {
    // Backwards, still looking at you, until the fog has it.
    if (figure.seen > FIGURE_STARES + 120) return gone(true)
    figure.x = x + (x - player.x) / distance * 0.16
    figure.z = z + (z - player.z) / distance * 0.16
  }
  if (figure.seen == 0 && facing < 0.2) followPlayer(figure, distance)
  entity.setPositionAndRotation(figure.x, figure.y, figure.z, figureYaw(player, figure.x, figure.z), 0)
  return true
}

// When each player can meet it tonight, as the time of day of the next one.
function planFigures(player, day, tonight) {
  const data = player.persistentData
  if (data.contains('tnw_figure_day') && data.getInt('tnw_figure_day') == day) return
  data.putInt('tnw_figure_day', day)
  data.putInt('tnw_figure_left', tonight ? 1 + Math.floor(Math.random() * FIGURE_MOST) : 0)
  data.putInt('tnw_figure_next', nextFigure(global.tnwFogStart + FIGURE_AFTER))
}

// Some time in the half of the night that is left.
function nextFigure(from) {
  const last = global.tnwFogEnd - FIGURE_BEFORE_END
  return Math.floor(from + Math.random() * Math.max(0, last - from) * 0.6)
}

ServerEvents.tick(event => {
  const { server } = event
  const tick = server.tickCount
  if (tick % 2 != 0) return
  const level = server.overworld()
  const foggy = global.tnwFogIn(level)
  if (figures.list.length > 0) figures.list = figures.list.filter(figure => moveFigure(figure, foggy))
  if (!foggy || tick % 20 != 0) return

  const time = level.dayTime() % 24000
  const day = Math.floor(level.dayTime() / 24000)
  const data = server.persistentData
  if (!data.contains('tnw_figure_rolled') || data.getInt('tnw_figure_rolled') != day) {
    data.putInt('tnw_figure_rolled', day)
    data.putBoolean('tnw_figure_tonight', Math.random() < FIGURE_NIGHTS)
  }
  level.getPlayers().forEach(player => {
    if (player.spectator || !player.isAlive()) return
    planFigures(player, day, data.getBoolean('tnw_figure_tonight'))
    const own = player.persistentData
    if (own.getInt('tnw_figure_left') <= 0 || time < own.getInt('tnw_figure_next') || time > global.tnwFogEnd - FIGURE_BEFORE_END / 2) return
    // One at a time for people who are together.
    if (figures.list.some(figure => figure.player.distanceToSqr(player) < 4096)) return
    if (showFigure(player)) own.putInt('tnw_figure_next', nextFigure(time + 900))
  })
})

// One that was saved with the world, because the server stopped while it stood there.
EntityEvents.spawned('minecraft:armor_stand', event => {
  if (!figures.making && event.entity.tags.contains(FIGURE_TAG)) event.cancel()
})
