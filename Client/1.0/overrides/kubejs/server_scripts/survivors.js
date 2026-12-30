// Survivors: people hiding in the ruins. Feed one and they follow you home, where they
// work for you, eat from your chest and draw the dead to your door.
// Prototype, not part of 1.0. Delete this file to take it out. A survivor is a normal
// villager with a tag, so the ones already in a world stay behind as plain villagers.
// Run /tnw_survivor remove first (survivors_command.js) and nobody is left.

// Places that can hide somebody, and how many of them do: 1 in this many.
const SURV_PLACES = ['tnw:ruins', 'tnw:ruins_3', 'tnw:ruins_6', 'tnw:landmarks/town', 'tnw:story/camp', 'tnw:story/station']
const SURV_ONE_IN = 4
const SURV_NAMES = ['Mara', 'Otis', 'June', 'Pavel', 'Edie', 'Tomas', 'Nell', 'Rufus', 'Ines', 'Walt', 'Greta', 'Sol']
const SURV_HEALTH = 40
// Most people around one chest.
const SURV_CROWD = 4
// Meals each person takes from the chest every morning, and the mornings without
// any before they leave.
const SURV_MEALS = 2
const SURV_PATIENCE = 3
const SURV_BAD_FOOD = /rotten|spider_eye|poison|pufferfish|contaminated|golden_apple|suspicious|minecraft:chicken$/
// Chance per night that the dead come: this much, plus this much for each person.
const SURV_RAID_BASE = 0.2
const SURV_RAID_EACH = 0.15
const SURV_RAIDERS = ['minecraft:husk', 'minecraft:husk', 'minecraft:zombie_villager', 'minecraft:stray']
const SURV_GUARD_REACH = 18
const SURV_FARM_REACH = 8

// What a trader sells each day. Medicine, food and light, never metal.
const SURV_TRADES = [
  ['minecraft:rotten_flesh', 32, 'nuclearcraft:radaway', 1, 1],
  ['minecraft:bone', 16, 'minecraft:bread', 4, 3],
  ['minecraft:rotten_flesh', 12, 'minecraft:torch', 16, 4],
  ['minecraft:string', 12, 'minecraft:arrow', 16, 2],
  ['minecraft:coal', 16, 'minecraft:golden_carrot', 2, 2]
]

const SurvRegistries = Java.loadClass('net.minecraft.core.registries.Registries')
const SurvHeightmap = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap$Types')
const SurvPos = Java.loadClass('net.minecraft.core.BlockPos')
const SurvMemory = Java.loadClass('net.minecraft.world.entity.ai.memory.MemoryModuleType')
const SurvEnemy = Java.loadClass('net.minecraft.world.entity.monster.Enemy')
const SurvCrop = Java.loadClass('net.minecraft.world.level.block.CropBlock')
const SurvBlock = Java.loadClass('net.minecraft.world.level.block.Block')

// Chunks already searched, and the survivors that are loaded right now.
const survSeen = {}
let survLoaded = []

function survSay(who, text) {
  const line = Text.of('§a[' + who.persistentData.getString('tnw_name') + ']§r ' + text)
  who.level.players.forEach(p => { if (survFar(p, who) < 48 * 48) p.tell(line) })
}

function survTell(player, who, text) {
  player.tell(Text.of('§a[' + who.persistentData.getString('tnw_name') + ']§r ' + text))
}

function survFar(a, b) {
  return (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y) + (a.z - b.z) * (a.z - b.z)
}

function survState(who) {
  return String(who.persistentData.getString('tnw_state'))
}

function survHome(who) {
  const data = who.persistentData
  return { x: data.getInt('tnw_hx') + 0.5, y: data.getInt('tnw_hy'), z: data.getInt('tnw_hz') + 0.5 }
}

function survEdible(stack) {
  return !stack.isEmpty() && stack.isEdible() && !SURV_BAD_FOOD.test(String(stack.id))
}

function survSpawn(level, x, y, z) {
  const who = level.createEntity('minecraft:villager')
  const name = SURV_NAMES[Math.floor(Math.random() * SURV_NAMES.length)]
  who.setPosition(x, y, z)
  who.mergeNbt({ VillagerData: { profession: 'minecraft:none', level: 1, type: 'minecraft:snow' }, PersistenceRequired: true, CanPickUpLoot: false })
  who.customName = Text.of(name)
  who.setAttributeBaseValue('minecraft:generic.max_health', SURV_HEALTH)
  who.health = SURV_HEALTH / 2
  // They stay in their hiding place until somebody comes for them.
  who.setAttributeBaseValue('minecraft:generic.movement_speed', 0)
  who.tags.add('tnw_survivor')
  who.persistentData.putString('tnw_name', name)
  who.persistentData.putString('tnw_state', 'lost')
  who.spawn()
  return who
}

// --- Finding them ---

// A dry spot with room to stand, as close to the middle of the ruin as possible and
// under a roof if there is one.
function survSpot(level, box) {
  const mx = Math.floor((box.minX() + box.maxX()) / 2), mz = Math.floor((box.minZ() + box.maxZ()) / 2)
  let best = null, bestScore = 999
  for (let x = Math.max(box.minX(), mx - 7); x <= Math.min(box.maxX(), mx + 7); x++) {
    for (let z = Math.max(box.minZ(), mz - 7); z <= Math.min(box.maxZ(), mz + 7); z++) {
      for (let y = box.minY(); y <= box.maxY(); y++) {
        let pos = new SurvPos(x, y, z)
        let feet = level.getBlockState(pos), head = level.getBlockState(pos.above()), floor = level.getBlockState(pos.below())
        if (!feet.isAir() || !head.isAir() || !floor.isFaceSturdy(level, pos.below(), 'up')) continue
        let score = Math.abs(x - mx) + Math.abs(z - mz) + (level.canSeeSky(pos) ? 8 : 0) + (y < 50 ? 50 : 0)
        if (score < bestScore) {
          best = pos
          bestScore = score
        }
      }
    }
  }
  return best
}

function survChosen(x, z) {
  return (((x * 73856093) ^ (z * 19349663)) >>> 4) % SURV_ONE_IN == 0
}

function survSearch(level, player) {
  const cx = Math.floor(player.x / 16), cz = Math.floor(player.z / 16)
  for (let x = cx - 2; x <= cx + 2; x++) {
    for (let z = cz - 2; z <= cz + 2; z++) {
      let key = x + ',' + z
      if (survSeen[key]) continue
      let chunk = level.chunkSource.getChunkNow(x, z)
      if (!chunk) continue
      survSeen[key] = true
      if (!chunk.allStarts.isEmpty() && survChosen(x, z)) survHide(level, chunk, key)
    }
  }
}

function survHide(level, chunk, key) {
  const names = level.registryAccess().registryOrThrow(SurvRegistries.STRUCTURE)
  const used = level.server.persistentData.getCompound('tnw_survivor_places')
  if (used.contains(key)) return
  chunk.allStarts.forEach((structure, start) => {
    if (!start.isValid() || SURV_PLACES.indexOf(String(names.getKey(structure))) < 0) return
    const spot = survSpot(level, start.boundingBox)
    used.putBoolean(key, true)
    level.server.persistentData.put('tnw_survivor_places', used)
    if (spot) survSpawn(level, spot.x + 0.5, spot.y, spot.z + 0.5)
  })
}

// --- Moving ---

function survWalkTo(who, x, y, z, speed) {
  // Drops whatever the villager was on its way to, or it would turn around.
  who.brain.eraseMemory(SurvMemory.WALK_TARGET)
  who.navigation.moveTo(x, y, z, speed)
}

function survFollow(who) {
  const leader = who.server.playerList.getPlayer(who.persistentData.getUUID('tnw_leader'))
  if (!leader || !leader.alive || String(leader.level.dimension) != String(who.level.dimension)) return
  const far = survFar(who, leader)
  if (far > 18 * 18 && far < 80 * 80 && leader.onGround()) {
    who.teleportTo(leader.x, leader.y, leader.z)
    who.navigation.stop()
  } else if (far > 9) {
    survWalkTo(who, leader.x, leader.y, leader.z, 0.85)
  }
}

// --- Work ---

// A guard stays exactly where they were hired, so the player picks the post: a roof,
// a tower, behind a fence. Standing still also stops them running from the dead.
function survPost(who) {
  const data = who.persistentData
  const post = { x: data.getDouble('tnw_px'), y: data.getDouble('tnw_py'), z: data.getDouble('tnw_pz') }
  const there = survFar(who, post) < 2
  who.setAttributeBaseValue('minecraft:generic.movement_speed', there ? 0 : 0.5)
  if (!there) survWalkTo(who, post.x, post.y, post.z, 0.7)
}

function survGuard(who) {
  if (who.mainHandItem.isEmpty()) who.setItemSlot('mainhand', 'minecraft:bow')
  const reach = SURV_GUARD_REACH
  const box = AABB.of(who.x - reach, who.y - 10, who.z - reach, who.x + reach, who.y + 6, who.z + reach)
  let target = null
  who.level.getEntitiesWithin(box).forEach(e => {
    if (!(e instanceof SurvEnemy) || !e.alive || e.tags.contains('tnw_parley') || !who.hasLineOfSight(e)) return
    if (!target || survFar(who, e) < survFar(who, target)) target = e
  })
  if (!target) return
  who.lookControl.setLookAt(target.x, target.y + 1, target.z)
  survShoot(who, target)
}

function survShoot(who, target) {
  const arrow = who.level.createEntity('minecraft:arrow')
  const dx = target.x - who.x, dz = target.z - who.z
  const flat = Math.sqrt(dx * dx + dz * dz)
  arrow.setPosition(who.x, who.y + 1.5, who.z)
  arrow.setOwner(who)
  arrow.setBaseDamage(1.8)
  arrow.shoot(dx, target.y + 0.9 - (who.y + 1.5) + flat * 0.13, dz, 1.7, 1)
  arrow.spawn()
  who.level.playSound(null, who.x, who.y, who.z, 'minecraft:entity.arrow.shoot', 'neutral', 0.7, 1)
}

function survRipe(level, pos) {
  const state = level.getBlockState(pos)
  return state.block instanceof SurvCrop && state.block.isMaxAge(state) && !String(level.getBlock(pos).id).startsWith('mysticalagriculture')
}

function survFarm(who) {
  if (who.mainHandItem.isEmpty()) who.setItemSlot('mainhand', 'minecraft:iron_hoe')
  const level = who.level, home = survHome(who)
  const hx = Math.floor(home.x), hz = Math.floor(home.z)
  let best = null
  for (let y = home.y - 2; y <= home.y + 2; y++) {
    for (let x = hx - SURV_FARM_REACH; x <= hx + SURV_FARM_REACH; x++) {
      for (let z = hz - SURV_FARM_REACH; z <= hz + SURV_FARM_REACH; z++) {
        let pos = new SurvPos(x, y, z)
        if (survRipe(level, pos) && (!best || pos.distSqr(who.blockPosition()) < best.distSqr(who.blockPosition()))) best = pos
      }
    }
  }
  if (!best) return
  if (best.distSqr(who.blockPosition()) > 6) survWalkTo(who, best.x + 0.5, best.y, best.z + 0.5, 0.6)
  else survHarvest(who, level, best, home)
}

// Cuts the crop, plants it again and puts the harvest in the chest.
function survHarvest(who, level, pos, home) {
  const state = level.getBlockState(pos)
  const seed = state.block.getCloneItemStack(level, pos, state).id
  const chest = level.getBlock(Math.floor(home.x), home.y, Math.floor(home.z)).inventory
  let replanted = false
  SurvBlock.getDrops(state, level, pos, null).forEach(stack => {
    if (!replanted && stack.id == seed) {
      stack.shrink(1)
      replanted = true
    }
    const left = chest && !stack.isEmpty() ? chest.insertItem(stack, false) : stack
    if (!left.isEmpty()) level.getBlock(pos).popItem(left)
  })
  level.setBlock(pos, state.block.getStateForAge(0), 3)
  level.playSound(null, pos.x, pos.y, pos.z, 'minecraft:block.crop.break', 'blocks', 1, 1)
  who.swing('main_hand', true)
}

function survStock(who) {
  const recipes = SURV_TRADES.map(t => ({ buy: { id: t[0], Count: t[1] }, sell: { id: t[2], Count: t[3] }, maxUses: t[4], uses: 0, xp: 0, rewardExp: false, priceMultiplier: 0, demand: 0, specialPrice: 0 }))
  who.mergeNbt({ VillagerData: { profession: 'minecraft:cleric', level: 5, type: 'minecraft:snow' }, Xp: 250, Offers: { Recipes: recipes } })
}

// Everyone eats in the morning. Returns how many meals were found.
function survEat(who, want) {
  const home = survHome(who)
  const chest = who.level.getBlock(Math.floor(home.x), home.y, Math.floor(home.z)).inventory
  let found = 0
  if (!chest) return 0
  for (let i = 0; i < chest.slots && found < want; i++) {
    if (survEdible(chest.getStackInSlot(i))) found += chest.extractItem(i, want - found, false).count
  }
  return found
}

function survMorning(who) {
  const data = who.persistentData
  const day = Math.floor(who.level.dayTime() / 24000)
  if (day <= data.getInt('tnw_ate')) return
  data.putInt('tnw_ate', day)
  if (survEat(who, SURV_MEALS) >= SURV_MEALS) {
    data.putInt('tnw_hungry', 0)
    who.heal(10)
    if (data.getString('tnw_job') == 'trader') survStock(who)
    return
  }
  const hungry = data.getInt('tnw_hungry') + 1
  data.putInt('tnw_hungry', hungry)
  if (hungry >= SURV_PATIENCE) {
    survSay(who, 'I would rather take my chances out there. Goodbye.')
    who.discard()
  } else survSay(who, hungry == 1 ? 'There is nothing to eat in the chest. I can manage one day.' : 'I have not eaten for two days. If the chest is empty tomorrow, I am leaving.')
}

function survAtHome(who, second) {
  const home = survHome(who)
  const job = String(who.persistentData.getString('tnw_job'))
  if (job == 'guard') survPost(who)
  else if (survFar(who, home) > 14 * 14) survWalkTo(who, home.x, home.y, home.z, 0.7)
  if (who.level.dayTime() % 24000 > 500) survMorning(who)
  if (!who.alive || who.persistentData.getInt('tnw_hungry') >= 2) return
  if (job == 'guard') survGuard(who)
  if (job == 'farmer' && second % 2 == 0) survFarm(who)
}

// --- The dead ---

function survRaid(level, home, people) {
  let made = 0
  const count = Math.min(12, 3 + 2 * people.length)
  for (let i = 0; i < 60 && made < count; i++) {
    let angle = Math.random() * 6.28318, far = 30 + Math.random() * 10
    let x = Math.floor(home.x + Math.cos(angle) * far), z = Math.floor(home.z + Math.sin(angle) * far)
    let y = level.getHeight(SurvHeightmap.MOTION_BLOCKING_NO_LEAVES, x, z)
    if (!level.getBlock(x, y - 1, z).blockState.fluidState.isEmpty() || level.players.some(p => survFar(p, { x: x, y: y, z: z }) < 20 * 20)) continue
    let mob = level.createEntity(SURV_RAIDERS[made % SURV_RAIDERS.length])
    mob.setPosition(x + 0.5, y, z + 0.5)
    mob.setAttributeBaseValue('minecraft:generic.follow_range', 64)
    mob.spawn()
    mob.setTarget(people[made % people.length])
    made++
  }
  return made
}

function survNight(server, level) {
  const time = level.dayTime() % 24000, day = Math.floor(level.dayTime() / 24000)
  if (time < 14000 || time > 17000 || server.persistentData.getInt('tnw_survivor_raid') >= day + 1) return
  const people = survLoaded.filter(who => who.alive && survState(who) == 'home')
  if (people.length == 0) return
  server.persistentData.putInt('tnw_survivor_raid', day + 1)
  if (Math.random() < SURV_RAID_BASE + SURV_RAID_EACH * people.length) survCallRaid(server, level, people)
}

function survCallRaid(server, level, people) {
  const home = survHome(people[0])
  survSay(people[0], '§cThey have found us. I can hear them coming. Get inside!')
  server.runCommandSilent('playsound minecraft:block.bell.use hostile @a ' + home.x + ' ' + home.y + ' ' + home.z + ' 3 0.6')
  server.scheduleInTicks(200, () => {
    const alive = people.filter(who => who.alive)
    if (alive.length > 0) survRaid(level, home, alive)
  })
}

function survFindAll(level) {
  const found = [], seen = {}
  level.players.forEach(player => {
    if (!player.spectator) survSearch(level, player)
    level.getEntitiesWithin(AABB.of(player.x - 96, player.y - 64, player.z - 96, player.x + 96, player.y + 64, player.z + 96)).forEach(e => {
      if (String(e.type) != 'minecraft:villager' || !e.tags.contains('tnw_survivor') || seen[e.uuid]) return
      seen[e.uuid] = true
      found.push(e)
    })
  })
  return found
}

ServerEvents.tick(event => {
  const server = event.server
  if (server.tickCount % 20 != 13) return
  const level = server.overworld()
  const second = Math.floor(server.tickCount / 20)
  if (second % 3 == 0) survLoaded = survFindAll(level)
  survLoaded.forEach(who => {
    if (!who.alive) return
    const state = survState(who)
    // Three scared villagers would call an iron golem, which drops iron.
    who.brain.setMemoryWithExpiry(SurvMemory.GOLEM_DETECTED_RECENTLY, true, 600)
    if (state == 'lost') survCall(who)
    else if (state == 'follow') survFollow(who)
    else if (state == 'home') survAtHome(who, second)
  })
  survNight(server, level)
})

// Calls out once to each player who comes near.
function survCall(who) {
  who.level.players.forEach(player => {
    const flag = 'tnw_heard_' + who.uuid
    if (survFar(player, who) > 22 * 22 || who.persistentData.getBoolean(flag + player.uuid)) return
    who.persistentData.putBoolean(flag + player.uuid, true)
    player.tell(Text.of('§7Somebody is whispering nearby. §f"Hello? Are you... are you alive?"'))
    player.playNotifySound('minecraft:entity.villager.ambient', 'neutral', 1, 0.8)
  })
}

// --- Talking to them ---

// The nearest chest or barrel within 10 blocks, also on the floor below or above.
function survChest(who) {
  const cx = Math.floor(who.x / 16), cz = Math.floor(who.z / 16)
  let best = null
  for (let x = cx - 1; x <= cx + 1; x++) {
    for (let z = cz - 1; z <= cz + 1; z++) {
      let chunk = who.level.chunkSource.getChunkNow(x, z)
      if (!chunk) continue
      chunk.blockEntities.keySet().forEach(pos => {
        const far = survFar(who, pos)
        if (far > 100 || (best && far >= survFar(who, best))) return
        const block = who.level.getBlock(pos)
        if (/chest$|barrel$/.test(String(block.id)) && block.inventory) best = block
      })
    }
  }
  return best
}

function survJob(stack) {
  const id = String(stack.id)
  if (/_sword$|_axe$|:bow$|:crossbow$/.test(id)) return 'guard'
  if (/_hoe$/.test(id)) return 'farmer'
  if (id == 'minecraft:emerald' || id == 'minecraft:gold_ingot') return 'trader'
  return null
}

const SURV_HIRED = {
  guard: 'I will keep watch from right here. Nothing gets past me.',
  farmer: 'I grew wheat once, before. Leave the field to me.',
  trader: 'I know what things are worth now. Bring me what the dead drop.'
}

function survSettle(player, who, job, stack) {
  const chest = survChest(who)
  if (!chest) return survTell(player, who, 'I will need a chest or a barrel close by, with food in it.')
  if (survLoaded.filter(o => o.alive && survState(o) == 'home' && survFar(o, chest) < 32 * 32).length >= SURV_CROWD) return survTell(player, who, 'It is too crowded here. There would not be enough food for me.')
  const data = who.persistentData
  data.putString('tnw_state', 'home')
  data.putString('tnw_job', job)
  data.putInt('tnw_hx', chest.x)
  data.putInt('tnw_hy', chest.y)
  data.putInt('tnw_hz', chest.z)
  data.putDouble('tnw_px', who.x)
  data.putDouble('tnw_py', who.y)
  data.putDouble('tnw_pz', who.z)
  data.putInt('tnw_ate', Math.floor(who.level.dayTime() / 24000))
  data.putInt('tnw_hungry', 0)
  if (job == 'trader') survStock(who)
  else {
    who.mergeNbt({ VillagerData: { profession: job == 'farmer' ? 'minecraft:farmer' : 'minecraft:weaponsmith', level: 2, type: 'minecraft:snow' }, Xp: 10 })
    who.setItemSlot('mainhand', stack.copyWithCount(1))
  }
  if (!player.creative) stack.shrink(1)
  survTell(player, who, SURV_HIRED[job])
  player.tell(Text.of('§7' + who.persistentData.getString('tnw_name') + ' lives here now, eats ' + SURV_MEALS + ' meals a day from the ' + (String(chest.id).endsWith('barrel') ? 'barrel' : 'chest') + ', and the dead will notice.'))
}

function survTalk(player, who, stack) {
  const data = who.persistentData, state = survState(who)
  const job = survJob(stack)
  if (state == 'lost') {
    if (!survEdible(stack)) return survTell(player, who, 'Please. Have you got anything to eat?')
    if (!player.creative) stack.shrink(1)
    data.putString('tnw_state', 'follow')
    data.putUUID('tnw_leader', player.uuid)
    who.heal(SURV_HEALTH)
    who.setAttributeBaseValue('minecraft:generic.movement_speed', 0.5)
    who.level.playSound(null, who.x, who.y, who.z, 'minecraft:entity.generic.eat', 'neutral', 1, 1)
    survTell(player, who, 'Thank you. I thought I was the last one. Take me with you?')
    return player.tell(Text.of('§7At home, stand near a chest and give them a §fsword§7 to guard, a §fhoe§7 to farm, or an §femerald§7 or §fgold ingot§7 to trade.'))
  }
  if (state == 'home') {
    if (player.crouching) {
      if (data.getString('tnw_job') != 'trader') player.give(who.mainHandItem.copy())
      who.setItemSlot('mainhand', 'minecraft:air')
      who.setAttributeBaseValue('minecraft:generic.movement_speed', 0.5)
      data.putString('tnw_state', 'follow')
      data.putUUID('tnw_leader', player.uuid)
      return survTell(player, who, 'Moving again? All right. Lead the way.')
    }
    return survTell(player, who, data.getInt('tnw_hungry') > 0 ? 'I cannot work like this. The chest is empty.' : 'All quiet. Sneak and talk to me if you want me to come along.')
  }
  if (job) return survSettle(player, who, job, stack)
  if (state == 'follow') {
    data.putString('tnw_state', 'wait')
    return survTell(player, who, 'I will wait here. Do not be long.')
  }
  data.putString('tnw_state', 'follow')
  data.putUUID('tnw_leader', player.uuid)
  survTell(player, who, 'Right behind you.')
}

ItemEvents.entityInteracted(event => {
  const { player, target, item } = event
  if (String(target.type) != 'minecraft:villager' || !target.tags.contains('tnw_survivor')) return
  // A trader at home opens the normal trade screen.
  if (survState(target) == 'home' && target.persistentData.getString('tnw_job') == 'trader' && !player.crouching && target.persistentData.getInt('tnw_hungry') < 2) return
  if (String(event.hand) == 'MAIN_HAND') survTalk(player, target, item)
  event.cancel()
})

EntityEvents.death('minecraft:villager', event => {
  const who = event.entity
  if (!who.tags.contains('tnw_survivor') || survState(who) == 'lost') return
  who.server.tell(Text.of('§c' + who.persistentData.getString('tnw_name') + ' is dead.§7 There is one less of us.'))
})
