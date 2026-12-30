// Acid rain eats holes in the roof of the smiling water tower, so its tank is no safe home.
// The Corrosive Rain mod leaves concrete and terracotta alone, which keeps players' own houses and
// the story places whole, so this only touches the tower's own roof blocks. A hole that is patched
// with anything else, such as cobblestone, stays shut. Idea from a playtester, 2026-12-30.
const TOWER_ROOF = 26
const TOWER_RUSTS = ['minecraft:yellow_concrete', 'minecraft:yellow_terracotta', 'minecraft:orange_terracotta',
  'minecraft:brown_terracotta', 'minecraft:terracotta', 'minecraft:gray_concrete']
// One block every five seconds while it rains and a player is near: about 40 in a storm, from some
// 130 columns that are 2 to 4 blocks thick.
const TOWER_TICKS = 100
const TowerRegistries = Java.loadClass('net.minecraft.core.registries.Registries')
const TowerWeather = Java.loadClass('com.itsbrendo.corrosiverain.AcidWeather')

// The boxes of the water towers whose start is within three chunks of a player.
function towersNear(level, player, found) {
  const names = level.registryAccess().registryOrThrow(TowerRegistries.STRUCTURE)
  const cx = Math.floor(player.x / 16), cz = Math.floor(player.z / 16)
  for (let x = cx - 3; x <= cx + 3; x++) {
    for (let z = cz - 3; z <= cz + 3; z++) {
      let chunk = level.chunkSource.getChunkNow(x, z)
      if (!chunk || chunk.allStarts.isEmpty()) continue
      chunk.allStarts.forEach((structure, start) => {
        if (String(names.getKey(structure)) != 'tnw:landmarks/water_tower' || !start.isValid()) return
        start.pieces.forEach(piece => {
          if (String(piece.element).indexOf('landmarks/water_tower') >= 0) found[String(piece.boundingBox)] = piece.boundingBox
        })
      })
    }
  }
}

function rustTower(level, box) {
  // Not every column has roof left, so it tries a few.
  for (let i = 0; i < 12; i++) {
    let x = box.minX() + Math.floor(Math.random() * (box.maxX() - box.minX() + 1))
    let z = box.minZ() + Math.floor(Math.random() * (box.maxZ() - box.minZ() + 1))
    if (!level.hasChunk(Math.floor(x / 16), Math.floor(z / 16))) continue
    let y = level.getHeight('motion_blocking', x, z) - 1
    if (y < box.minY() + TOWER_ROOF) continue
    let block = level.getBlock(x, y, z)
    if (TOWER_RUSTS.indexOf(String(block.id)) < 0 || !TowerWeather.isAcidRainingAt(level, block.pos.above())) continue
    block.set('minecraft:air')
    level.sendParticles('corrosiverain:acid_fume', x + 0.5, y + 1, z + 0.5, 8, 0.3, 0.2, 0.3, 0)
    level.server.runCommandSilent('playsound minecraft:block.fire.extinguish block @a ' + x + ' ' + y + ' ' + z + ' 0.6 0.7')
    return
  }
}

ServerEvents.tick(event => {
  const { server } = event
  if (server.tickCount % TOWER_TICKS != 0) return
  const level = server.overworld()
  if (!level.isRaining()) return
  const found = {}
  level.getPlayers().forEach(player => towersNear(level, player, found))
  Object.keys(found).forEach(key => rustTower(level, found[key]))
})
