import { stats, type Character } from './roster'
import type { Tower } from './simulation'

export const charge = { radius: 90, delay: 2 }
export const clusterCharge = { radius: 65, delay: 0.6, damageRatio: 0.5 }
export const tarSlick = { radius: 90, slow: 0.65 }
export const gravityWell = { pull: 100, pastRear: 45 }
export const wildfireRadius = 65

type Upgrade = {
  cost: number
  changes: Partial<Pick<Character, 'damage' | 'range' | 'interval' | 'ability'>>
}

const upgrades: Record<string, readonly [Upgrade, Upgrade]> = {
  A: [
    { cost: 25, changes: { damage: 7, range: 120, interval: 0.6 } },
    {
      cost: 40,
      changes: { ability: 'Deadeye · Every third shot deals double damage and ignores enemy Armor.' },
    },
  ],
  B: [
    { cost: 27, changes: { damage: 18, range: 125, interval: 2.7 } },
    {
      cost: 45,
      changes: {
        ability: `Cluster charge · Throws a charge ahead of a target. It blasts a ${charge.radius} px radius after ${charge.delay}s, then a ${clusterCharge.radius} px radius ${clusterCharge.delay}s later for half damage.`,
      },
    },
  ],
  C: [
    { cost: 22, changes: { damage: 6, range: 125, interval: 3.5 } },
    {
      cost: 36,
      changes: {
        ability: `Tar slick · Hits a ${tarSlick.radius} px area and leaves a slick for 3s. Enemies inside move ${Math.round(tarSlick.slow * 100)}% slower.`,
      },
    },
  ],
  D: [
    { cost: 26, changes: { damage: 8, range: 130, interval: 2.7 } },
    {
      cost: 42,
      changes: {
        ability: `Gravity well · Hits enemies within 110 px and pulls them back up to ${gravityWell.pull} px along the path, toward a point ${gravityWell.pastRear} px behind the rearmost target.`,
      },
    },
  ],
  E: [
    { cost: 24, changes: { damage: 7, range: 135, interval: 0.9 } },
    {
      cost: 39,
      changes: {
        ability: `Wildfire · Ignites the target and enemies within ${wildfireRadius} px for 2 magic damage per second for 3s. Hits refresh the burn.`,
      },
    },
  ],
  F: [
    { cost: 29, changes: { damage: 4, range: 120, interval: 0.3 } },
    {
      cost: 46,
      changes: {
        ability: 'Covering fire · Hits up to 3 enemies per volley. The sixth volley hits every enemy in range before a 2s reload.',
      },
    },
  ],
  G: [
    { cost: 23, changes: { damage: 11, range: 82, interval: 0.9 } },
    { cost: 37, changes: { ability: 'Whirlwind · Strikes every enemy within melee range with both swords.' } },
  ],
}

export const MAX_LEVEL = 3

export function upgradeFor(tower: Pick<Tower, 'unit' | 'level'>) {
  const upgrade = upgrades[tower.unit.id]?.[tower.level - 1]
  if (!upgrade) return
  return { cost: upgrade.cost, unit: { ...tower.unit, ...upgrade.changes } }
}

export function nextUpgrade(tower: Tower) {
  const upgrade = upgradeFor(tower)
  if (!upgrade) return
  return {
    cost: upgrade.cost,
    description: tower.level === 1 ? stats(upgrade.unit) : upgrade.unit.ability,
  }
}
