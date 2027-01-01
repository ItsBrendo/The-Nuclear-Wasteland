// For testing: operators can type /tnw_cave crack (then keep digging, or stop), /tnw_cave fall, or /tnw_cave sound <steps|knocks|breath|whisper|metal|miner>.
// The caves do not need this file, so it can be deleted.
ServerEvents.commandRegistry(event => {
  const { commands: Commands } = event
  const sound = Commands.literal('sound')
  Object.keys(CAVE_KINDS).concat(['miner']).forEach(kind => {
    sound.then(Commands.literal(kind).executes(context => {
      const player = context.source.player
      const mind = caveOf(player)
      if (kind == 'miner') {
        mind.dug = player.server.tickCount + 100
        startCopy(player, mind, player.server.tickCount)
      } else {
        cavePlay(player, kind, caveBehind(player))
      }
      return 1
    }))
  })
  event.register(Commands.literal('tnw_cave').requires(source => source.hasPermission(2)).then(sound)
    .then(Commands.literal('fall').executes(context => {
      const ok = startCaveIn(context.source.player)
      if (!ok) context.source.sendSystemMessage(Text.of('Nothing falls here. Stand in a tunnel in plain rock, away from anything built.'))
      return ok ? 1 : 0
    }))
    .then(Commands.literal('crack').executes(context => {
      const ok = crackRoof(context.source.player, 1)
      if (!ok) context.source.sendSystemMessage(Text.of('Nothing cracks here. Stand in a tunnel in plain rock, away from anything built.'))
      return ok ? 1 : 0
    }))
    .then(Commands.literal('info').executes(context => {
      const mind = caveOf(context.source.player)
      context.source.sendSystemMessage(Text.of('unease ' + mind.unease.toFixed(1) + ', digging ' + mind.digs + ' s, next in ' +
        ((mind.next - context.source.server.tickCount) / 20).toFixed(0) + ' s, copying ' + (mind.copy != null)))
      return 1
    })))
})
