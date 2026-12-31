// Lightning rods hear the alarms and give a redstone signal, so a door, a hatch or a roof
// can close itself. The block a rod stands on chooses what it listens for.
// Right-click a rod with an empty hand to ask it.
// Uses storm_siren.js and black_fog.js.
const RodSpace = Java.loadClass('net.minecraft.world.entity.ai.village.poi.PoiManager$Occupancy')
const RodState = Java.loadClass('net.minecraft.world.level.block.state.properties.BlockStateProperties')
// The game keeps a list of every rod, because lightning looks for them.
const ROD_POI = 'minecraft:lightning_rod'
const ROD_FAR = 64

const ROD_ALARMS = {
  'minecraft:bone_block': 'dead',
  'minecraft:coal_block': 'fog',
  'minecraft:copper_block': 'sky'
}
const ROD_NAMES = {
  acid: 'acid rain, from the siren until it stops',
  dead: 'nightfall, until sunrise',
  fog: 'the black fog, until it lifts',
  sky: 'anything coming down from the sky, for a minute'
}
// Until when something from the sky counts, in server ticks. Set by rodSky().
const rodState = { sky: 0 }

// For supply_drop.js and falling_satellite.js.
function rodSky(server) {
  rodState.sky = server.tickCount + 1200
}

function rodAlarms(server) {
  const level = server.overworld(), time = level.dayTime() % 24000
  return {
    acid: storm.siren > 0 || storm.left > 0,
    dead: time >= 12800 && time < 23400,
    fog: global.tnwFogIn(level),
    sky: rodState.sky > server.tickCount
  }
}

function rodKind(level, pos, state) {
  const under = pos.relative(state.getValue(RodState.FACING).opposite)
  return ROD_ALARMS[String(level.getBlock(under).id)] || 'acid'
}

function rodSet(level, pos, alarms) {
  const state = level.getBlockState(pos)
  if (!state.is(Blocks.LIGHTNING_ROD)) return
  if (state.getValue(RodState.POWERED) == alarms[rodKind(level, pos, state)]) return
  level.setBlock(pos, state.cycle(RodState.POWERED), 3)
  // The block it stands on passes the signal along, like the block behind a lever.
  level.updateNeighborsAt(pos.relative(state.getValue(RodState.FACING).opposite), Blocks.LIGHTNING_ROD)
}

// Nothing is remembered: rods near a player are set to what is happening now. So a rod that
// was left on, by a restart in the middle of a storm, goes off when somebody comes near.
// Lightning also switches a rod off again after a moment, which is why this repeats.
ServerEvents.tick(event => {
  const { server } = event
  if (server.tickCount % 10 != 0) return
  const alarms = rodAlarms(server), level = server.overworld()
  level.getPlayers().forEach(player => {
    level.poiManager.findAll(type => String(type.unwrapKey().get().location()) == ROD_POI, pos => true, player.blockPosition(), ROD_FAR, RodSpace.ANY)
      .forEach(pos => rodSet(level, pos, alarms))
  })
})

BlockEvents.rightClicked('minecraft:lightning_rod', event => {
  const { player, block, level } = event
  if (String(event.hand) != 'MAIN_HAND' || !player.mainHandItem.isEmpty() || String(level.dimension) != 'minecraft:overworld') return
  player.setStatusMessage(Text.of('§6This rod listens for ' + ROD_NAMES[rodKind(level, block.pos, block.blockState)] + '.'))
  fieldDone(player, 'rod')
  player.swing()
})
