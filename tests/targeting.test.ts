import { expect, test } from 'vitest'
import { Game, type Enemy } from '../src/simulation'
import { orderTargets, type Targeting } from '../src/targeting'

const tick = 1 / 60

function enemyAt(x: number, hp: number, shield = 0): Enemy {
  return {
    x, y: 144, kind: 'slime', next: 1, hp, maxHp: hp, shield,
    slow: 0, duration: 0, burn: 0, healIn: 0, healFlash: 0,
  }
}

function battle(ids: string[], enemies: Enemy[]) {
  const game = new Game(ids)
  game.gold = 1000
  expect(game.place(112, 96)).toBe(true)
  game.startWave()
  game.enemies = enemies
  return game
}

const hurt = (enemies: Enemy[]) => enemies.flatMap((enemy, i) => (enemy.hp < enemy.maxHp ? [i] : []))

test.each<[Targeting, number]>([['first', 1], ['last', 3], ['strongest', 2], ['weakest', 0]])(
  '%s picks its own target regardless of spawn order',
  (mode, expected) => {
    const enemies = [enemyAt(100, 40), enemyAt(140, 60), enemyAt(120, 90), enemyAt(80, 70)]
    const game = battle(['A'], enemies)
    expect(game.setTargeting(game.towers[0], mode)).toBe(true)
    game.update(tick)
    expect(hurt(enemies)).toEqual([expected])
  },
)

test('a new copy targets the enemy furthest along, not the earliest spawn', () => {
  const enemies = [enemyAt(100, 40), enemyAt(140, 60), enemyAt(80, 10)]
  const game = battle(['A'], enemies)
  expect(game.towers[0].targeting).toBe('first')
  game.update(tick)
  expect(hurt(enemies)).toEqual([1])
})

test('shields count toward strength', () => {
  const shielded = enemyAt(100, 20, 8)
  const plain = enemyAt(120, 24)
  expect(orderTargets([plain, shielded], 'strongest', (e) => e.x)[0]).toBe(shielded)
  expect(orderTargets([shielded, plain], 'weakest', (e) => e.x)[0]).toBe(plain)
})

test('ties favor the enemy ahead, then the earliest spawn', () => {
  const [a, b, c] = [enemyAt(90, 20), enemyAt(120, 20), enemyAt(120, 20)]
  for (const mode of ['strongest', 'weakest', 'first'] as const) {
    expect(orderTargets([a, b, c], mode, (e) => e.x)).toEqual([b, c, a])
    expect(orderTargets([a, b, c], mode, (e) => e.x)[0]).toBe(b)
  }
  expect(orderTargets([a, b, c], 'last', (e) => e.x)[0]).toBe(a)
})

test('volleys follow the mode and hit each enemy once', () => {
  const enemies = [enemyAt(80, 50), enemyAt(100, 90), enemyAt(120, 70), enemyAt(140, 80)]
  const game = battle(['F'], enemies)
  game.setTargeting(game.towers[0], 'strongest')
  game.update(tick)
  expect(hurt(enemies)).toEqual([1, 2, 3])
  const losses = [1, 2, 3].map((i) => enemies[i].maxHp - enemies[i].hp)
  expect(new Set(losses.map((loss) => loss.toFixed(6))).size).toBe(1)
})

test('area attacks center on the chosen target', () => {
  const enemies = [enemyAt(60, 50), enemyAt(160, 90)]
  const game = battle(['C'], enemies)
  game.setTargeting(game.towers[0], 'last')
  game.update(tick)
  expect(game.effects.find((effect) => effect.kind === 'oil')!.x).toBeLessThan(65)
})

test('each copy keeps its mode through upgrades and waves', () => {
  const game = new Game(['A'])
  game.gold = 1000
  game.place(112, 96)
  game.place(160, 96)
  const [one, two] = game.towers
  expect([one.targeting, two.targeting]).toEqual(['first', 'first'])
  game.setTargeting(one, 'weakest')
  game.upgrade(one)
  game.startWave()
  expect([one.targeting, two.targeting]).toEqual(['weakest', 'first'])
})

test('mode changes need a deployed defender and a live run', () => {
  const game = new Game(['A'])
  game.place(112, 96)
  const [tower] = game.towers
  expect(game.setTargeting({ ...tower }, 'last')).toBe(false)
  for (const phase of ['reward', 'won', 'lost'] as const) {
    game.phase = phase
    expect(game.setTargeting(tower, 'last')).toBe(false)
  }
  expect(tower.targeting).toBe('first')
})
