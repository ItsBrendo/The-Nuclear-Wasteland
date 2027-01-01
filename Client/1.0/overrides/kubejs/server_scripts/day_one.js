// priority: 100
// Loads before the scripts that add to HINTS. Without this the order depends on the disk.
// First-day help: tells each player about a danger the first time they meet it,
// and lets the first gathering quest take any kind of log.
const HINT_NAME = '§e[Survival]§r '

// A third of the dose that kills. Weakness starts here.
const DOSE_WEAK = 110000000

const FTBTeams = Java.loadClass('dev.ftb.mods.ftbteams.api.FTBTeamsAPI')

const HintRadiation = Java.loadClass('igentuman.nc.radiation.data.PlayerRadiationProvider')

const HINTS = {
  wake: ['The tunnel came down behind you, and the way out is blocked. Dig up through the loose dirt next to the WAY OUT sign. Your hands are enough.'],
  mine: ['You are back in the mine, and the way out has caved in again. The dead cannot get in here, so at night it is safest to wait for daylight.',
    'Your things are safe in your body until you fetch them.'],
  book: [
    'New here? Open your inventory and click the book button at the top left. That is the quest book.',
    'Your first reward is already waiting in it: torches and food.'
  ],
  party: ['Playing with friends? Open your inventory and click the coloured people at the top left to make a party. Quests then count for everyone in it, and each of you gets the rewards.'],
  rain: ['The rain is acid. Without armour it kills in about 90 seconds. Get under a roof, or dig into the ground and cover the hole with dirt or stone. Thin salt lets the acid through.',
    'It also eats wood and wool that stand in the open, a block at a time. Patch your roof after a storm, or build it from cobblestone.'],
  siren: ['That siren means acid rain in 30 seconds. Drop everything and get under a roof, or dig in and cover the hole with dirt or stone, not salt.'],
  fog: ['This is the black fog. It lifts after about six minutes, and nobody can sleep until it does.',
    'Get inside and light it up. If you are caught outside, stay together and listen: you will hear them before you see them.'],
  hot: ['Hear that ticking? It is your radiation badge. The faster it ticks, the closer you are to something hot.',
    'Be quick or stay out. A hazmat suit slows the dose, and RadAway takes it off again.'],
  water: ['The water is poisoned. Get out of it, and boil it in a wooden bucket over a campfire before you drink.'],
  dig: ['Watch your step down here. The red pools are blood, and they kill in seconds. Put a block on top before you walk past.'],
  crowd: ['Most of the dead hide underground. Dig your own narrow tunnel, light it and block it behind you. Open caves are full.'],
  dusk: ['It is getting dark. The first night is quiet, but the ones after it are not. Close every gap in your shelter tonight.'],
  lost: ['You are back with nothing, and it is dark. Do not fight. Run from the dead, dig straight down four blocks and cover your head.',
    'Your things are safe in your body until you fetch them. Go in daylight, with a new pickaxe and food.'],
  dose: ['The fog is getting to you. Weakness is close, and after about 90 minutes without protection the poison does not stop.',
    'Raw meat, golden food and Vegemite on Toast take a little off the dose. RadAway takes off a lot.']
}

function inParty(player) {
  const team = FTBTeams.api().getManager().getTeamForPlayerID(player.uuid)
  return team.isPresent() && team.get().isPartyTeam()
}

function hint(player, key) {
  const flag = 'tnw_hint_' + key
  if (player.persistentData.getBoolean(flag)) return false
  player.persistentData.putBoolean(flag, true)
  HINTS[key].forEach(line => player.tell(Text.of(HINT_NAME + line)))
  player.playNotifySound('minecraft:block.note_block.pling', 'master', 0.5, 1.2)
  return true
}

PlayerEvents.tick(event => {
  const { player, level } = event
  if (player.age % 20 != 0 || player.creative || player.spectator) return
  if (String(level.dimension) != 'minecraft:overworld') return
  // Still in the mine where the game starts (see mine_start.js).
  if (player.persistentData.getBoolean('tnw_in_mine')) return
  // Wait for the world to finish loading, or the first message scrolls away unread.
  // After the mine, let the player look around first.
  // The age starts again at every login, so a time ahead of it is an old one.
  const outAt = player.persistentData.getInt('tnw_out_at')
  if (player.age >= 400 && (player.age < outAt || player.age - outAt >= 160)) hint(player, 'book')
  if (player.age >= 800 && player.server.playerCount > 1 && !player.persistentData.getBoolean('tnw_hint_party') && !inParty(player)) {
    hint(player, 'party')
  }

  const time = level.dayTime()
  const pos = player.blockPosition()
  if (player.isInWater()) hint(player, 'water')
  if (level.isRainingAt(pos.above()) && landHere(player) === null) hint(player, 'rain')
  if (!level.canSeeSky(pos)) {
    if (player.y < 62) hint(player, 'dig')
    // The crowds only spawn below this height.
    if (player.y < 49) hint(player, 'crowd')
  }
  if (time % 24000 > 11500 && time % 24000 < 14000) hint(player, 'dusk')
  if (!player.persistentData.getBoolean('tnw_hint_dose')) {
    const radiation = player.getCapability(HintRadiation.PLAYER_RADIATION).orElse(null)
    if (radiation && radiation.getRadiation() > DOSE_WEAK * 0.8) hint(player, 'dose')
  }
})

// "Ashes and Echoes": 8 logs of any kind, because the nearest trees are often not dead ones.
FTBQuestsEvents.customTask('7CEE4143EBA2FFFD', event => {
  event.maxProgress = 8
  event.checkTimer = 20
  event.check = (task, player) => {
    const logs = player.inventory.count('#minecraft:logs')
    if (logs > task.progress) task.progress = Math.min(logs, 8)
  }
})
