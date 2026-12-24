import { expect, test } from 'vitest'
import { confirmLifetime, pressGuard, Shield } from '../src/panel'
import { Game } from '../src/simulation'
import { BoardTaps, slipReach, spacing, type Board, type BoardTap } from '../src/tap'

// A phone board: about 350 CSS px wide for 800 units.
const scale = 0.44
const tower = { x: 304, y: 80, name: 'one' }
const other = { x: 336, y: 80, name: 'two' }

function board(changes: Partial<Board<typeof tower>> = {}): Board<typeof tower> {
  return { towers: [tower], inspecting: false, canBuild: () => true, context: 'wave 1', ...changes }
}

// A tap that lands exactly on the spot it would build on, x units right of the first defender.
function tap(x: number, time: number, changes: Partial<BoardTap> = {}): BoardTap {
  const spot = { x: tower.x + x, y: tower.y }
  return { spot, point: spot, scale, touch: true, time, ...changes }
}

test('the spacing is the one the simulation enforces', () => {
  const game = new Game(['A'])
  game.gold = 1000
  expect(game.place(304, 80)).toBe(true)
  expect(game.canPlace(304 - spacing, 80)).toBe(true)
  expect(game.canPlace(304 - spacing + 0.1, 80)).toBe(false)
})

test.each([true, false])('a tap too close to build selects the defender (touch %s)', (touch) => {
  for (const x of [0, 16, spacing - 0.1]) {
    expect(new BoardTaps().press(tap(x, 0, { touch }), board())).toEqual({ kind: 'select', tower })
  }
})

test('it selects the defender nearest to where the tap landed', () => {
  const point = { x: 325, y: 80 }
  const action = new BoardTaps().press(
    { spot: { x: 320, y: 80 }, point, scale, touch: true, time: 0 },
    board({ towers: [tower, other] }),
  )
  expect(action).toEqual({ kind: 'select', tower: other })
})

test('a mouse builds with one click right next to a defender', () => {
  const taps = new BoardTaps()
  expect(taps.press(tap(spacing, 0, { touch: false }), board())).toMatchObject({ kind: 'build' })
  expect(taps.pending).toBeUndefined()
})

test('a touch beyond slip reach builds at once', () => {
  const x = slipReach / scale + 1
  expect(new BoardTaps().press(tap(x, 0), board())).toEqual({ kind: 'build', spot: tap(x, 0).spot })
})

test('a touch near a defender asks, and a second tap there builds', () => {
  const taps = new BoardTaps()
  const spot = tap(spacing, 0).spot
  expect(taps.press(tap(spacing, 1000), board())).toEqual({ kind: 'ask', spot })
  expect(taps.pending).toEqual(spot)
  expect(taps.press(tap(spacing + 8, 1000 + pressGuard), board())).toEqual({ kind: 'build', spot })
  expect(taps.pending).toBeUndefined()
})

test('a double tap cannot buy, however long it goes on', () => {
  const taps = new BoardTaps()
  taps.press(tap(spacing, 0), board())
  // Past its lifetime the request is asked again, never granted.
  for (let i = 1; i < 30; i++) {
    const time = i * (pressGuard - 100)
    expect(taps.press(tap(spacing, time), board()).kind).toMatch(/^(ignore|ask)$/)
  }
})

test('the request runs out', () => {
  const taps = new BoardTaps()
  taps.press(tap(spacing, 0), board())
  taps.lapse(confirmLifetime - 1, 'wave 1')
  expect(taps.pending).toBeDefined()
  taps.lapse(confirmLifetime, 'wave 1')
  expect(taps.pending).toBeUndefined()
  expect(taps.press(tap(spacing, confirmLifetime + 1), board())).toMatchObject({ kind: 'ask' })
})

test('a new wave, phase or unit drops the request', () => {
  const taps = new BoardTaps()
  taps.press(tap(spacing, 0), board())
  expect(taps.press(tap(spacing, 1000), board({ context: 'wave 2' }))).toMatchObject({ kind: 'ask' })
  taps.lapse(1001, 'wave 3')
  expect(taps.pending).toBeUndefined()
})

test('cancelling drops the request', () => {
  const taps = new BoardTaps()
  taps.press(tap(spacing, 0), board())
  taps.cancel()
  expect(taps.press(tap(spacing, 1000), board())).toMatchObject({ kind: 'ask' })
})

test('any other tap drops the request', () => {
  const far = new BoardTaps()
  far.press(tap(spacing, 0), board())
  expect(far.press(tap(200, 1000), board())).toMatchObject({ kind: 'build' })
  expect(far.pending).toBeUndefined()
  const select = new BoardTaps()
  select.press(tap(spacing, 0), board())
  expect(select.press(tap(0, 1000), board())).toMatchObject({ kind: 'select' })
  expect(select.pending).toBeUndefined()
})

test('a second tap elsewhere near the defender asks again there', () => {
  const taps = new BoardTaps()
  taps.press(tap(spacing, 0), board())
  const left = tap(-spacing, 1000)
  expect(taps.press(left, board())).toEqual({ kind: 'ask', spot: left.spot })
})

test('no question where building is not possible', () => {
  const taps = new BoardTaps()
  expect(taps.press(tap(spacing, 0), board({ canBuild: () => false }))).toMatchObject({ kind: 'build' })
  expect(taps.pending).toBeUndefined()
})

test('closing the panel does not buy, and nor does the rest of a double tap', () => {
  const taps = new BoardTaps()
  expect(taps.press(tap(200, 0), board({ inspecting: true }))).toEqual({ kind: 'close' })
  expect(taps.press(tap(200, pressGuard - 1), board())).toEqual({ kind: 'ignore' })
  expect(taps.press(tap(200, pressGuard), board())).toMatchObject({ kind: 'build' })
})

test('closing the panel does not slow down a tap elsewhere or a mouse', () => {
  const taps = new BoardTaps()
  taps.press(tap(200, 0), board({ inspecting: true }))
  expect(taps.press(tap(-200, 100), board())).toMatchObject({ kind: 'build' })
  taps.press(tap(200, 1000), board({ inspecting: true }))
  expect(taps.press(tap(200, 1100, { touch: false }), board())).toMatchObject({ kind: 'build' })
})

test('a dismissed overlay shields the whole board from the rest of a double click', () => {
  const taps = new BoardTaps()
  taps.dismiss(0)
  const click = (time: number) => taps.press(tap(200, time, { touch: false }), board())
  expect(click(200)).toEqual({ kind: 'ignore' })
  expect(click(pressGuard - 1)).toEqual({ kind: 'ignore' })
  expect(click(pressGuard)).toMatchObject({ kind: 'build' })
})

test('a dismissed overlay shields the whole board from the rest of a double tap', () => {
  const taps = new BoardTaps()
  taps.dismiss(0)
  expect(taps.press(tap(200, 200), board())).toEqual({ kind: 'ignore' })
  expect(taps.press(tap(0, 250), board())).toMatchObject({ kind: 'select' })
  expect(taps.press(tap(200, pressGuard), board())).toMatchObject({ kind: 'build' })
})

test('pressing every 450 ms does not stretch the wait, for buttons or for the board', () => {
  const times = [450, 900, 1350]
  const shield = new Shield()
  shield.raise(0)
  expect(times.map((time) => shield.blocks({ time, detail: 1 }))).toEqual([true, false, false])

  const overlay = new BoardTaps()
  overlay.dismiss(0)
  const panel = new BoardTaps()
  panel.press(tap(200, 0), board({ inspecting: true }))
  for (const taps of [overlay, panel]) {
    expect(times.map((time) => taps.press(tap(200, time), board()).kind)).toEqual(['ignore', 'build', 'build'])
  }
})

test('closing the panel does not cut short the wait after an overlay', () => {
  const taps = new BoardTaps()
  taps.dismiss(0)
  expect(taps.press(tap(0, 200), board())).toMatchObject({ kind: 'select' })
  expect(taps.press(tap(200, 300), board({ inspecting: true }))).toEqual({ kind: 'close' })
  expect(taps.press(tap(-200, pressGuard - 1), board())).toEqual({ kind: 'ignore' })
  // The closed spot keeps its own wait.
  expect(taps.press(tap(200, 299 + pressGuard), board())).toEqual({ kind: 'ignore' })
  expect(taps.press(tap(200, 300 + pressGuard), board())).toMatchObject({ kind: 'build' })
})
