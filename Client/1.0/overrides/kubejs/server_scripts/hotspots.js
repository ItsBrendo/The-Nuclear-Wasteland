// Radiation hotspots: some places are far more radioactive than the fog. The badge on
// your miner's jacket starts to tick when you come near, faster the closer you get.
// The ticks themselves are played by client_scripts/hotspots.js.
//
// This adds to the player's dose directly. Making the chunk radioactive instead would
// spread to the chunks around it and never go away.

// Which structures are hot. Delete a line and that place is harmless again.
//   piece: part of the name of the building piece the radiation comes from
//   at:    where in that piece it comes from (blocks from its corner), or null for the middle
//   flat:  how much height counts as distance. A small number makes a tall column.
//   ticks: blocks from there to the first tick
//   burns: blocks from there to where the dose starts
//   dose:  dose per second in the middle without a suit. Weakness starts at 110,000,000
//          and 500,000,000 kills. The fog alone gives about 42,000.
//   gone:  blocks, and how many of them have to be there. Players who dig them up have
//          cleaned the place, and one that generated under water has too few to be hot.
//   big:   shown on the screen the first time each player gets close. Keep it under 25
//          letters, or it runs off the screen. line is what goes in the chat with it.
const HOTSPOTS = {
  'tnw:story/silo': { piece: 'story/silo', at: [13, 0, 13], flat: 0.4, ticks: 44, burns: 26, dose: 1000000, gone: null,
    big: 'It never cooled down.', line: 'It launched nine hundred days ago. It is still hot.' },
  'tnw:landmarks/cooling_tower': { piece: 'landmarks/cooling_tower', at: [25, 0, 20], flat: 1, ticks: 40, burns: 20, dose: 900000, gone: null,
    big: 'Unit 3 is still hot.', line: 'Unit 3. They told everyone it was safe.' },
  'tnw:ruins': { piece: 'ruins/barrels', at: [5, 0, 5], flat: 1, ticks: 16, burns: 7, dose: 300000, gone: [['minecraft:yellow_concrete'], 5],
    big: 'Do not touch those.', line: 'The sticker says harmless. The ticking says walk away.' },
  'tnw:ruins_3': { piece: 'ruins/dud_bomb', at: [8, 3, 8], flat: 1, ticks: 18, burns: 8, dose: 500000, gone: [['minecraft:green_concrete'], 25],
    big: 'It never went off.', line: 'This one never went off. That does not make it safe.' },
  'minecraft:ancient_city': { piece: 'city_center/city_center', at: null, flat: 1, ticks: 40, burns: 24, dose: 200000, gone: null,
    big: 'This is something older.', line: 'This did not come from the bombs. It is older.' }
}
// The patches of toxic green ground. They are no structure, so they are found by their
// blocks. There is one about every 150 blocks, so this is where most players first hear it.
const HOT_POOL = { flat: 1, ticks: 14, burns: 7, dose: 120000, gone: [['minecraft:lime_concrete_powder', 'quark:green_corundum'], 4],
  big: 'The ground is glowing.', line: 'Get off the green and keep walking until the ticking stops.' }
// New chunks to look through per player per second.
const HOT_NEW_CHUNKS = 24

// A Geiger Counter in the inventory hears a place from this much further away.
const HOT_COUNTER = 1.5
// Chunks around the player that are searched. Enough for the largest distance above.
const HOT_CHUNKS = 5

const HOT_WEAK = 110000000, HOT_POISON = 220000000, HOT_DEAD = 499000000
// What the fog adds per second without a suit.
const HOT_FOG = 42000

const HotRadiation = Java.loadClass('igentuman.nc.radiation.data.PlayerRadiationProvider')
const HotShielding = Java.loadClass('igentuman.nc.radiation.data.PlayerRadiation')
const HotManager = Java.loadClass('igentuman.nc.radiation.data.RadiationManager')
const HotRegistries = Java.loadClass('net.minecraft.core.registries.Registries')
const HotHeightmap = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap$Types')
const HotPos = Java.loadClass('net.minecraft.core.BlockPos')

// Hot places by the chunk their structure starts in. A finished chunk never changes.
const HOT_NONE = []
const hotSeen = { chunks: {}, count: 0, budget: 0 }
// Players who are near a hot place right now.
const hotNear = {}

function hotSource(spot, name, piece) {
  const box = piece.boundingBox
  const from = spot.at === null ? box.center :
    new HotPos(spot.at[0], spot.at[1], spot.at[2]).rotate(piece.rotation).offset(piece.position)
  return {
    spot: spot, name: name, x: from.x + 0.5, y: from.y + 0.5, z: from.z + 0.5, clean: false, checked: 0,
    box: [box.minX(), box.minY(), box.minZ(), box.maxX(), box.maxY(), box.maxZ()]
  }
}

// Looks at every second block of the surface for toxic ground.
function hotPool(level, chunk, found) {
  const x0 = chunk.pos.minBlockX, z0 = chunk.pos.minBlockZ
  const box = [x0 + 16, 999, z0 + 16, x0 - 1, -999, z0 - 1]
  let count = 0, sx = 0, sy = 0, sz = 0
  for (let x = x0; x < x0 + 16; x += 2) {
    for (let z = z0; z < z0 + 16; z += 2) {
      let y = level.getHeight(HotHeightmap.MOTION_BLOCKING_NO_LEAVES, x, z) - 1
      if (HOT_POOL.gone[0].indexOf(String(level.getBlock(x, y, z).id)) < 0) continue
      count++
      sx += x
      sy += y
      sz += z
      box[0] = Math.min(box[0], x - 1)
      box[1] = Math.min(box[1], y - 1)
      box[2] = Math.min(box[2], z - 1)
      box[3] = Math.max(box[3], x + 1)
      box[4] = Math.max(box[4], y + 1)
      box[5] = Math.max(box[5], z + 1)
    }
  }
  if (count >= 2) found.push({ spot: HOT_POOL, name: 'pool', x: sx / count + 0.5, y: sy / count + 1, z: sz / count + 0.5, clean: false, checked: 0, box: box })
}

function hotScan(level, chunk, overworld) {
  const found = []
  if (overworld) hotPool(level, chunk, found)
  const starts = chunk.allStarts
  if (!starts.isEmpty()) hotStarts(level, starts, found)
  return found.length > 0 ? found : HOT_NONE
}

function hotStarts(level, starts, found) {
  const names = level.registryAccess().registryOrThrow(HotRegistries.STRUCTURE)
  starts.forEach((structure, start) => {
    const name = String(names.getKey(structure))
    const spot = HOTSPOTS[name]
    if (!spot || !start.isValid()) return
    start.pieces.forEach(piece => {
      if (String(piece.element).indexOf(spot.piece) >= 0) found.push(hotSource(spot, name, piece))
    })
  })
}

// Only looks at chunks that are loaded, so it never makes the server wait.
function hotChunk(level, dimension, x, z) {
  const key = dimension + x + ',' + z
  const known = hotSeen.chunks[key]
  if (known) return known
  if (hotSeen.budget <= 0) return HOT_NONE
  const chunk = level.chunkSource.getChunkNow(x, z)
  if (!chunk) return HOT_NONE
  hotSeen.budget--
  if (hotSeen.count++ > 20000) {
    hotSeen.chunks = {}
    hotSeen.count = 0
  }
  return hotSeen.chunks[key] = hotScan(level, chunk, dimension == 'minecraft:overworld ')
}

// Has somebody dug the source up? Looks again every ten seconds while a player is near.
function hotCleaned(level, place) {
  if (place.spot.gone === null || place.clean) return place.clean
  const now = level.server.tickCount
  if (place.checked > 0 && now - place.checked < 200) return false
  place.checked = now
  const b = place.box, blocks = place.spot.gone[0]
  let left = place.spot.gone[1]
  for (let y = b[1]; y <= b[4]; y++) {
    for (let x = b[0]; x <= b[3]; x++) {
      for (let z = b[2]; z <= b[5]; z++) {
        if (blocks.indexOf(String(level.getBlock(x, y, z).id)) >= 0 && --left <= 0) return false
      }
    }
  }
  place.clean = true
  return true
}

function hotDistance(player, place) {
  const x = player.x - place.x, y = (player.y - place.y) * place.spot.flat, z = player.z - place.z
  return Math.sqrt(x * x + y * y + z * z)
}

// The place that ticks loudest here, or null. A building goes before toxic ground,
// because the barrels and the cooling tower stand on some of their own.
function hotLook(player, reach) {
  const level = player.level, dimension = String(level.dimension) + ' '
  const cx = Math.floor(player.x / 16), cz = Math.floor(player.z / 16)
  let best = null, bestRank = 0
  hotSeen.budget = HOT_NEW_CHUNKS
  // Wrecks are no structures, so they come from their own list (falling_satellite.js).
  if (dimension == 'minecraft:overworld ') {
    fallPlaces(level).forEach(place => {
      const share = 1 - hotDistance(player, place) / (place.spot.ticks * reach)
      if (share > 0 && share + 1 > bestRank) {
        best = place
        bestRank = share + 1
      }
    })
  }
  for (let x = cx - HOT_CHUNKS; x <= cx + HOT_CHUNKS; x++) {
    for (let z = cz - HOT_CHUNKS; z <= cz + HOT_CHUNKS; z++) {
      let places = hotChunk(level, dimension, x, z)
      for (let i = 0; i < places.length; i++) {
        let share = 1 - hotDistance(player, places[i]) / (places[i].spot.ticks * reach)
        let rank = share + (places[i].spot === HOT_POOL ? 0 : 1)
        if (share > 0 && rank > bestRank && !hotCleaned(level, places[i])) {
          best = places[i]
          bestRank = rank
        }
      }
    }
  }
  return best
}

// How much of the radiation gets through what the player wears, from 0 to 1. This is
// NuclearCraft's own sum, so the hazmat and HEV suits and Rad-X work as they do in the fog.
function hotThrough(player) {
  return Math.max(0, 0.7 - HotShielding.getRadiationShielding(player, []) / 100) / 0.7
}

function hotTime(seconds) {
  if (seconds >= 300) return Math.round(seconds / 60) + ' min'
  const s = Math.max(5, Math.round(seconds / 5) * 5)
  const parts = []
  if (s >= 60) parts.push(Math.floor(s / 60) + ' min')
  if (s % 60 != 0) parts.push(s % 60 + ' s')
  return parts.join(' ')
}

// What the player reads in a hot place. reading is the Geiger Counter's, or null.
function hotWarning(total, added, through, reading) {
  const level = reading === null ? '' : ' (' + reading.toFixed(2) + ' Rad)'
  if (through < 0.02) return '§a☢ High radiation' + level + '. Your suit keeps it out.'
  const next = total < HOT_WEAK ? [HOT_WEAK, 'Sick'] : total < HOT_POISON ? [HOT_POISON, 'Poisoned'] : [HOT_DEAD, 'Dead']
  const seconds = (next[0] - total) / added
  const when = next[1] + ' in ' + hotTime(seconds) + '.'
  if (seconds > 600) return '§e☢ Radiation is climbing' + level + '. Don\'t stay long.'
  if (through < 0.5) return '§e☢ High radiation' + level + '. Your suit slows it. ' + when
  if (seconds > 240) return '§6☢ Radiation is climbing' + level + '. ' + when
  return '§c☢ HIGH RADIATION' + level + '. GET OUT! ' + when
}

// The Geiger Counter only knows the fog. This is the level that would give the same
// dose, from the formula in NuclearCraft: dose per second = 175,000 x level^1.5
function hotReading(player, added, through) {
  const chunk = player.chunkPosition()
  const fog = HotManager.get(player.level).worldRadiation.getChunkRadiation(chunk.x, chunk.z) / 1000000
  const bare = through > 0 ? added / through : 0
  return Math.pow(Math.pow(fog, 1.5) + bare / 175000, 2 / 3)
}

function hotFirstTime(player, place) {
  const key = 'tnw_hot_' + place.name.replace(/[:\/]/g, '_')
  if (player.persistentData.getBoolean(key)) return
  player.persistentData.putBoolean(key, true)
  const name = player.username
  player.server.runCommandSilent('title ' + name + ' times 10 70 20')
  player.server.runCommandSilent('title ' + name + ' subtitle ' + JSON.stringify({ text: place.spot.big, color: 'yellow' }))
  player.server.runCommandSilent('title ' + name + ' title {"text":" "}')
  // Wren hears the badge over the radio, once the two of you have spoken.
  if (String(player.persistentData.getString('tnw_last_radio')) != '') play(player, RADIO_NAME, [place.spot.line], RADIO_SOUND)
  else player.tell(Text.of('§7' + place.spot.line))
  // The advice comes when the words on the screen are gone.
  const uuid = player.uuid
  player.server.scheduleInTicks(110, () => {
    const target = player.server.playerList.getPlayer(uuid)
    if (target) hint(target, 'hot')
  })
}

function hotQuiet(player, uuid) {
  if (!hotNear[uuid]) return
  delete hotNear[uuid]
  player.sendData('tnw_hot', { level: 0, burns: 0 })
}

PlayerEvents.tick(event => {
  const { player, level } = event
  // The Geiger Counter writes its line on the same tick, just before this.
  if (level.time % 20 != 0) return
  const uuid = String(player.uuid)
  if (!player.alive || player.spectator || player.persistentData.getBoolean('tnw_in_mine')) return hotQuiet(player, uuid)

  const counter = player.inventory.count('nuclearcraft:geiger_counter') > 0
  const place = hotLook(player, counter ? HOT_COUNTER : 1)
  if (place === null) return hotQuiet(player, uuid)
  const distance = hotDistance(player, place)
  const ticks = place.spot.ticks * (counter ? HOT_COUNTER : 1)
  player.sendData('tnw_hot', { level: Math.max(0.02, 1 - distance / ticks), burns: Math.max(0, 1 - distance / place.spot.burns) })
  // The storm siren has the same line on the screen, and it is more urgent.
  const quiet = storm.siren > 0
  const arrived = !hotNear[uuid]
  hotNear[uuid] = true
  if (distance < place.spot.ticks * 0.8) hotFirstTime(player, place)

  if (distance >= place.spot.burns) {
    if (counter && !quiet) player.setStatusMessage(Text.of('§eRadiation Level: ' + hotReading(player, 0, 1).toFixed(2) + ' Rad§7, and something hotter is near'))
    else if (arrived && !quiet) player.setStatusMessage(Text.of('§e☢ Your badge is ticking. Something near here is radioactive.'))
    return
  }
  const radiation = player.getCapability(HotRadiation.PLAYER_RADIATION).orElse(null)
  if (!radiation) return
  const through = hotThrough(player)
  const added = place.spot.dose * (1 - distance / place.spot.burns) * through
  const total = radiation.getRadiation()
  if (!player.creative) radiation.setRadiation(Math.min(HOT_DEAD, Math.floor(total + added)))
  if (quiet) return
  const reading = counter ? hotReading(player, added, through) : null
  player.setStatusMessage(Text.of(hotWarning(total, Math.max(1, added + HOT_FOG * through), through, reading)))
})

PlayerEvents.loggedOut(event => {
  delete hotNear[String(event.player.uuid)]
})
