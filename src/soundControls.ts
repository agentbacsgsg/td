import { GameAudio, defaultEffectsVolume, defaultMusicVolume } from './audio'

export const sound = new GameAudio()

export function setupSound() {
  const key = 'briarwatch-audio'
  const mixer = document.querySelector<HTMLDialogElement>('#mixer')!
  const music = document.querySelector<HTMLInputElement>('#musicVolume')!
  const effects = document.querySelector<HTMLInputElement>('#effectsVolume')!
  const mute = document.querySelector<HTMLButtonElement>('#muteAudio')!
  music.value = '0'
  effects.value = String(defaultEffectsVolume)
  let muted = false
  try {
    const saved = localStorage.getItem(key)
    muted = saved === 'off'
    if (saved === 'all') music.value = String(defaultMusicVolume)
    const levels = localStorage.getItem(key + '-levels')
    if (levels && /^\d{1,3},\d{1,3}$/.test(levels)) {
      const [bgm, sfx] = levels.split(',')
      music.value = bgm
      effects.value = sfx
    }
  } catch { /* Storage is optional for local files. */ }

  const controls = ['.picker-buttons', '#battle footer'].map(selector => {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'sound-mode'
    document.querySelector(selector)!.append(button)
    button.setAttribute('aria-haspopup', 'dialog')
    button.onclick = () => mixer.showModal()
    return button
  })

  function apply() {
    const mode = muted ? 'off' : music.valueAsNumber ? 'all' : 'effects'
    sound.setVolumes(music.valueAsNumber, effects.valueAsNumber)
    sound.setMode(mode)
    document.getElementById('musicLevel')!.textContent = music.value + '%'
    document.getElementById('effectsLevel')!.textContent = effects.value + '%'
    mute.textContent = muted ? 'Unmute' : 'Mute all'
    for (const button of controls) {
      button.textContent = muted ? 'Muted' : 'Audio'
      button.setAttribute('aria-label', muted ? 'Sound settings, muted' : 'Sound settings')
    }
    try {
      localStorage.setItem(key, mode)
      localStorage.setItem(key + '-levels', music.value + ',' + effects.value)
    } catch { /* Keep the session setting. */ }
  }
  apply()
  mute.onclick = () => {
    muted = !muted
    apply()
    sound.unlock()
    sound.play('select')
  }
  mixer.oninput = () => {
    muted = false
    apply()
    sound.unlock()
  }
  effects.onchange = () => sound.play('select')
  document.addEventListener('click', event => {
    sound.unlock()
    if (event.target instanceof Element && event.target.closest('.picker-card, .picker-slot, #lineup button, #routes button')) {
      sound.play('select')
    }
  }, true)
  document.addEventListener('keydown', () => sound.unlock(), { capture: true })
}
