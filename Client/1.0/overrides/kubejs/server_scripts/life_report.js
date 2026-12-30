// After every death: how long that life lasted, what ended it, and the best one so far.

// Played time, not game days, so sleeping does not count.
function lifeTime(ticks) {
  const minutes = Math.floor(ticks / 1200)
  const hours = Math.floor(minutes / 60)
  if (hours > 0) return hours + ' h ' + (minutes % 60) + ' min'
  return minutes > 0 ? minutes + ' min' : Math.floor(ticks / 20) + ' s'
}

EntityEvents.death('minecraft:player', event => {
  const player = event.entity
  // The game counts this one itself, and starts it again right after this event.
  const ticks = player.stats.timeSinceDeath
  const kills = player.stats.mobKills
  const data = player.persistentData
  const life = player.server.persistentData.getCompound('tnw_life_' + player.uuid)
  life.putInt('ticks', ticks)
  life.putInt('kills', kills - data.getInt('tnw_life_kills'))
  life.putString('how', event.source.getLocalizedDeathMessage(player).string)
  // Kept with the world, because a new body only gets part of the old one's data.
  player.server.persistentData.put('tnw_life_' + player.uuid, life)
})

PlayerEvents.respawned(event => {
  const { player, server } = event
  const all = server.persistentData, key = 'tnw_life_' + player.uuid
  player.persistentData.putInt('tnw_life_kills', player.stats.mobKills)
  if (!all.contains(key)) return
  const life = all.getCompound(key)
  const ticks = life.getInt('ticks'), best = life.getInt('best')
  // Coming back from the End is also a respawn, with nothing to report.
  if (ticks <= 0) return
  const record = ticks > best
  const line = '§7' + life.getString('how') + '. That life lasted §f' + lifeTime(ticks) + '§7 and took §f' + life.getInt('kills') + '§7 of them with it.'
  life.putInt('ticks', 0)
  if (record) life.putInt('best', ticks)
  all.put(key, life)
  const uuid = player.uuid
  server.scheduleInTicks(50, () => {
    const target = server.playerList.getPlayer(uuid)
    if (!target) return
    target.tell(Text.of(line))
    // No fanfare for the very first death.
    if (best <= 0) return
    target.tell(Text.of(record ? '§6Your longest life so far. The old one was ' + lifeTime(best) + '.' : '§8Your longest is still ' + lifeTime(best) + '.'))
    if (record) target.playNotifySound('minecraft:block.bell.use', 'players', 0.6, 1.2)
  })
})
