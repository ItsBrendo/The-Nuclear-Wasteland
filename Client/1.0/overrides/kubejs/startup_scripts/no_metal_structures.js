// Takes easy metal out of every generated structure, whichever mod it comes from.
// Runs once, when a chunk is finished for the first time, so blocks that players place
// are never touched. It also works for new chunks in old worlds.
// Ores, and the raw iron and copper blocks in natural Overworld veins, stay.
// Lapis, redstone, iron doors, iron bars and rails stay too: they give no metal back.
const NM_ForgeRegistries = Java.loadClass('net.minecraftforge.registries.ForgeRegistries')
const NM_ServerLevel = Java.loadClass('net.minecraft.server.level.ServerLevel')
const NM_BlockPos = Java.loadClass('net.minecraft.core.BlockPos')
const NM_HashMap = Java.loadClass('java.util.HashMap')

const NM_METALS = 'iron|gold|copper|steel|bronze|brass|zinc|tin|lead|osmium|silver|nickel|aluminum|electrum|invar|constantan|desh|ostrum|calorite|uranium|uranium238|thorium|platinum|magnesium|boron|lithium|titanium'
const NM_RULES = [
  [/^minecraft:(water_|lava_|powder_snow_)?cauldron$/, 'minecraft:composter'],
  [/^minecraft:(chipped_|damaged_)?anvil$/, 'minecraft:cracked_stone_bricks'],
  [/^minecraft:(hopper|blast_furnace)$/, 'minecraft:smooth_stone'],
  [/^minecraft:gold_block$/, 'minecraft:smooth_sandstone'],
  [/^minecraft:diamond_block$/, 'minecraft:light_blue_concrete'],
  [/^minecraft:emerald_block$/, 'minecraft:green_concrete'],
  [/^minecraft:netherite_block$/, 'minecraft:blackstone'],
  [new RegExp('^[a-z_]+:(' + NM_METALS + ')_block$'), 'minecraft:polished_andesite'],
  [new RegExp('^mekanism:block_(raw_)?(' + NM_METALS + ')$'), 'minecraft:polished_andesite'],
  [new RegExp('^(?!minecraft:raw_iron|minecraft:raw_copper)[a-z_]+:raw_(' + NM_METALS + ')_block$'), 'minecraft:stone']
]
// Raw iron and copper blocks are only natural in the Overworld.
const NM_RAW = /^minecraft:raw_(iron|copper)_block$/

let nmSwap = null
let nmRaw = null
let nmFailed = false
const nmBuild = () => {
  nmRaw = new NM_HashMap()
  const swap = new NM_HashMap()
  const find = id => NM_ForgeRegistries.BLOCKS.getValue(new ResourceLocation(id)).defaultBlockState()
  NM_ForgeRegistries.BLOCKS.getKeys().forEach(key => {
    const id = String(key)
    const rule = NM_RULES.find(r => r[0].test(id))
    if (rule) swap.put(NM_ForgeRegistries.BLOCKS.getValue(key), find(rule[1]))
    if (NM_RAW.test(id)) nmRaw.put(NM_ForgeRegistries.BLOCKS.getValue(key), find('minecraft:stone'))
  })
  nmRaw.putAll(swap)
  nmSwap = swap
}

// Everything is declared here once: this script engine fails on a const inside a block that runs again.
function nmClean(level, chunk) {
  if (nmSwap == null) nmBuild()
  const swap = String(level.dimension) == 'minecraft:overworld' ? nmSwap : nmRaw
  const sections = chunk.getSections()
  const hasMetal = state => swap.containsKey(state.getBlock())
  let i, x, y, z, section, old, to, changed = false
  for (i = 0; i < sections.length; i++) {
    section = sections[i]
    if (section.hasOnlyAir() || !section.maybeHas(hasMetal)) continue
    for (y = 0; y < 16; y++) for (z = 0; z < 16; z++) for (x = 0; x < 16; x++) {
      old = section.getBlockState(x, y, z)
      to = swap.get(old.getBlock())
      if (to == null) continue
      if (old.hasBlockEntity()) chunk.removeBlockEntity(new NM_BlockPos(chunk.getPos().getMinBlockX() + x, chunk.getMinBuildHeight() + i * 16 + y, chunk.getPos().getMinBlockZ() + z))
      section.setBlockState(x, y, z, to)
      changed = true
    }
  }
  if (changed) chunk.setUnsaved(true)
}

ForgeEvents.onEvent('net.minecraftforge.event.level.ChunkEvent$Load', event => {
  if (nmFailed || !event.isNewChunk() || !(event.getLevel() instanceof NM_ServerLevel)) return
  try {
    nmClean(event.getLevel(), event.getChunk())
  } catch (e) {
    nmFailed = true
    console.error('no_metal_structures stopped: ' + e)
  }
})
