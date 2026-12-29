// Black fog night: on a rare night you barely see past your torch, and you hear
// things before you see them. It rolls in at sunset and lifts after about six
// minutes. The drawing, the times and the sleeping rule are in startup_scripts/black_fog.js.

// The first night it can come. Days count from 0, so 4 is the fifth night.
const FOG_FIRST_DAY = 4
// Nights without fog that always follow one.
const FOG_QUIET_NIGHTS = 3
// After those: the chance on the first night, and what each further night adds.
const FOG_CHANCE = 0.15
const FOG_CHANCE_STEP = 0.1
const FOG_CHANCE_MOST = 0.5
// Seconds between two sounds near a player.
const FOG_SOUND_SHORTEST = 9
const FOG_SOUND_LONGEST = 24

// Next sound for each player, in server ticks.
const fogNextSound = {}
const fogState = { on: false }

function rollFog(data, day) {
  const nights = day - data.getInt('tnw_fog_last')
  if (day < FOG_FIRST_DAY || nights <= FOG_QUIET_NIGHTS) return false
  return Math.random() < Math.min(FOG_CHANCE_MOST, FOG_CHANCE + FOG_CHANCE_STEP * (nights - FOG_QUIET_NIGHTS - 1))
}

function callFog(data, day) {
  data.putInt('tnw_fog_night', day)
  data.putInt('tnw_fog_last', day)
}

function tellFog(player) {
  player.sendData('tnw_fog', { on: fogState.on })
}

function fogSound(server, id, x, y, z, volume, pitch) {
  const at = x.toFixed(1) + ' ' + y.toFixed(1) + ' ' + z.toFixed(1)
  server.runCommandSilent('execute in minecraft:overworld positioned ' + at + ' run playsound ' + id +
    ' hostile @a[distance=..64] ' + at + ' ' + volume + ' ' + pitch.toFixed(2))
}

function fogAround(player, id, angle, distance, volume, pitch) {
  fogSound(player.server, id, player.x + Math.cos(angle) * distance, player.y + 1, player.z + Math.sin(angle) * distance, volume, pitch)
}

// Three slow knocks on something, a few blocks away.
function fogKnocks(player, angle) {
  const distance = 4 + Math.random() * 3
  const x = player.x + Math.cos(angle) * distance, y = player.y + 1, z = player.z + Math.sin(angle) * distance
  for (let i = 0; i < 3; i++) {
    player.server.scheduleInTicks(1 + i * 16, () => fogSound(player.server, 'minecraft:entity.zombie.attack_wooden_door', x, y, z, 0.35, 0.55))
  }
}

function fogStep(player, angle, delay, id, distance, pitch) {
  player.server.scheduleInTicks(delay, () => {
    if (player.isAlive() && String(player.level.dimension) == 'minecraft:overworld') fogAround(player, id, angle, distance, 1, pitch)
  })
}

// Steps that follow the player, come closer and stop.
function fogSteps(player, angle) {
  const steps = 7 + Math.floor(Math.random() * 5)
  for (let i = 0; i < steps; i++) fogStep(player, angle, 1 + i * 10, 'minecraft:block.gravel.step', 15 - 11 * i / (steps - 1), 0.7)
  if (Math.random() < 0.35) fogStep(player, angle, steps * 10 + 25, 'tnw:fog_breath', 4, 0.9)
}

// What can be heard, and how often. Knocks only come when you are inside.
const FOG_SOUNDS = {
  knocks: 25, steps: 30, call: 30, metal: 18, whisper: 10, breath: 8
}
const fogLastSound = {}

// Never the same thing twice in a row, or it stops being scary.
function pickFogSound(player, inside) {
  const kinds = Object.keys(FOG_SOUNDS).filter(kind => kind != fogLastSound[player.username] && (inside || kind != 'knocks'))
  let pick = Math.random() * kinds.reduce((sum, kind) => sum + FOG_SOUNDS[kind], 0)
  const kind = kinds.find(k => (pick -= FOG_SOUNDS[k]) < 0) || kinds[0]
  fogLastSound[player.username] = kind
  return kind
}

// Heard by the player and by everyone near, from the same place.
function hearSomething(player) {
  // Three blocks from the nearest opening or window.
  const inside = player.level.getBrightness('sky', player.blockPosition().above()) < 13
  // Mostly behind you. Yaw 0 looks along +z.
  const behind = (player.yaw - 90) * 0.01745 + (Math.random() - 0.5) * 1.8
  const pitch = 0.85 + Math.random() * 0.25
  switch (pickFogSound(player, inside)) {
    case 'knocks': return fogKnocks(player, behind)
    case 'steps': return fogSteps(player, behind)
    case 'call': return fogAround(player, 'tnw:fog_call', behind, 28 + Math.random() * 14, 4, pitch)
    case 'metal': return fogAround(player, 'tnw:fog_metal', behind, 18 + Math.random() * 12, 2.5, pitch)
    case 'whisper': return fogAround(player, 'tnw:fog_whisper', behind, 3, 0.8, pitch)
    case 'breath': return fogAround(player, 'tnw:fog_breath', behind, 3, 1, pitch)
  }
}

ServerEvents.tick(event => {
  const { server } = event
  const tick = server.tickCount
  if (tick % 20 != 0) return
  const level = server.overworld()
  const data = server.persistentData
  const day = Math.floor(level.dayTime() / 24000)
  const time = level.dayTime() % 24000

  // Decided once each day, at sunset.
  if (time >= 12000 && time < global.tnwFogStart && !(data.contains('tnw_fog_rolled') && data.getInt('tnw_fog_rolled') == day)) {
    data.putInt('tnw_fog_rolled', day)
    if (rollFog(data, day)) callFog(data, day)
  }

  const on = global.tnwFogIn(level)
  const players = level.getPlayers()
  if (on != fogState.on) {
    fogState.on = on
    server.players.forEach(player => tellFog(player))
    players.forEach(player => {
      mineTitle(player, on ? 'Something black is coming in over the hills.' : 'The fog is lifting.')
      if (on) {
        server.runCommandSilent('execute as ' + player.username + ' at @s run playsound tnw:fog_in hostile @s ~ ~ ~ 1 1')
        if (!player.creative && !player.spectator) hint(player, 'fog')
      }
    })
  }
  if (!on) return

  const talking = tick % 40 == 0
  players.forEach(player => {
    if (talking) tellFog(player)
    if (tick % 100 == 0) {
      server.runCommandSilent('stopsound ' + player.username + ' music')
      // The minimap must not show what the fog hides.
      player.potionEffects.add('xaerominimap:no_entity_radar', 300, 0, false, false)
    }
    if (player.spectator) return
    const name = player.username
    // No sounds while the fog is still far off.
    if (!(name in fogNextSound) || fogNextSound[name] - tick > 1200) fogNextSound[name] = tick + 20 * (time < global.tnwFogStart + 600 ? 30 : 8)
    if (tick < fogNextSound[name]) return
    hearSomething(player)
    fogNextSound[name] = tick + 20 * (FOG_SOUND_SHORTEST + Math.random() * (FOG_SOUND_LONGEST - FOG_SOUND_SHORTEST))
    // Friends nearby heard it too, so theirs waits.
    players.forEach(other => {
      if (other.username != name && other.distanceToSqr(player) < 1024) {
        fogNextSound[other.username] = Math.max(fogNextSound[other.username] || 0, tick + 20 * FOG_SOUND_SHORTEST)
      }
    })
  })
})

PlayerEvents.loggedIn(event => tellFog(event.player))
