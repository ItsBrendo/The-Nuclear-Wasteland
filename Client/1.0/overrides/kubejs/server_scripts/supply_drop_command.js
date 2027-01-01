// For testing: operators can type /tnw_drop to call a supply drop now, or /tnw_drop 5 for
// one like the fifth. It does not count as one of the real drops. The drops do not need
// this file, so it can be deleted.
ServerEvents.commandRegistry(event => {
  const { commands: Commands, arguments: Arguments } = event
  const call = (context, number) => {
    const done = dropCall(context.source.server, number)
    context.source.sendSystemMessage(Text.of(done ? 'Supply drop ' + number + ' is down.' : 'No player in the Overworld, or no room for a crate.'))
    return done ? 1 : 0
  }
  event.register(Commands.literal('tnw_drop').requires(source => source.hasPermission(2))
    .executes(context => call(context, dropCount(context.source.server.persistentData) + 1))
    .then(Commands.argument('number', Arguments.INTEGER.create(event))
      .executes(context => call(context, Math.max(1, Arguments.INTEGER.getResult(context, 'number'))))))
})
