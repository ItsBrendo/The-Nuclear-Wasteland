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
