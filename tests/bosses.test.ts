import { expect, test } from 'vitest'
import { boss, bossName, enemyStats } from '../src/enemies'
import { Game, path, type Enemy } from '../src/simulation'

const tick = 1 / 60

function bossEncounter(wave: 2 | 4) {
  const game = new Game()
  game.lives = 100
  for (let current = 1; current <= wave; current++) {
    game.startWave()
    if (current < wave) {
      for (let frame = 0; game.phase === 'active' && frame < 3600; frame++) game.update(tick)
      expect(game.phase).toBe('ready')
    }
  }
  game.update((1.15 - wave * 0.05) * (5 + 2 * wave))
  expect(game.enemies.every((enemy) => enemy.kind !== 'boss')).toBe(true)
  game.update(tick)
  const opponent = game.enemies.at(-1)!
  expect(opponent.kind).toBe('boss')
  return { game, opponent }
}

test.each([
  [2, 'Bramble Tyrant', 10, 30],
  [4, 'Mire Sovereign', 14, 75],
] as const)('wave %i ends its spawn schedule with %s', (wave, name, count, hp) => {
  const { game, opponent } = bossEncounter(wave)
  expect(bossName(wave)).toBe(name)
  expect(game.enemies).toHaveLength(count)
  expect(opponent).toMatchObject({ hp, maxHp: hp, shield: 0 })
  expect(game.bossDefeated).toBe(false)
})

test('a boss moves slowly and stays enraged after reaching half HP', () => {
  const { game, opponent } = bossEncounter(2)
  game.enemies = [opponent]
  const baseSpeed = 70 * enemyStats.boss.speedMultiplier
  let x = opponent.x
  game.update(tick)
  expect(opponent.x - x).toBeCloseTo(baseSpeed * tick)
  expect(opponent.enraged).toBeFalsy()

  expect(game.place(48, 80)).toBe(true)
  opponent.hp = opponent.maxHp / 2 + game.towers[0].unit.damage
  x = opponent.x
  game.update(tick)
  expect(opponent.hp).toBe(opponent.maxHp / 2)
  expect(opponent.enraged).toBe(true)
  expect(opponent.x - x).toBeCloseTo(baseSpeed * boss.speedBoost * tick)

  const healer: Enemy = { ...opponent, kind: 'healer', hp: 12, maxHp: 12, healIn: tick, enraged: undefined }
  game.enemies.push(healer)
  x = opponent.x
  game.update(tick)
  expect(opponent.hp).toBeGreaterThan(opponent.maxHp / 2)
  expect(opponent.enraged).toBe(true)
  expect(opponent.x - x).toBeCloseTo(baseSpeed * boss.speedBoost * tick)
})

test('a boss kill pays bonus gold once and records defeat until the next wave', () => {
  const { game, opponent } = bossEncounter(2)
  game.enemies = [opponent]
  opponent.hp = 1
  expect(game.place(48, 80)).toBe(true)
  const gold = game.gold
  game.update(tick)
  expect(game.gold).toBe(gold + 4 + boss.bonusGold)
  expect(game.phase).toBe('reward')
  expect(game.bossDefeated).toBe(true)
  game.update(tick)
  expect(game.gold).toBe(gold + 4 + boss.bonusGold)
  expect(game.chooseReward(game.offers[0].id)).toBe(true)
  game.startWave()
  expect(game.bossDefeated).toBe(false)
  expect(bossName(game.wave)).toBe('')
})

test.each([
  [8, 5, 'ready'],
  [2, 0, 'lost'],
] as const)('a boss escape at %i lives leaves %i lives', (lives, remaining, phase) => {
  const { game, opponent } = bossEncounter(2)
  const goal = path.at(-1)!
  Object.assign(opponent, { x: goal.x - 0.1, y: goal.y, next: path.length - 1 })
  game.enemies = [opponent]
  game.lives = lives
  const gold = game.gold
  game.update(tick)
  expect(game.lives).toBe(remaining)
  expect(game.phase).toBe(phase)
  expect(game.gold).toBe(gold)
  expect(game.bossDefeated).toBe(false)
  expect(game.offers).toEqual([])
})
