// Safe room: a closed room with a powered Air Filter cleans the people in it.
// Prototype, not part of 1.0. Delete this file to take it out. Nothing is left behind:
// the filter is NuclearCraft's own Gas Scrubber with a cheaper recipe, and the rooms
// are worked out again every few seconds instead of being saved.
const SAFE_FILTER = 'nuclearcraft:gas_scrubber'
// Largest room one filter can clean, in blocks of air. 600 is about 12 x 12 x 4.
const SAFE_ROOM_MAX = 600
// Power per second. One Mekanism Heat Generator on coal is enough.
const SAFE_POWER = 400
// How much the dose drops per second. The fog adds about 42,000 per second, so
// a minute in here makes up for a minute outside.
const SAFE_CLEAN = 42000
// How much new radiation per second the filter can stop. Enough for the fog, not for
// a hotspot: nobody can live next to the silo with one of these.
const SAFE_BLOCKS = 60000
// Seconds the air stays good after a door opens.
const SAFE_GRACE = 8
// Blocks of air to look at per tick.
const SAFE_STEPS = 40
const SAFE_WEAK = 110000000

const SafeRadiation = Java.loadClass('igentuman.nc.radiation.data.PlayerRadiationProvider')
const SafeEnergy = Java.loadClass('net.minecraftforge.common.capabilities.ForgeCapabilities').ENERGY
const SafePos = Java.loadClass('net.minecraft.core.BlockPos')
const SafeHeights = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap$Types')
const SafeDirections = Java.loadClass('net.minecraft.core.Direction').values()

// Filters near players: where they are, the air they reach, and what is wrong if anything.
const safeRooms = {}
// Each player's dose one second ago, while they are in filtered air.
const safeLast = {}

function safeKey(x, y, z) {
  return x + ',' + y + ',' + z
}

// Nothing above it, not even glass, which lets the light of the sky through.
function safeOutside(level, at) {
  return level.getHeight(SafeHeights.MOTION_BLOCKING, at.x, at.z) <= at.y
}

// The first spot under the open sky is either the floor below a hole in the roof, or
// just outside a hole in the wall. In a roof hole there are blocks on most sides.
function safeHole(level, open, before) {
  let at = open
  for (let i = 0; i < 24; i++) {
    let walls = 0
    for (let k = 2; k < 6; k++) if (level.getBlockState(at.relative(SafeDirections[k])).isSolidRender(level, at)) walls++
    if (walls >= 3) return at
    at = at.above()
  }
  return before
}

// Spreads out from the filter like air would. A block stops it if the side it would
// pass through is completely covered, so closed doors and trapdoors seal and open ones
// do not. A big room takes a few ticks, so that the server never stutters.
function safeStart(room) {
  const start = new SafePos(room.x, room.y, room.z)
  return { start: start, air: {}, states: {}, queue: [start], parents: [start], next: 0, count: 0 }
}

function safeLook(level, search, pos) {
  const key = safeKey(pos.x, pos.y, pos.z)
  return search.states[key] || (search.states[key] = level.getBlockState(pos))
}

function safeVisit(level, search, from) {
  const first = from === search.start
  for (let i = 0; i < 6; i++) {
    let side = SafeDirections[i]
    let to = from.relative(side)
    let key = safeKey(to.x, to.y, to.z)
    if (search.air[key] || to.equals(search.start)) continue
    if (!first && safeLook(level, search, from).isFaceSturdy(level, from, side)) continue
    if (safeLook(level, search, to).isFaceSturdy(level, to, side.opposite)) continue
    search.air[key] = true
    search.count++
    search.queue.push(to)
    search.parents.push(from)
  }
}

// Returns null if there is more to do, or { air, count, leak }. No air means it is
// not sealed, and leak is where the hole is, if that is known.
function safeStep(level, search, steps) {
  for (let end = search.next + steps; search.next < end; search.next++) {
    if (search.next >= search.queue.length) return { air: search.air, count: search.count, leak: null }
    let at = search.queue[search.next]
    if (search.next > 0 && safeOutside(level, at)) return { air: null, count: search.count, leak: safeHole(level, at, search.parents[search.next]) }
    if (search.count > SAFE_ROOM_MAX) return { air: null, count: search.count, leak: null }
    safeVisit(level, search, at)
  }
  return null
}

function safeStore(level, room) {
  const entity = level.getBlockEntity(new SafePos(room.x, room.y, room.z))
  return entity ? entity.getCapability(SafeEnergy).orElse(null) : null
}

// The machine's own code only takes power in, so the filter uses it up through the block's data.
function safeDrain(level, room) {
  const entity = level.getBlockEntity(new SafePos(room.x, room.y, room.z))
  const store = entity ? entity.energyStorage() : null
  if (!store || store.getEnergyStored() < SAFE_POWER) return false
  store.setEnergy(store.getEnergyStored() - SAFE_POWER)
  entity.setChanged()
  return true
}

function safeCheck(level, room, now, steps) {
  if (!room.search) room.search = safeStart(room)
  const found = safeStep(level, room.search, steps)
  if (!found) return
  room.search = null
  room.checked = now
  room.count = found.count
  room.leak = found.leak
  room.open = !found.air
  if (found.air) {
    room.air = found.air
    room.sealedAt = now
  } else if (now - room.sealedAt > SAFE_GRACE * 20) room.air = null
}

function safeFind(level, player, now) {
  const cx = Math.floor(player.x / 16), cz = Math.floor(player.z / 16), dimension = String(level.dimension)
  for (let x = cx - 1; x <= cx + 1; x++) {
    for (let z = cz - 1; z <= cz + 1; z++) {
      let chunk = level.chunkSource.getChunkNow(x, z)
      if (!chunk) continue
      chunk.blockEntities.keySet().forEach(pos => {
        if (String(level.getBlock(pos).id) != SAFE_FILTER) return
        const key = dimension + ' ' + safeKey(pos.x, pos.y, pos.z)
        if (!safeRooms[key]) safeRooms[key] = { x: pos.x, y: pos.y, z: pos.z, dimension: dimension, air: null, count: 0, leak: null, open: true, search: null, checked: -999, sealedAt: -999, seen: now }
        safeRooms[key].seen = now
      })
    }
  }
}

function safePuff(level, room) {
  const at = (room.x + 0.5) + ' ' + (room.y + 1.1) + ' ' + (room.z + 0.5)
  level.server.runCommandSilent('execute in ' + room.dimension + ' run particle minecraft:cloud ' + at + ' 0.25 0.1 0.25 0.02 6')
  if (level.time % 80 == 0) level.server.runCommandSilent('execute in ' + room.dimension + ' run playsound minecraft:block.beacon.ambient block @a[distance=..10] ' + at + ' 0.35 1.6')
}

// Marks the hole, so nobody has to search the whole wall for it.
function safeShowLeak(level, room) {
  if (!room.leak) return
  level.server.runCommandSilent('execute in ' + room.dimension + ' run particle minecraft:flame ' + (room.leak.x + 0.5) + ' ' + (room.leak.y + 0.5) + ' ' + (room.leak.z + 0.5) + ' 0.25 0.25 0.25 0.01 12')
}

function safeProblem(room, energy) {
  if (room.open && room.leak) return 'Air is getting out at ' + room.leak.x + ' ' + room.leak.y + ' ' + room.leak.z + '. Look for the flames.'
  if (room.open) return 'The room has more than ' + SAFE_ROOM_MAX + ' blocks of air. Close it off, or look for a gap into a cave.'
  if (energy < SAFE_POWER) return 'No power. Put a Heat Generator next to it, with its front against the filter, or run a cable.'
  return null
}

function safeMinutes(dose) {
  const minutes = Math.floor((SAFE_WEAK - dose) / 42000 / 60)
  return minutes <= 0 ? 'You are still sick, keep resting.' : 'You could spend ' + minutes + ' min outside before you get sick.'
}

// NuclearCraft adds the fog's dose in lumps and by the clock, also when the server lags.
// So this goes by the clock too, and what the filter did not need yet is kept for the
// next lump.
function safeClean(player, uuid) {
  const radiation = player.getCapability(SafeRadiation.PLAYER_RADIATION).orElse(null)
  if (!radiation) return
  const dose = radiation.getRadiation(), now = Date.now()
  const last = safeLast[uuid] || { dose: dose, seconds: -1, at: now - 1000, spare: 0 }
  const passed = Math.min(5, (now - last.at) / 1000)
  const spare = Math.min(SAFE_BLOCKS * 5, last.spare + SAFE_BLOCKS * passed)
  const stopped = Math.min(spare, Math.max(0, dose - last.dose))
  const next = Math.max(0, Math.floor(dose - stopped - SAFE_CLEAN * passed))
  const seconds = last.seconds + 1
  if (!player.creative) radiation.setRadiation(next)
  safeLast[uuid] = { dose: player.creative ? dose : next, seconds: seconds, at: now, spare: spare - stopped }
  if (seconds == 0) player.playNotifySound('minecraft:block.iron_door.close', 'blocks', 0.4, 0.7)
  // Often enough to notice, rare enough to leave the screen alone.
  if (seconds % 15 < 3) player.setStatusMessage(Text.of('§a☢ Filtered air. Your radiation is dropping. §7' + safeMinutes(next)))
}

// Looks through each room every two seconds, a few blocks per tick.
function safeSearch(server, now) {
  for (let key in safeRooms) {
    let room = safeRooms[key]
    if (!room.search && now - room.checked < 40) continue
    let level = server.getLevel(room.dimension)
    if (level) safeCheck(level, room, now, SAFE_STEPS)
  }
}

ServerEvents.tick(event => {
  const server = event.server
  safeSearch(server, server.tickCount)
  if (server.tickCount % 20 != 7) return
  const now = server.tickCount
  const inside = {}
  if (now % 40 == 7) server.playerList.players.forEach(player => safeFind(player.level, player, now))

  for (let key in safeRooms) {
    let room = safeRooms[key]
    let level = server.getLevel(room.dimension)
    if (now - room.seen > 100 || !level || String(level.getBlock(room.x, room.y, room.z).id) != SAFE_FILTER) {
      delete safeRooms[key]
      continue
    }
    let people = room.air ? level.players.filter(p => p.alive && !p.spectator && room.air[safeKey(p.blockX, p.blockY, p.blockZ)] === true) : []
    // It only runs, and only uses power, while somebody is in the room.
    // bunker.js marks a room as lived in while survivors eat from a chest in it.
    let lived = now - (room.lived || -999) < 100
    let running = !!room.air && (people.length > 0 || lived) && safeDrain(level, room)
    if (running) room.ran = now
    if (running) safePuff(level, room)
    if (room.open) safeShowLeak(level, room)
    // Dust that somebody carried in (bunker.js) has to go first.
    if (running && room.dust > 0) room.dust--
    else if (running) people.forEach(p => { inside[String(p.uuid)] = p })
  }
  for (let uuid in inside) safeClean(inside[uuid], uuid)
  for (let uuid in safeLast) if (!inside[uuid]) delete safeLast[uuid]
})

// An empty hand asks the filter how it is doing. Sneaking still opens the machine.
BlockEvents.rightClicked(SAFE_FILTER, event => {
  const { player, block, level } = event
  if (String(event.hand) != 'MAIN_HAND' || player.crouching || !player.mainHandItem.isEmpty()) return
  const room = safeRooms[String(level.dimension) + ' ' + safeKey(block.x, block.y, block.z)]
  if (!room) return
  room.search = null
  safeCheck(level, room, level.server.tickCount, 9999)
  const store = safeStore(level, room)
  const energy = store ? store.getEnergyStored() : 0
  const problem = safeProblem(room, energy)
  if (problem) player.tell(Text.of('§6[Air Filter]§r ' + problem))
  else player.tell(Text.of('§6[Air Filter]§r §aThe room is sealed§r (' + room.count + ' of ' + SAFE_ROOM_MAX + ' blocks). Power for ' + Math.floor(energy / SAFE_POWER / 60) + ' min ' + Math.floor(energy / SAFE_POWER % 60) + ' s.'))
  event.cancel()
})

ServerEvents.recipes(event => {
  event.shaped(Item.of(SAFE_FILTER, '{display:{Name:\'{"text":"Air Filter","italic":false}\',Lore:[\'{"text":"Cleans radiation off everyone in a sealed room.","color":"gray","italic":false}\',\'{"text":"Needs power. Right-click to check the room.","color":"gray","italic":false}\']}}'), [
    'IBI',
    'CWC',
    'IRI'
  ], {
    I: 'minecraft:iron_ingot',
    B: 'minecraft:iron_bars',
    C: 'minecraft:charcoal',
    W: '#minecraft:wool',
    R: 'minecraft:redstone'
  }).id('tnw:air_filter')
})
