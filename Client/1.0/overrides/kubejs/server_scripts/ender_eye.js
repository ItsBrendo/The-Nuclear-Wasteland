// There are no strongholds to look for: The End is not part of this pack.
// Eyes of Ender fly to the nearest Ancient City instead, whose centre is the
// great frame that opens the Otherside.
ServerEvents.tags('worldgen/structure', event => {
  event.removeAll('minecraft:eye_of_ender_located');
  event.add('minecraft:eye_of_ender_located', 'minecraft:ancient_city');
});
