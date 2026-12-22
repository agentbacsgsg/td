export type Point = { x: number; y: number }
export type MapData = { id: string; name: string; path: Point[] }

export const maps: MapData[] = [
  {
    id: 'forest',
    name: 'Mosswood Pass',
    path: [
      { x: 0, y: 144 },
      { x: 208, y: 144 },
      { x: 208, y: 336 },
      { x: 432, y: 336 },
      { x: 432, y: 112 },
      { x: 640, y: 112 },
      { x: 640, y: 304 },
      { x: 784, y: 304 },
    ],
  },
  {
    id: 'amber',
    name: 'Amber Ravine',
    path: [
      { x: 0, y: 336 },
      { x: 128, y: 336 },
      { x: 128, y: 160 },
      { x: 272, y: 160 },
      { x: 272, y: 288 },
      { x: 416, y: 288 },
      { x: 416, y: 192 },
      { x: 560, y: 192 },
      { x: 560, y: 272 },
      { x: 672, y: 272 },
      { x: 672, y: 144 },
      { x: 784, y: 144 },
    ],
  },
  {
    id: 'frost',
    name: 'Frostmere',
    path: [
      { x: 0, y: 240 },
      { x: 240, y: 240 },
      { x: 240, y: 96 },
      { x: 496, y: 96 },
      { x: 496, y: 384 },
      { x: 672, y: 384 },
      { x: 672, y: 240 },
      { x: 784, y: 240 },
    ],
  },
]
