import { expect, test } from 'vitest'
import { COST, Game, WAVES } from '../src/simulation'

test('placement validates path, boundary, spacing and funds before charging', () => {
  const g = new Game()
  expect(g.place(144, 208)).toBe(true)
  for (const [x, y] of [
    [0, 0],
    [144, 144],
    [208, 240],
    [150, 208],
  ])
    expect(g.place(x, y)).toBe(false)
  expect(g.gold).toBe(COST)
  expect(g.place(272, 272)).toBe(true)
  expect(g.place(368, 272)).toBe(false)
  expect(g.gold).toBe(0)
})
test('manual starts and escaped enemies cost one life each', () => {
  const g = new Game()
  g.startWave()
  g.startWave()
  g.update(4)
  expect(g.enemies[0].x).toBe(208)
  expect(g.enemies[0].y).toBeGreaterThan(144)
  g.update(60)
  expect([g.wave, g.lives, g.phase]).toEqual([1, 7, 'ready'])
  g.startWave()
  g.update(60)
  expect([g.lives, g.phase]).toEqual([0, 'lost'])
  g.startWave()
  expect(g.wave).toBe(2)
})
test('reinvesting kill rewards can win and a fresh run resets state', () => {
  const g = new Game()
  const sites = [
    [144, 208],
    [272, 272],
    [368, 272],
    [496, 176],
    [576, 176],
    [704, 240],
  ]
  for (let wave = 1; wave <= WAVES; wave++) {
    while (g.gold >= COST && sites.length) {
      const [x, y] = sites.shift()!
      expect(g.place(x, y)).toBe(true)
    }
    g.startWave()
    g.update(60)
    if (wave === 1) expect(g.gold).toBe(32)
  }
  expect(g.phase).toBe('won')
  expect(new Game().towers).toHaveLength(0)
})

test('frame size does not change combat and placement stays open mid-wave', () => {
  const games = [new Game(), new Game()]
  for (const g of games) {
    g.startWave()
    g.update(1)
    expect(g.place(144, 208)).toBe(true)
  }
  games[0].update(5)
  for (let i = 0; i < 300; i++) games[1].update(1 / 60)
  expect(games[0].gold).toBeGreaterThan(COST)
  expect(games[0].enemies).toEqual(games[1].enemies)
})

import { member } from '../src/roster'
test('only squad members deploy, including repeated copies', () => {
  const g = new Game(['D', 'H'])
  expect(g.place(144, 208, member('A'))).toBe(false)
  expect(g.place(144, 208, member('H'))).toBe(false)
  expect(g.place(144, 208)).toBe(true)
  expect(g.place(272, 272)).toBe(true)
  expect(g.gold).toBe(30)
})
test('frost reduces distance traveled', () => {
  const g = new Game(['C'])
  g.place(80, 80)
  g.startWave()
  g.update(1)
  expect(g.enemies[0].x).toBeCloseTo(39)
})
test.each(['B', 'F'])('%s can hit a pair of slimes together', (id) => {
  const g = new Game([id])
  g.startWave()
  g.update(1.2)
  g.place(48, 80)
  g.update(0.02)
  expect(g.enemies.map((e) => e.hp)).toEqual(Array(2).fill(8 - member(id).damage))
})
