import type {
  EnemySpawn,
  FloorDecor,
  LevelDefinition,
  MapProp,
  MapPropKind,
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
      floorBase: '#152724',
      floorAlt: '#1a312d',
      floorDetail: '#24423c',
      wallTop: '#1e4633',
      wallFront: '#192b28',
      wallAccent: '#dc2626',
      hazardBase: '#0c4a6e',
      hazardGlow: '#7dd3fc',
      accentColor: '#ef4444',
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
          { kind: 'crawler', count: 4 },
          { kind: 'jumper', count: 3 },
          { kind: 'spitter', count: 2 },
          { kind: 'orbiter', count: 2 },
        ],
      },
      {
        delay: 13,
        spawns: [
          { kind: 'crawler', count: 4 },
          { kind: 'jumper', count: 3 },
          { kind: 'spitter', count: 3 },
          { kind: 'orbiter', count: 2 },
          { kind: 'bomber', count: 2 },
        ],
      },
    ],
    // 52x36 — Bosque Ámbar: Northern portal shrine, river bog crossings,
    // central altar glade, flanking fern/crystal groves, southern traveller's camp.
    grid: [
      '####################################################',
      '#f:m..:..f..:........C..,,,,..C........:..f..:..m:f#',
      '#:...o..:..:..f....r...,,,,,,...r....f..:..:..o...:#',
      '#..:..c..f..:....T...,,,.G.,,,...T....:..f..c..:..:#',
      '#..f..:..:..:..m......,,,,,,,,......m..:..:..:..f..#',
      '#..:..:.....##...l...,,:,,,,:,,...l...##.....:..:..#',
      '#..:..f..:..##..f.....,,,,,,.....f....##..:..f..:..#',
      '#..:..:..:..::...1....,,,,,,....1.....::..:..:..:..#',
      '#..:~~~~~~..::.......l,,,,,,l.......::..~~~~~~:..:.#',
      '#f.:~~~~~~..:..;..C...,,,B,,...C..;..:..~~~~~~:.f..#',
      '#..:~~~~~~..:..:..C...,,,,,,...C..:..:..~~~~~~:..:.#',
      '#..:::m:::..f..:..:...,,,,,,...:..:..f..:::m:::..:.#',
      '#..:..:..:##...;..f..,,,,,,,,..f..;...##:..:..:..:.#',
      '#..:..k...##...:..l.,,,r,,r,,,.l..:...##...k..:..:.#',
      '#:....:..:..:..m...,,,,,..,,,,,...m..:..:..:....:..#',
      '#..w..f..:..1..:..,,,,..::..,,,,..:..1..:..f..w..:.#',
      '#.:ww:...:..:..T..,,,..,,,,..,,,..T..:..:...ww:..:.#',
      '#f..o..B.:..c..:..,,,..,.A.,.,,,..:..c..:.B..o...f.#',
      '#.:ww:..e:..:..:..,,,..,,,,..,,,..:..:..:e..ww:..:.#',
      '#..w..f..:..:..T..,,,,..::..,,,,..T..:..:..f..w..:.#',
      '#:....:..:..m..:...,,,,,..,,,,,...:..m..:..:....:..#',
      '#..:..:..c..:..:..l.,,,r,h,r,,,.l..:..:..c..:..:..:#',
      '#..:..;...##...:..f..,,,,,,,,..f..:...##...;..:..:.#',
      '#..:..:..:##...;..:...,,,,,,...:..;...##:..:..:..:.#',
      '#f.:..:::...:..:..C...,,,,,,...C..:..:...:::..:.f..#',
      '#..:~~~~~~..f..m..C...,,,,,,...C..m..f..~~~~~~:..:.#',
      '#..:~~~~~~..:..;..:..l,,,,,,l..:..;..:..~~~~~~:..:.#',
      '#..:~~~~~~..:..1..f...,,,,,,...f..1..:..~~~~~~:..:.#',
      '#..:::k:::..##.:..:..,,,,,,,,..:..:.##..:::k:::..:.#',
      '#..f..:..e..##...T..,,,,.P,,,,..T...##..e..:..f..:.#',
      '#..:..:..:..:..:..l..,,,,,,,,..l..:..:..:..:..:..:.#',
      '#..:..m..f..:..;..:...,,,,,,...:..;..:..f..m..:..:.#',
      '#..:..o..:..:..c..f..,,,.B.,,,..f..c..:..:..o..:..:#',
      '#:...f...:..m..:..:..:,,,,,,:..:..:..m..:...f...:..#',
      '#f:m..:..f..:..:..f..:..:..:..:..f..:..:..f..:..m:f#',
      '####################################################',
    ],
  },
  {
    id: 2,
    name: 'Ruinas de Cobalto',
    subtitle: 'Esquiva las embestidas de los Chargers y el fuego cruzado de Spitters',
    palette: {
      floorBase: '#121e36',
      floorAlt: '#182746',
      floorDetail: '#22365e',
      wallTop: '#2b4372',
      wallFront: '#182444',
      wallAccent: '#38bdf8',
      hazardBase: '#0e4a6e',
      hazardGlow: '#bae6fd',
      accentColor: '#38bdf8',
    },
    waves: [
      {
        delay: 2.5,
        spawns: [
          { kind: 'crawler', count: 4 },
          { kind: 'jumper', count: 2 },
          { kind: 'charger', count: 2 },
          { kind: 'orbiter', count: 2 },
        ],
      },
      {
        delay: 11,
        spawns: [
          { kind: 'jumper', count: 3 },
          { kind: 'spitter', count: 2 },
          { kind: 'charger', count: 2 },
          { kind: 'orbiter', count: 1 },
          { kind: 'bulwark', count: 1 },
        ],
      },
      {
        delay: 12,
        spawns: [
          { kind: 'crawler', count: 4 },
          { kind: 'spitter', count: 3 },
          { kind: 'charger', count: 2 },
          { kind: 'bulwark', count: 1 },
          { kind: 'phantom', count: 2 },
        ],
      },
      {
        delay: 13,
        spawns: [
          { kind: 'jumper', count: 4 },
          { kind: 'spitter', count: 3 },
          { kind: 'charger', count: 3 },
          { kind: 'orbiter', count: 2 },
          { kind: 'bulwark', count: 1 },
          { kind: 'phantom', count: 2 },
        ],
      },
    ],
    // 52x36 — Ruinas de Cobalto: Sanctum gate, aqueduct moats with wide bridges,
    // broken monolith colonnades, central sundial altar plaza, grand vestibule.
    grid: [
      '####################################################',
      '#c:..r..:..c..:..C...,,r,,r,,...C..:..c..:..r..:..c#',
      '#..o..~~~~..l..;..r..,,,,,,,,..r..;..l..~~~~..o..:.#',
      '#..:..~~~~..:..:..T..,,..G.,,..T..:..:..~~~~..:..:.#',
      '#..;..~~~~..:..:..:..,,,,,,,,..:..:..:..~~~~..;..:.#',
      '#..c..:...##..:..f...,,r,,r,,...f..:..##...:..c..:.#',
      '#..:..:..:##..;..C...,,,,,,,,...C..;..##:..:..:..:.#',
      '#..:..w..:...3..:..:..,,,,,,..:..:..3...:..w..:..:.#',
      '#..:..ww..:..:..;..l..,,,B,,..l..;..:..:..ww..:..:.#',
      '#..:..:..:..C..##..:..,,,,,,..:..##..C..:..:..:..:.#',
      '#..:..~~~~..C..##..;..,,,,,,..;..##..C..~~~~..:..:.#',
      '#..:..~~~~..:..:..r..,,,,,,,,..r..:..:..~~~~..:..:.#',
      '#..k..~~~~..:..c..l.,,,r,,r,,,.l..c..:..~~~~..k..:.#',
      '#..:..:..:..;..:..T..,,,..,,,..T..:..;..:..:..:..:.#',
      '#..;..:..B..:..:..:.,,,,..,,,,.:..:..:..B..:..;..:.#',
      '#..:..ww..:..4..:..,,,..r,..,,,..:..4..:..ww..:..:.#',
      '#..c..ww..:..:..:..,,,.,.,,.,,,..:..:..:..ww..c..:.#',
      '#..o..:..:..:..e..r,,,.,.A.,.,,,r..e..:..:..:..o..:#',
      '#..c..ww..:..:..:..,,,.,.,,.,,,..:..:..:..ww..c..:.#',
      '#..:..ww..:..:..:..,,,..r,..,,,..:..:..:..ww..:..:.#',
      '#..;..:..:..C..:..:.,,,,..,,,,.:..:..C..:..:..;..:.#',
      '#..:..:..:..C..:..T..,,,h,,,,..T..:..C..:..:..:..:.#',
      '#..:..~~~~..:..c..l.,,,r,,r,,,.l..c..:..~~~~..:..:.#',
      '#..:..~~~~..:..;..r..,,,,,,,,..r..;..:..~~~~..:..:.#',
      '#..k..~~~~..:..:..:..,,,,B,,,..:..:..:..~~~~..k..:.#',
      '#..:..:..:##..;..C....,,,,,,....C..;..##..:..:..:..#',
      '#..:..:..:##..:..f....,,,,,,....f..:..##..:..:..:..#',
      '#..:..w..:..:..;..l...,,,,,,...l..;..:..:..w..:..:.#',
      '#..;..:..e..:..C..:..,,,,,,,,..:..C..:..e..:..;..:.#',
      '#..c..:..:..:..:..T..,,..P.,,..T..:..:..:..:..c..:.#',
      '#..:..:..:..:..;..l..,,,,,,,,..l..;..:..:..:..:..:.#',
      '#..:..r..:..c..:..:..,,,,B,,,..:..:..c..:..r..:..:.#',
      '#..o..:..;..:..:..:...,,,,,,...:..:..:..;..:..o..:.#',
      '#..:..:..c..:..:..:..:,,,,,,:..:..:..:..c..:..:..:.#',
      '#c:..r..:..;..:..:..:..:..:..:..:..;..:..r..:..c..:#',
      '####################################################',
    ],
  },
  {
    id: 3,
    name: 'Trono del Gloom',
    subtitle: 'Resiste las oleadas de la ciudadela y derrota al Rey Gloom',
    palette: {
      floorBase: '#24131d',
      floorAlt: '#2e1825',
      floorDetail: '#402033',
      wallTop: '#6b1629',
      wallFront: '#3b1220',
      wallAccent: '#facc15',
      hazardBase: '#991b1b',
      hazardGlow: '#fb923c',
      accentColor: '#f43f5e',
    },
    waves: [
      {
        delay: 2.5,
        spawns: [
          { kind: 'crawler', count: 4 },
          { kind: 'jumper', count: 3 },
          { kind: 'spitter', count: 2 },
          { kind: 'orbiter', count: 2 },
          { kind: 'bomber', count: 2 },
        ],
      },
      {
        delay: 11,
        spawns: [
          { kind: 'jumper', count: 3 },
          { kind: 'spitter', count: 3 },
          { kind: 'charger', count: 2 },
          { kind: 'bulwark', count: 2 },
          { kind: 'phantom', count: 2 },
        ],
      },
      {
        delay: 13,
        spawns: [
          { kind: 'crawler', count: 4 },
          { kind: 'spitter', count: 3 },
          { kind: 'charger', count: 2 },
          { kind: 'orbiter', count: 2 },
          { kind: 'bulwark', count: 2 },
          { kind: 'bomber', count: 2 },
          { kind: 'phantom', count: 2 },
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
    // 52x36 — Trono del Gloom: Wide-open obsidian boss court, crimson royal carpet,
    // iron dungeon grates, magma moats along far flanks, blazing brazier nave.
    grid: [
      '####################################################',
      '#k;c.:..C..:..;..C..,,,r,,r,,,..C..;..:..C..:.c;k..#',
      '#.~~~~..:..:..r..T..,,,,,,,,,,..T..r..:..:..~~~~...#',
      '#.~~~~..o..;..:..:..,,,..G.,,,..:..:..;..o..~~~~...#',
      '#.~~~~..:..:..:..;..,,,,,,,,,,..;..:..:..:..~~~~...#',
      '#.~~~~..:..3..:..:..,,,,4,,,,,..:..:..3..:..~~~~...#',
      '#..;..:..:..;..l..;..,,,r,,,,..;..l..;..:..:..;..:.#',
      '#..:..c..:..:..:..:..,,,,B,,,..:..:..:..:..c..:..:.#',
      '#..:..:..;..C..:..T..,,,,,,,,..T..:..C..;..:..:..:.#',
      '#..:..:..:..C..:..:..,,,,,,,,..:..:..C..:..:..:..:.#',
      '#..:..k..:..:..;..:..,,,,,,,,..:..;..:..:..k..:..:.#',
      '#..:..w..;..:..:..l..,,,,,,,,..l..:..:..;..w..:..:.#',
      '#..:..ww.:..r..:..:..,,,r,,,,..:..:..r..:.ww..:..:.#',
      '#..;..w..:..:..T..;.,,,,..,,,,.;..T..:..:..w..;..:.#',
      '#..:..:..:..:..:..:.,,,,..,,,,.:..:..:..:..:..:..:.#',
      '#..:..B..;..1..:..r.,,,..r..,,,.r..:..1..;..B..:..:#',
      '#..:..:..:..:..:..:.,,,.,.,,.,,,.:..:..:..:..:..:..#',
      '#..o..:..e..:..:..;.,,,..A..,,,.;..:..:..e..:..o..:#',
      '#..:..:..:..:..:..:.,,,.,.,,.,,,.:..:..:..:..:..:..#',
      '#..:..w..;..:..:..r.,,,..r..,,,.r..:..:..;..w..:..:#',
      '#..;..ww.:..:..h..T.,,,,..,,,,.T..h..:..:.ww..;..:.#',
      '#..:..w..:..r..:..:..,,,r,,,,..:..:..r..:..w..:..:.#',
      '#..:..:..;..:..:..l..,,,,,,,,..l..:..:..;..:..:..:.#',
      '#..:..k..:..:..;..:..,,,,,,,,..:..;..:..:..k..:..:.#',
      '#..:..:..:..C..:..:..,,,,,,,,..:..:..C..:..:..:..:.#',
      '#.~~~~~..:..C..:..T..,,,,,,,,..T..:..C..:..~~~~~...#',
      '#.~~~~~..:..:..;..:..,,,,,,,,..:..;..:..:..~~~~~...#',
      '#.~~~~~..e..:..:..l..,,,,,,,,..l..:..:..e..~~~~~...#',
      '#.~~~~~..:..;..:..:..,,,,,,,,..:..:..;..:..~~~~~...#',
      '#..;..c..:..:..:..T..,,,.P,,,..T..:..:..:..c..;..:.#',
      '#..:..:..:..:..;..l..,,,,,,,,..l..;..:..:..:..:..:.#',
      '#..:..o..:..:..:..:..,,,,B,,,..:..:..:..:..o..:..:.#',
      '#..:..:..;..k..:..:..,,,,,,,,..:..:..k..;..:..:..:.#',
      '#..:..:..:..:..c..;..,,,r,,,,..;..c..:..:..:..:..:.#',
      '#k;c.:..;..:..:..:..:..:..:..:..:..:..:..;..:.c;k..#',
      '####################################################',
    ],
  },
];

function propVariant(r: number, c: number): number {
  return (((r * 73856093) ^ (c * 19349663)) >>> 0) % 4;
}

export function parseLevel(def: LevelDefinition): ParsedLevel {
  const height = def.grid.length;
  const width = Math.max(...def.grid.map((row) => row.length));
  const tiles: TileType[][] = [];
  const decor: FloorDecor[][] = [];
  const props: MapProp[] = [];
  let playerSpawn: Vec2 = { x: TILE_SIZE * 26, y: TILE_SIZE * 29 };
  const enemies: EnemySpawn[] = [];
  const pickups: PickupSpawn[] = [];
  const altarPoints: Vec2[] = [];
  let portalRect: Rect | null = null;

  const pushProp = (kind: MapPropKind, r: number, c: number, worldX: number, worldY: number): void => {
    props.push({
      kind,
      x: worldX + TILE_SIZE * 0.5,
      y: worldY + TILE_SIZE * 0.5,
      col: c,
      row: r,
      variant: propVariant(r, c),
    });
  };

  for (let r = 0; r < height; r++) {
    const rowStr = def.grid[r];
    const row: TileType[] = [];
    const decorRow: FloorDecor[] = [];
    for (let c = 0; c < width; c++) {
      const ch = rowStr[c] ?? '#';
      const worldX = c * TILE_SIZE;
      const worldY = r * TILE_SIZE;
      let tile: TileType = 'floor';
      let tileDecor: FloorDecor = 'none';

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
        case ',':
          tile = 'floor';
          tileDecor = 'path';
          break;
        case ':':
          tile = 'floor';
          tileDecor = 'moss';
          break;
        case ';':
          tile = 'floor';
          tileDecor = 'cracked';
          break;
        case 'r':
          tile = 'floor';
          tileDecor = 'rune';
          break;
        case 'w':
          tile = 'floor';
          tileDecor = 'puddle';
          break;
        case 'T':
          tile = 'wall';
          pushProp('brazier', r, c, worldX, worldY);
          break;
        case 'C':
          tile = 'wall';
          pushProp('pillar', r, c, worldX, worldY);
          break;
        case 'm':
          tile = 'floor';
          pushProp('mushroom', r, c, worldX, worldY);
          break;
        case 'c':
          tile = 'floor';
          pushProp('crystal', r, c, worldX, worldY);
          break;
        case 'k':
          tile = 'floor';
          pushProp('bones', r, c, worldX, worldY);
          break;
        case 'f':
          tile = 'floor';
          pushProp('fern', r, c, worldX, worldY);
          break;
        case 'l':
          tile = 'floor';
          pushProp('lantern', r, c, worldX, worldY);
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
        case '5':
          enemies.push({
            kind: 'orbiter',
            x: worldX + TILE_SIZE * 0.5,
            y: worldY + TILE_SIZE * 0.5,
          });
          break;
        case '6':
          enemies.push({
            kind: 'bulwark',
            x: worldX + TILE_SIZE * 0.5,
            y: worldY + TILE_SIZE * 0.5,
          });
          break;
        case '7':
          enemies.push({
            kind: 'bomber',
            x: worldX + TILE_SIZE * 0.5,
            y: worldY + TILE_SIZE * 0.5,
          });
          break;
        case '8':
          enemies.push({
            kind: 'phantom',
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
      decorRow.push(tileDecor);
    }
    tiles.push(row);
    decor.push(decorRow);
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
    decor,
    props,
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
