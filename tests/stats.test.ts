import { expect, test } from 'vitest'
import {
  createStats,
  recordCombatTime,
  recordDamage,
  recordDeploy,
  recordLeak,
  recordPull,
  recordSale,
  recordSlow,
  recordUpgrade,
  summarize,
  type RunStats,
} from '../src/stats'

function withDefenders(...ids: number[]) {
  const stats = createStats()
  for (const id of ids) recordDeploy(stats, { id, unitId: 'A', name: 'Yusuf', cost: 45 })
  return stats
}

function busyRun() {
  const stats = withDefenders(1, 2)
  recordUpgrade(stats, 1, 2, 25)
  recordCombatTime(stats, 3)
  recordDamage(stats, 1, 12.5, false)
  recordDamage(stats, 2, 30, true)
  recordSlow(stats, 1, 1.25)
  recordPull(stats, 2, 70)
  recordSale(stats, 2, 31)
  recordLeak(stats, 3)
  return stats
}

test('a new ledger is empty and independent', () => {
  const stats = createStats()
  expect(stats).toEqual({ defenders: [], leaks: 0, livesLost: 0 })
  recordLeak(stats, 1)
  expect(createStats().leaks).toBe(0)
})

test('a deployed defender starts at level one with only its cost spent', () => {
  expect(withDefenders(7).defenders).toEqual([
    {
      id: 7, unitId: 'A', name: 'Yusuf', level: 1, spent: 45, refunded: 0, sold: false,
      damage: 0, kills: 0, combatSeconds: 0, slowSeconds: 0, pulledDistance: 0,
    },
  ])
})

test('upgrades set the level and add to the gold spent', () => {
  const stats = withDefenders(1)
  recordUpgrade(stats, 1, 2, 25)
  recordUpgrade(stats, 1, 3, 40)
  expect(stats.defenders[0]).toMatchObject({ level: 3, spent: 110 })
})

test('damage, kills, slow and pull add up', () => {
  const stats = withDefenders(1)
  recordDamage(stats, 1, 5, false)
  recordDamage(stats, 1, 2.5, true)
  recordSlow(stats, 1, 0.5)
  recordSlow(stats, 1, 0.25)
  recordPull(stats, 1, 40)
  recordPull(stats, 1, 12.5)
  expect(stats.defenders[0]).toMatchObject({
    damage: 7.5, kills: 1, slowSeconds: 0.75, pulledDistance: 52.5,
  })
})

test('each leak counts one enemy and the lives it took', () => {
  const stats = createStats()
  recordLeak(stats, 1)
  recordLeak(stats, 5)
  expect(stats).toMatchObject({ leaks: 2, livesLost: 6 })
})

test('combat time only counts for unsold defenders', () => {
  const stats = withDefenders(1, 2)
  recordCombatTime(stats, 2)
  recordSale(stats, 1, 31)
  recordCombatTime(stats, 1.5)
  expect(stats.defenders.map((d) => d.combatSeconds)).toEqual([2, 3.5])
})

test('a sold defender still receives delayed damage, kills, slow and pull', () => {
  const stats = withDefenders(1)
  recordSale(stats, 1, 31)
  recordDamage(stats, 1, 14, true)
  recordSlow(stats, 1, 2)
  recordPull(stats, 1, 30)
  expect(stats.defenders[0]).toMatchObject({
    sold: true, damage: 14, kills: 1, slowSeconds: 2, pulledDistance: 30,
  })
})

test('a sale counts once', () => {
  const stats = withDefenders(1)
  recordSale(stats, 1, 31)
  recordSale(stats, 1, 99)
  expect(stats.defenders[0]).toMatchObject({ sold: true, refunded: 31 })
  expect(summarize(stats).refunded).toBe(31)
})

test('unknown ids are ignored', () => {
  const stats = withDefenders(1)
  const before = structuredClone(stats)
  recordUpgrade(stats, 9, 2, 25)
  recordSale(stats, 9, 31)
  recordDamage(stats, 9, 5, true)
  recordSlow(stats, 9, 1)
  recordPull(stats, 9, 1)
  expect(stats).toEqual(before)
})

test('rates divide by combat time and gold spent before refunds', () => {
  const stats = withDefenders(1)
  recordCombatTime(stats, 8)
  recordDamage(stats, 1, 90, false)
  recordSale(stats, 1, 31)
  expect(summarize(stats).defenders[0]).toMatchObject({ effectiveDps: 11.25, damagePerGold: 2 })
})

test('rates are zero when the divisor is zero', () => {
  const stats = createStats()
  recordDeploy(stats, { id: 1, unitId: 'A', name: 'Yusuf', cost: 0 })
  recordDamage(stats, 1, 5, false)
  expect(summarize(stats).defenders[0]).toMatchObject({ effectiveDps: 0, damagePerGold: 0 })
})

test('rates keep full precision', () => {
  const stats = withDefenders(1)
  recordCombatTime(stats, 3)
  recordDamage(stats, 1, 1, false)
  expect(summarize(stats).defenders[0].effectiveDps).toBe(1 / 3)
  expect(summarize(stats).defenders[0].damagePerGold).toBe(1 / 45)
})

test('defenders are sorted by damage, then by lowest id', () => {
  const stats = withDefenders(4, 2, 3, 1)
  recordDamage(stats, 3, 20, false)
  recordDamage(stats, 4, 5, false)
  recordDamage(stats, 2, 5, false)
  expect(summarize(stats).defenders.map((d) => d.id)).toEqual([3, 2, 4, 1])
})

test('run totals cover every defender, sold or not', () => {
  expect(summarize(busyRun())).toMatchObject({
    damage: 42.5, kills: 1, leaks: 1, livesLost: 3,
    spent: 115, refunded: 31, slowSeconds: 1.25, pulledDistance: 70,
  })
})

test('an empty run summarizes to zeros', () => {
  expect(summarize(createStats())).toEqual({
    defenders: [], damage: 0, kills: 0, leaks: 0, livesLost: 0,
    spent: 0, refunded: 0, slowSeconds: 0, pulledDistance: 0,
  })
})

test('summarizing leaves the ledger unchanged', () => {
  const stats = busyRun()
  const before = structuredClone(stats)
  summarize(stats)
  expect(stats).toEqual(before)
})

test('the ledger survives a JSON round trip and keeps recording', () => {
  const stats = busyRun()
  const restored: RunStats = JSON.parse(JSON.stringify(stats))
  expect(restored).toStrictEqual(stats)
  recordDamage(stats, 1, 4, true)
  recordDamage(restored, 1, 4, true)
  expect(summarize(restored)).toEqual(summarize(stats))
})
