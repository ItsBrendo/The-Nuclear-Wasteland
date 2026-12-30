// FTB Quests only looks at the 36 inventory slots, so a quest that asks for
// armour never completes for a player who is already wearing it. The first
// RadAway sits behind one of those quests. This counts worn pieces as well.
const WornQuestFile = Java.loadClass('dev.ftb.mods.ftbquests.quest.ServerQuestFile')
const WornItemTask = Java.loadClass('dev.ftb.mods.ftbquests.quest.task.ItemTask')
const WornArmor = Java.loadClass('net.minecraft.world.item.ArmorItem')

// The quest file is loaded again when a world starts or the quests are edited.
let wornFile = null
let wornTasks = []

function armorTasks(file) {
  if (file !== wornFile || wornTasks.length == 0) {
    wornFile = file
    wornTasks = []
    file.getAllTasks().forEach(task => {
      if (task instanceof WornItemTask && task.getItemStack().getItem() instanceof WornArmor && !task.consumesResources()) wornTasks.push(task)
    })
  }
  return wornTasks
}

PlayerEvents.tick(event => {
  const player = event.player
  if (player.age % 40 != 0) return
  const worn = [player.headArmorItem, player.chestArmorItem, player.legsArmorItem, player.feetArmorItem].filter(stack => !stack.empty)
  if (worn.length == 0) return
  const file = WornQuestFile.INSTANCE
  if (!file) return
  const data = file['getOrCreateTeamData(net.minecraft.world.entity.Entity)'](player)
  if (data.isLocked()) return
  armorTasks(file).forEach(task => {
    if (task.getMaxProgress() > 1 || data.isCompleted(task) || !data.canStartTasks(task.getQuest())) return
    if (worn.some(stack => task.test(stack))) data.setProgress(task, 1)
  })
})

// Quests that ask for iron or diamond armour also take anything as good. Players who
// went straight to osmium never finished the iron quest, which kept its RadAway and the
// whole radiation chapter from them. Good means that a full set of that material has at
// least as many armour points as iron (15) or diamond (20).
// Key: the task's id. slot: HELMET, CHESTPLATE, LEGGINGS, BOOTS or PAXEL.
const OR_BETTER = {
  '288F2B3C6663BE9A': { slot: 'PAXEL', points: 0 },        // Forged in Fallout
  '0495E479BF44E679': { slot: 'HELMET', points: 15 },
  '4C60023826DA7834': { slot: 'CHESTPLATE', points: 15 },
  '116F2983001B1414': { slot: 'LEGGINGS', points: 15 },
  '52AF630961D1E95F': { slot: 'BOOTS', points: 15 },
  '723A6C91BB622F4D': { slot: 'CHESTPLATE', points: 20 }   // No Place for Iron
}
const BetterTypes = Java.loadClass('net.minecraft.world.item.ArmorItem$Type')
const BetterTiered = Java.loadClass('net.minecraft.world.item.TieredItem')

function goodEnough(stack, wanted) {
  const item = stack.item
  if (wanted.slot == 'PAXEL') return String(stack.id).endsWith('_paxel') && item instanceof BetterTiered && item.getTier().getLevel() >= 2
  if (!(item instanceof WornArmor) || String(item.getType()) != wanted.slot) return false
  // The HEV Suit and the MekaSuit have few armour points of their own, because their
  // charge does the work. Both are much better than diamond.
  if (/^(nuclearcraft:hev_|mekanism:mekasuit_)/.test(String(stack.id))) return true
  let points = 0
  BetterTypes.values().forEach(type => { points += item.getMaterial().getDefenseForType(type) })
  return points >= wanted.points
}

PlayerEvents.tick(event => {
  const player = event.player
  if (player.age % 40 != 20) return
  const file = WornQuestFile.INSTANCE
  if (!file) return
  const data = file['getOrCreateTeamData(net.minecraft.world.entity.Entity)'](player)
  if (data.isLocked()) return
  let stacks = null
  Object.keys(OR_BETTER).forEach(id => {
    let task = file.getTask(file.getID(id))
    if (!task || data.isCompleted(task) || !data.canStartTasks(task.getQuest())) return
    if (stacks === null) {
      stacks = [player.headArmorItem, player.chestArmorItem, player.legsArmorItem, player.feetArmorItem]
      player.inventory.allItems.forEach(stack => { stacks.push(stack) })
      stacks = stacks.filter(stack => !stack.empty)
    }
    if (stacks.some(stack => goodEnough(stack, OR_BETTER[id]))) data.setProgress(task, task.getMaxProgress())
  })
})
