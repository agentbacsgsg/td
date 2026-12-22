import { stats } from './roster'
import { portrait } from './art'
import { roster, type Character } from './roster'
import { rosterTooSmallMessage, SQUAD_SIZE, SquadSelection } from './squad'
import './picker.css'

function makeButton(className: string) {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = className
  button.tabIndex = -1
  return button
}

function bindGroup(group: HTMLElement, buttons: HTMLButtonElement[]) {
  group.addEventListener('focusin', (event) => {
    for (const button of buttons) button.tabIndex = button === event.target ? 0 : -1
  })
  group.addEventListener('keydown', (event) => {
    const index = buttons.indexOf(event.target as HTMLButtonElement)
    if (index === -1) return
    const columns = Number(getComputedStyle(group).getPropertyValue('--picker-columns'))
    const column = index % columns
    let next = index
    switch (event.key) {
      case 'ArrowLeft':
        if (column > 0) next--
        break
      case 'ArrowRight':
        if (column < columns - 1) next++
        break
      case 'ArrowUp':
        next -= columns
        break
      case 'ArrowDown':
        next += columns
        break
      default:
        return
    }
    event.preventDefault()
    buttons[next]?.focus()
  })
}

function guardTouchActivation(root: HTMLElement) {
  let origin: { x: number; y: number } | undefined
  let blocked = false

  root.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'touch' && !event.isPrimary) {
      blocked = true
      return
    }
    blocked = false
    origin = event.pointerType === 'touch' ? { x: event.clientX, y: event.clientY } : undefined
  })
  root.addEventListener('pointermove', (event) => {
    if (
      origin &&
      event.pointerType === 'touch' &&
      Math.hypot(event.clientX - origin.x, event.clientY - origin.y) > 8
    ) {
      blocked = true
    }
  })
  root.addEventListener('pointercancel', (event) => {
    if (event.pointerType === 'touch') blocked = true
  })
  root.addEventListener(
    'click',
    (event) => {
      if (blocked && event.detail > 0) {
        event.preventDefault()
        event.stopImmediatePropagation()
      }
    },
    { capture: true },
  )
}

export function setupPicker(
  root: HTMLElement,
  onStart: (ids: string[]) => void,
  onBack: () => void,
): (previous?: readonly string[]) => void {
  const selection = new SquadSelection(roster)
  const byId = new Map(roster.map((character) => [character.id, character]))
  root.classList.add('squad-picker')
  root.innerHTML = `
    <div class="picker-frame">
      <div class="picker-title"><h1>Choose your squad</h1><button type="button" id="mapChoice" aria-haspopup="dialog"></button></div>
      <div class="picker-roster-panel">
        <h2 id="picker-roster-title">Roster</h2>
        <div class="picker-roster-scroll">
          <div class="picker-roster" role="group" aria-labelledby="picker-roster-title"></div>
        </div>
      </div>
      <div class="picker-squad-panel">
        <div class="picker-squad-heading">
          <h2 id="picker-squad-title">Squad</h2>
          <span class="picker-count" role="status" aria-atomic="true"></span>
        </div>
        <div class="picker-slots" role="group" aria-labelledby="picker-squad-title"></div>
      </div>
      <div class="picker-details" aria-label="Character details" role="region">
        <canvas aria-hidden="true"></canvas>
        <div>
          <h2 class="picker-character"></h2>
          <div class="picker-role"></div>
          <div class="picker-stats"></div>
          <div class="picker-ability"></div>
        </div>
      </div>
      <div class="picker-actions">
        <div class="picker-message" role="status" aria-atomic="true"></div>
        <div class="picker-buttons">
          <button class="picker-start" type="button">Start run</button>
          <button class="picker-back" type="button">Back</button>
        </div>
      </div>
    </div>
  `
  const find = <T extends HTMLElement = HTMLElement>(selector: string) =>
    root.querySelector<T>(selector)!
  const cardsGroup = find('.picker-roster')
  const slotsGroup = find('.picker-slots')
  const count = find('.picker-count')
  const message = find('.picker-message')
  const start = find<HTMLButtonElement>('.picker-start')
  const detailsArt = find<HTMLCanvasElement>('.picker-details canvas')
  const detailsName = find('.picker-character')
  const detailsRole = find('.picker-role')
  const detailsStats = find('.picker-stats')
  const detailsAbility = find('.picker-ability')

  function showDetails(character: Character) {
    portrait(detailsArt, character.id)
    detailsName.textContent = character.name
    detailsRole.textContent = `${character.role} · ${character.cost} gold`
    detailsStats.textContent = stats(character)
    detailsAbility.textContent = (character.locked ? 'Locked · ' : '') + character.ability
  }

  const cards = roster.map((character) => {
    const card = makeButton('picker-card')
    const art = document.createElement('div')
    art.className = 'picker-portrait'
    art.setAttribute('aria-hidden', 'true')
    const canvas = document.createElement('canvas')
    portrait(canvas, character.id)
    const marker = document.createElement('span')
    marker.className = 'picker-marker'
    marker.textContent = character.locked ? 'Locked' : '✓'
    art.append(canvas, marker)
    const label = document.createElement('span')
    label.className = 'picker-card-name'
    label.textContent = character.name
    const cost = document.createElement('span')
    cost.className = 'picker-cost'
    cost.textContent = `${character.cost} gold`
    card.setAttribute(
      'aria-label',
      `${character.name}, ${character.cost} gold${character.locked ? ', locked' : ''}`,
    )
    card.append(art, label, cost)
    card.addEventListener('focus', () => showDetails(character))
    card.addEventListener('click', () => {
      card.focus({ preventScroll: true })
      showDetails(character)
      selection.toggle(character.id)
      render()
    })
    cardsGroup.append(card)
    return card
  })

  const slots = Array.from({ length: SQUAD_SIZE }, (_, index) => {
    const slot = makeButton('picker-slot')
    const canvas = document.createElement('canvas')
    canvas.setAttribute('aria-hidden', 'true')
    slot.append(canvas)
    slot.addEventListener('focus', () => {
      const character = byId.get(selection.ids[index])
      if (character) showDetails(character)
    })
    slot.addEventListener('click', () => {
      slot.focus({ preventScroll: true })
      const character = byId.get(selection.ids[index])
      if (!character) return
      showDetails(character)
      selection.toggle(character.id)
      render()
    })
    slotsGroup.append(slot)
    return { slot, canvas }
  })

  function render() {
    const countText = `${selection.count} of ${SQUAD_SIZE}`
    if (count.textContent !== countText) count.textContent = countText
    const startIssue = selection.startIssue
    const feedback = selection.message || (startIssue === rosterTooSmallMessage ? startIssue : '')
    if (message.textContent !== feedback) message.textContent = feedback
    start.setAttribute('aria-disabled', String(Boolean(startIssue)))
    cards.forEach((card, index) => {
      const character = roster[index]
      const selected = selection.ids.includes(character.id)
      card.setAttribute('aria-pressed', String(selected))
      card.toggleAttribute('data-locked', character.locked)
      card.toggleAttribute(
        'data-unavailable',
        character.locked || (!selected && selection.count === SQUAD_SIZE),
      )
    })
    slots.forEach(({ slot, canvas }, index) => {
      const character = byId.get(selection.ids[index])
      slot.toggleAttribute('data-filled', Boolean(character))
      slot.setAttribute(
        'aria-label',
        character ? `Slot ${index + 1}, remove ${character.name}` : `Slot ${index + 1}, empty`,
      )
      if (character && canvas.dataset.id !== character.id) {
        portrait(canvas, character.id)
        canvas.dataset.id = character.id
      }
    })
  }

  bindGroup(cardsGroup, cards)
  bindGroup(
    slotsGroup,
    slots.map(({ slot }) => slot),
  )
  guardTouchActivation(root)
  start.addEventListener('click', () => {
    const ids = selection.start()
    if (ids) onStart(ids)
    else render()
  })
  find('.picker-back').addEventListener('click', onBack)
  root.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      if (!event.repeat) onBack()
    }
    if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault()
  })

  return (previous) => {
    selection.open(previous)
    render()
    cards.forEach((card, index) => (card.tabIndex = index === 0 ? 0 : -1))
    slots.forEach(({ slot }, index) => (slot.tabIndex = index === 0 ? 0 : -1))
    find('.picker-roster-scroll').scrollTop = 0
    if (cards[0]) cards[0].focus({ preventScroll: true })
    else start.focus()
  }
}
