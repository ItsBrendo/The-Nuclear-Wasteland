// After every death: what ended that life, how long it lasted and the best one so far.
// A dog tag stays behind. When something killed you it carries your tag, and it has your
// name on it until somebody takes the tag back. /lives lists the last ones and the best.
// Trial.

// A life shorter than this leaves no tag, or a bad night litters the place. In ticks.
const LIFE_TAG_AFTER = 1200
const LIFE_KEPT = 5
const LifeStack = Java.loadClass('net.minecraft.world.item.ItemStack')

// Played time, not game days, so sleeping does not count.
function lifeTime(ticks) {
  const minutes = Math.floor(ticks / 1200)
  const hours = Math.floor(minutes / 60)
  if (hours > 0) return hours + ' h ' + (minutes % 60) + ' min'
  return minutes > 0 ? minutes + ' min' : Math.floor(ticks / 20) + ' s'
}

// Kept with the world, because a new body only gets part of the old one's data.
function lifeOf(player) {
  return player.server.persistentData.getCompound('tnw_life_' + player.uuid)
}

function lifeSave(player, life) {
  player.server.persistentData.put('tnw_life_' + player.uuid, life)
}

function lifeTag(name, how, ticks, kills, day) {
  const line = (text, color) => JSON.stringify({ text: text, color: color, italic: false })
  return Item.of('kubejs:dog_tag', {
    display: {
      Name: JSON.stringify({ text: name, color: 'gold', italic: false }),
      Lore: [line(how + '.', 'gray'), line('Day ' + day + '. Lived ' + lifeTime(ticks) + ' and took ' + kills + ' with them.', 'dark_gray')]
    }
  })
}

function lifeDrop(level, x, y, z, stack) {
  const item = level.createEntity('minecraft:item')
  item.setPosition(x, y + 0.5, z)
  item.item = stack
  // Waits for you instead of vanishing after five minutes.
  item.mergeNbt({ Age: NBT.shortTag(-32768), Glowing: true })
  item.spawn()
}

EntityEvents.death('minecraft:player', event => {
  const player = event.entity, server = player.server
  // The game counts this one itself, and starts it again right after this event.
  const ticks = player.stats.timeSinceDeath
  const life = lifeOf(player)
  const kills = player.stats.mobKills - life.getInt('before')
  const how = event.source.getLocalizedDeathMessage(player).string
  const day = Math.floor(server.overworld().dayTime() / 24000) + 1
  life.putInt('ticks', ticks)
  life.putInt('kills', kills)
  life.putInt('before', player.stats.mobKills)
  life.putInt('since', day)
  life.putInt('told', 0)
  life.putInt('count', life.getInt('count') + 1)
  life.putString('name', player.username)
  life.putString('how', how)
  for (let i = LIFE_KEPT - 1; i > 0; i--) life.putString('old' + i, life.getString('old' + (i - 1)))
  life.putString('old0', 'Day ' + day + ', ' + lifeTime(ticks) + ': ' + how)
  lifeSave(player, life)
  if (ticks < LIFE_TAG_AFTER) return
  const tag = lifeTag(player.username, how, ticks, kills, day)
  const killer = event.source.actual
  if (!lifeCanCarry(killer)) return lifeDrop(player.level, player.x, player.y, player.z, tag)
  killer.persistentData.put('tnw_tag', tag.save(new (Java.loadClass('net.minecraft.nbt.CompoundTag'))()))
  killer.persistentData.putString('tnw_tag_of', player.username)
  killer.setPersistenceRequired()
  // Named a moment later, or the game's own death message would already use the new name.
  const title = Text.of('§cKilled ' + player.username)
  server.scheduleInTicks(2, () => {
    killer.customName = title
    killer.customNameVisible = true
  })
})

// Only plain mobs: not players, not bosses with a name of their own, not one that has a tag.
function lifeCanCarry(killer) {
  return killer && killer.isLiving() && !killer.isPlayer() && killer.alive && !killer.hasCustomName() && !killer.persistentData.contains('tnw_tag') && killer.maxHealth < 100
}

EntityEvents.death(event => {
  const { entity, level } = event
  if (entity.isPlayer() || !entity.persistentData.contains('tnw_tag')) return
  const name = String(entity.persistentData.getString('tnw_tag_of'))
  lifeDrop(level, entity.x, entity.y, entity.z, LifeStack.of(entity.persistentData.getCompound('tnw_tag')))
  const by = event.source.actual
  if (!by || !by.isPlayer()) return
  const own = by.username == name
  by.server.players.forEach(p => p.tell(Text.of('§6' + by.username + (own ? ' took their own dog tag back.' : ' avenged ' + name + '.'))))
  by.server.runCommandSilent('experience add ' + by.username + ' 30 points')
  by.potionEffects.add('minecraft:regeneration', 200, 1, false, true)
})

PlayerEvents.respawned(event => {
  const { player, server } = event
  const life = lifeOf(player)
  const ticks = life.getInt('ticks'), best = life.getInt('best')
  // Coming back from the End is also a respawn, with nothing to report.
  if (ticks <= 0) return
  const record = ticks > best
  const line = '§7' + life.getString('how') + '. That life lasted §f' + lifeTime(ticks) + '§7 and took §f' + life.getInt('kills') + '§7 of them with it.'
  life.putInt('ticks', 0)
  if (record) life.putInt('best', ticks)
  lifeSave(player, life)
  const uuid = player.uuid
  server.scheduleInTicks(50, () => {
    const target = server.playerList.getPlayer(uuid)
    if (!target) return
    target.tell(Text.of(line))
    // No fanfare for the very first death.
    if (best <= 0) return
    target.tell(Text.of(record ? '§6Your longest life so far. The old one was ' + lifeTime(best) + '.' : '§7Your longest is still ' + lifeTime(best) + '.'))
    if (record) target.playNotifySound('minecraft:block.bell.use', 'players', 0.6, 1.2)
  })
})

// Everybody can use this one.
ServerEvents.commandRegistry(event => {
  const { commands: Commands } = event
  event.register(Commands.literal('lives').executes(context => {
    const player = context.source.player
    if (!player) return 0
    const life = lifeOf(player), all = player.server.persistentData, best = []
    player.tell(Text.of('§6Your last lives'))
    if (life.getInt('count') == 0) player.tell(Text.of('§7You have not died yet.'))
    for (let i = 0; i < LIFE_KEPT; i++) {
      if (String(life.getString('old' + i)) != '') player.tell(Text.of('§7' + life.getString('old' + i)))
    }
    all.getAllKeys().forEach(key => {
      if (!String(key).startsWith('tnw_life_')) return
      const other = all.getCompound(key)
      if (other.getInt('best') > 0) best.push({ name: other.getString('name'), ticks: other.getInt('best'), count: other.getInt('count') })
    })
    if (best.length > 0) player.tell(Text.of('§6Longest lives here'))
    best.sort((a, b) => b.ticks - a.ticks)
    best.slice(0, 5).forEach((b, i) => player.tell(Text.of('§f' + (i + 1) + '. ' + b.name + '§7  ' + lifeTime(b.ticks) + ', ' + b.count + (b.count == 1 ? ' death' : ' deaths'))))
    return 1
  }))
})
