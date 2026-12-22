import { expect, test } from 'vitest'
import { SquadSelection, validateSquad } from '../src/squad'

const six = [...'ABCDEF']

function makeRoster() {
  return [...'ABCDEFGH'].map((id) => ({ id, locked: id === 'H' }))
}

function select(selection: SquadSelection, ids: readonly string[]) {
  ids.forEach((id) => selection.toggle(id))
  return selection
}

test('selecting the first character fills the first slot', () => {
  const selection = select(new SquadSelection(makeRoster()), ['A'])
  expect(selection.ids).toEqual(['A'])
  expect(selection.count).toBe(1)
})

test('deselecting a member preserves the order of the other members', () => {
  const selection = select(new SquadSelection(makeRoster()), ['A', 'B', 'C'])
  selection.toggle('B')
  expect(selection.ids).toEqual(['A', 'C'])
  expect(selection.count).toBe(2)
})

test('a seventh distinct character is rejected without changing the selection', () => {
  const selection = select(new SquadSelection(makeRoster()), six)
  selection.toggle('G')
  expect(selection.ids).toEqual(six)
  expect(selection.message).toBe('Squad full. Remove a character first.')
})

test('a previously rejected character can fill a vacancy', () => {
  const selection = select(new SquadSelection(makeRoster()), six)
  selection.toggle('G')
  selection.toggle('F')
  expect(selection.message).toBe('')
  selection.toggle('G')
  expect(selection.ids).toEqual([...'ABCDEG'])
})

test('starting requires all six slots to be filled', () => {
  const selection = new SquadSelection(makeRoster())
  for (const [index, id] of six.entries()) {
    expect(selection.start()).toBeUndefined()
    const missing = six.length - index
    expect(selection.message).toBe(`Choose ${missing} more ${missing === 1 ? 'character' : 'characters'}.`)
    selection.toggle(id)
  }
  expect(selection.start()).toEqual(six)
})

test('validation rejects a duplicate in a submitted squad', () => {
  expect(validateSquad([...'ABCDEE'], makeRoster())).toBe('Choose six different characters.')
})

test('starting requires at least six unlocked characters in the roster', () => {
  const roster = makeRoster().map((entry) => ({ ...entry, locked: entry.id >= 'F' }))
  const selection = select(new SquadSelection(roster), [...'ABCDE'])
  expect(selection.start()).toBeUndefined()
  expect(selection.message).toBe('Not enough characters to start a run.')
})

test('starting removes a character missing from the roster and keeps the rest', () => {
  const roster = makeRoster()
  const selection = select(new SquadSelection(roster), six)
  roster.splice(1, 1)
  expect(selection.start()).toBeUndefined()
  expect(selection.ids).toEqual([...'ACDEF'])
  expect(selection.message).toBe('A character is no longer available. Choose a replacement.')
})

test('repeated starts create one run until the picker reopens', () => {
  const selection = select(new SquadSelection(makeRoster()), six)
  expect(selection.start()).toEqual(six)
  expect(selection.start()).toBeUndefined()
  selection.open()
  expect(selection.ids).toEqual(six)
  expect(selection.start()).toEqual(six)
})

test('editing after a start leaves the run and previous squad intact', () => {
  const selection = select(new SquadSelection(makeRoster()), six)
  const run = selection.start()
  selection.toggle('F')
  selection.toggle('G')
  expect(selection.ids).toEqual([...'ABCDEG'])
  expect(run).toEqual(six)
  selection.open()
  expect(selection.ids).toEqual(six)
})

test('activating a locked card leaves both partial and full squads unchanged', () => {
  for (const ids of [[], six]) {
    const selection = select(new SquadSelection(makeRoster()), ids)
    selection.toggle('H')
    expect(selection.ids).toEqual(ids)
    expect(selection.message).toBe('This character is locked.')
  }
})

test('validation rejects a locked character in a submitted squad', () => {
  expect(validateSquad([...'ABCDEH'], makeRoster())).toBe('This character is locked.')
})
