**The rain is not your friend any more.**

Corrosive Rain turns rain into acid you run from. It burns through your health, eats your armour, withers everything green and weathers your base. Find a roof, hold up an umbrella or suit up.

## What it does

- **Burns players.** After a few seconds in the open, acid rain starts to hurt. Any roof keeps you safe.
- **Withers the land.** Exposed grass, flowers, leaves and crops slowly die off. Leaves that players placed are safe.
- **Weakens animals.** By default it leaves them at half a heart, so your farm survives.
- **Corrodes buildings.** You choose how far it goes:
  - **Off:** buildings are never touched.
  - **Cosmetic (default):** copper turns green and bricks crack, but nothing disappears.
  - **Full:** wood, wool and iron bars dissolve too, and stone crumbles.
- **Looks and sounds the part.** New acid rain texture, coloured splashes, rising fumes, tinted fog and a sizzle. Choose green, yellow or brown.

## How to survive it

- **Umbrella:** a cheap emergency shield. Hold it in either hand to stay dry, but be quick: it has only 60 durability, and every hit of acid takes 1. Craft it from 3 wool and 2 sticks.
- **Acid Ward:** an enchantment that makes a piece of armour acid-proof. Four pieces make you immune.
- **Ordinary armour:** blocks some of the acid, but wears down.
- **Hazmat, HEV and space suits** from NuclearCraft, Mekanism and Ad Astra count as acid-proof.

## Everything is configurable

How often rain is acid (from never to always, with a separate chance for thunderstorms), dimensions, biomes, damage, timing, extra effects such as poison, which mobs are hurt, whether anyone can die from it, how much protection helps, umbrella durability, which blocks change into what, and every visual effect.

World settings are in `serverconfig/corrosiverain-server.toml` inside your world folder. Looks and sound are in `config/corrosiverain-client.toml`.

## Commands

`/corrosiverain start [seconds]`, `/corrosiverain stop` and `/corrosiverain status`, for operators.

## Modpacks

Yes, you can use it in your modpack. Put `corrosiverain-server.toml` in `defaultconfigs` to set your own defaults. Tags let you mark armour, umbrellas, blocks and mobs as acid-proof.

Made for [The Nuclear Wasteland](https://www.curseforge.com/minecraft/modpacks/the-nuclear-wasteland) modpack. Needs Forge, on both the server and the client.
