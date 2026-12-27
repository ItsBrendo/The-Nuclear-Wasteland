// NuclearCraft's Boss of the Wasteland (and Hale, who is built on it) crashes the
// whole game when its target dies or leaves during the wind-up of its radiation
// burst: the mod turns to face a target that is no longer there. This keeps the
// mod's own burst switched off with a very long cooldown and does the same attack
// from here, at about the same rate.
const BURST_OFF = 1000000000
const BURST_RANGE = 8
const BURST_WIND_UP = 15
const BURST_WAIT = 75

function bossBurst(boss) {
  // The attack does nothing unless the cooldown is over, and starts it again after.
  boss.radiationBurstCooldownRemaining = 0
  boss.executeRadiationBurst()
  boss.radiationBurstCooldownRemaining = BURST_OFF
}

function watchBoss(server, boss, next) {
  server.scheduleInTicks(10, () => {
    if (boss.isRemoved() || !boss.isAlive()) return
    const target = boss.target
    let after = next
    if (server.tickCount >= next && target && target.isAlive() && boss.distanceToEntity(target) < BURST_RANGE && Math.random() < 0.25) {
      after = server.tickCount + BURST_WAIT
      boss.level.broadcastEntityEvent(boss, 5)
      server.scheduleInTicks(BURST_WIND_UP, () => {
        if (!boss.isRemoved() && boss.isAlive()) bossBurst(boss)
      })
    }
    watchBoss(server, boss, after)
  })
}

// Also runs when a saved boss is loaded with its chunk.
EntityEvents.spawned('nuclearcraft:feral_ghoul_boss', event => {
  event.entity.radiationBurstCooldownRemaining = BURST_OFF
  watchBoss(event.server, event.entity, 0)
})
