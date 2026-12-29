// The black fog itself. When it comes and what is in it: server_scripts/black_fog.js

// Game time of day when the fog comes and goes. 0 is sunrise, 12000 is sunset.
global.tnwFogStart = 12400
global.tnwFogEnd = 19500

// Is there black fog in this Overworld right now?
global.tnwFogIn = level => {
  const data = level.server.persistentData
  const time = level.dayTime()
  return data.contains('tnw_fog_night') && data.getInt('tnw_fog_night') == Math.floor(time / 24000) &&
    time % 24000 >= global.tnwFogStart && time % 24000 < global.tnwFogEnd
}

// Nobody sleeps through it. The bed still becomes your spawn point.
ForgeEvents.onEvent('net.minecraftforge.event.entity.player.SleepingTimeCheckEvent', event => {
  const player = event.entity
  const level = player.level
  if (level.isClientSide() || String(level.dimension) != 'minecraft:overworld' || !global.tnwFogIn(level)) return
  event.setResult('deny')
  // The game shows its own message first.
  level.server.scheduleInTicks(1, () => player.setStatusMessage(Text.of('§7You cannot sleep. Something is moving out there.')))
})

// Only runs in the game, not on a server. Must be a function: scripts here cannot hold constants inside an "if".
function drawBlackFog() {
  const FogMinecraft = Java.loadClass('net.minecraft.client.Minecraft')
  const FogBus = Java.loadClass('net.minecraftforge.common.MinecraftForge').EVENT_BUS
  const FogPriority = Java.loadClass('net.minecraftforge.eventbus.api.EventPriority')

  // How far you see, in blocks. Indoors and underground it thins out, so a shelter feels safe.
  const FOG_OUTSIDE = 11, FOG_INSIDE = 26, FOG_NORMAL = 128
  const FOG_COLOR = [0.012, 0.012, 0.016]
  // Seconds to roll in and to lift, and to change when you walk through a door.
  const FOG_IN = 35, FOG_OUT = 15, FOG_DOOR = 2

  const FogEffects = Java.loadClass('net.minecraft.world.effect.MobEffects')
  const FogEffect = Java.loadClass('net.minecraft.world.effect.MobEffectInstance')
  const FogStage = Java.loadClass('net.minecraftforge.client.event.RenderLevelStageEvent$Stage')
  const FogClouds = Java.loadClass('net.minecraft.client.CloudStatus')
  const FogMode = Java.loadClass('net.minecraft.client.renderer.FogRenderer$FogMode')

  // From this strength the sky is gone: no moon, stars, sunset or clouds.
  const FOG_HIDES_SKY = 0.62

  const fog = { strength: 0, open: 1, last: 0, darkness: false, clouds: null }
  global.tnwFogOn = false

  const approach = (value, target, step) => value < target ? Math.min(target, value + step) : Math.max(target, value - step)

  // Our handler has to run before the one in TNW Core, which stops the event.
  FogBus.addListener(FogPriority.HIGHEST, false, Java.loadClass('net.minecraftforge.client.event.ViewportEvent$RenderFog'), event => {
    const minecraft = FogMinecraft.getInstance()
    const level = minecraft.level
    if (!level || !minecraft.player || String(level.dimension) != 'minecraft:overworld') {
      fog.strength = 0
      return
    }
    const now = Date.now()
    const passed = minecraft.isPaused() ? 0 : Math.min(1, (now - fog.last) / 1000)
    fog.last = now
    fog.strength = approach(fog.strength, global.tnwFogOn ? 1 : 0, passed / (global.tnwFogOn ? FOG_IN : FOG_OUT))
    if (fog.strength <= 0) return
    // The game draws no sky for a player with Darkness. Ours has it only while the sky is drawn.
    const effects = minecraft.player.activeEffectsMap
    if (event.mode == FogMode.FOG_SKY && fog.strength > FOG_HIDES_SKY && !effects.containsKey(FogEffects.DARKNESS)) {
      effects.put(FogEffects.DARKNESS, new FogEffect(FogEffects.DARKNESS, 20))
      fog.darkness = true
    }
    const sky = level.getBrightness('sky', event.camera.blockPosition)
    fog.open = approach(fog.open, sky < 13 ? 0 : 1, passed / FOG_DOOR)
    const thick = FOG_INSIDE + (FOG_OUTSIDE - FOG_INSIDE) * fog.open
    const far = FOG_NORMAL * Math.pow(thick / FOG_NORMAL, fog.strength)
    // Under water it is already darker than this.
    if (far > event.farPlaneDistance) return
    event.nearPlaneDistance = 0
    event.farPlaneDistance = far
    event.fogShape = 'sphere'
    event.setCanceled(true)
  })

  FogBus.addListener(FogPriority.LOWEST, false, Java.loadClass('net.minecraftforge.client.event.ViewportEvent$ComputeFogColor'), event => {
    if (fog.strength <= 0) return
    // The colour goes faster than the view, or the distance would glow.
    const amount = Math.min(1, fog.strength * 1.6)
    event.red = event.red + (FOG_COLOR[0] - event.red) * amount
    event.green = event.green + (FOG_COLOR[1] - event.green) * amount
    event.blue = event.blue + (FOG_COLOR[2] - event.blue) * amount
  })

  // Clouds ignore the fog, so they are switched off while each picture is drawn.
  FogBus.addListener(FogPriority.LOWEST, false, Java.loadClass('net.minecraftforge.client.event.RenderLevelStageEvent'), event => {
    if (event.stage == FogStage.AFTER_SKY) {
      if (fog.darkness) FogMinecraft.getInstance().player.activeEffectsMap.remove(FogEffects.DARKNESS)
      fog.darkness = false
      if (fog.strength <= FOG_HIDES_SKY || fog.clouds !== null) return
      const clouds = FogMinecraft.getInstance().options.cloudStatus()
      fog.clouds = clouds.get()
      clouds.set(FogClouds.OFF)
    } else if (event.stage == FogStage.AFTER_WEATHER && fog.clouds !== null) {
      FogMinecraft.getInstance().options.cloudStatus().set(fog.clouds)
      fog.clouds = null
    }
  })
}

if (Platform.isClientEnvironment()) drawBlackFog()
