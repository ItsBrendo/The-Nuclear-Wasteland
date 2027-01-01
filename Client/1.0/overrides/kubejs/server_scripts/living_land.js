// Bring back the land there once was. After the last quest of the story, Wren asks for one
// more thing: a tin of seed, planted back home. The answer can be no. What grows from it
// pushes the wasteland back a block at a time, as long as somebody feeds it. Inside there is
// no fog and no acid, the dose goes down and no dead rise. When it is done, Wren comes home.
// Uses story.js, supply_drop.js, hotspots.js and data/tnw/worldgen/biome/living_land.json.

// Blocks from the sapling to the edge when it is finished.
const LAND_MOST = 40
// Ticks for each block of growth, while somebody is near.
const LAND_STEP = 1200
// Somebody has to be this close.
const LAND_NEAR = 96
// Each block of growth eats one bone meal and one fresh water. This much of each fits in.
const LAND_STORE = 10
const LAND_FOOD = 'minecraft:bone_meal', LAND_WATER = 'pamhc2foodcore:freshwateritem'
// The dead come for it once at each of these sizes, on the next night somebody is there.
const LAND_RAIDS = [10, 20, 30]
const LAND_BIOME = 'tnw:living_land'
// Dose that a second inside takes off you, on top of what the fog would add.
const LAND_CURE = 60000
// Ticks between the last quest and Wren's question.
const LAND_ASK_AFTER = 500
const LAND_QUEST = '24E3BE8A6272DA8F' // Last Call

const LAND_OFFER = [
  'Can I ask you for one more thing?',
  'There was grass where we come from. I have a tin of seed from before. I never dared to take it back.',
  'Bring back the land there once was.'
]
const LAND_YES = [
  'Plant it under open sky, somewhere you would want to live.',
  'It needs bone meal and clean water. It\'s stubborn. So are you.'
]
const LAND_NO = ['That\'s all right. It kept for nine hundred days. Ask me any time.']
const LAND_LINES = {
  8: ['There is a green dot on my map. One. Is that you?'],
  16: ['Did you say BEES? ...Say it again.'],
  24: ['The dot has a shadow now. Those are trees.'],
  32: ['It rained there last night, didn\'t it? And nobody ran.'],
  40: ['I packed a bag. Don\'t argue.', 'Put the kettle on. I\'m coming home.']
}
const LAND_BIG = 'Wren is coming home.'
const WREN_HOME = [
  'I keep taking my shoes off. Grass!',
  'I hung the radio by the door. In case somebody calls.',
  'It\'s ten past four. I nearly missed it. I was asleep in the sun.',
  'You could still hear the siren from here. We just don\'t have to run.'
]

const LandHeight = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap$Types')
// Only bare wasteland turns green. Nothing that somebody could have built with.
const LAND_GROUND = /^(biomesoplenty:(dried_salt|wasteland_\w+)|minecraft:(dirt|coarse_dirt|rooted_dirt|sand|red_sand|gravel|mycelium|podzol|lime_concrete_powder)|quark:green_corundum)$/
const LAND_GRASS = /^minecraft:(grass_block|dirt|coarse_dirt)$/
const LAND_CLEARS = /(dead|dry|desert|bush|bramble|thorn|wasteland|minecraft:air)/
const LAND_FLOWERS = ['minecraft:poppy', 'minecraft:dandelion', 'minecraft:cornflower', 'minecraft:oxeye_daisy', 'minecraft:azure_bluet', 'minecraft:allium']

function landRun(server, command) {
  return server.runCommandSilent('execute in minecraft:overworld run ' + command)
}

function landAll(data) {
  const list = []
  for (let i = 0; i < data.getInt('tnw_land_count'); i++) {
    if (data.contains('tnw_land_' + i)) list.push(data.getCompound('tnw_land_' + i))
  }
  return list
}

// The land whose edge is within this many blocks, or null.
function landNear(server, x, z, margin) {
  return landAll(server.persistentData).filter(land => {
    const dx = land.getInt('x') - x, dz = land.getInt('z') - z, far = land.getInt('radius') + margin
    return dx * dx + dz * dz <= far * far
  })[0] || null
}

function landHere(player) {
  return String(player.level.dimension) == 'minecraft:overworld' ? landNear(player.server, player.x, player.z, 0) : null
}

// One more ring of grass. The last bits of the edge are ragged on purpose.
function landRing(server, land, r) {
  const level = server.overworld(), cx = land.getInt('x'), cy = land.getInt('y'), cz = land.getInt('z')
  for (let dx = -r - 1; dx <= r + 1; dx++) {
    for (let dz = -r - 1; dz <= r + 1; dz++) {
      let far = Math.sqrt(dx * dx + dz * dz) + Math.sin(dx * 1.7 + dz * 2.3) * 0.7
      if (far > r || far <= r - 1) continue
      let x = cx + dx, z = cz + dz
      let y = level.getHeight(LandHeight.MOTION_BLOCKING_NO_LEAVES, x, z) - 1
      let ground = level.getBlock(x, y, z), above = level.getBlock(x, y + 1, z)
      if (!LAND_GROUND.test(String(ground.id)) || (dx == 0 && dz == 0)) continue
      ground.set('minecraft:grass_block')
      if (LAND_CLEARS.test(String(above.id))) {
        let roll = Math.random()
        // Nothing tall right around the sapling, or it gets in the way of feeding it.
        above.set(r > 3 && roll < 0.38 ? 'minecraft:grass' : r > 2 && roll < 0.52 ? LAND_FLOWERS[Math.floor(Math.random() * LAND_FLOWERS.length)] : 'minecraft:air')
      }
      landRun(server, 'particle minecraft:happy_villager ' + x + ' ' + (y + 1.4) + ' ' + z + ' 0.3 0.2 0.3 0 1 force')
    }
  }
  // The biome keeps out the fog, the acid and the dead. The game stores it in steps of four.
  const size = r + 2
  for (let s = -size; s <= size; s += 4) {
    let half = Math.floor(Math.sqrt(Math.max(0, size * size - s * s)))
    landRun(server, 'fillbiome ' + (cx - half) + ' ' + (cy - 12) + ' ' + (cz + s) + ' ' + (cx + half) + ' ' + (cy + 40) + ' ' + (cz + s + 3) + ' ' + LAND_BIOME)
  }
  if (r >= 10 && r % 2 == 0) {
    let angle = Math.random() * 6.28318, tx = Math.floor(cx + Math.cos(angle) * (r - 2)), tz = Math.floor(cz + Math.sin(angle) * (r - 2))
    let ty = level.getHeight(LandHeight.MOTION_BLOCKING_NO_LEAVES, tx, tz)
    // Not on somebody's roof: only where it is grass by now.
    if (level.getBlock(tx, ty - 1, tz).id == 'minecraft:grass_block') {
      landRun(server, 'place feature minecraft:' + (r % 6 == 0 ? 'cherry_bees_005' : r % 4 == 0 ? 'oak_bees_005' : 'birch_bees_005') + ' ' + tx + ' ' + ty + ' ' + tz)
    }
  }
  const animal = r == 12 || r == 16 || r == 20 ? 'bee' : r == 24 ? 'sheep' : r == 26 ? 'rabbit' : r == 28 ? 'chicken' : null
  if (animal) {
    for (let i = 0; i < 2; i++) {
      let ax = cx + 3 + i * 2, az = cz + 3
      landRun(server, 'summon minecraft:' + animal + ' ' + ax + ' ' + (level.getHeight(LandHeight.MOTION_BLOCKING_NO_LEAVES, ax, az) + (animal == 'bee' ? 2 : 0)) + ' ' + az)
    }
  }
}

function landPlayers(server, land, far) {
  const x = land.getInt('x'), z = land.getInt('z')
  return server.overworld().getPlayers().filter(p => !p.spectator && (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z) < far * far)
}

function landGrow(server, land) {
  const r = land.getInt('radius') + 1
  land.putInt('radius', r)
  landRing(server, land, r)
  // Bone meal that missed the sapling grows tall grass in front of it.
  ;['grass', 'tall_grass'].forEach(id => landRun(server, 'execute positioned ' + land.getInt('x') + ' ' + land.getInt('y') + ' ' + land.getInt('z') +
    ' run fill ~-2 ~-1 ~-2 ~2 ~2 ~2 minecraft:air replace minecraft:' + id))
  const near = landPlayers(server, land, LAND_NEAR)
  near.forEach(p => p.playNotifySound('minecraft:block.azalea_leaves.place', 'blocks', 0.8, 0.8))
  if (LAND_LINES[r]) near.forEach(p => play(p, RADIO_NAME, LAND_LINES[r], RADIO_SOUND, r == LAND_MOST ? LAND_BIG : null))
  if (LAND_RAIDS.indexOf(r) >= 0) land.putBoolean('raid', true)
  if (r == LAND_MOST) land.putInt('home', Math.floor(server.overworld().dayTime() / 24000) + 1)
}

function landStatus(player, land) {
  const r = land.getInt('radius'), food = land.getInt('food'), water = land.getInt('water')
  if (r >= LAND_MOST) return player.setStatusMessage(Text.of('§aIt does not need you any more. It is just happy to see you.'))
  const wants = [food == 0 ? 'bone meal' : null, water == 0 ? 'fresh water' : null].filter(w => w)
  player.setStatusMessage(Text.of('§a' + r + ' of ' + LAND_MOST + ' blocks.§r Bone meal ' + food + ', water ' + water + '. ' + (wants.length > 0 ? '§6It needs ' + wants.join(' and ') + '.' : 'It is growing.')))
}

BlockEvents.rightClicked('kubejs:wrens_sapling', event => {
  const { player, block, item, server } = event
  if (String(event.hand) != 'MAIN_HAND') return
  const land = landAll(server.persistentData).filter(l => l.getInt('x') == block.x && l.getInt('y') == block.y && l.getInt('z') == block.z)[0]
  if (!land) return
  const key = item.id == LAND_FOOD ? 'food' : item.id == LAND_WATER ? 'water' : null
  if (key && land.getInt('radius') < LAND_MOST) {
    let give = Math.min(item.count, LAND_STORE - land.getInt(key))
    if (give > 0) {
      land.putInt(key, land.getInt(key) + give)
      if (!player.creative) item.shrink(give)
      landRun(server, 'particle minecraft:' + (key == 'food' ? 'happy_villager' : 'splash') + ' ' + (block.x + 0.5) + ' ' + (block.y + 0.8) + ' ' + (block.z + 0.5) + ' 0.3 0.3 0.3 0 12')
      landRun(server, 'playsound minecraft:' + (key == 'food' ? 'item.bone_meal.use' : 'item.bottle.empty') + ' block @a ' + block.x + ' ' + block.y + ' ' + block.z)
    }
  }
  player.swing()
  landStatus(player, land)
  event.cancel()
})

ItemEvents.rightClicked('kubejs:seed_tin', event => {
  const { player, level, item, server } = event
  if (busy(player, 'tin', 10)) return
  const say = text => player.setStatusMessage(Text.of('§7' + text))
  if (String(level.dimension) != 'minecraft:overworld') return say('Not here. Back home, on Earth.')
  const hit = player.rayTrace(5, false)
  if (!hit.block) return
  // A dead bush on the spot makes room.
  const bush = LAND_CLEARS.test(String(hit.block.id)) && !LAND_GROUND.test(String(hit.block.id))
  const x = hit.block.x, y = hit.block.y + (bush ? 0 : 1), z = hit.block.z, ground = String(level.getBlock(x, y - 1, z).id)
  if (!LAND_GROUND.test(ground) && ground != 'minecraft:grass_block') return say('It wants bare ground: dirt, sand or dried salt.')
  if (!level.canSeeSky(new BlockPos(x, y, z)) || !LAND_CLEARS.test(String(level.getBlock(x, y, z).id))) return say('It needs open sky.')
  if (landNear(server, x, z, LAND_MOST + 8) !== null) return say('Too close to the green that is already growing.')
  const data = server.persistentData, number = data.getInt('tnw_land_count'), key = 'tnw_land_' + number
  level.getBlock(x, y - 1, z).set('minecraft:grass_block')
  level.getBlock(x, y, z).set('kubejs:wrens_sapling')
  const land = data.getCompound(key)
  land.putInt('x', x)
  land.putInt('y', y)
  land.putInt('z', z)
  land.putInt('radius', 0)
  land.putInt('wait', LAND_STEP)
  // The tin comes with enough to start.
  land.putInt('food', 4)
  land.putInt('water', 4)
  land.putString('by', player.username)
  data.put(key, land)
  data.putInt('tnw_land_count', number + 1)
  if (!player.creative) item.shrink(1)
  landGrow(server, land)
  landGrow(server, land)
  landGrow(server, land)
  player.tell(Text.of('§aIt took. Right-click it with bone meal and fresh water to keep it growing.'))
})

// Taking the sapling away gives the tin back and stops the growing. What is green stays green.
BlockEvents.broken('kubejs:wrens_sapling', event => {
  const { block, server, level } = event
  const data = server.persistentData
  for (let i = 0; i < data.getInt('tnw_land_count'); i++) {
    let land = data.getCompound('tnw_land_' + i)
    if (land.getInt('x') != block.x || land.getInt('y') != block.y || land.getInt('z') != block.z) continue
    if (land.getInt('radius') < LAND_MOST) {
      data.remove('tnw_land_' + i)
      block.popItem('kubejs:seed_tin')
    }
  }
})

// The dead come out of the wasteland, not out of the grass.
function landRaid(server, land, near) {
  const level = server.overworld(), r = land.getInt('radius') + 5
  const count = 4 + Math.floor(land.getInt('radius') / 10) * 2 + 2 * Math.min(near.length, 5)
  near.forEach(p => {
    mineTitle(p, 'The dead have smelled it.')
    p.playNotifySound('minecraft:entity.zombie_villager.ambient', 'hostile', 1, 0.6)
  })
  for (let i = 0, made = 0; i < count * 12 && made < count; i++) {
    let angle = Math.random() * 6.28318, x = Math.floor(land.getInt('x') + Math.cos(angle) * r), z = Math.floor(land.getInt('z') + Math.sin(angle) * r)
    let y = level.getHeight(LandHeight.MOTION_BLOCKING_NO_LEAVES, x, z)
    if (!level.getBlock(x, y - 1, z).blockState.fluidState.isEmpty() || !dropFree(level, x, y, z)) continue
    let mob = level.createEntity(DROP_GUARDS[made % DROP_GUARDS.length])
    mob.setPosition(x + 0.5, y, z + 0.5)
    mob.persistentData.putBoolean('tnw_land_raid', true)
    mob.spawn()
    mob.setTarget(near[made % near.length])
    made++
  }
}

// Free grass near the sapling with open sky, so nothing anybody built is touched. First number is
// how far out to start looking.
function landSpot(level, land, from) {
  const cx = land.getInt('x'), cy = land.getInt('y'), cz = land.getInt('z')
  for (let r = from; r < 24; r++) {
    for (let i = 0; i < 16; i++) {
      let x = Math.round(cx + Math.cos(i * 0.3927 + 0.3) * r), z = Math.round(cz + Math.sin(i * 0.3927 + 0.3) * r)
      let y = level.getHeight(LandHeight.WORLD_SURFACE, x, z)
      // Flowers and grass count as surface.
      while (y > cy - 8 && /^minecraft:(air|grass|tall_grass|poppy|dandelion|cornflower|oxeye_daisy|azure_bluet|allium)$/.test(String(level.getBlock(x, y - 1, z).id))) y--
      if (Math.abs(y - cy) < 6 && level.getBlock(x, y - 1, z).id == 'minecraft:grass_block') return { x: x, y: y, z: z }
    }
  }
  return null
}

function landWrenHome(server, land) {
  const level = server.overworld(), at = landSpot(level, land, 3)
  if (at === null) return
  for (let h = 0; h < 2; h++) level.getBlock(at.x, at.y + h, at.z).set('minecraft:air')
  landRun(server, 'summon minecraft:villager ' + (at.x + 0.5) + ' ' + at.y + ' ' + (at.z + 0.5) + ' {Tags:["tnw_wren","tnw_wren_home"],CustomName:\'{"text":"Wren","color":"aqua"}\',CustomNameVisible:1b,Invulnerable:1b,PersistenceRequired:1b,NoAI:1b,Silent:1b,Rotation:[70f,0f],VillagerData:{level:5,profession:"minecraft:cartographer",type:"minecraft:plains"},Offers:{Recipes:[]}}')
  const fire = landSpot(level, land, 5)
  if (fire !== null) level.getBlock(fire.x, fire.y, fire.z).set('minecraft:campfire')
  landPlayers(server, land, LAND_NEAR).forEach(p => {
    mineTitle(p, 'Somebody lit a fire by the tree.')
    p.playNotifySound('minecraft:block.amethyst_block.chime', 'voice', 1, 0.8)
  })
  land.remove('home')
  land.putBoolean('wren', true)
}

ServerEvents.tick(event => {
  const { server } = event
  if (server.tickCount % 20 != 0 || server.persistentData.getInt('tnw_land_count') == 0) return
  const level = server.overworld(), time = level.dayTime() % 24000, day = Math.floor(level.dayTime() / 24000)
  landAll(server.persistentData).forEach(land => {
    const near = landPlayers(server, land, LAND_NEAR)
    if (near.length == 0) return
    const alive = near.filter(p => !p.creative)
    if (land.getBoolean('raid') && time > 13200 && time < 20000 && alive.length > 0 && String(level.difficulty) != 'PEACEFUL') {
      land.putBoolean('raid', false)
      landRaid(server, land, alive)
    }
    if (land.contains('home') && day >= land.getInt('home') && time > 300 && time < 9000) landWrenHome(server, land)
    if (land.getInt('radius') >= LAND_MOST || land.getInt('food') < 1 || land.getInt('water') < 1) return
    land.putInt('wait', land.getInt('wait') - 20)
    if (land.getInt('wait') > 0) return
    land.putInt('wait', LAND_STEP)
    land.putInt('food', land.getInt('food') - 1)
    land.putInt('water', land.getInt('water') - 1)
    landGrow(server, land)
  })
})

// Clean air. NuclearCraft adds the fog's dose by the real clock, so this does too.
const landLast = {}
PlayerEvents.tick(event => {
  const { player } = event
  if (player.age % 20 != 0 || player.server.persistentData.getInt('tnw_land_count') == 0) return
  const uuid = String(player.uuid), land = landHere(player), now = Date.now()
  if (land === null) {
    delete landLast[uuid]
    return
  }
  const passed = Math.min(5, (now - (landLast[uuid] || now)) / 1000)
  landLast[uuid] = now
  const radiation = player.getCapability(HotRadiation.PLAYER_RADIATION).orElse(null)
  if (radiation && radiation.getRadiation() > 0) radiation.setRadiation(Math.max(0, Math.floor(radiation.getRadiation() - passed * (HOT_FOG + LAND_CURE))))
})

// No dead rise on the grass. The ones that come for it walk in from outside.
EntityEvents.checkSpawn(event => {
  const { entity, level } = event
  if (level.isClientSide() || String(level.dimension) != 'minecraft:overworld' || level.server.persistentData.getInt('tnw_land_count') == 0) return
  if (entity.isMonster() && entity.y > 50 && landNear(level.server, entity.x, entity.z, 2) !== null) event.cancel()
})

// Worlds from before this feature have their own copy of the rain's settings.
ServerEvents.loaded(event => {
  const biomes = Java.loadClass('com.itsbrendo.corrosiverain.CorrosiveRainConfig').BIOMES
  const list = biomes.get()
  if (!list.contains(LAND_BIOME)) biomes.set(Utils.newList().concat(list.toArray()).concat([LAND_BIOME]))
})

// ---- Wren's question ----

function landAsk(player) {
  play(player, RADIO_NAME, LAND_OFFER, RADIO_SOUND)
  player.persistentData.putInt('tnw_land_offer', 1)
  const uuid = player.uuid, server = player.server
  server.scheduleInTicks(voiceEnd(player) - server.tickCount + 2, () => {
    const target = server.playerList.getPlayer(uuid)
    if (!target) return
    server.runCommandSilent('tellraw ' + target.username + ' ' + JSON.stringify(['  ',
      { text: '[I\'ll take it home]', color: 'green', bold: true, clickEvent: { action: 'run_command', value: '/wren yes' }, hoverEvent: { action: 'show_text', contents: 'Take Wren\'s seed tin' } }, '   ',
      { text: '[Let it rest]', color: 'gray', clickEvent: { action: 'run_command', value: '/wren no' }, hoverEvent: { action: 'show_text', contents: 'You can still ask Wren later' } }]))
  })
}

// 0 not asked, 1 asked, 2 said no, 3 has the tin.
// Not over the end of the story: a while after it, and once nobody is talking.
const landDue = {}
FTBQuestsEvents.completed(event => {
  if (String(event.object.codeString) != LAND_QUEST) return
  event.onlineMembers.forEach(player => { landDue[player.username] = player.server.tickCount + LAND_ASK_AFTER })
})

// Whoever was offline then, or finished the story before this was in the pack.
PlayerEvents.loggedIn(event => {
  const { player, server } = event
  if (player.persistentData.getInt('tnw_land_offer') != 0) return
  // Not right away: at a first login the quest book may not know the player yet.
  const uuid = player.uuid
  server.scheduleInTicks(40, () => {
    const target = server.playerList.getPlayer(uuid)
    if (target && questFinished(target, LAND_QUEST)) landDue[target.username] = server.tickCount + LAND_ASK_AFTER
  })
})

PlayerEvents.tick(event => {
  const { player, server } = event
  if (player.age % 20 != 0 || !landDue[player.username] || server.tickCount < landDue[player.username] || talking(player)) return
  delete landDue[player.username]
  if (player.persistentData.getInt('tnw_land_offer') == 0) landAsk(player)
})

ServerEvents.commandRegistry(event => {
  const { commands: Commands } = event
  const answer = yes => context => {
    const player = context.source.player
    if (!player) return 0
    const at = player.persistentData.getInt('tnw_land_offer')
    if (at == 0 || at == 3) {
      player.setStatusMessage(Text.of(at == 3 ? '§7You have the tin already.' : '§7Nobody asked you anything yet.'))
      return 0
    }
    player.persistentData.putInt('tnw_land_offer', yes ? 3 : 2)
    if (yes) player.give('kubejs:seed_tin')
    play(player, RADIO_NAME, yes ? LAND_YES : LAND_NO, RADIO_SOUND)
    return 1
  }
  event.register(Commands.literal('wren').then(Commands.literal('yes').executes(answer(true))).then(Commands.literal('no').executes(answer(false))))
})

// ---- The quests ----

function landTask(id, most, value) {
  FTBQuestsEvents.customTask(id, event => {
    event.maxProgress = most
    event.checkTimer = 20
    event.check = (task, player) => {
      const land = String(player.level.dimension) == 'minecraft:overworld' ? landNear(player.server, player.x, player.z, 48) : null
      const now = land === null ? 0 : Math.min(most, value(land))
      if (now > task.progress) task.progress = now
    }
  })
}
landTask('3A61D0C2B75E4F18', 1, land => 1)
landTask('5D27F3A94C80E6B1', 20, land => land.getInt('radius'))
landTask('61B8E4075FD2C39A', 1, land => land.getBoolean('wren') ? 1 : 0)
