export const SQUAD_SIZE = 6

type Roster = readonly { id: string; locked: boolean }[]

const unavailableMessage = 'A character is no longer available. Choose a replacement.'
const fullMessage = 'Squad full. Remove a character first.'
const lockedMessage = 'This character is locked.'
export const rosterTooSmallMessage = 'Not enough characters to start a run.'

export function validateSquad(ids: readonly string[], roster: Roster): string {
  const unlocked = new Set(roster.filter((character) => !character.locked).map(({ id }) => id))
  if (unlocked.size < SQUAD_SIZE) return rosterTooSmallMessage
  if (ids.some((id) => !roster.some((character) => character.id === id))) return unavailableMessage
  if (ids.some((id) => !unlocked.has(id))) return lockedMessage
  if (new Set(ids).size !== ids.length) return 'Choose six different characters.'
  if (ids.length > SQUAD_SIZE) return fullMessage
  if (ids.length < SQUAD_SIZE) {
    const missing = SQUAD_SIZE - ids.length
    return `Choose ${missing} more ${missing === 1 ? 'character' : 'characters'}.`
  }
  return ''
}

export class SquadSelection {
  private members: string[] = []
  private previous: string[] = []
  private started = false
  message = ''

  constructor(private readonly roster: Roster) {}

  get ids(): readonly string[] {
    return this.members
  }

  get count(): number {
    return this.members.length
  }

  get startIssue(): string {
    return validateSquad(this.members, this.roster)
  }

  open(previous?: readonly string[]) {
    if (previous) this.previous = [...previous]
    this.started = false
    this.message = ''
    this.members = [...this.previous]
    this.removeMissing()
  }

  toggle(id: string) {
    if (this.members.includes(id)) {
      this.members = this.members.filter((member) => member !== id)
      this.message = ''
      return
    }
    const character = this.roster.find((entry) => entry.id === id)
    if (!character) this.message = unavailableMessage
    else if (character.locked) this.message = lockedMessage
    else if (this.count === SQUAD_SIZE) this.message = fullMessage
    else {
      this.members = [...this.members, id]
      this.message = ''
    }
  }

  start(): string[] | undefined {
    if (this.started || this.removeMissing()) return
    this.message = this.startIssue
    if (this.message) return
    this.started = true
    this.previous = [...this.members]
    return [...this.previous]
  }

  private removeMissing(): boolean {
    const available = this.members.filter((id) => this.roster.some((character) => character.id === id))
    if (available.length === this.count) return false
    this.members = available
    this.message = unavailableMessage
    return true
  }
}
