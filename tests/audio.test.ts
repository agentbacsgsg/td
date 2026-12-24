import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { GameAudio } from '../src/audio'

class FakeSource {
  buffer?: { duration: number; clip: number }
  loop = false
  connect = vi.fn()
  disconnect = vi.fn()
  start = vi.fn()
  stop = vi.fn()
}

class FakeContext extends EventTarget {
  static current?: FakeContext
  state = 'suspended'
  currentTime = 0
  destination = {}
  sources: FakeSource[] = []
  gains: { gain: { value: number } }[] = []

  constructor() {
    super()
    FakeContext.current = this
  }

  async resume() {
    this.state = 'running'
    this.dispatchEvent(new Event('statechange'))
  }

  createGain() {
    const node = { gain: { value: 0 }, connect: vi.fn() }
    this.gains.push(node)
    return node
  }

  createBufferSource() {
    const source = new FakeSource()
    this.sources.push(source)
    return source
  }

  async decodeAudioData(bytes: ArrayBuffer) {
    return { duration: 24, clip: new Uint8Array(bytes)[0] }
  }
}

const clipNames = ['select', 'win', 'menu', 'battle', 'shot-A', 'shot-B', 'tick', 'blast']
const clips = Object.fromEntries(clipNames.map((name, index) => [
  `./audio-assets/${name}.mp3`,
  `data:audio/mpeg;base64,${btoa(String.fromCharCode(index + 1))}`,
]))
const flushPlayback = () => new Promise<void>((resolve) => setTimeout(resolve, 0))
let documentStub: EventTarget & { hidden: boolean }

beforeEach(() => {
  FakeContext.current = undefined
  documentStub = Object.assign(new EventTarget(), { hidden: false })
  vi.stubGlobal('document', documentStub)
  vi.stubGlobal('window', { AudioContext: FakeContext })
})

afterEach(() => vi.unstubAllGlobals())

test('the first gesture enables effects and music only plays in all mode', async () => {
  const audio = new GameAudio(clips)
  audio.play('select')
  expect(FakeContext.current).toBeUndefined()
  audio.unlock()
  audio.play('select')
  await flushPlayback()
  const context = FakeContext.current!
  expect(context.gains.map(({ gain }) => gain.value)).toEqual([0.55, 0.22])
  expect(context.sources.map((source) => source.buffer?.clip)).toEqual([1])
  audio.setMode('all')
  await flushPlayback()
  expect(context.sources[1]).toMatchObject({ loop: true, buffer: { clip: 3 } })
})

test('music and effects volumes work independently before and after audio unlocks', () => {
  const audio = new GameAudio(clips)
  audio.setVolumes(48, 71)
  audio.unlock()
  const context = FakeContext.current!
  expect(context.gains.map(({ gain }) => gain.value)).toEqual([0.71, 0.48])
  audio.setVolumes(-10, 110)
  expect(context.gains.map(({ gain }) => gain.value)).toEqual([1, 0])
})

test('music follows the scene and resumes from its pause position', async () => {
  const audio = new GameAudio(clips)
  audio.setMode('all')
  audio.unlock()
  await flushPlayback()
  const context = FakeContext.current!
  audio.setScene('battle')
  await flushPlayback()
  const [menu, battle] = context.sources
  expect(menu.stop).toHaveBeenCalledOnce()
  expect(battle.buffer?.clip).toBe(4)
  context.currentTime = 5
  audio.setScene('paused')
  expect(battle.stop).toHaveBeenCalledOnce()
  context.currentTime = 10
  audio.setScene('battle')
  await flushPlayback()
  expect(context.sources[2].start).toHaveBeenCalledWith(0, 5)
})

test('shot clips follow the defender and simultaneous fire is limited', async () => {
  const audio = new GameAudio(clips)
  audio.unlock()
  audio.setScene('battle')
  const context = FakeContext.current!
  audio.play('shot', 'A')
  audio.play('shot', 'B')
  await flushPlayback()
  expect(context.sources.map((source) => source.buffer?.clip)).toEqual([5])
  for (let i = 1; i <= 10; i += 1) {
    context.currentTime = i
    audio.play('shot', 'B')
    await flushPlayback()
  }
  expect(context.sources).toHaveLength(8)
  expect(context.sources[1].buffer?.clip).toBe(6)
})

test('C4 ticks and blasts bypass shot spacing and a blast displaces a shot when effects are full', async () => {
  const audio = new GameAudio(clips)
  audio.unlock()
  audio.setScene('battle')
  const context = FakeContext.current!
  audio.play('shot', 'A')
  audio.play('tick')
  audio.play('blast')
  await flushPlayback()
  expect(context.sources.map((source) => source.buffer?.clip)).toEqual([5, 7, 8])

  for (let i = 1; i <= 5; i += 1) {
    context.currentTime = i
    audio.play('shot', 'A')
    await flushPlayback()
  }
  expect(context.sources).toHaveLength(8)
  audio.play('blast')
  await flushPlayback()
  expect(context.sources[0].stop).toHaveBeenCalledOnce()
  expect(context.sources[8].buffer?.clip).toBe(8)
})

test('pausing drops pending combat effects even if play resumes before decoding finishes', async () => {
  const audio = new GameAudio(clips)
  audio.unlock()
  audio.setScene('battle')
  audio.play('shot', 'A')
  audio.play('tick')
  audio.play('blast')
  audio.play('select')
  audio.setScene('paused')
  audio.setScene('battle')
  await flushPlayback()
  const context = FakeContext.current!
  expect(context.sources.map((source) => source.buffer?.clip)).toEqual([1])
})

test('hiding the tab stops active audio and turning audio off cancels pending cues', async () => {
  const audio = new GameAudio(clips)
  audio.unlock()
  audio.play('select')
  await flushPlayback()
  const context = FakeContext.current!
  documentStub.hidden = true
  documentStub.dispatchEvent(new Event('visibilitychange'))
  expect(context.sources[0].stop).toHaveBeenCalledOnce()
  audio.play('select')
  await flushPlayback()
  expect(context.sources).toHaveLength(1)
  documentStub.hidden = false
  audio.play('win')
  audio.setMode('off')
  await flushPlayback()
  expect(context.sources).toHaveLength(1)
})

test('unavailable Web Audio does not prevent use of game controls', () => {
  vi.stubGlobal('window', {})
  const audio = new GameAudio(clips)
  expect(() => {
    audio.setMode('all')
    audio.unlock()
    audio.setScene('battle')
    audio.play('shot', 'A')
  }).not.toThrow()
})
