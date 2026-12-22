export const enemyStats = {
  slime: { speedMultiplier: 1, hpMultiplier: 1, shield: 0 },
  runner: { speedMultiplier: 1.4, hpMultiplier: 1, shield: 0 },
  tank: { speedMultiplier: 0.7, hpMultiplier: 1.5, shield: 0 },
  healer: { speedMultiplier: 1, hpMultiplier: 1, shield: 0 },
  shield: { speedMultiplier: 1, hpMultiplier: 1, shield: 8 },
  boss: { speedMultiplier: 0.65, hpMultiplier: 2.5, shield: 0 },
}

export type EnemyKind = keyof typeof enemyStats

export const healing = { interval: 2.5, radius: 100, amount: 4, flash: 0.35 }
export const boss = { enrageAt: 0.5, speedBoost: 1.65, escapeLives: 3, bonusGold: 12 }

const bossNames: Readonly<Record<number, string>> = {
  2: 'Bramble Tyrant',
  4: 'Mire Sovereign',
}

// Zero-based spawn positions for variants. All other spawns are slimes.
const waveVariants: readonly Readonly<Record<number, EnemyKind>>[] = [
  {},
  { 8: 'runner' },
  { 6: 'tank' },
  { 5: 'shield', 8: 'healer' },
  { 4: 'healer', 5: 'tank', 6: 'shield', 7: 'runner' },
]

export function bossName(wave: number): string {
  return bossNames[wave] ?? ''
}

export function spawnKind(wave: number, index: number, total: number): EnemyKind {
  if (index === total - 1 && bossName(wave)) return 'boss'
  return waveVariants[wave - 1]?.[index] ?? 'slime'
}

export function waveKinds(wave: number): EnemyKind[] {
  const variants = waveVariants[wave - 1]
  if (!variants) return []
  const kinds = new Set<EnemyKind>(['slime', ...Object.values(variants)])
  if (bossName(wave)) kinds.add('boss')
  return [...kinds]
}
