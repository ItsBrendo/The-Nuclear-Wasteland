// For testing: operators can type /tnw_figure during the black fog to make the figure come now.
// The figure does not need this file, so it can be deleted.
ServerEvents.commandRegistry(event => {
  const { commands: Commands } = event
  event.register(Commands.literal('tnw_figure').requires(source => source.hasPermission(2)).executes(context => {
    const player = context.source.player
    const shown = global.tnwFogIn(context.source.server.overworld()) && showFigure(player)
    context.source.sendSystemMessage(Text.of(shown ? 'It is here. Turn around.' : 'No fog, or no good place for it near you. Try /tnw_fog, or move a little.'))
    return shown ? 1 : 0
  }))
})
