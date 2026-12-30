// During an acid storm the rain soaks through thin roofs: drops gather under the ceiling, fall and
// leave marks on the floor. It is only a look, and a warning. What hurts is in salt_seep.js.
// What acid can soak or eat through drips: wood, leaves, wool, hay, soil, sand, gravel and salt.
// Stone, metal, glass, concrete and terracotta stay dry.
// Kept apart from the other scripts on purpose, so it can move into the Corrosive Rain mod later.
// Asked for by Brendan, 2026-12-30.
const DripWeather = Java.loadClass('com.itsbrendo.corrosiverain.AcidWeather')
// A roof thicker than this stays dry.
const DRIP_ROOF = 3
// How far from the player, and how far above their eyes, a ceiling can drip.
const DRIP_RANGE = 7, DRIP_CEILING = 8
// Every so many ticks, this many spots around each player get a drop if they are under such a roof.
const DRIP_TICKS = 5, DRIP_SPOTS = 10
const DRIP_TAGS = ['minecraft:planks', 'minecraft:logs', 'minecraft:leaves', 'minecraft:wool', 'minecraft:wool_carpets',
  'minecraft:wooden_slabs', 'minecraft:wooden_stairs', 'minecraft:wooden_trapdoors', 'minecraft:dirt', 'minecraft:sand',
  'forge:sand', 'forge:gravel']
const DRIP_BLOCKS = ['biomesoplenty:dried_salt', 'minecraft:hay_block', 'minecraft:clay', 'minecraft:snow_block',
  'minecraft:dirt_path', 'minecraft:farmland']
// Whether a kind of block lets acid through, remembered by id.
let dripSoaks = {}

function soaksThrough(block) {
  const id = String(block.id)
  if (dripSoaks[id] === undefined) {
    dripSoaks[id] = DRIP_BLOCKS.indexOf(id) >= 0 || /_concrete_powder$/.test(id) || DRIP_TAGS.some(tag => block.hasTag(tag))
  }
  return dripSoaks[id]
}

function dripAt(level, x, z, eyeY) {
  const top = level.getHeight('motion_blocking', x, z)
  if (top <= eyeY || top - eyeY > DRIP_CEILING + DRIP_ROOF) return
  let ceiling = null
  for (let y = eyeY; y < top; y++) {
    let block = level.getBlock(x, y, z)
    let shape = block.blockState.getCollisionShape(level, block.pos)
    if (shape.isEmpty()) continue
    if (ceiling === null) {
      // A wall, not a ceiling, or a roof that is too thick.
      if (y == eyeY || top - y > DRIP_ROOF) return
      ceiling = y + shape.min('y')
    }
    if (!soaksThrough(block)) return
  }
  if (ceiling === null || !DripWeather.isAcidRainingAt(level, new BlockPos(x, top, z))) return
  // A honey drop hangs, falls and leaves a mark by itself, and it has the colour of the rain.
  level.sendParticles('minecraft:dripping_honey', x + 0.1 + Math.random() * 0.8, ceiling - 0.05, z + 0.1 + Math.random() * 0.8, 1, 0, 0, 0, 0)
}

ServerEvents.tick(event => {
  const { server } = event
  if (server.tickCount % DRIP_TICKS != 0) return
  const level = server.overworld()
  if (!level.isRaining()) return
  level.getPlayers().forEach(player => {
    if (player.spectator) return
    const eyeY = Math.floor(player.eyeY)
    for (let i = 0; i < DRIP_SPOTS; i++) {
      let x = Math.floor(player.x) + Math.floor(Math.random() * (DRIP_RANGE * 2 + 1)) - DRIP_RANGE
      let z = Math.floor(player.z) + Math.floor(Math.random() * (DRIP_RANGE * 2 + 1)) - DRIP_RANGE
      dripAt(level, x, z, eyeY)
    }
  })
})
