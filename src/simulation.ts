import { boss, enemyStats, healing, spawnKind, type EnemyKind } from './enemies'
import { maps, type MapData, type Point } from './maps'
import { createRewardDraw, initialModifiers, rewardBonus, rewardById, type Reward } from './rewards'
import { member, type Character } from './roster'
import {
  createStats, recordCombatTime, recordDamage, recordDeploy, recordLeak, recordPull, recordSale,
  recordSlow, recordUpgrade, type DefenderStats, type RunStats,
} from './stats'
import { orderTargets, type Targeting } from './targeting'
import { charge, clusterCharge, gravityWell, tarSlick, upgradeFor, wildfireRadius } from './upgrades'
export type { Point } from './maps'
export const path = maps[0].path
const archer = member('A')
export const { cost: COST, range: RANGE } = archer
const buffs = ['Armor', 'Magic resist', 'Speed', 'Health', 'Horde'] as const
export const WAVES = buffs.length
const step = 1 / 60
const timerEpsilon = 1e-9
const intermissionTime = 5
export const refundRate = 0.7
export type Enemy = Point & {
  kind: EnemyKind
  hp: number
  maxHp: number
  shield: number
  next: number
  slow: number
  duration: number
  burn: number
  burnOwnerId?: number
  healIn: number
  healFlash: number
  enraged?: boolean
}
export type Tower = Point & {
  id: number
  spent: number
  unit: Character
  level: number
  targeting: Targeting
  cooldown: number
  reload: number
  volleys: number
}
type Area = Point & {
  radius: number
  life: number
}
// ownerId is the tower that caused a delayed effect. It stays valid after that tower is sold.
type Charge = Area & {
  kind: 'charge'; ownerId: number; damage: number; damageType: Character['type']; cluster?: boolean
}
type VisualEffect = Area & { kind: 'blast' | 'pull' | 'strike' | 'whirlwind' }
type Oil = Area & { kind: 'oil'; ownerId: number; slow: number }
type Effect = Charge | VisualEffect | Oil

// A save leaves out what can be derived. A tower's unit and level come from its statistics entry.
type SavedTower = Omit<Tower, 'unit' | 'level' | 'spent'>
type SavedDefender = Omit<DefenderStats, 'name' | 'spent' | 'refunded'>
// Plain data only, so a run survives JSON. Shots are brief visuals and are left out.
export type RunSnapshot = {
  mapId: string
  squad: string[]
  gold: number
  lives: number
  wave: number
  bossDefeated: boolean
  phase: Game['phase']
  countdown: number
  offers: string[]
  rewards: string[]
  rewardSeed: number
  towers: SavedTower[]
  stats: Omit<RunStats, 'defenders'> & { defenders: SavedDefender[] }
  enemies: Enemy[]
  effects: Effect[]
  pending: EnemyKind[]
  spawnIn: number
  spawnInterval: number
  elapsed: number
}

function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

function remaining(time: number, seconds = step) {
  return time > seconds + timerEpsilon ? time - seconds : 0
}

function refundFor(spent: number) {
  return Math.floor(spent * refundRate + timerEpsilon)
}

// The unit and the gold spent on a copy that reached this level.
function atLevel(unitId: string, level: number) {
  const copy = { unit: member(unitId), level: 1, spent: member(unitId).cost }
  while (copy.level < level) {
    const upgrade = upgradeFor(copy)!
    copy.unit = upgrade.unit
    copy.spent += upgrade.cost
    copy.level++
  }
  return copy
}

export class Game {
  gold = 90
  lives = 15
  wave = 0
  bossDefeated = false
  phase: 'ready' | 'active' | 'reward' | 'won' | 'lost' = 'ready'
  countdown = 0
  offers: Reward[] = []
  rewards: Reward[] = []
  towers: Tower[] = []
  enemies: Enemy[] = []
  shots: (Point & { tx: number; ty: number; life: number; color: string; source: string })[] = []
  effects: Effect[] = []
  stats = createStats()
  private nextTowerId = 1
  private pending: EnemyKind[] = []
  private spawnIn = 0
  private spawnInterval = 0
  private elapsed = 0
  private modifiers = { ...initialModifiers }
  private readonly drawRewards: ReturnType<typeof createRewardDraw>
  private readonly pathDistances = [0]

  readonly squad: readonly Character[]
  constructor(ids: string[] = ['A'], seed?: number, readonly map: MapData = maps[0]) {
    this.squad = ids.map(member).filter((c) => !c.locked)
    this.drawRewards = createRewardDraw(seed)
    const { path } = map
    for (let i = 1; i < path.length; i++) {
      this.pathDistances.push(this.pathDistances[i - 1] + distance(path[i - 1], path[i]))
    }
  }
  snapshot(): RunSnapshot {
    const { gold, lives, wave, bossDefeated, phase, countdown, spawnIn, spawnInterval, elapsed } = this
    return {
      gold, lives, wave, bossDefeated, phase, countdown, spawnIn, spawnInterval, elapsed,
      mapId: this.map.id,
      squad: this.squad.map((unit) => unit.id),
      offers: this.offers.map((reward) => reward.id),
      rewards: this.rewards.map((reward) => reward.id),
      rewardSeed: this.drawRewards.seed(),
      towers: this.towers.map(({ unit, level, spent, ...tower }) => tower),
      stats: {
        ...this.stats,
        defenders: this.stats.defenders.map(({ name, spent, refunded, ...entry }) => ({ ...entry })),
      },
      enemies: this.enemies.map((enemy) => ({ ...enemy })),
      effects: this.effects.map((effect) => ({ ...effect })),
      pending: [...this.pending],
    }
  }
  // Expects data that has already been checked. See decodeRun.
  static restore(saved: RunSnapshot): Game {
    const map = maps.find((entry) => entry.id === saved.mapId)
    if (!map) throw new Error('Unknown map')
    const game = new Game(saved.squad, saved.rewardSeed, map)
    const { gold, lives, wave, bossDefeated, phase, countdown, spawnIn, spawnInterval, elapsed } = saved
    Object.assign(game, {
      gold, lives, wave, bossDefeated, phase, countdown, spawnIn, spawnInterval, elapsed,
    })
    game.offers = saved.offers.map(rewardById)
    game.rewards = saved.rewards.map(rewardById)
    for (const id of saved.rewards) {
      const { gold: _gold, lives: _lives, ...modifiers } = rewardBonus(id)
      Object.assign(game.modifiers, modifiers)
    }
    const defenders = saved.stats.defenders.map((entry) => {
      const { spent } = atLevel(entry.unitId, entry.level)
      const refunded = entry.sold ? refundFor(spent) : 0
      return { ...entry, name: member(entry.unitId).name, spent, refunded }
    })
    game.stats = { ...saved.stats, defenders }
    // Every deployment adds one entry, so ids run from 1 without gaps.
    game.nextTowerId = defenders.length + 1
    game.towers = saved.towers.map((tower) => {
      const { unitId, level } = defenders[tower.id - 1]
      return { ...tower, ...atLevel(unitId, level) }
    })
    game.enemies = saved.enemies.map((enemy) => ({ ...enemy }))
    game.effects = saved.effects.map((effect) => ({ ...effect }))
    game.pending = [...saved.pending]
    return game
  }
  get buff() {
    return buffs[this.phase === 'ready' || this.phase === 'reward' ? this.wave : this.wave - 1]
  }
  chooseReward(id: string) {
    if (this.phase !== 'reward') return false
    const reward = this.offers.find((offer) => offer.id === id)
    if (!reward) return false
    const { gold = 0, lives = 0, ...modifiers } = rewardBonus(id)
    if (modifiers.cooldownMultiplier !== undefined) {
      const ratio = modifiers.cooldownMultiplier / this.modifiers.cooldownMultiplier
      for (const tower of this.towers) tower.cooldown *= ratio
    }
    Object.assign(this.modifiers, modifiers)
    this.gold += gold
    this.lives += lives
    this.rewards.push(reward)
    this.offers = []
    this.beginIntermission()
    return true
  }
  effectiveStats(unit: Character): Character {
    return {
      ...unit,
      damage: Number((unit.damage * this.modifiers.damageMultiplier).toFixed(2)),
      range: this.attackRange(unit),
      interval: Number((unit.interval * this.modifiers.cooldownMultiplier).toFixed(3)),
    }
  }
  private attackRange(unit: Character) {
    return unit.range + this.modifiers.rangeBonus
  }
  private beginIntermission() {
    this.phase = 'ready'
    this.countdown = intermissionTime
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
      !this.nearPath({ x, y }) &&
      this.towers.every((t) => distance(t, { x, y }) >= 32)
    )
  }
  place(x: number, y: number, unit = this.squad[0]) {
    if (!this.canPlace(x, y, unit)) return false
    this.gold -= unit.cost
    const id = this.nextTowerId++
    this.towers.push({ id, spent: unit.cost, x, y, unit, level: 1, targeting: 'default', cooldown: 0, reload: 0, volleys: 0 })
    recordDeploy(this.stats, { id, unitId: unit.id, name: unit.name, cost: unit.cost })
    return true
  }
  upgrade(tower: Tower) {
    if ((this.phase !== 'ready' && this.phase !== 'active') || !this.towers.includes(tower)) return false
    const upgrade = upgradeFor(tower)
    if (!upgrade || this.gold < upgrade.cost) return false
    this.gold -= upgrade.cost
    tower.spent += upgrade.cost
    tower.unit = upgrade.unit
    tower.level++
    recordUpgrade(this.stats, tower.id, tower.level, upgrade.cost)
    return true
  }
  refund(tower: Tower) {
    return refundFor(tower.spent)
  }
  sell(tower: Tower) {
    if ((this.phase !== 'ready' && this.phase !== 'active') || !this.towers.includes(tower)) return false
    const refund = this.refund(tower)
    this.gold += refund
    recordSale(this.stats, tower.id, refund)
    this.towers = this.towers.filter((other) => other !== tower)
    return true
  }
  setTargeting(tower: Tower, mode: Targeting) {
    if ((this.phase !== 'ready' && this.phase !== 'active') || !this.towers.includes(tower)) return false
    tower.targeting = mode
    return true
  }
  startWave() {
    if (this.phase !== 'ready') return
    this.wave++
    this.bossDefeated = false
    this.phase = 'active'
    this.countdown = 0
    const count = 6 + 2 * this.wave
    const total = this.buff === 'Horde' ? count * 2 : count
    this.pending = Array.from({ length: total }, (_, i) => spawnKind(this.wave, i, total))
    this.spawnInterval = (1.15 - this.wave * 0.05) * (count - 1) / (total - 1)
    this.spawnIn = step
    this.elapsed = 0
  }
  update(seconds: number, speed = 1) {
    if (!Number.isFinite(seconds) || seconds <= 0 || !Number.isFinite(speed) || speed <= 0) return
    while (seconds > 0) {
      if (this.phase === 'ready' && this.countdown > 0) {
        const breakTime = Math.min(seconds, this.countdown)
        for (const tower of this.towers) {
          tower.cooldown = remaining(tower.cooldown, breakTime)
          tower.reload = remaining(tower.reload, breakTime)
        }
        this.countdown -= breakTime
        if (this.countdown > timerEpsilon) return
        seconds -= breakTime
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
  private nearPath(p: Point) {
    const { path } = this.map
    return path.slice(1).some((end, i) => {
      const start = path[i]
      const clamp = (v: number, a: number, b: number) =>
        Math.max(Math.min(a, b), Math.min(Math.max(a, b), v))
      return distance(p, { x: clamp(p.x, start.x, end.x), y: clamp(p.y, start.y, end.y) }) < 38
    })
  }
  private progress(enemy: Enemy) {
    const previous = enemy.next - 1
    return this.pathDistances[previous] + distance(this.map.path[previous], enemy)
  }
  private positionAt(progress: number) {
    const { path } = this.map
    const next = this.pathDistances.findIndex((end) => end > progress)
    if (next === -1) return { ...path[path.length - 1], next: path.length }
    const start = path[next - 1]
    const end = path[next]
    const fraction = (progress - this.pathDistances[next - 1]) /
      (this.pathDistances[next] - this.pathDistances[next - 1])
    return { x: start.x + (end.x - start.x) * fraction, y: start.y + (end.y - start.y) * fraction, next }
  }
  private enemySpeed(enemy: Enemy) {
    return (60 + this.wave * 5) * enemyStats[enemy.kind].speedMultiplier *
      (this.buff === 'Speed' ? 1.35 : 1) * (enemy.enraged ? boss.speedBoost : 1) * (1 - enemy.slow)
  }
  private damage(
    enemy: Enemy, amount: number, type: Character['type'], ownerId?: number, piercesArmor = false,
  ) {
    const resisted = (type === 'Physical' && this.buff === 'Armor' && !piercesArmor) ||
      (type === 'Magic' && this.buff === 'Magic resist')
    const adjusted = amount * this.modifiers.damageMultiplier * (resisted ? 0.6 : 1)
    const absorbed = Math.min(enemy.shield, adjusted)
    const health = enemy.hp
    enemy.shield -= absorbed
    enemy.hp -= adjusted - absorbed
    const killed = enemy.hp <= timerEpsilon
    if (killed) {
      enemy.hp = 0
      const killGold = this.towers.some((tower) => tower.unit.id === 'H') ? 5 : 4
      this.gold += killGold + this.modifiers.killGoldBonus
      if (enemy.kind === 'boss') {
        this.gold += boss.bonusGold
        this.bossDefeated = true
      }
    } else if (enemy.kind === 'boss' && enemy.hp <= enemy.maxHp * boss.enrageAt) {
      enemy.enraged = true
    }
    // Health and shield actually removed, so overkill does not count.
    if (ownerId !== undefined) {
      recordDamage(this.stats, ownerId, absorbed + health - enemy.hp, killed)
    }
  }
  private enemiesNear(center: Point, radius: number) {
    return this.enemies.filter((enemy) => enemy.hp > 0 && distance(center, enemy) <= radius)
  }
  private addEffect(kind: VisualEffect['kind'], { x, y }: Point, radius: number, life: number) {
    this.effects.push({ kind, x, y, radius, life })
  }
  private impact(tower: Tower, enemy: Enemy, damage = tower.unit.damage, piercesArmor = false) {
    const unit = tower.unit
    this.shots.push({
      x: tower.x, y: tower.y, tx: enemy.x, ty: enemy.y,
      life: 0.12, color: unit.color, source: unit.id,
    })
    this.damage(enemy, damage, unit.type, tower.id, piercesArmor)
  }
  private attack(tower: Tower, nearby: Enemy[]) {
    const unit = tower.unit
    const target = nearby[0]
    const mastered = tower.level === 3
    tower.cooldown = unit.interval * this.modifiers.cooldownMultiplier
    switch (unit.id) {
      case 'A': {
        const deadeye = mastered && ++tower.volleys === 3
        if (deadeye) tower.volleys = 0
        this.impact(tower, target, unit.damage * (deadeye ? 2 : 1), deadeye)
        break
      }
      case 'B': {
        const { x, y } = this.positionAt(this.progress(target) + this.enemySpeed(target) * charge.delay)
        this.effects.push({
          kind: 'charge', ownerId: tower.id, x, y, radius: charge.radius, life: charge.delay,
          damage: unit.damage, damageType: unit.type, cluster: mastered,
        })
        break
      }
      case 'C': {
        const { x, y } = target
        const { radius, slow } = mastered ? tarSlick : { radius: 75, slow: 0.45 }
        this.effects.push({ kind: 'oil', ownerId: tower.id, x, y, radius, life: 3, slow })
        for (const enemy of this.enemiesNear(target, radius)) this.impact(tower, enemy)
        break
      }
      case 'D': {
        this.addEffect('pull', target, 110, 0.35)
        const affected = this.enemiesNear(target, 110)
        const rearmost = Math.min(...affected.map((enemy) => this.progress(enemy)))
        const anchor = mastered ? Math.max(0, rearmost - gravityWell.pastRear) : rearmost
        const pull = mastered ? gravityWell.pull : 70
        for (const enemy of affected) {
          this.impact(tower, enemy)
          const before = this.progress(enemy)
          Object.assign(enemy, this.positionAt(Math.max(anchor, before - pull)))
          if (enemy.hp > 0) {
            recordPull(this.stats, tower.id, Math.max(0, before - this.progress(enemy)))
          }
        }
        break
      }
      case 'E': {
        const ignited = mastered ? this.enemiesNear(target, wildfireRadius) : [target]
        this.impact(tower, target)
        for (const enemy of ignited) {
          enemy.burn = 3
          enemy.burnOwnerId = tower.id
        }
        break
      }
      case 'F': {
        const targets = mastered && tower.volleys === 5 ? nearby : nearby.slice(0, 3)
        for (const enemy of targets) this.impact(tower, enemy)
        if (++tower.volleys === 6) {
          tower.volleys = 0
          tower.reload = 2
        }
        break
      }
      case 'G':
        if (mastered) {
          this.addEffect('whirlwind', tower, this.attackRange(unit), 0.25)
          for (const enemy of nearby) this.impact(tower, enemy)
        } else {
          this.impact(tower, target)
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
        this.addEffect('blast', effect, effect.radius, 0.35)
        for (const enemy of this.enemiesNear(effect, effect.radius)) {
          this.damage(enemy, effect.damage, effect.damageType, effect.ownerId)
        }
        if (effect.cluster) {
          this.effects.push({
            kind: 'charge', ownerId: effect.ownerId, x: effect.x, y: effect.y, radius: clusterCharge.radius,
            life: clusterCharge.delay, damage: effect.damage * clusterCharge.damageRatio,
            damageType: effect.damageType,
          })
        }
      }
    }
  }
  // Returns the slick that gets the credit: the strongest, then the longest lasting, then the earliest.
  private updateSlow(enemy: Enemy) {
    enemy.duration = 0
    enemy.slow = 0
    let strongest: Oil | undefined
    for (const effect of this.effects) {
      if (effect.kind === 'oil' && distance(enemy, effect) <= effect.radius) {
        enemy.duration = Math.max(enemy.duration, effect.life)
        enemy.slow = Math.max(enemy.slow, effect.slow)
        if (!strongest || (effect.slow - strongest.slow || effect.life - strongest.life) > 0) {
          strongest = effect
        }
      }
    }
    return strongest
  }
  private healAllies(healer: Enemy) {
    if (healer.hp <= 0 || healer.kind !== 'healer') return
    healer.healIn = remaining(healer.healIn)
    if (healer.healIn > 0) return
    healer.healIn = healing.interval
    for (const enemy of this.enemiesNear(healer, healing.radius)) {
      if (enemy === healer || enemy.hp >= enemy.maxHp) continue
      enemy.hp = Math.min(enemy.maxHp, enemy.hp + healing.amount)
      enemy.healFlash = healing.flash
    }
  }
  private tick() {
    const { path } = this.map
    recordCombatTime(this.stats, step)
    this.shots = this.shots.filter((shot) => (shot.life = remaining(shot.life)) > 0)
    if (this.pending.length && (this.spawnIn -= step) <= timerEpsilon) {
      const kind = this.pending.shift()!
      const { hpMultiplier, shield } = enemyStats[kind]
      const hp = (4 + 4 * this.wave) * hpMultiplier * (this.buff === 'Health' ? 1.5 : 1)
      this.enemies.push({
        ...path[0], kind, shield, next: 1, slow: 0, duration: 0, burn: 0, hp, maxHp: hp,
        healIn: healing.interval, healFlash: 0,
      })
      this.spawnIn += this.spawnInterval
    }
    this.advanceEffects()
    for (const enemy of this.enemies) {
      if (enemy.hp > 0 && enemy.burn > 0) {
        this.damage(enemy, 2 * Math.min(step, enemy.burn), 'Magic', enemy.burnOwnerId)
      }
      enemy.burn = remaining(enemy.burn)
      enemy.healFlash = remaining(enemy.healFlash)
      this.updateSlow(enemy)
    }
    for (const tower of this.towers) {
      tower.cooldown = remaining(tower.cooldown)
      tower.reload = remaining(tower.reload)
      if (tower.cooldown > 0 || tower.reload > 0) continue
      const nearby = this.enemiesNear(tower, this.attackRange(tower.unit))
      if (nearby.length) {
        this.attack(tower, orderTargets(nearby, tower.targeting, (enemy) => this.progress(enemy)))
      }
    }
    for (const enemy of this.enemies) this.healAllies(enemy)
    for (const enemy of this.enemies) {
      if (enemy.hp <= 0) continue
      const slick = this.updateSlow(enemy)
      if (slick) recordSlow(this.stats, slick.ownerId, step)
      Object.assign(enemy, this.positionAt(this.progress(enemy) + this.enemySpeed(enemy) * step))
      if (enemy.next < path.length) continue
      const lost = Math.min(this.lives, enemy.kind === 'boss' ? boss.escapeLives : 1)
      this.lives -= lost
      recordLeak(this.stats, lost)
      if (this.lives === 0) {
        this.phase = 'lost'
        this.shots = []
        this.effects = []
        return
      }
    }
    this.enemies = this.enemies.filter((e) => e.hp > 0 && e.next < path.length)
    if (!this.pending.length && !this.enemies.length) {
      this.shots = []
      this.effects = []
      if (this.wave === WAVES) {
        this.phase = 'won'
      } else if (this.bossDefeated) {
        this.offers = this.drawRewards(this.rewards)
        this.phase = 'reward'
      } else {
        this.beginIntermission()
      }
    }
  }
}
