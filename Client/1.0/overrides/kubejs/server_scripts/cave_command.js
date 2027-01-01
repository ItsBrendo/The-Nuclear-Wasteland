// For testing: operators can type /tnw_cave fall, or /tnw_cave sound <steps|knocks|breath|whisper|metal|miner>.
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
        const keep = Object.assign({}, CAVE_KINDS)
        const unease = mind.unease
        Object.keys(CAVE_KINDS).forEach(k => { if (k != kind) delete CAVE_KINDS[k] })
        mind.unease = 100
        mind.last = ''
        caveHear(player, mind)
        mind.unease = unease
        Object.assign(CAVE_KINDS, keep)
      }
      return 1
    }))
  })
  event.register(Commands.literal('tnw_cave').requires(source => source.hasPermission(2)).then(sound)
    .then(Commands.literal('fall').executes(context => {
      const ok = startCaveIn(context.source.player)
      context.source.sendSystemMessage(Text.of(ok ? 'Run.' : 'No loose roof here. Stand in a tunnel in plain rock.'))
      return ok ? 1 : 0
    }))
    .then(Commands.literal('info').executes(context => {
      const mind = caveOf(context.source.player)
      context.source.sendSystemMessage(Text.of('unease ' + mind.unease.toFixed(1) + ', digging ' + mind.digs + ' s, next in ' +
        ((mind.next - context.source.server.tickCount) / 20).toFixed(0) + ' s, copying ' + (mind.copy != null)))
      return 1
    })))
})
