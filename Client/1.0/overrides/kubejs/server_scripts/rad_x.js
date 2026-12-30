// NuclearCraft's Rad-X only kept out 9% of the radiation for one minute, so nobody noticed it.
// Here it halves what still gets through the player's armour, for five minutes. The strength
// follows the armour, so that a hazmat suit with Rad-X is better but never fully safe.
// 70 points of shielding block everything, and each effect level is worth 2.
// KubeJS has no event for eating it, so this looks for the effect that Rad-X gives, amplifier 2.
// RadAway gives the same effect with a lower amplifier, which starts nothing here.
const RadXEffect = Java.loadClass('igentuman.nc.setup.Registration').RADIATION_RESISTANCE
const RadXShielding = Java.loadClass('igentuman.nc.radiation.data.PlayerRadiation')
const RADX_TICKS = 6000

PlayerEvents.tick(event => {
  const { player } = event
  if (player.age % 10 != 0) return
  const data = player.persistentData
  const effect = player.getEffect(RadXEffect.get())
  let left = data.getInt('tnw_radx')
  // Nothing of ours is running and somebody just ate one, or ate another one.
  if (effect && effect.getAmplifier() == 2 && effect.getDuration() > 1150 && !data.getBoolean('tnw_radx_two')) left = RADX_TICKS + 10
  if (left <= 0) return
  left -= 10
  data.putInt('tnw_radx', Math.max(0, left))
  if (left <= 0) { player.removeEffect(RadXEffect.get()); return }
  const worn = RadXShielding.getRadiationShielding(player, []) - (effect ? (effect.getAmplifier() + 1) * 2 : 0)
  const levels = Math.floor((70 - worn) / 4)
  data.putBoolean('tnw_radx_two', levels == 3)
  if (levels < 1 || effect && effect.getAmplifier() == levels - 1 && Math.abs(effect.getDuration() - left) < 40) return
  if (effect) player.removeEffect(RadXEffect.get())
  player.potionEffects.add('nuclearcraft:radiation_resistance', left, levels - 1, false, true)
})

PlayerEvents.respawned(event => {
  if (!event.keepData) event.player.persistentData.putInt('tnw_radx', 0)
})
