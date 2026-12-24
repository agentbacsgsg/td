import { enemyStats } from './enemies'
import { maps } from './maps'
import { rewardBonus } from './rewards'
import { roster } from './roster'
import { WAVES, type Game, type RunSnapshot } from './simulation'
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
// Fields that are not in the shape are refused too.
const shaped = (shape: Shape): Check => (v) =>
  typeof v === 'object' && v !== null && !Array.isArray(v) &&
  Object.keys(v).every((name) => Object.hasOwn(shape, name)) &&
  Object.entries(shape).every(([name, check]) => check((v as Record<string, unknown>)[name]))

const kind = oneOf(Object.keys(enemyStats))
const unitId = oneOf(roster.filter((unit) => !unit.locked).map((unit) => unit.id))
const rewardId: Check = (v) => typeof v === 'string' && Object.keys(rewardBonus(v)).length > 0
const id = whole(1)

const tower = shaped({
  id, x: finite, y: finite, targeting: oneOf(targetingModes),
  cooldown: atLeastZero, reload: atLeastZero, volleys: whole(0, 5),
})
const defender = shaped({
  id, unitId, level: whole(1, MAX_LEVEL), sold: flag, damage: atLeastZero, kills: whole(0),
  combatSeconds: atLeastZero, slowSeconds: atLeastZero, pulledDistance: atLeastZero,
})
const enemy = shaped({
  x: finite, y: finite, kind, hp: positive, maxHp: positive, shield: atLeastZero, next: whole(1),
  slow: atLeastZero, duration: atLeastZero, burn: atLeastZero, burnOwnerId: optional(id),
  healIn: atLeastZero, healFlash: atLeastZero, enraged: optional(flag),
})
const area = (name: string) =>
  ({ kind: oneOf([name]), x: finite, y: finite, radius: positive, life: positive })
const effects: Record<string, Check> = {
  charge: shaped({
    ...area('charge'), ownerId: id, damage: positive, damageType: oneOf(['Physical', 'Magic']),
    cluster: optional(flag),
  }),
  oil: shaped({ ...area('oil'), ownerId: id, slow: positive }),
  blast: shaped(area('blast')),
  pull: shaped(area('pull')),
  strike: shaped(area('strike')),
  whirlwind: shaped(area('whirlwind')),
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
  towers: listOf(tower),
  stats: shaped({ defenders: listOf(defender), leaks: whole(0), livesLost: whole(0) }),
  enemies: listOf(enemy), effects: listOf(effect), pending: listOf(kind),
  spawnIn: finite, spawnInterval: atLeastZero, elapsed: finite,
})

// Checks between fields. The shapes above have already passed.
function consistent(s: RunSnapshot) {
  const { path } = maps.find((map) => map.id === s.mapId)!
  const { defenders } = s.stats
  const deployed = new Set(s.towers.map((entry) => entry.id))
  const owns = (owner: number) => owner <= defenders.length
  const fighting = s.enemies.length > 0 || s.pending.length > 0
  return (
    s.squad.length === SQUAD_SIZE &&
    // Ids count up from 1, so each is unique and below the next one to be handed out.
    defenders.every((entry, i) => entry.id === i + 1 && s.squad.includes(entry.unitId)) &&
    // The towers on the board are exactly the copies that are not sold.
    deployed.size === s.towers.length &&
    defenders.every((entry) => entry.sold !== deployed.has(entry.id)) &&
    s.towers.every((entry) => owns(entry.id)) &&
    s.effects.every((entry) => !('ownerId' in entry) || owns(entry.ownerId)) &&
    s.enemies.every((entry) =>
      entry.next < path.length && entry.hp <= entry.maxHp &&
      (entry.burnOwnerId === undefined ? entry.burn === 0 : owns(entry.burnOwnerId))) &&
    s.offers.every((offer) => !s.rewards.includes(offer)) &&
    (s.phase === 'reward') === s.offers.length > 0 &&
    // Enemies and effects only exist during a wave, and a wave always has enemies left.
    (s.phase === 'active'
      ? s.wave > 0 && fighting
      : s.wave < WAVES && !fighting && s.effects.length === 0)
  )
}

export function encodeRun(snapshot: RunSnapshot): string {
  return JSON.stringify({ version: SAVE_VERSION, run: snapshot })
}

// v0.10.0 saved 'default' for a copy whose mode was never chosen. Such copies now target first.
function upgradeTargeting(saved: unknown) {
  const towers = (saved as { towers?: unknown } | null)?.towers
  if (!Array.isArray(towers)) return
  for (const entry of towers) {
    if (entry?.targeting === 'default') entry.targeting = 'first'
  }
}

export function decodeRun(text: string): RunSnapshot | undefined {
  try {
    const data = JSON.parse(text)
    upgradeTargeting(data?.run)
    if (data?.version !== SAVE_VERSION || !run(data.run)) return
    return consistent(data.run) ? data.run : undefined
  } catch {
    return
  }
}

export type SavedRun = { status: 'none' | 'unreadable' } | { status: 'found'; run: RunSnapshot }

// Reading localStorage can itself throw, so the store asks for it on every call.
export class RunStore {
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

  // False when the run could not be stored.
  save(snapshot: RunSnapshot): boolean {
    const text = encodeRun(snapshot)
    try {
      const storage = this.storage()
      // Another tab may have removed or replaced the save, so compare with what is really there.
      if (storage.getItem(key) !== text) storage.setItem(key, text)
      return true
    } catch {
      return false
    }
  }

  // Tries a small write, for the time before there is a run worth saving.
  writable(): boolean {
    try {
      const storage = this.storage()
      storage.setItem(key + '.probe', '1')
      storage.removeItem(key + '.probe')
      return true
    } catch {
      return false
    }
  }

  clear() {
    try {
      this.storage().removeItem(key)
    } catch {
      // Nothing was saved if storage is blocked.
    }
  }
}

// Ties the run being played to the save slot, which other tabs share. A run removes the save once,
// when it finishes or is abandoned. After that it no longer touches storage.
export class RunSaver {
  private run?: Game
  constructor(private readonly store: RunStore) {}

  begin(run: Game) {
    this.run = run
  }

  // False when the run could not be stored.
  save(): boolean {
    const { run } = this
    if (!run) return true
    if (run.phase === 'won' || run.phase === 'lost') {
      this.end()
      return true
    }
    // An untouched run is not worth resuming, but the player should still hear about storage.
    const started = run.wave > 0 || run.stats.defenders.length > 0
    return started ? this.store.save(run.snapshot()) : this.store.writable()
  }

  end() {
    if (!this.run) return
    this.run = undefined
    this.store.clear()
  }
}
