// priority: 10
// Raiders: living people who come to your gate at dusk and want something. Pay, bluff or
// fight. A group that was paid comes back sooner and asks for more.
// Prototype, not part of 1.0. Needs survivors.js. Delete this file to take it out. Raiders
// that are around at that moment stay as ordinary pillagers.

const GANG_CHANCE = 0.25        // per evening, with two or more survivors at home
const GANG_CHANCE_PAID = 0.5    // after you paid
const GANG_SIZE = 4
const GANG_WAIT = 60            // seconds they wait for an answer
const GANG_WANTS = [
  { id: 'minecraft:bread', count: 12, name: 'bread' },
  { id: 'nuclearcraft:radaway', count: 1, name: 'RadAway' },
  { id: 'minecraft:arrow', count: 24, name: 'arrows' }
]
// A bluff works this often, plus this much for every guard who watches.
const GANG_BLUFF = 0.2
const GANG_BLUFF_GUARD = 0.25

let gang = null

function gangSay(text) {
  gang.level.players.forEach(p => { if (survFar(p, gang.leader) < 48 * 48) p.tell(Text.of('§c[Crow]§r ' + text)) })
}

function gangNear() {
  let best = null
  gang.level.players.forEach(p => { if (p.alive && !p.spectator && (!best || survFar(p, gang.leader) < survFar(best, gang.leader))) best = p })
  return best
}

function gangMember(level, id, x, z, weapon) {
  const y = level.getHeight(SurvHeightmap.MOTION_BLOCKING_NO_LEAVES, Math.floor(x), Math.floor(z))
  const mob = level.createEntity(id)
  mob.setPosition(x, y, z)
  mob.setItemSlot('mainhand', weapon)
  mob.setPersistenceRequired()
  mob.tags.add('tnw_raider')
  mob.tags.add('tnw_parley')
  mob.spawn()
  return mob
}

// Comes from the direction the angle gives, or from anywhere.
function gangCome(level, home, angle) {
  if (gang) return false
  const at = angle === undefined ? Math.random() * 6.28318 : angle
  const x = home.x + Math.cos(at) * 30, z = home.z + Math.sin(at) * 30
  const paid = level.server.persistentData.getInt('tnw_gang_paid')
  const want = GANG_WANTS[Math.floor(Math.random() * GANG_WANTS.length)]
  const leader = gangMember(level, 'minecraft:vindicator', x, z, 'minecraft:iron_axe')
  leader.customName = Text.of('Crow')
  const mobs = [leader]
  for (let i = 1; i < GANG_SIZE; i++) mobs.push(gangMember(level, 'minecraft:pillager', x + (i - 2) * 2, z + 2, 'minecraft:crossbow'))
  gang = { level: level, home: home, leader: leader, mobs: mobs, mood: 'coming', seconds: 0, want: want, count: want.count * (1 + paid), given: 0, bluffed: false }
  level.server.tell(Text.of('§7Somebody is walking up to the house. They are not dead.'))
  return true
}

function gangFight(text) {
  if (!gang || gang.mood == 'fight') return
  gangSay(text)
  gang.mood = 'fight'
  gang.mobs.forEach(m => m.tags.remove('tnw_parley'))
  gang.level.server.persistentData.putInt('tnw_gang_paid', 0)
}

function gangLeave(text) {
  gangSay(text)
  gang.mood = 'leaving'
  gang.seconds = 0
}

// They stand in a row, a few steps away from whoever comes out.
function gangWalk(goal, near) {
  gang.mobs.forEach((m, i) => {
    m.setTarget(null)
    let far = Math.sqrt(survFar(m, goal))
    if (gang.mood == 'leaving' || far > near + (i == 0 ? 0 : 2)) m.navigation.moveTo(goal.x + (i == 0 ? 0 : (i - 2) * 2), goal.y, goal.z, i == 0 ? 0.55 : 0.6)
    else {
      m.navigation.stop()
      m.lookControl.setLookAt(goal.x, goal.y + 1.6, goal.z)
    }
  })
}

function gangSecond() {
  gang.seconds++
  gang.mobs = gang.mobs.filter(m => m.alive && !m.removed)
  if (gang.mobs.length == 0) {
    gang.level.server.tell(Text.of('§aThe raiders will not be back.'))
    gang = null
    return
  }
  const near = gangNear()
  if (gang.mood == 'coming' && (!near || gang.seconds > 90)) return gangFight('Nobody home? Then we help ourselves.')
  if (gang.mood == 'coming' && survFar(near, gang.leader) < 9 * 9) {
    gang.mood = 'asking'
    gang.seconds = 0
    gangSay('Nice place. Warm. ' + gang.count + ' ' + gang.want.name + ', and it stays that way.')
    near.tell(Text.of('§7Give Crow the ' + gang.want.name + ' to pay. Click Crow with an empty hand to bluff. Or hit first.'))
  }
  if (gang.mood == 'asking' && gang.seconds == GANG_WAIT - 20) gangSay('I am not a patient man.')
  if (gang.mood == 'asking' && gang.seconds >= GANG_WAIT) gangFight('Your choice.')
  if (gang.mood == 'leaving' && gang.seconds > 25) {
    gang.mobs.forEach(m => m.discard())
    gang = null
    return
  }
  if (gang.mood == 'fight') {
    let people = survLoaded.filter(w => w.alive && survState(w) == 'home')
    gang.mobs.forEach((m, i) => {
      if (!m.target || !m.target.alive) m.setTarget(near && (i % 2 == 0 || people.length == 0) ? near : people[i % people.length] || null)
    })
  }
}

function gangEvening(server, level) {
  const time = level.dayTime() % 24000, day = Math.floor(level.dayTime() / 24000), data = server.persistentData
  if (time < 11500 || time > 12500 || data.getInt('tnw_gang_day') >= day + 1) return
  const people = survLoaded.filter(w => w.alive && survState(w) == 'home')
  if (people.length < 2) return
  data.putInt('tnw_gang_day', day + 1)
  if (Math.random() < (data.getInt('tnw_gang_paid') > 0 ? GANG_CHANCE_PAID : GANG_CHANCE)) gangCome(level, survHome(people[0]))
}

ServerEvents.tick(event => {
  const now = event.server.tickCount
  // Raiders attack on sight, so they have to be held back all the time while they talk.
  if (gang && gang.mood != 'fight') {
    let near = gangNear()
    if (gang.mood == 'leaving') {
      if (now % 10 == 3) gangWalk({ x: gang.leader.x * 2 - gang.home.x, y: gang.leader.y, z: gang.leader.z * 2 - gang.home.z }, 0)
      else gang.mobs.forEach(m => m.setTarget(null))
    } else if (near && now % 10 == 3) gangWalk(near, 5)
    else gang.mobs.forEach(m => m.setTarget(null))
  }
  if (now % 20 != 17) return
  if (gang) gangSecond()
  else gangEvening(event.server, event.server.overworld())
})

function gangAnswer(player, item, server) {
  if (String(item.id) == gang.want.id) {
    let give = Math.min(item.count, gang.count - gang.given)
    gang.given += give
    item.shrink(give)
    if (gang.given < gang.count) return gangSay('That is ' + gang.given + '. I said ' + gang.count + '.')
    server.persistentData.putInt('tnw_gang_paid', Math.min(3, server.persistentData.getInt('tnw_gang_paid') + 1))
    return gangLeave('Pleasure. We will be back when it runs out.')
  }
  if (!item.isEmpty() || gang.bluffed) return
  gang.bluffed = true
  const guards = survLoaded.filter(w => w.alive && survState(w) == 'home' && String(w.persistentData.getString('tnw_job')) == 'guard').length
  if (Math.random() < Math.min(0.9, GANG_BLUFF + GANG_BLUFF_GUARD * guards)) gangLeave(guards > 0 ? 'Easy. I see your people up there. We are going.' : 'You have got nerve. Fine. Not today.')
  else gangFight(guards > 0 ? guards + ' with a bow? We are ' + gang.mobs.length + '. Take it.' : 'You are alone in there. Take it.')
}

ItemEvents.entityInteracted(event => {
  if (!gang || gang.mood != 'asking' || !event.target.tags.contains('tnw_raider')) return
  if (String(event.hand) == 'MAIN_HAND') gangAnswer(event.player, event.item, event.server)
  event.cancel() // ends the handler, so it has to come last
})

// Only a player's blow counts, not a campfire or a thorn bush they walk through.
EntityEvents.hurt(event => {
  if (gang && event.entity.tags.contains('tnw_parley') && event.source.player) gangFight('Wrong answer!')
})

// Whatever you paid is on the leader. Everybody carries a little.
EntityEvents.drops(event => {
  if (!event.entity.tags.contains('tnw_raider')) return
  event.addDrop('minecraft:bread', 0.5)
  if (String(event.entity.type) == 'minecraft:vindicator') event.addDrop('nuclearcraft:radaway')
})
