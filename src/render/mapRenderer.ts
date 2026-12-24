import type { MapProp, ParsedLevel, Rect } from '../engine/types';

interface BiomeTheme {
  id: number;
  floorSeamLight: string;
  floorSeamDark: string;
  floorMicroA: string;
  floorMicroB: string;
  pathBase: string;
  pathAlt: string;
  pathBorder: string;
  pathMortar: string;
  mossDark: string;
  mossLight: string;
  mossSpeck: string;
  crackDark: string;
  crackGlow: string | null;
  runeColor: string;
  runeGlow: string;
  puddleBase: string;
  puddleRim: string;
  puddleGlint: string;
  wallTopHighlight: string;
  wallTopShade: string;
  wallBrickLine: string;
  wallFaceDark: string;
  wallOrnament: string;
  wallOrnamentAlt: string;
  hazardShore: string;
  hazardFoam: string;
  hazardCaustic: string;
  hazardBubble: string;
  boostBase: string;
  boostTrim: string;
  boostGlow: string;
  flameOuter: string;
  flameMid: string;
  flameCore: string;
  flameHalo: string;
  crystalDark: string;
  crystalMid: string;
  crystalLight: string;
  mushCap: string;
  mushCapLight: string;
  mushStem: string;
  fernDark: string;
  fernLight: string;
  lanternGlow: string;
  moteColor: string;
  moteCore: string;
}

const BIOME_THEMES: Record<number, BiomeTheme> = {
  1: {
    id: 1,
    floorSeamLight: 'rgba(134, 189, 128, 0.08)',
    floorSeamDark: 'rgba(8, 16, 11, 0.35)',
    floorMicroA: 'rgba(65, 99, 72, 0.45)',
    floorMicroB: 'rgba(116, 168, 84, 0.28)',
    pathBase: '#5d5342',
    pathAlt: '#6e624d',
    pathBorder: '#3b352a',
    pathMortar: 'rgba(26, 36, 26, 0.55)',
    mossDark: 'rgba(34, 84, 34, 0.65)',
    mossLight: 'rgba(101, 163, 13, 0.55)',
    mossSpeck: 'rgba(217, 249, 157, 0.45)',
    crackDark: 'rgba(10, 18, 12, 0.7)',
    crackGlow: null,
    runeColor: 'rgba(245, 158, 11, 0.55)',
    runeGlow: 'rgba(251, 191, 36, 0.22)',
    puddleBase: 'rgba(26, 72, 82, 0.72)',
    puddleRim: 'rgba(65, 107, 74, 0.65)',
    puddleGlint: 'rgba(186, 230, 253, 0.42)',
    wallTopHighlight: 'rgba(190, 242, 100, 0.22)',
    wallTopShade: 'rgba(15, 24, 12, 0.42)',
    wallBrickLine: 'rgba(20, 34, 14, 0.45)',
    wallFaceDark: 'rgba(12, 19, 11, 0.5)',
    wallOrnament: '#4d7c0f',
    wallOrnamentAlt: '#84cc16',
    hazardShore: '#2a3a18',
    hazardFoam: 'rgba(190, 242, 100, 0.48)',
    hazardCaustic: 'rgba(163, 230, 53, 0.24)',
    hazardBubble: 'rgba(217, 249, 157, 0.65)',
    boostBase: '#2d3b1e',
    boostTrim: '#f59e0b',
    boostGlow: '#fde68a',
    flameOuter: 'rgba(234, 88, 12, 0.92)',
    flameMid: 'rgba(245, 158, 11, 0.95)',
    flameCore: 'rgba(254, 243, 199, 0.98)',
    flameHalo: 'rgba(251, 146, 60, 0.28)',
    crystalDark: '#b45309',
    crystalMid: '#f59e0b',
    crystalLight: '#fde68a',
    mushCap: '#d97706',
    mushCapLight: '#fcd34d',
    mushStem: '#d6d3c4',
    fernDark: '#166534',
    fernLight: '#4d7c0f',
    lanternGlow: 'rgba(251, 191, 36, 0.26)',
    moteColor: 'rgba(250, 204, 21, 0.5)',
    moteCore: 'rgba(254, 249, 195, 0.95)',
  },
  2: {
    id: 2,
    floorSeamLight: 'rgba(125, 211, 252, 0.1)',
    floorSeamDark: 'rgba(5, 9, 20, 0.45)',
    floorMicroA: 'rgba(56, 78, 128, 0.42)',
    floorMicroB: 'rgba(56, 189, 248, 0.16)',
    pathBase: '#23335a',
    pathAlt: '#2d4170',
    pathBorder: '#38bdf8',
    pathMortar: 'rgba(12, 18, 34, 0.65)',
    mossDark: 'rgba(15, 62, 82, 0.62)',
    mossLight: 'rgba(45, 152, 168, 0.4)',
    mossSpeck: 'rgba(125, 211, 252, 0.35)',
    crackDark: 'rgba(4, 8, 18, 0.78)',
    crackGlow: 'rgba(56, 189, 248, 0.14)',
    runeColor: 'rgba(56, 189, 248, 0.62)',
    runeGlow: 'rgba(103, 232, 249, 0.24)',
    puddleBase: 'rgba(14, 74, 110, 0.78)',
    puddleRim: 'rgba(56, 189, 248, 0.32)',
    puddleGlint: 'rgba(186, 230, 253, 0.55)',
    wallTopHighlight: 'rgba(125, 211, 252, 0.24)',
    wallTopShade: 'rgba(8, 12, 28, 0.48)',
    wallBrickLine: 'rgba(12, 18, 42, 0.52)',
    wallFaceDark: 'rgba(8, 10, 24, 0.55)',
    wallOrnament: '#0284c7',
    wallOrnamentAlt: '#7dd3fc',
    hazardShore: '#172540',
    hazardFoam: 'rgba(125, 211, 252, 0.52)',
    hazardCaustic: 'rgba(103, 232, 249, 0.26)',
    hazardBubble: 'rgba(207, 250, 254, 0.7)',
    boostBase: '#17254a',
    boostTrim: '#38bdf8',
    boostGlow: '#bae6fd',
    flameOuter: 'rgba(14, 165, 233, 0.9)',
    flameMid: 'rgba(56, 189, 248, 0.95)',
    flameCore: 'rgba(224, 242, 254, 0.98)',
    flameHalo: 'rgba(56, 189, 248, 0.28)',
    crystalDark: '#0369a1',
    crystalMid: '#38bdf8',
    crystalLight: '#e0f2fe',
    mushCap: '#0e7490',
    mushCapLight: '#67e8f9',
    mushStem: '#cbd5e1',
    fernDark: '#0f4c5c',
    fernLight: '#0891b2',
    lanternGlow: 'rgba(103, 232, 249, 0.25)',
    moteColor: 'rgba(56, 189, 248, 0.48)',
    moteCore: 'rgba(224, 242, 254, 0.92)',
  },
  3: {
    id: 3,
    floorSeamLight: 'rgba(244, 63, 94, 0.09)',
    floorSeamDark: 'rgba(10, 4, 8, 0.52)',
    floorMicroA: 'rgba(82, 32, 56, 0.48)',
    floorMicroB: 'rgba(244, 63, 94, 0.16)',
    pathBase: '#6f142a',
    pathAlt: '#881933',
    pathBorder: '#eab308',
    pathMortar: 'rgba(42, 8, 18, 0.55)',
    mossDark: 'rgba(46, 20, 32, 0.72)',
    mossLight: 'rgba(136, 19, 55, 0.45)',
    mossSpeck: 'rgba(251, 146, 60, 0.35)',
    crackDark: 'rgba(12, 4, 8, 0.85)',
    crackGlow: 'rgba(249, 115, 22, 0.52)',
    runeColor: 'rgba(244, 63, 94, 0.64)',
    runeGlow: 'rgba(251, 113, 133, 0.25)',
    puddleBase: 'rgba(28, 10, 16, 0.88)',
    puddleRim: '#52525b',
    puddleGlint: 'rgba(251, 146, 60, 0.55)',
    wallTopHighlight: 'rgba(251, 113, 133, 0.22)',
    wallTopShade: 'rgba(16, 5, 10, 0.5)',
    wallBrickLine: 'rgba(24, 8, 16, 0.55)',
    wallFaceDark: 'rgba(14, 4, 10, 0.58)',
    wallOrnament: '#9f1239',
    wallOrnamentAlt: '#f43f5e',
    hazardShore: '#2a0f18',
    hazardFoam: 'rgba(251, 146, 60, 0.58)',
    hazardCaustic: 'rgba(253, 186, 116, 0.26)',
    hazardBubble: 'rgba(254, 215, 170, 0.75)',
    boostBase: '#3b1020',
    boostTrim: '#f43f5e',
    boostGlow: '#fecdd3',
    flameOuter: 'rgba(220, 38, 38, 0.94)',
    flameMid: 'rgba(249, 115, 22, 0.96)',
    flameCore: 'rgba(254, 240, 138, 0.98)',
    flameHalo: 'rgba(249, 115, 22, 0.3)',
    crystalDark: '#9f1239',
    crystalMid: '#f43f5e',
    crystalLight: '#fecdd3',
    mushCap: '#881337',
    mushCapLight: '#fb7185',
    mushStem: '#a89f9e',
    fernDark: '#3f1d2e',
    fernLight: '#9f1239',
    lanternGlow: 'rgba(251, 146, 60, 0.28)',
    moteColor: 'rgba(249, 115, 22, 0.58)',
    moteCore: 'rgba(254, 240, 138, 0.95)',
  },
};

function getTheme(levelId: number): BiomeTheme {
  return BIOME_THEMES[levelId] ?? BIOME_THEMES[1];
}

function hash2D(r: number, c: number, salt = 0): number {
  let h = (r * 73856093) ^ (c * 19349663) ^ (salt * 83492791);
  h = ((h >>> 16) ^ h) * 0x45d9f3b;
  h = ((h >>> 16) ^ h) * 0x45d9f3b;
  h = (h >>> 16) ^ h;
  return h >>> 0;
}

function hash01(r: number, c: number, salt = 0): number {
  return (hash2D(r, c, salt) & 0xffff) / 65536;
}

function isWall(level: ParsedLevel, r: number, c: number): boolean {
  if (r < 0 || c < 0 || r >= level.height || c >= level.width) return true;
  return level.tiles[r][c] === 'wall';
}

function isHazard(level: ParsedLevel, r: number, c: number): boolean {
  if (r < 0 || c < 0 || r >= level.height || c >= level.width) return false;
  return level.tiles[r][c] === 'hazard';
}

function isPathDecor(level: ParsedLevel, r: number, c: number): boolean {
  if (r < 0 || c < 0 || r >= level.height || c >= level.width) return false;
  return level.decor[r][c] === 'path';
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  rad: number,
): void {
  const r = Math.min(rad, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawFloorTile(
  ctx: CanvasRenderingContext2D,
  level: ParsedLevel,
  theme: BiomeTheme,
  biomeId: number,
  r: number,
  c: number,
  x: number,
  y: number,
  ts: number,
  worldTime: number,
): void {
  const alt = (r + c) % 2 === 0;
  ctx.fillStyle = alt ? level.palette.floorBase : level.palette.floorAlt;
  ctx.fillRect(x, y, ts, ts);

  // Subtle stone mortar bevel
  ctx.fillStyle = theme.floorSeamLight;
  ctx.fillRect(x, y, ts, 1);
  ctx.fillRect(x, y, 1, ts);
  ctx.fillStyle = theme.floorSeamDark;
  ctx.fillRect(x, y + ts - 1, ts, 1);
  ctx.fillRect(x + ts - 1, y, 1, ts);

  // Biome-specific subtle floor stonework micro-details
  const h = hash01(r, c, 11);
  const h2 = hash01(r, c, 23);
  if (biomeId === 1) {
    if (h > 0.42) {
      // Pebbles
      ctx.fillStyle = theme.floorMicroA;
      ctx.fillRect(x + 6 + h2 * 18, y + 8 + ((h * 37) % 16), 3, 2);
      if (h > 0.72) {
        ctx.fillRect(x + 20 - h2 * 10, y + 22 + ((h * 19) % 8), 2, 2);
      }
    }
    if (h2 > 0.58) {
      // Tiny grass tufts
      const gx = x + 6 + ((h * 41) % 22);
      const gy = y + 10 + ((h2 * 29) % 18);
      ctx.fillStyle = theme.floorMicroB;
      ctx.fillRect(gx, gy, 1.5, 4);
      ctx.fillRect(gx + 3, gy + 1, 1.5, 3);
    }
  } else if (biomeId === 2) {
    // Geometric stone slab inlays
    if ((r + c) % 3 === 0 || h > 0.65) {
      ctx.strokeStyle = theme.floorMicroA;
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 4.5, y + 4.5, ts - 9, ts - 9);
    }
    if (h2 > 0.76) {
      const cx = x + ts * 0.5;
      const cy = y + ts * 0.5;
      ctx.fillStyle = theme.floorMicroB;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 3);
      ctx.lineTo(cx + 3, cy);
      ctx.lineTo(cx, cy + 3);
      ctx.lineTo(cx - 3, cy);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    // Volcanic obsidian veins
    if (h > 0.5) {
      ctx.strokeStyle = h > 0.8 ? theme.floorMicroB : theme.floorMicroA;
      ctx.lineWidth = 1;
      ctx.beginPath();
      const sx = x + 3 + h2 * 12;
      const sy = y + 4 + ((h * 13) % 14);
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 8 + h * 7, sy + 6);
      ctx.lineTo(sx + 15 + h2 * 8, sy + 14);
      ctx.stroke();
    }
    if (h2 > 0.84) {
      ctx.fillStyle = 'rgba(251, 146, 60, 0.14)';
      ctx.fillRect(x + 8 + h * 16, y + 8 + h2 * 16, 2, 2);
    }
  }

  const decor = level.decor[r][c];
  if (decor === 'none') return;

  if (decor === 'path') {
    drawPathDecor(ctx, level, theme, biomeId, r, c, x, y, ts);
  } else if (decor === 'moss') {
    drawMossDecor(ctx, theme, r, c, x, y, ts);
  } else if (decor === 'cracked') {
    drawCrackedDecor(ctx, theme, r, c, x, y, ts, worldTime);
  } else if (decor === 'rune') {
    drawRuneDecor(ctx, theme, r, c, x, y, ts, worldTime);
  } else if (decor === 'puddle') {
    drawPuddleDecor(ctx, biomeId, theme, r, c, x, y, ts, worldTime);
  }
}

function drawPathDecor(
  ctx: CanvasRenderingContext2D,
  level: ParsedLevel,
  theme: BiomeTheme,
  biomeId: number,
  r: number,
  c: number,
  x: number,
  y: number,
  ts: number,
): void {
  const n = isPathDecor(level, r - 1, c);
  const s = isPathDecor(level, r + 1, c);
  const w = isPathDecor(level, r, c - 1);
  const e = isPathDecor(level, r, c + 1);

  if (biomeId === 1) {
    // Sunlit rounded cobblestones
    ctx.fillStyle = theme.pathMortar;
    ctx.fillRect(x + (w ? 0 : 2), y + (n ? 0 : 2), ts - (w ? 0 : 2) - (e ? 0 : 2), ts - (n ? 0 : 2) - (s ? 0 : 2));
    const stones = [
      { ox: 2, oy: 2, sw: 15, sh: 14 },
      { ox: 19, oy: 2, sw: 15, sh: 15 },
      { ox: 2, oy: 19, sw: 13, sh: 15 },
      { ox: 17, oy: 19, sw: 17, sh: 15 },
    ];
    for (let i = 0; i < stones.length; i++) {
      const st = stones[i];
      const v = hash01(r, c, 40 + i);
      ctx.fillStyle = v > 0.5 ? theme.pathAlt : theme.pathBase;
      drawRoundedRect(ctx, x + st.ox, y + st.oy, st.sw, st.sh, 3.5);
      ctx.fill();
      ctx.fillStyle = 'rgba(254, 243, 199, 0.1)';
      ctx.fillRect(x + st.ox + 2, y + st.oy + 1, st.sw - 4, 2);
      ctx.fillStyle = theme.pathBorder;
      ctx.globalAlpha = 0.25;
      ctx.fillRect(x + st.ox + 2, y + st.oy + st.sh - 2, st.sw - 4, 1.5);
      ctx.globalAlpha = 1;
    }
  } else if (biomeId === 2) {
    // Cobalt mosaic flagstones
    ctx.fillStyle = theme.pathMortar;
    ctx.fillRect(x, y, ts, ts);
    ctx.fillStyle = (r + c) % 2 === 0 ? theme.pathBase : theme.pathAlt;
    ctx.fillRect(x + 1, y + 1, ts - 2, ts - 2);
    // Subtle diamond mosaic tile center
    const cx = x + ts * 0.5;
    const cy = y + ts * 0.5;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.13)';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 8);
    ctx.lineTo(cx + 8, cy);
    ctx.lineTo(cx, cy + 8);
    ctx.lineTo(cx - 8, cy);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.18)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 3.5, y + 3.5, ts - 7, ts - 7);
    // Exposed outer border glow trim
    ctx.fillStyle = theme.pathBorder;
    ctx.globalAlpha = 0.48;
    if (!n) ctx.fillRect(x, y, ts, 2);
    if (!s) ctx.fillRect(x, y + ts - 2, ts, 2);
    if (!w) ctx.fillRect(x, y, 2, ts);
    if (!e) ctx.fillRect(x + ts - 2, y, 2, ts);
    ctx.globalAlpha = 1;
  } else {
    // Royal crimson carpet with embroidered golden trim on exposed borders
    ctx.fillStyle = (r + c) % 2 === 0 ? theme.pathBase : theme.pathAlt;
    ctx.fillRect(x, y, ts, ts);
    // Woven diamond damask motif
    const cx = x + ts * 0.5;
    const cy = y + ts * 0.5;
    ctx.strokeStyle = 'rgba(159, 18, 57, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, y + 4);
    ctx.lineTo(x + ts - 4, cy);
    ctx.lineTo(cx, y + ts - 4);
    ctx.lineTo(x + 4, cy);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 4);
    ctx.lineTo(cx + 4, cy);
    ctx.lineTo(cx, cy + 4);
    ctx.lineTo(cx - 4, cy);
    ctx.closePath();
    ctx.fill();
    // Outer royal gold embroidery
    if (!n || !s || !w || !e) {
      ctx.fillStyle = theme.pathBorder;
      if (!n) {
        ctx.fillRect(x, y, ts, 3);
        ctx.fillStyle = 'rgba(254, 240, 138, 0.45)';
        ctx.fillRect(x, y + 5, ts, 1);
        ctx.fillStyle = theme.pathBorder;
      }
      if (!s) {
        ctx.fillRect(x, y + ts - 3, ts, 3);
        ctx.fillStyle = 'rgba(254, 240, 138, 0.45)';
        ctx.fillRect(x, y + ts - 6, ts, 1);
        ctx.fillStyle = theme.pathBorder;
      }
      if (!w) {
        ctx.fillRect(x, y, 3, ts);
        ctx.fillStyle = 'rgba(254, 240, 138, 0.45)';
        ctx.fillRect(x + 5, y, 1, ts);
        ctx.fillStyle = theme.pathBorder;
      }
      if (!e) {
        ctx.fillRect(x + ts - 3, y, 3, ts);
        ctx.fillStyle = 'rgba(254, 240, 138, 0.45)';
        ctx.fillRect(x + ts - 6, y, 1, ts);
      }
    }
  }
}

function drawMossDecor(
  ctx: CanvasRenderingContext2D,
  theme: BiomeTheme,
  r: number,
  c: number,
  x: number,
  y: number,
  ts: number,
): void {
  const h1 = hash01(r, c, 71);
  const h2 = hash01(r, c, 73);
  const h3 = hash01(r, c, 79);
  ctx.fillStyle = theme.mossDark;
  ctx.beginPath();
  ctx.arc(x + 8 + h1 * 18, y + 10 + h2 * 14, 7 + h3 * 5, 0, Math.PI * 2);
  ctx.arc(x + 12 + h2 * 16, y + 18 + h1 * 10, 6 + h1 * 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = theme.mossLight;
  ctx.beginPath();
  ctx.arc(x + 10 + h1 * 14, y + 9 + h3 * 12, 4 + h2 * 3, 0, Math.PI * 2);
  ctx.arc(x + 22 - h3 * 10, y + 20 - h2 * 8, 3.5 + h1 * 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = theme.mossSpeck;
  ctx.fillRect(x + 8 + h3 * 18, y + 8 + h1 * 18, 2, 2);
  if (h2 > 0.45) {
    ctx.fillRect(x + 6 + h2 * 22, y + 12 + h3 * 14, 1.5, 1.5);
  }
  // Suppress unused ts warning cleanly by scaling subtle third patch
  if (h1 > 0.72) {
    ctx.fillStyle = theme.mossDark;
    ctx.beginPath();
    ctx.arc(x + ts * 0.72, y + ts * 0.28, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCrackedDecor(
  ctx: CanvasRenderingContext2D,
  theme: BiomeTheme,
  r: number,
  c: number,
  x: number,
  y: number,
  ts: number,
  worldTime: number,
): void {
  const cx = x + ts * (0.35 + hash01(r, c, 91) * 0.3);
  const cy = y + ts * (0.35 + hash01(r, c, 97) * 0.3);
  const a1 = hash01(r, c, 101) * Math.PI * 2;
  const drawBranches = (): void => {
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const ang = a1 + i * (Math.PI * 0.5) + hash01(r, c, 110 + i) * 0.5;
      const len1 = 6 + hash01(r, c, 120 + i) * 6;
      const len2 = len1 + 5 + hash01(r, c, 130 + i) * 5;
      const mx = cx + Math.cos(ang) * len1;
      const my = cy + Math.sin(ang) * len1;
      const ex = cx + Math.cos(ang + 0.24) * len2;
      const ey = cy + Math.sin(ang + 0.24) * len2;
      ctx.moveTo(cx, cy);
      ctx.lineTo(mx, my);
      ctx.lineTo(ex, ey);
    }
    ctx.stroke();
  };

  if (theme.crackGlow) {
    const pulse = 0.55 + Math.sin(worldTime * 2.2 + r * 0.7 + c * 0.5) * 0.3;
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = theme.crackGlow;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    drawBranches();
    ctx.restore();
  }

  ctx.strokeStyle = theme.crackDark;
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  drawBranches();
}

function drawRuneDecor(
  ctx: CanvasRenderingContext2D,
  theme: BiomeTheme,
  r: number,
  c: number,
  x: number,
  y: number,
  ts: number,
  worldTime: number,
): void {
  const cx = x + ts * 0.5;
  const cy = y + ts * 0.5;
  const phase = (r * 0.9 + c * 1.1) % (Math.PI * 2);
  const pulse = 0.72 + Math.sin(worldTime * 2.4 + phase) * 0.28;

  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = theme.runeGlow;
  ctx.beginPath();
  ctx.arc(cx, cy, ts * 0.44, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = theme.runeColor;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, ts * 0.39, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, ts * 0.22, 0, Math.PI * 2);
  ctx.stroke();

  const rot = worldTime * 0.35 + phase;
  for (let i = 0; i < 4; i++) {
    const a = rot + (i * Math.PI) / 2;
    const ix = cx + Math.cos(a) * ts * 0.22;
    const iy = cy + Math.sin(a) * ts * 0.22;
    const ox = cx + Math.cos(a) * ts * 0.39;
    const oy = cy + Math.sin(a) * ts * 0.39;
    ctx.beginPath();
    ctx.moveTo(ix, iy);
    ctx.lineTo(ox, oy);
    ctx.stroke();
  }
  ctx.fillStyle = theme.runeColor;
  ctx.beginPath();
  ctx.arc(cx, cy, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPuddleDecor(
  ctx: CanvasRenderingContext2D,
  levelId: number,
  theme: BiomeTheme,
  r: number,
  c: number,
  x: number,
  y: number,
  ts: number,
  worldTime: number,
): void {
  if (levelId === 3) {
    // Forged dungeon iron floor grate over glowing magma pit
    ctx.fillStyle = theme.puddleBase;
    drawRoundedRect(ctx, x + 2, y + 2, ts - 4, ts - 4, 3);
    ctx.fill();

    const heat = 0.28 + Math.sin(worldTime * 3.1 + r * 0.8 + c * 1.2) * 0.14;
    const grad = ctx.createRadialGradient(
      x + ts * 0.5,
      y + ts * 0.5,
      2,
      x + ts * 0.5,
      y + ts * 0.5,
      ts * 0.48,
    );
    grad.addColorStop(0, `rgba(251, 146, 60, ${heat})`);
    grad.addColorStop(1, 'rgba(153, 27, 27, 0.08)');
    ctx.fillStyle = grad;
    ctx.fillRect(x + 3, y + 3, ts - 6, ts - 6);

    // Iron bars
    ctx.fillStyle = '#3f3f46';
    for (let i = 1; i <= 4; i++) {
      ctx.fillRect(x + i * 7 - 1, y + 3, 2.2, ts - 6);
    }
    ctx.fillStyle = '#27272a';
    ctx.fillRect(x + 3, y + ts * 0.5 - 1.5, ts - 6, 3);
    ctx.strokeStyle = theme.puddleRim;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 3, y + 3, ts - 6, ts - 6);
    return;
  }

  // Shallow reflecting pool with animated concentric ripples
  const cx = x + ts * 0.5;
  const cy = y + ts * 0.5;
  ctx.fillStyle = theme.puddleRim;
  ctx.beginPath();
  ctx.ellipse(cx, cy, ts * 0.46, ts * 0.39, 0.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = theme.puddleBase;
  ctx.beginPath();
  ctx.ellipse(cx, cy, ts * 0.41, ts * 0.34, 0.2, 0, Math.PI * 2);
  ctx.fill();

  const phase = (worldTime * 0.9 + hash01(r, c, 151) * 3) % 1;
  ctx.strokeStyle = theme.puddleGlint;
  ctx.globalAlpha = (1 - phase) * 0.55;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 4 + phase * ts * 0.3, 3 + phase * ts * 0.22, 0.2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Specular highlight glint
  ctx.fillStyle = theme.puddleGlint;
  ctx.globalAlpha = 0.35;
  ctx.beginPath();
  ctx.ellipse(cx - 5, cy - 4, 5, 2, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawHazardTile(
  ctx: CanvasRenderingContext2D,
  level: ParsedLevel,
  theme: BiomeTheme,
  r: number,
  c: number,
  x: number,
  y: number,
  ts: number,
  worldTime: number,
): void {
  const n = isHazard(level, r - 1, c);
  const s = isHazard(level, r + 1, c);
  const w = isHazard(level, r, c - 1);
  const e = isHazard(level, r, c + 1);

  ctx.fillStyle = level.palette.hazardBase;
  ctx.fillRect(x, y, ts, ts);

  // Subtle depth shimmer pulse
  const wave = Math.sin(worldTime * 2.2 + c * 0.65 + r * 0.55) * 0.5 + 0.5;
  ctx.fillStyle = theme.hazardCaustic;
  ctx.globalAlpha = 0.45 + wave * 0.45;
  const bandOff = ((worldTime * 14 + r * 9 + c * 7) % ts) - ts * 0.5;
  ctx.beginPath();
  ctx.moveTo(x + Math.max(0, bandOff), y);
  ctx.lineTo(x + Math.min(ts, bandOff + 14), y);
  ctx.lineTo(x + Math.min(ts, bandOff + 6), y + ts);
  ctx.lineTo(x + Math.max(0, bandOff - 8), y + ts);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  // Auto-edged perimeter shoreline / crust & glowing foam
  const shoreW = 4;
  ctx.fillStyle = theme.hazardShore;
  if (!n) ctx.fillRect(x, y, ts, shoreW);
  if (!s) ctx.fillRect(x, y + ts - shoreW, ts, shoreW);
  if (!w) ctx.fillRect(x, y, shoreW, ts);
  if (!e) ctx.fillRect(x + ts - shoreW, y, shoreW, ts);

  ctx.fillStyle = theme.hazardFoam;
  ctx.globalAlpha = 0.55 + Math.sin(worldTime * 3.0 + r + c) * 0.25;
  if (!n) ctx.fillRect(x + (w ? 0 : shoreW), y + shoreW, ts - (w ? 0 : shoreW) - (e ? 0 : shoreW), 2);
  if (!s) ctx.fillRect(x + (w ? 0 : shoreW), y + ts - shoreW - 2, ts - (w ? 0 : shoreW) - (e ? 0 : shoreW), 2);
  if (!w) ctx.fillRect(x + shoreW, y + (n ? 0 : shoreW), 2, ts - (n ? 0 : shoreW) - (s ? 0 : shoreW));
  if (!e) ctx.fillRect(x + ts - shoreW - 2, y + (n ? 0 : shoreW), 2, ts - (n ? 0 : shoreW) - (s ? 0 : shoreW));
  ctx.globalAlpha = 1;

  // Rising animated surface bubbles on subset of tiles
  const seed = hash01(r, c, 211);
  if (seed > 0.35) {
    const cycle = (worldTime * (0.45 + seed * 0.35) + seed * 5) % 1;
    const bx = x + 9 + hash01(r, c, 223) * (ts - 18);
    const by = y + 9 + hash01(r, c, 227) * (ts - 18) - cycle * 3;
    const br = 1.5 + Math.sin(cycle * Math.PI) * 3.2;
    ctx.strokeStyle = theme.hazardBubble;
    ctx.globalAlpha = (1 - cycle) * 0.85;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function drawBoostPad(
  ctx: CanvasRenderingContext2D,
  theme: BiomeTheme,
  x: number,
  y: number,
  ts: number,
  worldTime: number,
): void {
  const cx = x + ts * 0.5;
  const cy = y + ts * 0.5;

  // Base metallic stone recess
  ctx.fillStyle = theme.boostBase;
  drawRoundedRect(ctx, x + 2, y + 2, ts - 4, ts - 4, 6);
  ctx.fill();

  ctx.strokeStyle = theme.boostTrim;
  ctx.lineWidth = 1.8;
  drawRoundedRect(ctx, x + 3, y + 3, ts - 6, ts - 6, 5);
  ctx.stroke();

  // Pulsing concentric boost chevrons / rings
  for (let i = 0; i < 2; i++) {
    const p = (worldTime * 1.45 + i * 0.5) % 1;
    const rad = 3 + p * (ts * 0.38);
    ctx.strokeStyle = theme.boostGlow;
    ctx.globalAlpha = (1 - p) * 0.85;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - rad);
    ctx.lineTo(cx + rad, cy);
    ctx.lineTo(cx, cy + rad);
    ctx.lineTo(cx - rad, cy);
    ctx.closePath();
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = theme.boostTrim;
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawWallDropShadows(
  ctx: CanvasRenderingContext2D,
  level: ParsedLevel,
  r: number,
  c: number,
  x: number,
  y: number,
  ts: number,
): void {
  // South shadow strip cast onto non-wall floor tile below
  if (!isWall(level, r + 1, c)) {
    const sy = y + ts;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.fillRect(x, sy, ts, 5);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
    ctx.fillRect(x, sy + 5, ts, 6);
  }
  // East shadow strip cast onto non-wall floor tile right
  if (!isWall(level, r, c + 1)) {
    const sx = x + ts;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.fillRect(sx, y + 4, 4, ts - 4);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
    ctx.fillRect(sx + 4, y + 6, 4, ts - 6);
  }
}

function drawAutoTiledWall(
  ctx: CanvasRenderingContext2D,
  level: ParsedLevel,
  theme: BiomeTheme,
  biomeId: number,
  r: number,
  c: number,
  x: number,
  y: number,
  ts: number,
): void {
  const n = isWall(level, r - 1, c);
  const s = isWall(level, r + 1, c);
  const w = isWall(level, r, c - 1);
  const e = isWall(level, r, c + 1);

  const capH = s ? ts : Math.round(ts * 0.62);
  const faceH = ts - capH;

  // Continuous wall top cap
  ctx.fillStyle = level.palette.wallTop;
  ctx.fillRect(x, y, ts, capH);

  // Subtle top masonry joints so solid clusters read as carved stone blocks
  ctx.fillStyle = theme.wallBrickLine;
  ctx.fillRect(x, y + Math.floor(capH * 0.5), ts, 1);
  const offset = r % 2 === 0 ? Math.floor(ts * 0.5) : Math.floor(ts * 0.28);
  ctx.fillRect(x + offset, y, 1, Math.floor(capH * 0.5));
  if (s) {
    ctx.fillRect(x + (r % 2 === 0 ? 8 : ts - 10), y + Math.floor(capH * 0.5), 1, ts - Math.floor(capH * 0.5));
  }

  // Deterministic subtle top stone variation
  const shade = hash01(r, c, 307);
  if (shade > 0.62) {
    ctx.fillStyle = theme.wallTopHighlight;
    ctx.globalAlpha = 0.25;
    ctx.fillRect(x + 2, y + 2, ts - 4, capH - 4);
    ctx.globalAlpha = 1;
  } else if (shade < 0.26) {
    ctx.fillStyle = theme.wallTopShade;
    ctx.globalAlpha = 0.22;
    ctx.fillRect(x + 2, y + 2, ts - 4, capH - 4);
    ctx.globalAlpha = 1;
  }

  // Exposed top-edge bevel highlights and dark seam edges
  ctx.fillStyle = theme.wallTopHighlight;
  if (!n) ctx.fillRect(x, y, ts, 2.5);
  if (!w) ctx.fillRect(x, y, 2.5, capH);

  ctx.fillStyle = theme.wallTopShade;
  if (!e) ctx.fillRect(x + ts - 2.5, y, 2.5, capH);
  if (!s) {
    // Crisp bevel ledge separating top cap from front cliff face
    ctx.fillStyle = theme.wallTopHighlight;
    ctx.fillRect(x, y + capH - 2, ts, 2);

    // Southern vertical cliff face
    const fy = y + capH;
    ctx.fillStyle = level.palette.wallFront;
    ctx.fillRect(x, fy, ts, faceH);

    // Horizontal & vertical masonry brick courses on front face
    ctx.fillStyle = theme.wallBrickLine;
    const midY = fy + Math.floor(faceH * 0.5);
    ctx.fillRect(x, midY, ts, 1);
    ctx.fillRect(x + ((c % 2) * 9 + 9), fy, 1, midY - fy);
    ctx.fillRect(x + ((c % 2) * 10 + 16), midY, 1, faceH - (midY - fy));

    // Bottom dark plinth trim
    ctx.fillStyle = theme.wallFaceDark;
    ctx.fillRect(x, y + ts - 3, ts, 3);

    // Biome-specific wall face ornaments
    const orn = hash01(r, c, 331);
    if (biomeId === 1 && orn > 0.36) {
      // Hanging forest moss vines
      const vx = x + 6 + orn * 16;
      const vl = 5 + hash01(r, c, 347) * (faceH - 5);
      ctx.fillStyle = theme.wallOrnament;
      ctx.fillRect(vx, fy, 3, vl);
      ctx.fillStyle = theme.wallOrnamentAlt;
      ctx.fillRect(vx + 0.5, fy, 2, vl * 0.65);
      if (orn > 0.68) {
        ctx.fillStyle = theme.wallOrnament;
        ctx.fillRect(vx + 8, fy, 2.5, Math.max(4, vl - 3));
      }
    } else if (biomeId === 2 && orn > 0.42) {
      // Carved cobalt geometric trim / glowing glyph slit
      ctx.fillStyle = theme.wallOrnament;
      ctx.fillRect(x + 6, fy + 3, ts - 12, 2);
      ctx.fillStyle = theme.wallOrnamentAlt;
      ctx.globalAlpha = 0.65;
      ctx.fillRect(x + ts * 0.5 - 2, fy + 5, 4, 5);
      ctx.globalAlpha = 1;
    } else if (biomeId === 3 && orn > 0.38) {
      // Forged iron rivets & crimson trim
      ctx.fillStyle = theme.wallOrnament;
      ctx.fillRect(x, fy + 1, ts, 2);
      ctx.fillStyle = '#52525b';
      ctx.fillRect(x + 4, fy + faceH - 6, 3, 3);
      ctx.fillRect(x + ts - 7, fy + faceH - 6, 3, 3);
      if (orn > 0.72) {
        ctx.fillStyle = theme.wallOrnamentAlt;
        ctx.globalAlpha = 0.55;
        ctx.fillRect(x + ts * 0.5 - 3, fy + 5, 6, 2);
        ctx.globalAlpha = 1;
      }
    }
  }
}

function drawAltarStructure(
  ctx: CanvasRenderingContext2D,
  theme: BiomeTheme,
  cx: number,
  cy: number,
  ts: number,
  worldTime: number,
): void {
  const pulse = 0.75 + Math.sin(worldTime * 2.5) * 0.25;

  // Soft outer aura under dais (no shadowBlur)
  const aura = ctx.createRadialGradient(cx, cy, 4, cx, cy, ts * 1.35);
  aura.addColorStop(0, theme.runeGlow);
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(cx, cy, ts * 1.35, 0, Math.PI * 2);
  ctx.fill();

  // Stepped stone dais
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  drawRoundedRect(ctx, cx - ts * 0.92, cy - ts * 0.78 + 4, ts * 1.84, ts * 1.62, 10);
  ctx.fill();

  ctx.fillStyle = '#2d2b36';
  drawRoundedRect(ctx, cx - ts * 0.88, cy - ts * 0.82, ts * 1.76, ts * 1.64, 9);
  ctx.fill();
  ctx.strokeStyle = theme.runeColor;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.fillStyle = '#3f3c4a';
  drawRoundedRect(ctx, cx - ts * 0.64, cy - ts * 0.6, ts * 1.28, ts * 1.2, 7);
  ctx.fill();

  // Engraved pulsing ring
  ctx.strokeStyle = theme.crystalMid;
  ctx.globalAlpha = pulse;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, ts * 0.42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Corner flickering candles
  const offsets = [
    [-ts * 0.7, -ts * 0.62],
    [ts * 0.7, -ts * 0.62],
    [-ts * 0.7, ts * 0.56],
    [ts * 0.7, ts * 0.56],
  ];
  for (let i = 0; i < offsets.length; i++) {
    const ox = cx + offsets[i][0];
    const oy = cy + offsets[i][1];
    const fl = Math.sin(worldTime * 11 + i * 2.1) * 1.2;
    ctx.fillStyle = '#e7e5e4';
    ctx.fillRect(ox - 2, oy - 4, 4, 6);
    const cg = ctx.createRadialGradient(ox, oy - 6, 0.5, ox, oy - 6, 12 + fl);
    cg.addColorStop(0, theme.flameHalo);
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(ox, oy - 6, 12 + fl, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = theme.flameMid;
    ctx.beginPath();
    ctx.arc(ox, oy - 6, 2.4 + fl * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = theme.flameCore;
    ctx.beginPath();
    ctx.arc(ox, oy - 6.5, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Levitating faceted crystal
  const bob = Math.sin(worldTime * 2.8) * 3.5;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 5, 8, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  const gy = cy - 6 + bob;
  ctx.fillStyle = theme.crystalDark;
  ctx.beginPath();
  ctx.moveTo(cx, gy - 13);
  ctx.lineTo(cx + 9, gy);
  ctx.lineTo(cx, gy + 11);
  ctx.lineTo(cx - 9, gy);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = theme.crystalMid;
  ctx.beginPath();
  ctx.moveTo(cx, gy - 13);
  ctx.lineTo(cx - 1, gy + 11);
  ctx.lineTo(cx - 9, gy);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = theme.crystalLight;
  ctx.beginPath();
  ctx.moveTo(cx, gy - 13);
  ctx.lineTo(cx + 3, gy - 2);
  ctx.lineTo(cx - 3, gy - 2);
  ctx.closePath();
  ctx.fill();
}

function drawPortalStructure(
  ctx: CanvasRenderingContext2D,
  theme: BiomeTheme,
  rect: Rect,
  worldTime: number,
  arenaCleared: boolean,
): void {
  const cx = rect.x + rect.w * 0.5;
  const cy = rect.y + rect.h * 0.5;
  const rOuter = rect.w * 0.88;

  // Ground halo when cleared
  if (arenaCleared) {
    const pulse = 0.8 + Math.sin(worldTime * 3.8) * 0.2;
    const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, rOuter * 1.9);
    glow.addColorStop(0, `rgba(167, 243, 208, ${0.42 * pulse})`);
    glow.addColorStop(0.5, theme.runeGlow);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter * 1.9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stepped circular stone shrine rim
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.arc(cx, cy + 3, rOuter + 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#292933';
  ctx.beginPath();
  ctx.arc(cx, cy, rOuter, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = arenaCleared ? '#6ee7b7' : theme.runeColor;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  ctx.fillStyle = '#181822';
  ctx.beginPath();
  ctx.arc(cx, cy, rOuter * 0.72, 0, Math.PI * 2);
  ctx.fill();

  if (arenaCleared) {
    // Active swirling vortex
    const vGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, rOuter * 0.72);
    vGrad.addColorStop(0, '#ecfdf5');
    vGrad.addColorStop(0.35, '#34d399');
    vGrad.addColorStop(0.75, '#059669');
    vGrad.addColorStop(1, '#064e3b');
    ctx.fillStyle = vGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter * 0.7, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(236, 253, 245, 0.72)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const start = worldTime * 3.2 + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(cx, cy, rOuter * (0.28 + i * 0.14), start, start + Math.PI * 0.85);
      ctx.stroke();
    }
  } else {
    // Dormant mist & locked inner seal
    ctx.fillStyle = 'rgba(30, 41, 59, 0.85)';
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter * 0.66, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = theme.runeColor;
    ctx.globalAlpha = 0.35 + Math.sin(worldTime * 1.8) * 0.15;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter * 0.48, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // 6 orbiting rune stones
  const speed = arenaCleared ? 1.8 : 0.45;
  for (let i = 0; i < 6; i++) {
    const a = worldTime * speed + (i * Math.PI * 2) / 6;
    const rx = cx + Math.cos(a) * (rOuter * 0.86);
    const ry = cy + Math.sin(a) * (rOuter * 0.86);
    ctx.fillStyle = arenaCleared ? '#a7f3d0' : theme.runeColor;
    ctx.beginPath();
    ctx.arc(rx, ry, arenaCleared ? 3.4 : 2.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawProp(
  ctx: CanvasRenderingContext2D,
  theme: BiomeTheme,
  levelId: number,
  prop: MapProp,
  ts: number,
  worldTime: number,
): void {
  const { x, y, variant, kind } = prop;
  const phase = (prop.row * 1.3 + prop.col * 0.9) % (Math.PI * 2);

  switch (kind) {
    case 'brazier': {
      // Heavy pedestal bowl atop wall block
      ctx.fillStyle = '#1f1d24';
      drawRoundedRect(ctx, x - 12, y - 6, 24, 16, 4);
      ctx.fill();
      ctx.strokeStyle = '#52525b';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Glowing coals
      ctx.fillStyle = '#7c2d12';
      ctx.beginPath();
      ctx.ellipse(x, y - 4, 9, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Multi-layered flickering flame
      const f1 = Math.sin(worldTime * 11 + phase) * 2.2;
      const f2 = Math.cos(worldTime * 15 + phase * 1.7) * 1.6;
      ctx.fillStyle = theme.flameOuter;
      ctx.beginPath();
      ctx.moveTo(x - 8, y - 3);
      ctx.quadraticCurveTo(x - 6 + f2, y - 16 - f1, x + f2 * 0.8, y - 22 - Math.abs(f1));
      ctx.quadraticCurveTo(x + 7 - f2, y - 15 + f1 * 0.6, x + 8, y - 3);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = theme.flameMid;
      ctx.beginPath();
      ctx.moveTo(x - 5, y - 4);
      ctx.quadraticCurveTo(x - 2, y - 13 - f1 * 0.7, x + f2 * 0.5, y - 17 - Math.abs(f2));
      ctx.quadraticCurveTo(x + 3, y - 12, x + 5, y - 4);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = theme.flameCore;
      ctx.beginPath();
      ctx.ellipse(x, y - 7, 3, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rising tiny spark
      const sp = (worldTime * 1.5 + phase) % 1;
      ctx.fillStyle = theme.flameCore;
      ctx.globalAlpha = (1 - sp) * 0.85;
      ctx.fillRect(x + Math.sin(sp * 8 + phase) * 5 - 1, y - 14 - sp * 16, 2, 2);
      ctx.globalAlpha = 1;
      break;
    }

    case 'pillar': {
      // Carved fluted monolith rising cleanly above tile cap
      ctx.fillStyle = levelId === 1 ? '#2e3b2e' : levelId === 2 ? '#232e54' : '#3a1b2b';
      drawRoundedRect(ctx, x - 12, y - 2, 24, 15, 2);
      ctx.fill();

      const colTop = y - ts * 0.48;
      ctx.fillStyle = levelId === 1 ? '#575f50' : levelId === 2 ? '#45578f' : '#57283d';
      ctx.fillRect(x - 9, colTop, 18, y - colTop + 8);

      // Vertical flutes
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(x - 5, colTop + 2, 2, y - colTop + 4);
      ctx.fillRect(x + 3, colTop + 2, 2, y - colTop + 4);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(x - 1, colTop + 2, 2, y - colTop + 4);

      // Biome accent inlay band
      ctx.fillStyle = theme.wallOrnamentAlt;
      ctx.globalAlpha = levelId === 2 ? 0.7 : 0.45;
      ctx.fillRect(x - 9, colTop + 9, 18, 2.5);
      ctx.globalAlpha = 1;

      // Capital cap
      ctx.fillStyle = levelId === 1 ? '#707b66' : levelId === 2 ? '#5e72ad' : '#73324f';
      drawRoundedRect(ctx, x - 11, colTop - 4, 22, 6, 2);
      ctx.fill();
      ctx.fillStyle = theme.wallTopHighlight;
      ctx.fillRect(x - 10, colTop - 3, 20, 1.5);
      break;
    }

    case 'mushroom': {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(x, y + 6, 11, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      const mushDefs =
        variant % 2 === 0
          ? [
              { ox: -5, oy: 2, s: 0.9 },
              { ox: 5, oy: 4, s: 0.7 },
              { ox: 0, oy: 0, s: 1.05 },
            ]
          : [
              { ox: -6, oy: 3, s: 0.75 },
              { ox: 4, oy: 1, s: 1.05 },
            ];
      for (const m of mushDefs) {
        const mx = x + m.ox;
        const my = y + m.oy;
        const ms = m.s;
        ctx.fillStyle = theme.mushStem;
        ctx.fillRect(mx - 1.5 * ms, my - 5 * ms, 3 * ms, 7 * ms);
        ctx.fillStyle = theme.mushCap;
        ctx.beginPath();
        ctx.ellipse(mx, my - 6 * ms, 6.2 * ms, 4.2 * ms, 0, Math.PI, Math.PI * 2);
        ctx.ellipse(mx, my - 6 * ms, 6.2 * ms, 1.6 * ms, 0, 0, Math.PI);
        ctx.fill();
        ctx.fillStyle = theme.mushCapLight;
        ctx.beginPath();
        ctx.arc(mx - 2 * ms, my - 7.5 * ms, 1.1 * ms, 0, Math.PI * 2);
        ctx.arc(mx + 2.2 * ms, my - 6.8 * ms, 0.9 * ms, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'crystal': {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(x, y + 6, 11, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      const shards = [
        { ox: -5, oy: 3, w: 5, h: 12, tilt: -0.32 },
        { ox: 5, oy: 3, w: 5, h: 11, tilt: 0.3 },
        { ox: 0, oy: 2, w: 7, h: 17, tilt: (variant - 1.5) * 0.08 },
      ];
      for (const sh of shards) {
        ctx.save();
        ctx.translate(x + sh.ox, y + sh.oy);
        ctx.rotate(sh.tilt);
        ctx.fillStyle = theme.crystalDark;
        ctx.beginPath();
        ctx.moveTo(0, -sh.h);
        ctx.lineTo(sh.w * 0.65, -sh.h * 0.3);
        ctx.lineTo(sh.w * 0.5, 2);
        ctx.lineTo(-sh.w * 0.5, 2);
        ctx.lineTo(-sh.w * 0.65, -sh.h * 0.3);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = theme.crystalMid;
        ctx.beginPath();
        ctx.moveTo(0, -sh.h);
        ctx.lineTo(0, 2);
        ctx.lineTo(-sh.w * 0.5, 2);
        ctx.lineTo(-sh.w * 0.65, -sh.h * 0.3);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = theme.crystalLight;
        ctx.beginPath();
        ctx.moveTo(0, -sh.h);
        ctx.lineTo(sh.w * 0.25, -sh.h * 0.45);
        ctx.lineTo(-sh.w * 0.22, -sh.h * 0.35);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      break;
    }

    case 'bones': {
      ctx.save();
      ctx.translate(x, y + 2);
      ctx.rotate((variant * 0.65) - 0.8);
      ctx.fillStyle = 'rgba(0,0,0,0.26)';
      ctx.beginPath();
      ctx.ellipse(0, 3, 12, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Crossed femurs
      ctx.strokeStyle = '#cbd5c0';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-10, -4);
      ctx.lineTo(10, 5);
      ctx.moveTo(-8, 6);
      ctx.lineTo(8, -5);
      ctx.stroke();

      // Weathered skull
      ctx.fillStyle = '#e5e0d5';
      ctx.beginPath();
      ctx.arc(-2, -1, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-5, 2, 6, 3);
      ctx.fillStyle = '#2b2623';
      ctx.fillRect(-4.5, -1.5, 2, 2);
      ctx.fillRect(-0.5, -1.5, 2, 2);
      ctx.restore();
      break;
    }

    case 'fern': {
      const sway = Math.sin(worldTime * 1.65 + phase) * 1.6;
      ctx.fillStyle = 'rgba(0,0,0,0.26)';
      ctx.beginPath();
      ctx.ellipse(x, y + 5, 11, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      const leafCount = 5 + (variant % 2);
      for (let i = 0; i < leafCount; i++) {
        const ang = (i * Math.PI * 2) / leafCount + variant * 0.3;
        const len = 10 + (i % 2) * 3;
        const ex = x + Math.cos(ang) * len + sway * 0.65;
        const ey = y + Math.sin(ang) * len * 0.72 + sway * 0.25;
        ctx.fillStyle = i % 2 === 0 ? theme.fernDark : theme.fernLight;
        ctx.beginPath();
        ctx.moveTo(x, y + 1);
        ctx.quadraticCurveTo(
          x + Math.cos(ang - 0.5) * len * 0.55,
          y + Math.sin(ang - 0.5) * len * 0.45,
          ex,
          ey,
        );
        ctx.quadraticCurveTo(
          x + Math.cos(ang + 0.5) * len * 0.55,
          y + Math.sin(ang + 0.5) * len * 0.45,
          x,
          y + 1,
        );
        ctx.fill();
      }
      ctx.fillStyle = theme.mossSpeck;
      ctx.beginPath();
      ctx.arc(x, y, 1.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'lantern': {
      // Wrought-iron post with flickering glass cage
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.ellipse(x, y + 8, 7, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#3f3f46';
      ctx.fillRect(x - 4, y + 4, 8, 4);
      ctx.fillRect(x - 1.5, y - 14, 3, 19);
      ctx.fillRect(x - 5, y - 15, 10, 2.5);

      const swing = Math.sin(worldTime * 2.1 + phase) * 0.8;
      const lx = x + swing;
      const ly = y - 8;
      ctx.fillStyle = '#27272a';
      ctx.fillRect(lx - 4, ly - 5, 8, 10);

      const fl = 0.85 + Math.sin(worldTime * 9 + phase) * 0.15;
      ctx.fillStyle = theme.flameMid;
      ctx.globalAlpha = fl;
      ctx.fillRect(lx - 2.6, ly - 3, 5.2, 6);
      ctx.fillStyle = theme.flameCore;
      ctx.fillRect(lx - 1.3, ly - 1.5, 2.6, 3);
      ctx.globalAlpha = 1;
      break;
    }
  }
}

function drawPropGlow(
  ctx: CanvasRenderingContext2D,
  theme: BiomeTheme,
  prop: MapProp,
  worldTime: number,
): void {
  const phase = (prop.row * 1.3 + prop.col * 0.9) % (Math.PI * 2);
  let radius = 0;
  let color = '';
  let gy = prop.y;

  if (prop.kind === 'brazier') {
    radius = 74 + Math.sin(worldTime * 10 + phase) * 6;
    color = theme.flameHalo;
    gy = prop.y - 10;
  } else if (prop.kind === 'lantern') {
    radius = 52 + Math.sin(worldTime * 7 + phase) * 4;
    color = theme.lanternGlow;
    gy = prop.y - 8;
  } else if (prop.kind === 'crystal') {
    radius = 34 + Math.sin(worldTime * 2.5 + phase) * 4;
    color = theme.runeGlow;
    gy = prop.y - 4;
  } else if (prop.kind === 'mushroom') {
    radius = 24 + Math.sin(worldTime * 2.0 + phase) * 3;
    color = theme.runeGlow;
    gy = prop.y - 2;
  } else {
    return;
  }

  const grad = ctx.createRadialGradient(prop.x, gy, 2, prop.x, gy, radius);
  grad.addColorStop(0, color);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(prop.x, gy, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawAmbientMotes(
  ctx: CanvasRenderingContext2D,
  theme: BiomeTheme,
  levelId: number,
  camX: number,
  camY: number,
  viewW: number,
  viewH: number,
  worldTime: number,
): void {
  const spanW = Math.max(120, viewW + 120);
  const spanH = Math.max(120, viewH + 120);
  const count = 42;

  for (let i = 0; i < count; i++) {
    const sx = hash01(i, levelId, 503) * spanW;
    const sy = hash01(i, levelId, 509) * spanH;
    const speed = 10 + hash01(i, levelId, 521) * 18;
    const phase = hash01(i, levelId, 523) * Math.PI * 2;
    const size = 1.6 + hash01(i, levelId, 541) * 1.8;

    let wx: number;
    let wy: number;
    let alpha: number;
    if (levelId === 1) {
      // Golden fireflies drifting gently
      wx = sx + Math.sin(worldTime * 0.65 + phase) * 34 + worldTime * (speed * 0.25);
      wy = sy + Math.cos(worldTime * 0.52 + phase * 1.3) * 26;
      alpha = 0.25 + (Math.sin(worldTime * 2.3 + phase) * 0.5 + 0.5) * 0.7;
    } else if (levelId === 2) {
      // Cyan arcane dust slowly ascending diagonally
      wx = sx + worldTime * (speed * 0.45) + Math.sin(worldTime * 0.9 + phase) * 14;
      wy = sy - worldTime * (speed * 0.65);
      alpha = 0.22 + (Math.sin(worldTime * 2.8 + phase) * 0.5 + 0.5) * 0.6;
    } else {
      // Rising orange volcanic embers
      wx = sx + Math.sin(worldTime * 1.6 + phase) * 22 + worldTime * (speed * 0.2);
      wy = sy - worldTime * (speed * 1.45);
      alpha = 0.35 + (Math.sin(worldTime * 5.2 + phase) * 0.5 + 0.5) * 0.65;
    }

    const lx = (((wx - camX) % spanW) + spanW) % spanW - 60;
    const ly = (((wy - camY) % spanH) + spanH) % spanH - 60;
    const dx = camX + lx;
    const dy = camY + ly;

    ctx.globalAlpha = alpha * 0.45;
    ctx.fillStyle = theme.moteColor;
    ctx.beginPath();
    ctx.arc(dx, dy, size * 2.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = alpha;
    ctx.fillStyle = theme.moteCore;
    ctx.beginPath();
    ctx.arc(dx, dy, size * 0.75, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function renderLevelMap(
  ctx: CanvasRenderingContext2D,
  level: ParsedLevel,
  camX: number,
  camY: number,
  viewW: number,
  viewH: number,
  worldTime: number,
  arenaCleared: boolean,
): void {
  const ts = level.tileSize;
  const biomeId = level.biomeId ?? (((Math.max(1, level.id) - 1) % 3) + 1);
  const theme = getTheme(biomeId);

  const startCol = Math.max(0, Math.floor(camX / ts) - 1);
  const endCol = Math.min(level.width - 1, Math.ceil((camX + viewW) / ts) + 1);
  const startRow = Math.max(0, Math.floor(camY / ts) - 1);
  const endRow = Math.min(level.height - 1, Math.ceil((camY + viewH) / ts) + 1);

  ctx.save();

  // Pass 1: Non-wall tiles (floors, decor, hazards, boost pads)
  for (let r = startRow; r <= endRow; r++) {
    const y = r * ts;
    for (let c = startCol; c <= endCol; c++) {
      const tile = level.tiles[r][c];
      if (tile === 'wall') continue;
      const x = c * ts;
      if (tile === 'hazard') {
        drawHazardTile(ctx, level, theme, r, c, x, y, ts, worldTime);
      } else {
        drawFloorTile(ctx, level, theme, biomeId, r, c, x, y, ts, worldTime);
        if (tile === 'boost') {
          drawBoostPad(ctx, theme, x, y, ts, worldTime);
        }
      }
    }
  }

  // Pass 2: Wall directional drop shadows onto adjacent walkable tiles
  for (let r = startRow; r <= endRow; r++) {
    const y = r * ts;
    for (let c = startCol; c <= endCol; c++) {
      if (level.tiles[r][c] !== 'wall') continue;
      drawWallDropShadows(ctx, level, r, c, c * ts, y, ts);
    }
  }

  // Pass 3: Auto-tiled 3/4 walls
  for (let r = startRow; r <= endRow; r++) {
    const y = r * ts;
    for (let c = startCol; c <= endCol; c++) {
      if (level.tiles[r][c] !== 'wall') continue;
      drawAutoTiledWall(ctx, level, theme, biomeId, r, c, c * ts, y, ts);
    }
  }

  // Pass 4: Ornate Sanctuary Altars & Exit Portal
  for (const altar of level.altarPoints) {
    if (
      altar.x + ts * 2 < camX ||
      altar.x - ts * 2 > camX + viewW ||
      altar.y + ts * 2 < camY ||
      altar.y - ts * 2 > camY + viewH
    ) {
      continue;
    }
    drawAltarStructure(ctx, theme, altar.x, altar.y, ts, worldTime);
  }

  if (level.portalRect) {
    const p = level.portalRect;
    if (
      p.x + p.w + ts * 2 >= camX &&
      p.x - ts * 2 <= camX + viewW &&
      p.y + p.h + ts * 2 >= camY &&
      p.y - ts * 2 <= camY + viewH
    ) {
      drawPortalStructure(ctx, theme, p, worldTime, arenaCleared);
    }
  }

  // Pass 5: Props culled with margin for tall sprites and radial light halos
  const propMargin = ts * 2.5;
  const visibleProps: MapProp[] = [];
  for (const prop of level.props) {
    if (
      prop.x + propMargin < camX ||
      prop.x - propMargin > camX + viewW ||
      prop.y + propMargin < camY ||
      prop.y - propMargin > camY + viewH
    ) {
      continue;
    }
    visibleProps.push(prop);
    drawProp(ctx, theme, biomeId, prop, ts, worldTime);
  }

  // Pass 6: Soft additive radial light halos for glowing props (no shadowBlur)
  if (visibleProps.length > 0) {
    ctx.globalCompositeOperation = 'lighter';
    for (const prop of visibleProps) {
      drawPropGlow(ctx, theme, prop, worldTime);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // Pass 7: Floating deterministic biome ambient motes
  drawAmbientMotes(ctx, theme, biomeId, camX, camY, viewW, viewH, worldTime);

  ctx.restore();
}
