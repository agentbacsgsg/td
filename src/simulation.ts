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
export const archer = { cost: 45, range: 112, damage: 4, interval: 0.55 }
export const { cost: COST, range: RANGE } = archer
export const WAVES = 5
const step = 1 / 60
type Enemy = Point & { hp: number; maxHp: number; next: number }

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
  towers: (Point & { cooldown: number })[] = []
  enemies: Enemy[] = []
  shots: (Point & { tx: number; ty: number; life: number })[] = []
  private pending = 0
  private spawnIn = 0
  private elapsed = 0

  canPlace(x: number, y: number) {
    return (
      (this.phase === 'ready' || this.phase === 'active') &&
      this.gold >= COST &&
      x >= 16 &&
      x <= 784 &&
      y >= 16 &&
      y <= 464 &&
      !nearPath({ x, y }) &&
      this.towers.every((t) => distance(t, { x, y }) >= 32)
    )
  }
  place(x: number, y: number) {
    if (!this.canPlace(x, y)) return false
    this.gold -= COST
    this.towers.push({ x, y, cooldown: 0 })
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
      this.enemies.push({ ...path[0], next: 1, hp, maxHp: hp })
      this.pending--
      this.spawnIn = 1.15 - this.wave * 0.05
    }
    for (const t of this.towers) {
      t.cooldown -= step
      if (t.cooldown > 0) continue
      const e = this.enemies.find((e) => e.hp > 0 && distance(t, e) <= RANGE)
      if (!e) continue
      this.shots.push({ x: t.x, y: t.y, tx: e.x, ty: e.y, life: 0.12 })
      t.cooldown = archer.interval
      e.hp -= archer.damage
      if (e.hp <= 0) this.gold += 4
    }
    for (const e of this.enemies) {
      if (e.hp <= 0) continue
      let budget = (60 + this.wave * 5) * step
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
