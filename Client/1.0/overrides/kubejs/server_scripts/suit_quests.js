// The quests between the Launch Key and the silo that ask for a worn radiation suit.
// FTB Quests can only ask whether an item is carried, not whether it is worn.
function suitPieces(player) {
  return [player.headArmorItem, player.chestArmorItem, player.legsArmorItem, player.feetArmorItem]
    .filter(stack => /hazmat|hev_|mekasuit/.test(String(stack.id))).length
}

// The middle of an Ancient City, where the portal stands, is one of the places in hotspots.js.
function inHotCity(player) {
  const place = hotLook(player, 1)
  return place !== null && place.name == 'minecraft:ancient_city' && hotDistance(player, place) < place.spot.burns
}

function needsSuit(id, pieces, city) {
  FTBQuestsEvents.customTask(id, event => {
    event.maxProgress = 1
    event.checkTimer = 20
    event.check = (task, player) => {
      if (suitPieces(player) >= pieces && (!city || inHotCity(player))) task.progress = 1
    }
  })
}

needsSuit('1BFC1E26BDDC7AF9', 1, false) // One Piece at a Time
needsSuit('122BD686ACF3D23B', 3, false) // Almost Covered
needsSuit('48757D049D1DA842', 4, true)  // Back Through the Door
