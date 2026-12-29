// The overworld Ancient Debris only drops for items the game calls a pickaxe.
// Paxels, drills and the like break it and get nothing, so drop it for them.
const $PickaxeItem = Java.loadClass('net.minecraft.world.item.PickaxeItem')
const $Blocks = Java.loadClass('net.minecraft.world.level.block.Blocks')

BlockEvents.broken('ancient_debris_in_overworld:ancient_debris_in_overworld', event => {
  const { player, block } = event
  if (!player || player.creative) return
  const tool = player.mainHandItem
  if (tool.item instanceof $PickaxeItem) return
  if (!tool.isCorrectToolForDrops($Blocks.ANCIENT_DEBRIS.defaultBlockState())) return
  block.popItem('minecraft:ancient_debris')
})
