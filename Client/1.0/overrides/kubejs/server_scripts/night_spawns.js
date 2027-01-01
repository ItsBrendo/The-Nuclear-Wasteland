// Where monsters may appear in the Overworld. In Control's waves (config/incontrol/
// spawner.json) check their distance from one random player only, so with friends
// a wave could land right on top of somebody else. They also ignore torches,
// except in the two or three blocks next to one.
// Here every player counts, and a monster needs a spot that no torch reaches.
// Spawner blocks, story events and commands are left alone.
const SpawnEnemy = Java.loadClass('net.minecraft.world.entity.monster.Enemy')
const SpawnLight = Java.loadClass('net.minecraft.world.level.LightLayer')
const SPAWN_SURFACE = 60
const SPAWN_AWAY_SURFACE = 30
const SPAWN_AWAY_CAVES = 15

// event.cancel() only skips the monster's equipment here; it still appears.
EntityEvents.checkSpawn(event => {
  const { entity, level, x, y, z } = event
  if (String(event.type) != 'NATURAL' || !(entity instanceof SpawnEnemy)) return
  if (String(level.dimension) != 'minecraft:overworld') return
  const away = y >= SPAWN_SURFACE ? SPAWN_AWAY_SURFACE : SPAWN_AWAY_CAVES
  const tooClose = level.players.some(p => !p.spectator && (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y) + (p.z - z) * (p.z - z) < away * away)
  // The waves have no time of day either: under the open sky they wait for the night.
  // getMaxLocalRawBrightness counts how dark the sky is, so 8 and up means daylight.
  const daylight = level.getMaxLocalRawBrightness(entity.blockPosition()) > 7
  if (tooClose || daylight || level.getBrightness(SpawnLight.BLOCK, entity.blockPosition()) > 0) {
    entity.setSpawnCancelled(true)
    return
  }
  // From day 10 on, something worse sometimes takes its place (late_mobs.js).
  if (lateInstead(level, entity, x, y, z)) entity.setSpawnCancelled(true)
})
