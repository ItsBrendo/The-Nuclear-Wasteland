// Acid rain seeps through thin dried salt, so a quick burrow in a hillside is no shelter from a storm.
// A player with only dried salt overhead, SALT_SAFE_DEPTH - 1 blocks or fewer, is hurt slowly, down
// to two hearts. It never kills. Any other solid block in between keeps the acid out, and the mine
// where the game starts is always dry. Idea from a playtester, 2026-12-30.
const SALT_SAFE_DEPTH = 4
// Ticks between hits. The open rain hits every 85.
const SALT_SEEP_TICKS = 170
const $SeepWeather = Java.loadClass('com.itsbrendo.corrosiverain.AcidWeather')
const $SeepArmour = Java.loadClass('net.minecraft.world.item.ArmorItem')
// Health at which it stops, in half hearts.
const SEEP_STOPS_AT = 4
HINTS.seep = ['Acid is dripping through the ceiling. Dried salt less than ' + SALT_SAFE_DEPTH + ' blocks thick does not keep it out.',
  'Put a block of dirt, stone or wood above your head, or dig deeper.']
const SEEP_ARMOUR = [['head', 0.4], ['chest', 0.3], ['legs', 0.2], ['feet', 0.1]]

// How many blocks of dried salt are between this player and the sky, or 0 if something else covers them.
function saltOverhead(level, player) {
  const x = Math.floor(player.x), z = Math.floor(player.z)
  const top = level.getHeight('motion_blocking', x, z)
  const from = Math.floor(player.eyeY) + 1
  if (top - from > 24) return 0
  let salt = 0
  for (let y = from; y < top; y++) {
    let block = level.getBlock(x, y, z)
    if (block.id == 'biomesoplenty:dried_salt') salt++
    else if (!block.blockState.getCollisionShape(level, block.pos).isEmpty()) return 0
    if (salt >= SALT_SAFE_DEPTH) return 0
  }
  return salt
}

// The share of the acid that gets past the armour, by the same numbers as the Corrosive Rain mod.
function seepPastArmour(player) {
  let open = 1
  SEEP_ARMOUR.forEach(part => {
    let stack = player.getItemBySlot(part[0])
    if (stack.hasTag('corrosiverain:acid_proof_armor') || stack.getEnchantmentLevel('corrosiverain:acid_ward') > 0) open -= part[1]
    else if (stack.item instanceof $SeepArmour) open -= part[1] / 2
  })
  return open
}

// Whether a player is in the mine or on its way out (see mine_start.js).
function inStartMine(player) {
  if (player.persistentData.getBoolean('tnw_in_mine')) return true
  const mine = loadMine(player.server)
  if (!mine) return false
  const d = MINE_DIRS[mine.dir]
  const dx = Math.floor(player.x) - mine.x, dz = Math.floor(player.z) - mine.z
  const x = dx * d[0] + dz * d[1], z = dz * d[0] - dx * d[1], y = Math.floor(player.y) - mine.y
  return x >= -1 && x <= DOOR_X + mine.steps + 2 && z >= -1 && z <= ROOM_Z + 1 && y >= -1 && y <= MINE_DEPTH + 3
}

PlayerEvents.tick(event => {
  const { player, level } = event
  if (player.age % 10 != 0 || !level.isRaining() || !player.isAlive() || player.creative || player.spectator) return
  if (level.dimension != 'minecraft:overworld') return
  const salt = saltOverhead(level, player)
  if (salt == 0 || inStartMine(player)) return
  const top = level.getHeight('motion_blocking', Math.floor(player.x), Math.floor(player.z))
  if (!$SeepWeather.isAcidRainingAt(level, new BlockPos(Math.floor(player.x), top, Math.floor(player.z)))) return
  level.sendParticles('corrosiverain:acid_fume', player.x, player.eyeY + 0.6, player.z, 2, 0.3, 0.1, 0.3, 0)
  const wet = player.persistentData.getInt('tnw_seep') + 10
  if (wet < SALT_SEEP_TICKS) { player.persistentData.putInt('tnw_seep', wet); return }
  player.persistentData.putInt('tnw_seep', 0)
  if (player.mainHandItem.hasTag('corrosiverain:umbrellas') || player.offHandItem.hasTag('corrosiverain:umbrellas')) return
  if (player.health <= SEEP_STOPS_AT) return
  const open = seepPastArmour(player)
  if (open <= 0.001) return
  player.server.runCommandSilent('damage ' + player.username + ' ' + open.toFixed(2) + ' corrosiverain:acid_rain')
  if (!hint(player, 'seep')) player.setStatusMessage(Text.of('§a☢ Acid is seeping through the salt. Cover your head with dirt or stone! ☢'))
})
