// TESTING ONLY. Delete this one file before 1.0 goes public; nothing else needs it.
// /tnwdebug on | off | status | mark <note>   (operators only, starts switched off)
// Writes lines that start with TNWDEBUG to logs/kubejs/server.log. The switch survives a restart.
const DBG_ENEMY = Java.loadClass('net.minecraft.world.entity.monster.Enemy')
const DBG_LIGHT = Java.loadClass('net.minecraft.world.level.LightLayer')
const DBG_DAYS = Java.tryLoadClass('mcjty.incontrol.data.DataStorage')
const DBG_EVERY = 200 // ticks between snapshots
let dbgBlocked = 0
let dbgSpawned = {}
let dbgWeather = {}
let dbgLast = 0

function dbgOn(server) { return server.persistentData.getBoolean('tnwDebug') }
function dbgLog(text) { console.info('TNWDEBUG ' + text) }
function dbgPos(e) { return Math.floor(e.x) + ' ' + Math.floor(e.y) + ' ' + Math.floor(e.z) }
function dbgDim(level) { return String(level.dimension).replace('minecraft:', '') }
function dbgLightAt(level, pos) { return 'block light ' + level.getBrightness(DBG_LIGHT.BLOCK, pos) + ', sky ' + level.getBrightness(DBG_LIGHT.SKY, pos) }
function dbgTime(server) {
  const over = server.overworld()
  let day = '?'
  if (DBG_DAYS) try { day = DBG_DAYS.getData(over).getDaycounter() } catch (e) { day = '?' }
  return 'day ' + day + ' time ' + (over.dayTime() % 24000)
}
// Every player in the same dimension, nearest first, with the height difference.
function dbgPlayers(level, e) {
  const near = []
  level.players.forEach(p => {
    const dx = p.x - e.x, dy = p.y - e.y, dz = p.z - e.z
    near.push({ d: Math.sqrt(dx * dx + dy * dy + dz * dz), t: p.username + ' ' + Math.sqrt(dx * dx + dy * dy + dz * dz).toFixed(1) + ' (up/down ' + Math.round(-dy) + ')' })
  })
  near.sort((a, b) => a.d - b.d)
  return near
}

ServerEvents.commandRegistry(event => {
  const Commands = event.commands
  const Arguments = event.arguments
  const flip = on => ctx => {
    ctx.source.server.persistentData.putBoolean('tnwDebug', on)
    dbgLog((on ? 'ON' : 'OFF') + ' by ' + ctx.source.textName + ', ' + dbgTime(ctx.source.server))
    ctx.source.sendSuccess(Text.of('Debug log is ' + (on ? 'on. It writes to logs/kubejs/server.log' : 'off')), true)
    return 1
  }
  event.register(Commands.literal('tnwdebug').requires(s => s.hasPermission(2))
    .then(Commands.literal('on').executes(flip(true)))
    .then(Commands.literal('off').executes(flip(false)))
    .then(Commands.literal('status').executes(ctx => {
      ctx.source.sendSuccess(Text.of('Debug log is ' + (dbgOn(ctx.source.server) ? 'on' : 'off') + '. ' + dbgTime(ctx.source.server)), false)
      return 1
    }))
    .then(Commands.literal('mark').then(Commands.argument('note', Arguments.GREEDY_STRING.create(event)).executes(ctx => {
      const p = ctx.source.player
      dbgLog('MARK ' + ctx.source.textName + ': ' + Arguments.GREEDY_STRING.getResult(ctx, 'note') + (p ? ' | at ' + dbgPos(p) + ' in ' + dbgDim(p.level) : '') + ' | ' + dbgTime(ctx.source.server))
      ctx.source.sendSuccess(Text.of('Noted in the debug log'), false)
      return 1
    }))))
})

EntityEvents.checkSpawn(event => {
  if (!dbgOn(event.server) || !(event.entity instanceof DBG_ENEMY)) return
  if (event.entity.isSpawnCancelled()) dbgBlocked++
})

// Only queued here: a mob can join while its chunk is still loading, and reading a block then
// freezes the server for good.
let dbgQueue = []
EntityEvents.spawned(event => {
  if (event.server && event.entity instanceof DBG_ENEMY && dbgOn(event.server)) dbgQueue.push(event.entity)
})

function dbgSpawnLine(server, entity) {
  const level = entity.level
  const cause = entity.getSpawnType()
  const near = dbgPlayers(level, entity)
  // No cause: loaded with its chunk, summoned, or split off another mob. Only worth a line close to a player.
  if (!cause && (near.length == 0 || near[0].d > 48)) return
  // Every monster near a player gets a line; one born with far-off land does not.
  if (String(cause) == 'CHUNK_GENERATION' && (near.length == 0 || near[0].d > 128)) return
  if (!level.isLoaded(entity.blockPosition())) return
  dbgSpawned[String(entity.type)] = (dbgSpawned[String(entity.type)] || 0) + 1
  dbgLog('SPAWN ' + entity.type + ' at ' + dbgPos(entity) + ' in ' + dbgDim(level) + ' | cause ' + (cause || 'none (loaded, summoned or split)') +
    ' | on ' + level.getBlock(entity.blockPosition().below()).id + ' | ' + dbgLightAt(level, entity.blockPosition()) + ' | ' + dbgTime(server) +
    ' | players: ' + (near.map(n => n.t).join(', ') || 'none here'))
}

EntityEvents.death(event => {
  const { entity, level, server, source } = event
  if (!server || !dbgOn(server) || !entity.isPlayer()) return
  const by = source.actual
  dbgLog('DEATH ' + entity.username + ' at ' + dbgPos(entity) + ' in ' + dbgDim(level) + ' | by ' + source.getMsgId() + (by ? ' from ' + by.type : '') +
    ' | ' + dbgLightAt(level, entity.blockPosition()) + ' | raining ' + level.isRaining() + ' | ' + dbgTime(server))
})

PlayerEvents.loggedIn(event => { if (dbgOn(event.server)) dbgLog('JOIN ' + event.player.username + ' at ' + dbgPos(event.player) + ' in ' + dbgDim(event.level)) })
PlayerEvents.loggedOut(event => { if (dbgOn(event.server)) dbgLog('LEAVE ' + event.player.username + ' at ' + dbgPos(event.player)) })

ServerEvents.tick(event => {
  const server = event.server
  if (dbgQueue.length > 0) {
    const queue = dbgQueue
    dbgQueue = []
    queue.forEach(e => dbgSpawnLine(server, e))
  }
  if (server.tickCount % 20 != 0 || !dbgOn(server)) return
  const over = server.overworld()
  const weather = over.isThundering() ? 'thunderstorm' : over.isRaining() ? 'rain' : 'clear'
  if (dbgWeather.now != weather) {
    dbgLog('WEATHER ' + (dbgWeather.now || 'unknown') + ' to ' + weather + ' | ' + dbgTime(server))
    dbgWeather.now = weather
  }
  if (server.tickCount % DBG_EVERY != 0) return
  const now = Date.now()
  const real = dbgLast ? ' | ' + Math.min(20, DBG_EVERY * 1000 / (now - dbgLast)).toFixed(1) + ' ticks a second' : ''
  dbgLast = now
  dbgLog('SERVER ' + server.averageTickTime.toFixed(1) + ' ms a tick' + real + ' | ' + dbgTime(server) + ' | ' + weather + ' | spawned ' + JSON.stringify(dbgSpawned) + ' | blocked by our rule ' + dbgBlocked)
  dbgSpawned = {}
  dbgBlocked = 0
  server.players.forEach(p => {
    const c = [0, 0, 0]
    p.level.getEntitiesWithin(AABB.of(p.x - 64, p.y - 64, p.z - 64, p.x + 64, p.y + 64, p.z + 64)).forEach(e => {
      if (!(e instanceof DBG_ENEMY)) return
      const d = Math.sqrt((e.x - p.x) * (e.x - p.x) + (e.y - p.y) * (e.y - p.y) + (e.z - p.z) * (e.z - p.z))
      if (d < 16) c[0]++
      if (d < 32) c[1]++
      if (d < 64) c[2]++
    })
    dbgLog('PLAYER ' + p.username + ' at ' + dbgPos(p) + ' in ' + dbgDim(p.level) + ' | health ' + p.health.toFixed(1) + ' food ' + p.foodLevel + ' | ' + dbgLightAt(p.level, p.blockPosition()) +
      ' | monsters within 16/32/64: ' + c.join('/'))
  })
})
