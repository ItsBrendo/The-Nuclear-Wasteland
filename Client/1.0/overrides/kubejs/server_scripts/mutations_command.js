// For testing: operators can type /tnw_mutate to get a random mutation, /tnw_mutate
// night_eyes (or another name) for that one, and /tnw_mutate clear to lose them all.
// mutations.js does not need this file.
ServerEvents.commandRegistry(event => {
  const { commands: Commands } = event
  let command = Commands.literal('tnw_mutate').requires(source => source.hasPermission(2)).executes(context => {
    mutRoll(context.source.playerOrException)
    return 1
  }).then(Commands.literal('clear').executes(context => {
    mutClear(context.source.playerOrException)
    return 1
  }))
  Object.keys(MUTATIONS).forEach(id => {
    command = command.then(Commands.literal(id).executes(context => {
      mutGive(context.source.playerOrException, id)
      return 1
    }))
  })
  event.register(command)
})
