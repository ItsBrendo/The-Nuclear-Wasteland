// The 1.1 story: Wren's radio, the tapes, Overseer Hale and Wren.
// Wren's lines for each quest are in story_lines.js.
const RADIO_NAME = '§b[KESTREL]§r '
const LINE_TICKS = 70

const TAPES = {
  1: { gives: ['kubejs:tape_1'], lines: [
    '§7[Relay 4, day one. Wind. Somebody breathing.]',
    '"It\'s ten past four. Every screen just went white. All of them, all at once."',
    '"There was no warning on any channel. I was LISTENING. There was no warning."',
    '"This is Relay Four to anybody. This is Relay Four to anybody at all."'] },
  2: { gives: ['kubejs:tape_2', 'kubejs:launch_key'], lines: [
    '§7[Shelter 9, day two hundred and six. A man\'s voice, very tired.]',
    '"Overseer Hale. They still ask me who did it. I tell them we don\'t know yet."',
    '"The order was ours. The key was in my hand. Nobody attacked us."',
    '"I\'m locking the office behind me. The spare is in the desk. I should have thrown it down the shaft."'] },
  3: { gives: ['kubejs:tape_3'], lines: [
    '§7[Silo 17, the last night. A line printer. Two voices.]',
    '"Shaft 17 has gone through the roof of something. There\'s a city down there. There\'s a door in it, and it\'s open."',
    '"What came out?" - "Nothing came out, sir. The dark came out."',
    '"Protocol Ash is authorised. Burn it shut. All of it, and everything above it."'] },
  4: { gives: ['kubejs:tape_4'], lines: [
    '§7[Meridian, Shaft 17, night shift. Drills. A bad line.]',
    '"Foreman says stop. Foreman says the rock is humming and nobody digs another metre."',
    '"Head office says one more metre." - "The foreman says NO." - "Then head office will push the button from here."',
    '§7[The drills start again. Somebody shouts a name. It is your name.]'] },
  5: { gives: ['kubejs:tape_5'], lines: [
    '§7[Kestrel Station. A kettle. A chair being pushed in.]',
    '"Hello, you. I wanted to say this to your face, but the air gauge had other ideas."',
    '"Six bunks, and I slept in one. Every night I read the call signs, and one night you were there."',
    '"I\'m going on ahead to light the fire. Bring something that grows."'] }
}

const WREN_LINES = [
  '§b[Wren]§r Oh. You\'re shorter than your voice.',
  '§b[Wren]§r No, don\'t say anything. Let me look at you for a second. I haven\'t seen a person in nine hundred days.',
  '§b[Wren]§r Here. The camera had one picture left in it. So you remember it happened.'
]
const WREN_AGAIN = [
  '§b[Wren]§r The wheat came up. I keep going outside to check that it\'s still there.',
  '§b[Wren]§r It\'s ten past four somewhere. I still say the names. Is that strange?',
  '§b[Wren]§r Sit down. The fire\'s warm and nobody is chasing you.',
  '§b[Wren]§r I dreamed about the fog last night. Then I woke up and I could see for miles.'
]

function play(server, player, lines, prefix, sound) {
  const uuid = player.uuid
  lines.forEach((line, i) => {
    server.scheduleInTicks(1 + i * LINE_TICKS, () => {
      const target = server.playerList.getPlayer(uuid)
      if (!target) return
      target.tell(Text.of(prefix + line))
      target.playNotifySound(sound, 'voice', 0.6, 0.8 + (i % 3) * 0.1)
    })
  })
}

function has(player, id) {
  return player.inventory.count(id) > 0
}

// Two clicks in a row must not start the same recording twice.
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
    play(event.server, player, lines, RADIO_NAME, 'minecraft:block.note_block.bit')
  })
})

ItemEvents.rightClicked('kubejs:field_radio', event => {
  const player = event.player
  if (busy(player, 'radio', 60)) return
  const lines = global.tnwRadioLines[String(player.persistentData.getString('tnw_last_radio'))]
  if (lines) play(event.server, player, lines, RADIO_NAME, 'minecraft:block.note_block.bit')
  else player.tell(Text.of('§7Static. Something is under it, but it is too far away.'))
})

for (let n in TAPES) {
  let tape = TAPES[n]
  BlockEvents.rightClicked('kubejs:tape_deck_' + n, event => {
    if (String(event.hand) != 'MAIN_HAND' || busy(event.player, 'tape', 40)) return
    tape.gives.forEach(id => { if (!has(event.player, id)) event.player.give(id) })
    play(event.server, event.player, tape.lines, '', 'minecraft:block.note_block.hat')
    event.player.swing()
  })
  ItemEvents.rightClicked('kubejs:tape_' + n, event => {
    if (busy(event.player, 'tape', 40)) return
    play(event.server, event.player, tape.lines, '', 'minecraft:block.note_block.hat')
  })
}

// Turning the key calls Overseer Hale to the blast deck. It works again after he
// is gone, so every team can fight him, but only once every 20 minutes.
const HALE_WAIT = 24000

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
    player.tell(Text.of('§7Two keyholes. One of them still has a key in it, turned to FIRE.'))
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
  hale.customName = Text.of('Overseer Hale').red()
  hale.customNameVisible = true
  hale.setPersistenceRequired()
  // Softer than the mod's own boss (250 health, 20 armour, 20 damage), so a
  // player in iron or diamond can win a hard fight.
  hale.setAttributeBaseValue('minecraft:generic.max_health', 150)
  hale.setAttributeBaseValue('minecraft:generic.armor', 10)
  hale.setAttributeBaseValue('minecraft:generic.attack_damage', 10)
  hale.health = 150
  hale.persistentData.putBoolean('tnw_hale', true)
  // His own drops include Californium and Xenorium, which make the whole silo
  // deadly for good. The mod's boss still drops them everywhere else.
  hale.mergeNbt({ DeathLootTable: 'tnw:entities/overseer_hale' })
  hale.spawn()
  for (let i = 0; i < 4; i++) {
    let ghoul = level.createEntity('nuclearcraft:feral_ghoul')
    ghoul.setPosition(x + 0.5 + (i < 2 ? -5 : 5), y + 1, z + 0.5 + (i % 2 ? -5 : 5))
    ghoul.spawn()
  }
  level.getPlayers().forEach(p => {
    if (isNear(p, block)) {
      p.tell(Text.of('§4[Overseer Hale]§r "You\'re late, foreman. I have held this post for you since ten past four."'))
    }
  })
})

EntityEvents.death('nuclearcraft:feral_ghoul_boss', event => {
  if (!event.entity.persistentData.getBoolean('tnw_hale')) return
  const { entity, level } = event
  level.getPlayers().forEach(p => {
    if (isNear(p, entity)) {
      p.tell(Text.of('§4[Overseer Hale]§r "Relieved... of duty. Thank you."'))
      if (!has(p, 'kubejs:personnel_file')) p.give('kubejs:personnel_file')
    }
  })
})

function talkToWren(player) {
  if (busy(player, 'wren', 60)) return
  if (player.persistentData.getBoolean('tnw_met_wren') && has(player, 'kubejs:wren_photo')) {
    const line = WREN_AGAIN[Math.floor(Math.random() * WREN_AGAIN.length)]
    play(player.server, player, [line], '', 'minecraft:block.amethyst_block.chime')
    return
  }
  player.persistentData.putBoolean('tnw_met_wren', true)
  play(player.server, player, WREN_LINES, '', 'minecraft:block.amethyst_block.chime')
  player.give('kubejs:wren_photo')
}

ItemEvents.entityInteracted(event => {
  if (!event.target.tags.contains('tnw_wren')) return
  if (String(event.hand) == 'MAIN_HAND') talkToWren(event.player)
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
})
