import { expect, test } from 'vitest'
import { Confirmation, copyName, isHeldActivation, pressGuard, Shield, tooSoon } from '../src/panel'
import { Game } from '../src/simulation'
import { summarize } from '../src/stats'

function armed(at = 1000) {
  const sale = new Confirmation()
  expect(sale.press(at, 'active')).toBe('armed')
  return sale
}

test.each([0, 150, 390, 600, 699])('a second press %i ms after arming is ignored', (delay) => {
  const sale = armed()
  expect(sale.press(1000 + delay, 'active')).toBe('waiting')
})

test('an early press restarts the wait', () => {
  const sale = armed()
  expect(sale.press(1600, 'active')).toBe('waiting')
  expect(sale.press(2299, 'active')).toBe('waiting')
  expect(sale.press(2999, 'active')).toBe('confirmed')
})

test.each([50, 360, 699])('tapping every %i ms never confirms, however long it goes on', (gap) => {
  const sale = armed()
  const results = Array.from({ length: 400 }, (_, i) => sale.press(1000 + (i + 1) * gap, 'active'))
  expect(results).not.toContain('confirmed')
  // The lifetime runs from the first press, so the request lapses and a later press starts over.
  expect(results).toContain('armed')
})

test.each([700, 2000, 3999])('a second press %i ms after arming confirms', (delay) => {
  const sale = armed()
  expect(sale.press(1000 + delay, 'active')).toBe('confirmed')
})

test('a confirmed action has to be armed again', () => {
  const sale = armed()
  sale.press(1700, 'active')
  expect(sale.press(2500, 'active')).toBe('armed')
})

test('the armed state ends 4 s after arming', () => {
  const sale = armed()
  expect(sale.lapse(4999, 'active')).toBe(false)
  expect(sale.lapse(5000, 'active')).toBe(true)
  expect(sale.lapse(5001, 'active')).toBe(false)
})

test('an ignored press does not extend the lifetime', () => {
  const sale = armed()
  sale.press(1500, 'active')
  expect(sale.lapse(5000, 'active')).toBe(true)
})

test('a press after the armed state ran out only arms, even if nothing checked in between', () => {
  const sale = armed()
  expect(sale.press(9000, 'active')).toBe('armed')
})

test.each(['ready', 'reward', 'won', 'lost'])('a change to the %s phase cancels', (phase) => {
  expect(armed().lapse(1100, phase)).toBe(true)
  expect(armed().press(1800, phase)).toBe('armed')
})

test('cancelling reports whether anything was armed', () => {
  const sale = armed()
  expect(sale.cancel()).toBe(true)
  expect(sale.cancel()).toBe(false)
  expect(sale.press(1800, 'active')).toBe('armed')
})

test('presses closer together than the guard count once', () => {
  expect(tooSoon(-Infinity, 0)).toBe(false)
  expect(tooSoon(1000, 1699)).toBe(true)
  expect(tooSoon(1000, 1700)).toBe(false)
})

function raised(at = 1000) {
  const shield = new Shield()
  shield.raise(at)
  return shield
}

test('a shield that was never raised blocks nothing', () => {
  expect(new Shield().blocks({ time: 0, detail: 1 })).toBe(false)
})

// A double click reports a detail of 2.
test.each([1, 2])('a click with detail %i is blocked until the guard has passed', (detail) => {
  expect(raised().blocks({ time: 1000, detail })).toBe(true)
  expect(raised().blocks({ time: 1000 + pressGuard - 1, detail })).toBe(true)
  expect(raised().blocks({ time: 1000 + pressGuard, detail })).toBe(false)
})

test('a blocked click restarts the wait, and a passing one does not', () => {
  const shield = raised()
  expect(shield.blocks({ time: 1600, detail: 1 })).toBe(true)
  expect(shield.blocks({ time: 2200, detail: 1 })).toBe(true)
  expect(shield.blocks({ time: 2200 + pressGuard, detail: 1 })).toBe(false)
  expect(shield.blocks({ time: 2201 + pressGuard, detail: 1 })).toBe(false)
})

test('a press that happened before the shield went up is blocked and does not shorten it', () => {
  const shield = raised()
  expect(shield.blocks({ time: 900, detail: 1 })).toBe(true)
  expect(shield.blocks({ time: 999 + pressGuard, detail: 1 })).toBe(true)
})

test('keyboard activation always passes and leaves the wait alone', () => {
  const shield = raised()
  expect(shield.blocks({ time: 1100, detail: 0 })).toBe(false)
  expect(shield.blocks({ time: 1000 + pressGuard, detail: 1 })).toBe(false)
})

test('an exempt control, such as Pause, is never blocked', () => {
  const shield = raised()
  expect(shield.blocks({ time: 1000, detail: 1, exempt: true })).toBe(false)
  expect(shield.blocks({ time: 1100, detail: 1 })).toBe(true)
})

test.each([
  ['Enter', true, true],
  [' ', true, true],
  ['Enter', false, false],
  [' ', false, false],
  ['Tab', true, false],
  ['e', true, false],
])('key %j with repeat %s is a held activation: %s', (key, repeat, held) => {
  expect(isHeldActivation({ key, repeat })).toBe(held)
})

function deployed(...unitIds: string[]) {
  return unitIds.map((unitId, i) => ({ id: i + 1, unitId, name: unitId === 'A' ? 'Yusuf' : 'Derek' }))
}

test('copies are numbered in deployment order, and only when there are several', () => {
  const all = deployed('A', 'G', 'A', 'A')
  expect(all.map((copy) => copyName(all, copy.id))).toEqual(['Yusuf #1', 'Derek', 'Yusuf #2', 'Yusuf #3'])
  expect(copyName(all, 3, ' number ')).toBe('Yusuf number 2')
})

test('numbers follow deployment order whatever order the list is in', () => {
  const sorted = deployed('A', 'A', 'A').reverse()
  expect(sorted.map((copy) => copyName(sorted, copy.id))).toEqual(['Yusuf #3', 'Yusuf #2', 'Yusuf #1'])
})

test('a sold copy keeps its place, so later numbers never change', () => {
  const game = new Game(['A'])
  game.gold = 1000
  game.place(112, 96)
  game.place(160, 96)
  const [first, second] = game.towers
  expect(game.sell(first)).toBe(true)
  expect(copyName(game.stats.defenders, second.id)).toBe('Yusuf #2')
  game.place(112, 96)
  expect(game.stats.defenders.map((copy) => copyName(game.stats.defenders, copy.id))).toEqual([
    'Yusuf #1', 'Yusuf #2', 'Yusuf #3',
  ])
  expect(copyName(summarize(game.stats).defenders, second.id)).toBe('Yusuf #2')
})
