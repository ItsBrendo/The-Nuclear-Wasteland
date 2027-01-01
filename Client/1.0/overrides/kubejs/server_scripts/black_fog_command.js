// For testing: operators can type /tnw_fog to call the black fog for tonight, or right now
// between sunset and midnight. The fog does not need this file, so it can be deleted.
ServerEvents.commandRegistry(event => {
  const { commands: Commands } = event
  event.register(Commands.literal('tnw_fog').requires(source => source.hasPermission(2)).executes(context => {
    const server = context.source.server
    const time = server.overworld().dayTime()
    const tonight = time % 24000 < global.tnwFogEnd
    callFog(server.persistentData, Math.floor(time / 24000) + (tonight ? 0 : 1))
    context.source.sendSystemMessage(Text.of('The black fog comes ' + (tonight ? 'tonight.' : 'tomorrow night.')))
    return 1
  }))
})
