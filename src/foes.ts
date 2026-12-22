import { slime, sprite } from './art'
import { waveKinds, bossName } from './enemies'

const foes = {
  boss: { name: 'Boss', info: 'Enrages at half health. Costs 3 lives if it escapes.', art: [
    '.......y.......',
    '..y...ywy...y..',
    '..oyyywwwyyyo..',
    '..oyyrovoryyo..',
    '..koooooooook..',
    '.kprppppppprpk.',
    '.krppprrrppprk.',
    'krkkkrrrrrkkkrk',
    'krwyykkkkkyywrk',
    'krrwwrrkrrwwrrk',
    'korrrrkkkrrrrok',
    '.kooorwwwroook.',
    '..khhhhhhhhhk..',
    '...kkkkkkkkk...',
  ] },
  slime: { name: 'Slime', info: 'Standard speed and health', art: slime },
  runner: { name: 'Runner', info: 'Sprints ahead of the pack', art: [
    '.......ooo...',
    '....ooyyyyo..',
    '.oooooywwyyo.',
    '..oyyyyyyyyo.',
    'oooyyykkoykk.',
    '..ooyywwoyww.',
    '.kooooooooook',
    '...kkk..kkk..',
  ] },
  tank: { name: 'Tank', info: 'Slow with extra health', art: [
    '...kkkkkkk...',
    '..khssssshk..',
    '.kshhhshhhsk.',
    'kshhhhyhhhhsk',
    'khhhhhhhhhhhk',
    'kkkkkkkkkkkkk',
    'khkrwwkkwwrkh',
    'khkkkkkkkkkkh',
    'kshhhhyhhhhsk',
    '.khshhhhhshk.',
    '..kkkkkkkkk..',
  ] },
  healer: { name: 'Healer', info: 'Restores health to nearby allies', art: [
    '...kkkkk...',
    '..kmmwmmk..',
    '.klmwwwmmk.',
    '.kmmmwmmmk.',
    'kggmmmmmggk',
    'kgkkmmmkkgk',
    'kgwwmmmwwgk',
    'kgggggggggk',
    '.kddgggddk.',
    '..kkkkkkk..',
  ] },
  shield: { name: 'Shield', info: 'A barrier absorbs damage before health', art: [
    '..k.....k..',
    '.kskkkkksk.',
    '.kswwwwwsk.',
    'kswhhshhwsk',
    'khkkhhhkkhk',
    'khwwhhhwwhk',
    'kksswwwsskk',
    '.khhssshhk.',
    '..khhshhk..',
    '...kkkkk...',
  ] },
}

export function drawFoe(c: CanvasRenderingContext2D, kind: keyof typeof foes, x: number, y: number) {
  const art = foes[kind].art
  const scale = kind === 'boss' ? 4 : kind === 'tank' ? 3 : 2
  sprite(c, art, x - Math.floor(art[0].length * scale / 2), y - art.length * scale + 7, scale)
}

export function previewWave(wave: number) {
  const list = document.getElementById('foes')!
  list.replaceChildren(...waveKinds(wave).map(kind => {
    const entry = document.createElement('span')
    const { name, info, art } = foes[kind]
    const icon = document.createElement('canvas')
    icon.width = art[0].length
    icon.height = art.length
    sprite(icon.getContext('2d')!, art, 0, 0, 1)
    entry.title = info
    if (kind === 'boss') {
      entry.id = 'boss'
      entry.append(icon, bossName(wave), document.createElement('b'))
    } else entry.append(icon, name)
    return entry
  }))
}
