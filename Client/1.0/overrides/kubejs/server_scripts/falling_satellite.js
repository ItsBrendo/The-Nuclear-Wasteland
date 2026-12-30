// Once in a while a dead satellite comes down after dark. It burns across the sky, everybody
// hears it land, and the crater is radioactive for three days. What is in the wreck is worth
// the suit, or the wait. Somebody else may not wait.
// Trial. Uses supply_drop.js, siren_rods.js, hotspots.js and life_report.js.

// Days count from 0, so 7 is the evening of the eighth day.
const FALL_FIRST_DAY = 7
// Days between two of them.
const FALL_GAP = [8, 13]
// When: after sunset, so that you see it, but not in the middle of the night.
const FALL_TIME = [12900, 15500]
// Distance from the player it comes down near.
const FALL_NEAREST = 90, FALL_FARTHEST = 170
// Never this close to anybody, or to a bed somebody respawns at.
const FALL_SAFE = 60
// How long it is in the air, in ticks.
const FALL_TICKS = 130
// Days until the crater is cold, and how hot it is at first (see hotspots.js).
const FALL_HOT_DAYS = 3
// Craters the world remembers. An older one only loses its place on the radio.
const FALL_KEPT = 6

const FALL_KINDS = {
  weather: { weight: 4, dose: 250000, big: 'A weather satellite.', line: 'It watched the weather for thirty years. There may be a card left in it.' },
  cargo: { weight: 4, dose: 120000, big: 'A supply pod.', line: 'Somebody up there never got their dinner.' },
  reactor: { weight: 2, dose: 700000, big: 'It had a reactor.', line: 'That one ran on uranium. Wait, or wear everything you have.' }
}
const FallHeight = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap$Types')
// Ground it may hit. Anything else could be something that somebody built.
const FALL_GROUND = /^(biomesoplenty:(dried_salt|wasteland_\w+)|minecraft:(dirt|coarse_dirt|rooted_dirt|sand|red_sand|gravel|grass_block|lime_concrete_powder|dead_bush))$/
const fallState = { flying: false, by: '' }

function fallRun(server, command) {
  return server.runCommandSilent('execute in minecraft:overworld run ' + command)
}

function fallList(data) {
  const list = []
  for (let i = 0; i < FALL_KEPT; i++) {
    if (data.contains('tnw_fall_' + i)) list.push(data.getCompound('tnw_fall_' + i))
  }
  return list
}

// From 1 when it lands to 0 when it is cold.
function fallHeat(level, fall) {
  return Math.max(0, Math.min(1, 1 - (level.dayTime() / 24000 - fall.getDouble('when')) / FALL_HOT_DAYS))
}

// For hotspots.js, which does the ticking, the suit and the warnings.
function fallPlaces(level) {
  const places = []
  fallList(level.server.persistentData).forEach(fall => {
    const heat = fallHeat(level, fall), kind = FALL_KINDS[String(fall.getString('kind'))]
    if (heat <= 0 || !kind) return
    places.push({
      spot: { flat: 1, ticks: 14 + 20 * heat, burns: 6 + 10 * heat, dose: kind.dose * heat, gone: null, big: kind.big, line: kind.line },
      name: 'fall_' + fall.getString('kind'), x: fall.getInt('x') + 0.5, y: fall.getInt('y') - 2, z: fall.getInt('z') + 0.5, clean: true, checked: 0
    })
  })
  return places
}

// Open natural ground, with nothing in it that a player could have put there.
function fallSpot(level, x, z) {
  const y = level.getHeight(FallHeight.MOTION_BLOCKING_NO_LEAVES, x, z)
  if (y < 58 || y > 180) return null
  for (let dx = -9; dx <= 9; dx += 3) {
    for (let dz = -9; dz <= 9; dz += 3) {
      let top = level.getHeight(FallHeight.MOTION_BLOCKING_NO_LEAVES, x + dx, z + dz)
      if (Math.abs(top - y) > 6 || !FALL_GROUND.test(String(level.getBlock(x + dx, top - 1, z + dz).id))) return null
    }
  }
  // Chests, furnaces and machines, also buried ones.
  for (let cx = (x - 9) >> 4; cx <= (x + 9) >> 4; cx++) {
    for (let cz = (z - 9) >> 4; cz <= (z + 9) >> 4; cz++) {
      if (!level.getChunk(cx, cz).blockEntities.isEmpty()) return null
    }
  }
  const far = p => (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z) > FALL_SAFE * FALL_SAFE
  const clear = level.getPlayers().every(player => far(player) && (player.respawnPosition === null || far(player.respawnPosition)))
  return clear && landNear(level.server, x, z, 80) === null ? y : null
}

function fallPick(server) {
  const data = server.persistentData, names = Object.keys(FALL_KINDS)
  // The first one is always the one with the card.
  if (!data.contains('tnw_fall_count')) return 'weather'
  let pick = Math.random() * names.reduce((sum, name) => sum + FALL_KINDS[name].weight, 0)
  return names.find(name => (pick -= FALL_KINDS[name].weight) < 0) || names[0]
}

function fallCrater(server, x, z, kind) {
  const level = server.overworld()
  const y = level.getHeight(FallHeight.MOTION_BLOCKING_NO_LEAVES, x, z)
  const HOT = ['minecraft:magma_block', 'minecraft:blackstone', 'minecraft:basalt', 'minecraft:coal_block', 'minecraft:blackstone']
  for (let dx = -8; dx <= 8; dx++) {
    for (let dz = -8; dz <= 8; dz++) {
      let far = Math.sqrt(dx * dx + dz * dz) + Math.random() * 0.8
      if (far > 8) continue
      let deep = Math.round(4 * (1 - (far / 6.5) * (far / 6.5)))
      let floor = y - 1 - Math.max(0, deep)
      for (let h = floor + 1; h < y + 7; h++) level.getBlock(x + dx, h, z + dz).set('minecraft:air')
      level.getBlock(x + dx, floor + (far > 6.5 && far < 7.6 ? 1 : 0), z + dz).set(far < 3.4 ? HOT[Math.floor(Math.random() * HOT.length)] : 'minecraft:coarse_dirt')
      if (far > 6.5 && far < 7.6) level.getBlock(x + dx, floor, z + dz).set('minecraft:coarse_dirt')
      if (far < 5 && Math.random() < 0.10) level.getBlock(x + dx, floor + 1, z + dz).set('minecraft:fire')
    }
  }
  const b = y - 4
  const put = (dx, dy, dz, id) => fallRun(server, 'setblock ' + (x + dx) + ' ' + (b + dy) + ' ' + (z + dz) + ' ' + id)
  const shell = kind == 'reactor' ? 'minecraft:yellow_concrete' : kind == 'cargo' ? 'minecraft:orange_concrete' : 'minecraft:white_concrete'
  put(0, 0, 0, 'minecraft:light_gray_concrete')
  put(0, 1, 0, 'minecraft:barrel[facing=up]{LootTable:"tnw:chests/satellite_' + kind + '",CustomName:\'{"text":"Wreck"}\'}')
  put(1, 0, 0, shell)
  put(0, 0, 1, 'minecraft:gray_concrete')
  put(-1, 0, 1, shell)
  if (kind == 'cargo') {
    put(1, 1, 0, 'minecraft:orange_wool')
    put(1, 0, -1, 'minecraft:white_wool')
    put(2, 0, -1, 'minecraft:orange_wool')
  } else {
    put(1, 1, 0, 'minecraft:end_rod[facing=up]')
    let panel = kind == 'reactor' ? 'minecraft:yellow_stained_glass' : 'minecraft:blue_stained_glass'
    ;[-1, -2, -3].forEach(i => { put(i, -Math.floor(i / 2), 0, panel); put(i, -Math.floor(i / 2), 1, panel) })
    ;[2, 3, 4].forEach(i => { put(i, Math.floor(i / 2), 0, panel); put(i, Math.floor(i / 2), -1, panel) })
  }
  put(1, 0, 2, 'minecraft:campfire[signal_fire=true]')
  return y
}

// Remembers a wreck, in the place of the oldest one.
function fallKeep(server, x, y, z, kind) {
  const data = server.persistentData, count = data.getInt('tnw_fall_count'), key = 'tnw_fall_' + (count % FALL_KEPT)
  data.remove(key)
  const fall = data.getCompound(key)
  fall.putInt('x', x)
  fall.putInt('y', y)
  fall.putInt('z', z)
  fall.putDouble('when', server.overworld().dayTime() / 24000)
  fall.putString('kind', kind)
  fall.putBoolean('empty', false)
  data.put(key, fall)
  data.putInt('tnw_fall_count', count + 1)
}

function fallLand(server, x, z, kind) {
  const level = server.overworld()
  const y = fallCrater(server, x, z, kind)
  fallRun(server, 'kill @e[type=minecraft:block_display,tag=tnw_fall]')
  fallRun(server, 'particle minecraft:explosion_emitter ' + x + ' ' + y + ' ' + z + ' 3 1 3 0 8 force')
  fallRun(server, 'particle minecraft:campfire_signal_smoke ' + x + ' ' + (y + 2) + ' ' + z + ' 4 1 4 0.12 90 force')
  fallRun(server, 'particle minecraft:lava ' + x + ' ' + y + ' ' + z + ' 3 1 3 0 60 force')
  fallKeep(server, x, y, z, kind)
  fallState.flying = false
  level.getPlayers().forEach(player => {
    // The bang comes from its direction, but close enough to be heard.
    const dx = x - player.x, dz = z - player.z, far = Math.max(1, Math.sqrt(dx * dx + dz * dz)), near = Math.min(far, 24) / far
    fallRun(server, 'playsound minecraft:entity.generic.explode ambient ' + player.username + ' ' + (player.x + dx * near) + ' ' + player.y + ' ' + (player.z + dz * near) + ' 3 0.5')
    player.tell(Text.of(DROP_NAME + 'Something came down §e' + Math.round(far / 10) * 10 + ' blocks ' + dropWay(dx, dz) + '§r of you, at §e' + x + ', ' + z + '§r. It is hot, and it cools down over ' + FALL_HOT_DAYS + ' days.'))
  })
}

function fallCall(server, x, z, kind) {
  if (fallState.flying) return false
  fallState.flying = true
  const level = server.overworld()
  const y = level.getHeight(FallHeight.MOTION_BLOCKING_NO_LEAVES, x, z)
  // It comes in low and from far away, on the same side for everybody.
  const angle = Math.random() * 6.28318
  const from = [x + Math.cos(angle) * 160, y + 115, z + Math.sin(angle) * 160]
  rodSky(server)
  level.getPlayers().forEach(player => {
    player.setStatusMessage(Text.of('§6Look up.'))
    server.runCommandSilent('execute as ' + player.username + ' at @s run playsound minecraft:item.elytra.flying ambient @s ~ ~20 ~ 1.2 0.5')
  })
  fallRun(server, 'kill @e[type=minecraft:block_display,tag=tnw_fall]')
  fallRun(server, 'summon minecraft:block_display ' + from.map(n => n.toFixed(1)).join(' ') + ' {Tags:["tnw_fall"],view_range:8f,teleport_duration:1,brightness:{sky:15,block:15},block_state:{Name:"minecraft:magma_block"},transformation:{left_rotation:[0f,0f,0f,1f],right_rotation:[0.3f,0.3f,0f,0.9f],translation:[-1.5f,-1.5f,-1.5f],scale:[3f,3f,3f]}}')
  for (let i = 0; i < FALL_TICKS; i++) {
    let t = i / FALL_TICKS
    let at = (from[0] + (x - from[0]) * t).toFixed(2) + ' ' + (from[1] + (y - from[1]) * t).toFixed(2) + ' ' + (from[2] + (z - from[2]) * t).toFixed(2)
    server.scheduleInTicks(1 + i, () => {
      fallRun(server, 'tp @e[type=minecraft:block_display,tag=tnw_fall] ' + at)
      fallRun(server, 'particle minecraft:flame ' + at + ' 0.9 0.9 0.9 0.05 30 force')
      fallRun(server, 'particle minecraft:lava ' + at + ' 0.6 0.6 0.6 0 4 force')
      fallRun(server, 'particle minecraft:large_smoke ' + at + ' 0.7 0.7 0.7 0.02 14 force')
      fallRun(server, 'particle minecraft:campfire_signal_smoke ' + at + ' 0.5 0.5 0.5 0.004 4 force')
    })
  }
  server.scheduleInTicks(1 + FALL_TICKS, () => fallLand(server, x, z, kind))
  return true
}

function fallTry(server) {
  const level = server.overworld()
  const players = level.getPlayers().filter(player => !player.spectator)
  if (players.length == 0) return false
  const target = players[Math.floor(Math.random() * players.length)]
  for (let i = 0; i < 12; i++) {
    let angle = Math.random() * 6.28318, far = FALL_NEAREST + Math.random() * (FALL_FARTHEST - FALL_NEAREST)
    let x = Math.floor(target.x + Math.cos(angle) * far), z = Math.floor(target.z + Math.sin(angle) * far)
    if (fallSpot(level, x, z) !== null) return fallCall(server, x, z, fallPick(server))
  }
  return false
}

// Opening the barrel takes its loot table away. The first one there is told to everybody.
function fallOpened(server, level) {
  fallList(server.persistentData).forEach(fall => {
    if (fall.getBoolean('empty')) return
    const x = fall.getInt('x'), y = fall.getInt('y') - 3, z = fall.getInt('z')
    const near = level.getPlayers().filter(player => !player.spectator && dropDist(player, x, y, z) < 400)
    if (near.length == 0) return
    const barrel = level.getBlock(x, y, z)
    if (barrel.id == 'minecraft:barrel' && barrel.entityData && barrel.entityData.contains('LootTable')) return
    fall.putBoolean('empty', true)
    if (server.playerCount > 1 && fallState.by == x + ' ' + y + ' ' + z) dropTell(server, '§e' + fallState.name + '§r got to the wreck first.')
  })
}

BlockEvents.rightClicked('minecraft:barrel', event => {
  const { block, player } = event
  if (String(event.hand) != 'MAIN_HAND' || !block.entityData || !block.entityData.contains('LootTable')) return
  fallState.by = block.x + ' ' + block.y + ' ' + block.z
  fallState.name = player.username
})

ServerEvents.tick(event => {
  const { server } = event
  if (server.tickCount % 20 != 0) return
  const level = server.overworld(), data = server.persistentData
  fallOpened(server, level)
  const day = Math.floor(level.dayTime() / 24000), time = level.dayTime() % 24000
  if (!data.contains('tnw_fall_next')) data.putInt('tnw_fall_next', Math.max(day, FALL_FIRST_DAY) + Math.floor(Math.random() * 3))
  if (day < data.getInt('tnw_fall_next') || time < FALL_TIME[0] || time > FALL_TIME[1]) return
  // Not on a black fog night: nobody would see it. And a failed search waits 30 seconds.
  if (server.tickCount % 600 != 0 || global.tnwFogIn(level) || storm.siren > 0) return
  if (fallTry(server)) data.putInt('tnw_fall_next', day + FALL_GAP[0] + Math.floor(Math.random() * (FALL_GAP[1] - FALL_GAP[0] + 1)))
})
