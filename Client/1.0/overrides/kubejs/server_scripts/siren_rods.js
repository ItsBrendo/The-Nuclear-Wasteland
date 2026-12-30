// Lightning rods hear the storm siren. From the siren until the rain ends they give a
// redstone signal, so a door, a hatch or a roof can close itself.
const RodSpace = Java.loadClass('net.minecraft.world.entity.ai.village.poi.PoiManager$Occupancy')
const RodState = Java.loadClass('net.minecraft.world.level.block.state.properties.BlockStateProperties')
// The game keeps a list of every rod, because lightning looks for them.
const ROD_POI = 'minecraft:lightning_rod'
const ROD_FAR = 64

function rodSet(level, pos, on) {
  const state = level.getBlockState(pos)
  if (!state.is(Blocks.LIGHTNING_ROD) || state.getValue(RodState.POWERED) == on) return
  level.setBlock(pos, state.cycle(RodState.POWERED), 3)
  // The block it stands on passes the signal along, like the block behind a lever.
  level.updateNeighborsAt(pos.relative(state.getValue(RodState.FACING).opposite), Blocks.LIGHTNING_ROD)
}

// Nothing is remembered: rods near a player are set to what the weather says. So a rod that
// was left on, by a restart in the middle of a storm, goes off when somebody comes near.
// Lightning also switches a rod off again after a moment, which is why this repeats.
ServerEvents.tick(event => {
  const { server } = event
  if (server.tickCount % 10 != 0) return
  const on = storm.siren > 0 || storm.left > 0
  const level = server.overworld()
  level.getPlayers().forEach(player => {
    level.poiManager.findAll(type => String(type.unwrapKey().get().location()) == ROD_POI, pos => true, player.blockPosition(), ROD_FAR, RodSpace.ANY)
      .forEach(pos => rodSet(level, pos, on))
  })
})
