// Rules for the defender panel. The clock is passed in, so they run without a DOM or real waits.

// Longer than common double-click settings.
export const pressGuard = 700
export const confirmLifetime = 4000

export function tooSoon(previous: number, now: number) {
  return now - previous < pressGuard
}

// Guards the controls that an overlay or dialog has just uncovered, so that the rest of a double tap
// presses nothing there.
export class Shield {
  private since = -Infinity

  raise(time: number) {
    this.since = time
  }

  // True if this click must do nothing. A detail of 0 means the keyboard made it, which always passes,
  // and so does an exempt control. A blocked click restarts the wait.
  blocks({ time, detail, exempt = false }: { time: number; detail: number; exempt?: boolean }) {
    if (exempt || !detail || !tooSoon(this.since, time)) return false
    this.since = Math.max(this.since, time)
    return true
  }
}

// A held Enter or Space repeats its keydown. Only the first one may act.
export function isHeldActivation({ key, repeat }: { key: string; repeat: boolean }) {
  return repeat && (key === 'Enter' || key === ' ')
}

export type Press = 'armed' | 'waiting' | 'confirmed'

// An action that needs two presses. The context is the game phase the first press was made in.
// An early press restarts the wait, so repeated taps never confirm. The lifetime does not restart.
export class Confirmation {
  private armed?: { since: number; pressed: number; context: string }

  press(now: number, context: string): Press {
    this.lapse(now, context)
    if (!this.armed) {
      this.armed = { since: now, pressed: now, context }
      return 'armed'
    }
    if (tooSoon(this.armed.pressed, now)) {
      this.armed.pressed = now
      return 'waiting'
    }
    this.armed = undefined
    return 'confirmed'
  }

  // Cancels an arm that has run out or was made in another phase. True if it did.
  lapse(now: number, context: string) {
    if (!this.armed) return false
    if (this.armed.context === context && now - this.armed.since < confirmLifetime) return false
    return this.cancel()
  }

  // True if there was something to cancel.
  cancel() {
    const armed = !!this.armed
    this.armed = undefined
    return armed
  }
}

type Deployment = { id: number; unitId: string; name: string }

// Numbers copies of a character in deployment order over the whole run, sold ones included, so a
// number never changes. A character deployed only once keeps its plain name.
export function copyName(deployed: readonly Deployment[], id: number, mark = ' #') {
  const copy = deployed.find((other) => other.id === id)!
  const copies = deployed.filter((other) => other.unitId === copy.unitId)
  if (copies.length < 2) return copy.name
  return copy.name + mark + copies.filter((other) => other.id <= id).length
}
