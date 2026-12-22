import { expect, test } from 'vitest'
import { maps } from '../src/maps'
import { member } from '../src/roster'
import { Game, path, type Enemy, type Point } from '../src/simulation'

const tick = 1 / 60
const speed = 65

function slimeAt({ x, y }: Point, next: number): Enemy {
  return {
    x, y, next, kind: 'slime', hp: 100, maxHp: 100, shield: 0,
    slow: 0, duration: 0, burn: 0, healIn: 0, healFlash: 0,
  }
}

test('Mosswood Pass remains the default while simultaneous runs use their own routes', () => {
  const forest = new Game()
  const amber = new Game(undefined, undefined, maps[1])
  const frost = new Game(undefined, undefined, maps[2])
  expect(forest.map).toBe(maps[0])
  expect(path).toBe(forest.map.path)
  expect(forest.map.name).toBe('Mosswood Pass')
  expect(amber.map.name).toBe('Amber Ravine')
  expect(frost.map.name).toBe('Frostmere')
  for (const game of [forest, amber, frost]) game.startWave()
  frost.update(1)
  amber.update(1)
  forest.update(1)
  expect([forest.enemies[0].y, amber.enemies[0].y, frost.enemies[0].y]).toEqual([144, 336, 240])
  expect(forest.canPlace(48, 144)).toBe(false)
  expect(amber.canPlace(48, 144)).toBe(true)
  expect(frost.canPlace(48, 144)).toBe(true)
})

test.each(maps)('$name blocks its own path, turns enemies at bends, and charges a life at its own exit', (map) => {
  const game = new Game(undefined, undefined, map)
  const [start, bend, secondBend] = map.path
  const beforeExit = map.path.at(-2)!
  const exit = map.path.at(-1)!
  const midTurnY = (bend.y + secondBend.y) / 2
  expect(start.x).toBe(0)
  expect(exit.x).toBe(784)
  expect(bend.y).toBe(start.y)
  expect(beforeExit.y).toBe(exit.y)
  expect(game.canPlace(48, start.y)).toBe(false)
  expect(game.canPlace(48, start.y + 37)).toBe(false)
  expect(game.canPlace(48, start.y + 38)).toBe(true)
  expect(game.canPlace(bend.x, midTurnY)).toBe(false)
  expect(game.canPlace(752, exit.y)).toBe(false)

  let length = 0
  for (const [i, point] of map.path.entries()) {
    expect(point.x % 16).toBe(0)
    expect(point.y % 16).toBe(0)
    expect(point.y).toBeGreaterThanOrEqual(96)
    expect(point.y).toBeLessThanOrEqual(384)
    if (i === 0) continue
    const previous = map.path[i - 1]
    expect(Number(point.x === previous.x) + Number(point.y === previous.y)).toBe(1)
    length += Math.abs(point.x - previous.x) + Math.abs(point.y - previous.y)
  }
  expect(length).toBeGreaterThanOrEqual(1350)
  expect(length).toBeLessThanOrEqual(1400)

  const framesPastBend = Math.ceil(bend.x / speed / tick) + 8
  game.startWave()
  game.update(framesPastBend * tick)
  const [first] = game.enemies
  const turn = Math.sign(secondBend.y - bend.y)
  expect(first.next).toBe(2)
  expect(first.x).toBe(bend.x)
  expect(first.y).toBeCloseTo(bend.y + turn * (framesPastBend * tick * speed - bend.x))
  const framesToExit = Math.ceil(length / speed / tick)
  game.update((framesToExit - framesPastBend) * tick)
  expect(first).toMatchObject({ ...exit, next: map.path.length })
  expect(game.enemies).not.toContain(first)
  expect(game.lives).toBe(14)
})

test.each(maps)('$name leads C4 through its first bend', (map) => {
  const game = new Game(['B'], undefined, map)
  const [, bend, secondBend] = map.path
  const turn = Math.sign(secondBend.y - bend.y)
  game.startWave()
  game.update(Math.floor((bend.x - 32) / speed / tick) * tick)
  const [target] = game.enemies
  const blastY = bend.y + turn * (speed * 2 - (bend.x - target.x))
  expect(game.place(bend.x - 64, bend.y + turn * 64)).toBe(true)
  game.update(tick)
  expect(game.effects[0]).toMatchObject({ kind: 'charge', x: bend.x })
  expect(game.effects[0].y).toBeCloseTo(blastY)
  game.update(2)
  expect(game.effects[0]).toMatchObject({ kind: 'blast', x: bend.x })
  expect(game.effects[0].y).toBeCloseTo(blastY)
})

test.each(maps)('$name pulls enemies backward around its first bend', (map) => {
  const game = new Game(['D'], undefined, map)
  const [, bend, secondBend] = map.path
  const turn = Math.sign(secondBend.y - bend.y)
  const front = slimeAt({ x: bend.x, y: bend.y + turn * 32 }, 2)
  const rear = slimeAt({ x: bend.x - 64, y: bend.y }, 1)
  game.startWave()
  game.update(tick)
  game.enemies = [front, rear]
  expect(game.place(bend.x - 64, bend.y + turn * 64)).toBe(true)
  game.update(tick)
  expect(front).toMatchObject({ next: 1, y: bend.y, hp: 94 })
  expect(front.x).toBeCloseTo(bend.x - 38 + speed * tick)
  expect(rear).toMatchObject({ next: 1, y: bend.y, hp: 94 })
  expect(rear.x).toBeCloseTo(bend.x - 64 + speed * tick)
})

const deployments = {
  forest: [['A', 72, 80], ['E', 152, 208], ['G', 264, 284], ['B', 374, 278], ['E', 492, 176], ['D', 572, 179], ['C', 692, 248]],
  amber: [['A', 64, 272], ['E', 192, 224], ['G', 208, 272], ['B', 336, 224], ['E', 480, 240], ['D', 616, 208], ['C', 736, 208]],
  frost: [['A', 96, 176], ['E', 176, 176], ['G', 304, 176], ['B', 432, 160], ['E', 560, 192], ['D', 608, 320], ['C', 720, 304]],
} satisfies Record<string, [string, number, number][]>

test.each(maps)('$name can be cleared by reinvesting ordinary kill rewards', (map) => {
  const game = new Game(['A', 'B', 'C', 'D', 'E', 'G'], undefined, map)
  const sites = deployments[map.id as keyof typeof deployments]
  let next = 0
  for (let frame = 0; frame < 180 * 60; frame++) {
    if (game.phase === 'won' || game.phase === 'lost') break
    if (game.phase === 'reward') expect(game.chooseReward(game.offers[0].id)).toBe(true)
    while (next < sites.length) {
      const [id, x, y] = sites[next]
      if (game.gold < member(id).cost) break
      expect(game.place(x, y, member(id))).toBe(true)
      next++
    }
    if (!game.wave) game.startWave()
    game.update(tick)
  }
  expect(game.phase).toBe('won')
  expect(game.lives).toBeGreaterThan(0)
})
