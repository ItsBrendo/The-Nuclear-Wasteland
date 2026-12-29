// Acid storms: when they come, and the siren that wails for half a minute before each one.
//
// The Weather Settings mod starts its wait again whenever the world loads, so short
// sessions never saw a storm. This script counts the time that is really played in the
// Overworld and keeps the count in the world. In config/weathersettings.json both kinds
// of weather have weight 0, so that mod only clears the sky when the world loads.

const SIREN_SECONDS = 30
// How far away the siren seems to be, in blocks.
const SIREN_DISTANCE = 56
// Minutes of play before the first storm in a new world, and between storms.
const STORM_FIRST = [25, 30]
const STORM_WAIT = [35, 50]
// How long it rains, in seconds.
const STORM_LENGTH = [150, 250]

// Ticks until the rain starts and until it ends. A restart in the middle ends the storm.
const storm = { siren: 0, left: 0 }

function stormBetween(range) {
  return range[0] + Math.random() * (range[1] - range[0])
}

function soundSiren(server) {
  if (storm.siren > 0 || storm.left > 0) return
  storm.siren = SIREN_SECONDS * 20
  storm.left = Math.round(stormBetween(STORM_LENGTH) * 20)
  server.persistentData.putInt('tnw_storm_wait', Math.round(stormBetween(STORM_WAIT) * 1200))
  // Everyone hears it from the same side. (Math.PI does not exist in these scripts.)
  const angle = Math.random() * 6.2832
  server.overworld().getPlayers().forEach(player => {
    const x = Math.round(player.x + Math.cos(angle) * SIREN_DISTANCE)
    const z = Math.round(player.z + Math.sin(angle) * SIREN_DISTANCE)
    const inside = player.level.getBrightness('sky', player.blockPosition().above()) < 13
    server.runCommandSilent('execute in minecraft:overworld run playsound tnw:storm_siren' + (inside ? '_inside' : '') +
      ' weather ' + player.username + ' ' + x + ' ' + Math.round(player.y + 12) + ' ' + z + ' 12 1')
    stormWarning(player, SIREN_SECONDS)
    if (!player.creative && !player.spectator) hint(player, 'siren')
  })
}

function stormWarning(player, seconds) {
  player.setStatusMessage(Text.of('§a☢ Acid rain in ' + seconds + ' seconds. Get under a roof! ☢'))
}

ServerEvents.tick(event => {
  const { server } = event
  if (storm.siren > 0) {
    storm.siren--
    if (storm.siren == 200) server.overworld().getPlayers().forEach(player => stormWarning(player, 10))
    if (storm.siren == 0) server.runCommandSilent('weather thunder')
    return
  }
  if (storm.left > 0) {
    storm.left--
    if (storm.left == 0) server.runCommandSilent('weather clear')
    return
  }
  // Time only counts while somebody is in the Overworld.
  if (server.tickCount % 20 != 0 || server.overworld().getPlayers().size() == 0) return
  const data = server.persistentData
  const wait = (data.contains('tnw_storm_wait') ? data.getInt('tnw_storm_wait') : Math.round(stormBetween(STORM_FIRST) * 1200)) - 20
  data.putInt('tnw_storm_wait', Math.max(0, wait))
  if (wait <= 0) soundSiren(server)
})
