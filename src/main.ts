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
import { Confirmation, copyName, isHeldActivation, Shield, tooSoon } from './panel'
import { drawIcons, landscape, figure, portrait, sprite } from './art'
import { BoardTaps } from './tap'
import './style.css'

const el = (id: string) => document.getElementById(id)!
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
function drawEffects(c: CanvasRenderingContext2D, game: Game) {
  for (const effect of game.effects) {
    const { kind, x, y, radius, life } = effect
    const color = {
      charge: '#ffbd5d',
      blast: '#ff682c',
      oil: '#393572',
      pull: '#8136d3',
      strike: '#ffd231',
      whirlwind: '#e3edff',
    }[kind]
    c.save()
    c.beginPath()
    c.arc(x, y, radius, 0, 2 * Math.PI)
    c.fillStyle = color + (kind === 'charge' ? '33' : '88')
    c.strokeStyle = color
    c.lineWidth = 3
    if (kind === 'charge') c.setLineDash([6, 5])
    c.fill()
    c.stroke()
    if (kind === 'charge') {
      c.fillStyle = '#342038'
      c.fillRect(x - 10, y - 7, 20, 14)
      c.fillStyle = life % 0.4 < 0.2 ? '#ff5050' : '#fff8cd'
      c.fillRect(x - 6, y - 3, 12, 6)
    } else if (kind === 'pull') {
      c.fillStyle = '#221438'
      c.beginPath()
      c.arc(x, y, 14, 0, Math.PI * 2)
      c.fill()
      c.strokeStyle = '#ffcaff'
      for (let i = 1; i < 5; i++) {
        c.beginPath()
        c.arc(x, y, 18 * i, i + life * 8, i + life * 8 + 4)
        c.stroke()
      }
    } else if (kind === 'whirlwind') {
      c.lineWidth = 5
      for (const start of [0, Math.PI]) {
        c.beginPath()
        c.arc(x, y, radius - 6, start + life * 15, start + life * 15 + 2)
        c.stroke()
      }
    } else if (kind === 'oil') {
      c.fillStyle = '#98e8eb'
      for (let i = 1; i <= 12; i++) {
        c.fillRect(x + Math.cos(i * 2) * radius * 0.72, y + Math.sin(i * 2) * radius * 0.65, 5, 3)
      }
    } else {
      c.fillStyle = '#fff19c'
      for (let i = 0; i < 16; i++) {
        c.fillRect(x + Math.cos(i) * radius * 0.7, y + Math.sin(i) * radius * 0.7, 7, 7)
      }
    }
    c.restore()
  }
}
const targetLabels: Record<Targeting, string> = {
  first: 'closest to the castle',
  last: 'furthest from the castle',
  strongest: 'most health and shield',
  weakest: 'least health and shield',
}
function show(id: string) {
  for (const screen of ['home', 'picker', 'battle']) el(screen).hidden = screen !== id
  window.scrollTo(0, 0)
}

class Battle extends Phaser.Scene {
  private run = new Game()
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
  private taps = new BoardTaps()
  private shield = new Shield()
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
    const note = el('saveNote')
    if (note.hasChildNodes() === failed) return
    const full = document.createElement('span')
    full.className = 'full'
    full.textContent = 'Saving is unavailable in this browser. Closing the page will lose this run.'
    // Short screens show one line. Screen readers still get the full text.
    const short = document.createElement('span')
    short.className = 'short'
    short.setAttribute('aria-hidden', 'true')
    short.textContent = 'Not saved: closing loses this run.'
    note.replaceChildren(...(failed ? [full, short] : []))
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
    // Small screens have room for the count only.
    const names = document.createElement('span')
    names.className = 'names'
    names.textContent = rewards.length ? '✦ ' + rewards.map(r => r.name).join(' · ') : ''
    const count = document.createElement('span')
    count.className = 'count'
    count.setAttribute('aria-hidden', 'true')
    count.textContent = '✦ ' + rewards.length
    inventory.querySelector('summary')!.replaceChildren(names, count)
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
      card.onclick = (event) => {
        if (!g.chooseReward(reward.id)) return
        this.uncover(event.timeStamp)
        this.loot.close()
        this.showRewards()
        this.select(this.selected, this.inspecting)
        this.pointer = undefined
      }
      return card
    }))
    this.closeRewardList()
    this.loot.showModal()
  }

  // Something over the battle has just closed, so the rest of a double tap must press nothing.
  private uncover(time: number) {
    this.shield.raise(time)
    this.taps.dismiss(time)
  }

  // On phones the open reward list floats over the controls. True if it did, and is now closed.
  private closeRewardList() {
    const inventory = el('inventory')
    const list = inventory.querySelector('div')!
    if (!inventory.hasAttribute('open') || getComputedStyle(list).position !== 'fixed') return false
    inventory.removeAttribute('open')
    return true
  }

  private setupShield() {
    // Capture phase, so that a swallowed click reaches no control.
    el('battle').addEventListener('click', (event) => {
      const target = event.target as Element
      // A player may need Pause at once.
      const exempt = !!target.closest('#pause')
      if (this.shield.blocks({ time: event.timeStamp, detail: event.detail, exempt })) {
        this.taps.dismiss(event.timeStamp)
      } else {
        // A tap outside the floating reward list only closes it, except that Pause also acts.
        if (!event.detail || el('inventory').contains(target) || !this.closeRewardList()) return
        this.uncover(event.timeStamp)
        if (exempt) return
      }
      event.preventDefault()
      event.stopPropagation()
    }, true)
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
        if (!this.paused && tower && tower.targeting !== mode && this.run.setTargeting(tower, mode)) this.select(tower.unit, tower)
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
      this.releaseHeights()
      el('details').scrollTop = 0
    }
    this.cancelSale()
    this.taps.cancel()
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
      write('upgradeLabel', next ? 'Upgrade · ' + next.cost + ' gold' : 'Max level')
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

  // An upgrade holds these so that the panel buttons stay put.
  private releaseHeights() {
    el('battle').style.minHeight = ''
    el('training').style.minHeight = ''
  }

  // Board units under a pointer, and CSS px per unit.
  private locate(p: Phaser.Input.Pointer) {
    const rect = this.game.canvas.getBoundingClientRect()
    const event = 'changedTouches' in p.event ? p.event.changedTouches[0] : p.event
    if (!event) return
    const scale = rect.width / 800
    return { point: { x: (event.clientX - rect.left) / scale, y: (event.clientY - rect.top) / scale }, scale }
  }

  private get tapContext() {
    return this.run.wave + ' ' + this.run.phase + ' ' + this.selected.id
  }

  // The ghost of a defender about to be placed, with its range.
  private drawGhost(x: number, y: number) {
    const c = this.surface
    const valid = this.run.canPlace(x, y, this.selected)
    c.beginPath()
    c.arc(x, y, this.run.effectiveStats(this.selected).range, 0, 2 * Math.PI)
    c.fillStyle = valid ? '#d8ffcd45' : '#ff504736'
    c.strokeStyle = valid ? '#edffcd' : '#b93638'
    c.lineWidth = 2
    c.fill()
    c.stroke()
    c.globalAlpha = 0.75
    sprite(c, figure(this.selected.id), x - 16, y - 20, 2)
    c.globalAlpha = 1
  }

  // On the board, where a small screen cannot push it out of view.
  private drawQuestion(x: number, y: number) {
    const c = this.surface
    // About 15 CSS px however small the board is.
    const size = Math.round(Math.max(22, 15 * 800 / (this.game.canvas.clientWidth || 800)))
    c.save()
    c.font = size + "px 'Jersey 10', monospace"
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    const text = 'Tap again to build here'
    const half = c.measureText(text).width / 2 + 8
    const left = Math.min(800 - half, Math.max(half, x))
    const middle = y > 80 ? y - 28 - size : y + 28 + size
    c.fillStyle = '#101422e6'
    c.fillRect(left - half, middle - size * 0.7, half * 2, size * 1.4)
    c.fillStyle = '#ffe488'
    c.fillText(text, left, middle)
    c.restore()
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
      // A double tap on the button that led here must not go on to press anything.
      this.uncover(performance.now())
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
    this.setupMaps()
    this.setupTargeting()
    this.setupSelling()
    this.setupShield()
    // Anything done outside the board drops a pending second tap.
    el('battle').addEventListener('pointerdown', (e) => {
      if (e.target !== this.game.canvas) this.taps.cancel()
    }, true)
    // The board is sized by the screen, so follow it through resizes and rotation.
    const resized = () => {
      this.releaseHeights()
      this.taps.cancel()
      this.scale.refresh()
    }
    new ResizeObserver(resized).observe(el('board'))
    window.addEventListener('resize', resized)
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
      if (e.key === 'Escape') {
        this.cancelSale()
        this.closeRewardList()
      }
      this.taps.cancel()
      if (el('battle').hidden || this.loot.open || e.altKey || e.ctrlKey || e.metaKey) return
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
      const at = this.locate(p)
      if (!at) return
      // Builds snap to a grid of 16 units.
      this.pointer = { x: Math.round(at.point.x / 16) * 16, y: Math.round(at.point.y / 16) * 16 }
      return at
    }
    this.input.on('pointermove', aim)
    this.input.on('gameout', () => (this.pointer = undefined))
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (el('battle').hidden || this.loot.open || !p.leftButtonDown()) return
      // Touches on the board make no click, so the reward list and the shield are handled here too.
      if (this.closeRewardList()) return this.uncover(p.event.timeStamp)
      if (this.paused || this.finished) return
      // Keeps the buttons' wait going. The board has its own rules in BoardTaps.
      this.shield.blocks({ time: p.event.timeStamp, detail: 1 })
      const at = aim(p)
      if (!at) return
      const action = this.taps.press<Tower>(
        { ...at, spot: this.pointer!, touch: p.wasTouch, time: p.event.timeStamp },
        {
          towers: this.run.towers,
          inspecting: !!this.inspecting,
          canBuild: ({ x, y }) => this.run.canPlace(x, y, this.selected),
          context: this.tapContext,
        },
      )
      if (p.wasTouch) this.pointer = undefined
      if (action.kind === 'select') this.select(action.tower.unit, action.tower)
      else if (action.kind === 'close') this.select(this.run.squad.find(unit => unit.id === this.selected.id)!)
      else if (action.kind === 'ask') {
        this.until = 0
        el('details').scrollTop = 0
      } else if (action.kind === 'build') {
        const ok = this.run.place(action.spot.x, action.spot.y, this.selected)
        this.notice = ok
          ? this.selected.name + ' deployed!'
          : this.run.gold < this.selected.cost
            ? 'Earn more gold by defeating slimes.'
            : 'Choose open ground away from the path and defenders.'
        this.until = this.time.now + 1500
        // The notice is at the top of the details, which may be scrolled.
        el('details').scrollTop = 0
      }
    })
    button('deploy').onclick = () => this.select(this.run.squad.find(unit => unit.id === this.selected.id)!)
    button('upgrade').onclick = (event) => {
      const tower = this.inspecting
      if (this.paused || !tower || tooSoon(this.upgradedAt, event.timeStamp)) return
      const focused = document.activeElement === button('upgrade')
      // Text below the buttons can get shorter. Holding the height stops the page from scrolling.
      el('battle').style.minHeight = el('battle').offsetHeight + 'px'
      // The same for a panel that scrolls on its own, as on phones.
      const details = el('details')
      if (details.scrollHeight > details.clientHeight) el('training').style.minHeight = el('training').offsetHeight + 'px'
      if (!this.run.upgrade(tower)) return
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
      this.taps.cancel()
    }
    button('reset').onclick = () => {
      if (
        this.finished ||
        (!this.run.wave && !this.run.towers.length) ||
        confirm('Restart and lose this run?')
      )
        choose()
      else this.uncover(performance.now())
    }
    button('again').onclick = (event) => {
      // This button covers the board, so the rest of a double tap must not build there.
      this.uncover(event.timeStamp)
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
    this.saver.begin(run)
    this.saveAt = 0
    this.showSaveWarning(false)
    el('location').textContent = '✦ ' + map.name
    el('board').setAttribute('aria-label', map.name + ' battlefield')
    // A request left over from the last run is dropped without a message.
    this.sale.cancel()
    this.taps = new BoardTaps()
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
        label.className = 'who'
        label.textContent = unit.name
        // Narrow screens show the first name only. The button keeps the full one as its label.
        const short = document.createElement('span')
        short.className = 'short'
        short.textContent = unit.name.split(' ')[0]
        // Very narrow buttons set a long first name slightly smaller.
        if (short.textContent.length > 7) short.classList.add('long')
        const price = document.createElement('b')
        price.textContent = String(unit.cost)
        const key = document.createElement('kbd')
        key.textContent = String(i + 1)
        item.append(icon, label, short, price, key)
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
    if (el('battle').hidden) return
    const g = this.run
    if (!this.paused && !this.finished) g.update(Math.min(delta, 100) / 1000, this.speed)
    if (this.sale.lapse(performance.now(), g.phase)) this.showCancelled()
    this.taps.lapse(performance.now(), this.tapContext)
    if (g.phase === 'reward' && !this.loot.open) this.offerRewards()
    // A new phase is saved at once, which also removes the save as soon as a run ends.
    if (g.phase !== this.savedPhase || performance.now() >= this.saveAt) this.saveRun()
    const c = this.surface
    c.drawImage(this.terrain, 0, 0, 800, 480)
    drawEffects(c, g)
    for (const t of g.towers) {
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
      sprite(c, figure(t.unit.id), t.x - 16, t.y - 20, 2)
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
      c.lineWidth = 3
      c.strokeStyle = s.color
      c.stroke()
    }
    const asked = this.taps.pending
    const ghost = asked ?? this.pointer
    if (ghost && !this.inspecting && !this.finished && !this.paused) {
      this.drawGhost(ghost.x, ghost.y)
      if (asked) this.drawQuestion(asked.x, asked.y)
    }
    const ready = g.phase === 'ready' || g.phase === 'reward'
    if (this.inspecting) {
      const next = upgradeFor(this.inspecting)
      const locked = this.paused || this.finished || this.loot.open
      button('sell').disabled = locked
      button('upgrade').disabled = locked || !next || g.gold < next.cost
      // A disabled button says why. Max level is already its whole label.
      write('upgradeWhy', !next ? ''
        : this.finished ? 'Run over'
        : this.paused ? 'Paused'
        : g.gold < next.cost ? 'Need ' + (next.cost - g.gold) + ' more gold' : '')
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
        : asked
          ? 'Tap again to build here.'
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
