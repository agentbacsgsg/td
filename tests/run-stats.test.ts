import { expect, test } from 'vitest'
import type { EnemyKind } from '../src/enemies'
import { member } from '../src/roster'
import { Game, type Enemy } from '../src/simulation'
import { createStats, summarize } from '../src/stats'

const tick = 1 / 60
const sites: [number, number][] = [[112, 96], [112, 192], [144, 96]]

function enemyAt(x: number, changes: Partial<Enemy> = {}): Enemy {
  return {
    x, y: 144, kind: 'slime', next: 1, hp: 1000, maxHp: 1000, shield: 0,
    slow: 0, duration: 0, burn: 0, healIn: 0, healFlash: 0, ...changes,
  }
}

// An active wave with no spawns and no damage resistance, so each test owns the field.
function arena(...ids: string[]) {
  const game = new Game([...new Set(ids)])
  game.gold = 1000
  ids.forEach((id, i) => expect(game.place(...sites[i], member(id))).toBe(true))
  game.startWave()
  game['pending'] = []
  game.wave = 3
  return game
}

function run(game: Game, ticks: number, held: Enemy[] = []) {
  const spots = held.map(({ x, y, next }) => ({ x, y, next }))
  for (let i = 0; i < ticks; i++) {
    held.forEach((enemy, j) => Object.assign(enemy, spots[j]))
    game.update(tick)
  }
}

function removed(enemies: Enemy[]) {
  return enemies.reduce((sum, enemy) => sum + enemy.maxHp - enemy.hp, 0)
}

test.each(['A', 'B', 'C', 'D', 'E', 'F', 'G'].flatMap((id) => [[id, 1], [id, 3]] as const))(
  'defender %s at level %i is credited with all the damage it deals',
  (id, level) => {
    const game = arena(id)
    const [tower] = game.towers
    while (tower.level < level) expect(game.upgrade(tower)).toBe(true)
    const enemies = [100, 110, 120].map((x) => enemyAt(x))
    game.enemies = [...enemies]
    run(game, 210)
    const [report] = summarize(game.stats).defenders
    expect(removed(enemies)).toBeGreaterThan(0)
    expect(report.damage).toBeCloseTo(removed(enemies))
    expect(report).toMatchObject({ unitId: id, level, kills: 0 })
    expect(report.combatSeconds).toBeCloseTo(3.5)
  },
)

test.each([['B', 3], ['E', 1], ['E', 3]] as const)(
  'delayed damage from %s at level %i is credited after the sale',
  (id, level) => {
    const game = arena(id)
    const [tower] = game.towers
    while (tower.level < level) expect(game.upgrade(tower)).toBe(true)
    const enemy = enemyAt(100, { hp: 10, maxHp: 10 })
    game.enemies = [enemy]
    run(game, 1)
    const before = game.stats.defenders[0].damage
    expect(game.sell(tower)).toBe(true)
    run(game, 200)
    const [report] = game.stats.defenders
    expect(report.sold).toBe(true)
    expect(report.damage).toBeGreaterThan(before)
    expect(report.damage).toBeCloseTo(removed([enemy]))
    expect(report.kills).toBe(1)
    expect(report.combatSeconds).toBeCloseTo(tick)
  },
)

test('a slick keeps slowing for the copy that was sold', () => {
  const game = arena('C')
  const enemy = enemyAt(112)
  game.enemies = [enemy]
  run(game, 1, [enemy])
  game.sell(game.towers[0])
  run(game, 200, [enemy])
  expect(game.stats.defenders[0].slowSeconds).toBeCloseTo(3, 1)
})

test('overkill is excluded and the killing blow counts one kill', () => {
  const game = arena('A')
  game.enemies = [enemyAt(112, { hp: 1, maxHp: 8, shield: 2 })]
  run(game, 1)
  expect(game.stats.defenders[0]).toMatchObject({ damage: 3, kills: 1 })
})

test('shield removed counts as damage, including a partly absorbed hit', () => {
  const game = arena('A')
  const enemy = enemyAt(112, { hp: 100, maxHp: 100, shield: 8 })
  game.enemies = [enemy]
  run(game, 1)
  expect(game.stats.defenders[0].damage).toBe(5)
  game.towers[0].cooldown = 0
  run(game, 1)
  expect([enemy.shield, enemy.hp]).toEqual([0, 98])
  expect(game.stats.defenders[0].damage).toBe(10)
})

test('healed health counts again when it is removed again', () => {
  const game = arena('A')
  const enemy = enemyAt(112, { hp: 100, maxHp: 100 })
  game.enemies = [enemy]
  run(game, 1)
  enemy.hp = enemy.maxHp
  game.towers[0].cooldown = 0
  run(game, 1)
  expect(game.stats.defenders[0].damage).toBe(10)
})

test('a burn belongs to the copy that refreshed it last', () => {
  const game = arena('E', 'E')
  const [first, second] = game.towers
  second.cooldown = 100
  const enemy = enemyAt(112)
  game.enemies = [enemy]
  run(game, 1)
  first.cooldown = 100
  second.cooldown = 0
  run(game, 1)
  second.cooldown = 100
  run(game, 60)
  expect(game.stats.defenders[0].damage).toBeCloseTo(5 + 2 * tick)
  expect(game.stats.defenders[1].damage).toBeCloseTo(5 + 2 * 60 * tick)
})

// Each slick is [slow, seconds left]. The winner is the id of the copy that owns it.
test.each([
  ['the stronger slick', [0.45, 3], [0.65, 2], 2],
  ['the longer lasting of equal slicks', [0.45, 2], [0.45, 3], 2],
  ['the earlier of identical slicks', [0.45, 3], [0.45, 3], 1],
] as const)('overlapping slicks credit %s once per enemy and tick', (_, first, second, winner) => {
  const game = arena('C', 'C')
  for (const tower of game.towers) tower.cooldown = 100
  const enemies = [enemyAt(112), enemyAt(120)]
  game.enemies = [...enemies]
  game.effects = [first, second].map(([slow, life], i) => ({
    kind: 'oil', ownerId: game.towers[i].id, x: 112, y: 144, radius: 75, life, slow,
  }))
  run(game, 30, enemies)
  for (const { id, slowSeconds } of game.stats.defenders) {
    expect(slowSeconds).toBeCloseTo(id === winner ? 2 * 30 * tick : 0)
  }
})

test('the tick a slick lands counts once, and a killed enemy counts none', () => {
  const slowed = arena('C')
  slowed.enemies = [enemyAt(112)]
  run(slowed, 1)
  expect(slowed.stats.defenders[0].slowSeconds).toBeCloseTo(tick)

  const killed = arena('C')
  killed.enemies = [enemyAt(112, { hp: 1, maxHp: 1 })]
  run(killed, 1)
  expect(killed.stats.defenders[0]).toMatchObject({ kills: 1, slowSeconds: 0 })
})

test.each([
  [1, [100, 190], 70],
  [3, [100, 190], 145],
  [3, [20], 20],
])('a level %i pull on enemies at %j records %i px moved back', (level, positions, distance) => {
  const game = arena('D')
  const [tower] = game.towers
  while (tower.level < level) expect(game.upgrade(tower)).toBe(true)
  game.enemies = positions.map((x) => enemyAt(x))
  run(game, 1)
  expect(game.stats.defenders[0].pulledDistance).toBeCloseTo(distance)
})

test('a pull records nothing for an enemy its own hit kills', () => {
  const game = arena('D')
  game.enemies = [enemyAt(100), enemyAt(190, { hp: 1, maxHp: 1 })]
  run(game, 1)
  expect(game.stats.defenders[0]).toMatchObject({ kills: 1, pulledDistance: 0 })
})

test.each<[EnemyKind, number, number, Game['phase']]>([
  ['slime', 15, 1, 'ready'],
  ['boss', 15, 3, 'ready'],
  ['boss', 2, 2, 'lost'],
  ['slime', 1, 1, 'lost'],
])('an escaping %s with %i lives left costs %i', (kind, lives, lost, phase) => {
  const game = arena()
  game.lives = lives
  game.enemies = [enemyAt(783.9, { y: 304, next: 7, kind })]
  run(game, 3)
  expect(game.phase).toBe(phase)
  expect(game.lives).toBe(lives - lost)
  expect(game.stats).toMatchObject({ leaks: 1, livesLost: lost })
})

test('combat time skips countdowns and reward choices', () => {
  const game = new Game(['A'])
  expect(game.place(...sites[0])).toBe(true)
  game.update(10)
  expect(game.stats.defenders[0].combatSeconds).toBe(0)
  game.startWave()
  game.update(1)
  game.phase = 'reward'
  game.update(5)
  game.phase = 'ready'
  game.countdown = 5
  game.update(4)
  expect(game.stats.defenders[0].combatSeconds).toBeCloseTo(1)
})

test('double speed gives the same figures', () => {
  function play(speed: number) {
    const game = new Game(['A', 'B', 'C', 'D', 'E', 'G'], 1)
    expect(game.place(72, 80, member('A'))).toBe(true)
    expect(game.place(152, 208, member('E'))).toBe(true)
    game.startWave()
    for (let frame = 0; frame < 400 * 60; frame++) {
      if (game.phase === 'won' || game.phase === 'lost') break
      if (game.phase === 'reward') game.chooseReward(game.offers[0].id)
      game.update(tick, speed)
    }
    return { phase: game.phase, wave: game.wave, stats: game.stats }
  }
  const normal = play(1)
  expect(normal.phase).toBe('lost')
  expect(play(2)).toEqual(normal)
})

test('gold spent and refunded match the gold that moved', () => {
  const game = new Game(['A', 'B'])
  game.gold = 1000
  game.place(...sites[0], member('A'))
  game.place(...sites[1], member('B'))
  const [first, second] = game.towers
  game.upgrade(first)
  game.upgrade(first)
  expect(game.sell(second)).toBe(true)
  expect(game.sell(second)).toBe(false)
  const report = summarize(game.stats)
  expect(report).toMatchObject({ spent: 165, refunded: 38 })
  expect(report.spent - report.refunded).toBe(1000 - game.gold)
})

test('a new run starts with an empty ledger', () => {
  const game = arena('A')
  game.enemies = [enemyAt(112)]
  run(game, 1)
  expect(new Game(['A']).stats).toEqual(createStats())
  expect(game.stats.defenders).toHaveLength(1)
})

// The outcomes were taken from v0.10.0 with every copy set to First, now the default.
test.each([
  [2, 'lost', 0, 48, 15],
  [6, 'won', 15, 41, 0],
] as const)(
  'recording leaves a run with %i defenders unchanged',
  (count, phase, lives, gold, livesLost) => {
    const game = new Game(['A', 'B', 'C', 'D', 'E', 'G'], 1)
    const plan = [
      ['A', 72, 80], ['E', 152, 208], ['G', 264, 284], ['B', 374, 278], ['D', 572, 179], ['C', 692, 248],
    ] as const
    let next = 0
    game.startWave()
    for (let frame = 0; frame < 400 * 60; frame++) {
      if (game.phase === 'won' || game.phase === 'lost') break
      if (game.phase === 'reward') game.chooseReward(game.offers[0].id)
      if (next < count) {
        const [id, x, y] = plan[next]
        if (game.place(x, y, member(id))) next++
      } else {
        game.towers.find((tower) => game.upgrade(tower))
      }
      game.update(tick)
    }
    expect(game).toMatchObject({ phase, wave: 5, lives, gold })
    const report = summarize(game.stats)
    expect(report.livesLost).toBe(livesLost)
    expect(report.defenders).toHaveLength(count)
    // A won run spawns 76 enemies, and every one is either killed or leaks.
    if (phase === 'won') expect(report.kills + report.leaks).toBe(76)
  },
)
