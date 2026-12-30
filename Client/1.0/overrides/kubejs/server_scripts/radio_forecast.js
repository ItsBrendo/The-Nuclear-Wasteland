// Sneak and right-click with the Field Radio: a forecast for the next storm, tonight
// and the next supply drop, and how much radiation you carry.
// Uses storm_siren.js, black_fog.js, supply_drop.js and radiation.js.
const FORECAST_NAME = '§6[Forecast]§r '
// The dose where weakness starts.
const FORECAST_WEAK = 110000000

// Vague on purpose. The siren stays the only thing that gives an exact time.
function forecastStorm(data) {
  if (storm.left > 0 && storm.siren == 0) return '§aAcid rain now.§r Stay under stone.'
  if (storm.siren > 0) return '§aThe siren is going. Get inside.'
  if (!data.contains('tnw_storm_wait')) return 'Clear for now.'
  const minutes = data.getInt('tnw_storm_wait') / 1200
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
  return dead + (fog ? ' §8Black fog is possible.' : '')
}

function forecastDrop(data, day, time) {
  if (data.contains('tnw_drop') && data.getCompound('tnw_drop').getBoolean('lying')) {
    const drop = data.getCompound('tnw_drop')
    return 'A supply crate is still out there, at §e' + drop.getInt('x') + ', ' + drop.getInt('z') + '§r.'
  }
  const count = dropCount(data)
  let next = count == 0 ? DROP_FIRST_DAY : data.getInt('tnw_drop_last') + DROP_GAPS[Math.min(count, DROP_GAPS.length) - 1]
  if (next < day || (next == day && time >= 8000)) next = day + 1
  const days = next - day
  return days == 0 ? 'The supply drone flies today.' : days == 1 ? 'The supply drone flies tomorrow.' : 'The supply drone flies in ' + days + ' days.'
}

function forecastDose(player) {
  const radiation = player.getCapability(HotRadiation.PLAYER_RADIATION).orElse(null)
  if (!radiation) return null
  const share = radiation.getRadiation() / FORECAST_WEAK
  if (share >= 1) return '§cYour badge is black. Take RadAway.'
  return 'Your badge is at ' + (share > 0.75 ? '§6' : '§e') + Math.round(share * 100) + '%§r of what makes you sick.'
}

ItemEvents.rightClicked('kubejs:field_radio', event => {
  const { player, server, level } = event
  if (!player.crouching || busy(player, 'forecast', 40)) return
  player.playNotifySound(RADIO_SOUND, 'voice', 0.6, 0.6)
  if (String(level.dimension) != 'minecraft:overworld') {
    player.tell(Text.of(FORECAST_NAME + '§7No signal here.'))
    return
  }
  const data = server.persistentData
  const day = Math.floor(level.dayTime() / 24000), time = level.dayTime() % 24000
  const lines = [forecastStorm(data), forecastNight(data, day), forecastDrop(data, day, time), forecastDose(player)]
  lines.forEach(line => { if (line) player.tell(Text.of(FORECAST_NAME + line)) })
})
