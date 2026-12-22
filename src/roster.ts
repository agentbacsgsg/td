export type Character = {
  id: string
  name: string
  role: string
  type: 'Physical' | 'Magic'
  cost: number
  range: number
  damage: number
  interval: number
  locked: boolean
  ability: string
  color: string
}

export const roster: Character[] = [
  {
    id: 'A',
    name: 'Yusuf',
    role: 'Pistol ace',
    type: 'Physical',
    cost: 45,
    range: 112,
    damage: 5,
    interval: 0.7,
    locked: false,
    ability: 'Quick draw · Fires one-handed at a single enemy.',
    color: '#fffad2',
  },
  {
    id: 'B',
    name: 'Mohammad',
    role: 'Demolitionist',
    type: 'Physical',
    cost: 55,
    range: 115,
    damage: 14,
    interval: 3,
    locked: false,
    ability: 'C4 · Throws a charge ahead of a target. After 2s it hits all enemies within 90 px.',
    color: '#ff9556',
  },
  {
    id: 'C',
    name: 'Diddy',
    role: 'Oil thrower',
    type: 'Magic',
    cost: 40,
    range: 115,
    damage: 4,
    interval: 4,
    locked: false,
    ability:
      'Baby oil · Hits a 75 px area and leaves a slick for 3s. Enemies inside move 45% slower.',
    color: '#8bf5ff',
  },
  {
    id: 'D',
    name: 'Stephen Hawking',
    role: 'Gravity scholar',
    type: 'Magic',
    cost: 50,
    range: 120,
    damage: 6,
    interval: 3,
    locked: false,
    ability:
      'Singularity · Hits enemies within 110 px and pulls them back up to 70 px along the path toward the rearmost enemy hit.',
    color: '#da8aff',
  },
  {
    id: 'E',
    name: 'Capri',
    role: 'Fire mage',
    type: 'Magic',
    cost: 45,
    range: 125,
    damage: 5,
    interval: 1,
    locked: false,
    ability:
      'Ignite · Burns one enemy for 2 extra damage per second for 3s. Hits refresh the burn.',
    color: '#ff7238',
  },
  {
    id: 'F',
    name: 'Yip Kai-foon',
    role: 'Twin rifleman',
    type: 'Physical',
    cost: 60,
    range: 108,
    damage: 3,
    interval: 0.35,
    locked: false,
    ability: 'Twin AK-47s · Fires at up to 3 enemies per volley. Reloads for 2s after 6 volleys.',
    color: '#ffe55f',
  },
  {
    id: 'G',
    name: 'Derek',
    role: 'Dual swordsman',
    type: 'Physical',
    cost: 35,
    range: 72,
    damage: 8,
    interval: 1,
    locked: false,
    ability: 'Cross slash · Strikes one nearby enemy with both swords at once.',
    color: '#e3edff',
  },
  {
    id: 'H',
    name: 'Donald Trump',
    role: 'Air commander',
    type: 'Physical',
    cost: 90,
    range: 1000,
    damage: 25,
    interval: 30,
    locked: true,
    ability: 'Air strike · Hits every enemy. Tariff grants 1 extra gold per kill while deployed.',
    color: '#ffda88',
  },
]
export function member(id: string) {
  const unit = roster.find((c) => c.id === id)
  if (!unit) throw new Error('Unknown character')
  return unit
}
export function stats(c: Character) {
  return (
    c.damage +
    ' ' +
    c.type +
    ' · ' +
    (c.range >= 1000 ? 'Map-wide' : 'Range ' + c.range + ' px') +
    ' · Cooldown ' +
    c.interval +
    's'
  )
}
