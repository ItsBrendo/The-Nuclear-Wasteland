// Right-click with a pickaxe to place a torch from your inventory.
// Only with an empty offhand: a shield or a block there keeps its own right click.
const TorchContext = Java.loadClass('net.minecraft.world.item.context.UseOnContext')
const TorchHand = Java.loadClass('net.minecraft.world.InteractionHand')
const TorchClip = Java.loadClass('net.minecraft.world.level.ClipContext')
const TorchClipBlock = Java.loadClass('net.minecraft.world.level.ClipContext$Block')
const TorchClipFluid = Java.loadClass('net.minecraft.world.level.ClipContext$Fluid')
const TORCHES = ['minecraft:torch', 'minecraft:soul_torch']

// This event only comes when the block itself did not use the click, so chests and doors still open.
ItemEvents.rightClicked(event => {
  const { player, level, item } = event
  if (String(event.hand) != 'MAIN_HAND' || !item.hasTag('minecraft:pickaxes')) return
  if (player.crouching || !player.offHandItem.empty) return
  const torch = player.inventory.allItems.find(stack => TORCHES.indexOf(String(stack.id)) >= 0)
  if (!torch) return
  const eye = player.getEyePosition(1)
  const end = eye.add(player.getViewVector(1).scale(player.getBlockReach()))
  const hit = level.clip(new TorchClip(eye, end, TorchClipBlock.OUTLINE, TorchClipFluid.NONE, player))
  if (String(hit.type) != 'BLOCK') return
  const done = torch.useOn(new TorchContext(level, player, TorchHand.MAIN_HAND, torch, hit))
  if (!done.consumesAction()) return
  const pos = hit.blockPos
  player.swing(TorchHand.MAIN_HAND, true)
  player.server.runCommandSilent('execute in ' + level.dimension + ' run playsound minecraft:block.wood.place block @a ' + pos.x + ' ' + pos.y + ' ' + pos.z + ' 0.8 1')
})
