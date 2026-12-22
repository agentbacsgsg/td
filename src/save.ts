import { enemyStats } from './enemies'
import { maps } from './maps'
import { rewardBonus } from './rewards'
import { roster } from './roster'
import { WAVES, type RunSnapshot } from './simulation'
import { SQUAD_SIZE } from './squad'
import { targetingModes } from './targeting'
import { MAX_LEVEL } from './upgrades'

// Raise this whenever a saved run from an older build could no longer continue correctly.
export const SAVE_VERSION = 1
const key = 'briarwatch.run'

type Check = (value: unknown) => boolean
type Shape = Record<string, Check>

const finite: Check = (v) => typeof v === 'number' && Number.isFinite(v)
const positive: Check = (v) => finite(v) && (v as number) > 0
const atLeastZero: Check = (v) => finite(v) && (v as number) >= 0
const whole = (min: number, max = Number.MAX_SAFE_INTEGER): Check => (v) =>
  Number.isSafeInteger(v) && (v as number) >= min && (v as number) <= max
const flag: Check = (v) => typeof v === 'boolean'
const optional = (check: Check): Check => (v) => v === undefined || check(v)
const oneOf = (values: readonly unknown[]): Check => (v) => values.includes(v)
const listOf = (check: Check): Check => (v) => Array.isArray(v) && v.every(check)
const uniqueListOf = (check: Check): Check => (v) =>
  listOf(check)(v) && new Set(v as unknown[]).size === (v as unknown[]).length
const shaped = (shape: Shape): Check => (v) =>
  typeof v === 'object' && v !== null && !Array.isArray(v) &&
  Object.entries(shape).every(([name, check]) => check((v as Record<string, unknown>)[name]))

const kind = oneOf(Object.keys(enemyStats))
const unitId = oneOf(roster.filter((unit) => !unit.locked).map((unit) => unit.id))
const rewardId: Check = (v) => typeof v === 'string' && Object.keys(rewardBonus(v)).length > 0
const area = { x: finite, y: finite, radius: positive, life: positive }

const tower = shaped({
  id: whole(1), x: finite, y: finite, unitId, level: whole(1, MAX_LEVEL),
  targeting: oneOf(['default', ...targetingModes]),
  cooldown: atLeastZero, reload: atLeastZero, volleys: whole(0, 5),
})
const enemy = shaped({
  x: finite, y: finite, kind, hp: positive, maxHp: positive, shield: atLeastZero, next: whole(1),
  slow: atLeastZero, duration: atLeastZero, burn: atLeastZero, healIn: atLeastZero,
  healFlash: atLeastZero, enraged: optional(flag),
})
const effects: Record<string, Check> = {
  charge: shaped({
    ...area, damage: positive, damageType: oneOf(['Physical', 'Magic']), cluster: optional(flag),
  }),
  oil: shaped({ ...area, slow: positive }),
  blast: shaped(area),
  pull: shaped(area),
  strike: shaped(area),
  whirlwind: shaped(area),
}
const effect: Check = (v) => {
  const name = (v as { kind?: unknown } | null)?.kind
  return typeof name === 'string' && Object.hasOwn(effects, name) && effects[name](v)
}

const run = shaped({
  mapId: oneOf(maps.map((map) => map.id)),
  squad: uniqueListOf(unitId),
  gold: whole(0), lives: whole(1), wave: whole(0, WAVES), bossDefeated: flag,
  phase: oneOf(['ready', 'active', 'reward']), countdown: atLeastZero,
  offers: uniqueListOf(rewardId), rewards: uniqueListOf(rewardId), rewardSeed: whole(0, 2 ** 32 - 1),
  towers: listOf(tower), enemies: listOf(enemy), effects: listOf(effect),
  nextTowerId: whole(1), pending: listOf(kind), spawnIn: finite, spawnInterval: atLeastZero,
  elapsed: finite,
})

function consistent(s: RunSnapshot) {
  const { path } = maps.find((map) => map.id === s.mapId)!
  const ids = s.towers.map((entry) => entry.id)
  return (
    s.squad.length === SQUAD_SIZE &&
    s.towers.every((entry) => s.squad.includes(entry.unitId) && entry.id < s.nextTowerId) &&
    new Set(ids).size === ids.length &&
    s.enemies.every((entry) => entry.next < path.length) &&
    s.offers.every((id) => !s.rewards.includes(id)) &&
    (s.phase === 'active' ? s.wave > 0 : s.wave < WAVES) &&
    (s.phase === 'reward') === s.offers.length > 0
  )
}

export function encodeRun(snapshot: RunSnapshot): string {
  return JSON.stringify({ version: SAVE_VERSION, run: snapshot })
}

export function decodeRun(text: string): RunSnapshot | undefined {
  try {
    const data = JSON.parse(text)
    if (data?.version !== SAVE_VERSION || !run(data.run)) return
    return consistent(data.run) ? data.run : undefined
  } catch {
    return
  }
}

export type SavedRun = { status: 'none' | 'unreadable' } | { status: 'found'; run: RunSnapshot }

// Reading localStorage can itself throw, so the store asks for it on every call.
export class RunStore {
  private last = ''
  constructor(private readonly storage: () => Storage) {}

  load(): SavedRun {
    try {
      const text = this.storage().getItem(key)
      if (text === null) return { status: 'none' }
      const saved = decodeRun(text)
      return saved ? { status: 'found', run: saved } : { status: 'unreadable' }
    } catch {
      return { status: 'none' }
    }
  }

  save(snapshot: RunSnapshot): boolean {
    const text = encodeRun(snapshot)
    if (text === this.last) return true
    try {
      this.storage().setItem(key, text)
      this.last = text
      return true
    } catch {
      return false
    }
  }

  clear() {
    this.last = ''
    try {
      this.storage().removeItem(key)
    } catch {
      // Nothing was saved if storage is blocked.
    }
  }
}
