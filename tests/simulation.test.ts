import { expect, test } from 'vitest'
import { member } from '../src/roster'
import { COST, Game, WAVES } from '../src/simulation'

const tick = 1 / 60

function finishWave(game: Game) {
  for (let frame = 0; frame < 3600 && game.phase === 'active'; frame++) game.update(tick)
  expect(game.phase).not.toBe('active')
}

function enterWave(game: Game, wave: number) {
  game.lives = 100
  for (let next = game.wave + 1; next <= wave; next++) {
    if (game.phase === 'reward') expect(game.chooseReward(game.offers[0].id)).toBe(true)
    game.startWave()
    expect(game.wave).toBe(next)
    if (game.wave < wave) finishWave(game)
  }
}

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
  g.update(60, 3)
  expect(g.wave).toBe(0)
  g.startWave()
  g.startWave()
  g.update(4)
  expect(g.enemies[0].x).toBe(208)
  expect(g.enemies[0].y).toBeGreaterThan(144)
  finishWave(g)
  expect([g.wave, g.lives, g.phase]).toEqual([1, 7, 'ready'])
  expect(g.countdown).toBe(5)
  expect(g.buff).toBe('Magic resist')
  g.startWave()
  expect(g.countdown).toBe(0)
  g.update(60)
  expect([g.lives, g.phase]).toEqual([0, 'lost'])
  g.startWave()
  expect(g.wave).toBe(2)
})
test('the break ticks tower timers at countdown speed and remaining time runs at combat speed', () => {
  const g = new Game()
  g.startWave()
  finishWave(g)
  expect(g.place(48, 80)).toBe(true)
  const tower = g.towers[0]
  tower.cooldown = 8
  tower.reload = 4
  g.update(4, 3)
  expect(g.phase).toBe('ready')
  expect(g.countdown).toBeCloseTo(1)
  expect(tower.cooldown).toBeCloseTo(4)
  expect(tower.reload).toBe(0)
  expect(g.shots).toHaveLength(0)
  g.update(1.25, 3)
  expect([g.wave, g.phase, g.countdown]).toEqual([2, 'active', 0])
  expect(g.enemies[0].x).toBeCloseTo(0.75 * 70)
  expect(tower.cooldown).toBeCloseTo(2.25)
})

test('pause freezes intermission timers and starting early retains their remaining time', () => {
  const g = new Game(['F'])
  g.startWave()
  finishWave(g)
  expect(g.place(48, 80)).toBe(true)
  const tower = g.towers[0]
  tower.cooldown = 0.35
  tower.reload = 2
  g.update(0.25, 3)
  expect(g.countdown).toBeCloseTo(4.75)
  expect(tower.cooldown).toBeCloseTo(0.1)
  expect(tower.reload).toBeCloseTo(1.75)
  g.update(1, 0)
  expect(g.countdown).toBeCloseTo(4.75)
  expect(tower.cooldown).toBeCloseTo(0.1)
  expect(tower.reload).toBeCloseTo(1.75)
  g.startWave()
  expect(g.phase).toBe('active')
  expect(tower.cooldown).toBeCloseTo(0.1)
  expect(tower.reload).toBeCloseTo(1.75)
  g.update(tick)
  expect(tower.cooldown).toBeCloseTo(0.1 - tick)
  expect(tower.reload).toBeCloseTo(1.75 - tick)
  expect(g.shots).toHaveLength(0)
})
test('reinvesting kill rewards can win and a fresh run resets state', () => {
  const g = new Game(['A', 'B', 'C', 'D', 'E', 'G'])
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
  for (let wave = 1; wave <= WAVES; wave++) {
    if (g.phase === 'reward') expect(g.chooseReward(g.offers[0].id)).toBe(true)
    while (next < sites.length) {
      const [id, x, y] = sites[next]
      if (g.gold < member(id).cost) break
      expect(g.place(x, y, member(id))).toBe(true)
      next++
    }
    g.startWave()
    finishWave(g)
  }
  expect(g.phase).toBe('won')
  expect(g.lives).toBeGreaterThan(0)
  expect(new Game().towers).toHaveLength(0)
})

test('the issue #7 magic opening can win by reinvesting in magic defenders', () => {
  const g = new Game(['A', 'C', 'D', 'E', 'F', 'G'])
  const plan = [
    ['C', 288, 256],
    ['E', 352, 256],
    ['D', 512, 192],
    ['E', 560, 192],
    ['D', 128, 224],
    ['C', 704, 224],
    ['E', 384, 192],
  ] as const
  let next = 0
  for (let frame = 0; frame < 180 * 60; frame++) {
    if (g.phase === 'won' || g.phase === 'lost') break
    if (g.phase === 'reward') expect(g.chooseReward(g.offers[0].id)).toBe(true)
    while (next < plan.length) {
      const [id, x, y] = plan[next]
      if (g.gold < member(id).cost) break
      expect(g.place(x, y, member(id))).toBe(true)
      next++
    }
    if (!g.wave) g.startWave()
    g.update(tick)
  }
  expect(g.phase).toBe('won')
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

test('only squad members deploy, including repeated copies', () => {
  const g = new Game(['C', 'H'])
  expect(g.place(144, 208, member('A'))).toBe(false)
  expect(g.place(144, 208, member('H'))).toBe(false)
  expect(g.place(144, 208)).toBe(true)
  expect(g.place(272, 272)).toBe(true)
  expect(g.gold).toBe(10)
})

test.each([
  [1, 'Armor', 'A', 8 - 5 * 0.6],
  [1, 'Armor', 'E', 8 - 5],
  [2, 'Magic resist', 'A', 12 - 5],
  [2, 'Magic resist', 'E', 12 - 5 * 0.6],
] as const)('wave %i %s adjusts damage from %s', (wave, buff, id, hp) => {
  const g = new Game([id])
  enterWave(g, wave)
  expect(g.buff).toBe(buff)
  expect(g.place(48, 80)).toBe(true)
  g.update(tick)
  expect(g.enemies[0].hp).toBeCloseTo(hp)
})

test('Speed and Health apply only to their designated waves', () => {
  const g = new Game()
  enterWave(g, 3)
  expect(g.buff).toBe('Speed')
  g.update(1)
  expect(g.enemies[0].x).toBeCloseTo(75 * 1.35)
  expect(g.enemies[0].maxHp).toBe(16)
  finishWave(g)
  g.startWave()
  expect(g.buff).toBe('Health')
  g.update(1)
  expect(g.enemies[0].x).toBeCloseTo(80)
  expect(g.enemies[0].maxHp).toBe(30)
})

test('Horde spawns 32 enemies in the original 13.5-second span', () => {
  const g = new Game()
  enterWave(g, 5)
  expect(g.buff).toBe('Horde')
  g.update(tick)
  expect(g.enemies).toHaveLength(1)
  g.update(13.5 - tick)
  expect(g.enemies).toHaveLength(31)
  g.update(tick)
  expect(g.enemies).toHaveLength(32)
  expect(g.enemies[0].maxHp).toBe(24)
})

test('C4 leads through a bend and detonates after two seconds', () => {
  const g = new Game(['B'])
  g.startWave()
  g.update(2)
  expect(g.place(144, 80)).toBe(true)
  g.update(tick)
  expect(g.effects).toHaveLength(1)
  expect(g.effects[0]).toMatchObject({ kind: 'charge', x: 208, radius: 90, life: 2 })
  expect(g.effects[0].y).toBeCloseTo(196)
  g.update(2 - tick)
  expect(g.enemies.every((enemy) => enemy.hp === 8)).toBe(true)
  g.update(tick)
  expect(g.effects[0]).toMatchObject({ kind: 'blast', x: 208, radius: 90 })
  expect(g.effects[0].y).toBeCloseTo(196)
  expect(g.enemies).toHaveLength(2)
  expect(g.gold).toBe(43)
})

test('oil damages on impact and slows enemies entering the slick until it expires', () => {
  const g = new Game(['C'])
  expect(g.place(48, 80)).toBe(true)
  g.startWave()
  g.update(1)
  expect(g.effects[0]).toMatchObject({ kind: 'oil', x: 0, y: 144, radius: 75 })
  expect(g.enemies[0].hp).toBe(4)
  expect(g.enemies[0].x).toBeCloseTo(65 * 0.55)
  g.update(0.2)
  expect(g.enemies[1]).toMatchObject({ hp: 8, slow: 0.45 })
  expect(g.enemies[1].duration).toBeGreaterThan(0)
  g.update(2)
  expect(g.effects).toHaveLength(0)
  expect(g.enemies.every((enemy) => enemy.slow === 0 && enemy.duration === 0)).toBe(true)
})

test('Singularity pulls enemies backward around bends and stops at the rearmost enemy hit', () => {
  const g = new Game(['D'])
  g.startWave()
  g.update(3.8)
  const [front, middle, rear, outside] = g.enemies
  const frontProgress = 208 + front.y - 144
  middle.x = 200
  rear.x = 166
  const outsideProgress = outside.x
  for (const enemy of g.enemies) enemy.hp = enemy.maxHp = 100
  expect(g.place(272, 180)).toBe(true)
  g.update(tick)
  expect(g.effects[0]).toMatchObject({ kind: 'pull', x: 208, radius: 110 })
  expect(front.y).toBe(144)
  expect(front.x).toBeCloseTo(frontProgress - 70 + 65 * tick)
  expect(middle.x).toBeCloseTo(166 + 65 * tick)
  expect(rear.x).toBeCloseTo(166 + 65 * tick)
  expect(outside.x).toBeCloseTo(outsideProgress + 65 * tick)
  const hitHp = 100 - member('D').damage
  expect(g.enemies.map((enemy) => enemy.hp)).toEqual([hitHp, hitHp, hitHp, 100])
})

test('Ignite deals magic damage over time and a repeated hit refreshes one burn', () => {
  const g = new Game(['E'])
  enterWave(g, 2)
  expect(g.place(48, 80)).toBe(true)
  g.update(tick)
  const first = g.enemies[0]
  expect(first.burn).toBe(3)
  g.update(1)
  expect(first.burn).toBe(3)
  expect(first.hp).toBeCloseTo(12 - (5 + 2 + 5) * 0.6)
  g.towers[0].cooldown = 4
  g.update(3)
  expect(first.burn).toBe(0)
  expect(first.hp).toBeCloseTo(12 - (5 + 2 + 5 + 6) * 0.6)
  expect(g.enemies.slice(1).every((enemy) => enemy.burn === 0)).toBe(true)
})

test('Derek hits one target for 8 total physical damage with both swords', () => {
  const g = new Game(['G'])
  enterWave(g, 2)
  g.update(1.1)
  expect(g.place(48, 96)).toBe(true)
  g.update(tick)
  expect(g.shots).toMatchObject([{ source: 'G' }])
  expect(g.enemies.map((enemy) => enemy.hp)).toEqual([4, 12])
})

test('dual rifles limit volleys to three targets and reload for two seconds', () => {
  const g = new Game(['F'])
  g.startWave()
  g.update(4.3)
  expect(g.place(144, 192)).toBe(true)
  g.update(tick)
  expect(g.enemies.map((enemy) => enemy.hp)).toEqual([6.2, 6.2, 6.2, 8])
  g.update(5 * 0.35)
  expect(g.towers[0].reload).toBe(2)
  g.update(2 - tick)
  expect(g.towers[0].reload).toBeCloseTo(tick)
  expect(g.shots).toHaveLength(0)
  g.update(tick)
  expect(g.towers[0].reload).toBe(0)
  expect(g.shots.length).toBeGreaterThan(0)
})

test('an unlocked air commander strikes the whole wave and adds one kill gold without stacking', () => {
  const unit = member('H')
  const locked = unit.locked
  let g: Game
  try {
    unit.locked = false
    g = new Game(['H', 'G'])
  } finally {
    unit.locked = locked
  }
  g.gold = 2 * unit.cost + member('G').cost
  g.startWave()
  g.update(1.2)
  expect(g.place(720, 400)).toBe(true)
  expect(g.place(672, 400)).toBe(true)
  g.update(tick)
  expect(g.effects.map((effect) => effect.kind)).toEqual(['strike', 'strike'])
  expect(g.enemies).toHaveLength(0)
  expect(g.gold).toBe(member('G').cost + 10)
  expect(g.towers[0].cooldown).toBe(30)
  g.towers[1].cooldown = 30
  expect(g.place(48, 96, member('G'))).toBe(true)
  g.update(2.1)
  expect(g.gold).toBe(15)
})
