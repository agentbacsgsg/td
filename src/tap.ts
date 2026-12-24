// What a tap on the board does. Positions are in board units and the clock is passed in,
// so it runs without a DOM or real waits.
import type { Point } from './maps'
import { Confirmation, tooSoon } from './panel'

// The room the simulation needs between two defenders. A spot closer than this can never be built on.
export const spacing = 32
// In CSS px. A touch this near a defender may be a slip, and two taps this near each other are one spot.
export const slipReach = 22

export type BoardTap = {
  // Where a build would go, and where the tap really landed.
  spot: Point
  point: Point
  // CSS px per board unit.
  scale: number
  touch: boolean
  time: number
}

export type Board<T> = {
  towers: readonly T[]
  inspecting: boolean
  canBuild: (spot: Point) => boolean
  // Names the wave, phase and chosen unit. A request made under another one is dropped.
  context: string
}

export type TapAction<T> =
  | { kind: 'select'; tower: T }
  | { kind: 'close' }
  | { kind: 'ask'; spot: Point }
  // The caller still has to check that the spot is legal and affordable.
  | { kind: 'build'; spot: Point }
  | { kind: 'ignore' }

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

export class BoardTaps {
  private confirm = new Confirmation()
  private held?: { spot: Point; point: Point }
  // What has just closed must not let the second half of a double tap buy. An overlay that left the
  // board and a panel closed by a tap are timed apart, so that neither cuts the other's wait short.
  private uncovered = -Infinity
  private closed?: { time: number; point: Point }

  // The spot waiting for a second tap.
  get pending() {
    return this.held?.spot
  }

  press<T extends Point>(tap: BoardTap, board: Board<T>): TapAction<T> {
    const near = (other: Point) => distance(tap.point, other) * tap.scale <= slipReach
    this.lapse(tap.time, board.context)
    const [tower] = board.towers
      .filter((other) => distance(other, tap.spot) < spacing)
      .sort((a, b) => distance(a, tap.point) - distance(b, tap.point))
    if (tower) {
      this.cancel()
      return { kind: 'select', tower }
    }
    if (board.inspecting) {
      this.cancel()
      this.closed = { time: tap.time, point: tap.point }
      return { kind: 'close' }
    }
    // The rest of a double tap or double click must not buy. An overlay that left the board shields all
    // of it. Closing the panel shields only the place that was touched.
    const { closed } = this
    if (tooSoon(this.uncovered, tap.time) ||
      (closed && tap.touch && tooSoon(closed.time, tap.time) && near(closed.point))) {
      return { kind: 'ignore' }
    }
    // A mouse is precise enough to buy with one click.
    if (tap.touch) {
      if (this.held && (near(this.held.point) || near(this.held.spot))) {
        const { spot } = this.held
        if (this.confirm.press(tap.time, board.context) === 'waiting') return { kind: 'ignore' }
        this.cancel()
        return { kind: 'build', spot }
      }
      this.cancel()
      if (board.canBuild(tap.spot) && board.towers.some(near)) {
        this.confirm.press(tap.time, board.context)
        this.held = { spot: tap.spot, point: tap.point }
        return { kind: 'ask', spot: tap.spot }
      }
    }
    this.cancel()
    return { kind: 'build', spot: tap.spot }
  }

  // For a button that sat over the board and has just gone away.
  dismiss(time: number) {
    this.cancel()
    this.uncovered = time
  }

  // Drops a request that has run out or whose context changed.
  lapse(time: number, context: string) {
    if (this.confirm.lapse(time, context)) this.held = undefined
  }

  cancel() {
    this.confirm.cancel()
    this.held = undefined
  }
}
