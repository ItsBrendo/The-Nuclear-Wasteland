// priority: 1000
// KubeJS builds recipes on several threads at once, and Forge's tag list isn't safe for that: when
// two threads ask for a new tag at the same moment, one tag is lost and its recipe never works again
// until the next restart. It broke 12 to 78 NuclearCraft and Mekanism recipes on every server start.
// Asking for every tag here first, on one thread, means nothing is left to create later.
// This has to run before every other recipe script: event.remove({ output: ... }) already builds
// recipes on several threads. recipe_tags_last.js runs it again for tags the scripts add themselves.
global.prepareRecipeTags = event => {
  const RegistryManager = Java.loadClass('net.minecraftforge.registries.RegistryManager')
  const Pattern = Java.loadClass('java.util.regex.Pattern')
  const LinkedHashSet = Java.loadClass('java.util.LinkedHashSet')

  const names = new LinkedHashSet()
  const tag = Pattern.compile('"tag":"(?<name>[a-z0-9_.-]+:[a-z0-9_./-]+)"')
  event.forEachRecipe({}, recipe => {
    const found = tag.matcher(recipe.json.toString())
    while (found.find()) names.add(found.group('name'))
  })

  const registries = ['minecraft:item', 'minecraft:fluid', 'mekanism:gas', 'mekanism:infuse_type', 'mekanism:pigment', 'mekanism:slurry']
  registries.forEach(id => {
    const registry = RegistryManager.ACTIVE.getRegistry(Utils.id(id))
    if (!registry) return
    const tags = registry.tags()
    names.forEach(name => tags.getTag(tags.createTagKey(Utils.id(name))))
  })
  console.info(`Prepared ${names.size()} recipe tags`)
}

ServerEvents.recipes(event => global.prepareRecipeTags(event))
