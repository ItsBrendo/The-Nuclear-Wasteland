// The quests in Field Manual, Still Standing and a few others that ask for something you
// did or a place you saw. FTB Quests can't ask for those by itself.
// Everything is written down the moment it happens, also before the quest is open, so
// nobody has to do a thing twice. It is kept with the world and survives death.
// Uses hotspots.js, life_report.js, falling_satellite.js, storm_siren.js and black_fog.js.
// Called from flares.js, siren_rods.js, radio_forecast.js and supply_drop.js.
const FieldChunkPos = Java.loadClass('net.minecraft.world.level.ChunkPos')
const FieldRegistries = Java.loadClass('net.minecraft.core.registries.Registries')
// Blocks around a building that still count as being there.
const FIELD_NEAR = 4

function fieldBook(player) {
  return player.server.persistentData.getCompound('tnw_done_' + player.uuid)
}

function fieldSave(player, book) {
  player.server.persistentData.put('tnw_done_' + player.uuid, book)
}

function fieldDone(player, key) {
  const book = fieldBook(player)
  if (book.getInt(key) > 0) return
  book.putInt(key, 1)
  fieldSave(player, book)
}

function fieldAdd(player, key, amount) {
  const book = fieldBook(player)
  book.putInt(key, book.getInt(key) + amount)
  fieldSave(player, book)
}

function fieldCount(player, start) {
  return fieldBook(player).allKeys.filter(key => String(key).startsWith(start)).length
}

// Which quest a place belongs to. Anything of ours is kept under its own name as well,
// so that different ruins and different houses can be counted.
function fieldPlace(player, structure, piece) {
  if (structure == 'iceandfire:graveyard') return fieldDone(player, 'graveyard')
  const found = /tnw:(ruins|landmarks|town)\/(\w+)/.exec(piece)
  if (!found) return
  if (found[1] == 'town') {
    fieldDone(player, 'landmark_town')
    if (!/^(street|end|square)/.test(found[2])) fieldDone(player, 'house_' + found[2])
  } else {
    fieldDone(player, (found[1] == 'ruins' ? 'ruin_' : 'landmark_') + found[2])
    if (found[2] == 'graveyard') fieldDone(player, 'graveyard')
  }
}

function fieldWhere(player) {
  const level = player.level, x = player.x, y = player.y, z = player.z
  if (String(level.dimension) != 'minecraft:overworld') return
  const names = level.registryAccess().registryOrThrow(FieldRegistries.STRUCTURE)
  level.structureManager().startsForStructure(new FieldChunkPos(player.blockPosition()), s => true).forEach(start => {
    const structure = String(names.getKey(start.structure))
    if (!/^(tnw:(ruins|landmarks)|iceandfire:graveyard)/.test(structure)) return
    start.pieces.forEach(piece => {
      const b = piece.boundingBox
      // The houses of a town stand close together, so those have to be entered.
      const near = structure == 'tnw:landmarks/town' ? 0 : FIELD_NEAR
      if (x < b.minX() - near || x > b.maxX() + 1 + near || z < b.minZ() - near || z > b.maxZ() + 1 + near) return
      // Also from the roof or the hill beside it, but the hatch has to be climbed down.
      const up = structure == 'tnw:ruins_6' ? -3 : 8
      if (y < b.minY() - 8 || y > b.maxY() + up) return
      fieldPlace(player, structure, structure.startsWith('tnw:') ? String(piece.element) : '')
    })
  })
}

// Who has been in this storm and in this fog from the start, by uuid.
const fieldIn = { storm: {}, fog: {} }

function fieldWeather(server, name, on, starting) {
  const list = fieldIn[name], players = server.overworld().getPlayers()
  if (on) {
    players.forEach(player => {
      const uuid = String(player.uuid)
      if (starting && list[uuid] === undefined && !player.creative && !player.spectator) list[uuid] = true
    })
    return
  }
  players.forEach(player => { if (list[String(player.uuid)] === true && player.alive) fieldDone(player, name) })
  fieldIn[name] = {}
}

function fieldOut(player) {
  fieldIn.storm[String(player.uuid)] = false
  fieldIn.fog[String(player.uuid)] = false
}

EntityEvents.death('minecraft:player', event => fieldOut(event.entity))
PlayerEvents.loggedOut(event => fieldOut(event.player))

ServerEvents.tick(event => {
  const { server } = event
  if (server.tickCount % 20 != 0) return
  // Joining in the middle of a storm counts too, as long as you were there for a part of the rain.
  fieldWeather(server, 'storm', storm.siren > 0 || storm.left > 0, storm.siren > 0 || storm.left > 600)
  fieldWeather(server, 'fog', global.tnwFogIn(server.overworld()), true)
})

PlayerEvents.tick(event => {
  const { player, server } = event
  if (player.age % 40 != 10 || player.spectator || !player.alive) return
  fieldWhere(player)
  if (hotNear[String(player.uuid)]) fieldDone(player, 'tick')
  if (lifeOf(player).getBoolean('card')) fieldDone(player, 'card')
  const dimension = String(player.level.dimension)
  if (dimension == 'minecraft:overworld') {
    if (fallList(server.persistentData).some(fall => dropDist(player, fall.getInt('x'), fall.getInt('y'), fall.getInt('z')) < 144)) fieldDone(player, 'star')
  } else if (dimension == 'deeperdarker:otherside') {
    fieldAdd(player, 'otherside', 2)
  }
})

function fieldTask(id, most, count) {
  FTBQuestsEvents.customTask(id, event => {
    event.maxProgress = most
    event.checkTimer = 20
    event.check = (task, player) => {
      const now = Math.min(most, count(player))
      // Somebody else in the party may be further.
      if (now > task.progress) task.progress = now
    }
  })
}

function fieldFlag(id, key) {
  fieldTask(id, 1, player => fieldBook(player).getInt(key))
}

fieldFlag('2154584B0EEAE21D', 'storm') // The Siren
fieldFlag('58C1501BB9DC0AB9', 'fog') // You Will Hear It First
fieldFlag('2CF456C5F25AC02E', 'red') // Look Over There
fieldFlag('7BCC90E9683256F0', 'green') // Deliver to My Door
fieldFlag('1E426D13BE0CC5F3', 'drop') // Smoke on the Horizon
fieldFlag('175E9F81B092EB45', 'star') // Falling Star
fieldFlag('36F92977CA1F7025', 'card') // It Still Knows the Weather
fieldFlag('3E7D3422AB7FC1EF', 'station0') // Tune In
fieldFlag('6F203ABB7340B3F9', 'tick') // Your Badge Is Ticking
fieldFlag('2F900EF844BAA196', 'rod') // The House Closes Itself
fieldFlag('55D34AB776A400BD', 'landmark_highway') // Traffic Report
fieldFlag('79A75DE11306628A', 'landmark_water_tower') // Smile, Please
fieldFlag('1D564E5B3707CE96', 'landmark_pylons') // The Last Kilowatt
fieldFlag('767140D3C5F80666', 'landmark_ferris_wheel') // No Refunds
fieldFlag('6B654F8D31A3B058', 'landmark_plane') // Flight Delayed
fieldFlag('5A386D52A13BF8BC', 'landmark_ship') // Wrong Side of the Sea
fieldFlag('300A3B0501B0A60D', 'landmark_town') // Welcome to Pleasant
fieldFlag('61560AC284685D7E', 'landmark_cooling_tower') // Unit 3
fieldFlag('2AA7C9A2502BD49B', 'ruin_phone_box') // Dial Tone: None
fieldFlag('751DAF5F7A4D262A', 'ruin_school_bus') // Next Stop: Home
fieldFlag('4ADCA7189F0ADDD5', 'ruin_hatch') // Somebody Planned Ahead
fieldFlag('6132E2B4F072B3AB', 'ruin_dud_bomb') // It Never Went Off
fieldFlag('15730CEEF1A1E829', 'graveyard') // Older Than the Bombs
fieldTask('5025900FA2C94F98', 4, player => fieldCount(player, 'station')) // Four Stations
fieldTask('1FA12616230400CA', 1, player => fieldCount(player, 'landmark_')) // Something on the Horizon
fieldTask('104C7752D025A887', 8, player => fieldCount(player, 'landmark_')) // I Have Seen It All
fieldTask('604F0516820932A9', 4, player => fieldCount(player, 'house_')) // Main Street
fieldTask('4FB200B903491F66', 5, player => fieldCount(player, 'ruin_')) // Roadside Attractions
fieldTask('2329FF7AA79E2D44', 12, player => fieldCount(player, 'ruin_')) // Lost Property
fieldTask('530844AB00DA2A27', 20, player => fieldCount(player, 'ruin_')) // Curator
fieldTask('1CEBC80E0F4DF642', 300, player => fieldBook(player).getInt('otherside')) // It Does Not Want You Here
fieldTask('5175F212DD2096E1', 8, player => player.inventory.count('deeperdarker:glowing_roots') + player.inventory.count('deeperdarker:glowing_flowers')) // Bring Back Some Light
