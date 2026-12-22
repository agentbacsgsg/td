import { expect, test } from 'vitest'
import { Game, type Enemy } from '../src/simulation'

const tick = 1 / 60

function enemyAt(x: number): Enemy {
  return {
    x, y: 144, kind: 'slime', next: 1, hp: 100, maxHp: 100, shield: 0,
    slow: 0, duration: 0, burn: 0, healIn: 0, healFlash: 0,
  }
}

function deployed(id = 'A') {
  const game = new Game([id])
  game.gold = 1000
  expect(game.place(112, 96)).toBe(true)
  return { game, tower: game.towers[0] }
}

test.each([[1, 45, 31], [2, 70, 49], [3, 110, 77]])('level %i refunds part of all spending', (level, spent, refund) => {
  const { game, tower } = deployed()
  while (tower.level < level) expect(game.upgrade(tower)).toBe(true)
  expect(tower.spent).toBe(spent)
  expect(game.gold).toBe(1000 - spent)
  expect(game.refund(tower)).toBe(refund)
  expect(game.sell(tower)).toBe(true)
  expect(game.gold).toBe(1000 - spent + refund)
})

test('a sale pays once and frees the space', () => {
  const { game, tower } = deployed()
  expect(game.canPlace(112, 96)).toBe(false)
  expect(game.sell(tower)).toBe(true)
  const gold = game.gold
  expect(game.sell(tower)).toBe(false)
  expect(game.upgrade(tower)).toBe(false)
  expect(game.gold).toBe(gold)
  expect(game.canPlace(112, 96)).toBe(true)
})

test('duplicate copies keep separate spending and ids are never reused', () => {
  const { game, tower } = deployed()
  game.place(160, 96)
  const other = game.towers[1]
  game.upgrade(tower)
  expect([tower.spent, other.spent]).toEqual([70, 45])
  game.sell(other)
  expect(game.towers).toEqual([tower])
  game.place(160, 96)
  expect(new Set([tower.id, other.id, game.towers[1].id]).size).toBe(3)
})

test('charges, slicks and burns outlast the defender that caused them', () => {
  for (const id of ['B', 'C', 'E']) {
    const { game, tower } = deployed(id)
    game.startWave()
    const enemy = enemyAt(112)
    game.enemies = [enemy]
    game.update(tick)
    expect(game.sell(tower)).toBe(true)
    if (id === 'C') {
      game.update(tick)
      expect(enemy.slow).toBe(0.45)
    } else {
      const hp = enemy.hp
      for (let i = 0; i < 125; i++) {
        // Hold the enemy inside the blast.
        if (id === 'B') Object.assign(enemy, { x: 208, y: 144, next: 2 })
        game.update(tick)
      }
      expect(enemy.hp).toBeLessThan(hp)
    }
  }
})

test('nothing can be sold during a reward choice or after the run', () => {
  const { game, tower } = deployed()
  for (const phase of ['reward', 'won', 'lost'] as const) {
    game.phase = phase
    expect(game.sell(tower)).toBe(false)
  }
  expect(game.towers).toEqual([tower])
  expect(game.gold).toBe(955)
})
