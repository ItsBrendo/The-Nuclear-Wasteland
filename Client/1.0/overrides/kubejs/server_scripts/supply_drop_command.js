// For testing: operators can type /tnw_drop to call a supply drop now. The drops do not
// need this file, so it can be deleted.
ServerEvents.commandRegistry(event => {
  const { commands: Commands } = event
  event.register(Commands.literal('tnw_drop').requires(source => source.hasPermission(2)).executes(context => {
    const done = dropCall(context.source.server)
    context.source.sendSystemMessage(Text.of(done ? 'A supply drop is down.' : 'No player in the Overworld, or no room for a crate.'))
    return done ? 1 : 0
  }))
})
