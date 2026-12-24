/// <reference types="vite/client" />

export type AudioMode = 'off' | 'effects' | 'all'
export const defaultMusicVolume = 22
export const defaultEffectsVolume = 55
type MusicScene = 'menu' | 'battle'
type AudioScene = MusicScene | 'paused'
type AudioCue = 'select' | 'deploy' | 'upgrade' | 'sell' | 'wave' | 'reward' | 'leak' | 'win' | 'lose' | 'shot' | 'tick' | 'blast'

const bundledClips = import.meta.glob<string>('./audio-assets/*.mp3', {
  eager: true,
  import: 'default',
  query: '?inline',
})
const maxEffects = 8
const shotSpacing = 0.065
const combatCues = new Set<AudioCue>(['shot', 'tick', 'blast'])

export class GameAudio {
  private mode: AudioMode = 'effects'
  private scene: AudioScene = 'menu'
  private musicScene: MusicScene = 'menu'
  private context?: AudioContext
  private resumeRequest?: Promise<void>
  private effectsGain?: GainNode
  private musicGain?: GainNode
  private musicVolume = defaultMusicVolume / 100
  private effectsVolume = defaultEffectsVolume / 100
  private readonly buffers = new Map<string, Promise<AudioBuffer | undefined>>()
  private readonly effects = new Map<AudioBufferSourceNode, AudioCue>()
  private readonly loadingEffects = new Set<string>()
  private nextShot = 0
  private effectGeneration = 0
  private combatGeneration = 0
  private music?: { source: AudioBufferSourceNode; start: number }
  private musicOffset = 0

  constructor(private readonly clips = bundledClips) {}

  unlock() {
    if (typeof window === 'undefined' || document.hidden || this.mode === 'off' || !Object.keys(this.clips).length) return
    if (!this.context) {
      const Context = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Context) return
      try {
        const context = new Context()
        this.effectsGain = context.createGain()
        this.effectsGain.gain.value = this.effectsVolume
        this.effectsGain.connect(context.destination)
        this.musicGain = context.createGain()
        this.musicGain.gain.value = this.musicVolume
        this.musicGain.connect(context.destination)
        this.context = context
        context.addEventListener('statechange', () => this.syncMusic())
        document.addEventListener('visibilitychange', () => {
          if (document.hidden) {
            this.stopEffects()
            this.syncMusic()
          } else {
            this.unlock()
          }
        })
      } catch {
        return
      }
    }
    if (this.context.state === 'running') {
      this.syncMusic()
    } else if (!this.resumeRequest) {
      this.resumeRequest = this.context.resume().catch(() => {}).finally(() => {
        this.resumeRequest = undefined
      })
    }
  }

  setMode(mode: AudioMode) {
    this.mode = mode
    if (mode === 'off') this.stopEffects()
    this.syncMusic()
  }

  setVolumes(music: number, effects: number) {
    if (Number.isFinite(music)) this.musicVolume = Math.max(0, Math.min(100, music)) / 100
    if (Number.isFinite(effects)) this.effectsVolume = Math.max(0, Math.min(100, effects)) / 100
    if (this.musicGain) this.musicGain.gain.value = this.musicVolume
    if (this.effectsGain) this.effectsGain.gain.value = this.effectsVolume
  }

  setScene(scene: AudioScene) {
    if (scene === this.scene) return
    if (this.scene === 'battle') this.stopEffects(true)
    this.scene = scene
    if (scene !== 'paused' && scene !== this.musicScene) {
      this.stopMusic()
      this.musicScene = scene
      this.musicOffset = 0
    }
    this.syncMusic()
  }

  play(cue: AudioCue, id?: string) {
    const context = this.context
    if (!context || this.mode === 'off' || document.hidden) return
    if (cue !== 'blast' && this.effects.size >= maxEffects) return
    const isCombat = combatCues.has(cue)
    if (isCombat && this.scene !== 'battle') return
    const isShot = cue === 'shot'
    if (isShot && (context.state !== 'running' || context.currentTime < this.nextShot)) return
    const name = isShot ? `shot-${id && /^[A-H]$/.test(id) ? id : 'A'}` : cue
    if (this.loadingEffects.has(name)) return
    if (isShot) this.nextShot = context.currentTime + shotSpacing
    const generation = this.effectGeneration
    const combatGeneration = this.combatGeneration
    this.loadingEffects.add(name)
    void Promise.all([this.load(name), this.resumeRequest]).then(([buffer]) => {
      this.loadingEffects.delete(name)
      if (!buffer || generation !== this.effectGeneration || document.hidden || context.state !== 'running') return
      if (isCombat && combatGeneration !== this.combatGeneration) return
      if (this.effects.size >= maxEffects) {
        if (cue !== 'blast') return
        const effects = [...this.effects]
        const displaced = effects.find(([, activeCue]) => activeCue === 'shot')
          ?? effects.find(([, activeCue]) => activeCue !== 'blast')
        if (!displaced) return
        const [source] = displaced
        this.effects.delete(source)
        source.stop()
      }
      const source = context.createBufferSource()
      source.buffer = buffer
      source.connect(this.effectsGain!)
      source.onended = () => {
        this.effects.delete(source)
        source.disconnect()
      }
      this.effects.set(source, cue)
      source.start()
    })
  }

  private load(name: string) {
    let buffer = this.buffers.get(name)
    if (!buffer) {
      const url = this.clips[`./audio-assets/${name}.mp3`]
      buffer = (async () => {
        try {
          if (!url?.startsWith('data:')) return
          const bytes = Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (char) => char.charCodeAt(0))
          return await this.context!.decodeAudioData(bytes.buffer)
        } catch {
          return undefined
        }
      })()
      this.buffers.set(name, buffer)
    }
    return buffer
  }

  private stopEffects(combatOnly = false) {
    if (combatOnly) this.combatGeneration += 1
    else this.effectGeneration += 1
    for (const [source, cue] of this.effects) {
      if (combatOnly && !combatCues.has(cue)) continue
      this.effects.delete(source)
      source.stop()
    }
  }

  private musicEnabled() {
    return this.mode === 'all' && this.scene !== 'paused' && this.context?.state === 'running' && !document.hidden
  }

  private syncMusic() {
    const context = this.context
    if (!context || !this.musicEnabled()) {
      this.stopMusic()
      return
    }
    if (this.music) return
    const scene = this.musicScene
    void this.load(scene).then((buffer) => {
      if (!buffer || this.music || scene !== this.musicScene || !this.musicEnabled()) return
      const source = context.createBufferSource()
      source.buffer = buffer
      source.loop = true
      source.connect(this.musicGain!)
      source.onended = () => source.disconnect()
      this.music = { source, start: context.currentTime - this.musicOffset }
      source.start(0, this.musicOffset)
    })
  }

  private stopMusic() {
    const music = this.music
    if (!music) return
    this.musicOffset = (this.context!.currentTime - music.start) % music.source.buffer!.duration
    music.source.stop()
    this.music = undefined
  }
}
