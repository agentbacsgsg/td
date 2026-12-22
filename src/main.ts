import Phaser from 'phaser'
import { Game, WAVES } from './simulation'
import { drawIcons, landscape, figure, portrait, slime, sprite } from './art'
import './style.css'

const el = (id: string) => document.getElementById(id)!
const button = (id: string) => el(id) as HTMLButtonElement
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
function show(id: string) {
  for (const screen of ['home', 'picker', 'battle']) el(screen).hidden = screen !== id
  window.scrollTo(0, 0)
}

class Battle extends Phaser.Scene {
  private run = new Game()
  private speed = 1
  private paused = false
  private pointer?: { x: number; y: number }
  private terrain = landscape()
  private surface!: CanvasRenderingContext2D
  private notice = ''
  private until = 0

  private selected!: Character
  private select(unit: Character) {
    this.selected = unit
    this.until = 0
    portrait(el('hero') as HTMLCanvasElement, unit.id)
    el('cost').textContent = String(unit.cost)
    el('name').textContent = unit.name
    el('role').textContent = unit.role
    el('stats').textContent = stats(unit)
    el('ability').textContent = unit.ability
    for (const item of el('lineup').querySelectorAll('button')) {
      item.setAttribute('aria-pressed', String(item.dataset.id === unit.id))
    }
  }

  create() {
    const cover = el('cover') as HTMLCanvasElement
    cover.getContext('2d')!.drawImage(this.terrain, 0, 0)
    const open = setupPicker(
      el('picker'),
      (ids) => {
        this.resetRun(ids)
        show('battle')
        this.scale.refresh()
        el('start').focus({ preventScroll: true })
      },
      () => {
        show('home')
        button('choose').focus()
      },
    )
    const choose = () => {
      show('picker')
      open()
    }
    button('choose').onclick = choose
    choose()
    window.addEventListener('keydown', (e) => {
      if (el('battle').hidden || e.altKey || e.ctrlKey || e.metaKey) return
      const unit = this.run.squad[Number(e.key) - 1]
      if (unit) this.select(unit)
    })

    const texture = this.textures.createCanvas('board', 800, 480)!
    this.surface = texture.context
    this.surface.imageSmoothingEnabled = false
    this.add.image(0, 0, 'board').setOrigin(0)
    const aim = (p: Phaser.Input.Pointer) => {
      this.pointer = { x: Math.round(p.x / 16) * 16, y: Math.round(p.y / 16) * 16 }
    }
    this.input.on('pointermove', aim)
    this.input.on('gameout', () => (this.pointer = undefined))
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (el('battle').hidden || this.paused || this.finished || !p.leftButtonDown()) return
      aim(p)
      const { x, y } = this.pointer!
      const ok = this.run.place(x, y, this.selected)
      this.notice = ok
        ? this.selected.name + ' deployed!'
        : this.run.gold < this.selected.cost
          ? 'Earn more gold by defeating slimes.'
          : 'Choose open grass away from the path and defenders.'
      this.until = this.time.now + 1500
      if (!p.wasTouch) return
      this.pointer = undefined
    })
    button('start').onclick = () => {
      this.until = 0
      if (!this.paused) this.run.startWave()
    }
    button('speed').onclick = () => (this.speed = 3 - this.speed)
    button('pause').onclick = () => (this.paused = !this.paused)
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
  }

  private resetRun(ids: string[]) {
    this.run = new Game(ids)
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
    if (el('battle').hidden) return
    const g = this.run
    if (!this.paused && !this.finished) g.update(Math.min(delta, 100) / 1000, this.speed)
    const c = this.surface
    c.drawImage(this.terrain, 0, 0, 800, 480)
    drawEffects(c, g)
    for (const t of g.towers) {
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
      sprite(c, slime, x - 11, y - 11 - Math.round(Math.abs(Math.sin((x + y) / 14)) * 4), 2)
      if (e.burn > 0) {
        c.fillStyle = '#ff592d'
        c.fillRect(x - 5, y - 31, 10, 10)
        c.fillStyle = '#ffe158'
        c.fillRect(x - 2, y - 34, 4, 11)
      }
      c.fillStyle = '#322339'
      c.fillRect(x - 12, y - 22, 24, 5)
      c.fillStyle = e.duration > 0 ? '#98fcff' : '#f66'
      c.fillRect(x - 11, y - 21, Math.ceil((22 * e.hp) / e.maxHp), 3)
    }
    for (const s of g.shots) {
      c.beginPath()
      c.moveTo(s.x, s.y)
      c.lineTo(s.tx, s.ty)
      c.lineWidth = 3
      c.strokeStyle = s.color
      c.stroke()
    }
    if (this.pointer && !this.finished && !this.paused) {
      const { x, y } = this.pointer
      const valid = g.canPlace(x, y, this.selected)
      c.beginPath()
      c.arc(x, y, this.selected.range, 0, 2 * Math.PI)
      c.fillStyle = valid ? '#d8ffcd45' : '#ff504736'
      c.strokeStyle = valid ? '#edffcd' : '#b93638'
      c.lineWidth = 2
      c.fill()
      c.stroke()
      c.globalAlpha = 0.75
      sprite(c, figure(this.selected.id), x - 16, y - 20, 2)
      c.globalAlpha = 1
    }
    const write = (id: string, value: string | number) => {
      if (el(id).textContent !== String(value)) el(id).textContent = String(value)
    }
    const ready = g.phase === 'ready'
    write('wave', (ready ? g.wave + 1 : g.wave) + ' / ' + WAVES)
    write('buff', (ready ? 'Up next · ' : '') + g.buff)
    write('buffInfo', modifiers[g.buff])
    write('gold', g.gold)
    write('lives', g.lives)
    write('speed', this.speed + '×')
    write('pause', this.paused ? 'Resume' : 'Pause')
    button('pause').disabled = this.finished || !g.wave
    button('start').disabled = !ready || this.paused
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
    write(
      'hint',
      this.finished
        ? 'The battle has ended.'
        : time < this.until
          ? this.notice
          : g.gold < this.selected.cost
            ? 'Defeat slimes to earn gold for more defenders.'
            : 'Tap grass to deploy.',
    )
    el('overlay').hidden = !this.paused && !this.finished
    write('message', this.paused ? 'Paused' : g.phase === 'won' ? 'Victory!' : 'Defeat')
    write('again', this.paused ? 'Resume' : 'Play again')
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
