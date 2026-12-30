// Mutations: a heavy dose changes you for good. Every change helps with one thing and
// costs another.
// Prototype, not part of 1.0. Delete this file to take it out: the effects are given
// again every few seconds and never saved, so they are gone within 15 seconds. Only
// the names of a player's mutations stay in the save, and nothing reads them.

// The dose that changes you. Weakness starts at 110,000,000, poison at 220,000,000
// and 500,000,000 kills, so this is already a bad place to be.
const MUT_DOSE = 250000000
// The dose has to fall below this before you can change again.
const MUT_CALM = 110000000
const MUT_MOST = 2

const MUTATIONS = {
  night_eyes: { name: 'Night Eyes', good: 'You see in the dark.', bad: 'Daylight makes you hit weaker.' },
  thick_hide: { name: 'Thick Hide', good: 'Your skin is armour (+4).', bad: 'You are slower (-12% speed).' },
  hollow_bones: { name: 'Hollow Bones', good: 'You jump higher and fall softly.', bad: 'You lose two hearts.' },
  ghoul_stomach: { name: 'Ghoul Stomach', good: 'Rotten flesh feeds you like steak.', bad: 'Other food gives you half as much.' },
  // Only through ghoul.js, never by chance.
  ghoul: { name: 'Ghoul', good: 'The dead ignore you, and radiation cannot hurt you.', bad: 'Daylight burns without a helmet, people fear you, food is worth half.', last: true }
}

const MutRadiation = Java.loadClass('igentuman.nc.radiation.data.PlayerRadiationProvider')

function mutList(player) {
  const saved = String(player.persistentData.getString('tnw_mutations'))
  return saved == '' ? [] : saved.split(',')
}

function mutHas(player, id) {
  return mutList(player).indexOf(id) >= 0
}

function mutGive(player, id) {
  const all = mutList(player)
  if (all.indexOf(id) >= 0) return
  all.push(id)
  player.persistentData.putString('tnw_mutations', all.join(','))
  const change = MUTATIONS[id], name = player.username
  const run = command => player.server.runCommandSilent('title ' + name + ' ' + command)
  run('times 10 90 20')
  run('subtitle ' + JSON.stringify({ text: 'Something in you has changed.', color: 'green' }))
  run('title {"text":" "}')
  player.tell(Text.of('§2☢ Mutation: §a' + change.name))
  player.tell(Text.of('§a  + ' + change.good))
  player.tell(Text.of('§c  - ' + change.bad))
  player.playNotifySound('minecraft:entity.zombie_villager.converted', 'players', 0.7, 0.7)
  player.server.runCommandSilent('execute at ' + name + ' run particle nuclearcraft:radiation ~ ~1 ~ 0.4 0.8 0.4 0.02 60')
}

function mutRoll(player) {
  const free = Object.keys(MUTATIONS).filter(id => !mutHas(player, id) && !MUTATIONS[id].last)
  if (free.length > 0) mutGive(player, free[Math.floor(Math.random() * free.length)])
}

function mutClear(player) {
  player.persistentData.remove('tnw_mutations')
  player.persistentData.remove('tnw_mutating')
  player.removeEffect('minecraft:night_vision')
}

// Only for as long as the player is online. The game does not save this kind.
function mutAttribute(player, attribute, id, amount, kind) {
  player.modifyAttribute(attribute, 'tnw_mut_' + id, amount, kind)
}

function mutDose(player) {
  const radiation = player.getCapability(MutRadiation.PLAYER_RADIATION).orElse(null)
  if (!radiation) return
  const dose = radiation.getRadiation(), data = player.persistentData
  if (dose < MUT_CALM) data.remove('tnw_mutating')
  if (dose < MUT_DOSE || data.getBoolean('tnw_mutating') || mutList(player).length >= MUT_MOST) return
  data.putBoolean('tnw_mutating', true)
  mutRoll(player)
}

function mutApply(player) {
  const all = mutList(player)
  const thick = all.indexOf('thick_hide') >= 0, bones = all.indexOf('hollow_bones') >= 0
  mutAttribute(player, 'minecraft:generic.armor', 'armor', thick ? 4 : 0, 'addition')
  mutAttribute(player, 'minecraft:generic.movement_speed', 'speed', thick ? -0.12 : 0, 'multiply_total')
  mutAttribute(player, 'minecraft:generic.max_health', 'health', bones ? -4 : 0, 'addition')
  if (player.health > player.maxHealth) player.health = player.maxHealth
  if (bones) {
    player.potionEffects.add('minecraft:jump_boost', 60, 1, true, false)
    if (player.fallDistance > 2) player.potionEffects.add('minecraft:slow_falling', 30, 0, true, false)
  }
  if (all.indexOf('night_eyes') >= 0) mutEyes(player)
}

function mutEyes(player) {
  const level = player.level
  const time = level.dayTime() % 24000
  const glare = String(level.dimension) == 'minecraft:overworld' && time < 12000 && level.canSeeSky(player.blockPosition().above())
  if (glare) {
    player.removeEffect('minecraft:night_vision')
    player.potionEffects.add('minecraft:weakness', 60, 0, true, false)
  } else player.potionEffects.add('minecraft:night_vision', 300, 0, true, false)
}

PlayerEvents.tick(event => {
  const player = event.player
  if (player.age % 20 != 3 || !player.alive || player.spectator) return
  if (!player.creative) mutDose(player)
  mutApply(player)
})

ItemEvents.foodEaten(event => {
  const { player, item } = event
  if (!player || !player.isPlayer() || !mutHas(player, 'ghoul_stomach')) return
  const food = item.item.foodProperties
  if (!food) return
  const flesh = /rotten_flesh/.test(String(item.id))
  // Rotten flesh gives 4, steak 8. Other food loses half of what it gives.
  const change = flesh ? 4 : -Math.floor(food.nutrition / 2)
  // The meal itself is added around this event, so correct it on the next tick.
  player.server.scheduleInTicks(1, () => {
    const hunger = player.foodData
    hunger.foodLevel = Math.max(0, Math.min(20, hunger.foodLevel + change))
    if (!flesh) return
    hunger.setSaturation(Math.min(hunger.foodLevel, hunger.saturationLevel + 10))
    player.removeEffect('minecraft:hunger')
  })
})
