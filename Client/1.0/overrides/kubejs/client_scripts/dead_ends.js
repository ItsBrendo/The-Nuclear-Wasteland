// Hide items from JEI that can't be made, found or grown in the pack.
// Their creatures, biomes or dimensions don't exist here. The rest got recipes in server_scripts/dead_ends.js.
JEIEvents.hideItems(event => {
  event.hide([
    // Ice and Fire: only dragons, ghosts, liches and gorgons live in the wasteland
    /^iceandfire:(?!pixie_dust|pixie_jar_empty|frost_troll|troll_leather_frost|troll_tusk|banner_pattern_troll).*(amphithere|cockatrice|cyclops|deathworm|hippocampus|hippogryph|hydra|myrmex|pixie|siren|stymphalian|troll_).*/,
    /^iceandfire:(?!sea_serpent_fang)(sea_?serpent|tide_|dread_queen|dread_portal|dread_spawner|dreadwood|spawn_egg_sea).*/,
    /^iceandfire:banner_pattern_(bird|eye|fae|mermaid|weezer)$/,
    /^iceandfire:(weezer_blue_album|sapphire_ore)$/,
    // Biomes O' Plenty Nether, End and cave biomes
    /^biomesoplenty:(blackstone_(bulb|spines)|brimstone_(bud|cluster|fumarole)|eyebulb|hair|pus_bubble|huge_clover_petal)$/,
    /^biomesoplenty:(mossy_black_sand|origin_grass_block|spider_egg|stringy_cobweb|music_disc_wanderer)$/,
    // Quark ocean, Nether, End and jungle finds
    /^quark:(chorus_(twist|weeds)|.*crab_(leg|shell)|dragon_scale|duskbound_.*|dusky_myalite|myalite_crystal|egg_parrot_.*|soul_bead|monster_box)$/,
    // Vanilla Nether, End, swamp and desert finds
    /^minecraft:(chorus_plant|piglin_head|sniffer_egg|turtle_egg|frogspawn|suspicious_sand|suspicious_gravel|end_portal_frame)$/,
    /^minecraft:(piglin|globe)_banner_pattern$/,
    // Drops of the mutants that are switched off
    /^mutantmonsters:(creeper_shard|creeper_minion_tracker|hulk_hammer)$/,
    // No recipe and no source in these versions of the mods
    /^ad_astra:(encased_)?(etrium_.*|etrionic_core)$/,
    /^ad_astra:photovoltaic_vesnium_cell$/,
    /^thermal:(deepslate_)?(ruby|sapphire)_(ore|dust|gear)$/,
    /^mysticalagriculture:(chrome|mithril|peridot|rubber)_(seeds|essence)$/,
    /^nuclearcraft:(anti.*|alugentum_dust|c_mn_blend_dust|erbium_dust|samarium_dust|terbium_dust|ytterbium_dust|glueballs|tauonium|positronium)$/,
    /^nuclearcraft:(heavy_spallation_waste|light_spallation_waste|source_calcium_48|source_iridium_192|super_alloy_ingot|tungsten_carbide_ingot|sic_fiber)$/,
    /^nuclearcraft:(ring_accelerator_controller|msr_controller|heat_exchanger|supercold_ice_block|dummy_turbine_blade|empty|empty_sink|black_hole|dominos)$/,
    /^nuclearcraft:(end_of_the_world|hyperspace|money_for_nothing|wanderer)$/,
    /^pamhc2crops:(frost|tropical|windy)garden$/
  ]);
});
