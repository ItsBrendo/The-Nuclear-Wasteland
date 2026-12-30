// For 20 seconds after a respawn, acid rain does no harm, so nobody dies to it again on the way
// back to their things. It covers the rain and the acid that seeps through salt, nothing else.
// Asked for by Brendan, 2026-12-30.
const DRY_SECONDS = 20
// Tick at which a player's protection ends, by UUID.
const dryUntil = {}

PlayerEvents.respawned(event => {
  const { player, server } = event
  const id = String(player.uuid)
  const until = server.tickCount + DRY_SECONDS * 20
  dryUntil[id] = until
  if (!server.overworld().isRaining() || player.level.dimension != 'minecraft:overworld') return
  // The death screen is still closing, so the message waits a moment.
  server.scheduleInTicks(20, () => {
    const back = server.getPlayer(id)
    if (back) back.tell(Text.of('§a☢ The acid rain cannot hurt you for ' + DRY_SECONDS + ' seconds. Find cover. ☢'))
  })
})

EntityEvents.hurt('minecraft:player', event => {
  const { entity, source } = event
  const until = dryUntil[String(entity.uuid)]
  if (until === undefined) return
  if (entity.server.tickCount >= until) { delete dryUntil[String(entity.uuid)]; return }
  if (source.getType() == 'corrosiverain.acid_rain') event.cancel()
})
