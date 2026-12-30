// A card at every sunrise: which day it is, and what changes tonight.
// The nights themselves are set in config/incontrol (after_day_1, 2, 4 and 7).

// By day, as players count them: the first day is 1. Days without a line only show the number.
// Keep a line under 30 letters, or it runs off a small screen.
const DAY_LINES = {
  2: 'The dead come tonight.',
  3: 'More of them tonight.',
  5: 'New things walk tonight.',
  8: 'Tonight they all come.',
  10: 'Most did not get this far.',
  50: 'The fog knows your name.'
}
// The card only shows this long after sunrise, in ticks. A bed wakes you at 0.
const DAY_CARD_UNTIL = 1500

function dayCard(player, day) {
  const run = command => player.server.runCommandSilent('title ' + player.username + ' ' + command)
  run('times 15 60 25')
  run('subtitle ' + JSON.stringify({ text: DAY_LINES[day] || '', color: 'gray' }))
  run('title ' + JSON.stringify({ text: 'DAY ' + day, color: 'gold' }))
  player.playNotifySound('minecraft:block.bell.resonate', 'ambient', 0.5, 0.6)
}

PlayerEvents.tick(event => {
  const { player, level } = event
  if (player.age % 20 != 0 || String(level.dimension) != 'minecraft:overworld') return
  const day = Math.floor(level.dayTime() / 24000) + 1
  const data = player.persistentData
  if (data.getInt('tnw_day_seen') == day) return
  data.putInt('tnw_day_seen', day)
  // The first day belongs to waking up in the mine.
  if (day > 1 && level.dayTime() % 24000 < DAY_CARD_UNTIL && !player.spectator) dayCard(player, day)
})
