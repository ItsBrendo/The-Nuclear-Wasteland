// priority: 10
// Bunker: ties the safe room, the survivors and the mutations together.
//  - Fallout dust sticks to you outside. Carried in, it keeps the filter busy. An airlock
//    washes it off: a small closed space with iron trapdoors for a floor.
//  - Survivors need clean air where they eat. Three nights without it and they turn.
//  - A brewing stand in clean air can undo a mutation.
// Prototype, not part of 1.0. Needs safe_room.js, survivors.js and mutations.js.
// Delete this file to take it out. It only leaves a few unused numbers in the save.

// Seconds under the open sky for one more point of dust, and the most you can carry.
// One point keeps a filter busy for one second.
const DUST_SECONDS = 4
const DUST_MOST = 60
// Below this nobody notices.
const DUST_NOTICE = 5
const DUST_WASH = 15
// Largest airlock, in blocks of air.
const LOCK_MAX = 40
// Nights without clean air before a survivor turns.
const SICK_TURN = 3
// What a cure takes.
const CURE_ITEM = 'nuclearcraft:radaway'
const CURE_COUNT = 3

function bunkDust(player) {
  return player.persistentData.getInt('tnw_dust')
}

// The filtered room at this spot, if its filter is running.
function bunkRoom(level, x, y, z) {
  const dimension = String(level.dimension)
  for (let key in safeRooms) {
    let room = safeRooms[key]
    if (room.dimension == dimension && room.air && room.air[safeKey(x, y, z)] === true) return room
  }
  return null
}

function bunkRunning(level, room) {
  return !!room && level.server.tickCount - (room.ran || -999) < 60
}

// --- Dust and the airlock ---

function bunkLock(level, player) {
  const at = player.blockPosition()
  if (String(level.getBlock(at.below()).id) != 'minecraft:iron_trapdoor') return false
  const found = safeStep(level, safeStart({ x: at.x, y: at.y, z: at.z }), LOCK_MAX + 10)
  return !!found && !!found.air && found.count <= LOCK_MAX
}

function bunkWash(level, player, dust) {
  const left = Math.max(0, dust - DUST_WASH), x = player.x, y = player.y, z = player.z
  player.persistentData.putInt('tnw_dust', left)
  const run = c => level.server.runCommandSilent('execute in ' + level.dimension + ' run ' + c)
  run('particle minecraft:falling_water ' + x + ' ' + (y + 2.3) + ' ' + z + ' 1 0.1 1 0 150')
  run('particle minecraft:cloud ' + x + ' ' + (y + 0.3) + ' ' + z + ' 1 0.2 1 0.03 30')
  level.playSound(null, x, y, z, 'minecraft:block.fire.extinguish', 'blocks', 0.4, 1.5)
  player.setStatusMessage(Text.of(left > 0 ? '§bWashing off the dust...' : '§aClean. You can go in.'))
}

function bunkPlayer(player) {
  const level = player.level, data = player.persistentData, dust = bunkDust(player)
  const at = player.blockPosition()
  if (safeOutside(level, at) && String(level.dimension) == 'minecraft:overworld') {
    if (player.age % (DUST_SECONDS * 20) < 20 && dust < DUST_MOST) data.putInt('tnw_dust', dust + 1)
    return
  }
  if (dust < 1) return
  if (bunkLock(level, player)) return bunkWash(level, player, dust)
  const room = bunkRoom(level, at.x, at.y, at.z)
  if (!room) return
  data.putInt('tnw_dust', 0)
  if (dust < DUST_NOTICE) return
  room.dust = (room.dust || 0) + dust
  player.tell(Text.of('§6[Air Filter]§r You carried dust in. I need §e' + room.dust + ' s§r to clear it before anyone gets better.'))
}

function bunkShowDust(server) {
  for (let key in safeRooms) {
    let room = safeRooms[key]
    if (!(room.dust > 0)) continue
    server.runCommandSilent('execute in ' + room.dimension + ' run particle minecraft:dust 0.6 0.7 0.2 1.4 ' + (room.x + 0.5) + ' ' + (room.y + 1.5) + ' ' + (room.z + 0.5) + ' 1.6 0.8 1.6 0 14')
  }
}

// --- Survivors and clean air ---

function bunkHomeRoom(who) {
  const home = survHome(who), x = Math.floor(home.x), y = home.y, z = Math.floor(home.z)
  const around = [[0, 0, 0], [0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]
  for (let i = 0; i < around.length; i++) {
    let room = bunkRoom(who.level, x + around[i][0], y + around[i][1], z + around[i][2])
    if (room) return room
  }
  return null
}

function bunkTurn(who) {
  const name = String(who.persistentData.getString('tnw_name')), level = who.level
  const dead = level.createEntity('minecraft:zombie_villager')
  dead.setPosition(who.x, who.y, who.z)
  dead.customName = Text.of(name)
  dead.setPersistenceRequired()
  dead.spawn()
  who.discard()
  level.playSound(null, dead.x, dead.y, dead.z, 'minecraft:entity.zombie_villager.converted', 'hostile', 1, 0.8)
  level.server.tell(Text.of('§c' + name + ' is gone.§7 What is left of them is still in your house.'))
  return dead
}

// One night has passed for this survivor. Says how they are.
function bunkNight(who) {
  const data = who.persistentData, room = bunkHomeRoom(who)
  if (bunkRunning(who.level, room)) {
    if (data.getInt('tnw_sick') > 0) survSay(who, '§aI slept. I actually slept. The air in here is good.')
    data.putInt('tnw_sick', 0)
    return
  }
  const sick = data.getInt('tnw_sick') + 1
  data.putInt('tnw_sick', sick)
  if (sick >= SICK_TURN) return bunkTurn(who)
  survSay(who, sick == 1 ? 'The fog gets in at night. Is there a filter where we eat?' : '§eMy skin burns. I hear them, outside. They sound like people.')
}

function bunkSurvivors(level, now) {
  const time = level.dayTime() % 24000, day = Math.floor(level.dayTime() / 24000)
  survLoaded.forEach(who => {
    if (!who.alive || survState(who) != 'home') return
    let data = who.persistentData, room = bunkHomeRoom(who)
    if (room) room.lived = now
    // The first night after moving in does not count.
    if (!data.contains('tnw_air_day')) data.putInt('tnw_air_day', time < 18000 ? day : day + 1)
    if (time >= 18000 && day > data.getInt('tnw_air_day')) {
      data.putInt('tnw_air_day', day)
      bunkNight(who)
    }
    if (who.alive && data.getInt('tnw_sick') > 0 && now % 80 < 20) level.server.runCommandSilent('particle minecraft:sneeze ' + who.x + ' ' + (who.y + 1.5) + ' ' + who.z + ' 0.2 0.2 0.2 0.01 8')
  })
}

ServerEvents.tick(event => {
  const server = event.server, now = server.tickCount
  if (now % 20 != 11) return
  server.playerList.players.forEach(p => { if (p.alive && !p.spectator) bunkPlayer(p) })
  bunkShowDust(server)
  bunkSurvivors(server.overworld(), now)
})

// RadAway cures a sick survivor. (The priority at the top lets this run before survivors.js.)
ItemEvents.entityInteracted(event => {
  const { player, target, item } = event
  if (String(event.hand) != 'MAIN_HAND' || String(item.id) != CURE_ITEM) return
  if (!target.tags.contains('tnw_survivor') || target.persistentData.getInt('tnw_sick') < 1) return
  target.persistentData.putInt('tnw_sick', 0)
  if (!player.creative) item.shrink(1)
  survTell(player, target, '§aIt stopped. I thought I was one of them already. Thank you.')
  event.cancel()
})

// --- The cure ---

function labCure(player, block, level, item) {
  const say = text => player.tell(Text.of('§b[Lab]§r ' + text))
  const all = mutList(player)
  if (!bunkRunning(level, bunkRoom(level, Math.floor(player.x), Math.floor(player.y), Math.floor(player.z)))) return say('This only works in filtered air.')
  if (item.count < CURE_COUNT) return say('A cure takes ' + CURE_COUNT + ' RadAway.')
  const lost = all.pop()
  if (!player.creative) item.shrink(CURE_COUNT)
  player.persistentData.putString('tnw_mutations', all.join(','))
  if (lost == 'night_eyes') player.removeEffect('minecraft:night_vision')
  say('§a' + MUTATIONS[lost].name + ' is gone.§r You are a little more human.')
  level.playSound(null, block.x, block.y, block.z, 'minecraft:block.brewing_stand.brew', 'blocks', 1, 1)
  level.server.runCommandSilent('particle minecraft:happy_villager ' + player.x + ' ' + (player.y + 1) + ' ' + player.z + ' 0.4 0.7 0.4 0 25')
}

BlockEvents.rightClicked('minecraft:brewing_stand', event => {
  const { player, block, level, item } = event
  if (String(event.hand) != 'MAIN_HAND' || String(item.id) != CURE_ITEM || mutList(player).length == 0) return
  labCure(player, block, level, item)
  event.cancel() // ends the handler, so it has to come last
})
