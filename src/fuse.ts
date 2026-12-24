import type { Game } from './simulation'

// The final half second pulses twice as fast.
export function fuseBeat(life: number) {
  return life > 0.5 + 1e-8 ? Math.ceil(life * 2 - 1e-8) + 1 : Math.ceil(life * 4 - 1e-8)
}

// Simulation updates existing charges in place, even when a wave-ending
// detonation clears all effects before the next frame can be rendered.
export function advanceCombat(game: Game, seconds: number, speed: number, play: (cue: 'tick' | 'blast') => void) {
  const active = game.effects.filter(effect => effect.kind === 'charge')
  const beats = active.map(effect => fuseBeat(effect.life))
  game.update(seconds, speed)
  if (active.some(effect => effect.life === 0)) play('blast')
  else if (active.some((effect, i) => game.effects.includes(effect) && fuseBeat(effect.life) < beats[i])) play('tick')
}
