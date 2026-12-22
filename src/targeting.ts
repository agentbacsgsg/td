export const targetingModes = ['first', 'last', 'strongest', 'weakest'] as const
// Until the player picks a mode, a copy attacks the enemy that spawned earliest.
export type Targeting = (typeof targetingModes)[number] | 'default'

type Candidate = { hp: number; shield: number }

// Health ties go to the enemy furthest along, then to the one that spawned earliest.
export function orderTargets<T extends Candidate>(
  enemies: readonly T[],
  mode: Targeting,
  progress: (enemy: T) => number,
): T[] {
  if (mode === 'default') return [...enemies]
  const ranked = enemies.map((enemy) => ({
    enemy,
    progress: progress(enemy),
    toughness: enemy.hp + enemy.shield,
  }))
  ranked.sort((a, b) => {
    const ahead = b.progress - a.progress
    if (mode === 'first') return ahead
    if (mode === 'last') return -ahead
    const tougher = b.toughness - a.toughness
    return (mode === 'strongest' ? tougher : -tougher) || ahead
  })
  return ranked.map(({ enemy }) => enemy)
}
