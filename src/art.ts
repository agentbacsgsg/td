import { maps } from './maps'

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

const spire = [
  '....yy.....',
  '...ywwy....',
  '...ywyyo...',
  '..ywyooo...',
  '..oyyobbo..',
  '..oyyobbo..',
  '.oyyooobb..',
  '.oyooooobo.',
  '.obbbbbbbo.',
  '.oyooyobbo.',
  'oyyooyobbo.',
  'oooobbbbbbo',
  'bbbbbbbbbbk',
  '.kkkkkkkkk.',
]

export function landscape(map = maps[0]) {
  const { path } = map
  const frost = map.id === 'frost'
  const amber = map.id === 'amber'
  const grass = frost ? ['#aedfe6', '#c4edf0', '#dbf6f1', '#94c8dc']
    : amber ? ['#cc7750', '#dd865b', '#ea9965', '#bb654e']
    : ['#80bb58', '#78b558', '#87c05a', '#8ec45e']
  const road = frost ? ['#84bacf', '#f1ffff', '#516a99', '#748ebe', '#85a4d4']
    : amber ? ['#9d4c45', '#6c3940', '#ac5541', '#f1b950', '#ffd477']
    : ['#6aa150', '#b59650', '#cb894b', '#edb768', '#f3c579']
  const foliage = frost ? tree.map(row => row.replaceAll('l', 'w').replaceAll('m', 'i')
    .replaceAll('g', 'u').replaceAll('d', 'n')) : amber ? spire : tree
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
  rect(0, 0, 400, 240, grass[0])
  for (let i = 0; i < 2600; i++) {
    const x = rand(400),
      y = rand(240)
    rect(x, y, rand(10) + 2, rand(5) + 1, grass[1 + rand(3)])
    if (i % 4 === 0) {
      rect(x, y, 3, 1, grass[3])
      rect(x + 1, y - 1, 1, 1, grass[1])
      rect(x + 2, y - 2, 1, 2, i % 16 ? grass[2] : '#fff4aa')
    }
  }
  // Layer squared soil edges, turf and a sunlit track.
  c.lineJoin = 'round'
  c.beginPath()
  path.forEach(({ x, y }) => c.lineTo(x / 2, y / 2))
  for (const [index, width] of [31, 28, 26, 23, 19].entries()) {
    c.lineWidth = width
    c.strokeStyle = road[index]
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
    rect(x, y, rand(4) + 1, rand(2) + 1, rand(2) ? road[3] : frost ? '#adc7f1' : '#ffdc91')
  }
  for (const x of [14, 24, 34]) {
    for (let j = -4; j <= 4; j++) rect(x - Math.abs(j), path[0].y / 2 + j, 3, 1, frost ? '#384c8e' : '#ba663a')
  }
  function pine(x: number, y: number, size: number) {
    // Keep the tops of tall scenery off the route on every map.
    if (path.slice(1).some((end, i) => {
      const start = path[i]
      const padding = 16 + size * 5
      return x >= Math.min(start.x, end.x) / 2 - padding &&
        x <= Math.max(start.x, end.x) / 2 + padding &&
        y >= Math.min(start.y, end.y) / 2 - 16 &&
        y <= Math.max(start.y, end.y) / 2 + 16 + 14 * size
    })) return
    rect(x - 5 * size, y - 3 * size, 11 * size, 3 * size, frost ? '#7ca8c1' : amber ? '#934742' : '#508847')
    sprite(c, foliage, x - 5 * size, y - 14 * size, size)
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
  sprite(c, keep, 352, path[path.length - 1].y / 2 - 32, 3)
  return canvas
}

// Dots are transparent. Rows share the palette used for map tiles.
Object.assign(colors, { i: '#6ae1ed', u: '#347bca', n: '#293f93', f: '#ff9ac6', t: '#b85286' })
Object.assign(colors, {
  z: '#fffefd', e: '#ffd19a', c: '#ef9265', j: '#9d4e48', q: '#453458',
  x: '#9caad2', L: '#c6fcff', R: '#96294d', T: '#ff9634', M: '#45b3b0',
})
const defenders: Record<string, string[]> = {
  A: [
    '.......kkkk........kkkk...........',
    '.....kkkkkkkk....kkkkkkkk.........',
    '.....kkpppppkkkkkkkLLLLkk.........',
    '....kkRRrrRRkkkkkkxxsssskkk.......',
    '....kkpprrkkkLLzzLwwszssLkk.......',
    '....kkppRkkkxxzLLwwLLxxxsskk......',
    '....kkppkkkLsxxxxxxxhxxssskk......',
    '...kkkRRkkxhqqkkxxxxqqqqxxkk......',
    '...kppkkkkxjceeeeeewweecjjkk......',
    '..kkRRkkkkhcekkkeeeeekkkbbkk......',
    '..kkkk..kkhcezkkeeeewzkkwwkk......',
    '...kk...kkkcekkkeeweckkkTTkk......',
    '........kkkcppeeeeceeeppyTkk......',
    '........kkkjccceejjjecccokkk......',
    '........kkkpbjccccccccjkkkkkLLkkk.',
    '.......kkkRuuuookkooookkkkLLLLLkkk',
    '.......kkpriuuiiwwwwiiikkshhhhskkk',
    '......kkRRuuuuiiwwwwuunkbbkkkkkkk.',
    '......kknnuuuuwwwwwwwuekkqkwkkk...',
    '.......kknnnnnuywwwwyucckkkkk.....',
    '.......kkknnwuiioyyouukkk.........',
    '........kknnnTnnnwokuukk..........',
    '........kknnnnxxxxxxuukk..........',
    '........kkknnhnqqqqqhnkk..........',
    '........kkkkxnnnnnnhxxkk..........',
    '.........kkkqqnnnnnnqqkkk.........',
    '..........kkLhxxkkkkLhxkk.........',
    '..........kkssqkkkkksssqkkk.......',
    '.........kLLsskkkkkkssLLLLk.......',
    '........kkxxxkkkkkkkkxxxxxkk......',
    '........kkkkkkkkkkkkkkkkkkkk......',
    '.........kkkkkkkkkkkkkkkkkk.......',
  ],
  B: [
    '...........kkkkkkkkkk.............',
    '.........kkkkkkkkkkkkkk...........',
    '.........kkTwwwwwwwwwkk...........',
    '.......kkkoyyzzwyoyyyykkk.........',
    '.......kkTowzzwwyoyyyywkk.........',
    '.....kkkooyywwwyyoyyyyyykkk.......',
    '.....kTTooyyyyyyowyyyyyyTTk.......',
    '....kkooooTTTTTTTTTTTTTTookk......',
    '....kkkkkkkkkkkkkkkkkkkkkkkk......',
    '.....kkkkkkkkkkkkkkkkkkkkkkk......',
    '.....kkkjkkkkkkkkkkkkkkkkjkk......',
    '......kkbkLLiiiikkLLiiikkbkk......',
    '......kkTkiiuunkkkiiuunkkTkk......',
    '......kkookuunnkeckuunnkook.......',
    '......kkjjjkkkkcecckkkkjkkk.......',
    '.......kkbbbboTTTTTTobbbk.....y...',
    '........kkbbjjjjjjjjjjkkk....wrkk.',
    '........kkbbbbbbbbbbbbkk...kkkkkkk',
    '.......kkxTTwwkkkkwwTTxxppkkksskkk',
    '......kkhhooTkkkkkkToohhRRkrprrkkk',
    '......kkhhookkkwwkkkoohhwwkRyyRkkk',
    '......kkqqookkTTTTkkooqqTTkrorRkk.',
    '......kkwwooxxxxxxxxookk..kRRRRkk.',
    '.......kkToohhhhhhqqokkk...kkkk...',
    '.......kkkkkhhhhhhkkkkkk..........',
    '........kkkkhhhhqkkkkkkk..........',
    '........kkkxhhhhkkxxxkkk..........',
    '........kkqqqqqkkkqqqqkkk.........',
    '........kkjjjjkkkkkkjjjjk.........',
    '........kkkbbkkkkkkkkbbbkk........',
    '........kkkkkkkkkkkkkkkkkk........',
    '.........kkkkkkkkkkkkkkkk.........',
  ],
  C: [
    '...........kkkkkkkkkk.............',
    '.........kkkkkkkkkkkkkk...........',
    '.......kkkkfpppppppptkk...........',
    '.....kkkkkfpppppppptttkkk.........',
    '.....kkffffpppptttttttttk.........',
    '....kkffffppptttttttttttkkk.......',
    '....kkttttttttkkkkkkkkkkkkk.......',
    '...kkkktttttttkkkkkkkkkkkkkk......',
    '...kiikkkkjjjjjjTTTTTTTTjjkk......',
    '..kkiikkkkkbbbbboooooooobbkk......',
    '..kkiikkkkkkkkkkkkkkkkkkkkkk......',
    '..kkiikkiLhhhhkkkiLhhhhkkkkk......',
    '..kkiikkniLqqqkckniLqqqkTTkk......',
    '...kiikkknnqqkcccknnqqkkookk......',
    '...kkkkkjkkkkjcccjkkkkTTojkk...kk.',
    '.....kkkbbbooooTTTToooobbkk...kkkk',
    '........kkjoooTTTTTTooojkkk...rpkp',
    '........kkbboooooooooobkk.....hskp',
    '.......kkiiiywwwwwiiyikkk....kLwkw',
    '.....kkkuuuuyywwyywynnkk...kkLwwik',
    '.....kkiuuuuyyyywyyuiiiiwwkkkikqik',
    '....kkiinnuuuTToyouuiiiiTTkkkikkik',
    '....kkwwkkuuiiiiwiuuiikk..kkkikkuk',
    '.....kTTkknnnnnnnnnnnnkk...kkiuunk',
    '.....kkkkkLLLLLLLLLLLLkk...kkkkkkk',
    '.......kkkxxxxxxxxxxxxkk.....kkkk.',
    '........kkiinnkkkknniikk..........',
    '........kkuuunkkkknuuukk..........',
    '.......kiiuuiikkkkiiuuiiiik.......',
    '......kkiinnnkkkkkknnniiikkk......',
    '......kkkkkkkkkkkkkkkkkkkkkk......',
    '.......kkkkkkkkkkkkkkkkkkkk.......',
  ],
  D: [
    '.........kkkkkkkkkkkk.............',
    '.......kkkkkkkkkkkkkkkk...........',
    '.......kkaaaaaaaaaaaakk...........',
    '.....kkkvvaaaaaazaaaatkkk.........',
    '.....kkavvaaaffLwLaaaaakk.........',
    '....kkttvvvaffLiviLaaavvkk........',
    '....kkaavvaaaaaLiLaaaavvkk........',
    '....kkaavvttttaaLattttttkk........',
    '....kkaavvvjceeeeeewweeckk........',
    '....kkvvtbbcekkkeeeeekkkkk....L...',
    '....kkvvvjbcezkkeeeewzkkkk...LiL..',
    '....kkvvbbocekkkeeweckkkkk..Livai.',
    '....kkvvbbocppeeeeceeeppkk.LivzviL',
    '....kkktvbojccceejjjeccck...iaavii',
    '....kkkkaakkbjccccccccjk.....ivii.',
    '...kkkkkttkkkkooTTooookk......Li..',
    '...kxxkkkkaaaaiiwwaaaawkkkkkkkyi..',
    '...kqqkkkkttvvviiwttttvTkkkkkko...',
    '...kkkkLLkkkvvaiiiiiivaakkkkkk....',
    '....kkssxxkkktvvviiiiitkkkkkk.....',
    '....kkssxxLkkkvvaaaakkkkkk........',
    '....kkxhqqhxkkttttttkkkkkk........',
    '....kkxxkkxxkkwwwwwwLLLLLkk.......',
    '....kkxLLxxqkkTTTTTTxxxxxxkk......',
    '....kxhkqqhxkkxxxxxxkkkkxxkk......',
    '.....xqkkkqhkkkqqqqkkkkkqqkkk.....',
    '.....hqkskqhkkkkkkkkkkkkLLkkk.....',
    '.....hqkkkqhkkkkkkkkkkkkxxkkkk....',
    '......hqqqhkk........kkkxxxxkk....',
    '.......hhhk............kkqqqk.....',
    '.......................kkkkkk.....',
    '.........................kk.......',
  ],
  E: [
    '..............ww..................',
    '.............yyw..................',
    '.............wwwy...ww............',
    '............yywyyo.yTT............',
    '.........wTTywyTyrwwyp............',
    '........ToooTyTyrRoTrr............',
    '.......kTToppTroRoTTrrk...........',
    '......kkorrrrorRooorRRkkk.........',
    '......kkpprrrrrjjjppjjjkk.........',
    '......kkrrRRRRbbbbrrbbbbkkk.......',
    '......kkrrrjTTwwwwrrpppbjkk.......',
    '.....kkkrrjceeeeeewweecRbbkk...y..',
    '.....kkprrcekkkeeeeekkkkbbkk..yy..',
    '....kkrrRRcezkkeeeewzkkkbbk...yTo.',
    '....kkrrkkcekkkeeweckkkTkkk..oyTro',
    '.....kRRkkcppeeeeceeeppokk..rywwyr',
    '.....kkkkkjccceejjjeccckkk..rywwTr',
    '......kkkkkbjccccccccjkkkk...rTyR.',
    '......kkkpppoooooowwwwpkkk...kyyk.',
    '.....kkkrrRooooooooTTrrrkkk...ok..',
    '.....kkprrTTyowwooTTyprrwwkkTTbk..',
    '....kkRRRRooooyTooyoRRRRTTkkoobb..',
    '....kkwwkkpppoTwywppkkkkkkk...bb..',
    '.....kTTkkrrrroyrorrkkkkk.....bb..',
    '......kkkprrrrooyTrrpkkk......bb..',
    '......kkrrRRRorooroRrrkk......bb..',
    '.....kpprrrTTroppoTTrrppk.....bb..',
    '....kkRRRRooooRRRRooRRRRkk....bb..',
    '....kkkkkkkkkkkkkkkkkkkkkk....bb..',
    '.....kkkkkkkkkkkkkkkkkkkk.....bb..',
    '.......kkkkkkkk..kkkkkkkk.........',
    '.........kkkk......kkkk...........',
  ],
  F: [
    '...........kkkkkkkkkk.............',
    '.........kkkkkkkkkkkkkk...........',
    '.........kkxLLxxxxxxxkk...........',
    '.......kkkhhxxqqqqqqhhkkk.........',
    '.......kkxhhkkkkkkkkhhxkk.........',
    '......kkqqqqkkkkkkkkqqqqkkk.......',
    '......kkppppppppwrrrppppkkk.......',
    '......kkkRRRrrrryrrrRRRRkkkk......',
    '......kkkkjjRRRRRRRRwwwwjkkk......',
    '.kkk..kkkkjceeeeeewweecybbkk.kkk..',
    '.kxk..kkkjcekkkeeeeekkkyTTkk.kxk..',
    'kkhk..kkbbcezkkeeeewzkkoookk.khkkk',
    'xksk..kkbbcekkkeeweckkkTookk.kskxx',
    'kkhkk..kkbcppeeeeceeeppookk.kkhkkq',
    'kxshk..kkkjccceejjjecccjkkk.kxshkk',
    'kxhqk...kkkbjccccccccjbkk...kxhqkk',
    'kbobk...kkkkjjjjjjjjkkkk....kbobkx',
    'kbohkk..kkkkbbbbbbbbkkkk...kkbohkh',
    'kxhqkkkkxxMMMMwwwwMMMMxxkkkkkxhqkk',
    'kqhqqkkkqqgggggTTgggggqqkkkkkqhqqk',
    'kkkkbkwwkkggddMMMMddggkkwwxxxkkkbk',
    '.kkkokTTkkggddggggddggkkTTqqqbbkok',
    '.kkkbkkkkkggwwggggwwggkkkkkkjjkkbk',
    '...kkbkkkkggTTggggTTggkkkkkkbbkkk.',
    '...kkk..kkddddddddddddkkk..kkkk...',
    '........kkddddddddddddkk..........',
    '........kkMdddkkkkdddMkk..........',
    '.......kkkggdkkkkkddggkkk.........',
    '.......kjjjjkkkkkkjjjjjjk.........',
    '......kkbbbkkkkkkkkbbbbbkk........',
    '......kkkkkkkkkkkkkkkkkkkk........',
    '.......kkkkkkkkkkkkkkkkkk.........',
  ],
  G: [
    '.............pppp.................',
    '...........rRRRRRRr...............',
    '...........prpppprp...............',
    '..........RRppppppRR..............',
    '.........kLLLLLLLLkkk.............',
    '.......kkkssssswyskkkkk...........',
    '.......kkwsssswyyoLLxkk...........',
    '.....kkkwsssxxsyosxhsqkkk.........',
    '.....kkwwLssxxsshsxxLLxxk.........',
    '..z.kkwwxxxxqqxshxhhxxqqkk.....z..',
    '.zLkkkxxxxkkkkkhkkhhxxkkkk....zLkw',
    '.zskkkhhqkkkkkkkkkqqqqkkkkk...zskw',
    'zLshkkhhkkjceeeeeewweeckxxk..zLshk',
    'zLshkkhhkkcekkkeeeeekkkkhhkk.zLshk',
    'zLshkkhhkkcezkkeeeewzkkkhhkk.zLshk',
    'zLshkkhhkkcekkkeeweckkkkhhkk.zLshk',
    'zLshkkhhkkcppeeeeceeeppkhhkk.zLshk',
    'zLshkkhhkkjccceejjjeccckhhkk.zLshk',
    'zLshkkhhxkkbjccccccccjkxhhkk.zLshk',
    'oywyokkqqqkkkkooookkkkhhqkkk.oywyo',
    'wwywwkkkLLwwwwwwwwwwLLhhkkkkwwwyww',
    '.TTTTTkkxxwwwwwywwwwxxqqkkkkTTTTT.',
    '..jjTTkkxxxxwxyryxxxkkTTwwkkTTjj..',
    '..bbookkhhhhTToyokhhkkkoTTkkoobb..',
    '..bb..kkhhhhjjjyjjhhkkkkkkk...bb..',
    '..bb.kkkhhqqbbbbbbqqkkkkk.....bb..',
    '.....kxxhhhLLLwwLLLhxxkkk.........',
    '....kkqqqqxxxxTTxxxxqqkk..........',
    '....kkkkjjjjkkkkjjjjkkkk..........',
    '.....kkkkbbkkkkkkbbkkkk...........',
    '.....kkkkkkkkk..kkkkkkk...........',
    '.......kkkkkk....kkkk.............',
  ],
  H: [
    '.........kkkkkkkkkkkkkk...........',
    '.......kkkkkkkkkkkkkkkkkk.........',
    '.......kknnniiiiwwiiiinkk.........',
    '......kknnnnnwynTTywuunnkk........',
    '......kkinnnnnywwwyuuunnkk........',
    '......kknnnnnnwoyowwnnnnkkk.......',
    '......kkwwwwwwwwwwwwwwwwwwk.......',
    '......kkkTTTTTTTTTTTTTTTTTkk......',
    '......kkkkkkkkkkkkkkkkkkkkkk......',
    '......kkkkkkkkkkkkkkkkkkkkk.......',
    '......kkkjjjTTwwwwwwwwTTkkk.......',
    '......kkbbboooTTTTwwTTookk........',
    '......kkbbbkkkkkkkkkkkkkkk........',
    '......kkbboksLhhhkkksLhhkk........',
    '......kkbbokqiLqqkckqiLqkk.....r..',
    '.......kkbbokqqqkceckkqqkk....kk..',
    '........kkjoTkkkceeeckkkkk....kk..',
    '........kkbboooooooooobbkkk...kkk.',
    '.......kkwwwnnLLwwLLnnwwwkkkLkkhkk',
    '......kkTTTnnnxxwwxxsnnTyykkksxxxk',
    '......kkiinnnnwwwwwsLLnyyykkkhiiuk',
    '......kknnnnnnnTwwyTxxnywkkkkhunkk',
    '......kkwwnnnnnnwwnynnnrokkkkhqqqk',
    '.......kkTnnnnnnyynnynnwykkkkhyyyk',
    '.......kkknnnnnwyywnnnnnkk..khqqqk',
    '........kknnnnTTTTTTnnnnkk...kkkk.',
    '........kkinnnkkkkkkinnnkk........',
    '.......kkknnnnkkkkkknnnnkkk.......',
    '.......kxxxxxxkkkkkkxxxxxxk.......',
    '......kkqqqqqkkkkkkkkqqqqqkk......',
    '......kkkkkkkkkkkkkkkkkkkkkk......',
    '.......kkkkkkkkkkkkkkkkkkkk.......',
  ],
}
const portraits = new Map<string, HTMLCanvasElement>()

export function figure(id: string) {
  let canvas = portraits.get(id)
  if (!canvas) {
    canvas = document.createElement('canvas')
    canvas.width = 34
    canvas.height = 32
    sprite(canvas.getContext('2d')!, defenders[id], 0, 0, 1)
    portraits.set(id, canvas)
  }
  return canvas
}

export function portrait(canvas: HTMLCanvasElement, id: string) {
  const art = figure(id)
  canvas.width = art.width
  canvas.height = art.height
  canvas.getContext('2d')!.drawImage(art, 0, 0)
}
