import type { Game } from './simulation'

// Cosmetic motion has its own clock and never consumes the run's random numbers.
export function weather(c: CanvasRenderingContext2D, map: string, seconds: number) {
  const snow = map === 'frost'
  const embers = map === 'amber'
  for (let i = 0; i < (snow ? 64 : 30); i++) {
    const phase = seconds * (1 + i % 4 / 5) + i * 71
    const x = Math.floor((i * 149 + seconds * 11 + 25 * Math.sin(phase / 2) + 800) % 800)
    const drift = (i * 97 + seconds * (snow ? 24 : 8) * (1 + i % 5 / 6)) % 480
    const y = Math.floor(embers ? 480 - drift : drift)
    const size = 2 + i % 3
    c.globalAlpha = 0.55 + 0.35 * Math.sin(phase)
    if (snow) {
      c.fillStyle = '#ffffff'
      c.fillRect(x, y, size, size)
    } else if (embers) {
      c.fillStyle = '#ff712b'
      c.fillRect(x, y, 3, size + 3)
      c.fillStyle = '#ffed84'
      c.fillRect(x, y + size, 3, 3)
    } else {
      c.fillStyle = '#416231'
      c.fillRect(x, y + 2, size + 2, 2)
      c.fillStyle = i % 3 ? '#d8f66c' : '#ffcd54'
      c.fillRect(x + Math.round(Math.cos(phase) * 2), y, size + 1, 3)
    }
  }
  c.globalAlpha = 1
}

export function impact(c: CanvasRenderingContext2D, shot: Game['shots'][number]) {
  const { tx, ty, color, life } = shot
  const age = 1 - life / 0.12
  c.fillStyle = color
  for (let i = 0; i < 6; i++) {
    const angle = i * Math.PI / 3 + tx
    const distance = 4 + age * (i % 2 ? 15 : 10)
    const size = Math.ceil(4 - 3 * age)
    c.fillRect(Math.round(tx + Math.cos(angle) * distance), Math.round(ty + Math.sin(angle) * distance), size, size)
  }
  c.fillStyle = '#fffbe1'
  c.fillRect(tx - 5, ty - 1, 11, 3)
  c.fillRect(tx - 1, ty - 5, 3, 11)
}
