// Sneak and right-click with the Field Radio to tune it. The first click is the forecast.
// Clicking again while it is still tuned goes on to the next station: what is dangerous
// near you, your friends, and whatever else is still sending.
// A Weather Card from a fallen satellite makes the forecast exact.
// Uses storm_siren.js, black_fog.js, supply_drop.js, hotspots.js, day_card.js,
// life_report.js and falling_satellite.js.
const FORECAST_NAME = '§6[Forecast]§r '
// The dose where weakness starts.
const FORECAST_WEAK = 110000000
// How long the radio stays on a station, in ticks.
const RADIO_TUNED = 160
const radioAt = {}

// Old recordings and machines nobody switched off. None of them is Wren, and none gives
// away the story.
const RADIO_DEAD_AIR = [
  '"...temperature, nine. Wind, none. Temperature, nine. Wind, none..."',
  '"Seven. Seven. Three. Zero. Repeat. Seven. Seven. Three. Zero."',
  '§7A song, very far down. It stops before you know which one.',
  '"If you are hearing this, the doors close at four. The doors close at four."',
  '"You have reached the county office. Your call is important to us."',
  '§7Somebody breathes in, as if to speak. Then nothing.',
  '"Bus nineteen will not stop at Market Street today."',
  '§7Morse. You write it down: HOME HOME HOME HOME.',
  '"This is a test. This is only a test."',
  '§7A dog barks twice. It sounds well.'
]

function radioExact(player) {
  return lifeOf(player).getBoolean('card')
}

// Vague without the card. Then the siren is the only thing that gives a time.
function forecastStorm(data, exact) {
  if (storm.left > 0 && storm.siren == 0) return '§aAcid rain now.§r ' + (exact ? 'It stops in ' + hotTime(storm.left / 20) + '.' : 'Stay under stone.')
  if (storm.siren > 0) return '§aThe siren is going. Get inside.'
  if (!data.contains('tnw_storm_wait')) return 'Clear for now.'
  const minutes = data.getInt('tnw_storm_wait') / 1200
  if (exact) return 'Acid rain in §e' + Math.max(1, Math.round(minutes)) + ' min§r.'
  if (minutes < 5) return '§aAcid any minute now.§r Do not go far.'
  if (minutes < 15) return 'Acid within a quarter of an hour.'
  if (minutes < 30) return 'Acid later, not yet. Time for a short trip.'
  return 'Clear for half an hour at least. Go now.'
}

function forecastNight(data, day) {
  const night = day + 1
  const dead = night == 1 ? 'A quiet night.' : night < 3 ? 'A few of the dead tonight.' : night < 5 ? 'Groups of the dead tonight.' :
    night < 8 ? 'Strays and worse tonight.' : 'All of them are out tonight.'
  const fog = day >= FOG_FIRST_DAY && day - data.getInt('tnw_fog_last') > FOG_QUIET_NIGHTS
  return dead + (fog ? ' §7Black fog is possible.' : '')
}

function forecastDrop(player, data, day, time) {
  if (data.contains('tnw_drop') && data.getCompound('tnw_drop').getBoolean('lying')) {
    let drop = data.getCompound('tnw_drop')
    return 'A supply crate is still out there, ' + radioWhere(player, drop.getInt('x'), drop.getInt('z')) + '.'
  }
  const count = dropCount(data)
  let next = count == 0 ? DROP_FIRST_DAY : data.getInt('tnw_drop_last') + DROP_GAPS[Math.min(count, DROP_GAPS.length) - 1]
  if (next < day || (next == day && time >= 8000)) next = day + 1
  const days = next - day
  const when = days == 0 ? 'The supply drone flies today.' : days == 1 ? 'The supply drone flies tomorrow.' : 'The supply drone flies in ' + days + ' days.'
  return when + (data.contains('tnw_drop_mark') ? ' §aIt has a green flare to aim for.' : '')
}

function forecastDose(player) {
  const radiation = player.getCapability(HotRadiation.PLAYER_RADIATION).orElse(null)
  if (!radiation) return null
  const share = radiation.getRadiation() / FORECAST_WEAK
  if (share >= 1) return '§cYour badge is black. Take RadAway.'
  return 'Your badge is at ' + (share > 0.75 ? '§6' : '§e') + Math.round(share * 100) + '%§r of what makes you sick.'
}

function radioWhere(player, x, z) {
  const dx = x - player.x, dz = z - player.z
  return '§e' + Math.max(10, Math.round(Math.sqrt(dx * dx + dz * dz) / 10) * 10) + ' blocks ' + dropWay(dx, dz) + '§r'
}

function radioForecast(player, data, day, time) {
  return [forecastStorm(data, radioExact(player)), forecastNight(data, day), forecastDrop(player, data, day, time)]
}

// Your dose, the nearest thing that ticks and the wrecks that are still there.
function radioDanger(player, data) {
  const lines = [forecastDose(player)]
  const hot = hotLook(player, 3)
  lines.push(hot === null ? 'Nothing hot near you.' : 'Something hot ' + radioWhere(player, hot.x, hot.z) + '.')
  fallList(data).forEach(fall => {
    const x = fall.getInt('x'), z = fall.getInt('z')
    const dx = x - player.x, dz = z - player.z
    if (dx * dx + dz * dz < 600 * 600 && !fall.getBoolean('empty')) lines.push('A wreck nobody opened, ' + radioWhere(player, x, z) + '.')
  })
  return lines
}

function radioFriends(player) {
  const others = player.server.players.filter(p => String(p.uuid) != String(player.uuid))
  if (others.length == 0) return ['§7Only your own voice comes back.']
  return others.map(p => {
    const streak = dayNights(dayStreak(p))
    if (String(p.level.dimension) != String(player.level.dimension)) return '§f' + p.username + '§r is somewhere this radio cannot reach. ' + streak + '.'
    return '§f' + p.username + '§r, ' + radioWhere(player, p.x, p.z) + ', ' + (p.health < 8 ? '§churt§r, ' : '') + streak + '.'
  })
}

// A plain click only repeats the last message, so the radio says itself how to tune it: once in
// the chat when somebody gets one, and above the hotbar on every plain click until they have tuned it.
HINTS.radio = ['Your Field Radio has a weather forecast. Hold it, then §esneak and right-click§r.',
  'Keep clicking for the other stations: danger near you, your friends, and dead air.']

PlayerEvents.inventoryChanged('kubejs:field_radio', event => { hint(event.player, 'radio') })

ItemEvents.rightClicked('kubejs:field_radio', event => {
  const { player } = event
  if (player.crouching || player.persistentData.getBoolean('tnw_radio_tuned')) return
  if (!hint(player, 'radio')) player.setStatusMessage(Text.of('§eSneak + right-click§r for the weather forecast'))
})

ItemEvents.rightClicked('kubejs:field_radio', event => {
  const { player, server, level } = event
  if (!player.crouching || busy(player, 'forecast', 10)) return
  player.playNotifySound(RADIO_SOUND, 'voice', 0.6, 0.6)
  if (String(level.dimension) != 'minecraft:overworld') {
    player.tell(Text.of(FORECAST_NAME + '§7No signal here.'))
    return
  }
  player.persistentData.putBoolean('tnw_radio_tuned', true)
  const data = server.persistentData, name = player.username, now = server.tickCount
  const day = Math.floor(level.dayTime() / 24000), time = level.dayTime() % 24000
  const old = radioAt[name]
  const station = old && now < old.until && now >= old.until - RADIO_TUNED ? (old.station + 1) % 4 : 0
  radioAt[name] = { station: station, until: now + RADIO_TUNED }
  fieldDone(player, 'station' + station)
  const title = ['Forecast', 'Danger', 'Friends', 'Dead air'][station]
  const lines = station == 0 ? radioForecast(player, data, day, time) : station == 1 ? radioDanger(player, data) :
    station == 2 ? radioFriends(player) : [RADIO_DEAD_AIR[Math.floor(Math.random() * RADIO_DEAD_AIR.length)]]
  lines.forEach(line => { if (line) player.tell(Text.of('§6[' + title + ']§r ' + line)) })
  player.setStatusMessage(Text.of('§7Station ' + (station + 1) + ' of 4. Sneak + right-click again for the next.'))
})

ItemEvents.rightClicked('kubejs:weather_card', event => {
  const { player, item } = event
  if (radioExact(player)) {
    player.setStatusMessage(Text.of('§7Your radio already has one. A friend may need it.'))
    return
  }
  if (!has(player, 'kubejs:field_radio')) {
    player.setStatusMessage(Text.of('§7It fits in a Field Radio. You need one with you.'))
    return
  }
  const life = lifeOf(player)
  life.putBoolean('card', true)
  lifeSave(player, life)
  item.shrink(1)
  player.playNotifySound('minecraft:block.beacon.activate', 'voice', 0.6, 1.4)
  player.tell(Text.of(FORECAST_NAME + 'The card clicks in. From now on your forecast gives the storm to the minute.'))
})
