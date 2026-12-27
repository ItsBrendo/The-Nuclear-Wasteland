// Night sieges, for after the story. A Siren calls the dead to the player's base in
// waves, on purpose. Each level is harder than the last, and the best level is kept
// for every player. This is separate from the normal night waves in In Control.
const SIEGE_TOP = 10
const SIEGE_RANGE = 64
const SIEGE_LEASH = 44          // how far siege mobs may get from the siren
const SIEGE_BREAK = 10          // seconds between waves
const SIEGE_WAVE_LIMIT = 180    // seconds before the next wave comes anyway
const SIEGE_LAST_LIMIT = 420    // seconds to clear the last wave
const SIEGE_GRACE = 15          // seconds without a living player before it is lost
const SIEGE_MEDALS = { 1: 'kubejs:siege_medal_1', 5: 'kubejs:siege_medal_5', 10: 'kubejs:siege_medal_10' }

// What can come, from which level, and how often compared with the others.
const SIEGE_MOBS = [
  { id: 'minecraft:husk', from: 1, weight: 10 },
  { id: 'minecraft:cave_spider', from: 1, weight: 5 },
  { id: 'minecraft:stray', from: 2, weight: 5 },
  { id: 'monsterplus:glow_skeleton', from: 3, weight: 4 },
  { id: 'nuclearcraft:feral_ghoul', from: 5, weight: 2 },
  { id: 'mutantmonsters:spider_pig', from: 6, weight: 1 }
]

// Sieges that are running, by siren position. They end if the server stops.
const siegesRunning = {}

function siegeBest(server, player) {
  return server.persistentData.getInt('tnw_siege_' + player.uuid)
}

function siegeRemember(siege, running) {
  const data = siege.server.persistentData
  const saved = data.getCompound('tnw_siege_bars')
  const name = siege.bar.substring(4) // without "tnw:"
  if (running) saved.putBoolean(name, true)
  else saved.remove(name)
  data.put('tnw_siege_bars', saved)
}

function siegePlayers(siege) {
  return siege.level.getPlayers().filter(p => {
    if (!p.isAlive() || p.isSpectator()) return false
    const dx = p.x - siege.x, dz = p.z - siege.z
    return dx * dx + dz * dz < SIEGE_RANGE * SIEGE_RANGE
  })
}

function siegeWaves(level) {
  return 3 + Math.floor(level / 4)
}

function siegeTell(siege, text) {
  siegePlayers(siege).forEach(p => p.tell(Text.of(text)))
}

function siegeBar(siege, name, value, max) {
  const run = c => siege.server.runCommandSilent('bossbar set ' + siege.bar + ' ' + c)
  run('name ' + JSON.stringify({ text: name, color: 'red' }))
  run('max ' + Math.max(1, max))
  run('value ' + Math.max(0, value))
  const names = siegePlayers(siege).map(p => p.username)
  names.forEach(n => { if (siege.shown.indexOf(n) < 0) siege.shown.push(n) })
  // A selector cannot name several players, so the bar goes to everyone in range.
  siege.server.runCommandSilent('execute in ' + siege.level.dimension + ' positioned ' + siege.x + ' ' + siege.y + ' ' + siege.z +
    ' run bossbar set ' + siege.bar + ' players @a[distance=..' + (SIEGE_RANGE + 32) + ']')
}

function siegePick(level) {
  const pool = SIEGE_MOBS.filter(m => level >= m.from)
  let roll = Math.random() * pool.reduce((sum, m) => sum + m.weight, 0)
  for (let i = 0; i < pool.length; i++) {
    roll -= pool[i].weight
    if (roll < 0) return pool[i].id
  }
  return pool[0].id
}

// A dry spot on the surface, 22 to 32 blocks from the siren, or null.
function siegeSpot(siege) {
  const angle = Math.random() * 6.2832 // Math.PI does not exist in KubeJS
  const far = 22 + Math.random() * 10
  const x = Math.floor(siege.x + Math.cos(angle) * far)
  const z = Math.floor(siege.z + Math.sin(angle) * far)
  const y = siege.level.getHeight('motion_blocking_no_leaves', x, z)
  if (Math.abs(y - siege.y) > 24) return null
  const floor = siege.level.getBlock(x, y - 1, z)
  if (floor.id == 'minecraft:water' || floor.id == 'minecraft:lava') return null
  return { x: x + 0.5, y: y, z: z + 0.5 }
}

function siegeSpawn(siege, id) {
  for (let i = 0; i < 12; i++) {
    let spot = siegeSpot(siege)
    if (!spot) continue
    let mob = siege.level.createEntity(id)
    mob.setPosition(spot.x, spot.y, spot.z)
    mob.tags.add('tnw_siege')
    mob.setPersistenceRequired()
    mob.setAttributeBaseValue('minecraft:generic.follow_range', 64)
    // The two mutants of the last wave are tough enough as they are.
    const health = mob.maxHealth * (id.startsWith('mutantmonsters:mutant') ? 1 : 1 + (siege.rank - 1) * 0.05)
    mob.setAttributeBaseValue('minecraft:generic.max_health', health)
    mob.health = health
    if (id == 'minecraft:stray') mob.setItemSlot('mainhand', 'minecraft:bow')
    mob.spawn()
    siege.mobs.push(mob)
    return
  }
}

function siegeWave(siege) {
  siege.wave++
  siege.time = 0
  const people = Math.max(1, siegePlayers(siege).length)
  const count = Math.min(40, Math.round((4 + siege.rank + siege.wave) * (1 + (people - 1) * 0.5)))
  for (let i = 0; i < count; i++) siegeSpawn(siege, siegePick(siege.rank))
  if (siege.wave == siegeWaves(siege.rank)) {
    if (siege.rank >= 7) siegeSpawn(siege, 'mutantmonsters:mutant_skeleton')
    if (siege.rank >= SIEGE_TOP) siegeSpawn(siege, 'mutantmonsters:mutant_enderman')
  }
  siege.total = siege.mobs.length
  if (siege.total == 0) {
    siegeTell(siege, '§7Nothing can reach this place. Put the Siren on open ground.')
    siegeEnd(siege, false)
    return
  }
  siege.level.playSound(null, siege.x, siege.y, siege.z, 'minecraft:event.raid.horn', 'hostile', 64, 1)
}

function siegeEnd(siege, won) {
  delete siegesRunning[siege.key]
  siege.server.runCommandSilent('bossbar remove ' + siege.bar)
  siegeRemember(siege, false)
  siege.mobs.forEach(m => { if (m.isAlive()) m.discard() })
  if (!won) {
    siege.level.getPlayers().forEach(p => {
      if (siege.shown.indexOf(p.username) >= 0) p.tell(Text.of('§cThe siege is lost. The dead go quiet, for now.'))
    })
    return
  }
  siegePlayers(siege).forEach(p => {
    const best = siegeBest(siege.server, p)
    p.give(Item.of('kubejs:supply_token', 2 + siege.rank))
    p.tell(Text.of('§aLevel ' + siege.rank + ' survived. §7You earned ' + (2 + siege.rank) + ' Supply Tokens.'))
    if (siege.rank > best) siege.server.persistentData.putInt('tnw_siege_' + p.uuid, siege.rank)
    for (let level in SIEGE_MEDALS) {
      if (siege.rank >= level && best < level) p.give(SIEGE_MEDALS[level])
    }
  })
  siege.level.playSound(null, siege.x, siege.y, siege.z, 'minecraft:ui.toast.challenge_complete', 'players', 4, 1)
}

function siegeSecond(siege) {
  // The siren can be blown up as well as broken.
  if (siege.level.getBlock(siege.x, siege.y, siege.z).id != 'kubejs:siren') return siegeEnd(siege, false)
  if (siegePlayers(siege).length == 0) {
    siege.empty++
    if (siege.empty >= SIEGE_GRACE) return siegeEnd(siege, false)
    siege.level.getPlayers().forEach(p => {
      if (siege.shown.indexOf(p.username) >= 0 && p.isAlive()) {
        p.displayClientMessage(Text.of('§cGet back to the Siren! ' + (SIEGE_GRACE - siege.empty) + ' s'), true)
      }
    })
    return
  }
  siege.empty = 0
  siege.time++
  const last = siegeWaves(siege.rank)
  const title = 'Siege level ' + siege.rank + ': '

  if (siege.pause > 0) {
    siege.pause--
    siegeBar(siege, title + 'wave ' + (siege.wave + 1) + ' of ' + last + ' in ' + siege.pause + ' s', siege.pause, SIEGE_BREAK)
    if (siege.pause == 0) siegeWave(siege)
    return
  }

  siege.mobs = siege.mobs.filter(m => m.isAlive() && !m.isRemoved())
  const left = siege.mobs.length
  siegeBar(siege, title + 'wave ' + siege.wave + ' of ' + last + ', ' + left + ' left', left, siege.total)

  const nearest = siegePlayers(siege)
  siege.mobs.forEach(m => {
    // Show where the last few are, so nobody has to search for them.
    if (left <= 3 || siege.time > 90) m.setGlowing(true)
    // A mob that wanders or teleports away comes back, so it cannot lead players off.
    const dx = m.x - siege.x, dz = m.z - siege.z
    if (dx * dx + dz * dz > SIEGE_LEASH * SIEGE_LEASH) {
      const spot = siegeSpot(siege)
      if (spot) m.teleportTo(spot.x, spot.y, spot.z)
    }
    if (!m.target) m.setTarget(nearest[Math.floor(Math.random() * nearest.length)])
  })

  if (left == 0) {
    if (siege.wave >= last) siegeEnd(siege, true)
    else siege.pause = SIEGE_BREAK
  } else if (siege.wave < last && siege.time >= SIEGE_WAVE_LIMIT) {
    siegeWave(siege)
  } else if (siege.wave >= last && siege.time >= SIEGE_LAST_LIMIT) {
    siegeEnd(siege, false)
  }
}

ServerEvents.tick(event => {
  if (event.server.tickCount % 20 != 0) return
  Object.keys(siegesRunning).forEach(key => siegeSecond(siegesRunning[key]))
})

BlockEvents.rightClicked('kubejs:siren', event => {
  const { block, player, level, server } = event
  if (String(event.hand) != 'MAIN_HAND') return
  const say = text => player.tell(Text.of(text))
  if (String(level.dimension) != 'minecraft:overworld') return say('§7Nothing here would hear it.')
  if (!level.canSeeSky(block.pos.above())) return say('§7The Siren needs open sky above it.')
  if (!level.isNight()) return say('§7The dead only come at night. Try again after dark.')
  if (Object.keys(siegesRunning).some(k => {
    const s = siegesRunning[k]
    return Math.abs(s.x - block.x) < SIEGE_RANGE * 2 && Math.abs(s.z - block.z) < SIEGE_RANGE * 2
  })) return say('§cThey are already coming.')

  // Sneaking repeats the best level instead of trying the next one.
  const best = siegeBest(server, player)
  const rank = Math.max(1, Math.min(SIEGE_TOP, player.isCrouching() ? best : best + 1))
  const key = block.x + '_' + block.y + '_' + block.z
  const siege = {
    key: key, bar: 'tnw:siege_' + key.replace(/-/g, 'm'), server: server, level: level,
    x: block.x, y: block.y, z: block.z, rank: rank, wave: 0, time: 0, pause: SIEGE_BREAK,
    empty: 0, total: 0, mobs: [], shown: []
  }
  siegesRunning[key] = siege
  siegeRemember(siege, true)
  server.runCommandSilent('bossbar add ' + siege.bar + ' "Siege"')
  server.runCommandSilent('bossbar set ' + siege.bar + ' color red')
  siegeTell(siege, '§cThe Siren wails. Level ' + rank + ', ' + siegeWaves(rank) + ' waves. Stay close to it.')
  level.playSound(null, block.x, block.y, block.z, 'minecraft:event.raid.horn', 'hostile', 64, 0.7)
})

// Breaking the Siren stops the siege, without a reward.
BlockEvents.broken('kubejs:siren', event => {
  const b = event.block
  const siege = siegesRunning[b.x + '_' + b.y + '_' + b.z]
  if (siege) siegeEnd(siege, false)
})

// If the server stopped during a siege, its mobs load again with no siege. Remove them.
EntityEvents.spawned(event => {
  if (event.entity.tags.contains('tnw_siege') && Object.keys(siegesRunning).length == 0) event.cancel()
})

// The bar at the top is saved with the world, so remove any that were left over.
// Sieges in progress are remembered in the world by the name of their bar.
ServerEvents.loaded(event => {
  const saved = event.server.persistentData.getCompound('tnw_siege_bars')
  saved.allKeys.forEach(bar => event.server.runCommandSilent('bossbar remove tnw:' + bar))
  event.server.persistentData.remove('tnw_siege_bars')
})

// Siege mobs drop nothing, so a Siren cannot be used as a mob farm.
EntityEvents.drops(event => {
  if (event.entity.tags.contains('tnw_siege')) event.cancel()
})

ServerEvents.recipes(event => {
  event.shaped('kubejs:siren', [
    'IBI',
    'RNR',
    'SSS'
  ], {
    I: 'minecraft:iron_block',
    B: 'minecraft:bell',
    R: 'minecraft:redstone_block',
    N: 'minecraft:note_block',
    S: 'minecraft:smooth_stone'
  }).id('tnw:siren')
})
