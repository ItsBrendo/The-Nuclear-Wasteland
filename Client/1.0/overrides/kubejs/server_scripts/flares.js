// Flares to throw. A red one burns for 40 seconds and the dead walk to it instead of to you.
// A green one marks the spot for the next supply drone. Everybody near sees who lit one.
// Uses supply_drop.js and story.js.
const FlareEnemy = Java.loadClass('net.minecraft.world.entity.monster.Enemy')
const FlareMob = Java.loadClass('net.minecraft.world.entity.Mob')
// Ticks it burns, blocks from which the dead come, and blocks from which friends are told.
const FLARE_BURNS = 800, FLARE_CALLS = 40, FLARE_SEEN = 400
const FLARE_KINDS = {
  'kubejs:red_flare': { color: '1 0.12 0.04', glow: '1 0.25 0.1', torch: 'minecraft:redstone_torch', name: '§cred§r' },
  'kubejs:green_flare': { color: '0.1 1 0.15', glow: '0.25 1 0.3', torch: 'minecraft:soul_torch', name: '§agreen§r' }
}
const flares = []

function flareThrow(event, id) {
  const { player, level, server, item } = event
  if (busy(player, 'flare', 20)) return
  const hit = player.rayTrace(28, false)
  const eye = player.getEyePosition(1), view = player.getViewVector(1)
  const to = hit.block ? [hit.hitX, hit.hitY, hit.hitZ] : [eye.x() + view.x() * 24, eye.y(), eye.z() + view.z() * 24]
  const x = Math.floor(to[0] - view.x() * 0.3), z = Math.floor(to[2] - view.z() * 0.3)
  // On the ground under the place you look at, also inside a cave or a house.
  let y = Math.floor(to[1] + 0.1)
  for (let i = 0; i < 40 && level.getBlock(x, y - 1, z).blockState.getCollisionShape(level, level.getBlock(x, y - 1, z).pos).isEmpty(); i++) y--
  if (id == 'kubejs:green_flare' && !flareMark(player, level, x, y, z)) return
  if (!player.creative) item.shrink(1)
  fieldDone(player, id == 'kubejs:red_flare' ? 'red' : 'green')
  player.swing()
  server.runCommandSilent('execute as ' + player.username + ' at @s run playsound minecraft:entity.snowball.throw player @a ~ ~ ~ 1 0.6')
  flares.push({ x: x, y: y, z: z, dimension: String(level.dimension), left: FLARE_BURNS, kind: FLARE_KINDS[id], red: id == 'kubejs:red_flare' })
  level.getPlayers().forEach(other => {
    const dx = x - other.x, dz = z - other.z
    if (String(other.uuid) == String(player.uuid) || dx * dx + dz * dz > FLARE_SEEN * FLARE_SEEN) return
    other.tell(Text.of('§f' + player.username + '§r lit a ' + FLARE_KINDS[id].name + ' flare ' + radioWhere(other, x, z) + '.'))
  })
}

for (let id in FLARE_KINDS) {
  let kind = id
  ItemEvents.rightClicked(kind, event => flareThrow(event, kind))
}

// The drone needs to see it from above.
function flareMark(player, level, x, y, z) {
  if (String(level.dimension) != 'minecraft:overworld' || !level.canSeeSky(new BlockPos(x, y, z))) {
    player.setStatusMessage(Text.of('§7The drone cannot see it here. It has to lie under open sky.'))
    return false
  }
  const data = player.server.persistentData, mark = data.getCompound('tnw_drop_mark')
  mark.putInt('x', x)
  mark.putInt('z', z)
  data.put('tnw_drop_mark', mark)
  const day = Math.floor(level.dayTime() / 24000), time = level.dayTime() % 24000
  player.tell(Text.of(DROP_NAME + 'The next crate comes down here. ' + forecastDrop(player, { contains: key => key != 'tnw_drop' && key != 'tnw_drop_mark' && data.contains(key), getInt: key => data.getInt(key) }, day, time) + ' The dead will be here too.'))
  return true
}

function flareRun(server, flare, command) {
  server.runCommandSilent('execute in ' + flare.dimension + ' positioned ' + (flare.x + 0.5) + ' ' + flare.y + ' ' + (flare.z + 0.5) + ' run ' + command)
}

ServerEvents.tick(event => {
  const { server } = event
  if (flares.length == 0 || server.tickCount % 2 != 0) return
  for (let i = flares.length - 1; i >= 0; i--) {
    let flare = flares[i]
    if (flare.left == FLARE_BURNS) {
      flareRun(server, flare, 'fill ~ ~1 ~ ~ ~1 ~ light[level=15] replace air')
      flareRun(server, flare, 'summon minecraft:block_display ~-0.5 ~ ~-0.5 {Tags:["tnw_flare"],block_state:{Name:"' + flare.kind.torch + '"}}')
    }
    flare.left -= 2
    flareRun(server, flare, 'particle minecraft:dust ' + flare.kind.color + ' 2.4 ~ ~0.9 ~ 0.12 0.2 0.12 0 6 force')
    flareRun(server, flare, 'particle minecraft:dust ' + flare.kind.glow + ' 3.6 ~ ~5 ~ 0.25 2.6 0.25 0 7 force')
    if (flare.red) flareRun(server, flare, 'particle minecraft:lava ~ ~0.8 ~ 0.05 0.05 0.05 0 1 force')
    if (flare.left % 20 == 0) {
      flareRun(server, flare, 'playsound minecraft:block.fire.extinguish block @a ~ ~ ~ 0.5 1.6')
      if (flare.red) flareCall(server.getLevel(flare.dimension), flare)
    }
    if (flare.left <= 0) {
      flareEnd(server, flare)
      flares.splice(i, 1)
    }
  }
})

function flareEnd(server, flare) {
  flareRun(server, flare, 'fill ~ ~1 ~ ~ ~1 ~ air replace light')
  flareRun(server, flare, 'kill @e[type=minecraft:block_display,tag=tnw_flare,distance=..2]')
}

// A server that stops would leave the light and the torch behind.
ServerEvents.unloaded(event => flares.splice(0).forEach(flare => flareEnd(event.server, flare)))

// Bosses do not fall for it.
function flareCall(level, flare) {
  level.getEntitiesWithin(AABB.of(flare.x - FLARE_CALLS, flare.y - 12, flare.z - FLARE_CALLS, flare.x + FLARE_CALLS, flare.y + 12, flare.z + FLARE_CALLS)).forEach(e => {
    if (!(e instanceof FlareEnemy) || !(e instanceof FlareMob) || !e.isAlive() || e.maxHealth >= 100) return
    e.setTarget(null)
    e.navigation.moveTo(flare.x + 0.5, flare.y, flare.z + 0.5, 1.1)
  })
}

ServerEvents.recipes(event => {
  const flare = (id, color) => event.shapeless('2x kubejs:' + id, ['minecraft:gunpowder', '#minecraft:coals', 'minecraft:stick', color]).id('tnw:' + id)
  flare('red_flare', 'minecraft:redstone')
  // The toxic green ground, which burns green.
  flare('green_flare', 'minecraft:lime_concrete_powder')
})
