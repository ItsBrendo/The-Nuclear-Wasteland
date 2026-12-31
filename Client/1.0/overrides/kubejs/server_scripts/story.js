// The story: Wren's radio, the tapes, Hale and Wren.
// Wren's lines for each quest are in story_lines.js.
// Every tape has one big line, shown on the screen after the chat lines. A player
// who reads nothing else should still get the story from those lines.
const RADIO_NAME = '§b[Wren]§r '
const LINE_TICKS = 70

const TAPES = {
  1: { gives: ['kubejs:tape_1'], big: 'There was no warning.', lines: [
    '"Ten past four. Every screen just went white, all at once."',
    '"I was listening on every channel."'] },
  2: { gives: ['kubejs:tape_2', 'kubejs:launch_key'], big: 'Nobody attacked us.', lines: [
    '"This is Hale. They keep asking me who dropped the bombs."',
    '"They were ours. I turned the key."'] },
  3: { gives: ['kubejs:tape_3'], big: 'The mine opened a door.', lines: [
    '"They dug into a city. There is a door down there, and the dark is coming out."',
    '"Fire on the mine. Burn it shut."'] },
  4: { gives: ['kubejs:tape_4'], big: 'You told them to stop.', lines: [
    '"The foreman says stop digging." - "Head office says one more metre."',
    '§7[The drills start. Somebody shouts your name.]'] },
  5: { gives: ['kubejs:tape_5'], big: 'Wren is waiting for you.', lines: [
    '"I wanted to say hello to your face, but the air is running out."',
    '"I\'m going ahead to light a fire. Bring something that grows."'] }
}

const WREN_LINES = [
  'Oh. You\'re shorter than your voice.',
  'I haven\'t seen a person in nine hundred days.',
  'Here. The camera had one picture left.'
]
const WREN_AGAIN = [
  'The wheat came up. I keep going outside to check that it\'s still there.',
  'It\'s ten past four somewhere.',
  'Sit down. The fire\'s warm and nobody is chasing you.',
  'I can see for miles here. No fog.'
]

const RADIO_SOUND = 'minecraft:block.note_block.bit'
const TAPE_SOUND = 'minecraft:block.note_block.hat'
const WREN_SOUND = 'minecraft:block.amethyst_block.chime'

// When the voice this player is hearing will finish, in server ticks. The tick
// count starts again with the server, so a time far ahead is an old one.
function voiceEnd(player) {
  const now = player.server.tickCount
  const end = player.persistentData.getLong('tnw_voice_end')
  return end > now && end - now < 2400 ? end : now
}

// The count starts again with the server, so what is left from before would hold every
// voice back for up to two minutes.
PlayerEvents.loggedIn(event => {
  event.player.persistentData.remove('tnw_voice_end')
})

function talking(player) {
  return voiceEnd(player) > player.server.tickCount
}

// Plays the lines in chat, then the big line on the screen. A tape and the radio
// message that answers it often start together, so the second waits for the first.
function play(player, prefix, lines, sound, big) {
  const server = player.server
  const uuid = player.uuid
  const wait = voiceEnd(player) - server.tickCount
  const length = (lines.length + (big ? 1 : 0)) * LINE_TICKS
  player.persistentData.putLong('tnw_voice_end', server.tickCount + wait + length)
  lines.forEach((line, i) => {
    server.scheduleInTicks(1 + wait + i * LINE_TICKS, () => {
      const target = server.playerList.getPlayer(uuid)
      if (!target) return
      target.tell(Text.of(prefix + line))
      target.playNotifySound(sound, 'voice', 0.6, 0.8 + (i % 3) * 0.1)
    })
  })
  if (big) {
    server.scheduleInTicks(1 + wait + lines.length * LINE_TICKS, () => {
      const target = server.playerList.getPlayer(uuid)
      if (target) showBig(target, big)
    })
  }
}

// The subtitle is used because the title is so large that a sentence runs off the screen.
function showBig(player, text) {
  const name = player.username
  const run = command => player.server.runCommandSilent('title ' + name + ' ' + command)
  run('times 10 90 20')
  run('subtitle ' + JSON.stringify({ text: text, color: 'gold' }))
  run('title {"text":" "}')
  player.tell(Text.of('§6' + text))
  player.playNotifySound('minecraft:block.bell.use', 'voice', 0.5, 0.6)
}

function has(player, id) {
  return player.inventory.count(id) > 0
}

// Two clicks in a row must not count twice.
function busy(player, key, ticks) {
  const now = player.server.tickCount
  const until = player.persistentData.getLong('tnw_busy_' + key)
  if (until > now && until - now <= ticks) return true
  player.persistentData.putLong('tnw_busy_' + key, now + ticks)
  return false
}

FTBQuestsEvents.completed(event => {
  const id = String(event.object.codeString)
  const lines = global.tnwRadioLines[id]
  if (!lines) return
  event.onlineMembers.forEach(player => {
    player.persistentData.putString('tnw_last_radio', id)
    play(player, RADIO_NAME, lines, RADIO_SOUND)
  })
})

ItemEvents.rightClicked('kubejs:field_radio', event => {
  const player = event.player
  // Sneaking asks for the forecast instead: radio_forecast.js
  if (player.crouching || talking(player)) return
  const lines = global.tnwRadioLines[String(player.persistentData.getString('tnw_last_radio'))]
  if (lines) play(player, RADIO_NAME, lines, RADIO_SOUND)
  else player.tell(Text.of('§7Static. Something is under it, but it is too far away.'))
})

for (let n in TAPES) {
  // Copied inside the loop: every handler would otherwise see the last n.
  let tape = TAPES[n], key = 'tape_' + n
  BlockEvents.rightClicked('kubejs:tape_deck_' + n, event => {
    if (String(event.hand) != 'MAIN_HAND') return
    tape.gives.forEach(id => { if (!has(event.player, id)) event.player.give(id) })
    event.player.swing()
    // Wren may still be talking, so the tape waits its turn instead of being lost.
    if (!busy(event.player, key, 200)) play(event.player, '', tape.lines, TAPE_SOUND, tape.big)
  })
  ItemEvents.rightClicked('kubejs:tape_' + n, event => {
    if (!talking(event.player)) play(event.player, '', tape.lines, TAPE_SOUND, tape.big)
  })
}

// Every hit from the mod's boss adds a fifth of the dose where symptoms start, so
// a few hits leave the player blind and too weak to hurt him. In the fight with
// Hale, a hit adds a quarter of that.
const StoryRadiation = Java.loadClass('igentuman.nc.radiation.data.PlayerRadiationProvider')

function dose(player) {
  return player.getCapability(StoryRadiation.PLAYER_RADIATION).orElse(null)
}

function haleIsNear(entity) {
  const box = AABB.of(entity.x - 40, entity.y - 40, entity.z - 40, entity.x + 40, entity.y + 40, entity.z + 40)
  return entity.level.getEntitiesWithin(box).filter(e => e.persistentData.getBoolean('tnw_hale')).length > 0
}

EntityEvents.hurt('minecraft:player', event => {
  const attacker = event.source.actual
  if (!attacker || !String(attacker.type).startsWith('nuclearcraft:feral_ghoul') || !haleIsNear(event.entity)) return
  const radiation = dose(event.entity)
  if (!radiation) return
  // The mod adds the dose just after this event, so correct it on the next tick.
  const before = radiation.getRadiation()
  event.server.scheduleInTicks(1, () => {
    const added = radiation.getRadiation() - before
    if (added > 0) radiation.setRadiation(before + Math.floor(added / 4))
  })
})

// Turning the key calls Hale to the blast deck. It works again after he
// is gone, so every team can fight him, but only once every 20 minutes.
const HALE_WAIT = 24000

// The silo can be found by accident. In a playtest with friends Hale was dead after
// 1 h 43, without the suit that the quests ask for, so the console checks for one.
function wearsSuit(player) {
  return [player.headArmorItem, player.chestArmorItem, player.legsArmorItem, player.feetArmorItem].every(stack => /hazmat|hev_|mekasuit/.test(String(stack.id)))
}

function isNear(player, spot) {
  const x = player.x - spot.x, y = player.y - spot.y, z = player.z - spot.z
  return x * x + y * y + z * z < 64 * 64
}

// The deck is 20 blocks from the console and 10 down. The silo can be turned any
// way when it generates, so look in all four directions for its magma centre.
function findDeck(level, block) {
  for (let [dx, dz] of [[-20, 0], [20, 0], [0, -20], [0, 20]]) {
    let x = block.x + dx, y = block.y - 10, z = block.z + dz, magma = 0
    for (let i = -1; i <= 1; i++) {
      for (let k = -1; k <= 1; k++) {
        if (level.getBlock(x + i, y, z + k).id == 'minecraft:magma_block') magma++
      }
    }
    if (magma >= 5) return { x: x, y: y, z: z }
  }
  return null
}

BlockEvents.rightClicked('kubejs:launch_console', event => {
  const { player, block, level, server } = event
  if (String(event.hand) != 'MAIN_HAND' || busy(player, 'console', 20)) return
  if (event.item.id != 'kubejs:launch_key') {
    player.tell(Text.of('§7Two keyholes. One key is still in it, turned to FIRE. You need the Launch Key.'))
    return
  }
  if (!player.creative && !wearsSuit(player)) {
    player.tell(Text.of('§7The key turns halfway and stops. A red light blinks: §cNO PROTECTIVE SUIT.§7 It only works for someone in a full radiation suit.'))
    return
  }
  const deck = findDeck(level, block)
  if (!deck) {
    player.tell(Text.of('§7The board lights up, but nothing is connected to it.'))
    return
  }
  const x = deck.x, y = deck.y, z = deck.z
  const near = level.getEntitiesWithin(AABB.of(x - 48, y - 16, z - 48, x + 48, y + 48, z + 48))
  if (near.filter(e => String(e.type) == 'nuclearcraft:feral_ghoul_boss').length > 0) {
    player.tell(Text.of('§cHe is already here.'))
    return
  }
  const key = 'tnw_hale_' + block.x + '_' + block.z
  const now = level.time
  const last = server.persistentData.getLong(key)
  if (last > 0 && now - last < HALE_WAIT) {
    player.tell(Text.of('§7The board is dark. It needs about ' + Math.ceil((HALE_WAIT - (now - last)) / 1200) + ' more minutes.'))
    return
  }
  server.persistentData.putLong(key, now)
  level.playSound(null, block.x, block.y, block.z, 'minecraft:block.beacon.deactivate', 'blocks', 2, 0.6)
  const hale = level.createEntity('nuclearcraft:feral_ghoul_boss')
  hale.setPosition(x + 0.5, y + 1, z + 0.5)
  hale.customName = Text.of('Hale').red()
  hale.customNameVisible = true
  hale.setPersistenceRequired()
  // Softer than the mod's own boss (250 health, 20 armour, 20 damage), so a
  // player in diamond wins a hard fight and one in iron has to be careful.
  hale.setAttributeBaseValue('minecraft:generic.max_health', 120)
  hale.setAttributeBaseValue('minecraft:generic.armor', 10)
  hale.setAttributeBaseValue('minecraft:generic.attack_damage', 10)
  hale.health = 120
  hale.persistentData.putBoolean('tnw_hale', true)
  // His own drops include Californium and Xenorium, which make the whole silo
  // deadly for good. The mod's boss still drops them everywhere else.
  hale.mergeNbt({ DeathLootTable: 'tnw:entities/overseer_hale' })
  hale.spawn()
  for (let i = 0; i < 2; i++) {
    let ghoul = level.createEntity('nuclearcraft:feral_ghoul')
    ghoul.setPosition(x + 0.5 + (i ? -5 : 5), y + 1, z + 5.5)
    ghoul.spawn()
  }
  level.getPlayers().forEach(p => {
    if (isNear(p, block)) {
      p.tell(Text.of('§4[Hale]§r "You\'re late, foreman. I kept your key warm."'))
    }
  })
})

// Dying must not wear him down: he gets a third of his health back for every player
// he outlives, and all of it when nobody is left standing near him.
EntityEvents.death('minecraft:player', event => {
  const { entity, level } = event
  const hale = level.getEntitiesWithin(AABB.of(entity.x - 48, entity.y - 32, entity.z - 48, entity.x + 48, entity.y + 32, entity.z + 48)).filter(e => String(e.type) == 'nuclearcraft:feral_ghoul_boss' && e.persistentData.getBoolean('tnw_hale') && e.alive)[0]
  if (!hale) return
  const others = level.players.filter(p => String(p.uuid) != String(entity.uuid) && p.alive && !p.spectator && !p.creative && isNear(p, hale))
  hale.health = others.length > 0 ? Math.min(hale.maxHealth, hale.health + hale.maxHealth / 3) : hale.maxHealth
  level.players.forEach(p => {
    if (isNear(p, hale)) p.tell(Text.of('§7Hale stands up straighter. His wounds are closing.'))
  })
})

EntityEvents.death('nuclearcraft:feral_ghoul_boss', event => {
  if (!event.entity.persistentData.getBoolean('tnw_hale')) return
  const { entity, level } = event
  level.getPlayers().forEach(p => {
    if (isNear(p, entity)) {
      p.tell(Text.of('§4[Hale]§r "Relieved... of duty. Thank you."'))
      if (!has(p, 'kubejs:personnel_file')) p.give('kubejs:personnel_file')
      if (!has(p, 'kubejs:guidance_computer')) haleComputer(p)
    }
  })
})

// Rockets need it, so nobody leaves before the story lets them. Anyone who beat him before
// the workbench asked for it gets one too (everything.js).
function haleComputer(player) {
  player.give('kubejs:guidance_computer')
  fieldDone(player, 'guidance')
  player.tell(Text.of('§6The guidance computer of the last rocket. A NASA Workbench needs one.'))
}

function talkToWren(player, home) {
  const offer = player.persistentData.getInt('tnw_land_offer')
  if (player.persistentData.getBoolean('tnw_met_wren') && has(player, 'kubejs:wren_photo')) {
    if (talking(player)) return
    // Asked once, by radio, and here again for whoever said no or missed it (living_land.js).
    if (offer == 1 || offer == 2) return landAsk(player)
    let lines = home ? WREN_HOME : WREN_AGAIN
    let line = lines[Math.floor(Math.random() * lines.length)]
    play(player, RADIO_NAME, [line], WREN_SOUND)
    return
  }
  player.persistentData.putBoolean('tnw_met_wren', true)
  play(player, RADIO_NAME, WREN_LINES, WREN_SOUND)
  player.give('kubejs:wren_photo')
}

ItemEvents.entityInteracted(event => {
  if (!event.target.tags.contains('tnw_wren')) return
  if (String(event.hand) == 'MAIN_HAND') talkToWren(event.player, event.target.tags.contains('tnw_wren_home'))
  // cancel() ends the handler, so it comes last. It keeps the trade screen shut.
  event.cancel()
})

EntityEvents.hurt('minecraft:villager', event => {
  if (event.entity.tags.contains('tnw_wren')) event.cancel()
})

ServerEvents.recipes(event => {
  event.shaped('kubejs:field_radio', [
    'C  ',
    'IRI',
    'IQI'
  ], {
    C: 'minecraft:copper_ingot',
    I: 'minecraft:iron_ingot',
    R: 'minecraft:redstone',
    Q: 'minecraft:quartz'
  }).id('tnw:field_radio')

  // Without this, somebody who knows the mod could build a rocket and skip the story.
  event.remove({ id: 'ad_astra:nasa_workbench' })
  event.shaped('ad_astra:nasa_workbench', [
    '|G|',
    'TCT',
    '#B#'
  ], {
    '|': '#ad_astra:iron_rods',
    G: 'kubejs:guidance_computer',
    T: 'minecraft:redstone_torch',
    C: 'minecraft:crafting_table',
    '#': '#ad_astra:steel_plates',
    B: '#ad_astra:steel_blocks'
  }).id('tnw:nasa_workbench')
})
