import type { Game } from './simulation'
import { charge, clusterCharge } from './upgrades'
import { fuseBeat } from './fuse'

type Context = CanvasRenderingContext2D
type Area = Game['effects'][number]
const turn = Math.PI * 2

function ring(c: Context, r: number, color: string, width = 2, start = 0, length = turn) {
  c.beginPath()
  c.arc(0, 0, r, start, start + length)
  c.lineWidth = width
  c.strokeStyle = color
  c.stroke()
}

// Three overlapping rectangles give sparks, clouds and fireballs stepped edges.
function puff(c: Context, x: number, y: number, r: number, color: string) {
  x = Math.round(x)
  y = Math.round(y)
  r = Math.ceil(r)
  const half = Math.ceil(r / 2)
  c.fillStyle = color
  c.fillRect(x - r, y - half, r * 2, half * 2)
  c.fillRect(x - half, y - r, half * 2, r * 2)
  const mid = Math.round(r * 0.78)
  c.fillRect(x - mid, y - mid, mid * 2, mid * 2)
}

function drawCharge(c: Context, { radius, life, y }: Area) {
  const duration = radius === charge.radius ? charge.delay : clusterCharge.delay
  const hot = life <= 0.5
  const color = hot ? '#ff7654' : '#ffc658'
  c.setLineDash([6, 6])
  ring(c, radius, '#432039b0', 4)
  ring(c, radius, color)
  c.setLineDash([])
  ring(c, 20, '#261e38', 5)
  ring(c, 20, color, 3, -Math.PI / 2, turn * life / duration)
  // Lift the readout clear of the enemy walking into the blast center.
  c.fillStyle = '#432039'
  const above = y >= 50
  c.fillRect(-1, above ? -26 : 0, 3, 26)
  c.translate(0, above ? -37 : 37)
  c.fillStyle = '#211831'
  c.fillRect(-15, -11, 30, 22)
  for (const x of [-13, -4, 5]) {
    c.fillStyle = '#be423e'
    c.fillRect(x, -9, 8, 18)
    c.fillStyle = '#ff9563'
    c.fillRect(x + 1, -9, 2, 17)
  }
  c.fillStyle = '#1b1729'
  c.fillRect(-14, -7, 28, 14)
  c.fillStyle = hot ? '#ff9187' : '#ffed91'
  c.font = 'bold 12px monospace'
  c.textAlign = 'center'
  c.fillText((Math.ceil(life * 10 - 1e-8) / 10).toFixed(1), 0, 4)
  puff(c, 11, -10, 3, fuseBeat(life) % 2 ? '#ff3c50' : '#fffde2')
}

function explosion(c: Context, r: number, age: number) {
  const reach = Math.sqrt(age)
  c.globalAlpha = Math.min(1, (1 - age) * 3)
  ring(c, reach * r, '#ff793d', 7)
  ring(c, reach * r, '#fff4b3', 3)
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4
    const distance = r * reach * (0.3 + i % 4 * 0.13)
    const x = distance * Math.cos(a)
    const y = distance * Math.sin(a) - age * 12
    const size = r * (0.23 - age * 0.1)
    puff(c, x, y, size, age > 0.55 ? '#49384b' : '#a93833')
    puff(c, x, y - 4, size * 0.8, age > 0.7 ? '#816170' : '#ff6c26')
    puff(c, x, y - 4, size * (1 - age), '#ffda57')
  }
  puff(c, 0, 0, r * (1 - age) * 0.44, '#fffcd5')
  for (let i = 0; i < 28; i++) {
    const a = i * 2.4
    const d = r * reach * (0.7 + i % 5 * 0.1)
    puff(c, Math.cos(a) * d, Math.sin(a) * d + age * age * 16, 1 + i % 3, i % 2 ? '#ffe872' : '#622b36')
  }
}

export function drawEffects(c: Context, game: Game, reduced: boolean) {
  for (const effect of game.effects) {
    const { kind, radius, life, x, y } = effect
    c.save()
    c.translate(Math.round(x), Math.round(y))
    if (kind === 'charge') {
      drawCharge(c, effect)
    } else if (kind === 'blast' || kind === 'strike') {
      const strike = kind === 'strike'
      const age = reduced ? 0.45 : 1 - life / (strike ? 0.5 : 0.35)
      if (strike && age < 0.5) {
        c.fillStyle = '#ff983b99'
        c.fillRect(-6, -y, 12, y)
        c.fillStyle = '#fff4b3'
        c.fillRect(-2, -y, 4, y)
      }
      explosion(c, radius, age)
    } else if (kind === 'oil') {
      c.globalAlpha = Math.min(0.88, life * 3)
      puff(c, 0, 0, radius * 0.8, '#28213b')
      for (let i = 0; i < 17; i++) {
        const a = i * 2.4
        const dx = radius * Math.cos(a) * 0.7
        const dy = radius * Math.sin(a) * 0.7
        puff(c, dx, dy, radius * 0.26, '#28213b')
        puff(c, dx, dy, radius * 0.21, '#393572')
        const bubble = reduced ? 3 : 3 + Math.sin(life * 7 + i) * 2
        puff(c, dx, dy, bubble, '#7664af')
        puff(c, dx - 1, dy - 2, 1, '#9ef6ed')
      }
      ring(c, radius, '#9584c6')
    } else {
      const pull = kind === 'pull'
      const motion = reduced ? 0 : life * (pull ? 9 : 15)
      ring(c, radius, pull ? '#9450e9' : '#dbfaff')
      if (pull) {
        puff(c, 0, 0, 20, '#261433')
        ring(c, 19, '#ff9bf1', 4)
      }
      for (let i = 0; i < 5; i++) {
        const angle = i * 2.4 + motion
        const r = radius * (0.28 + i * 0.16)
        ring(c, r, pull ? '#7834cb' : '#5c8eba', 7, angle, 2.8)
        ring(c, r, pull ? '#f9c4ff' : '#ffffff', 3, angle, 2.5)
        puff(c, r * Math.cos(angle), r * Math.sin(angle), 4, '#fffbe2')
      }
    }
    c.restore()
  }
}

export function muzzle(c: Context, shot: Game['shots'][number]) {
  const { x, y, tx, ty, life, source } = shot
  c.save()
  c.translate(x, y)
  c.rotate(Math.atan2(ty - y, tx - x))
  const age = 1 - life / 0.12
  const rifle = source === 'F'
  for (const offset of rifle ? [-7, 7] : [0]) {
    const reach = (offset < 0 ? age : 1 - age) * 11
    c.fillStyle = '#ff8a31'
    c.fillRect(14, offset - 3, 8 + reach, 6)
    c.fillStyle = '#fff8b2'
    c.fillRect(15, offset - 1, 11 + reach, 2)
    c.fillRect(18, offset - 5, 3, 10)
    puff(c, -7 - age * 14, offset - age * 12, 2, '#ffc048')
  }
  c.restore()
}

// Leave an ember trail along the fire mage's shot, tapering back toward the staff.
export function flame(c: Context, shot: Game['shots'][number]) {
  const { x, y, tx, ty, life } = shot
  const angle = Math.atan2(ty - y, tx - x)
  const length = Math.hypot(tx - x, ty - y)
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  for (let i = 1; i <= 12; i++) {
    const t = i / 12
    const distance = length * t
    const wave = Math.sin(i * 1.3 + life * 48) * 4
    puff(c, distance, wave, 2 + t * 6, '#f54822')
    puff(c, distance, wave, 1 + t * 4, '#ffb634')
    puff(c, distance, wave * 3, 1, '#ffeb76')
  }
  puff(c, length, 0, 5, '#fff9ca')
  c.restore()
}
