// For testing: /tnw_fall [weather|cargo|reactor] brings a satellite down near you, /tnw_land
// adds one block of growth to the nearest green, /tnw_land ask makes Wren ask the question.
// Nothing needs this file, so it can be deleted.
ServerEvents.commandRegistry(event => {
  const { commands: Commands, arguments: Arguments } = event
  const op = name => Commands.literal(name).requires(source => source.hasPermission(2))
  const fall = op('tnw_fall').executes(context => fallTry(context.source.server) ? 1 : 0)
  Object.keys(FALL_KINDS).forEach(kind => {
    fall.then(Commands.literal(kind).then(Commands.argument('x', Arguments.INTEGER.create(event)).then(Commands.argument('z', Arguments.INTEGER.create(event)).executes(context =>
      fallCall(context.source.server, Arguments.INTEGER.getResult(context, 'x'), Arguments.INTEGER.getResult(context, 'z'), kind) ? 1 : 0))))
  })
  event.register(fall)
  event.register(op('tnw_land').executes(context => {
    const at = context.source.position, land = landNear(context.source.server, at.x(), at.z(), 64)
    if (land === null || land.getInt('radius') >= LAND_MOST) return 0
    landGrow(context.source.server, land)
    return 1
  }).then(Commands.literal('ask').executes(context => {
    landAsk(context.source.player)
    return 1
  })))
})
