// priority: -1000
// The second pass of recipe_tags.js, for tags that only our own added recipes use.
ServerEvents.recipes(event => global.prepareRecipeTags(event))
