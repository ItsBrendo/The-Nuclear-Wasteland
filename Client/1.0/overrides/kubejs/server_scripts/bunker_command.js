// For testing, operators only:
// /tnw_bunker dust: cover yourself in dust. /tnw_bunker night: one night passes for every
// survivor at home. /tnw_bunker raiders: a gang walks up to the first survivor's house.
ServerEvents.commandRegistry(event => {
  const { commands: Commands } = event
  event.register(Commands.literal('tnw_bunker').requires(source => source.hasPermission(2)).then(Commands.literal('dust').executes(context => {
    context.source.playerOrException.persistentData.putInt('tnw_dust', DUST_MOST)
    return DUST_MOST
  })).then(Commands.literal('night').executes(context => {
    const people = survLoaded.filter(who => who.alive && survState(who) == 'home')
    people.forEach(who => bunkNight(who))
    return people.length
  })).then(Commands.literal('raiders').executes(context => {
    const people = survLoaded.filter(who => who.alive && survState(who) == 'home')
    const player = context.source.playerOrException, yaw = (player.yaw + 90) / 57.29578
    return gangCome(context.source.server.overworld(), people.length > 0 ? survHome(people[0]) : { x: player.x, y: player.y, z: player.z }, yaw) ? 1 : 0
  })))
})
