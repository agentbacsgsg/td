import { expect, test } from 'vitest'
import { member } from '../src/roster'
import { Game, type Enemy } from '../src/simulation'
import { nextUpgrade } from '../src/upgrades'

const tick = 1 / 60

function enemyAt(x: number): Enemy {
  return {
    x, y: 144, next: 1, kind: 'slime', hp: 100, maxHp: 100, shield: 0,
    slow: 0, duration: 0, burn: 0, healIn: 0, healFlash: 0,
  }
}

function attackers(id: string, positions: number[], level = 3) {
  const game = new Game([id])
  game.startWave()
  game.update(tick)
  expect(game.place(80, 96)).toBe(true)
  const [tower] = game.towers
  game.gold = 100
  for (let i = 1; i < level; i++) expect(game.upgrade(tower)).toBe(true)
  game.enemies = positions.map(enemyAt)
  return { game, tower, enemies: game.enemies }
}

test.each([
  ['A', 'Deadeye'],
  ['B', 'Cluster charge'],
  ['C', 'Tar slick'],
  ['D', 'Gravity well'],
  ['E', 'Wildfire'],
  ['F', 'Covering fire'],
  ['G', 'Whirlwind'],
])('%s buys improved stats and unlocks %s with a second purchase', (id, ability) => {
  const game = new Game([id])
  const base = { ...member(id) }
  expect(game.place(80, 96)).toBe(true)
  const [tower] = game.towers
  expect(tower.level).toBe(1)
  game.gold = 100
  const { cost: firstCost, description } = nextUpgrade(tower)!
  expect(description).toContain('Range')
  expect(game.upgrade(tower)).toBe(true)
  expect(tower.level).toBe(2)
  expect(tower.unit.damage).toBeGreaterThan(base.damage)
  expect(tower.unit.interval).toBeLessThan(base.interval)
  expect(tower.unit.range).toBeGreaterThan(base.range)
  expect(tower.unit.ability).toBe(base.ability)
  expect(game.gold).toBe(100 - firstCost)

  const { cost: secondCost } = nextUpgrade(tower)!
  expect(nextUpgrade(tower)?.description).toContain(ability)
  expect(game.upgrade(tower)).toBe(true)
  expect(tower.level).toBe(3)
  expect(tower.unit.ability).toContain(ability)
  expect(nextUpgrade(tower)).toBeUndefined()
  expect(game.upgrade(tower)).toBe(false)
  expect(game.gold).toBe(100 - firstCost - secondCost)
  expect(member(id)).toEqual(base)
})

test('upgrades belong to one copy and preserve its attack and reload timers', () => {
  const game = new Game(['F'])
  game.gold = 120
  expect(game.place(80, 96)).toBe(true)
  expect(game.place(128, 96)).toBe(true)
  const [tower, otherCopy] = game.towers
  const { cost } = nextUpgrade(tower)!
  expect(game.upgrade(tower)).toBe(false)
  expect(game.gold).toBe(0)
  game.gold = cost
  expect(game.upgrade({ ...tower })).toBe(false)
  expect(new Game(['F']).upgrade(tower)).toBe(false)
  expect(game.gold).toBe(cost)
  tower.cooldown = 0.2
  tower.reload = 1.5
  game.startWave()
  expect(game.upgrade(tower)).toBe(true)
  expect(game.gold).toBe(0)
  expect(tower.cooldown).toBe(0.2)
  expect(tower.reload).toBe(1.5)
  expect(otherCopy.level).toBe(1)
  expect(otherCopy.unit).toBe(member('F'))
  expect(game.squad[0]).toBe(member('F'))
})

test.each(['won', 'lost'] as const)('upgrades are closed after a %s run', (phase) => {
  const { game, tower } = attackers('G', [], 1)
  game.phase = phase
  expect(game.upgrade(tower)).toBe(false)
  expect(game.gold).toBe(100)
  expect(tower.level).toBe(1)
})

test('Yusuf doubles his damage and pierces Armor every third shot at level three', () => {
  const { game, tower, enemies } = attackers('A', [30, 20])
  const damage = tower.unit.damage
  game.update(tick)
  expect(enemies[0].hp).toBeCloseTo(100 - damage * 0.6)
  game.update(tower.unit.interval * 2)
  expect(enemies[0].hp).toBeCloseTo(100 - damage * (2 * 0.6 + 2))
  expect(enemies[1].hp).toBe(100)
  expect(tower.volleys).toBe(0)
})

test('Mohammad snapshots each charge when thrown and adds a timed aftershock at level three', () => {
  const { game, tower, enemies: [first] } = attackers('B', [38], 1)
  game.update(tick)
  expect(game.upgrade(tower)).toBe(true)
  expect(game.upgrade(tower)).toBe(true)
  game.update(2)
  expect(first.hp).toBeCloseTo(100 - member('B').damage * 0.6)
  expect(game.effects.map((effect) => effect.kind)).toEqual(['blast'])

  const second = enemyAt(38)
  game.enemies = [second]
  tower.cooldown = 0
  game.update(tick)
  game.update(2)
  expect(second.hp).toBeCloseTo(100 - tower.unit.damage * 0.6)
  expect(game.effects.map(({ kind, radius }) => [kind, radius])).toEqual([['blast', 90], ['charge', 65]])
  game.update(0.6 - tick)
  expect(second.hp).toBeCloseTo(100 - tower.unit.damage * 0.6)
  game.update(tick)
  expect(second.hp).toBeCloseTo(100 - tower.unit.damage * 1.5 * 0.6)
})

test('Piddy hits and slows enemies across his larger slick', () => {
  const { game, enemies } = attackers('C', [100, 20, 200])
  game.update(tick)
  expect(enemies.map((enemy) => [enemy.hp, enemy.slow])).toEqual([
    [94, 0.65],
    [94, 0.65],
    [100, 0],
  ])
})

test('Stephen pulls enemies behind the rearmost target', () => {
  const { game, enemies } = attackers('D', [170, 95, 40])
  game.update(tick)
  expect(enemies[0].x).toBeCloseTo(70 + 65 * tick)
  expect(enemies[1].x).toBeCloseTo(50 + 65 * tick)
  expect(enemies[2].x).toBeCloseTo(40 + 65 * tick)
})

test('Capri spreads her burn around a single-target hit', () => {
  // The one furthest along is hit. Its neighbour is 60 behind it and the last enemy 85.
  const { game, enemies } = attackers('E', [100, 40, 15])
  game.update(tick)
  expect(enemies.map((enemy) => [enemy.hp, enemy.burn])).toEqual([[93, 3], [100, 3], [100, 0]])
  game.update(tick)
  expect(enemies[1].hp).toBeCloseTo(100 - 2 * tick)
})

test('AK King hits all targets on the final volley and then reloads', () => {
  const { game, tower, enemies } = attackers('F', [115, 100, 80, 60, 50, 200])
  game.update(tick)
  expect(game.shots).toHaveLength(3)
  expect(enemies[3].hp).toBe(100)
  tower.cooldown = 0
  tower.volleys = 5
  game.update(tick)
  expect(tower.reload).toBe(2)
  expect(tower.volleys).toBe(0)
  expect(enemies[3].hp).toBeCloseTo(100 - 4 * 0.6)
  expect(enemies[4].hp).toBeCloseTo(100 - 4 * 0.6)
  expect(enemies[5].hp).toBe(100)
})

test('Derek switches from one target to a whirlwind that hits every enemy in range', () => {
  const { game, tower, enemies } = attackers('G', [120, 100, 55, 30, 160], 2)
  game.update(tick)
  expect(enemies.filter((enemy) => enemy.hp < 100)).toHaveLength(1)
  expect(game.upgrade(tower)).toBe(true)
  tower.cooldown = 0
  game.update(tick)
  expect(game.effects).toMatchObject([{ kind: 'whirlwind', x: tower.x, y: tower.y, radius: tower.unit.range }])
  expect(enemies[0].hp).toBeCloseTo(100 - 2 * 11 * 0.6)
  for (const enemy of enemies.slice(1, 4)) expect(enemy.hp).toBeCloseTo(100 - 11 * 0.6)
  expect(enemies[4].hp).toBe(100)
})

test('a five-wave run can fund Whirlwind from kill rewards and still win', () => {
  const game = new Game(['A', 'B', 'C', 'D', 'E', 'G'])
  const sites = [
    ['A', 72, 80],
    ['E', 152, 208],
    ['G', 264, 284],
    ['B', 374, 278],
    ['E', 492, 176],
    ['D', 572, 179],
    ['C', 692, 248],
  ] as const
  let next = 0
  let masteryWave = 0
  game.startWave()
  for (let frame = 0; frame < 180 * 60; frame++) {
    if (game.phase === 'won' || game.phase === 'lost') break
    if (game.phase === 'reward') expect(game.chooseReward(game.offers[0].id)).toBe(true)
    const derek = game.towers[2]
    if (derek && nextUpgrade(derek)) {
      if (game.upgrade(derek) && derek.level === 3) masteryWave = game.wave
    } else if (next < sites.length) {
      const [id, x, y] = sites[next]
      if (game.place(x, y, member(id))) next++
    }
    game.update(tick)
  }
  expect(masteryWave).toBeGreaterThan(0)
  expect(masteryWave).toBeLessThanOrEqual(5)
  expect(game.phase).toBe('won')
})
