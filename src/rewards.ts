export type Reward = {
  id: string
  name: string
  description: string
}

export const initialModifiers = {
  damageMultiplier: 1,
  rangeBonus: 0,
  cooldownMultiplier: 1,
  killGoldBonus: 0,
}

type RewardBonus = Partial<typeof initialModifiers> & { gold?: number; lives?: number }
const pool: readonly (Reward & { bonus: RewardBonus })[] = [
  {
    id: 'battle-focus',
    name: 'Battle Focus',
    description: 'All defenders deal 20% more damage, including damage over time.',
    bonus: { damageMultiplier: 1.2 },
  },
  {
    id: 'eagle-eye',
    name: 'Eagle Eye',
    description: 'All defenders gain 15 px of attack range.',
    bonus: { rangeBonus: 15 },
  },
  {
    id: 'quick-hands',
    name: 'Quick Hands',
    description: 'All defenders have 20% shorter attack cooldowns.',
    bonus: { cooldownMultiplier: 0.8 },
  },
  {
    id: 'bounty-charter',
    name: 'Bounty Charter',
    description: 'Earn 1 additional gold per kill for the rest of the run.',
    bonus: { killGoldBonus: 1 },
  },
  {
    id: 'war-chest',
    name: 'War Chest',
    description: 'Gain 40 gold immediately.',
    bonus: { gold: 40 },
  },
  {
    id: 'castle-guard',
    name: 'Castle Guard',
    description: 'Gain 4 castle lives immediately.',
    bonus: { lives: 4 },
  },
]

export function createRewardDraw(seed = 2027) {
  let state = seed >>> 0
  const draw = (chosen: readonly Reward[]): Reward[] => {
    const available = pool.filter((reward) => !chosen.some((picked) => picked.id === reward.id))
    const offers: Reward[] = []
    while (offers.length < 3 && available.length > 0) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0
      const index = Math.floor((state / 2 ** 32) * available.length)
      const [{ id, name, description }] = available.splice(index, 1)
      offers.push({ id, name, description })
    }
    return offers
  }
  // Passing the current seed to createRewardDraw continues the same sequence.
  return Object.assign(draw, { seed: () => state })
}

export function rewardById(id: string): Reward {
  const { name, description } = pool.find((reward) => reward.id === id)!
  return { id, name, description }
}

export function rewardBonus(id: string): RewardBonus {
  return pool.find((reward) => reward.id === id)?.bonus ?? {}
}
