// Rules for the defender panel. The clock is passed in, so they run without a DOM or real waits.

// Longer than common double-click settings.
export const pressGuard = 700
export const confirmLifetime = 4000

export function tooSoon(previous: number, now: number) {
  return now - previous < pressGuard
}

// A held Enter or Space repeats its keydown. Only the first one may act.
export function isHeldActivation({ key, repeat }: { key: string; repeat: boolean }) {
  return repeat && (key === 'Enter' || key === ' ')
}

export type Press = 'armed' | 'waiting' | 'confirmed'

// An action that needs two presses. The context is the game phase the first press was made in.
export class Confirmation {
  private armed?: { at: number; context: string }

  press(now: number, context: string): Press {
    this.lapse(now, context)
    if (!this.armed) {
      this.armed = { at: now, context }
      return 'armed'
    }
    if (tooSoon(this.armed.at, now)) return 'waiting'
    this.armed = undefined
    return 'confirmed'
  }

  // Cancels an arm that has run out or was made in another phase. True if it did.
  lapse(now: number, context: string) {
    if (!this.armed) return false
    if (this.armed.context === context && now - this.armed.at < confirmLifetime) return false
    return this.cancel()
  }

  // True if there was something to cancel.
  cancel() {
    const armed = !!this.armed
    this.armed = undefined
    return armed
  }
}

// Numbers a defender among the deployed copies of its character, in deployment order.
export function copyOf<T extends { unit: { id: string } }>(towers: readonly T[], tower: T) {
  const copies = towers.filter((other) => other.unit.id === tower.unit.id)
  return { number: copies.indexOf(tower) + 1, count: copies.length }
}
