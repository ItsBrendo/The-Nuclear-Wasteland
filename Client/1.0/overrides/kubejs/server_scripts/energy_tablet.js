// The Energy Tablet quests need a charged tablet: at least half full, which a
// Heat Generator on coal does in about two minutes. More charge counts too.
// Mekanism stores Joules: 500,000 J is 200,000 FE, out of 400,000 FE.
const TABLET_JOULES = 500000

function tabletCharge(stack) {
  const data = stack.nbt ? stack.nbt.getCompound('mekData') : null
  if (!data) return 0
  const containers = data.getList('EnergyContainers', 10)
  return containers.size() > 0 ? parseFloat(containers.getCompound(0).getString('stored')) || 0 : 0
}

function needsChargedTablet(id) {
  FTBQuestsEvents.customTask(id, event => {
    event.maxProgress = 1
    event.checkTimer = 20
    event.check = (task, player) => {
      const items = player.inventory.allItems
      for (let i = 0; i < items.length; i++) {
        if (String(items[i].id) == 'mekanism:energy_tablet' && tabletCharge(items[i]) >= TABLET_JOULES) {
          task.progress = 1
          return
        }
      }
    }
  })
}

needsChargedTablet('215F795E258B5119') // Power in Your Hands
needsChargedTablet('3A5C17E94B20D86F') // Wake the Mast
