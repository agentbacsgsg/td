import { expect, test } from 'vitest'
import { healing, waveKinds } from '../src/enemies'
import { Game, type Enemy } from '../src/simulation'

const tick = 1 / 60

function enemyAt(kind: Enemy['kind'], x: number, hp = 10): Enemy {
  return {
    x, y: 144, kind, hp, maxHp: 10, shield: 0, next: 1,
    slow: 0, duration: 0, burn: 0, healIn: healing.interval, healFlash: 0,
  }
}

test('each wave spawns the listed enemy types with the original wave size', () => {
  const game = new Game()
  game.lives = 100
  const expected = [
    ['slime'],
    ['slime', 'runner', 'boss'],
    ['slime', 'tank'],
    ['slime', 'shield', 'healer', 'boss'],
    ['slime', 'healer', 'tank', 'shield', 'runner'],
  ]
  const counts = [8, 10, 12, 14, 32]
  for (let wave = 1; wave <= expected.length; wave++) {
    game.startWave()
    const baseCount = 6 + 2 * wave
    game.update((1.15 - wave * 0.05) * (baseCount - 1) + tick)
    expect(game.enemies).toHaveLength(counts[wave - 1])
    expect(waveKinds(wave)).toEqual(expected[wave - 1])
    expect([...new Set(game.enemies.map((enemy) => enemy.kind))]).toEqual(waveKinds(wave))
    if (wave === 3) expect(game.enemies.find((enemy) => enemy.kind === 'tank')?.maxHp).toBe(24)
    if (wave === 4) expect(game.enemies.find((enemy) => enemy.kind === 'shield')?.shield).toBe(8)
    for (let frame = 0; game.phase === 'active' && frame < 3600; frame++) game.update(tick)
  }
})

test('runners outpace slimes while tanks move more slowly', () => {
  const game = new Game()
  game.startWave()
  game.update(tick)
  const tank = enemyAt('tank', 40)
  const runner = enemyAt('runner', 40)
  const slime = enemyAt('slime', 40)
  game.enemies = [tank, runner, slime]
  game.update(tick)
  expect(tank.x - 40).toBeCloseTo(65 * 0.7 * tick)
  expect(runner.x - 40).toBeCloseTo(65 * 1.4 * tick)
  expect(slime.x - 40).toBeCloseTo(65 * tick)
})

test('a shield absorbs post-resistance damage and passes excess damage through to HP', () => {
  const game = new Game()
  game.startWave()
  game.update(tick)
  const shielded = enemyAt('shield', 30, 3)
  shielded.shield = 8
  game.enemies = [shielded]
  expect(game.place(80, 96)).toBe(true)
  const startingGold = game.gold
  game.update(tick)
  expect(shielded).toMatchObject({ shield: 5, hp: 3 })
  game.update(0.7)
  expect(shielded).toMatchObject({ shield: 2, hp: 3 })
  game.update(0.7)
  expect(shielded).toMatchObject({ shield: 0, hp: 2 })
  expect(game.gold).toBe(startingGold)
  game.update(0.7)
  expect(shielded.hp).toBe(0)
  expect(game.gold).toBe(startingGold + 4)
})

test('healers periodically restore living allies in range up to max HP', () => {
  const game = new Game()
  game.startWave()
  game.update(tick)
  const healer = enemyAt('healer', 100, 2)
  const ally = enemyAt('slime', 90, 3)
  const shieldedAlly = enemyAt('shield', 110, 9)
  const distant = enemyAt('slime', 206, 3)
  const fallen = enemyAt('slime', 95, 0)
  shieldedAlly.shield = 1
  healer.healIn = 2 * tick
  game.enemies = [healer, ally, shieldedAlly, distant]
  game.update(tick)
  expect(ally).toMatchObject({ hp: 3, healFlash: 0 })
  game.enemies.push(fallen)
  game.update(tick)
  expect(healer.hp).toBe(2)
  expect(ally).toMatchObject({ hp: 7, healFlash: healing.flash })
  expect(shieldedAlly).toMatchObject({ hp: 10, shield: 1, healFlash: healing.flash })
  expect(distant.hp).toBe(3)
  expect(fallen.hp).toBe(0)
  expect(game.enemies).not.toContain(fallen)

  game.update(healing.interval - tick)
  expect(ally).toMatchObject({ hp: 7, healFlash: 0 })
  game.update(tick)
  expect(ally).toMatchObject({ hp: 10, healFlash: healing.flash })
})
