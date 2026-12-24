import { maps } from './maps'
import { bossName } from './enemies'
import { drawFoe, previewWave } from './foes'
import Phaser from 'phaser'
import { upgradeFor } from './upgrades'
import { Game, WAVES, type Tower } from './simulation'
import { RunSaver, RunStore } from './save'
import { targetingModes, type Targeting } from './targeting'
import { summarize } from './stats'
import { renderReport } from './report'
import { Confirmation, copyName, isHeldActivation, tooSoon } from './panel'
import { drawIcons, landscape, figure, portrait } from './art'
import { impact, weather } from './atmosphere'
import { setupSound, sound } from './soundControls'
import { drawEffects, flame, muzzle } from './combatArt'
import { advanceCombat } from './fuse'
import './style.css'

const el = (id: string) => document.getElementById(id)!
const mixer = el('mixer') as HTMLDialogElement
const button = (id: string) => el(id) as HTMLButtonElement
const announce = (text: string) => (el('announce').textContent = text)
// Only touches the page when the text changes.
const write = (id: string, value: string | number) => {
  if (el(id).textContent !== String(value)) el(id).textContent = String(value)
}
drawIcons()
import { setupPicker } from './picker'
import { stats, type Character } from './roster'

const modifiers: Record<string, string> = {
  Armor: '40% less physical damage',
  'Magic resist': '40% less magic damage',
  Speed: '35% faster movement',
  Health: '50% more health',
  Horde: 'Double the enemies',
}
const targetLabels: Record<Targeting, string> = {
  default: 'earliest arrival',
  first: 'closest to the castle',
  last: 'furthest from the castle',
  strongest: 'most health and shield',
  weakest: 'least health and shield',
}
function show(id: string) {
  for (const screen of ['home', 'picker', 'battle']) el(screen).hidden = screen !== id
  sound.setScene(id === 'battle' ? 'battle' : 'menu')
  window.scrollTo(0, 0)
}

class Battle extends Phaser.Scene {
  private run = new Game()
  private seconds = 0
  private lastWave = 0
  private cooldowns = new WeakMap<Tower, number>()
  private reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  private speed = 1
  private paused = false
  private pointer?: { x: number; y: number }
  private terrains = maps.map(map => landscape(map))
  private terrain = this.terrains[0]
  private mapIndex = 0
  private selectMap!: (index: number) => void

  private setupMaps() {
    const dialog = el('atlas') as HTMLDialogElement
    const trigger = button('mapChoice')
    const selectMap = (index: number) => {
      this.mapIndex = index
      trigger.textContent = 'Map · ' + maps[index].name + ' ▾'
      dialog.close()
    }
    const routes = maps.map((map, i) => {
      const route = document.createElement('button')
      const title = document.createElement('span')
      title.textContent = map.name
      route.append(this.terrains[i], title)
      route.onclick = () => selectMap(i)
      return route
    })
    el('routes').replaceChildren(...routes)
    selectMap(0)
    this.selectMap = selectMap
    trigger.onclick = () => {
      routes.forEach((route, i) => route.setAttribute('aria-pressed', String(i === this.mapIndex)))
      dialog.showModal()
      routes[this.mapIndex].focus()
    }
    button('closeAtlas').onclick = () => dialog.close()
  }
  private surface!: CanvasRenderingContext2D
  private preview = 0
  private notice = ''
  private until = 0

  private selected!: Character
  private inspecting?: Tower
  private sale = new Confirmation()
  private upgradedAt = -Infinity
  private store = new RunStore(() => window.localStorage)
  private saver = new RunSaver(this.store)
  private saveAt = 0
  private savedPhase?: Game['phase']
  private resumedSquad?: string[]
  private loot = el('loot') as HTMLDialogElement

  // Saves twice a second by the clock. Frame deltas are capped, so counting them saves late on a slow page.
  private saveRun() {
    if (el('battle').hidden) return
    this.saveAt = performance.now() + 500
    this.savedPhase = this.run.phase
    this.showSaveWarning(!this.saver.save())
  }

  private showSaveWarning(failed: boolean) {
    const text = failed ? 'Saving is unavailable in this browser. Closing the page will lose this run.' : ''
    if (el('saveNote').textContent !== text) el('saveNote').textContent = text
  }

  private offerResume(enter: () => void) {
    const saved = this.store.load()
    if (saved.status === 'none') return
    const dialog = el('saved') as HTMLDialogElement
    let chosen = false
    const close = () => {
      chosen = true
      dialog.close()
    }
    // Only its buttons may close this. A browser can close a dialog on a second Escape
    // even when the cancel is refused, so block the key and reopen after any other close.
    dialog.onkeydown = event => { if (event.key === 'Escape') event.preventDefault() }
    dialog.oncancel = event => event.preventDefault()
    dialog.onclose = () => { if (!chosen) dialog.showModal() }
    button('discard').onclick = () => {
      this.store.clear()
      close()
    }
    const found = saved.status === 'found'
    button('resume').hidden = !found
    el('savedTitle').textContent = found ? 'Unfinished run' : 'Saved run unavailable'
    button('discard').textContent = found ? 'Discard and start new' : 'Start a new run'
    if (saved.status === 'found') {
      const { run } = saved
      const index = maps.findIndex(map => map.id === run.mapId)
      const wave = run.phase === 'active' ? run.wave : run.wave + 1
      el('savedInfo').textContent = maps[index].name + ' · Wave ' + wave + ' of ' + WAVES + ' · ' + run.lives + ' lives · ' + run.gold + ' gold'
      button('resume').onclick = () => {
        close()
        this.selectMap(index)
        this.resumedSquad = run.squad
        this.beginRun(Game.restore(run))
        // A reward choice already holds the game still.
        this.paused = run.phase !== 'reward'
        enter()
      }
    } else {
      el('savedInfo').textContent = 'It is damaged or was made by a different version of the game.'
    }
    dialog.showModal()
  }

  private showRewards() {
    const { rewards } = this.run
    const inventory = el('inventory')
    inventory.hidden = !rewards.length
    inventory.querySelector('summary')!.textContent = rewards.length ? '✦ ' + rewards.map(r => r.name).join(' · ') : ''
    inventory.querySelector('div')!.replaceChildren(...rewards.map(r => {
      const row = document.createElement('div')
      row.textContent = r.name + ' · ' + r.description
      return row
    }))
  }

  private offerRewards() {
    const g = this.run
    el('vanquished').textContent = bossName(g.wave) + ' defeated'
    el('offers').replaceChildren(...g.offers.map(reward => {
      const card = document.createElement('button')
      const title = document.createElement('span')
      title.textContent = reward.name
      card.append(title, reward.description)
      card.onclick = () => {
        if (!g.chooseReward(reward.id)) return
        sound.play('reward')
        this.loot.close()
        this.showRewards()
        this.select(this.selected, this.inspecting)
        this.pointer = undefined
      }
      return card
    }))
    this.loot.showModal()
  }

  private showSellLabel() {
    const tower = this.inspecting
    if (tower) button('sell').textContent = 'Sell · ' + this.run.refund(tower) + ' gold'
  }

  private cancelSale() {
    if (!this.sale.cancel()) return false
    this.showCancelled()
    return true
  }

  private showCancelled() {
    // The end of a run has its own announcement.
    if (!this.finished) announce('Sale cancelled.')
    this.showSellLabel()
  }

  private setupSelling() {
    button('sell').onclick = (event) => {
      const tower = this.inspecting
      if (this.paused || !tower) return
      // Timed by when the press happened, so a busy page cannot make a double tap look slow.
      const press = this.sale.press(event.timeStamp, this.run.phase)
      const refund = this.run.refund(tower)
      if (press === 'armed') {
        button('sell').textContent = 'Confirm · ' + refund + ' gold'
        announce('Press Sell again to sell ' + tower.unit.name + ' for ' + refund + ' gold.')
      }
      if (press !== 'confirmed' || !this.run.sell(tower)) return
      sound.play('sell')
      this.select(this.run.squad.find(unit => unit.id === tower.unit.id)!)
      this.pointer = undefined
      this.notice = tower.unit.name + ' sold for ' + refund + ' gold.'
      this.until = this.time.now + 1500
      announce(this.notice)
    }
    button('sell').onblur = () => this.cancelSale()
  }

  private setupTargeting() {
    el('targeting').replaceChildren(...targetingModes.map(mode => {
      const option = document.createElement('button')
      option.dataset.mode = mode
      option.textContent = mode[0].toUpperCase() + mode.slice(1)
      option.onclick = () => {
        const tower = this.inspecting
        if (!this.paused && tower && this.run.setTargeting(tower, tower.targeting === mode ? 'default' : mode)) this.select(tower.unit, tower)
      }
      return option
    }))
  }

  private select(unit: Character, tower?: Tower) {
    const focused = el('training').querySelector<HTMLElement>(':focus')
    // Read before the panel changes, because hiding it drops the focus.
    const keyboard = focused?.matches(':focus-visible')
    if (tower !== this.inspecting) {
      this.upgradedAt = -Infinity
      el('battle').style.minHeight = ''
    }
    this.cancelSale()
    this.inspecting = tower
    this.showSellLabel()
    for (const option of el('targeting').querySelectorAll('button')) {
      option.setAttribute('aria-pressed', String(option.dataset.mode === tower?.targeting))
    }
    el('training').hidden = !tower
    el('cost').parentElement!.hidden = !!tower
    if (tower) {
      el('priority').textContent = 'Targets · ' + targetLabels[tower.targeting]
      const next = upgradeFor(tower)
      el('upgradeInfo').textContent = !next ? 'Maximum level reached'
        : tower.level === 1 ? 'Next · ' + stats(this.run.effectiveStats(next.unit)) : next.unit.ability
      button('upgrade').textContent = next ? 'Upgrade · ' + next.cost + ' gold' : 'Max level'
    }
    this.selected = unit
    this.until = 0
    portrait(el('hero') as HTMLCanvasElement, unit.id)
    el('cost').textContent = String(unit.cost)
    el('name').textContent = tower
      ? copyName(this.run.stats.defenders, tower.id) + ' · Lv ' + tower.level
      : unit.name
    el('role').textContent = unit.role
    el('stats').textContent = stats(this.run.effectiveStats(unit))
    el('ability').textContent = unit.ability
    for (const item of el('lineup').querySelectorAll('button')) {
      item.setAttribute('aria-pressed', String(item.dataset.id === unit.id))
    }
    if (focused && !tower) {
      const item = el('lineup').querySelector<HTMLElement>('[data-id="' + unit.id + '"]')
      item?.focus({ preventScroll: !keyboard })
    }
  }

  create() {
    this.loot.oncancel = event => event.preventDefault()
    const cover = el('cover') as HTMLCanvasElement
    cover.getContext('2d')!.drawImage(this.terrain, 0, 0)
    const enter = () => {
      show('battle')
      this.scale.refresh()
      // Focus only lands on a visible, enabled button, so draw these before the next frame does.
      this.showOverlay()
      this.showStart()
      // A reward dialog returns focus to where it was. Start is disabled under it, so use the lineup.
      const target = this.paused ? button('again')
        : this.run.phase === 'reward' ? el('lineup').querySelector('button')!
        : button('start')
      target.focus({ preventScroll: true })
    }
    const open = setupPicker(
      el('picker'),
      (ids) => {
        this.resumedSquad = undefined
        this.beginRun(new Game(ids, crypto.getRandomValues(new Uint32Array(1))[0], maps[this.mapIndex]))
        enter()
      },
      () => {
        show('home')
        button('choose').focus()
      },
    )
    setupSound()
    this.setupMaps()
    this.setupTargeting()
    this.setupSelling()
    const choose = () => {
      this.saver.end()
      show('picker')
      open(this.resumedSquad)
    }
    button('choose').onclick = choose
    // Not choose(), which would delete the saved run before it is offered.
    show('picker')
    open()
    this.offerResume(enter)
    window.addEventListener('pagehide', () => this.saveRun())
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.saveRun()
    })
    el('battle').addEventListener('keydown', (e) => {
      if (isHeldActivation(e)) e.preventDefault()
    }, true)
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.cancelSale()
      if (el('battle').hidden || mixer.open || this.loot.open || e.altKey || e.ctrlKey || e.metaKey) return
      if (e.key.toLowerCase() === 'e' && !e.repeat && !this.paused && !this.finished) {
        const { towers } = this.run
        const next = towers[(towers.indexOf(this.inspecting!) + 1) % towers.length]
        if (next) {
          // Cancel first, so that one message can carry both pieces of news.
          const cancelled = this.cancelSale()
          this.select(next.unit, next)
          announce((cancelled ? 'Sale cancelled. ' : '') +
            copyName(this.run.stats.defenders, next.id, ' number ') + ', level ' + next.level)
        }
        return
      }
      const unit = this.run.squad[Number(e.key) - 1]
      if (unit) this.select(unit)
    })

    const texture = this.textures.createCanvas('board', 800, 480)!
    this.surface = texture.context
    this.surface.imageSmoothingEnabled = false
    this.add.image(0, 0, 'board').setOrigin(0)
    const aim = (p: Phaser.Input.Pointer) => {
      const rect = this.game.canvas.getBoundingClientRect()
      const event = "changedTouches" in p.event ? p.event.changedTouches[0] : p.event
      if (!event) return
      this.pointer = {
        x: Math.round((event.clientX - rect.left) * 50 / rect.width) * 16,
        y: Math.round((event.clientY - rect.top) * 30 / rect.height) * 16,
      }
    }
    this.input.on('pointermove', aim)
    this.input.on('gameout', () => (this.pointer = undefined))
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (el('battle').hidden || mixer.open || this.loot.open || this.paused || this.finished || !p.leftButtonDown()) return
      aim(p)
      const { x, y } = this.pointer!
      const target = this.run.towers.find(t => Math.hypot(t.x - x, t.y - y) < 20)
      if (target) {
        this.select(target.unit, target)
        return
      }
      if (this.inspecting) {
        this.select(this.run.squad.find(unit => unit.id === this.selected.id)!)
        return
      }
      const ok = this.run.place(x, y, this.selected)
      if (ok) sound.play('deploy')
      this.notice = ok
        ? this.selected.name + ' deployed!'
        : this.run.gold < this.selected.cost
          ? 'Earn more gold by defeating slimes.'
          : 'Choose open ground away from the path and defenders.'
      this.until = this.time.now + 1500
      if (!p.wasTouch) return
      this.pointer = undefined
    })
    button('deploy').onclick = () => this.select(this.run.squad.find(unit => unit.id === this.selected.id)!)
    button('upgrade').onclick = (event) => {
      const tower = this.inspecting
      if (this.paused || !tower || tooSoon(this.upgradedAt, event.timeStamp)) return
      const focused = document.activeElement === button('upgrade')
      // Text below the buttons can get shorter. Holding the height stops the page from scrolling.
      el('battle').style.minHeight = el('battle').offsetHeight + 'px'
      if (!this.run.upgrade(tower)) return
      sound.play('upgrade')
      this.upgradedAt = event.timeStamp
      this.select(tower.unit, tower)
      const next = upgradeFor(tower)
      if (focused && (!next || this.run.gold < next.cost)) button('deploy').focus()
    }
    button('start').onclick = () => {
      this.until = 0
      if (!this.paused) this.run.startWave()
    }
    button('speed').onclick = () => (this.speed = 3 - this.speed)
    button('pause').onclick = () => {
      this.paused = !this.paused
      this.cancelSale()
    }
    button('reset').onclick = () => {
      if (
        this.finished ||
        (!this.run.wave && !this.run.towers.length) ||
        confirm('Restart and lose this run?')
      )
        choose()
    }
    button('again').onclick = () => {
      if (this.paused) this.paused = false
      else choose()
    }
    button('toReport').onclick = () => {
      el('report').scrollIntoView()
      el('report').focus({ preventScroll: true })
    }
  }

  // Renders once per run. Focus stays where the player left it.
  private showReport() {
    const report = el('report')
    if (!this.finished || !report.hidden) return
    renderReport(report, summarize(this.run.stats))
    // The report is long on a phone, so offer a new run at its end too.
    const again = document.createElement('button')
    again.className = 'report-again'
    again.textContent = 'Play again'
    again.onclick = () => button('again').click()
    report.append(again)
    report.hidden = false
    announce((this.run.phase === 'won' ? 'Victory!' : 'Defeat.') + ' The run report is below.')
  }

  private clearReport() {
    el('report').hidden = true
    el('report').replaceChildren()
    announce('')
  }

  private beginRun(run: Game) {
    const { map } = run
    this.terrain = this.terrains[maps.indexOf(map)]
    this.run = run
    this.lastWave = run.wave
    for (const tower of run.towers) this.cooldowns.set(tower, tower.cooldown)
    this.saver.begin(run)
    this.saveAt = 0
    this.showSaveWarning(false)
    el('location').textContent = '✦ ' + map.name
    el('board').setAttribute('aria-label', map.name + ' battlefield')
    // A request left over from the last run is dropped without a message.
    this.sale.cancel()
    this.clearReport()
    el('inventory').removeAttribute('open')
    this.showRewards()
    el('lineup').replaceChildren(
      ...this.run.squad.map((unit, i) => {
        const item = document.createElement('button')
        item.dataset.id = unit.id
        item.title = unit.ability
        item.setAttribute('aria-label', unit.name + ' · ' + unit.cost + ' gold')
        item.onclick = () => this.select(unit)
        const icon = document.createElement('canvas')
        portrait(icon, unit.id)
        const label = document.createElement('span')
        label.textContent = unit.name
        const price = document.createElement('b')
        price.textContent = String(unit.cost)
        const key = document.createElement('kbd')
        key.textContent = String(i + 1)
        item.append(icon, label, price, key)
        return item
      }),
    )
    this.select(this.run.squad[0])
    this.paused = false
    this.speed = 1
    this.until = 0
    this.pointer = undefined
  }
  private get finished() {
    return ['won', 'lost'].includes(this.run.phase)
  }

  update(time: number, delta: number) {
    if (el('battle').hidden || mixer.open) return
    const g = this.run
    sound.setScene(this.paused || this.finished ? 'paused' : 'battle')
    if (!this.paused && !this.finished) {
      const lives = g.lives
      advanceCombat(g, Math.min(delta, 100) / 1000, this.speed, cue => sound.play(cue))
      if (g.phase === 'won') sound.play('win')
      else if (g.phase === 'lost') sound.play('lose')
      else if (g.lives < lives) sound.play('leak')
      if (g.wave !== this.lastWave) sound.play('wave')
      this.lastWave = g.wave
    }
    if (this.sale.lapse(performance.now(), g.phase)) this.showCancelled()
    if (g.phase === 'reward' && !this.loot.open) this.offerRewards()
    // A new phase is saved at once, which also removes the save as soon as a run ends.
    if (g.phase !== this.savedPhase || performance.now() >= this.saveAt) this.saveRun()
    const c = this.surface
    c.drawImage(this.terrain, 0, 0, 800, 480)
    if (!this.paused && !this.finished) this.seconds += Math.min(delta, 100) / 1000
    if (!this.reducedMotion.matches) weather(c, g.map.id, this.seconds)
    drawEffects(c, g, this.reducedMotion.matches)
    for (const t of g.towers) {
      // One cue per attack, even when a single volley hits several enemies.
      if (t.cooldown > (this.cooldowns.get(t) ?? 0)) sound.play('shot', t.unit.id)
      this.cooldowns.set(t, t.cooldown)
      if (t === this.inspecting) {
        c.beginPath()
        c.arc(t.x, t.y, g.effectiveStats(t.unit).range, 0, Math.PI * 2)
        c.fillStyle = '#fff5b433'
        c.fill()
        c.strokeStyle = '#ffe488'
        c.lineWidth = 2
        c.stroke()
        c.strokeRect(t.x - 18, t.y - 22, 36, 36)
      }
      if (t.level > 1) {
        for (let i = 0; i < t.level; i++) {
          const x = t.x + 8 * i - 4 * t.level
          const y = Math.max(0, t.y - 30)
          c.fillStyle = '#28233c'
          c.fillRect(x, y, 8, 8)
          c.fillStyle = '#ffda63'
          c.fillRect(x + 1, y + 1, 6, 6)
        }
      }
      c.fillStyle = '#33553c88'
      c.fillRect(t.x - 14, t.y + 7, 29, 7)
      c.drawImage(figure(t.unit.id), t.x - 17, t.y - 20)
      if (t.reload > 0) {
        c.fillStyle = '#24182f'
        c.fillRect(t.x - 15, t.y + 14, 30, 5)
        c.fillStyle = '#ffe987'
        c.fillRect(t.x - 14, t.y + 15, 28 * (1 - t.reload / 2), 3)
      }
    }
    for (const e of g.enemies) {
      const x = Math.round(e.x),
        y = Math.round(e.y)
      c.fillStyle = '#90503188'
      c.fillRect(x - 10, y + 5, 20, 5)
      const boss = e.kind === 'boss'
      const top = y - (boss ? 60 : e.kind === 'tank' ? 34 : 22)
      if (e.enraged) {
        c.fillStyle = '#ff613388'
        c.beginPath()
        c.arc(x, y - 18, 36, 0, Math.PI * 2)
        c.fill()
      }
      drawFoe(c, e.kind, x, y - Math.round(Math.abs(Math.sin((x + y) / 14)) * 4))
      if (e.shield > 0) {
        c.strokeStyle = '#94efff'
        c.lineWidth = 3
        c.beginPath()
        c.arc(x, y - 3, 15, 0, Math.PI * 2)
        c.stroke()
      }
      if (e.healFlash > 0) {
        c.fillStyle = '#b1ff90'
        c.fillRect(x + 13, top - 4, 5, 13)
        c.fillRect(x + 9, top, 13, 5)
      }
      if (e.burn > 0) {
        c.fillStyle = '#ff592d'
        c.fillRect(x - 5, top - 9, 10, 10)
        c.fillStyle = '#ffe158'
        c.fillRect(x - 2, top - 12, 4, 11)
      }
      c.fillStyle = '#322339'
      const halfWidth = boss ? 30 : 12
      c.fillRect(x - halfWidth, top, halfWidth * 2, 5)
      c.fillStyle = e.duration > 0 ? '#98fcff' : '#f66'
      c.fillRect(x - halfWidth + 1, top + 1, Math.ceil(((halfWidth * 2 - 2) * e.hp) / e.maxHp), 3)
    }
    for (const s of g.shots) {
      if (!this.reducedMotion.matches) impact(c, s)
      if (!this.reducedMotion.matches && (s.source === 'F' || s.source === 'A')) muzzle(c, s)
      if (s.source === 'H') continue // Airstrikes already have ground markers.
      if (s.source === 'E' && !this.reducedMotion.matches) {
        flame(c, s)
        continue
      }
      if (s.source === 'G') {
        c.fillStyle = s.color
        for (const side of [-1, 1]) {
          c.beginPath()
          c.moveTo(s.tx - side * 16, s.ty - 15)
          c.quadraticCurveTo(s.tx + side * 6, s.ty - 2, s.tx + side * 14, s.ty + 14)
          c.lineTo(s.tx - side * 3, s.ty + 2)
          c.fill()
        }
        continue
      }
      c.beginPath()
      c.moveTo(s.x, s.y)
      c.lineTo(s.tx, s.ty)
      c.lineWidth = s.source === 'E' ? 6 : 3
      c.strokeStyle = s.color
      c.stroke()
      c.lineWidth = 1
      c.strokeStyle = '#fffde6'
      c.stroke()
    }
    if (this.pointer && !this.inspecting && !this.finished && !this.paused) {
      const { x, y } = this.pointer
      const valid = g.canPlace(x, y, this.selected)
      c.beginPath()
      c.arc(x, y, g.effectiveStats(this.selected).range, 0, 2 * Math.PI)
      c.fillStyle = valid ? '#d8ffcd45' : '#ff504736'
      c.strokeStyle = valid ? '#edffcd' : '#b93638'
      c.lineWidth = 2
      c.fill()
      c.stroke()
      c.globalAlpha = 0.75
      c.drawImage(figure(this.selected.id), x - 17, y - 20)
      c.globalAlpha = 1
    }
    const ready = g.phase === 'ready' || g.phase === 'reward'
    if (this.inspecting) {
      const next = upgradeFor(this.inspecting)
      const locked = this.paused || this.finished || this.loot.open
      button('sell').disabled = locked
      button('upgrade').disabled = locked || !next || g.gold < next.cost
      for (const option of el('targeting').querySelectorAll('button')) option.disabled = locked
    }
    el('hint').hidden = !!this.inspecting
    const wave = ready ? g.wave + 1 : g.wave
    if (wave !== this.preview) {
      previewWave(wave)
      this.preview = wave
    }
    const bossStatus = document.querySelector('#boss b')
    if (bossStatus) {
      const boss = g.enemies.find(enemy => enemy.kind === 'boss')
      const label = boss
        ? (boss.enraged ? 'Enraged · ' : '') + Math.ceil(boss.hp) + ' HP'
        : !ready && g.bossDefeated ? 'Defeated' : 'Boss · 3 lives'
      if (bossStatus.textContent !== label) bossStatus.textContent = label
    }
    write('wave', wave + ' / ' + WAVES)
    write('buff', (ready ? 'Up next · ' : '') + g.buff)
    write('buffInfo', modifiers[g.buff])
    write('gold', g.gold)
    write('lives', g.lives)
    write('speed', this.speed + '×')
    write('pause', this.paused ? 'Resume' : 'Pause')
    // A resumed run is paused even before the first wave.
    button('pause').disabled = this.finished || (!g.wave && !this.paused)
    this.showStart()
    write(
      'hint',
      this.finished
        ? 'The battle has ended.'
        : time < this.until
          ? this.notice
          : g.gold < this.selected.cost
            ? 'Tap a defender to upgrade. Earn gold from kills.'
            : 'Tap open ground to deploy or a defender to upgrade.',
    )
    this.showOverlay()
    this.showReport()
  }

  private showStart() {
    const g = this.run
    const start = button('start')
    const disabled = g.phase !== 'ready' || this.paused
    // A disabled button loses focus. Pass it to Pause, which is enabled once a wave has started.
    if (disabled && document.activeElement === start) button('pause').focus({ preventScroll: true })
    start.disabled = disabled
    write(
      'start',
      this.finished
        ? 'Run over'
        : g.phase === 'ready'
          ? g.wave
            ? 'Start now · ' + Math.ceil(g.countdown) + 's'
            : '▶ Start wave 1'
          : 'Wave in progress',
    )
  }

  private showOverlay() {
    el('overlay').hidden = !this.paused && !this.finished
    write('message', this.paused ? 'Paused' : this.run.phase === 'won' ? 'Victory!' : 'Defeat')
    write('again', this.paused ? 'Resume' : 'Play again')
    el('toReport').hidden = !this.finished
  }
}

new Phaser.Game({
  type: Phaser.CANVAS,
  width: 800,
  height: 480,
  parent: 'board',
  pixelArt: true,
  audio: { noAudio: true },
  scene: Battle,
  banner: false,
})
