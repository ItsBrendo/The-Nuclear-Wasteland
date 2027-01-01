// TNW Core's blood pools hit for 4 every half second, through any armour, which
// kills from full health in 2.5 seconds. Let every second hit through, so a
// player who falls in has about 5 seconds to climb out.
EntityEvents.hurt('minecraft:player', event => {
  const { entity, source, damage } = event
  if (damage != 4 || source.getType() != 'magic' || source.actual) return
  const level = entity.level
  const inBlood = [entity.y, entity.y + 1].some(y =>
    String(level.getBlock(Math.floor(entity.x), Math.floor(y), Math.floor(entity.z)).id) == 'biomesoplenty:blood')
  if (!inBlood) return
  const now = level.time
  const last = entity.persistentData.getLong('tnw_blood_hit')
  if (now - last < 20 && now >= last) event.cancel()
  else entity.persistentData.putLong('tnw_blood_hit', now)
})
