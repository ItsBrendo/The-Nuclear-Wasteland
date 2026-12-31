// The 100% page. One quest for every chapter counts the finished quests in it, and the
// last one hands out the Gold Dog Tag, which says who did it, when and in how much time.
// The two endings count as one, because nobody can have both.
// The numbers come from the quest book. When quests are added, change them here too: the
// task's id, the chapter's id and how many quests it has.
// Uses worn_armor.js and life_report.js.
const HUNDRED = {
  '2B2B70318B05BE23': ['16F06B51F7B642AF', 20], // The Wasteland
  '27FEDEDEC433396B': ['2F4D2EC73B851263', 12], // Dead Air
  '2726264D5D0A1A90': ['4A6BE47D04A4894B', 14], // The Silo
  '1E0F7E036F2BCF80': ['24B4727734CB8AF5', 19], // Exodus Protocol
  '2C24C6C73DA7B938': ['289BB8B0B7E31677', 13], // Wren
  '2C4A64BFCE6BA0F0': ['6FF767890DC2CBB6', 17], // Field Manual
  '5419E853DF7E2F7D': ['228FBB5BD2758611', 8], // Ashen Harvests
  '287B5F51C9759AEF': ['76187899378B211D', 9], // Half-Life
  '4990D962C86758A5': ['64126FC41E3BC814', 26], // Night Shift
  '4C4EA613D1C0A63A': ['33D26DA95C38E962', 6], // Perimeter Protocol
  '7981B47329B0CB6E': ['22849A0A01DA4FFC', 19], // Still Standing
  '13F141EEBA5DBE53': ['52376382D01B1569', 12], // Miles of Nothing
  '1E7F3CEC2D37D118': ['3EC290315A7F0A26', 26], // Forging The Future
  '782C4CE4F7BB77B4': ['6BA95CF0D3A101C5', 13], // Moving Parts
  '1ABC851162A837D7': ['501CF977691839D9', 13], // Fragments of Control
  '4AC6722E44E1FAAB': ['5B81F3E1DED0CC9D', 12], // Critical Mass
  '7573A4A94FB7D63D': ['74A8351B1FED58B8', 11], // Below The Silence
  '5169FA710224A543': ['1840DFE08A79555A', 14], // Higher Ground
  '651A6964C79D8F31': ['3332D2091AAEC4BD', 10], // Scale and Bone
}
const HUNDRED_ENDINGS = ['486BB4C32B03E420', '2488B4217C7C201D']
// The task that counts everything, by share: a quarter, half and three quarters.
const HUNDRED_PARTS = { '555E7144FF2EC43D': 68, '1B258C03C1A17338': 137, '331466427C5D644D': 206 }
const HUNDRED_LAST = '4C79751C059D53F5'
const HUNDRED_ALL = 274
// Hale's File, and the part of the rocket workbench that comes with it.
const HALE_QUEST = '37E1BED0FE472D6E'

function questData(player) {
  const file = WornQuestFile.INSTANCE
  return file ? file['getOrCreateTeamData(net.minecraft.world.entity.Entity)'](player) : null
}

function questFinished(player, id) {
  const data = questData(player), file = WornQuestFile.INSTANCE
  if (!data) return false
  const quest = file.getQuest(file.getID(id))
  return quest !== null && data.isCompleted(quest)
}

function hundredIn(player, chapterId) {
  const data = questData(player), file = WornQuestFile.INSTANCE
  if (!data) return 0
  const chapter = file.getChapter(file.getID(chapterId))
  if (!chapter) return 0
  let count = 0, ending = 0
  chapter.quests.forEach(quest => {
    if (!data.isCompleted(quest)) return
    if (HUNDRED_ENDINGS.indexOf(String(quest.codeString)) >= 0) ending = 1
    else count++
  })
  return count + ending
}

function hundredTask(id, most, count) {
  FTBQuestsEvents.customTask(id, event => {
    event.maxProgress = most
    event.checkTimer = 40
    event.check = (task, player) => {
      const now = Math.min(most, count(player))
      if (now > task.progress) task.progress = now
    }
  })
}

function hundredTotal(player) {
  let sum = 0
  for (let id in HUNDRED) sum += Math.min(HUNDRED[id][1], hundredIn(player, HUNDRED[id][0]))
  return sum
}

for (let id in HUNDRED) {
  let chapter = HUNDRED[id][0]
  hundredTask(id, HUNDRED[id][1], player => hundredIn(player, chapter))
}
for (let id in HUNDRED_PARTS) hundredTask(id, HUNDRED_PARTS[id], hundredTotal)

function hundredTag(player) {
  const day = Math.floor(player.server.overworld().dayTime() / 24000) + 1
  const line = (text, color) => JSON.stringify({ text: text, color: color, italic: false })
  return Item.of('kubejs:gold_dog_tag', {
    display: {
      Name: JSON.stringify({ text: player.username, color: 'gold', bold: true, italic: false }),
      Lore: [
        line('Finished every quest in The Nuclear Wasteland.', 'yellow'),
        line('All ' + HUNDRED_ALL + ' of them, by day ' + day + '.', 'gray'),
        line('Played ' + lifeTime(player.stats.playTime) + ' and died ' + player.stats.deaths + ' times.', 'gray')
      ]
    }
  })
}

function hundredParty(player) {
  const server = player.server
  fieldDone(player, 'hundred')
  player.give(hundredTag(player))
  const name = player.username
  server.runCommandSilent('title ' + name + ' times 10 120 30')
  server.runCommandSilent('title ' + name + ' subtitle {"text":"Take a picture of your tag.","color":"yellow"}')
  server.runCommandSilent('title ' + name + ' title {"text":"100%","color":"gold","bold":true}')
  server.runCommandSilent('playsound minecraft:ui.toast.challenge_complete master @a')
  server.runCommandSilent('execute at ' + name + ' run particle minecraft:totem_of_undying ~ ~1 ~ 0.6 1 0.6 0.4 200')
  server.players.forEach(other => other.tell(Text.of('§6' + name + ' finished every quest in The Nuclear Wasteland.')))
}

// Checked again and again instead of once, so nobody misses out who was offline when the
// party finished, or who beat Hale before the workbench needed his computer.
PlayerEvents.tick(event => {
  const { player } = event
  if (player.age % 100 != 30 || !player.alive) return
  const book = fieldBook(player)
  if (book.getInt('guidance') == 0 && questFinished(player, HALE_QUEST)) {
    haleComputer(player)
  }
  if (book.getInt('hundred') == 0 && questFinished(player, HUNDRED_LAST)) {
    hundredParty(player)
  }
})
