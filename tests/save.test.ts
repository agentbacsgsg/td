import { expect, test } from 'vitest'
import { maps } from '../src/maps'
import { decodeRun, encodeRun, RunStore, SAVE_VERSION } from '../src/save'
import { Game } from '../src/simulation'
import { targetingModes } from '../src/targeting'

const ids = ['B', 'F', 'D', 'C', 'E', 'A']
const spots = [[256, 288], [352, 256], [512, 192], [560, 192], [128, 224], [704, 224]]
const frame = 1 / 57

// Plays like a person would: deploys, upgrades, retargets, sells and picks rewards.
function act(game: Game, step: number) {
  if (game.phase === 'reward') game.chooseReward(game.offers[step % game.offers.length].id)
  const spot = spots[game.towers.length]
  if (spot && step % 40 === 0) game.place(spot[0], spot[1], game.squad[game.towers.length])
  if (step % 90 === 0) game.towers.forEach((tower) => game.upgrade(tower))
  if (step % 130 === 0) game.towers.forEach((tower, i) => game.setTargeting(tower, targetingModes[i % 4]))
  if (step % 1700 === 0 && game.towers.length > 4) game.sell(game.towers[2])
  if (step === 60) game.startWave()
  game.update(frame, step % 500 < 250 ? 1 : 2)
}

function reload(game: Game) {
  const saved = decodeRun(encodeRun(game.snapshot()))
  expect(saved).toBeDefined()
  return Game.restore(saved!)
}

function newRun() {
  const game = new Game(ids, 77)
  game.gold = 260
  game.lives = 200
  return game
}

const finished = (game: Game) => game.phase === 'won' || game.phase === 'lost'

test('a run reloaded every few moments matches an uninterrupted run exactly', () => {
  const steady = newRun()
  let interrupted = newRun()
  const seen = new Set<string>()
  for (let step = 0; step < 20000 && !finished(steady); step++) {
    if (step % 7 === 0 || steady.phase === 'reward') {
      interrupted = reload(interrupted)
      seen.add(steady.phase)
      for (const effect of steady.effects) seen.add(effect.kind)
      for (const enemy of steady.enemies) {
        seen.add(enemy.kind)
        if (enemy.enraged) seen.add('enraged')
        if (enemy.burn) seen.add('burning')
      }
      if (steady.towers.some((tower) => tower.reload > 0)) seen.add('reloading')
    }
    act(steady, step)
    act(interrupted, step)
    if (step % 7 === 6) expect(interrupted.snapshot()).toEqual(steady.snapshot())
  }
  expect(steady.phase).toBe('won')
  expect(interrupted.snapshot()).toEqual(steady.snapshot())
  expect(steady.rewards).toHaveLength(2)
  for (const state of [
    'ready', 'active', 'reward', 'charge', 'oil', 'pull', 'boss', 'enraged', 'burning', 'reloading',
  ]) expect(seen).toContain(state)
})

test('restoring rebuilds upgraded stats, refunds, rewards and the map', () => {
  const game = new Game(ids, 5, maps[2])
  game.gold = 1000
  game.place(288, 144)
  game.upgrade(game.towers[0])
  game.upgrade(game.towers[0])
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
  expect(restored.refund(restored.towers[0])).toBe(77)
  expect(restored.effectiveStats(restored.towers[0].unit).damage).toBe(8.4)
  expect(restored.gold).toBe(waiting.gold)
  expect(restored.canPlace(448, 144)).toBe(true)
})

function valid() {
  const game = newRun()
  for (let step = 0; step < 900; step++) act(game, step)
  expect(game.enemies.length).toBeGreaterThan(0)
  return JSON.parse(encodeRun(game.snapshot()))
}

test.each<[string, (data: any) => void]>([
  ['another version', (d) => (d.version = SAVE_VERSION + 1)],
  ['no run', (d) => delete d.run],
  ['an unknown map', (d) => (d.run.mapId = 'moon')],
  ['an unknown defender', (d) => (d.run.towers[0].unitId = 'Z')],
  ['a locked defender', (d) => (d.run.squad[0] = 'H')],
  ['a short squad', (d) => d.run.squad.pop()],
  ['a repeated squad member', (d) => (d.run.squad[0] = d.run.squad[1])],
  ['a level that does not exist', (d) => (d.run.towers[0].level = 4)],
  ['repeated defender ids', (d) => (d.run.towers[1].id = d.run.towers[0].id)],
  ['an inherited property as an effect', (d) => (d.run.effects = [{ kind: 'toString' }])],
  ['an unknown enemy', (d) => (d.run.enemies[0].kind = 'dragon')],
  ['a missing number', (d) => (d.run.enemies[0].hp = null)],
  ['an enemy beyond the route', (d) => (d.run.enemies[0].next = 99)],
  ['a finished run', (d) => (d.run.phase = 'won')],
  ['a reward choice with no offers', (d) => (d.run.phase = 'reward')],
  ['an unknown reward', (d) => (d.run.rewards = ['free-win'])],
  ['negative gold', (d) => (d.run.gold = -1)],
])('rejects %s', (_name, damage) => {
  const data = valid()
  expect(decodeRun(JSON.stringify(data))).toBeDefined()
  damage(data)
  expect(decodeRun(JSON.stringify(data))).toBeUndefined()
})

test.each(['', '{', 'null', '[]', '7', '{"version":1}'])('rejects malformed text %j', (text) => {
  expect(decodeRun(text)).toBeUndefined()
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

test('the store saves, reports damage and clears', () => {
  const storage = memory()
  const store = new RunStore(() => storage)
  expect(store.load()).toEqual({ status: 'none' })
  const snapshot = newRun().snapshot()
  expect(store.save(snapshot)).toBe(true)
  expect(store.load()).toEqual({ status: 'found', run: snapshot })
  storage.items.set([...storage.items.keys()][0], 'junk')
  expect(store.load()).toEqual({ status: 'unreadable' })
  store.clear()
  expect(store.load()).toEqual({ status: 'none' })
  expect(store.save(snapshot)).toBe(true)
  expect(store.load().status).toBe('found')
})

test('blocked or full storage never throws', () => {
  const blocked = new RunStore(() => { throw new Error('denied') })
  expect(blocked.load()).toEqual({ status: 'none' })
  expect(blocked.save(newRun().snapshot())).toBe(false)
  expect(() => blocked.clear()).not.toThrow()
  const storage = memory()
  storage.setItem = () => { throw new Error('quota') }
  expect(new RunStore(() => storage).save(newRun().snapshot())).toBe(false)
})
