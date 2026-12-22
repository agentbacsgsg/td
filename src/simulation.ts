import { member, type Character } from './roster'
export type Point = { x: number; y: number }
export const path = [
  [0, 144],
  [208, 144],
  [208, 336],
  [432, 336],
  [432, 112],
  [640, 112],
  [640, 304],
  [784, 304],
].map(([x, y]) => ({ x, y }))
const archer = member('A')
export const { cost: COST, range: RANGE } = archer
export const WAVES = 5
const step = 1 / 60
type Enemy = Point & { hp: number; maxHp: number; next: number; slow: number; duration: number }

function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}
function nearPath(p: Point) {
  return path.slice(1).some((end, i) => {
    const start = path[i]
    const clamp = (v: number, a: number, b: number) =>
      Math.max(Math.min(a, b), Math.min(Math.max(a, b), v))
    return distance(p, { x: clamp(p.x, start.x, end.x), y: clamp(p.y, start.y, end.y) }) < 38
  })
}

export class Game {
  gold = 90
  lives = 15
  wave = 0
  phase: 'ready' | 'active' | 'won' | 'lost' = 'ready'
  towers: (Point & { unit: Character; cooldown: number })[] = []
  enemies: Enemy[] = []
  shots: (Point & { tx: number; ty: number; life: number; color: string })[] = []
  private pending = 0
  private spawnIn = 0
  private elapsed = 0

  readonly squad: readonly Character[]
  constructor(ids: string[] = ['A']) {
    this.squad = ids.map(member).filter((c) => !c.locked)
  }
  canPlace(x: number, y: number, unit = this.squad[0]) {
    return (
      (this.phase === 'ready' || this.phase === 'active') &&
      this.squad.includes(unit) &&
      this.gold >= unit.cost &&
      x >= 16 &&
      x <= 784 &&
      y >= 16 &&
      y <= 464 &&
      !nearPath({ x, y }) &&
      this.towers.every((t) => distance(t, { x, y }) >= 32)
    )
  }
  place(x: number, y: number, unit = this.squad[0]) {
    if (!this.canPlace(x, y, unit)) return false
    this.gold -= unit.cost
    this.towers.push({ x, y, unit, cooldown: 0 })
    return true
  }
  startWave() {
    if (this.phase !== 'ready') return
    this.wave++
    this.phase = 'active'
    this.pending = 6 + 2 * this.wave
    this.spawnIn = 0
    this.elapsed = 0
  }
  update(seconds: number) {
    if (this.phase !== 'active' || !Number.isFinite(seconds) || seconds <= 0) return
    this.elapsed += seconds * 60
    while (this.elapsed >= 1 && this.phase === 'active') {
      this.elapsed -= 1
      this.tick()
    }
  }
  private tick() {
    this.shots = this.shots.filter((s) => (s.life -= step) > 0)
    if (this.pending && (this.spawnIn -= step) <= 0) {
      const hp = 4 + 4 * this.wave
      this.enemies.push({ ...path[0], next: 1, slow: 0, duration: 0, hp, maxHp: hp })
      this.pending--
      this.spawnIn = 1.15 - this.wave * 0.05
    }
    for (const t of this.towers) {
      t.cooldown -= step
      if (t.cooldown > 0) continue
      const u = t.unit
      const nearby = this.enemies.filter((e) => e.hp > 0 && distance(t, e) <= u.range)
      if (!nearby.length) continue
      const hits = u.splash
        ? this.enemies.filter((e) => e.hp > 0 && distance(nearby[0], e) <= u.splash!)
        : nearby.slice(0, u.targets ?? 1)
      t.cooldown = u.interval
      for (const e of hits) {
        this.shots.push({ x: t.x, y: t.y, tx: e.x, ty: e.y, life: 0.12, color: u.color })
        e.hp -= u.damage
        if (u.slow) {
          e.slow = u.slow
          e.duration = 1.5
        }
        if (e.hp <= 0) this.gold += 4
      }
    }
    for (const e of this.enemies) {
      if (e.hp <= 0) continue
      if (e.duration > 0) e.duration -= step
      let budget = (60 + this.wave * 5) * step * (e.duration > 0 ? 1 - e.slow : 1)
      while (budget > 0 && e.next < path.length) {
        const target = path[e.next]
        const d = distance(e, target)
        if (d <= budget) {
          e.x = target.x
          e.y = target.y
          budget -= d
          e.next++
        } else {
          e.x += ((target.x - e.x) * budget) / d
          e.y += ((target.y - e.y) * budget) / d
          budget = 0
        }
      }
      if (e.next === path.length && --this.lives === 0) {
        this.phase = 'lost'
        this.shots = []
        return
      }
    }
    this.enemies = this.enemies.filter((e) => e.hp > 0 && e.next < path.length)
    if (!this.pending && !this.enemies.length) {
      this.shots = []
      this.phase = this.wave === WAVES ? 'won' : 'ready'
    }
  }
}
