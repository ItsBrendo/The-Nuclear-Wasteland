// NuclearCraft's Rad-X only kept out 9% of the radiation for one minute, so nobody noticed it.
// Here it halves the dose for five minutes. Each effect level is worth 2 points of shielding out of
// the 70 that block everything, so amplifier 17 keeps out 36 of them.
// KubeJS has no event for eating it, so this looks for the effect that Rad-X gives, amplifier 2.
// RadAway gives the same effect with a lower amplifier and is left alone.
const RadXEffect = Java.loadClass('igentuman.nc.setup.Registration').RADIATION_RESISTANCE

PlayerEvents.tick(event => {
  const { player } = event
  if (player.age % 10 != 0) return
  const effect = player.getEffect(RadXEffect.get())
  if (!effect || effect.getAmplifier() != 2) return
  player.potionEffects.add('nuclearcraft:radiation_resistance', 6000, 17, false, true)
})
