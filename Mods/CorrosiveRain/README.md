# Corrosive Rain

A Forge mod for Minecraft 1.20.1. It must be installed on both the server and the client.

- **Settings for the world:** `<world>/serverconfig/corrosiverain-server.toml`. To set the defaults for new worlds, for example in a modpack, put a copy in `defaultconfigs/`.
- **Settings for looks and sound:** `config/corrosiverain-client.toml`.
- **Commands (operators):** `/corrosiverain start [seconds]`, `/corrosiverain stop`, `/corrosiverain status`.
- **Tags for data packs:**
  - `corrosiverain:acid_proof_armor` (items): armour that acid cannot get through.
  - `corrosiverain:umbrellas` (items): items that keep the holder dry.
  - `corrosiverain:corrosion_proof` (blocks): blocks that never change.
  - `corrosiverain:immune` (entity types): mobs that are never hurt.
- **Resource packs** can replace `textures/environment/acid_rain_green.png`, `acid_rain_yellow.png` and `acid_rain_brown.png`.

The Nuclear Wasteland mod has its own poison rain. When both are installed, Corrosive Rain switches that off and leaves the poison from water on.

## Building

Needs Java 17. Run `./gradlew build`. The mod file appears in `build/libs/`.

`python3 art/make_assets.py` redraws the textures and icon and remakes the sounds.
