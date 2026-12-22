import { expect, test } from 'vitest'
import { createRewardDraw } from '../src/rewards'
import { Game, type Enemy } from '../src/simulation'

const tick = 1 / 60

function enemyAt(x: number, hp = 100): Enemy {
  return {
    x, y: 144, kind: 'slime', next: 1, hp, maxHp: hp, shield: 0,
    slow: 0, duration: 0, burn: 0, healIn: 0, healFlash: 0,
  }
}

function clearBossWave(game: Game, targetWave: 2 | 4) {
  for (let wave = game.wave + 1; wave <= targetWave; wave++) {
    game.startWave()
    expect(game.wave).toBe(wave)
    if (wave < targetWave) {
      for (let frame = 0; frame < 3600 && game.phase === 'active'; frame++) game.update(tick)
      expect(game.phase).toBe('ready')
    }
  }
  game.update((1.15 - targetWave * 0.05) * (5 + 2 * targetWave) + tick)
  const boss = game.enemies.at(-1)!
  expect(boss.kind).toBe('boss')
  expect(game.offers).toEqual([])
  boss.burn = tick
  boss.hp = 0.01
  game.enemies = [enemyAt(200), boss]
  game.update(tick)
  expect(game.bossDefeated).toBe(true)
  expect(game.phase).toBe('active')
  expect(game.offers).toEqual([])
  game.enemies = []
  game.update(tick)
  expect(game.phase).toBe('reward')
}

function gameOffering(id: string) {
  const seed = Array.from({ length: 32 }, (_, index) => index)
    .find((value) => createRewardDraw(value)([]).some((reward) => reward.id === id))
  expect(seed).toBeDefined()
  const game = new Game(['A'], seed)
  game.lives = 100
  expect(game.place(48, 80)).toBe(true)
  clearBossWave(game, 2)
  return game
}

test('boss rewards pause the game and choices resume a full intermission', () => {
  const game = gameOffering('battle-focus')
  const [tower] = game.towers
  tower.cooldown = 2
  tower.reload = 1
  expect(game.offers).toHaveLength(3)
  expect(new Set(game.offers.map((offer) => offer.id)).size).toBe(3)
  expect(game.chooseReward('missing')).toBe(false)
  expect(game.place(160, 80)).toBe(false)
  expect(game.upgrade(tower)).toBe(false)
  game.update(60, 2)
  game.startWave()
  expect([game.phase, game.wave, game.countdown]).toEqual(['reward', 2, 0])
  expect([tower.cooldown, tower.reload]).toEqual([2, 1])

  const chosen = game.offers.find((offer) => offer.id === 'battle-focus')!
  expect(game.chooseReward(chosen.id)).toBe(true)
  expect(game.chooseReward(chosen.id)).toBe(false)
  expect(game.offers).toEqual([])
  expect(game.rewards).toEqual([chosen])
  expect([game.phase, game.wave, game.countdown]).toEqual(['ready', 2, 5])
  expect([tower.cooldown, tower.reload]).toEqual([2, 1])
  game.update(5, 2)
  expect([game.phase, game.wave, game.countdown]).toEqual(['active', 3, 0])
})

test('equal seeds reproduce offers and later boss rewards exclude the choice already made', () => {
  const games = [new Game(), new Game()]
  for (const game of games) {
    game.lives = 100
    clearBossWave(game, 2)
  }
  const [first, second] = games
  expect(first.offers).toEqual(second.offers)
  const [chosen] = first.offers
  for (const game of games) {
    expect(game.chooseReward(chosen.id)).toBe(true)
    clearBossWave(game, 4)
    expect(game.offers).toHaveLength(3)
    expect(game.offers.map((offer) => offer.id)).not.toContain(chosen.id)
  }
  expect(first.offers).toEqual(second.offers)
  expect(createRewardDraw(17)([])).not.toEqual(createRewardDraw(181)([]))
  expect(new Game().rewards).toEqual([])
})

test('Battle Focus boosts upgraded and newly deployed defenders', () => {
  const game = gameOffering('battle-focus')
  const [existing] = game.towers
  expect(game.chooseReward('battle-focus')).toBe(true)
  game.gold = 100
  expect(game.upgrade(existing)).toBe(true)
  expect(game.place(160, 80)).toBe(true)
  const future = game.towers[1]
  expect(game.effectiveStats(existing.unit).damage).toBe(8.4)
  expect(game.effectiveStats(future.unit).damage).toBe(6)
  expect(game.squad[0].damage).toBe(5)
  game.startWave()
  const target = enemyAt(100)
  game.enemies = [target]
  existing.cooldown = 0
  game.update(tick)
  expect(target.hp).toBeCloseTo(100 - 8.4 - 6)
})

test('Eagle Eye lets existing defenders target outside their original range', () => {
  const game = gameOffering('eagle-eye')
  const [tower] = game.towers
  expect(game.chooseReward('eagle-eye')).toBe(true)
  expect(game.effectiveStats(tower.unit).range).toBe(tower.unit.range + 15)
  game.startWave()
  const target = enemyAt(150)
  game.enemies = [target]
  tower.cooldown = 0
  game.update(tick)
  expect(target.hp).toBe(95)
})

test('Quick Hands shortens current and future attack cooldowns', () => {
  const game = gameOffering('quick-hands')
  const [tower] = game.towers
  tower.cooldown = 0.5
  expect(game.chooseReward('quick-hands')).toBe(true)
  expect(tower.cooldown).toBeCloseTo(0.4)
  expect(game.effectiveStats(tower.unit).interval).toBeCloseTo(0.56)
  game.startWave()
  const target = enemyAt(100)
  game.enemies = [target]
  game.update(0.4)
  expect(target.hp).toBe(95)
  expect(tower.cooldown).toBeCloseTo(0.56)
})

test('Bounty Charter increases later kill payouts', () => {
  const game = gameOffering('bounty-charter')
  expect(game.chooseReward('bounty-charter')).toBe(true)
  game.startWave()
  game.towers[0].cooldown = 0
  game.enemies = [enemyAt(100, 1)]
  const gold = game.gold
  game.update(tick)
  expect(game.gold).toBe(gold + 5)
})

test.each([
  ['war-chest', 'gold', 40],
  ['castle-guard', 'lives', 4],
] as const)('%s immediately raises %s by %i', (id, stat, bonus) => {
  const game = gameOffering(id)
  const before = game[stat]
  expect(game.chooseReward(id)).toBe(true)
  expect(game.chooseReward(id)).toBe(false)
  expect(game[stat]).toBe(before + bonus)
})
