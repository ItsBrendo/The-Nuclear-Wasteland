// The ticking near a radiation hotspot. The server says once a second how close it is,
// from 0 to 1. Where the hotspots are: server_scripts/hotspots.js
const HotSound = Java.loadClass('net.minecraft.client.resources.sounds.SimpleSoundInstance')
const HotSource = Java.loadClass('net.minecraft.sounds.SoundSource')
const HotAttenuation = Java.loadClass('net.minecraft.client.resources.sounds.SoundInstance$Attenuation')
const HotRandom = Java.loadClass('net.minecraft.util.RandomSource')
const HotParticles = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')

// Ticks per second at the edge and in the middle.
const HOT_SLOWEST = 0.5
const HOT_FASTEST = 18

const hot = { level: 0, burns: 0, heard: 0 }

NetworkEvents.dataReceived('tnw_hot', event => {
  hot.level = event.data.getDouble('level')
  hot.burns = event.data.getDouble('burns')
  hot.heard = 0
})

// Sparks per game tick in the middle.
const HOT_SPARKS = 0.9

function hotSpark(player) {
  const x = (Math.random() - 0.5) * 14, z = (Math.random() - 0.5) * 14
  Client.level.addParticle(HotParticles.PARTICLE_TYPE.get('nuclearcraft:radiation'), player.x + x, player.y + Math.random() * 4, player.z + z, 0, 0.02, 0)
}

function hotTick(level) {
  // A little lower or higher every time, so it does not sound like a machine gun.
  const pitch = 0.92 + Math.random() * 0.16
  Client.soundManager.play(new HotSound('tnw:geiger_tick', HotSource.PLAYERS, 0.35 + 0.35 * level, pitch, HotRandom.create(), false, 0, HotAttenuation.NONE, 0, 0, 0, true))
}

ClientEvents.tick(event => {
  if (hot.level <= 0 || Client.isPaused()) return
  // The server went quiet: another world, or the connection is gone.
  if (++hot.heard > 60) {
    hot.level = 0
    return
  }
  // Real decay is random, so every game tick rolls for it.
  if (Math.random() < HOT_SLOWEST * Math.pow(HOT_FASTEST / HOT_SLOWEST, hot.level) / 20) hotTick(hot.level)
  // Where it burns, the air sparkles.
  if (Math.random() < hot.burns * HOT_SPARKS) hotSpark(Client.player)
})
