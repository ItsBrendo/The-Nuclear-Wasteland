// For testing: operators can type /tnw_storm to call a storm, siren first.
// The storms do not need this file, so it can be deleted.
ServerEvents.commandRegistry(event => {
  const { commands: Commands } = event
  event.register(Commands.literal('tnw_storm').requires(source => source.hasPermission(2)).executes(context => {
    soundSiren(context.source.server)
    return 1
  }))
})
