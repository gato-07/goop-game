import type { ParsedLevel, Rect, TileType, Vec2 } from './types';

export interface TopDownMoveResult {
  hitX: boolean;
  hitY: boolean;
  onHazard: boolean;
  onBoost: boolean;
  onAltar: boolean;
  onPortal: boolean;
}

export function getTileAt(level: ParsedLevel, col: number, row: number): TileType {
  if (col < 0 || col >= level.width || row < 0 || row >= level.height) {
    return 'wall';
  }
  return level.tiles[row][col];
}

export function isWallTile(tile: TileType): boolean {
  return tile === 'wall';
}

export function moveAndCollideTopDown(
  body: Rect & { vx: number; vy: number },
  level: ParsedLevel,
  dt: number,
): TopDownMoveResult {
  const ts = level.tileSize;
  const result: TopDownMoveResult = {
    hitX: false,
    hitY: false,
    onHazard: false,
    onBoost: false,
    onAltar: false,
    onPortal: false,
  };

  // Horizontal movement
  body.x += body.vx * dt;
  const topRow = Math.floor((body.y + 1) / ts);
  const bottomRow = Math.floor((body.y + body.h - 1) / ts);

  if (body.vx > 0) {
    const rightCol = Math.floor((body.x + body.w) / ts);
    for (let r = topRow; r <= bottomRow; r++) {
      if (isWallTile(getTileAt(level, rightCol, r))) {
        body.x = rightCol * ts - body.w - 0.01;
        body.vx = 0;
        result.hitX = true;
        break;
      }
    }
  } else if (body.vx < 0) {
    const leftCol = Math.floor(body.x / ts);
    for (let r = topRow; r <= bottomRow; r++) {
      if (isWallTile(getTileAt(level, leftCol, r))) {
        body.x = (leftCol + 1) * ts + 0.01;
        body.vx = 0;
        result.hitX = true;
        break;
      }
    }
  }

  // Vertical movement
  body.y += body.vy * dt;
  const leftCol = Math.floor((body.x + 1) / ts);
  const rightCol = Math.floor((body.x + body.w - 1) / ts);

  if (body.vy > 0) {
    const bottomCheckRow = Math.floor((body.y + body.h) / ts);
    for (let c = leftCol; c <= rightCol; c++) {
      if (isWallTile(getTileAt(level, c, bottomCheckRow))) {
        body.y = bottomCheckRow * ts - body.h - 0.01;
        body.vy = 0;
        result.hitY = true;
        break;
      }
    }
  } else if (body.vy < 0) {
    const topCheckRow = Math.floor(body.y / ts);
    for (let c = leftCol; c <= rightCol; c++) {
      if (isWallTile(getTileAt(level, c, topCheckRow))) {
        body.y = (topCheckRow + 1) * ts + 0.01;
        body.vy = 0;
        result.hitY = true;
        break;
      }
    }
  }

  // Hazard overlap (tighter inset so grazing feels fair)
  const hazPadX = Math.min(6, body.w * 0.25);
  const hazPadY = Math.min(6, body.h * 0.25);
  const hazLeft = Math.floor((body.x + hazPadX) / ts);
  const hazRight = Math.floor((body.x + body.w - hazPadX) / ts);
  const hazTop = Math.floor((body.y + hazPadY) / ts);
  const hazBottom = Math.floor((body.y + body.h - hazPadY) / ts);

  for (let r = hazTop; r <= hazBottom; r++) {
    for (let c = hazLeft; c <= hazRight; c++) {
      if (getTileAt(level, c, r) === 'hazard') {
        result.onHazard = true;
        break;
      }
    }
    if (result.onHazard) break;
  }

  // Boost, altar, and portal footprint check
  const padX = Math.min(3, body.w * 0.12);
  const padY = Math.min(3, body.h * 0.12);
  const footLeft = Math.floor((body.x + padX) / ts);
  const footRight = Math.floor((body.x + body.w - padX) / ts);
  const footTop = Math.floor((body.y + padY) / ts);
  const footBottom = Math.floor((body.y + body.h - padY) / ts);

  for (let r = footTop; r <= footBottom; r++) {
    for (let c = footLeft; c <= footRight; c++) {
      const tile = getTileAt(level, c, r);
      if (tile === 'boost') result.onBoost = true;
      else if (tile === 'altar') result.onAltar = true;
      else if (tile === 'portal') result.onPortal = true;
    }
  }

  return result;
}

export function resolveSoftSeparation(
  bodies: Array<{ x: number; y: number; w: number; h: number }>,
  minDistFactor = 0.82,
  strength = 0.45,
): void {
  const count = bodies.length;
  for (let i = 0; i < count; i++) {
    const a = bodies[i];
    const ar = (a.w + a.h) * 0.25;
    let ax = a.x + a.w * 0.5;
    let ay = a.y + a.h * 0.5;

    for (let j = i + 1; j < count; j++) {
      const b = bodies[j];
      const br = (b.w + b.h) * 0.25;
      const minDist = (ar + br) * minDistFactor;
      const bx = b.x + b.w * 0.5;
      const by = b.y + b.h * 0.5;
      const dx = bx - ax;
      const dy = by - ay;
      const distSq = dx * dx + dy * dy;

      if (distSq >= minDist * minDist) continue;

      let nx: number;
      let ny: number;
      let dist: number;
      if (distSq === 0) {
        const angle = ((i * 7 + j * 13) % 16) * (Math.PI / 8);
        nx = Math.cos(angle);
        ny = Math.sin(angle);
        dist = 0;
      } else {
        dist = Math.sqrt(distSq);
        nx = dx / dist;
        ny = dy / dist;
      }

      const push = (minDist - dist) * strength * 0.5;
      const px = nx * push;
      const py = ny * push;
      a.x -= px;
      a.y -= py;
      b.x += px;
      b.y += py;
      ax -= px;
      ay -= py;
    }
  }
}

export function findWalkableSpawnAround(
  level: ParsedLevel,
  targetX: number,
  targetY: number,
  minDist: number,
  maxDist: number,
): Vec2 {
  const ts = level.tileSize;
  const lo = Math.max(0, Math.min(minDist, maxDist));
  const hi = Math.max(lo, maxDist);
  const isWalkable = (col: number, row: number): boolean => {
    if (col < 0 || col >= level.width || row < 0 || row >= level.height) return false;
    const tile = level.tiles[row][col];
    return tile === 'floor' || tile === 'boost';
  };

  for (let attempt = 0; attempt < 32; attempt++) {
    const angle = Math.random() * Math.PI * 2;
    const dist = lo + Math.random() * (hi - lo);
    const sx = targetX + Math.cos(angle) * dist;
    const sy = targetY + Math.sin(angle) * dist;
    const col = Math.floor(sx / ts);
    const row = Math.floor(sy / ts);
    if (isWalkable(col, row)) {
      return { x: col * ts + ts * 0.5, y: row * ts + ts * 0.5 };
    }
  }

  const idealDist = (lo + hi) * 0.5;
  let bestInBand: Vec2 | null = null;
  let bestInBandDiff = Infinity;
  let bestOutside: Vec2 | null = null;
  let bestOutsideDist = Infinity;
  let farthest: Vec2 | null = null;
  let farthestDist = -1;

  for (let r = 0; r < level.height; r++) {
    for (let c = 0; c < level.width; c++) {
      if (!isWalkable(c, r)) continue;
      const cx = c * ts + ts * 0.5;
      const cy = r * ts + ts * 0.5;
      const d = Math.hypot(cx - targetX, cy - targetY);

      if (d >= lo && d <= hi) {
        const diff = Math.abs(d - idealDist);
        if (diff < bestInBandDiff) {
          bestInBandDiff = diff;
          bestInBand = { x: cx, y: cy };
        }
      } else if (d >= lo && d < bestOutsideDist) {
        bestOutsideDist = d;
        bestOutside = { x: cx, y: cy };
      }

      if (d > farthestDist) {
        farthestDist = d;
        farthest = { x: cx, y: cy };
      }
    }
  }

  if (bestInBand) return bestInBand;
  if (bestOutside) return bestOutside;
  if (farthest) return farthest;
  return { x: level.playerSpawn.x, y: level.playerSpawn.y };
}
