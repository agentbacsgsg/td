export type DefenderStats = {
  id: number // unique per deployed copy, never reused in a run
  unitId: string // roster id, 'A' to 'H'
  name: string
  level: number
  spent: number // deployment plus upgrades
  refunded: number
  sold: boolean
  damage: number
  kills: number
  combatSeconds: number
  slowSeconds: number // enemy-seconds slowed
  pulledDistance: number // path px enemies were moved back
}
export type RunStats = { defenders: DefenderStats[]; leaks: number; livesLost: number }

export type DefenderReport = DefenderStats & { effectiveDps: number; damagePerGold: number }
export type RunReport = {
  defenders: DefenderReport[] // highest damage first, then lowest id
  damage: number
  kills: number
  leaks: number
  livesLost: number
  spent: number
  refunded: number
  slowSeconds: number
  pulledDistance: number
}

type Total = 'damage' | 'kills' | 'spent' | 'refunded' | 'slowSeconds' | 'pulledDistance'

export function createStats(): RunStats {
  return { defenders: [], leaks: 0, livesLost: 0 }
}

function find(s: RunStats, id: number) {
  return s.defenders.find((d) => d.id === id)
}

export function recordDeploy(
  s: RunStats,
  { id, unitId, name, cost }: { id: number; unitId: string; name: string; cost: number },
) {
  s.defenders.push({
    id,
    unitId,
    name,
    level: 1,
    spent: cost,
    refunded: 0,
    sold: false,
    damage: 0,
    kills: 0,
    combatSeconds: 0,
    slowSeconds: 0,
    pulledDistance: 0,
  })
}

export function recordUpgrade(s: RunStats, id: number, level: number, cost: number) {
  const d = find(s, id)
  if (!d) return
  d.level = level
  d.spent += cost
}

export function recordSale(s: RunStats, id: number, refund: number) {
  const d = find(s, id)
  if (!d || d.sold) return
  d.sold = true
  d.refunded = refund
}

export function recordDamage(s: RunStats, id: number, amount: number, killed: boolean) {
  const d = find(s, id)
  if (!d) return
  d.damage += amount
  if (killed) d.kills++
}

export function recordSlow(s: RunStats, id: number, seconds: number) {
  const d = find(s, id)
  if (d) d.slowSeconds += seconds
}

export function recordPull(s: RunStats, id: number, distance: number) {
  const d = find(s, id)
  if (d) d.pulledDistance += distance
}

export function recordLeak(s: RunStats, livesLost: number) {
  s.leaks++
  s.livesLost += livesLost
}

export function recordCombatTime(s: RunStats, seconds: number) {
  for (const d of s.defenders) {
    if (!d.sold) d.combatSeconds += seconds
  }
}

function ratio(amount: number, divisor: number) {
  return divisor ? amount / divisor : 0
}

function rate(d: DefenderStats): DefenderReport {
  return {
    ...d,
    effectiveDps: ratio(d.damage, d.combatSeconds),
    damagePerGold: ratio(d.damage, d.spent),
  }
}

export function summarize(s: RunStats): RunReport {
  const defenders = s.defenders.map(rate).sort((a, b) => b.damage - a.damage || a.id - b.id)
  const total = (key: Total) => defenders.reduce((sum, d) => sum + d[key], 0)
  return {
    defenders,
    damage: total('damage'),
    kills: total('kills'),
    leaks: s.leaks,
    livesLost: s.livesLost,
    spent: total('spent'),
    refunded: total('refunded'),
    slowSeconds: total('slowSeconds'),
    pulledDistance: total('pulledDistance'),
  }
}
