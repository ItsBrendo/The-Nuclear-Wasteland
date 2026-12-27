ServerEvents.recipes(event => {
    event.shaped(
        Item.of('minecraft:enchanted_golden_apple', 1),
        [
        'GGG',
        'GAG',
        'GGG'
        ],
        {
        A: 'minecraft:apple',
        G: 'minecraft:gold_block'
        }
    ).id('kubejs:enchanted_golden_apple');
});

