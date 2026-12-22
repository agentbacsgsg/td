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
const buffs = ['Armor', 'Magic resist', 'Speed', 'Health', 'Horde'] as const
export const WAVES = buffs.length
const step = 1 / 60
const timerEpsilon = 1e-9
const chargeDelay = 2
const blastRadius = 90
type Enemy = Point & {
  hp: number
  maxHp: number
  next: number
  slow: number
  duration: number
  burn: number
}
type Tower = Point & { unit: Character; cooldown: number; reload: number; volleys: number }
type Effect = Point & {
  kind: 'charge' | 'blast' | 'oil' | 'pull' | 'strike'
  radius: number
  life: number
}

function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

const pathDistances = [0]
for (let i = 1; i < path.length; i++) {
  pathDistances.push(pathDistances[i - 1] + distance(path[i - 1], path[i]))
}

function progress(enemy: Enemy) {
  return pathDistances[enemy.next - 1] + distance(path[enemy.next - 1], enemy)
}

function positionAt(progress: number) {
  const next = pathDistances.findIndex((end) => end > progress)
  if (next === -1) return { ...path[path.length - 1], next: path.length }
  const start = path[next - 1]
  const end = path[next]
  const fraction = (progress - pathDistances[next - 1]) / (pathDistances[next] - pathDistances[next - 1])
  return { x: start.x + (end.x - start.x) * fraction, y: start.y + (end.y - start.y) * fraction, next }
}

function remaining(time: number) {
  return time > step + timerEpsilon ? time - step : 0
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
  countdown = 0
  towers: Tower[] = []
  enemies: Enemy[] = []
  shots: (Point & { tx: number; ty: number; life: number; color: string })[] = []
  effects: Effect[] = []
  private pending = 0
  private spawnIn = 0
  private spawnInterval = 0
  private elapsed = 0

  readonly squad: readonly Character[]
  constructor(ids: string[] = ['A']) {
    this.squad = ids.map(member).filter((c) => !c.locked)
  }
  get buff() {
    return buffs[this.phase === 'ready' ? this.wave : this.wave - 1]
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
    this.towers.push({ x, y, unit, cooldown: 0, reload: 0, volleys: 0 })
    return true
  }
  startWave() {
    if (this.phase !== 'ready') return
    this.wave++
    this.phase = 'active'
    this.countdown = 0
    const count = 6 + 2 * this.wave
    this.pending = this.buff === 'Horde' ? count * 2 : count
    this.spawnInterval = (1.15 - this.wave * 0.05) * (count - 1) / (this.pending - 1)
    this.spawnIn = step
    this.elapsed = 0
  }
  update(seconds: number, speed = 1) {
    if (!Number.isFinite(seconds) || seconds <= 0 || !Number.isFinite(speed) || speed <= 0) return
    while (seconds > 0) {
      if (this.phase === 'ready' && this.countdown > 0) {
        if (seconds + timerEpsilon < this.countdown) {
          this.countdown -= seconds
          return
        }
        seconds = Math.max(0, seconds - this.countdown)
        this.startWave()
      }
      if (this.phase !== 'active') return
      this.elapsed += seconds * speed * 60
      while (this.elapsed >= 1 - timerEpsilon && this.phase === 'active') {
        this.elapsed -= 1
        this.tick()
      }
      if (this.phase === 'active') return
      seconds = this.elapsed / speed / 60
    }
  }
  private enemySpeed(enemy: Enemy) {
    return (60 + this.wave * 5) * (this.buff === 'Speed' ? 1.35 : 1) * (1 - enemy.slow)
  }
  private damage(enemy: Enemy, amount: number, type: Character['type']) {
    const resisted = (type === 'Physical' && this.buff === 'Armor') ||
      (type === 'Magic' && this.buff === 'Magic resist')
    enemy.hp -= amount * (resisted ? 0.6 : 1)
    if (enemy.hp <= timerEpsilon) {
      enemy.hp = 0
      this.gold += this.towers.some((tower) => tower.unit.id === 'H') ? 5 : 4
    }
  }
  private enemiesNear(center: Point, radius: number) {
    return this.enemies.filter((enemy) => enemy.hp > 0 && distance(center, enemy) <= radius)
  }
  private addEffect(kind: Effect['kind'], { x, y }: Point, radius: number, life: number) {
    this.effects.push({ kind, x, y, radius, life })
  }
  private impact(tower: Tower, enemy: Enemy) {
    const unit = tower.unit
    this.shots.push({ x: tower.x, y: tower.y, tx: enemy.x, ty: enemy.y, life: 0.12, color: unit.color })
    this.damage(enemy, unit.damage, unit.type)
  }
  private attack(tower: Tower, nearby: Enemy[]) {
    const unit = tower.unit
    const target = nearby[0]
    tower.cooldown = unit.interval
    switch (unit.id) {
      case 'B': {
        const destination = positionAt(progress(target) + this.enemySpeed(target) * chargeDelay)
        this.addEffect('charge', destination, blastRadius, chargeDelay)
        break
      }
      case 'C':
        this.addEffect('oil', target, 75, 3)
        for (const enemy of this.enemiesNear(target, 75)) this.impact(tower, enemy)
        break
      case 'D': {
        this.addEffect('pull', target, 110, 0.35)
        const center = progress(target)
        for (const enemy of this.enemiesNear(target, 110)) {
          this.impact(tower, enemy)
          const current = progress(enemy)
          const offset = Math.max(-70, Math.min(center - current, 70))
          Object.assign(enemy, positionAt(current + offset))
        }
        break
      }
      case 'E':
        this.impact(tower, target)
        target.burn = 3
        break
      case 'F':
        for (const enemy of nearby.slice(0, 3)) this.impact(tower, enemy)
        if (++tower.volleys === 6) {
          tower.volleys = 0
          tower.reload = 2
        }
        break
      case 'H':
        for (const enemy of this.enemies) {
          if (enemy.hp <= 0) continue
          this.addEffect('strike', enemy, 45, 0.5)
          this.impact(tower, enemy)
        }
        break
      default:
        this.impact(tower, target)
    }
  }
  private advanceEffects() {
    const active = this.effects
    this.effects = []
    for (const effect of active) {
      effect.life = remaining(effect.life)
      if (effect.life > 0) {
        this.effects.push(effect)
      } else if (effect.kind === 'charge') {
        const unit = member('B')
        this.addEffect('blast', effect, effect.radius, 0.35)
        for (const enemy of this.enemiesNear(effect, effect.radius)) this.damage(enemy, unit.damage, unit.type)
      }
    }
  }
  private updateSlow(enemy: Enemy) {
    enemy.duration = 0
    for (const effect of this.effects) {
      if (effect.kind === 'oil' && distance(enemy, effect) <= effect.radius) {
        enemy.duration = Math.max(enemy.duration, effect.life)
      }
    }
    enemy.slow = enemy.duration > 0 ? 0.45 : 0
  }
  private tick() {
    this.shots = this.shots.filter((shot) => (shot.life = remaining(shot.life)) > 0)
    if (this.pending && (this.spawnIn -= step) <= timerEpsilon) {
      const hp = (4 + 4 * this.wave) * (this.buff === 'Health' ? 1.5 : 1)
      this.enemies.push({ ...path[0], next: 1, slow: 0, duration: 0, burn: 0, hp, maxHp: hp })
      this.pending--
      this.spawnIn += this.spawnInterval
    }
    this.advanceEffects()
    for (const enemy of this.enemies) {
      if (enemy.hp > 0 && enemy.burn > 0) this.damage(enemy, 2 * Math.min(step, enemy.burn), 'Magic')
      enemy.burn = remaining(enemy.burn)
      this.updateSlow(enemy)
    }
    for (const tower of this.towers) {
      tower.cooldown = remaining(tower.cooldown)
      tower.reload = remaining(tower.reload)
      if (tower.cooldown > 0 || tower.reload > 0) continue
      const nearby = this.enemiesNear(tower, tower.unit.range)
      if (nearby.length) this.attack(tower, nearby)
    }
    for (const enemy of this.enemies) {
      if (enemy.hp <= 0) continue
      this.updateSlow(enemy)
      Object.assign(enemy, positionAt(progress(enemy) + this.enemySpeed(enemy) * step))
      if (enemy.next === path.length && --this.lives === 0) {
        this.phase = 'lost'
        this.shots = []
        this.effects = []
        return
      }
    }
    this.enemies = this.enemies.filter((e) => e.hp > 0 && e.next < path.length)
    if (!this.pending && !this.enemies.length) {
      this.shots = []
      this.effects = []
      this.phase = this.wave === WAVES ? 'won' : 'ready'
      if (this.phase === 'ready') this.countdown = 5
    }
  }
}
