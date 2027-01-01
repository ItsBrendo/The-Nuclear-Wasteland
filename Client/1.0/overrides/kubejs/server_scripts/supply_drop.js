// Supply drops: an old army drone still flies its route. Now and then it leaves
// one crate out in the open, with a column of smoke over it. Everybody hears where
// it came down, and so do the dead. The loot is medicine and food, never metal, so
// a drop keeps players alive without skipping the mining.

// Days count from 0, so 2 is the morning of the third day.
const DROP_FIRST_DAY = 2
// Days until the next one after the first, second, third drop and so on. The last number
// repeats, so drops come on days 3, 6, 10, 15, 21, 28 and then once a week.
const DROP_GAPS = [3, 4, 5, 6, 7]
// When it comes, in ticks after sunrise. Late enough to have finished breakfast,
// early enough to be back before dark.
const DROP_TIME = 2000
// Distance from the player it is aimed at. Far enough to be a trip.
const DROP_NEAREST = 110
const DROP_FARTHEST = 190
// The same, when a green flare marks the spot (flares.js).
const DROP_MARK_NEAREST = 6
const DROP_MARK_FARTHEST = 16
// The dead wait until somebody is this close, then rise around the crate.
const DROP_WAKE = 26
const DROP_GUARDS = ['minecraft:husk', 'minecraft:husk', 'minecraft:zombie_villager', 'minecraft:stray']
// One more of the dead for every drop there has been, up to this many.
const DROP_EXTRA_MOST = 6
const DROP_NAME = '§6[Radio]§r '
const DROP_CRATE = 'minecraft:barrel'

const DropHeightmap = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap$Types')
const DROP_WAYS = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east']

// How many drops there have been. Worlds from before drops were counted had one every 3 days.
function dropCount(data) {
  if (data.contains('tnw_drop_count')) return data.getInt('tnw_drop_count')
  if (!data.contains('tnw_drop_last')) return 0
  return Math.max(1, Math.floor((data.getInt('tnw_drop_last') - DROP_FIRST_DAY) / 3) + 1)
}

function dropDue(data, day) {
  if (day < DROP_FIRST_DAY) return false
  const count = dropCount(data)
  return count == 0 || day - data.getInt('tnw_drop_last') >= DROP_GAPS[Math.min(count, DROP_GAPS.length) - 1]
}

// Harder drops carry more: the first two, the next two, and all after that.
function dropLoot(number) {
  return 'tnw:chests/supply_drop' + (number > 4 ? '_late' : number > 2 ? '_mid' : '')
}

function dropWay(dx, dz) {
  return DROP_WAYS[(Math.round(Math.atan2(dz, dx) / 0.785398) + 8) % 8]
}

// Whether there is room to stand. The height the game gives is the ground below a tree, so
// without this the dead and the crate could end up inside its leaves.
function dropFree(level, x, y, z) {
  return [y, y + 1].every(h => {
    const block = level.getBlock(x, h, z)
    return block.blockState.getCollisionShape(level, block.pos).isEmpty()
  })
}

// Rough ground is fine, water, blood and leaves are not.
function dropSpot(level, x, z) {
  const y = level.getHeight(DropHeightmap.MOTION_BLOCKING_NO_LEAVES, x, z)
  if (y < 55 || y > 200) return null
  for (let dx = -1; dx <= 2; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      let ground = level.getBlock(x + dx, y - 1, z + dz).blockState
      if (!ground.fluidState.isEmpty() || !level.getBlock(x + dx, y, z + dz).blockState.fluidState.isEmpty()) return null
    }
  }
  if (!dropFree(level, x, y, z) || !dropFree(level, x + 1, y, z)) return null
  return level.getBlock(x, y - 1, z).blockState.isSolidRender(level, level.getBlock(x, y - 1, z).pos) ? y : null
}

function dropRun(server, command) {
  return server.runCommandSilent('execute in minecraft:overworld run ' + command)
}

function dropTell(server, text) {
  server.overworld().getPlayers().forEach(player => player.tell(Text.of(DROP_NAME + text)))
}

// The crate, and a smoke signal next to it: a campfire on hay smokes 24 blocks high.
function dropLand(server, target, number, marked) {
  const level = server.overworld()
  const nearest = marked ? DROP_MARK_NEAREST : DROP_NEAREST, farthest = marked ? DROP_MARK_FARTHEST : DROP_FARTHEST
  for (let i = 0; i < 12; i++) {
    let angle = Math.random() * 6.28318
    let far = nearest + Math.random() * (farthest - nearest)
    let x = Math.floor(target.x + Math.cos(angle) * far), z = Math.floor(target.z + Math.sin(angle) * far)
    let y = dropSpot(level, x, z)
    if (y === null) continue
    dropRun(server, 'setblock ' + x + ' ' + y + ' ' + z + ' ' + DROP_CRATE + '[facing=up]{LootTable:"' + dropLoot(number) + '",CustomName:\'{"text":"Supply Drop"}\'}')
    dropRun(server, 'setblock ' + (x + 1) + ' ' + (y - 1) + ' ' + z + ' minecraft:hay_block')
    dropRun(server, 'setblock ' + (x + 1) + ' ' + y + ' ' + z + ' minecraft:campfire[lit=true,signal_fire=true]')
    let drop = server.persistentData.getCompound('tnw_drop')
    drop.putInt('x', x)
    drop.putInt('y', y)
    drop.putInt('z', z)
    drop.putInt('day', Math.floor(level.dayTime() / 24000))
    drop.putInt('number', number)
    drop.putBoolean('lying', true)
    drop.putBoolean('awake', false)
    server.persistentData.put('tnw_drop', drop)
    return drop
  }
  return null
}

// Number 1 is the first drop. It sets the guards and the loot.
function dropCall(server, number) {
  const level = server.overworld()
  const players = level.getPlayers().filter(player => !player.spectator)
  if (players.length == 0) return false
  dropClear(server)
  const target = players[Math.floor(Math.random() * players.length)]
  const mark = server.persistentData.getCompound('tnw_drop_mark')
  const marked = server.persistentData.contains('tnw_drop_mark')
  let drop = marked ? dropLand(server, { x: mark.getInt('x'), z: mark.getInt('z') }, number, true) : null
  if (!drop) drop = dropLand(server, target, number, false)
  if (!drop) return false
  server.persistentData.remove('tnw_drop_mark')
  rodSky(server)
  const x = drop.getInt('x'), z = drop.getInt('z')
  players.forEach(player => {
    const dx = x - player.x, dz = z - player.z
    const far = Math.round(Math.sqrt(dx * dx + dz * dz) / 10) * 10
    // A low engine overhead, going the way the crate went.
    const at = (player.x + dx * 0.15).toFixed(1) + ' ' + (player.y + 20).toFixed(1) + ' ' + (player.z + dz * 0.15).toFixed(1)
    server.runCommandSilent('execute as ' + player.username + ' at @s run playsound minecraft:item.elytra.flying ambient @s ' + at + ' 1.4 0.5')
    player.tell(Text.of(DROP_NAME + 'A supply drone just passed over. Its crate came down about §e' + far + ' blocks ' + dropWay(dx, dz) + '§r of you, at §e' + x + ', ' + z + '§r. Look for the smoke.'))
    if (!player.persistentData.getBoolean('tnw_hint_drop')) {
      player.persistentData.putBoolean('tnw_hint_drop', true)
      player.tell(Text.of(DROP_NAME + 'It holds food and medicine for one, and it is gone by tomorrow. The dead heard it too.'))
      player.tell(Text.of(DROP_NAME + 'Every drop draws more of them, and the drone comes less and less often.'))
    }
  })
  return true
}

// Squared distance. The game's own distanceToSqr only takes one form in this engine.
function dropDist(player, x, y, z) {
  return (player.x - x) * (player.x - x) + (player.y - y) * (player.y - y) + (player.z - z) * (player.z - z)
}

// Takes away a crate nobody opened, and the smoke. Leaves everything a player changed.
function dropClear(server) {
  const drop = server.persistentData.getCompound('tnw_drop')
  if (!drop.contains('x')) return
  const x = drop.getInt('x'), y = drop.getInt('y'), z = drop.getInt('z')
  const level = server.overworld()
  if (drop.getBoolean('lying') && level.getBlock(x, y, z).id == DROP_CRATE) {
    // Without this, the crate would spill its loot on the ground as it goes.
    level.getBlock(x, y, z).entity.setLootTable(new ResourceLocation('minecraft:empty'), 0)
    level.getBlock(x, y, z).set('minecraft:air')
  }
  if (level.getBlock(x + 1, y, z).id == 'minecraft:campfire') level.getBlock(x + 1, y, z).set('minecraft:air')
  if (level.getBlock(x + 1, y - 1, z).id == 'minecraft:hay_block') level.getBlock(x + 1, y - 1, z).set('minecraft:coarse_dirt')
  server.persistentData.remove('tnw_drop')
}

// More friends, more dead, and more with every drop. They rise in a ring, never right beside anybody.
function dropWake(server, drop, near) {
  const level = server.overworld()
  const x = drop.getInt('x'), z = drop.getInt('z')
  const count = 2 + 2 * Math.min(near.length, 5) + Math.min(Math.max(drop.getInt('number'), 1), DROP_EXTRA_MOST)
  for (let i = 0, made = 0; i < count * 12 && made < count; i++) {
    let angle = Math.random() * 6.28318, far = 5 + Math.random() * 9
    let mx = Math.floor(x + Math.cos(angle) * far), mz = Math.floor(z + Math.sin(angle) * far)
    let my = level.getHeight(DropHeightmap.MOTION_BLOCKING_NO_LEAVES, mx, mz)
    if (level.getPlayers().some(player => dropDist(player, mx + 0.5, my, mz + 0.5) < 144)) continue
    if (!level.getBlock(mx, my - 1, mz).blockState.fluidState.isEmpty() || !dropFree(level, mx, my, mz)) continue
    dropRun(server, 'summon ' + DROP_GUARDS[made % DROP_GUARDS.length] + ' ' + (mx + 0.5) + ' ' + my + ' ' + (mz + 0.5))
    dropRun(server, 'particle minecraft:large_smoke ' + (mx + 0.5) + ' ' + (my + 1) + ' ' + (mz + 0.5) + ' 0.3 0.6 0.3 0.01 20')
    made++
  }
  dropRun(server, 'playsound minecraft:entity.zombie_villager.ambient hostile @a ' + x + ' ' + drop.getInt('y') + ' ' + z + ' 2 0.6')
  drop.putBoolean('awake', true)
}

ServerEvents.tick(event => {
  const { server } = event
  if (server.tickCount % 20 != 0) return
  const level = server.overworld()
  const data = server.persistentData
  const day = Math.floor(level.dayTime() / 24000)
  const time = level.dayTime() % 24000

  if (time >= DROP_TIME && time < 8000 && dropDue(data, day)) {
    // Looking for a spot can load far-off land, so a failed search waits 30 seconds.
    if (server.tickCount % 600 == 0) {
      let number = dropCount(data) + 1
      if (dropCall(server, number)) {
        data.putInt('tnw_drop_last', day)
        data.putInt('tnw_drop_count', number)
      }
    }
  }

  if (!data.contains('tnw_drop')) return
  const drop = data.getCompound('tnw_drop')
  const x = drop.getInt('x'), y = drop.getInt('y'), z = drop.getInt('z')
  const near = level.getPlayers().filter(player => !player.spectator && dropDist(player, x, y, z) < DROP_WAKE * DROP_WAKE)
  // Only touch the crate while its chunk is loaded by somebody nearby.
  if (near.length == 0) {
    if (day > drop.getInt('day') && time >= 500) dropClear(server)
    return
  }
  if (!drop.getBoolean('lying')) return
  if (!drop.getBoolean('awake') && near.some(player => !player.creative)) dropWake(server, drop, near)
  const crate = level.getBlock(x, y, z)
  // The loot table leaves the crate when somebody opens or breaks it.
  if (crate.id == DROP_CRATE && crate.entityData && crate.entityData.contains('LootTable')) return
  drop.putBoolean('lying', false)
  near.forEach(player => { if (dropDist(player, x, y, z) < 100) fieldDone(player, 'drop') })
  let first = near[0]
  near.forEach(player => { if (dropDist(player, x, y, z) < dropDist(first, x, y, z)) first = player })
  if (server.playerCount > 1) dropTell(server, '§e' + first.username + '§r got to the supply drop first.')
})
