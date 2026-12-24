import { expect, test, vi } from 'vitest'
import { portrait } from '../src/art'
import { roster } from '../src/roster'

test('every defender has a distinct cached 34 by 32 portrait with valid colors', () => {
  const designs = new Set<string>()
  const context = {
    fillStyle: '',
    fillRect: vi.fn((x: number, y: number) => {
      if (!/^#[a-f0-9]{6}$/i.test(context.fillStyle) || x >= 34 || y >= 32) {
        throw Error('Invalid defender pixel')
      }
    }),
  }
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => context }) })
  try {
    for (const unit of roster) {
      context.fillRect.mockClear()
      const canvas = { getContext: () => ({ drawImage: vi.fn() }) } as unknown as HTMLCanvasElement
      portrait(canvas, unit.id)
      expect([canvas.width, canvas.height]).toEqual([34, 32])
      designs.add(JSON.stringify(context.fillRect.mock.calls))
      context.fillRect.mockClear()
      portrait(canvas, unit.id)
      expect(context.fillRect).not.toHaveBeenCalled()
    }
    expect(designs.size).toBe(roster.length)
  } finally {
    vi.unstubAllGlobals()
    vi.resetModules()
  }
})
