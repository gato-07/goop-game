import type {
  EnemyKind,
  EnemySpawn,
  FloorDecor,
  MapProp,
  MapPropKind,
  ParsedLevel,
  PickupKind,
  PickupSpawn,
  Rect,
  TileType,
  Vec2,
  WaveDefinition,
} from '../engine/types';
import { LEVELS, TILE_SIZE } from './levels';

export type ProceduralLayoutKind =
  | 'pillars_grid'
  | 'cross_chambers'
  | 'central_fort'
  | 'twin_moats'
  | 'labyrinth_ruins'
  | 'citadel_nave';

export const PROCEDURAL_WIDTH = 52;
export const PROCEDURAL_HEIGHT = 36;
export const PROCEDURAL_LAYOUTS: readonly ProceduralLayoutKind[] = [
  'pillars_grid',
  'cross_chambers',
  'central_fort',
  'twin_moats',
  'labyrinth_ruins',
  'citadel_nave',
];

const SPAWN_COL = 25;
const SPAWN_ROW = 29;
const PORTAL_COL = 25;
const PORTAL_ROW = 3;
const CENTER_COL = 25;
const CENTER_ROW = 16;
const SAFE_ZONE_RADIUS = 4;
const MIN_ENEMY_SPAWN_DIST_PX = 240;

const LAYOUT_LABELS: Record<ProceduralLayoutKind, string> = {
  pillars_grid: 'Sala de Pilares',
  cross_chambers: 'Cámaras Cruzadas',
  central_fort: 'Fuerte Central',
  twin_moats: 'Fosos Gemelos',
  labyrinth_ruins: 'Ruinas Laberínticas',
  citadel_nave: 'Nave de la Ciudadela',
};

const ROMAN_NUMERALS: readonly [number, string][] = [
  [1000, 'M'],
  [900, 'CM'],
  [500, 'D'],
  [400, 'CD'],
  [100, 'C'],
  [90, 'XC'],
  [50, 'L'],
  [40, 'XL'],
  [10, 'X'],
  [9, 'IX'],
  [5, 'V'],
  [4, 'IV'],
  [1, 'I'],
];

interface GridCell {
  r: number;
  c: number;
}

export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function deriveArenaSeed(runSeed: number, arenaNumber: number): number {
  const arena = Math.max(1, Math.floor(arenaNumber));
  let h = (runSeed >>> 0) ^ Math.imul(arena, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

export function getBiomeIdForArena(arenaNumber: number): 1 | 2 | 3 {
  return (((Math.max(1, Math.floor(arenaNumber)) - 1) % 3) + 1) as 1 | 2 | 3;
}

function toRoman(value: number): string {
  let n = Math.max(1, Math.floor(value));
  let result = '';
  for (const [amount, symbol] of ROMAN_NUMERALS) {
    while (n >= amount) {
      result += symbol;
      n -= amount;
    }
  }
  return result;
}

function randInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function shuffle<T>(items: T[], rng: () => number): void {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
}

function cellKey(r: number, c: number): string {
  return `${r},${c}`;
}

function isInterior(r: number, c: number): boolean {
  return r >= 1 && r < PROCEDURAL_HEIGHT - 1 && c >= 1 && c < PROCEDURAL_WIDTH - 1;
}

function isInSafeZone(r: number, c: number, radius = SAFE_ZONE_RADIUS): boolean {
  return (
    Math.hypot(c - SPAWN_COL, r - SPAWN_ROW) <= radius ||
    Math.hypot(c - PORTAL_COL, r - PORTAL_ROW) <= radius
  );
}

function isInCenterPlaza(r: number, c: number, radius = 3): boolean {
  return Math.hypot(c - CENTER_COL, r - CENTER_ROW) <= radius;
}

function fillRectTile(
  tiles: TileType[][],
  c0: number,
  r0: number,
  w: number,
  h: number,
  tile: TileType,
  respectSafeZones = true,
): void {
  for (let r = r0; r < r0 + h; r++) {
    for (let c = c0; c < c0 + w; c++) {
      if (!isInterior(r, c)) continue;
      if (respectSafeZones && (tile === 'wall' || tile === 'hazard')) {
        if (isInSafeZone(r, c) || isInCenterPlaza(r, c, 2)) continue;
      }
      tiles[r][c] = tile;
    }
  }
}

function paintPathRect(
  tiles: TileType[][],
  decor: FloorDecor[][],
  c0: number,
  r0: number,
  w: number,
  h: number,
  clearToFloor = true,
): void {
  for (let r = r0; r < r0 + h; r++) {
    for (let c = c0; c < c0 + w; c++) {
      if (!isInterior(r, c)) continue;
      if (clearToFloor) {
        tiles[r][c] = 'floor';
      }
      if (tiles[r][c] === 'floor') {
        decor[r][c] = 'path';
      }
    }
  }
}

function enforcePerimeter(tiles: TileType[][]): void {
  for (let c = 0; c < PROCEDURAL_WIDTH; c++) {
    tiles[0][c] = 'wall';
    tiles[PROCEDURAL_HEIGHT - 1][c] = 'wall';
  }
  for (let r = 0; r < PROCEDURAL_HEIGHT; r++) {
    tiles[r][0] = 'wall';
    tiles[r][PROCEDURAL_WIDTH - 1] = 'wall';
  }
}

function clearSafeZones(tiles: TileType[][]): void {
  for (let r = 1; r < PROCEDURAL_HEIGHT - 1; r++) {
    for (let c = 1; c < PROCEDURAL_WIDTH - 1; c++) {
      if (isInSafeZone(r, c, SAFE_ZONE_RADIUS)) {
        if (tiles[r][c] === 'wall' || tiles[r][c] === 'hazard') {
          tiles[r][c] = 'floor';
        }
      }
    }
  }
}

function isWalkable(tile: TileType): boolean {
  return tile !== 'wall' && tile !== 'hazard';
}

function computeReachable(tiles: TileType[][], startR: number, startC: number): boolean[][] {
  const visited: boolean[][] = Array.from({ length: PROCEDURAL_HEIGHT }, () =>
    Array<boolean>(PROCEDURAL_WIDTH).fill(false),
  );
  if (!isInterior(startR, startC) || !isWalkable(tiles[startR][startC])) {
    return visited;
  }

  const queueR: number[] = [startR];
  const queueC: number[] = [startC];
  visited[startR][startC] = true;
  let head = 0;

  while (head < queueR.length) {
    const r = queueR[head];
    const c = queueC[head];
    head++;

    const neighbors: readonly [number, number][] = [
      [r - 1, c],
      [r + 1, c],
      [r, c - 1],
      [r, c + 1],
    ];
    for (const [nr, nc] of neighbors) {
      if (nr < 0 || nr >= PROCEDURAL_HEIGHT || nc < 0 || nc >= PROCEDURAL_WIDTH) continue;
      if (visited[nr][nc] || !isWalkable(tiles[nr][nc])) continue;
      visited[nr][nc] = true;
      queueR.push(nr);
      queueC.push(nc);
    }
  }

  return visited;
}

function buildPillarsGrid(tiles: TileType[][], decor: FloorDecor[][], rng: () => number): void {
  const pillarW = randInt(rng, 2, 3);
  const pillarH = randInt(rng, 2, 3);
  const stepX = randInt(rng, 6, 8);
  const stepY = randInt(rng, 6, 7);
  const startX = randInt(rng, 5, 7);
  const startY = randInt(rng, 5, 6);
  const skipChance = 0.12 + rng() * 0.12;
  const asymmetric = rng() < 0.45;

  // Flanking outer hazard strips with wide inner clearance
  const moatW = randInt(rng, 2, 4);
  const topMoatStart = randInt(rng, 6, 8);
  const topMoatLen = randInt(rng, 5, 8);
  const botMoatStart = randInt(rng, 21, 23);
  const botMoatLen = randInt(rng, 5, 8);
  fillRectTile(tiles, 2, topMoatStart, moatW, topMoatLen, 'hazard');
  fillRectTile(tiles, PROCEDURAL_WIDTH - 2 - moatW, topMoatStart, moatW, topMoatLen, 'hazard');
  fillRectTile(tiles, 2, botMoatStart, moatW, botMoatLen, 'hazard');
  fillRectTile(tiles, PROCEDURAL_WIDTH - 2 - moatW, botMoatStart, moatW, botMoatLen, 'hazard');

  for (let r = startY; r <= PROCEDURAL_HEIGHT - 6; r += stepY) {
    for (let c = startX; c <= PROCEDURAL_WIDTH - 6; c += stepX) {
      if (c + pillarW >= 22 && c <= 29) continue; // Keep central avenue open
      if (r + pillarH >= 14 && r <= 19 && c + pillarW >= 18 && c <= 33) continue; // Keep central battle zone open
      if (asymmetric && rng() < skipChance) continue;
      if (!asymmetric && c > CENTER_COL) continue;

      const w = rng() < 0.25 ? Math.max(2, pillarW - 1) : pillarW;
      const h = rng() < 0.25 ? Math.max(2, pillarH - 1) : pillarH;
      fillRectTile(tiles, c, r, w, h, 'wall');
      if (!asymmetric) {
        const mc = PROCEDURAL_WIDTH - c - w;
        fillRectTile(tiles, mc, r, w, h, 'wall');
      }
    }
  }

  // Extra seeded cover pillars in lower/upper side pockets
  const coverCount = randInt(rng, 2, 4);
  for (let i = 0; i < coverCount; i++) {
    const cr = randInt(rng, 7, 26);
    const leftSide = i % 2 === 0;
    const cc = leftSide ? randInt(rng, 9, 17) : randInt(rng, 33, 41);
    if (Math.abs(cr - CENTER_ROW) <= 2) continue;
    fillRectTile(tiles, cc, cr, randInt(rng, 2, 3), 2, 'wall');
  }

  // Grand central avenue and transverse crossing
  paintPathRect(tiles, decor, 23, 2, 5, PROCEDURAL_HEIGHT - 4);
  paintPathRect(tiles, decor, 7, 15, PROCEDURAL_WIDTH - 14, 4);
}

function buildCrossChambers(tiles: TileType[][], decor: FloorDecor[][], rng: () => number): void {
  const vWallC = 25 + randInt(rng, -1, 1);
  const hWallR = 16 + randInt(rng, -1, 1);
  const thick = 2;

  // Cross dividers leaving wide 4-6 tile gates at outer flanks and center plaza
  fillRectTile(tiles, vWallC, 7, thick, 6, 'wall');
  fillRectTile(tiles, vWallC, 20, thick, 5, 'wall');
  fillRectTile(tiles, 2, hWallR, 5, thick, 'wall');
  fillRectTile(tiles, 12, hWallR, 9, thick, 'wall');
  fillRectTile(tiles, 31, hWallR, 9, thick, 'wall');
  fillRectTile(tiles, 45, hWallR, 5, thick, 'wall');

  // Seeded interior features per quadrant chamber
  const quadrants: readonly { c0: number; c1: number; r0: number; r1: number }[] = [
    { c0: 6, c1: 18, r0: 4, r1: 11 },
    { c0: 32, c1: 44, r0: 4, r1: 11 },
    { c0: 6, c1: 18, r0: 22, r1: 30 },
    { c0: 32, c1: 44, r0: 22, r1: 30 },
  ];

  for (const q of quadrants) {
    const mode = rng();
    const ox = randInt(rng, q.c0, q.c1 - 5);
    const oy = randInt(rng, q.r0, q.r1 - 4);
    if (mode < 0.36) {
      // Hazard basin with rim cover
      fillRectTile(tiles, ox, oy, randInt(rng, 4, 5), randInt(rng, 3, 4), 'hazard');
      fillRectTile(tiles, ox + (rng() < 0.5 ? -2 : 5), oy + 1, 2, 2, 'wall');
    } else if (mode < 0.72) {
      // Staggered twin tactical blocks
      fillRectTile(tiles, ox, oy, randInt(rng, 2, 3), 2, 'wall');
      const ox2 = ox + randInt(rng, 4, 6);
      const oy2 = oy + randInt(rng, 1, 3);
      if (ox2 <= q.c1 - 1 && oy2 <= q.r1 - 1) {
        fillRectTile(tiles, ox2, oy2, 2, randInt(rng, 2, 3), 'wall');
      }
    } else {
      // L-shaped ruined corner
      fillRectTile(tiles, ox, oy, randInt(rng, 4, 5), 2, 'wall');
      fillRectTile(tiles, ox + (rng() < 0.5 ? 0 : 3), oy + 2, 2, 2, 'wall');
    }
  }

  // Walkways connecting all four doorways through the center plaza
  paintPathRect(tiles, decor, 23, 2, 6, PROCEDURAL_HEIGHT - 4);
  paintPathRect(tiles, decor, 7, 15, 5, 4);
  paintPathRect(tiles, decor, 40, 15, 5, 4);
  paintPathRect(tiles, decor, 12, hWallR - 1, 28, 4, false);
}

function buildCentralFort(tiles: TileType[][], decor: FloorDecor[][], rng: () => number): void {
  const insetX = randInt(rng, 14, 16);
  const insetTop = randInt(rng, 9, 10);
  const insetBot = randInt(rng, 22, 23);
  const rightX = PROCEDURAL_WIDTH - insetX - 2;
  const wallT = 2;

  // Rectangular fortress ring
  fillRectTile(tiles, insetX, insetTop, rightX - insetX + 2, wallT, 'wall');
  fillRectTile(tiles, insetX, insetBot, rightX - insetX + 2, wallT, 'wall');
  fillRectTile(tiles, insetX, insetTop, wallT, insetBot - insetTop + 2, 'wall');
  fillRectTile(tiles, rightX, insetTop, wallT, insetBot - insetTop + 2, 'wall');

  // Four generous 4-5 tile wide gates (N, S, W, E)
  paintPathRect(tiles, decor, 23, 2, 5, PROCEDURAL_HEIGHT - 4);
  paintPathRect(tiles, decor, 4, 15, PROCEDURAL_WIDTH - 8, 4);

  // Optional inner fort corner plinths
  if (rng() < 0.7) {
    fillRectTile(tiles, insetX + 3, insetTop + 3, 2, 1, 'wall');
    fillRectTile(tiles, rightX - 3, insetTop + 3, 2, 1, 'wall');
    fillRectTile(tiles, insetX + 3, insetBot - 2, 2, 1, 'wall');
    fillRectTile(tiles, rightX - 3, insetBot - 2, 2, 1, 'wall');
  }

  // Outer flank bastions / corner hazards
  const cornerHazards = rng() < 0.75;
  if (cornerHazards) {
    const hw = randInt(rng, 4, 6);
    const hh = randInt(rng, 3, 5);
    fillRectTile(tiles, 2, 2, hw, hh, 'hazard');
    fillRectTile(tiles, PROCEDURAL_WIDTH - 2 - hw, 2, hw, hh, 'hazard');
    fillRectTile(tiles, 2, PROCEDURAL_HEIGHT - 2 - hh, hw, hh, 'hazard');
    fillRectTile(tiles, PROCEDURAL_WIDTH - 2 - hw, PROCEDURAL_HEIGHT - 2 - hh, hw, hh, 'hazard');
  }

  const bastionW = randInt(rng, 2, 3);
  const bastionH = randInt(rng, 3, 4);
  const bOff = randInt(rng, 6, 8);
  const topR = randInt(rng, 7, 9);
  const botR = randInt(rng, 23, 25);
  fillRectTile(tiles, bOff, topR, bastionW, bastionH, 'wall');
  fillRectTile(tiles, PROCEDURAL_WIDTH - bOff - bastionW, topR, bastionW, bastionH, 'wall');
  fillRectTile(tiles, bOff, botR, bastionW, bastionH, 'wall');
  fillRectTile(tiles, PROCEDURAL_WIDTH - bOff - bastionW, botR, bastionW, bastionH, 'wall');

  // Bridge paths connecting outer flanks around hazards
  paintPathRect(tiles, decor, 2, 15, PROCEDURAL_WIDTH - 4, 4, false);
}

function buildTwinMoats(tiles: TileType[][], decor: FloorDecor[][], rng: () => number): void {
  const vertical = rng() < 0.55;

  if (vertical) {
    const moatW = randInt(rng, 4, 6);
    const leftC = randInt(rng, 9, 12);
    const rightC = PROCEDURAL_WIDTH - leftC - moatW;

    fillRectTile(tiles, leftC, 2, moatW, PROCEDURAL_HEIGHT - 4, 'hazard');
    fillRectTile(tiles, rightC, 2, moatW, PROCEDURAL_HEIGHT - 4, 'hazard');

    // Three 4-tile-wide bridges across each moat
    const bridgeRows = [
      randInt(rng, 5, 7),
      randInt(rng, 15, 17),
      randInt(rng, 25, 27),
    ];
    for (const br of bridgeRows) {
      paintPathRect(tiles, decor, leftC - 2, br, moatW + 4, 4);
      paintPathRect(tiles, decor, rightC - 2, br, moatW + 4, 4);
    }

    // Bridgehead pillars & central cover blocks
    const midCoverCount = randInt(rng, 4, 6);
    for (let i = 0; i < midCoverCount; i++) {
      const r = randInt(rng, 8, 25);
      const c = i % 2 === 0 ? randInt(rng, leftC + moatW + 2, 21) : randInt(rng, 29, rightC - 4);
      fillRectTile(tiles, c, r, randInt(rng, 2, 3), 2, 'wall');
    }

    // Outer shore monoliths
    fillRectTile(tiles, 4, randInt(rng, 10, 13), 2, randInt(rng, 2, 3), 'wall');
    fillRectTile(tiles, PROCEDURAL_WIDTH - 6, randInt(rng, 10, 13), 2, randInt(rng, 2, 3), 'wall');
    fillRectTile(tiles, 4, randInt(rng, 20, 23), 2, randInt(rng, 2, 3), 'wall');
    fillRectTile(tiles, PROCEDURAL_WIDTH - 6, randInt(rng, 20, 23), 2, randInt(rng, 2, 3), 'wall');

    paintPathRect(tiles, decor, 23, 2, 5, PROCEDURAL_HEIGHT - 4);
  } else {
    const moatH = randInt(rng, 3, 4);
    const upperR = randInt(rng, 9, 11);
    const lowerR = randInt(rng, 21, 23);

    fillRectTile(tiles, 2, upperR, PROCEDURAL_WIDTH - 4, moatH, 'hazard');
    fillRectTile(tiles, 2, lowerR, PROCEDURAL_WIDTH - 4, moatH, 'hazard');

    // Three 4-tile-wide bridges across each horizontal moat
    const bridgeCols = [
      randInt(rng, 8, 12),
      23,
      randInt(rng, 36, 40),
    ];
    for (const bc of bridgeCols) {
      paintPathRect(tiles, decor, bc, upperR - 2, 4, moatH + 4);
      paintPathRect(tiles, decor, bc, lowerR - 2, 4, moatH + 4);
    }

    // Tactical cover along central island strip and north/south banks
    const islandPillars = randInt(rng, 4, 6);
    for (let i = 0; i < islandPillars; i++) {
      const c = randInt(rng, 5, PROCEDURAL_WIDTH - 8);
      if (Math.abs(c - CENTER_COL) <= 4) continue;
      fillRectTile(tiles, c, randInt(rng, upperR + moatH + 2, lowerR - 4), 2, 2, 'wall');
    }

    paintPathRect(tiles, decor, 23, 2, 5, PROCEDURAL_HEIGHT - 4);
    paintPathRect(tiles, decor, 4, 15, PROCEDURAL_WIDTH - 8, 4, false);
  }
}

function buildLabyrinthRuins(tiles: TileType[][], decor: FloorDecor[][], rng: () => number): void {
  const bandRows = [8, 13, 19, 24];

  for (let b = 0; b < bandRows.length; b++) {
    const row = bandRows[b] + randInt(rng, -1, 1);
    const thick = rng() < 0.45 ? 2 : 1;
    let c = randInt(rng, 3, 6);

    while (c < PROCEDURAL_WIDTH - 6) {
      const segLen = randInt(rng, 4, 9);
      const endC = Math.min(PROCEDURAL_WIDTH - 3, c + segLen);
      const actualLen = endC - c;

      if (actualLen >= 3) {
        fillRectTile(tiles, c, row, actualLen, thick, 'wall');

        // Occasional short crumbling spur respecting wide lane clearance
        if (rng() < 0.35) {
          const spurDir = rng() < 0.5 ? -2 : thick;
          const spurC = randInt(rng, c, endC - 2);
          fillRectTile(tiles, spurC, row + spurDir, 2, 2, 'wall');
        }
      }

      // Guaranteed 4-6 tile doorway gap between ruined wall segments
      c = endC + randInt(rng, 4, 6);
    }
  }

  // Seeded tucked hazard pools in outer side alcoves
  const poolCount = randInt(rng, 2, 4);
  for (let i = 0; i < poolCount; i++) {
    const leftSide = i % 2 === 0;
    const pc = leftSide ? randInt(rng, 3, 9) : randInt(rng, 39, 45);
    const pr = randInt(rng, 5, 27);
    fillRectTile(tiles, pc, pr, randInt(rng, 3, 4), randInt(rng, 2, 3), 'hazard');
  }

  // Carve a winding or central ruined path through spawn -> center -> portal
  const midShift = randInt(rng, -2, 2);
  paintPathRect(tiles, decor, 23, 2, 5, 16);
  paintPathRect(tiles, decor, 23 + midShift, 15, 5, 4);
  paintPathRect(tiles, decor, 23, 18, 5, 14);
}

function buildCitadelNave(tiles: TileType[][], decor: FloorDecor[][], rng: () => number): void {
  const aisleHalf = randInt(rng, 6, 7);
  const leftColonC = CENTER_COL - aisleHalf - 2;
  const rightColonC = CENTER_COL + aisleHalf + 1;
  const pillarW = randInt(rng, 2, 3);
  const pillarH = 2;
  const rowStart = randInt(rng, 6, 7);
  const rowStep = randInt(rng, 5, 6);

  // Twin monumental colonnade rows framing the central nave
  for (let r = rowStart; r <= 26; r += rowStep) {
    if (Math.abs(r - CENTER_ROW) <= 1) continue; // Wide central transept
    fillRectTile(tiles, leftColonC, r, pillarW, pillarH, 'wall');
    fillRectTile(tiles, rightColonC - (pillarW - 2), r, pillarW, pillarH, 'wall');
  }

  // Outer flank hazard troughs along nave walls with bridged alcoves
  const troughW = randInt(rng, 3, 4);
  fillRectTile(tiles, 2, 4, troughW, 9, 'hazard');
  fillRectTile(tiles, 2, 20, troughW, 10, 'hazard');
  fillRectTile(tiles, PROCEDURAL_WIDTH - 2 - troughW, 4, troughW, 9, 'hazard');
  fillRectTile(tiles, PROCEDURAL_WIDTH - 2 - troughW, 20, troughW, 10, 'hazard');

  // Flanking nave wall buttresses / sanctuary pews
  if (rng() < 0.85) {
    const pewRowTop = randInt(rng, 10, 12);
    const pewRowBot = randInt(rng, 21, 23);
    fillRectTile(tiles, 9, pewRowTop, 3, 2, 'wall');
    fillRectTile(tiles, PROCEDURAL_WIDTH - 12, pewRowTop, 3, 2, 'wall');
    fillRectTile(tiles, 9, pewRowBot, 3, 2, 'wall');
    fillRectTile(tiles, PROCEDURAL_WIDTH - 12, pewRowBot, 3, 2, 'wall');
  }

  // Optional inner transverse altar-approach blocks keeping wide center aisle
  if (rng() < 0.65) {
    const shift = randInt(rng, 0, 1);
    fillRectTile(tiles, CENTER_COL - 4, 10 + shift, 2, 1, 'wall');
    fillRectTile(tiles, CENTER_COL + 3, 10 + shift, 2, 1, 'wall');
    fillRectTile(tiles, CENTER_COL - 4, 22 - shift, 2, 1, 'wall');
    fillRectTile(tiles, CENTER_COL + 3, 22 - shift, 2, 1, 'wall');
  }

  // Royal central nave path and side transept
  paintPathRect(tiles, decor, 22, 2, 7, PROCEDURAL_HEIGHT - 4);
  paintPathRect(tiles, decor, 6, 15, PROCEDURAL_WIDTH - 12, 4);
}

function applyFloorDecor(
  tiles: TileType[][],
  decor: FloorDecor[][],
  biomeId: 1 | 2 | 3,
  rng: () => number,
): void {
  // Ornate rune plaza in center (no altar in procedural arenas)
  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      const r = CENTER_ROW + dr;
      const c = CENTER_COL + dc;
      if (!isInterior(r, c) || tiles[r][c] !== 'floor') continue;
      const dist = Math.abs(dr) + Math.abs(dc);
      if (dist === 0 || dist === 2) {
        decor[r][c] = 'rune';
      } else {
        decor[r][c] = 'path';
      }
    }
  }

  // Subtle flanking rune markers near portal and spawn
  for (const [rr, cc] of [
    [PORTAL_ROW, PORTAL_COL - 2],
    [PORTAL_ROW, PORTAL_COL + 2],
    [SPAWN_ROW, SPAWN_COL - 2],
    [SPAWN_ROW, SPAWN_COL + 2],
  ]) {
    if (isInterior(rr, cc) && tiles[rr][cc] === 'floor') {
      decor[rr][cc] = 'rune';
    }
  }

  // Biome-weighted surface scatter
  const mossChance = biomeId === 1 ? 0.24 : biomeId === 2 ? 0.1 : 0.05;
  const crackChance = biomeId === 1 ? 0.06 : biomeId === 2 ? 0.12 : 0.15;
  const puddleChance = biomeId === 1 ? 0.035 : biomeId === 2 ? 0.045 : 0.04;
  const runeChance = biomeId === 2 ? 0.02 : 0.012;

  for (let r = 1; r < PROCEDURAL_HEIGHT - 1; r++) {
    for (let c = 1; c < PROCEDURAL_WIDTH - 1; c++) {
      if (tiles[r][c] !== 'floor' || decor[r][c] !== 'none') continue;
      const roll = rng();
      if (roll < mossChance) {
        decor[r][c] = 'moss';
      } else if (roll < mossChance + crackChance) {
        decor[r][c] = 'cracked';
      } else if (roll < mossChance + crackChance + puddleChance) {
        decor[r][c] = 'puddle';
      } else if (roll < mossChance + crackChance + puddleChance + runeChance) {
        decor[r][c] = 'rune';
      }
    }
  }
}

function getInitialEnemyPool(arenaNumber: number): EnemyKind[] {
  if (arenaNumber <= 1) {
    return ['crawler', 'jumper', 'spitter'];
  }
  if (arenaNumber <= 3) {
    return ['crawler', 'jumper', 'spitter', 'charger', 'orbiter'];
  }
  if (arenaNumber <= 6) {
    return ['jumper', 'spitter', 'charger', 'orbiter', 'bulwark', 'bomber'];
  }
  return ['spitter', 'charger', 'orbiter', 'bulwark', 'bomber', 'phantom'];
}

function getFloorPropWeights(biomeId: 1 | 2 | 3): readonly { kind: MapPropKind; weight: number }[] {
  if (biomeId === 1) {
    return [
      { kind: 'fern', weight: 32 },
      { kind: 'mushroom', weight: 26 },
      { kind: 'lantern', weight: 16 },
      { kind: 'crystal', weight: 14 },
      { kind: 'bones', weight: 12 },
    ];
  }
  if (biomeId === 2) {
    return [
      { kind: 'crystal', weight: 30 },
      { kind: 'lantern', weight: 22 },
      { kind: 'bones', weight: 18 },
      { kind: 'fern', weight: 16 },
      { kind: 'mushroom', weight: 14 },
    ];
  }
  return [
    { kind: 'bones', weight: 28 },
    { kind: 'lantern', weight: 24 },
    { kind: 'crystal', weight: 22 },
    { kind: 'fern', weight: 14 },
    { kind: 'mushroom', weight: 12 },
  ];
}

function pickWeightedProp(
  weights: readonly { kind: MapPropKind; weight: number }[],
  rng: () => number,
): MapPropKind {
  let total = 0;
  for (const w of weights) total += w.weight;
  let roll = rng() * total;
  for (const w of weights) {
    roll -= w.weight;
    if (roll <= 0) return w.kind;
  }
  return weights[0].kind;
}

function propVariant(r: number, c: number): number {
  return (((r * 73856093) ^ (c * 19349663)) >>> 0) % 4;
}

function populateProps(
  tiles: TileType[][],
  decor: FloorDecor[][],
  occupied: Set<string>,
  biomeId: 1 | 2 | 3,
  rng: () => number,
): MapProp[] {
  const props: MapProp[] = [];
  const usedPropTiles = new Set<string>();

  const pushProp = (kind: MapPropKind, r: number, c: number): void => {
    const key = cellKey(r, c);
    if (usedPropTiles.has(key)) return;
    usedPropTiles.add(key);
    props.push({
      kind,
      x: c * TILE_SIZE + TILE_SIZE * 0.5,
      y: r * TILE_SIZE + TILE_SIZE * 0.5,
      col: c,
      row: r,
      variant: propVariant(r, c),
    });
  };

  // Wall-mounted braziers & fluted pillars on interior wall blocks
  const wallCandidates: GridCell[] = [];
  for (let r = 1; r < PROCEDURAL_HEIGHT - 1; r++) {
    for (let c = 1; c < PROCEDURAL_WIDTH - 1; c++) {
      if (tiles[r][c] !== 'wall') continue;
      // Only mount props where an adjacent floor tile exposes the wall
      const exposed =
        tiles[r + 1][c] !== 'wall' ||
        tiles[r - 1][c] !== 'wall' ||
        tiles[r][c + 1] !== 'wall' ||
        tiles[r][c - 1] !== 'wall';
      if (exposed) {
        wallCandidates.push({ r, c });
      }
    }
  }
  shuffle(wallCandidates, rng);

  const wallPropTarget = Math.min(wallCandidates.length, randInt(rng, 10, 16));
  for (const cell of wallCandidates) {
    if (props.length >= wallPropTarget) break;
    // Space wall props so flames/pillars remain crisp and readable
    const tooClose = props.some(
      (p) => Math.hypot(p.col - cell.c, p.row - cell.r) < 4,
    );
    if (tooClose) continue;
    const kind: MapPropKind = rng() < 0.52 ? 'brazier' : 'pillar';
    pushProp(kind, cell.r, cell.c);
  }

  // Floor props weighted by biome, keeping gameplay tiles and main walkways clear
  const floorCandidates: GridCell[] = [];
  const floorFallback: GridCell[] = [];
  for (let r = 1; r < PROCEDURAL_HEIGHT - 1; r++) {
    for (let c = 1; c < PROCEDURAL_WIDTH - 1; c++) {
      if (tiles[r][c] !== 'floor') continue;
      if (occupied.has(cellKey(r, c))) continue;
      if (isInSafeZone(r, c, 2)) continue;
      if (decor[r][c] === 'path' || decor[r][c] === 'rune') {
        floorFallback.push({ r, c });
      } else {
        floorCandidates.push({ r, c });
      }
    }
  }
  shuffle(floorCandidates, rng);
  shuffle(floorFallback, rng);

  const weights = getFloorPropWeights(biomeId);
  const floorPropTarget = randInt(rng, 20, 30);
  let placedFloor = 0;

  for (const pool of [floorCandidates, floorFallback]) {
    for (const cell of pool) {
      if (placedFloor >= floorPropTarget) break;
      const minSpacing = pool === floorCandidates ? 3.2 : 2.2;
      const tooClose = props.some(
        (p) => Math.hypot(p.col - cell.c, p.row - cell.r) < minSpacing,
      );
      if (tooClose) continue;
      pushProp(pickWeightedProp(weights, rng), cell.r, cell.c);
      placedFloor++;
    }
  }

  return props;
}

function collectReachableFloorCells(
  tiles: TileType[][],
  reachable: boolean[][],
): GridCell[] {
  const cells: GridCell[] = [];
  for (let r = 1; r < PROCEDURAL_HEIGHT - 1; r++) {
    for (let c = 1; c < PROCEDURAL_WIDTH - 1; c++) {
      if (!reachable[r][c]) continue;
      if (tiles[r][c] !== 'floor') continue;
      cells.push({ r, c });
    }
  }
  return cells;
}

export function generateProceduralLevel(
  arenaNumber: number,
  seed: number,
  waves: WaveDefinition[],
  forcedLayout?: ProceduralLayoutKind,
): ParsedLevel {
  const arena = Math.max(1, Math.floor(arenaNumber));
  const rng = createSeededRng(seed);
  const biomeId = getBiomeIdForArena(arena);
  const biomeDef = LEVELS[biomeId - 1] ?? LEVELS[0];
  const cycle = Math.floor((arena - 1) / 3) + 1;
  const layoutKind: ProceduralLayoutKind =
    forcedLayout ?? PROCEDURAL_LAYOUTS[Math.floor(rng() * PROCEDURAL_LAYOUTS.length)];

  const tiles: TileType[][] = Array.from({ length: PROCEDURAL_HEIGHT }, () =>
    Array<TileType>(PROCEDURAL_WIDTH).fill('floor'),
  );
  const decor: FloorDecor[][] = Array.from({ length: PROCEDURAL_HEIGHT }, () =>
    Array<FloorDecor>(PROCEDURAL_WIDTH).fill('none'),
  );

  enforcePerimeter(tiles);

  switch (layoutKind) {
    case 'pillars_grid':
      buildPillarsGrid(tiles, decor, rng);
      break;
    case 'cross_chambers':
      buildCrossChambers(tiles, decor, rng);
      break;
    case 'central_fort':
      buildCentralFort(tiles, decor, rng);
      break;
    case 'twin_moats':
      buildTwinMoats(tiles, decor, rng);
      break;
    case 'labyrinth_ruins':
      buildLabyrinthRuins(tiles, decor, rng);
      break;
    case 'citadel_nave':
      buildCitadelNave(tiles, decor, rng);
      break;
  }

  // Enforce strict perimeter & safe zones around spawn/portal
  enforcePerimeter(tiles);
  clearSafeZones(tiles);

  tiles[PORTAL_ROW][PORTAL_COL] = 'portal';
  const portalRect: Rect = {
    x: PORTAL_COL * TILE_SIZE,
    y: PORTAL_ROW * TILE_SIZE,
    w: TILE_SIZE,
    h: TILE_SIZE,
  };
  const playerSpawn: Vec2 = {
    x: SPAWN_COL * TILE_SIZE + 4,
    y: SPAWN_ROW * TILE_SIZE + 4,
  };

  // Verify BFS reachability from playerSpawn to portal; carve guaranteed 3-tile corridor if needed
  let reachable = computeReachable(tiles, SPAWN_ROW, SPAWN_COL);
  if (!reachable[PORTAL_ROW][PORTAL_COL]) {
    for (let r = PORTAL_ROW; r <= SPAWN_ROW; r++) {
      for (let dc = -1; dc <= 1; dc++) {
        const c = SPAWN_COL + dc;
        if (!isInterior(r, c)) continue;
        if (r === PORTAL_ROW && c === PORTAL_COL) {
          tiles[r][c] = 'portal';
        } else {
          tiles[r][c] = 'floor';
        }
        decor[r][c] = 'path';
      }
    }
    enforcePerimeter(tiles);
    tiles[PORTAL_ROW][PORTAL_COL] = 'portal';
    reachable = computeReachable(tiles, SPAWN_ROW, SPAWN_COL);
  }

  applyFloorDecor(tiles, decor, biomeId, rng);

  // Place boost pads, initial enemies, and pickups strictly on BFS-reachable floor tiles
  const reachableFloor = collectReachableFloorCells(tiles, reachable);
  const occupied = new Set<string>([cellKey(SPAWN_ROW, SPAWN_COL), cellKey(PORTAL_ROW, PORTAL_COL)]);

  // 1) Boost pads (2–4)
  const boostTarget = randInt(rng, 2, 4);
  const boostCandidates = reachableFloor.filter(
    (cell) => !isInSafeZone(cell.r, cell.c, 4),
  );
  shuffle(boostCandidates, rng);
  const boostCells: GridCell[] = [];

  for (const minDist of [6, 3, 1]) {
    for (const cell of boostCandidates) {
      if (boostCells.length >= boostTarget) break;
      const key = cellKey(cell.r, cell.c);
      if (occupied.has(key)) continue;
      if (boostCells.some((b) => Math.hypot(b.c - cell.c, b.r - cell.r) < minDist)) continue;
      tiles[cell.r][cell.c] = 'boost';
      occupied.add(key);
      boostCells.push(cell);
    }
    if (boostCells.length >= boostTarget) break;
  }

  // 2) Initial enemies (2–4 based on arenaNumber), strictly >= 240px from playerSpawn
  const enemyTarget = arena <= 3 ? 2 : arena <= 6 ? 3 : 4;
  const enemyPool = getInitialEnemyPool(arena);
  const enemyCandidates = reachableFloor.filter((cell) => {
    const key = cellKey(cell.r, cell.c);
    if (occupied.has(key)) return false;
    if (Math.hypot(cell.c - PORTAL_COL, cell.r - PORTAL_ROW) < 2) return false;
    const ex = cell.c * TILE_SIZE + TILE_SIZE * 0.5;
    const ey = cell.r * TILE_SIZE + TILE_SIZE * 0.5;
    return Math.hypot(ex - playerSpawn.x, ey - playerSpawn.y) >= MIN_ENEMY_SPAWN_DIST_PX;
  });
  shuffle(enemyCandidates, rng);

  const enemies: EnemySpawn[] = [];
  const enemyCells: GridCell[] = [];
  for (const minDist of [6, 3, 0]) {
    for (const cell of enemyCandidates) {
      if (enemies.length >= enemyTarget) break;
      const key = cellKey(cell.r, cell.c);
      if (occupied.has(key)) continue;
      if (minDist > 0 && enemyCells.some((e) => Math.hypot(e.c - cell.c, e.r - cell.r) < minDist)) {
        continue;
      }
      occupied.add(key);
      enemyCells.push(cell);
      const kind = enemyPool[Math.floor(rng() * enemyPool.length)];
      enemies.push({
        kind,
        x: cell.c * TILE_SIZE + TILE_SIZE * 0.5,
        y: cell.r * TILE_SIZE + TILE_SIZE * 0.5,
      });
    }
    if (enemies.length >= enemyTarget) break;
  }

  // 3) Balanced pickups (3 orbs, 1 heart, 2 energy)
  const pickupKinds: PickupKind[] = ['orb', 'orb', 'orb', 'heart', 'energy', 'energy'];
  shuffle(pickupKinds, rng);
  const pickupCandidates = reachableFloor.filter((cell) => {
    const key = cellKey(cell.r, cell.c);
    if (occupied.has(key)) return false;
    return !isInSafeZone(cell.r, cell.c, 2);
  });
  shuffle(pickupCandidates, rng);

  const pickups: PickupSpawn[] = [];
  const pickupCells: GridCell[] = [];
  for (const minDist of [6, 3, 0]) {
    for (const cell of pickupCandidates) {
      if (pickups.length >= pickupKinds.length) break;
      const key = cellKey(cell.r, cell.c);
      if (occupied.has(key)) continue;
      if (minDist > 0 && pickupCells.some((p) => Math.hypot(p.c - cell.c, p.r - cell.r) < minDist)) {
        continue;
      }
      occupied.add(key);
      pickupCells.push(cell);
      pickups.push({
        kind: pickupKinds[pickups.length],
        x: cell.c * TILE_SIZE + TILE_SIZE * 0.5,
        y: cell.r * TILE_SIZE + TILE_SIZE * 0.5,
      });
    }
    if (pickups.length >= pickupKinds.length) break;
  }

  const props = populateProps(tiles, decor, occupied, biomeId, rng);
  const name = cycle > 1 ? `${biomeDef.name} ${toRoman(cycle)}` : biomeDef.name;

  return {
    id: arena,
    biomeId,
    arenaNumber: arena,
    layoutKind,
    name,
    subtitle: `Arena ${arena} · ${LAYOUT_LABELS[layoutKind]} — Sobrevive a las oleadas y cruza el portal`,
    palette: { ...biomeDef.palette },
    width: PROCEDURAL_WIDTH,
    height: PROCEDURAL_HEIGHT,
    tileSize: TILE_SIZE,
    tiles,
    decor,
    props,
    playerSpawn,
    enemies,
    pickups,
    altarPoints: [],
    portalRect,
    waves: waves.map((w) => ({
      delay: w.delay,
      spawns: w.spawns.map((s) => ({ ...s })),
    })),
  };
}
