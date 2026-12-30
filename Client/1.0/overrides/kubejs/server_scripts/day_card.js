// A card at every sunrise: which day it is, and what changes tonight or how long you have
// lasted. Friends also get a roll call, and long lives are told to everyone.
// The nights themselves are set in config/incontrol (after_day_1, 2, 4 and 7).
// Trial. Uses life_report.js.

// By day, as players count them: the first day is 1.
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
// Nights in a row without dying that everybody hears about. Each gives that many levels.
const DAY_STREAKS = [3, 7, 14, 30, 50, 100]

function dayNumber(server) {
  return Math.floor(server.overworld().dayTime() / 24000) + 1
}

// Nights since the last death, or since this player was first seen.
function dayStreak(player) {
  const life = lifeOf(player), day = dayNumber(player.server)
  if (!life.contains('since')) {
    life.putInt('since', day)
    lifeSave(player, life)
  }
  // The clock can be set back with a command.
  return Math.max(0, day - life.getInt('since'))
}

function dayNights(count) {
  return count == 1 ? '1 night' : count + ' nights'
}

function dayCard(player, day, streak) {
  const run = command => player.server.runCommandSilent('title ' + player.username + ' ' + command)
  const line = DAY_LINES[day] || (streak >= 2 ? dayNights(streak) + ' without dying.' : '')
  run('times 15 60 25')
  run('subtitle ' + JSON.stringify({ text: line, color: 'gray' }))
  run('title ' + JSON.stringify({ text: 'DAY ' + day, color: 'gold' }))
  player.playNotifySound('minecraft:block.bell.resonate', 'ambient', 0.5, 0.6)
}

function dayReward(player, streak) {
  const life = lifeOf(player)
  if (DAY_STREAKS.indexOf(streak) < 0 || life.getInt('told') >= streak) return
  life.putInt('told', streak)
  lifeSave(player, life)
  player.server.runCommandSilent('experience add ' + player.username + ' ' + streak + ' levels')
  player.server.players.forEach(p => p.tell(Text.of('§6' + player.username + ' has lived ' + dayNights(streak) + ' in a row.')))
}

PlayerEvents.tick(event => {
  const { player, level } = event
  if (player.age % 20 != 0 || String(level.dimension) != 'minecraft:overworld') return
  const day = dayNumber(player.server)
  const data = player.persistentData
  if (data.getInt('tnw_day_seen') == day) return
  data.putInt('tnw_day_seen', day)
  const streak = dayStreak(player)
  // The first day belongs to waking up in the mine.
  if (day < 2 || level.dayTime() % 24000 >= DAY_CARD_UNTIL || player.spectator) return
  dayCard(player, day, streak)
  dayReward(player, streak)
})

// Once each morning, when at least two people are on.
ServerEvents.tick(event => {
  const { server } = event
  if (server.tickCount % 20 != 0) return
  const time = server.overworld().dayTime() % 24000, day = dayNumber(server)
  if (day < 2 || time < 200 || time >= DAY_CARD_UNTIL || server.persistentData.getInt('tnw_roll_call') == day) return
  server.persistentData.putInt('tnw_roll_call', day)
  if (server.playerCount < 2) return
  const list = server.players.map(p => ({ name: p.username, streak: dayStreak(p) }))
  list.sort((a, b) => b.streak - a.streak)
  const text = list.map(p => '§f' + p.name + '§7 ' + (p.streak == 0 ? 'died yesterday' : dayNights(p.streak))).join('§7, ')
  server.players.forEach(p => p.tell(Text.of('§6Still standing:§r ' + text)))
})
