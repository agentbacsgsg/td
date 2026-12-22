export type Character = {
  id: string
  name: string
  role: string
  cost: number
  range: number
  damage: number
  interval: number
  locked: boolean
  ability: string
  color: string
  splash?: number
  slow?: number
  targets?: number
}

export const roster: Character[] = [
  {
    id: 'A',
    name: 'Rowan',
    role: 'Forest archer',
    cost: 45,
    range: 112,
    damage: 4,
    interval: 0.55,
    locked: false,
    ability: 'Steady single-target arrows.',
    color: '#fffad2',
  },
  {
    id: 'B',
    name: 'Ember',
    role: 'Fire mage',
    cost: 65,
    range: 98,
    damage: 6,
    interval: 1.2,
    locked: false,
    ability: 'Blasts all enemies within 80 px of impact.',
    color: '#ff9556',
    splash: 80,
  },
  {
    id: 'C',
    name: 'Fenn',
    role: 'Frost witch',
    cost: 40,
    range: 106,
    damage: 3,
    interval: 0.8,
    locked: false,
    ability: 'Slows a target by 40% for 1.5 seconds.',
    color: '#8bf5ff',
    slow: 0.4,
  },
  {
    id: 'D',
    name: 'Pip',
    role: 'Slinger',
    cost: 30,
    range: 76,
    damage: 2,
    interval: 0.36,
    locked: false,
    ability: 'Rapid short-range shots.',
    color: '#f5ff78',
  },
  {
    id: 'E',
    name: 'Aster',
    role: 'Star hunter',
    cost: 60,
    range: 172,
    damage: 12,
    interval: 1.55,
    locked: false,
    ability: 'Heavy long-range star bolts.',
    color: '#ffb4f4',
  },
  {
    id: 'F',
    name: 'Lux',
    role: 'Storm caller',
    cost: 55,
    range: 110,
    damage: 4,
    interval: 0.92,
    locked: false,
    ability: 'Strikes up to two targets at once.',
    color: '#ffe55f',
    targets: 2,
  },
  {
    id: 'G',
    name: 'Bram',
    role: 'Sword guard',
    cost: 35,
    range: 72,
    damage: 8,
    interval: 1,
    locked: false,
    ability: 'Heavy strikes close to the path.',
    color: '#e3edff',
  },
  {
    id: 'H',
    name: 'Nyx',
    role: 'Night oracle',
    cost: 75,
    range: 130,
    damage: 9,
    interval: 1,
    locked: true,
    ability: 'Locked',
    color: '#db92ff',
  },
]
export function member(id: string) {
  const unit = roster.find((c) => c.id === id)
  if (!unit) throw new Error('Unknown character')
  return unit
}
