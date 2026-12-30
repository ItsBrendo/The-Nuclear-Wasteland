// For testing: operators can type /tnw_survivor to put one in front of them,
// /tnw_survivor raid to call the dead, and /tnw_survivor remove to take away every
// survivor within 96 blocks of a player. survivors.js does not need this file.
ServerEvents.commandRegistry(event => {
  const { commands: Commands } = event
  event.register(Commands.literal('tnw_survivor').requires(source => source.hasPermission(2)).executes(context => {
    const player = context.source.playerOrException
    const look = player.lookAngle
    survSpawn(player.level, player.x + look.x() * 3, player.y, player.z + look.z() * 3)
    return 1
  }).then(Commands.literal('raid').executes(context => {
    const people = survLoaded.filter(who => who.alive && survState(who) == 'home')
    if (people.length > 0) survCallRaid(context.source.server, context.source.server.overworld(), people)
    return people.length
  })).then(Commands.literal('remove').executes(context => {
    survLoaded.forEach(who => who.discard())
    context.source.server.persistentData.remove('tnw_survivor_raid')
    return survLoaded.length
  })))
})
