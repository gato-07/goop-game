import type {
  EnemySpawn,
  LevelDefinition,
  ParsedLevel,
  PickupSpawn,
  Rect,
  TileType,
  Vec2,
} from '../engine/types';

export const TILE_SIZE = 36;

export const LEVELS: LevelDefinition[] = [
  {
    id: 1,
    name: 'Bosque Ámbar',
    subtitle: 'Sobrevive a las oleadas del claro, usa el altar y cruza el portal',
    palette: {
      floorBase: '#1d2d24',
      floorAlt: '#23362b',
      floorDetail: '#2e4738',
      wallTop: '#365314',
      wallFront: '#293828',
      wallAccent: '#65a30d',
      hazardBase: '#3f6212',
      hazardGlow: '#a3e635',
      accentColor: '#f59e0b',
    },
    waves: [
      {
        delay: 2.5,
        spawns: [
          { kind: 'crawler', count: 5 },
          { kind: 'jumper', count: 2 },
        ],
      },
      {
        delay: 11,
        spawns: [
          { kind: 'crawler', count: 5 },
          { kind: 'jumper', count: 4 },
          { kind: 'spitter', count: 2 },
        ],
      },
      {
        delay: 13,
        spawns: [
          { kind: 'crawler', count: 6 },
          { kind: 'jumper', count: 4 },
          { kind: 'spitter', count: 4 },
        ],
      },
    ],
    grid: [
      '####################################',
      '#..................................#',
      '#.................G................#',
      '#..o............................o..#',
      '#..........1............1..........#',
      '#......##..................##......#',
      '#......##.........B........##......#',
      '#..~~..........................~~..#',
      '#..~~........o........o........~~..#',
      '#.................A................#',
      '#..................................#',
      '#.....1......................1.....#',
      '#.........##............##.........#',
      '#.....B...##.....h......##...B.....#',
      '#..................................#',
      '#......e....................e......#',
      '#..~~..........................~~..#',
      '#..~~..........................~~..#',
      '#..................................#',
      '#......##.........P........##......#',
      '#......##..................##......#',
      '#............o........o............#',
      '#.................B................#',
      '#..o............................o..#',
      '#..................................#',
      '####################################',
    ],
  },
  {
    id: 2,
    name: 'Ruinas de Cobalto',
    subtitle: 'Esquiva las embestidas de los Chargers y el fuego cruzado de Spitters',
    palette: {
      floorBase: '#131b2e',
      floorAlt: '#1a243d',
      floorDetail: '#243252',
      wallTop: '#2e3a66',
      wallFront: '#1e2547',
      wallAccent: '#38bdf8',
      hazardBase: '#0e4a6e',
      hazardGlow: '#67e8f9',
      accentColor: '#38bdf8',
    },
    waves: [
      {
        delay: 2.5,
        spawns: [
          { kind: 'crawler', count: 4 },
          { kind: 'jumper', count: 3 },
          { kind: 'charger', count: 2 },
        ],
      },
      {
        delay: 11,
        spawns: [
          { kind: 'jumper', count: 4 },
          { kind: 'spitter', count: 3 },
          { kind: 'charger', count: 2 },
        ],
      },
      {
        delay: 12,
        spawns: [
          { kind: 'crawler', count: 5 },
          { kind: 'spitter', count: 4 },
          { kind: 'charger', count: 3 },
        ],
      },
      {
        delay: 13,
        spawns: [
          { kind: 'jumper', count: 5 },
          { kind: 'spitter', count: 4 },
          { kind: 'charger', count: 4 },
        ],
      },
    ],
    grid: [
      '####################################',
      '#..................................#',
      '#.................G................#',
      '#..~~..........................~~..#',
      '#..~~.............B............~~..#',
      '#.......##..3..........3..##.......#',
      '#.......##...##......##...##.......#',
      '#............##......##............#',
      '#..~~..........................~~..#',
      '#..~~.....4..............4.....~~..#',
      '#.................A................#',
      '#....B..##................##..B....#',
      '#.......##................##.......#',
      '#.................B................#',
      '#..~~....o.......e........o....~~..#',
      '#..~~..........................~~..#',
      '#..................................#',
      '#.......##.......h........##.......#',
      '#.......##................##.......#',
      '#..................................#',
      '#.................P................#',
      '#....e........................e....#',
      '#............o........o............#',
      '#..o............................o..#',
      '#..................................#',
      '####################################',
    ],
  },
  {
    id: 3,
    name: 'Trono del Gloom',
    subtitle: 'Resiste las oleadas de la ciudadela y derrota al Rey Gloom',
    palette: {
      floorBase: '#23111c',
      floorAlt: '#2d1624',
      floorDetail: '#3f1d32',
      wallTop: '#5b1e36',
      wallFront: '#3a1224',
      wallAccent: '#f43f5e',
      hazardBase: '#991b1b',
      hazardGlow: '#fb923c',
      accentColor: '#f43f5e',
    },
    waves: [
      {
        delay: 2.5,
        spawns: [
          { kind: 'crawler', count: 5 },
          { kind: 'jumper', count: 4 },
          { kind: 'spitter', count: 2 },
        ],
      },
      {
        delay: 11,
        spawns: [
          { kind: 'jumper', count: 4 },
          { kind: 'spitter', count: 4 },
          { kind: 'charger', count: 3 },
        ],
      },
      {
        delay: 13,
        spawns: [
          { kind: 'crawler', count: 6 },
          { kind: 'spitter', count: 4 },
          { kind: 'charger', count: 4 },
        ],
      },
      {
        delay: 14,
        spawns: [
          { kind: 'boss', count: 1 },
          { kind: 'crawler', count: 4 },
          { kind: 'spitter', count: 2 },
        ],
      },
    ],
    grid: [
      '####################################',
      '#..................................#',
      '#.~~~.............G............~~~.#',
      '#.~~~..........................~~~.#',
      '#.........3.......4......3.........#',
      '#.................B................#',
      '#.......##................##.......#',
      '#.......##................##.......#',
      '#....o............A...........o....#',
      '#..................................#',
      '#.~~............................~~.#',
      '#.~~......1..............1......~~.#',
      '#.~~..B......................B..~~.#',
      '#.~~........h..........h........~~.#',
      '#.~~............................~~.#',
      '#..................................#',
      '#......e....................e......#',
      '#.......##................##.......#',
      '#.......##................##.......#',
      '#..................................#',
      '#.................P................#',
      '#...........o..........o...........#',
      '#.~~~.............B............~~~.#',
      '#.~~~..........................~~~.#',
      '#..................................#',
      '####################################',
    ],
  },
];

export function parseLevel(def: LevelDefinition): ParsedLevel {
  const height = def.grid.length;
  const width = Math.max(...def.grid.map((row) => row.length));
  const tiles: TileType[][] = [];
  let playerSpawn: Vec2 = { x: TILE_SIZE * 18, y: TILE_SIZE * 19 };
  const enemies: EnemySpawn[] = [];
  const pickups: PickupSpawn[] = [];
  const altarPoints: Vec2[] = [];
  let portalRect: Rect | null = null;

  for (let r = 0; r < height; r++) {
    const rowStr = def.grid[r];
    const row: TileType[] = [];
    for (let c = 0; c < width; c++) {
      const ch = rowStr[c] ?? '#';
      const worldX = c * TILE_SIZE;
      const worldY = r * TILE_SIZE;
      let tile: TileType = 'floor';

      switch (ch) {
        case '#':
          tile = 'wall';
          break;
        case '~':
          tile = 'hazard';
          break;
        case 'B':
          tile = 'boost';
          break;
        case 'A':
          tile = 'altar';
          altarPoints.push({ x: worldX + TILE_SIZE * 0.5, y: worldY + TILE_SIZE * 0.5 });
          break;
        case 'G':
          tile = 'portal';
          portalRect = {
            x: worldX,
            y: worldY,
            w: TILE_SIZE,
            h: TILE_SIZE,
          };
          break;
        case 'P':
          playerSpawn = { x: worldX + 4, y: worldY + 4 };
          break;
        case '1':
          enemies.push({
            kind: 'crawler',
            x: worldX + TILE_SIZE * 0.5,
            y: worldY + TILE_SIZE * 0.5,
          });
          break;
        case '2':
          enemies.push({
            kind: 'jumper',
            x: worldX + TILE_SIZE * 0.5,
            y: worldY + TILE_SIZE * 0.5,
          });
          break;
        case '3':
          enemies.push({
            kind: 'spitter',
            x: worldX + TILE_SIZE * 0.5,
            y: worldY + TILE_SIZE * 0.5,
          });
          break;
        case '4':
          enemies.push({
            kind: 'charger',
            x: worldX + TILE_SIZE * 0.5,
            y: worldY + TILE_SIZE * 0.5,
          });
          break;
        case '9':
          enemies.push({
            kind: 'boss',
            x: worldX + TILE_SIZE * 0.5,
            y: worldY + TILE_SIZE * 0.5,
          });
          break;
        case 'o':
          pickups.push({ kind: 'orb', x: worldX + TILE_SIZE * 0.5, y: worldY + TILE_SIZE * 0.5 });
          break;
        case 'h':
          pickups.push({ kind: 'heart', x: worldX + TILE_SIZE * 0.5, y: worldY + TILE_SIZE * 0.5 });
          break;
        case 'e':
          pickups.push({
            kind: 'energy',
            x: worldX + TILE_SIZE * 0.5,
            y: worldY + TILE_SIZE * 0.5,
          });
          break;
        default:
          tile = 'floor';
      }
      row.push(tile);
    }
    tiles.push(row);
  }

  return {
    id: def.id,
    name: def.name,
    subtitle: def.subtitle,
    palette: def.palette,
    width,
    height,
    tileSize: TILE_SIZE,
    tiles,
    playerSpawn,
    enemies,
    pickups,
    altarPoints,
    portalRect,
    waves: def.waves.map((w) => ({
      delay: w.delay,
      spawns: w.spawns.map((s) => ({ ...s })),
    })),
  };
}
