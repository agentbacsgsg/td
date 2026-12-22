import { expect, test } from 'vitest'
import { Confirmation, copyOf, isHeldActivation, tooSoon } from '../src/panel'

function armed(at = 1000) {
  const sale = new Confirmation()
  expect(sale.press(at, 'active')).toBe('armed')
  return sale
}

test.each([0, 150, 390, 600, 699])('a second press %i ms after arming is ignored', (delay) => {
  const sale = armed()
  expect(sale.press(1000 + delay, 'active')).toBe('waiting')
  expect(sale.press(1700, 'active')).toBe('confirmed')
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

test('an ignored press does not extend the armed state', () => {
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

test('copies of one character are numbered in deployment order', () => {
  const towers = ['A', 'B', 'A', 'A'].map((id) => ({ unit: { id } }))
  expect(towers.map((tower) => copyOf(towers, tower))).toEqual([
    { number: 1, count: 3 },
    { number: 1, count: 1 },
    { number: 2, count: 3 },
    { number: 3, count: 3 },
  ])
})
