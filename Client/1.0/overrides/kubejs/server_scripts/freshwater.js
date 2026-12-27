ServerEvents.recipes(event => {
  // Remove recipes
  event.remove({output: 'pamhc2foodextended:couscousitem'});
  event.remove({output: 'pamhc2foodcore:freshwateritem'});
  event.remove({output: 'pamhc2foodcore:freshmilkitem'});
  event.remove({output: 'pamhc2foodcore:doughitem'});
  event.remove({output: 'pamhc2foodcore:saltitem'});
  event.remove({output: 'pamhc2foodcore:stockitem'});
  event.remove({output: 'pamhc2foodextended:vegemiteitem'});
  event.remove({output: 'pamhc2foodextended:hoisinsauceitem'});
  event.remove({output: 'pamhc2foodextended:oystersauceitem'});
  event.remove({output: 'pamhc2foodextended:soysauceitem'});
  event.remove({output: 'pamhc2foodextended:sauerbratenitem'});
  event.remove({output: 'pamhc2foodextended:strawberrysodaitem'});
  event.remove({output: 'pamhc2foodextended:rootbeersodaitem'});
  event.remove({output: 'pamhc2foodextended:lemonlimesodaitem'});
  event.remove({output: 'pamhc2foodextended:gingersodaitem'});
  event.remove({output: 'pamhc2foodcore:fruitpunchitem'});

  // Furnace and campfire for Fresh Water (strict NBT, 30s)
  event.smelting('pamhc2foodcore:freshwateritem',
    Item.of('woodenbucket:wooden_bucket', '{Damage:0,Fluid:{Amount:1000,FluidName:"minecraft:water"}}').strongNBT().toJson()
  ).xp(1.0).cookingTime(600);
  event.campfireCooking('pamhc2foodcore:freshwateritem',
    Item.of('woodenbucket:wooden_bucket', '{Damage:0,Fluid:{Amount:1000,FluidName:"minecraft:water"}}').strongNBT().toJson()
  ).xp(1.0).cookingTime(600);

  // Fresh Milk (wooden bucket) (strict NBT, needs paper)
  event.shapeless('pamhc2foodcore:freshmilkitem', [
    Item.of('woodenbucket:wooden_bucket', '{Damage:0,Fluid:{Amount:1000,FluidName:"minecraft:milk"},BucketContent:"minecraft:milk"}').strongNBT().toJson(),
    'minecraft:paper'
  ]);

  // Dough
  event.shapeless('pamhc2foodcore:doughitem', [
    'pamhc2foodcore:mixingbowlitem',
    'pamhc2foodcore:flouritem',
    'pamhc2foodcore:freshwateritem'
  ]);

  // Salt
  event.shapeless('pamhc2foodcore:saltitem', [
    'pamhc2foodcore:potitem',
    'pamhc2foodcore:freshwateritem'
  ]);

  // Stock
  event.shapeless('pamhc2foodcore:stockitem', [
    'pamhc2foodcore:potitem',
    'pamhc2crops:celeryitem',
    'minecraft:carrot',
    'pamhc2crops:onionitem',
    'pamhc2foodcore:freshwateritem'
  ]);

  // Vegemite
  event.shapeless('pamhc2foodextended:vegemiteitem', [
    'pamhc2foodcore:potitem',
    'minecraft:sugar',
    'pamhc2crops:barleyitem',
    'pamhc2foodcore:freshwateritem',
    'pamhc2crops:spiceleafitem'
  ]);

  // Hoisin Sauce
  event.shapeless('pamhc2foodextended:hoisinsauceitem', [
    'pamhc2foodcore:saucepanitem',
    'pamhc2crops:soybeanitem',
    'pamhc2crops:garlicitem',
    'pamhc2crops:chilipepperitem',
    'pamhc2foodcore:freshwateritem'
  ]);

  // Oyster Sauce
  event.shapeless('pamhc2foodextended:oystersauceitem', [
    'pamhc2foodcore:saucepanitem',
    '#forge:rawfish',
    '#forge:salt',
    'pamhc2foodcore:freshwateritem'
  ]);

  // Soy Sauce
  event.shapeless('pamhc2foodextended:soysauceitem', [
    'pamhc2foodcore:saucepanitem',
    'pamhc2crops:soybeanitem',
    '#forge:salt',
    'pamhc2foodcore:freshwateritem'
  ]);

  // Sauerbraten
  event.shapeless('pamhc2foodextended:sauerbratenitem', [
    'pamhc2foodcore:saucepanitem',
    '#forge:rawmeats',
    '#forge:vinegar',
    'pamhc2foodcore:freshwateritem',
    '#forge:crops/spiceleaf',
    '#forge:crops/potato'
  ]);

  // Strawberry Soda
  event.shapeless('pamhc2foodextended:strawberrysodaitem', [
    'pamhc2foodcore:potitem',
    'pamhc2foodcore:freshwateritem',
    '#forge:sugar',
    '#forge:crops/strawberry'
  ]);

  // Root Beer
  event.shapeless('pamhc2foodextended:rootbeersodaitem', [
    'pamhc2foodcore:potitem',
    'pamhc2foodcore:freshwateritem',
    '#forge:sugar',
    'pamhc2foodextended:ediblerootitem'
  ]);

  // Lemon Lime Soda
  event.shapeless('pamhc2foodextended:lemonlimesodaitem', [
    'pamhc2foodcore:potitem',
    'pamhc2foodcore:freshwateritem',
    '#forge:sugar',
    '#forge:crops/lemon',
    '#forge:crops/lime'
  ]);

  // Ginger Soda
  event.shapeless('pamhc2foodextended:gingersodaitem', [
    'pamhc2foodcore:potitem',
    'pamhc2foodcore:freshwateritem',
    '#forge:sugar',
    '#forge:crops/ginger'
  ]);

  // Fruit Punch
  event.shapeless('pamhc2foodcore:fruitpunchitem', [
    'pamhc2foodcore:potitem',
    'pamhc2foodcore:freshwateritem',
    '#forge:crops/apple',
    '#forge:crops/orange',
    '#forge:crops/pineapple'
  ]);

  // Remove cake recipe that uses wooden milk buckets from bucketlib
  event.remove({ id: 'bucketlib:cake' });
});