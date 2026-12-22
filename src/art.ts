import { path } from './simulation'

const colors: Record<string, string> = {
  k: '#242039',
  d: '#184447',
  g: '#25705a',
  m: '#43ab68',
  l: '#94d858',
  y: '#ffd45b',
  w: '#fff3bd',
  o: '#cf7733',
  r: '#d73f54',
  p: '#ff7880',
  b: '#835041',
  s: '#b6bad3',
  h: '#676384',
  v: '#9455db',
  a: '#db92ff',
}
export const hero = [
  '...........kyyk..',
  '......kkkkkyyk...',
  '....kkllmmkyk....',
  '...klmmggggkk....',
  '..klmgddddggk....',
  '..kmgkkbbkkggk.k.',
  '.kmgkoywwwokgk.ok',
  '.kgdkoykykykdk..o',
  '.kddkbwywyokdk..o',
  'kgggdkkookkdgk.ko',
  'kddmmllyllmgkkoko',
  '..kkgmybmgkoyk.ko',
  '..kmgmbbbgkkk..o.',
  '.kgdgmmymmgk..ok.',
  '.kkkbbkkbbkk.k...',
  '...kkkk.kkk......',
]
export const slime = [
  '...kkkkk...',
  '..kaaaavk..',
  '.kawvvvvvk.',
  'kavvvvvvvvk',
  'kvvkkvvkkvk',
  'kvvwkvvwkvk',
  'khvvvvvvvhk',
  '.khhhhhhhk.',
  '..kkkkkkk..',
]
const tree = [
  '.....d.....',
  '....dlg....',
  '....lmg....',
  '...dlmmg...',
  '..dlmmggd..',
  '...dmgdg...',
  '..dlmmggd..',
  '.dlmmggggd.',
  '..dmgdgdd..',
  '.dmmgggggd.',
  'dmgggggggdd',
  'dddgggdddd.',
  '....kbk....',
  '....kbk....',
]
const keep = [
  '........kyyyy..',
  '........krrr...',
  '........k......',
  '..kk....k...kk.',
  '.kprk..krk.kprk',
  'kprrrkkprrkkrrrk',
  'kkkkkkkkkkkkkkkk',
  '.kwskwsssskswsk.',
  '.kswkswhsskswsk.',
  '.kshkssssskshsk.',
  '.kwskhkkkhkswsk.',
  '.kswkkbbbkksswk.',
  '.kshkkbybkkshhk.',
  'kkkkkkkkkkkkkkkk',
]
const coin = ['..ooo..', '.oyyyo.', 'oywwyyo', 'oywoyyo', 'oyyyyyo', '.oyyyo.', '..ooo..']
const icons = {
  hero,
  coin,
  price: coin,
  heart: ['.rr..rr.', 'rpprrppr', 'rwwppppr', 'rppppppr', '.rppppr.', '..rppr..', '...rr...'],
  flag: ['srrrrrrr', 'spprrrr.', 'srrrrr..', 'srrrrrr.', 's.......', 's.......', 's.......'],
  crest: [
    '.......y.......',
    '......ywy......',
    '.....yywyy.....',
    '..yyyyywyyyyy..',
    '..ywggmlmmgoy..',
    '..ygggmymmgoy..',
    '..yggmywymgoy..',
    '..ygmywwwymoy..',
    '..yggmywymgoy..',
    '...ygdmygddy...',
    '...oydgmgdyo...',
    '....oygdgyo....',
    '.....oygyo.....',
    '......oyo......',
    '.......o.......',
  ],
}
type Ctx = CanvasRenderingContext2D
export function sprite(c: Ctx, rows: string[], x: number, y: number, size: number) {
  rows.forEach((row, j) =>
    [...row].forEach((key, i) => {
      if (key !== '.') {
        c.fillStyle = colors[key]
        c.fillRect(x + i * size, y + j * size, size, size)
      }
    }),
  )
}
export function drawIcons() {
  for (const [id, rows] of Object.entries(icons)) {
    const canvas = document.getElementById(id) as HTMLCanvasElement
    canvas.width = rows[0].length
    canvas.height = rows.length
    sprite(canvas.getContext('2d')!, rows, 0, 0, 1)
  }
}

export function landscape() {
  const canvas = document.createElement('canvas')
  canvas.width = 400
  canvas.height = 240
  const c = canvas.getContext('2d')!
  let seed = 19
  const rand = (n: number) => Math.floor(((seed = (seed * 16807) % 2147483647) / 2147483647) * n)
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  rect(0, 0, 400, 240, '#80bb58')
  for (let i = 0; i < 2600; i++) {
    const x = rand(400),
      y = rand(240)
    rect(x, y, rand(10) + 2, rand(5) + 1, ['#78b558', '#87c05a', '#8ec45e'][rand(3)])
    if (i % 4 === 0) {
      rect(x, y, 3, 1, '#589a50')
      rect(x + 1, y - 1, 1, 1, '#59984a')
      rect(x + 2, y - 2, 1, 2, i % 16 ? '#bbe66f' : '#fff4aa')
    }
  }
  // Layer squared soil edges, turf and a sunlit track.
  c.lineJoin = 'round'
  c.beginPath()
  path.forEach(({ x, y }) => c.lineTo(x / 2, y / 2))
  for (const [width, color] of [
    [31, '#6aa150'],
    [28, '#b59650'],
    [26, '#cb894b'],
    [23, '#edb768'],
    [19, '#f3c579'],
  ] as const) {
    c.lineWidth = width
    c.strokeStyle = color
    c.stroke()
  }
  for (let i = 0; i < 650; i++) {
    const j = rand(path.length - 1),
      a = path[j],
      b = path[j + 1],
      t = rand(100) / 100
    const offset = rand(23) - 11
    const x = Math.floor((a.x + (b.x - a.x) * t) / 2) + (a.x === b.x ? offset : 0)
    const y = Math.floor((a.y + (b.y - a.y) * t) / 2) + (a.y === b.y ? offset : 0)
    rect(x, y, rand(4) + 1, rand(2) + 1, rand(2) ? '#e8ad61' : '#ffdb8b')
  }
  for (const x of [14, 24, 34]) {
    for (let j = -4; j <= 4; j++) rect(x - Math.abs(j), 72 + j, 3, 1, '#ba663a')
  }
  function pine(x: number, y: number, size: number) {
    rect(x - 5 * size, y - 3 * size, 11 * size, 3 * size, '#508847')
    sprite(c, tree, x - 5 * size, y - 14 * size, size)
  }
  for (let x = -6; x < 410; x += 12 + rand(12)) {
    pine(x, 14 + rand(16), 2 + rand(2))
    pine(x, 237 + rand(16), 2 + rand(2))
  }
  for (const [x, y] of [
    [12, 42],
    [36, 34],
    [372, 49],
    [390, 67],
    [42, 192],
    [21, 199],
    [8, 167],
    [163, 93],
    [176, 100],
    [150, 103],
    [275, 166],
    [292, 173],
    [268, 180],
    [386, 212],
    [373, 220],
    [8, 123],
    [67, 215],
    [227, 218],
  ]) {
    pine(x, y, 2 + rand(2))
  }
  sprite(c, keep, 352, 120, 3)
  return canvas
}

// The party shares a base pose. Each outfit has its own hat, palette and weapon.
Object.assign(colors, { i: '#6ae1ed', u: '#347bca', n: '#293f93', f: '#ff9ac6', t: '#b85286' })
const outfits: Record<string, [string, string[], string[]]> = {
  B: [
    'wyork',
    ['......y', '.....yyo', '....oyyro', '...oyyyrrr', '..krrrppprrk'],
    ['..y', 'oyo', 'ryr', '.o', '.b', '.b', '.b', '.b', '.b', '.b'],
  ],
  C: [
    'wiunk',
    ['.......wk', '......wiuk', '.....wiiunk', '....wiuuiunk', '.kwwwwwwwwwwwk'],
    ['.i', 'iwi', '.i', '.s', '.s', '.s', '.s', '.s', '.s', '.s'],
  ],
  D: [
    'ylmgd',
    ['..kk......kk', '..kyk....kyk', '..kyyllllyyk', '..klmmmmmmmk', '..klgggggggk'],
    ['', '', '', '', 'o.o', 'obo', '.b', '.b'],
  ],
  E: [
    'wfavk',
    ['......w', '.....wyw', '...kkkkkkk', '..kwffffftk', '..kfaattttfk'],
    ['.w', 'www', '.w', '..v', '..a', '..a', '..v', '..v', '.v', 'v'],
  ],
  F: [
    'wyohk',
    ['..y........y', '..yy......yy', '..oyyyyyyyyo', '..kyywyywyyk', '..kooooooook'],
    ['..y', '.yw', 'yy', 'yyw', '.y', 'y', 'o', 'o', 'o'],
  ],
  G: [
    'wshnk',
    ['......rrr', '.....rpppr', '....ksssskk', '...kwssssshk', '..kwsshsshshk'],
    ['..w', '.ws', '.ws', '.ws', '.ws', '.ws', 'yyy', '.b', '.b'],
  ],
  H: [
    'wavnk',
    ['..k........k', '..vk......vk', '..kvvvvvvvvk', '..kvaawaavvk', '..knnvvvvnnk'],
    ['.v', 'vav', '.v', '.n', '.n', '.n', '.n', '.n', '.n'],
  ],
}
export function figure(id: string) {
  if (id === 'A') return hero
  const [palette, hat, weapon] = outfits[id]
  return hero.map((row, i) => {
    if (i < 5) return hat[i].padEnd(17, '.')
    const body = row.slice(0, 14).replace(/[wlmgd]/g, (key) => palette['wlmgd'.indexOf(key)])
    return body + (weapon[i - 5] ?? '').padEnd(3, '.')
  })
}
export function portrait(canvas: HTMLCanvasElement, id: string) {
  canvas.width = 17
  canvas.height = 16
  sprite(canvas.getContext('2d')!, figure(id), 0, 0, 1)
}
