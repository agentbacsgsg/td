import { expect, test } from 'vitest'
import { maps } from '../src/maps'
import { copyName } from '../src/panel'
import { member, roster } from '../src/roster'
import { decodeRun, encodeRun, RunSaver, RunStore, SAVE_VERSION } from '../src/save'
import { Game } from '../src/simulation'
import { summarize } from '../src/stats'
import { targetingModes } from '../src/targeting'
import { clusterCharge } from '../src/upgrades'

const ids = ['C', 'F', 'B', 'E', 'D', 'A']
// Nearest the start of the route first, so that every caster gets to act.
const spots: [number, number][] = [
  [128, 224], [256, 288], [256, 192], [128, 96], [352, 256], [512, 192],
]
const frame = 1 / 57
// The defender that causes each lasting effect.
const casters = [['charge', 'B'], ['oil', 'C'], ['burn', 'E']] as const

function deploy(game: Game) {
  const out = (id: string) => game.towers.some((tower) => tower.unit.id === id)
  const unit = game.squad.find((entry) => !out(entry.id))
  const spot = spots.find(([x, y]) => game.canPlace(x, y, unit))
  if (unit && spot) game.place(...spot, unit)
}

function owners(game: Game, kind: 'charge' | 'oil' | 'burn') {
  return kind === 'burn'
    ? game.enemies.flatMap((enemy) => (enemy.burn ? [enemy.burnOwnerId!] : []))
    : game.effects.flatMap((effect) => (effect.kind === kind && 'ownerId' in effect ? [effect.ownerId] : []))
}

// Plays like a person would. Every choice follows from the state of the run.
function play(game: Game, step: number) {
  if (game.phase === 'reward') game.chooseReward(game.offers[step % game.offers.length].id)
  if (step % 40 === 0) deploy(game)
  if (step % 90 === 0) game.towers.forEach((tower) => game.upgrade(tower))
  if (step % 130 === 0) game.towers.forEach((tower, i) => game.setTargeting(tower, targetingModes[i % 4]))
  // Sell each caster once, while its effect is still in play.
  for (const [kind, unitId] of casters) {
    if (game.stats.defenders.some((entry) => entry.sold && entry.unitId === unitId)) continue
    const tower = game.towers.find((entry) => entry.unit.id === unitId && entry.level === 3 &&
      owners(game, kind).includes(entry.id))
    if (tower) game.sell(tower)
  }
  if (step === 60) game.startWave()
  game.update(frame, step % 500 < 250 ? 1 : 2)
}

function reload(game: Game) {
  const saved = decodeRun(encodeRun(game.snapshot()))
  expect(saved).toBeDefined()
  return Game.restore(saved!)
}

const finished = (game: Game) => game.phase === 'won' || game.phase === 'lost'

function record(seen: Set<string>, game: Game) {
  seen.add(game.phase)
  if (game.phase === 'ready' && game.countdown > 0) seen.add('between waves')
  for (const effect of game.effects) {
    seen.add(effect.kind)
    if (effect.kind === 'charge' && effect.radius === clusterCharge.radius) seen.add('cluster charge')
  }
  for (const enemy of game.enemies) {
    if (enemy.kind === 'boss') seen.add('boss')
    if (enemy.enraged) seen.add('enraged')
    if (enemy.burn) seen.add('burning')
  }
  if (game.towers.some((tower) => tower.reload > 0)) seen.add('reloading')
  for (const [kind] of casters) {
    const sold = owners(game, kind).some((id) => game.stats.defenders[id - 1].sold)
    if (sold) seen.add('sold ' + kind)
  }
}

function expectSame(actual: Game, expected: Game) {
  expect(actual.snapshot()).toEqual(expected.snapshot())
  // Rebuilt rather than saved.
  expect(actual.towers).toEqual(expected.towers)
  expect(actual.stats).toEqual(expected.stats)
}

// Plays two copies side by side. One is saved and loaded again before every step.
function compare(start: () => Game, turn: (game: Game, step: number) => void) {
  const steady = start()
  let interrupted = start()
  const seen = new Set<string>()
  let step = 0
  for (; step < 30000 && !finished(steady); step++) {
    record(seen, steady)
    interrupted = reload(interrupted)
    turn(steady, step)
    turn(interrupted, step)
    if (step % 25 === 0) expectSame(interrupted, steady)
  }
  record(seen, steady)
  expectSame(interrupted, steady)
  expect(summarize(interrupted.stats)).toEqual(summarize(steady.stats))
  const names = (game: Game) => game.stats.defenders.map((entry) => copyName(game.stats.defenders, entry.id))
  expect(names(interrupted)).toEqual(names(steady))
  return { game: steady, seen, names: names(steady) }
}

test('a won run reloaded at every step matches an uninterrupted one', { timeout: 60000 }, () => {
  const { game, seen, names } = compare(() => {
    const game = new Game(ids, 77)
    game.gold = 450
    game.lives = 200
    return game
  }, play)
  expect(game.phase).toBe('won')
  expect(game.rewards).toHaveLength(2)
  const states = [
    'ready', 'between waves', 'active', 'reward', 'won', 'boss', 'enraged', 'charge', 'cluster charge',
    'oil', 'pull', 'burning', 'reloading', 'sold charge', 'sold oil', 'sold burn',
  ]
  expect(states.filter((state) => !seen.has(state))).toEqual([])
  expect(names.some((name) => name.endsWith(' #2'))).toBe(true)
})

test('a lost run reloaded at every step matches an uninterrupted one', { timeout: 60000 }, () => {
  const { game, seen } = compare(() => {
    const game = new Game(ids, 3)
    game.lives = 6
    return game
  }, (game, step) => {
    if (step === 0) game.place(256, 288, member('A'))
    if (step === 10) game.startWave()
    game.update(frame, 2)
  })
  expect(game.phase).toBe('lost')
  expect(game.stats.leaks).toBeGreaterThan(0)
  expect(seen).toContain('between waves')
})

test('restoring rebuilds upgraded stats, refunds, rewards and the map', () => {
  const game = new Game(ids, 5, maps[2])
  game.gold = 1000
  game.place(288, 144, member('A'))
  game.upgrade(game.towers[0])
  game.upgrade(game.towers[0])
  game.place(448, 144, member('F'))
  game.sell(game.towers[1])
  game.wave = 2
  game.phase = 'reward'
  game.offers = [{ id: 'battle-focus', name: 'Battle Focus', description: '' }]
  const waiting = reload(game)
  expect(waiting.offers.map((offer) => offer.id)).toEqual(['battle-focus'])
  expect(waiting.offers[0].description).not.toBe('')
  waiting.chooseReward('battle-focus')
  const restored = reload(waiting)
  expect(restored.map).toBe(maps[2])
  expect(restored.towers).toEqual(waiting.towers)
  expect(restored.stats).toEqual(game.stats)
  expect(restored.refund(restored.towers[0])).toBe(77)
  expect(restored.effectiveStats(restored.towers[0].unit).damage).toBe(8.4)
  expect(restored.gold).toBe(waiting.gold)
  expect(restored.canPlace(448, 144)).toBe(true)
})

test('every defender is restored as it was at each level', () => {
  for (const unit of roster.filter((entry) => !entry.locked)) {
    const game = new Game([unit.id, ...ids.filter((id) => id !== unit.id)].slice(0, 6), 1)
    game.gold = 1000
    game.place(256, 288, member(unit.id))
    for (let level = 1; level <= 3; level++) {
      const restored = reload(game)
      expect(restored.towers).toEqual(game.towers)
      expect(restored.stats).toEqual(game.stats)
      game.upgrade(game.towers[0])
    }
  }
})

test('a sale before the first wave is saved, even with nothing left on the board', () => {
  const game = new Game(ids, 1)
  game.place(256, 288, member('A'))
  game.sell(game.towers[0])
  const restored = reload(game)
  expect(restored.towers).toEqual([])
  expect(restored.gold).toBe(76)
  restored.place(256, 288, member('A'))
  expect(copyName(restored.stats.defenders, restored.towers[0].id)).toBe('Yusuf #2')
})

// A run in mid-wave with every kind of stored owner: two deployed copies and one sold.
function valid() {
  const game = new Game(ids, 77)
  game.gold = 450
  game.lives = 200
  for (const [i, id] of ['B', 'C', 'E'].entries()) game.place(...spots[i], member(id))
  expect(game.towers).toHaveLength(3)
  game.sell(game.towers[2])
  game.startWave()
  game.update(1)
  const data = JSON.parse(encodeRun(game.snapshot()))
  const area = { x: 100, y: 100, radius: 50, life: 1 }
  data.run.effects = [
    { ...area, kind: 'charge', ownerId: 1, damage: 5, damageType: 'Physical' },
    { ...area, kind: 'oil', ownerId: 2, slow: 0.45 },
    { ...area, kind: 'blast' },
  ]
  Object.assign(data.run.enemies[0], { burn: 1, burnOwnerId: 3 })
  return data
}

test.each<[string, (data: any) => void]>([
  ['another version', (d) => (d.version = SAVE_VERSION + 1)],
  ['no run', (d) => delete d.run],
  ['an unknown field', (d) => (d.run.cheat = 1)],
  ['an unknown map', (d) => (d.run.mapId = 'moon')],
  ['a locked defender in the squad', (d) => (d.run.squad[5] = 'H')],
  ['a short squad', (d) => d.run.squad.pop()],
  ['a repeated squad member', (d) => (d.run.squad[5] = d.run.squad[0])],
  ['an unknown defender', (d) => (d.run.stats.defenders[0].unitId = 'Z')],
  ['a defender outside the squad', (d) => (d.run.stats.defenders[0].unitId = 'G')],
  ['a level that does not exist', (d) => (d.run.stats.defenders[0].level = 4)],
  ['part of a level', (d) => (d.run.stats.defenders[0].level = 1.5)],
  ['a stored copy of a derived value', (d) => (d.run.stats.defenders[0].spent = 1)],
  ['repeated defender ids', (d) => (d.run.stats.defenders[1].id = 1)],
  ['a gap in defender ids', (d) => (d.run.stats.defenders[2].id = 9)],
  ['a tower listed twice', (d) => d.run.towers.push(d.run.towers[0])],
  ['a tower without statistics', (d) => (d.run.towers[0].id = 9)],
  ['a deployed tower marked sold', (d) => (d.run.stats.defenders[0].sold = true)],
  ['a sold tower on the board', (d) => d.run.towers.push({ ...d.run.towers[0], id: 3 })],
  ['an unsold defender missing from the board', (d) => d.run.towers.pop()],
  ['negative damage', (d) => (d.run.stats.defenders[0].damage = -1)],
  ['part of a kill', (d) => (d.run.stats.defenders[0].kills = 0.5)],
  ['a number written as text', (d) => (d.run.stats.defenders[0].combatSeconds = '1')],
  ['a missing statistic', (d) => delete d.run.stats.defenders[0].pulledDistance],
  ['no statistics', (d) => delete d.run.stats],
  ['negative leaks', (d) => (d.run.stats.leaks = -1)],
  ['a charge from no defender', (d) => (d.run.effects[0].ownerId = 4)],
  ['a charge without an owner', (d) => delete d.run.effects[0].ownerId],
  ['oil from no defender', (d) => (d.run.effects[1].ownerId = 4)],
  ['a burn from no defender', (d) => (d.run.enemies[0].burnOwnerId = 4)],
  ['a burn without an owner', (d) => delete d.run.enemies[0].burnOwnerId],
  ['an inherited property as an effect', (d) => (d.run.effects = [{ kind: 'toString' }])],
  ['an unknown enemy', (d) => (d.run.enemies[0].kind = 'dragon')],
  ['a missing number', (d) => (d.run.enemies[0].hp = null)],
  ['more health than the maximum', (d) => (d.run.enemies[0].hp = d.run.enemies[0].maxHp + 1)],
  ['an enemy beyond the route', (d) => (d.run.enemies[0].next = 99)],
  ['a finished run', (d) => (d.run.phase = 'won')],
  ['enemies between waves', (d) => (d.run.phase = 'ready')],
  ['a wave with nothing to fight', (d) => Object.assign(d.run, { enemies: [], pending: [] })],
  ['a reward choice with no offers', (d) =>
    Object.assign(d.run, { phase: 'reward', enemies: [], pending: [], effects: [] })],
  ['an unknown reward', (d) => (d.run.rewards = ['free-win'])],
  ['negative gold', (d) => (d.run.gold = -1)],
])('rejects %s', (_name, damage) => {
  const data = valid()
  expect(decodeRun(JSON.stringify(data))).toBeDefined()
  damage(data)
  expect(decodeRun(JSON.stringify(data))).toBeUndefined()
})

test('rejects a number too large to be finite', () => {
  const text = JSON.stringify(valid())
  expect(decodeRun(text)).toBeDefined()
  expect(decodeRun(text.replace(/"damage":[\d.]+/, '"damage":1e999'))).toBeUndefined()
})

test.each(['', '{', 'null', '[]', '7', '{"version":1}', '{"version":1,"run":null}'])(
  'rejects malformed text %j',
  (text) => expect(decodeRun(text)).toBeUndefined(),
)

test('a v0.10.0 save loads with its unchosen copies targeting first', () => {
  const data = valid()
  data.run.towers[0].targeting = 'default'
  data.run.towers[1].targeting = 'last'
  const saved = decodeRun(JSON.stringify(data))!
  expect(saved.towers.map((tower) => tower.targeting)).toEqual(['first', 'last'])
  const restored = Game.restore(saved)
  expect(restored.towers.map((tower) => tower.targeting)).toEqual(['first', 'last'])
  // Written back in the current form, under the same version.
  expect(encodeRun(restored.snapshot())).not.toContain('default')
  expect(JSON.parse(encodeRun(restored.snapshot())).version).toBe(1)
})

test.each(['nearest', 'Default', '', null, undefined, 0])('rejects the targeting mode %j', (mode) => {
  const data = valid()
  data.run.towers[0].targeting = mode
  expect(decodeRun(JSON.stringify(data))).toBeUndefined()
})

function memory() {
  const items = new Map<string, string>()
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  } as unknown as Storage & { items: Map<string, string> }
}

const snapshot = () => new Game(ids, 77).snapshot()
const quota = () => {
  throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
}

test('the store saves, reports damage and clears', () => {
  const storage = memory()
  const store = new RunStore(() => storage)
  expect(store.load()).toEqual({ status: 'none' })
  expect(store.writable()).toBe(true)
  expect(storage.items.size).toBe(0)
  const run = snapshot()
  expect(store.save(run)).toBe(true)
  expect(store.load()).toEqual({ status: 'found', run })
  storage.items.set([...storage.items.keys()][0], 'junk')
  expect(store.load()).toEqual({ status: 'unreadable' })
  store.clear()
  expect(store.load()).toEqual({ status: 'none' })
  // The same run again is written again after a clear.
  expect(store.save(run)).toBe(true)
  expect(store.load().status).toBe('found')
})

test('storage that cannot be reached never throws', () => {
  const store = new RunStore(() => {
    throw new DOMException('denied', 'SecurityError')
  })
  expect(store.load()).toEqual({ status: 'none' })
  expect(store.writable()).toBe(false)
  expect(store.save(snapshot())).toBe(false)
  expect(() => store.clear()).not.toThrow()
})

test('storage that fails to read or write never throws', () => {
  const storage = memory()
  storage.getItem = storage.setItem = storage.removeItem = () => {
    throw new Error('broken')
  }
  const store = new RunStore(() => storage)
  expect(store.load()).toEqual({ status: 'none' })
  expect(store.writable()).toBe(false)
  expect(store.save(snapshot())).toBe(false)
  expect(() => store.clear()).not.toThrow()
})

test('full storage is reported, and saving resumes once there is room', () => {
  const storage = memory()
  const write = storage.setItem
  storage.setItem = quota
  const store = new RunStore(() => storage)
  const run = snapshot()
  expect(store.writable()).toBe(false)
  expect(store.save(run)).toBe(false)
  expect(store.save(run)).toBe(false)
  storage.setItem = write
  expect(store.save(run)).toBe(true)
  expect(store.load().status).toBe('found')
})

test('storage with room for a small write but not a run is reported', () => {
  const storage = memory()
  const write = storage.setItem.bind(storage)
  storage.setItem = (key, value) => (value.length > 10 ? quota() : write(key, value))
  const store = new RunStore(() => storage)
  expect(store.writable()).toBe(true)
  expect(store.save(snapshot())).toBe(false)
})

// Two tabs of the game, each with its own run, share one storage.
function tabs() {
  const storage = memory()
  const open = (seed: number) => {
    const store = new RunStore(() => storage)
    const saver = new RunSaver(store)
    const game = new Game(ids, seed)
    game.place(256, 288, member('A'))
    saver.begin(game)
    return { store, saver, game }
  }
  const stored = () => {
    const found = new RunStore(() => storage).load()
    return found.status === 'found' ? found.run.rewardSeed : found.status
  }
  return { storage, open, stored }
}

test.each(['won', 'lost'] as const)('a %s run removes its save once and then leaves storage alone', (end) => {
  const { storage, open, stored } = tabs()
  const first = open(1)
  first.saver.save()
  first.game.phase = end
  first.saver.save()
  expect(stored()).toBe('none')
  const second = open(2)
  second.saver.save()
  const touched: string[] = []
  const { getItem, setItem, removeItem } = storage
  storage.setItem = (key, value) => (touched.push('set'), setItem(key, value))
  storage.removeItem = (key) => (touched.push('remove'), removeItem(key))
  storage.getItem = (key) => (touched.push('get'), getItem(key))
  // The timer, leaving the page and Play again.
  first.saver.save()
  first.saver.save()
  first.saver.end()
  expect(touched).toEqual([])
  expect(stored()).toBe(2)
})

test('restarting mid-run removes the save once', () => {
  const { open, stored } = tabs()
  const first = open(1)
  first.saver.save()
  first.saver.end()
  expect(stored()).toBe('none')
  const second = open(2)
  second.saver.save()
  // Choosing a squad again from the home screen.
  first.saver.end()
  first.saver.save()
  expect(stored()).toBe(2)
})

test('a tab without a run removes nothing', () => {
  const { storage, open, stored } = tabs()
  open(1).saver.save()
  const idle = new RunSaver(new RunStore(() => storage))
  expect(idle.save()).toBe(true)
  idle.end()
  expect(stored()).toBe(1)
})

test('a live run is saved again after another tab removes or replaces it', () => {
  const { open, stored } = tabs()
  const first = open(1)
  const second = open(2)
  // Nothing in either run changes between these saves.
  first.saver.save()
  second.store.clear()
  first.saver.save()
  expect(stored()).toBe(1)
  second.saver.save()
  expect(stored()).toBe(2)
  first.saver.save()
  expect(stored()).toBe(1)
})

test('a live run comes back after another run finishes', () => {
  const { open, stored } = tabs()
  const first = open(1)
  const second = open(2)
  second.saver.save()
  first.game.phase = 'lost'
  first.saver.save()
  expect(stored()).toBe('none')
  second.saver.save()
  expect(stored()).toBe(2)
})

test('an unchanged run is not written again', () => {
  const { storage, open } = tabs()
  const { saver } = open(1)
  let writes = 0
  const write = storage.setItem
  storage.setItem = (key, value) => (writes++, write(key, value))
  saver.save()
  saver.save()
  expect(writes).toBe(1)
})
