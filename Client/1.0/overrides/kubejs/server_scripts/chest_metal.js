// Metal in other mods' and vanilla structure chests, cut hard. Our own places
// (tnw:...) and the Ancient City set their numbers in their own loot tables.
const CM_TABLES = /^(?!tnw:|minecraft:chests\/ancient_city$)[a-z0-9_.-]+:.*(chest|loot|desert\/).*/
const CM_METAL = /^[a-z0-9_]+:(raw_.*|.*(ingot|nugget|_gem)|(ingot|nugget|raw)_.*|(diamond|emerald|netherite_scrap|ancient_debris)|block_(iron|gold|steel|bronze|osmium|tin|lead).*|.*(iron|gold|diamond|emerald|netherite|copper|steel|desh|ostrum|calorite)_block|.*anvil|cauldron|hopper|blast_furnace)$/
const CM_GEAR = /^(minecraft|thermal|mekanismtools|mekanism|ad_astra|iceandfire):(iron|golden|diamond|netherite|steel|osmium|bronze|silver|dragonsteel_[a-z]+)_(sword|pickaxe|axe|shovel|hoe|helmet|chestplate|leggings|boots|horse_armor)$/

LootJS.modifiers(event => {
  event.addLootTableModifier(CM_TABLES).modifyLoot(Ingredient.of([CM_METAL, CM_GEAR]), item => {
    // One stack in four stays, with half of its items.
    if (Math.random() >= 0.25) return Item.empty
    return item.maxStackSize == 1 ? item : item.withCount(Math.ceil(item.count / 2))
  })
})
