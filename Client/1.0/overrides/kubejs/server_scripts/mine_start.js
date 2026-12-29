// The start: new worlds get a small, sealed piece of collapsed mine just under
// the surface, near the world spawn. New players wake up in it and dig their way
// out. Players who die without a bed wake up there again.
// Worlds that were made before this script keep their normal surface start.
//
// The world spawn itself is not moved. The mine is kept outside spawn protection,
// because on a server with operators nobody else can break blocks in there.

const MINE_DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]]
const MINE_FACING = ['east', 'south', 'west', 'north']
const MINE_YAW = [-90, 0, 90, 180]

// How far the mine floor is below the ground at the way out.
const MINE_DEPTH = 10
// Below this height the ground is full of monsters.
const MINE_LOWEST = 51
// Inside of the room: x 0 to 6, y 0 to 2, z 0 to 4. The way out starts at x 7, z 2.
const ROOM_X = 6, ROOM_Y = 2, ROOM_Z = 4, DOOR_X = 7, DOOR_Z = 2
const MAX_STEPS = 17

const MineHeightmap = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap$Types')

// From a spot inside the mine to a position in the world.
function mineAt(mine, x, y, z) {
  const d = MINE_DIRS[mine.dir]
  return [mine.x + x * d[0] - z * d[1], mine.y + y, mine.z + x * d[1] + z * d[0]]
}

function mineBlock(level, mine, x, y, z) {
  const p = mineAt(mine, x, y, z)
  return level.getBlock(p[0], p[1], p[2])
}

function isSolidGround(block) {
  const state = block.blockState
  return state.fluidState.isEmpty() && state.isSolidRender(block.level, block.pos)
}

// What the ground is made of where nothing was built.
const MINE_NATURAL = /^(biomesoplenty:dried_salt|minecraft:(dirt|coarse_dirt|rooted_dirt|grass_block|gravel|clay|stone|granite|diorite|andesite|tuff|calcite|dripstone_block)|.*_ore)$/

// The top block of the ground at a column, or null where there is water, a tree or a building.
function groundAt(level, x, z) {
  const y = level.getHeight(MineHeightmap.MOTION_BLOCKING_NO_LEAVES, x, z) - 1
  const top = String(level.getBlock(x, y, z).id)
  return top == 'biomesoplenty:dried_salt' || top == 'minecraft:dirt' || top == 'minecraft:coarse_dirt' ||
    top == 'minecraft:grass_block' || top == 'minecraft:stone' ? y : null
}

// Returns a mine that fits here, or null. The way out climbs one block for every
// block forward, so it needs ground that is neither a cliff nor a hole.
function tryMine(level, exitX, exitZ, dir, strict) {
  const ground = groundAt(level, exitX, exitZ)
  if (ground === null || ground - MINE_DEPTH < MINE_LOWEST) return null
  const d = MINE_DIRS[dir]
  const back = DOOR_X + MINE_DEPTH + 1
  const mine = {
    x: exitX - back * d[0] + DOOR_Z * d[1],
    y: ground - MINE_DEPTH,
    z: exitZ - back * d[1] - DOOR_Z * d[0],
    dir: dir,
    steps: 0
  }
  // The room needs a thick roof everywhere.
  for (let x = -2; x <= ROOM_X + 2; x += 2) {
    for (let z = -2; z <= ROOM_Z + 2; z += 2) {
      let p = mineAt(mine, x, 0, z)
      let g = groundAt(level, p[0], p[2])
      if (g === null || g < mine.y + ROOM_Y + 4) return null
    }
  }
  for (let i = 1; i <= MAX_STEPS && !mine.steps; i++) {
    let p = mineAt(mine, DOOR_X + i, 0, DOOR_Z)
    let g = groundAt(level, p[0], p[2])
    if (g === null) return null
    if (mine.y + i > g) mine.steps = i
  }
  if (mine.steps < 6) return null
  // No caves, blood or water next to the room or the way out, and no ruins or their footings.
  let holes = 0
  const look = (x, y, z) => {
    const block = mineBlock(level, mine, x, y, z)
    if (!block.blockState.fluidState.isEmpty()) holes += 1000
    else if (!MINE_NATURAL.test(String(block.id)) && String(block.id) != 'minecraft:air' && String(block.id) != 'minecraft:cave_air') holes += 1000
    else if (!isSolidGround(block)) holes++
  }
  for (let x = -2; x <= ROOM_X + 2; x++) {
    for (let y = -2; y <= ROOM_Y + 2; y++) {
      for (let z = -2; z <= ROOM_Z + 2; z++) look(x, y, z)
    }
    if (holes > (strict ? 0 : 60)) return null
  }
  for (let i = 0; i < mine.steps - 3; i++) {
    for (let y = i - 1; y <= i + 2; y++) {
      for (let z = -1; z <= 1; z++) look(DOOR_X + i, y, DOOR_Z + z)
    }
  }
  return holes > (strict ? 0 : 60) ? null : mine
}

// Looks for a place in rings around the world spawn.
function findMine(level, spawn) {
  const nearest = Math.max(24, level.server.spawnProtectionRadius + 24)
  for (let strict of [true, false]) {
    for (let r = nearest; r <= Math.max(112, nearest + 8); r += 8) {
      for (let a = 0; a < 16; a++) {
        let x = Math.round(spawn.x + r * Math.cos(a * 0.3927))
        let z = Math.round(spawn.z + r * Math.sin(a * 0.3927))
        for (let dir = 0; dir < 4; dir++) {
          let mine = tryMine(level, x, z, dir, strict)
          if (mine) return mine
        }
      }
    }
  }
  return null
}

// Always the same rubble in the same mine.
function pickOne(list, x, y, z) {
  const n = Math.abs((x * 73856093) ^ (y * 19349663) ^ (z * 83492791))
  return list[n % list.length]
}
const MINE_WALL = ['biomesoplenty:dried_salt', 'biomesoplenty:dried_salt', 'minecraft:tuff', 'minecraft:andesite', 'minecraft:tuff', 'minecraft:packed_mud']
// Everything on the way out can be dug by hand in about a second.
const MINE_RUBBLE = ['minecraft:coarse_dirt', 'minecraft:coarse_dirt', 'minecraft:rooted_dirt']

// The cells of one step of the way out: three high, so there is room to jump up.
function eachStepCell(level, mine, i, work) {
  const p = mineAt(mine, DOOR_X + i, 0, DOOR_Z)
  const ground = level.getHeight(MineHeightmap.MOTION_BLOCKING_NO_LEAVES, p[0], p[2]) - 1 - mine.y
  for (let y = i; y <= i + 2; y++) {
    // The last two blocks under the sky stay as they are.
    if (y <= ground - 2) work(DOOR_X + i, y, DOOR_Z)
  }
}

function buildMine(level, mine) {
  const put = (x, y, z, id, props) => {
    const block = mineBlock(level, mine, x, y, z)
    if (props) block.set(id, props)
    else block.set(id)
  }
  const along = mine.dir % 2 == 0 ? 'east_west' : 'north_south'
  const across = mine.dir % 2 == 0 ? 'z' : 'x'

  // Close every hole around the room first, then dig it out.
  for (let x = -2; x <= ROOM_X + 2; x++) {
    for (let y = -2; y <= ROOM_Y + 2; y++) {
      for (let z = -2; z <= ROOM_Z + 2; z++) {
        let inside = x >= 0 && x <= ROOM_X && y >= 0 && y <= ROOM_Y && z >= 0 && z <= ROOM_Z
        let wall = x >= -1 && x <= ROOM_X + 1 && y >= -1 && y <= ROOM_Y + 1 && z >= -1 && z <= ROOM_Z + 1
        if (inside) put(x, y, z, 'minecraft:air')
        else if (wall) put(x, y, z, pickOne(MINE_WALL, x, y, z))
        else if (!isSolidGround(mineBlock(level, mine, x, y, z))) put(x, y, z, 'biomesoplenty:dried_salt')
      }
    }
  }
  for (let i = 0; i < mine.steps; i++) {
    let open = i == 3 || i == 4 || i > 6
    eachStepCell(level, mine, i, (x, y, z) => {
      for (let side of [-1, 1]) {
        if (!isSolidGround(mineBlock(level, mine, x, y, z + side))) put(x, y, z + side, 'biomesoplenty:dried_salt')
      }
      if (y == i && !isSolidGround(mineBlock(level, mine, x, y - 1, z))) put(x, y - 1, z, 'biomesoplenty:dried_salt')
      if (y == i + 2 && !isSolidGround(mineBlock(level, mine, x, y + 1, z))) put(x, y + 1, z, 'biomesoplenty:dried_salt')
      put(x, y, z, open ? 'minecraft:air' : pickOne(MINE_RUBBLE, x, y, z))
    })
  }

  // Timber supports.
  for (let x of [1, 5]) {
    for (let z = 0; z <= ROOM_Z; z++) put(x, 2, z, 'minecraft:dark_oak_log', { axis: across })
    for (let z of [0, ROOM_Z]) {
      put(x, 0, z, 'minecraft:dark_oak_fence')
      put(x, 1, z, 'minecraft:dark_oak_fence')
    }
  }
  // The tunnel behind you is gone.
  for (let z = 0; z <= ROOM_Z; z++) put(0, 0, z, pickOne(['minecraft:tuff', 'minecraft:coarse_dirt'], 0, 0, z))
  for (let z of [0, 1, 3]) put(0, 1, z, pickOne(['minecraft:coarse_dirt', 'minecraft:tuff'], 0, 1, z))
  put(0, 2, 0, 'minecraft:coarse_dirt')
  put(0, 2, 4, 'minecraft:cobweb')
  put(6, 2, 0, 'minecraft:cobweb')

  for (let x = 1; x <= ROOM_X; x++) put(x, 0, 1, 'minecraft:rail', { shape: along })
  put(3, 2, 1, 'minecraft:lantern', { hanging: 'true' })
  put(6, 0, 4, 'minecraft:lantern')
  put(2, 0, 4, 'minecraft:skeleton_skull', { rotation: String((mine.dir * 4 + 9) % 16) })
  put(3, 0, 4, 'minecraft:barrel', { facing: 'up' })
  mineBlock(level, mine, 3, 0, 4).mergeEntityData({
    Items: [{ Slot: 12, id: 'minecraft:coal', Count: 2 }, { Slot: 14, id: 'minecraft:stick', Count: 4 }]
  })
  put(6, 1, 3, 'minecraft:dark_oak_wall_sign', { facing: MINE_FACING[(mine.dir + 2) % 4] })
  mineBlock(level, mine, 6, 1, 3).mergeEntityData({
    front_text: { color: 'yellow', has_glowing_text: 1, messages: ['{"text":""}', '{"text":"WAY OUT","bold":true}', '{"text":"<- UP","bold":true}', '{"text":""}'] }
  })
  const cart = level.createEntity('minecraft:minecart')
  const c = mineAt(mine, 4, 0, 1)
  cart.setPosition(c[0] + 0.5, c[1] + 0.1, c[2] + 0.5)
  cart.spawn()
}

function loadMine(server) {
  const data = server.persistentData.getCompound('tnw_mine')
  return data.getBoolean('built') ? {
    x: data.getInt('x'), y: data.getInt('y'), z: data.getInt('z'), dir: data.getInt('dir'), steps: data.getInt('steps')
  } : null
}

ServerEvents.loaded(event => {
  const { server } = event
  if (server.persistentData.contains('tnw_mine')) return
  const level = server.overworld()
  let mine = null
  // The game time is still 0 only when the world has just been made.
  if (level.time < 100) {
    mine = findMine(level, level.sharedSpawnPos)
    if (mine) {
      buildMine(level, mine)
      console.info('Built the mine at ' + mine.x + ' ' + mine.y + ' ' + mine.z)
    } else console.warn('No room for the mine near the world spawn. Players start on the surface.')
  }
  server.persistentData.put('tnw_mine', mine ?
    { built: true, x: mine.x, y: mine.y, z: mine.z, dir: mine.dir, steps: mine.steps } : { built: false })
})

// Makes the mine safe again: no monsters inside, and the bottom of the way out caved in.
// Only empty cells are filled, so anything a player built there stays.
function resetMine(level, mine) {
  const a = mineAt(mine, -1, -1, -1), b = mineAt(mine, DOOR_X + 5, 6, ROOM_Z + 1)
  const box = AABB.of(Math.min(a[0], b[0]), a[1], Math.min(a[2], b[2]), Math.max(a[0], b[0]) + 1, b[1] + 1, Math.max(a[2], b[2]) + 1)
  const near = level.getEntitiesWithin(box)
  near.forEach(e => { if (e.monster) e.discard() })
  const people = near.filter(e => e.player)
  for (let i = 0; i <= 2; i++) {
    eachStepCell(level, mine, i, (x, y, z) => {
      const block = mineBlock(level, mine, x, y, z)
      if (String(block.id) != 'minecraft:air') return
      const cell = AABB.of(block.x, block.y, block.z, block.x + 1, block.y + 1, block.z + 1)
      if (people.some(p => p.boundingBox.intersects(cell))) return
      block.set(pickOne(MINE_RUBBLE, x, y, z))
    })
  }
}

// Puts the player in the room. Returns false when players have filled it up.
const MINE_BEDS = [[2, 2], [2, 3], [3, 3], [3, 2], [4, 2], [4, 3], [5, 2], [5, 3], [6, 2]]
function wakeInMine(player, mine) {
  const level = player.server.overworld()
  const free = MINE_BEDS.filter(s => {
    for (let y = 0; y <= 1; y++) {
      let block = mineBlock(level, mine, s[0], y, s[1])
      if (!block.blockState.getCollisionShape(level, block.pos).isEmpty() || !block.blockState.fluidState.isEmpty()) return false
    }
    return isSolidGround(mineBlock(level, mine, s[0], -1, s[1]))
  })
  if (free.length == 0) return false
  resetMine(level, mine)
  const others = level.getPlayers().filter(p => p.uuid != player.uuid)
  const spot = free.find(s => {
    const p = mineAt(mine, s[0], 0, s[1])
    return !others.some(o => Math.floor(o.x) == p[0] && Math.floor(o.z) == p[2] && Math.abs(o.y - p[1]) < 2)
  }) || free[0]
  const p = mineAt(mine, spot[0], 0, spot[1])
  player.teleportTo('minecraft:overworld', p[0] + 0.5, p[1], p[2] + 0.5, MINE_YAW[mine.dir], 5)
  return true
}

function mineTitle(player, text) {
  const run = command => player.server.runCommandSilent('title ' + player.username + ' ' + command)
  run('times 20 70 20')
  run('subtitle ' + JSON.stringify({ text: text, color: 'gold' }))
  run('title {"text":" "}')
}

PlayerEvents.loggedIn(event => {
  const { player, server } = event
  const data = player.persistentData
  if (data.getBoolean('tnw_woke')) return
  data.putBoolean('tnw_woke', true)
  // Somebody who played here before this start was added.
  if (player.stats.playTime > 200) return
  if (player.creative || player.spectator) return
  player.give(Item.of('minecraft:stone_pickaxe', '{Damage:90}'))
  for (let i = 0; i < 9; i++) {
    if (player.inventory.getItem(i).id == 'minecraft:stone_pickaxe') player.setSelectedSlot(i)
  }
  const mine = loadMine(server)
  if (!mine || !wakeInMine(player, mine)) return
  data.putBoolean('tnw_in_mine', true)
  player.potionEffects.add('minecraft:blindness', 80, 0, false, false)
})

// Until the player has seen the sky for the first time.
PlayerEvents.tick(event => {
  const { player, level } = event
  if (player.age % 10 != 0 || !player.persistentData.getBoolean('tnw_in_mine')) return
  if (player.creative || player.spectator) return
  const mine = loadMine(player.server)
  if (player.age == 80) {
    mineTitle(player, 'You are still alive.')
    player.playNotifySound('minecraft:entity.generic.explode', 'ambient', 0.35, 0.5)
  }
  if (player.age == 200) hint(player, 'wake')
  if (level.canSeeSky(player.blockPosition().above())) {
    player.persistentData.putBoolean('tnw_in_mine', false)
    // The other first-day hints wait for this moment.
    player.persistentData.putInt('tnw_out_at', player.age)
    mineTitle(player, 'The sky is the wrong colour.')
    player.playNotifySound('minecraft:block.bell.resonate', 'ambient', 0.7, 0.5)
  } else if (mine && player.age % 600 == 0) {
    player.setStatusMessage(Text.of('§eDig up through the loose dirt next to the WAY OUT sign'))
  }
})

PlayerEvents.respawned(event => {
  const { player, server } = event
  if (event.keepData || player.creative || player.spectator || player.respawnPosition) return
  const mine = loadMine(server)
  if (mine && wakeInMine(player, mine)) {
    hint(player, 'mine')
    return
  }
  // A world without the mine drops you in the open among the husks, and most players die again there.
  const time = player.level.dayTime() % 24000
  if (time > 12500 && time < 23800 && player.armorValue == 0) hint(player, 'lost')
})

// "Ground Zero": reach the surface.
FTBQuestsEvents.customTask('2723F17276E0023B', event => {
  event.maxProgress = 1
  event.checkTimer = 20
  event.check = (task, player) => {
    if (String(player.level.dimension) == 'minecraft:overworld' && player.level.canSeeSky(player.blockPosition().above())) task.progress = 1
  }
})
