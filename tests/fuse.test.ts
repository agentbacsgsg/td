import { expect, test } from 'vitest'
import { advanceCombat } from '../src/fuse'
import { Game } from '../src/simulation'

test.each([1, 2])('C4 accelerates its ticks and detonates once at %dx', speed => {
  const game = new Game(['B'])
  game.startWave()
  game.update(2)
  game.place(144, 80)
  game.update(1 / 60)
  const cues: string[] = []
  for (let frame = 1; frame <= 120 / speed; frame++) {
    advanceCombat(game, 1 / 60, speed, cue => cues.push(cue + '-' + frame * speed))
  }
  expect(cues).toEqual(['tick-30', 'tick-60', 'tick-90', speed === 1 ? 'tick-105' : 'tick-106', 'blast-120'])
})
