import type { MapProp, ParsedLevel, Rect } from '../engine/types';
import {
  CHRISTMAS_LIGHTS_COLORS,
  drawFestiveSnowfall,
  drawHollySprig,
} from './christmasTheme';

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
  hazardWarningRim: string;
  hazardCoreGlow: string;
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
    floorSeamLight: 'rgba(226, 232, 240, 0.1)',
    floorSeamDark: 'rgba(7, 16, 15, 0.38)',
    floorMicroA: 'rgba(186, 230, 253, 0.28)',
    floorMicroB: 'rgba(241, 245, 249, 0.36)',
    pathBase: '#5d473a',
    pathAlt: '#705647',
    pathBorder: '#dc2626',
    pathMortar: 'rgba(20, 32, 28, 0.55)',
    mossDark: 'rgba(203, 213, 225, 0.42)',
    mossLight: 'rgba(241, 245, 249, 0.52)',
    mossSpeck: 'rgba(255, 255, 255, 0.78)',
    crackDark: 'rgba(10, 22, 22, 0.65)',
    crackGlow: 'rgba(186, 230, 253, 0.14)',
    runeColor: 'rgba(250, 204, 21, 0.72)',
    runeGlow: 'rgba(253, 224, 71, 0.24)',
    puddleBase: 'rgba(14, 74, 110, 0.74)',
    puddleRim: 'rgba(226, 232, 240, 0.62)',
    puddleGlint: 'rgba(224, 242, 254, 0.62)',
    wallTopHighlight: 'rgba(241, 245, 249, 0.3)',
    wallTopShade: 'rgba(9, 24, 18, 0.44)',
    wallBrickLine: 'rgba(12, 32, 22, 0.48)',
    wallFaceDark: 'rgba(10, 20, 18, 0.52)',
    wallOrnament: '#15803d',
    wallOrnamentAlt: '#dc2626',
    hazardShore: '#071c12',
    hazardFoam: 'rgba(190, 242, 100, 0.92)',
    hazardCaustic: 'rgba(74, 222, 128, 0.52)',
    hazardBubble: '#ecfccb',
    hazardWarningRim: '#fde047',
    hazardCoreGlow: 'rgba(163, 230, 53, 0.42)',
    boostBase: '#1b3529',
    boostTrim: '#facc15',
    boostGlow: '#fef08a',
    flameOuter: 'rgba(220, 38, 38, 0.94)',
    flameMid: 'rgba(245, 158, 11, 0.95)',
    flameCore: 'rgba(254, 249, 195, 0.98)',
    flameHalo: 'rgba(251, 146, 60, 0.3)',
    crystalDark: '#0284c7',
    crystalMid: '#7dd3fc',
    crystalLight: '#f0f9ff',
    mushCap: '#dc2626',
    mushCapLight: '#fde047',
    mushStem: '#f8fafc',
    fernDark: '#166534',
    fernLight: '#22c55e',
    lanternGlow: 'rgba(253, 224, 71, 0.28)',
    moteColor: 'rgba(250, 204, 21, 0.55)',
    moteCore: 'rgba(255, 251, 235, 0.96)',
  },
  2: {
    id: 2,
    floorSeamLight: 'rgba(224, 242, 254, 0.14)',
    floorSeamDark: 'rgba(5, 10, 24, 0.45)',
    floorMicroA: 'rgba(148, 163, 184, 0.38)',
    floorMicroB: 'rgba(224, 242, 254, 0.34)',
    pathBase: '#233863',
    pathAlt: '#2e477a',
    pathBorder: '#7dd3fc',
    pathMortar: 'rgba(12, 18, 36, 0.65)',
    mossDark: 'rgba(186, 230, 253, 0.4)',
    mossLight: 'rgba(241, 245, 249, 0.56)',
    mossSpeck: 'rgba(255, 255, 255, 0.85)',
    crackDark: 'rgba(4, 10, 24, 0.78)',
    crackGlow: 'rgba(125, 211, 252, 0.2)',
    runeColor: 'rgba(125, 211, 252, 0.76)',
    runeGlow: 'rgba(186, 230, 254, 0.28)',
    puddleBase: 'rgba(14, 74, 110, 0.8)',
    puddleRim: 'rgba(224, 242, 254, 0.55)',
    puddleGlint: 'rgba(240, 249, 255, 0.7)',
    wallTopHighlight: 'rgba(240, 249, 255, 0.32)',
    wallTopShade: 'rgba(8, 14, 34, 0.48)',
    wallBrickLine: 'rgba(12, 20, 46, 0.52)',
    wallFaceDark: 'rgba(8, 12, 28, 0.55)',
    wallOrnament: '#0284c7',
    wallOrnamentAlt: '#e0f2fe',
    hazardShore: '#1a072b',
    hazardFoam: 'rgba(244, 114, 182, 0.92)',
    hazardCaustic: 'rgba(217, 70, 239, 0.50)',
    hazardBubble: '#fce7f3',
    hazardWarningRim: '#f9a8d4',
    hazardCoreGlow: 'rgba(232, 121, 249, 0.42)',
    boostBase: '#182b52',
    boostTrim: '#7dd3fc',
    boostGlow: '#f0f9ff',
    flameOuter: 'rgba(14, 165, 233, 0.92)',
    flameMid: 'rgba(56, 189, 248, 0.96)',
    flameCore: 'rgba(240, 249, 255, 0.98)',
    flameHalo: 'rgba(125, 211, 252, 0.3)',
    crystalDark: '#0369a1',
    crystalMid: '#7dd3fc',
    crystalLight: '#ffffff',
    mushCap: '#0284c7',
    mushCapLight: '#e0f2fe',
    mushStem: '#f8fafc',
    fernDark: '#0f766e',
    fernLight: '#2dd4bf',
    lanternGlow: 'rgba(186, 230, 254, 0.28)',
    moteColor: 'rgba(186, 230, 254, 0.55)',
    moteCore: 'rgba(255, 255, 255, 0.95)',
  },
  3: {
    id: 3,
    floorSeamLight: 'rgba(254, 202, 202, 0.12)',
    floorSeamDark: 'rgba(12, 4, 8, 0.52)',
    floorMicroA: 'rgba(159, 18, 57, 0.42)',
    floorMicroB: 'rgba(254, 240, 138, 0.22)',
    pathBase: '#7f1d1d',
    pathAlt: '#991b1b',
    pathBorder: '#facc15',
    pathMortar: 'rgba(42, 8, 18, 0.55)',
    mossDark: 'rgba(203, 213, 225, 0.34)',
    mossLight: 'rgba(241, 245, 249, 0.44)',
    mossSpeck: 'rgba(255, 255, 255, 0.72)',
    crackDark: 'rgba(12, 4, 8, 0.85)',
    crackGlow: 'rgba(251, 146, 60, 0.5)',
    runeColor: 'rgba(250, 204, 21, 0.76)',
    runeGlow: 'rgba(251, 191, 36, 0.28)',
    puddleBase: 'rgba(28, 10, 16, 0.88)',
    puddleRim: '#71717a',
    puddleGlint: 'rgba(253, 224, 71, 0.58)',
    wallTopHighlight: 'rgba(254, 226, 226, 0.26)',
    wallTopShade: 'rgba(18, 5, 10, 0.5)',
    wallBrickLine: 'rgba(28, 8, 16, 0.55)',
    wallFaceDark: 'rgba(14, 4, 10, 0.58)',
    wallOrnament: '#b91c1c',
    wallOrnamentAlt: '#facc15',
    hazardShore: '#1f060a',
    hazardFoam: 'rgba(254, 240, 138, 0.94)',
    hazardCaustic: 'rgba(251, 146, 60, 0.56)',
    hazardBubble: '#fef9c3',
    hazardWarningRim: '#fde047',
    hazardCoreGlow: 'rgba(251, 191, 36, 0.45)',
    boostBase: '#45121e',
    boostTrim: '#facc15',
    boostGlow: '#fef08a',
    flameOuter: 'rgba(220, 38, 38, 0.94)',
    flameMid: 'rgba(249, 115, 22, 0.96)',
    flameCore: 'rgba(254, 249, 195, 0.98)',
    flameHalo: 'rgba(251, 191, 36, 0.32)',
    crystalDark: '#0284c7',
    crystalMid: '#7dd3fc',
    crystalLight: '#f0f9ff',
    mushCap: '#16a34a',
    mushCapLight: '#ef4444',
    mushStem: '#fef08a',
    fernDark: '#166534',
    fernLight: '#22c55e',
    lanternGlow: 'rgba(253, 224, 71, 0.3)',
    moteColor: 'rgba(250, 204, 21, 0.58)',
    moteCore: 'rgba(254, 249, 195, 0.96)',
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
    if (h > 0.4) {
      // Soft frost pebbles & snow dusting
      ctx.fillStyle = theme.floorMicroA;
      ctx.fillRect(x + 6 + h2 * 18, y + 8 + ((h * 37) % 16), 3, 2);
      if (h > 0.7) {
        ctx.fillStyle = theme.floorMicroB;
        ctx.fillRect(x + 20 - h2 * 10, y + 22 + ((h * 19) % 8), 3, 2);
      }
    }
    if (h2 > 0.6) {
      // Tiny winter frost crystal sparkle
      const gx = x + 8 + ((h * 41) % 20);
      const gy = y + 10 + ((h2 * 29) % 16);
      ctx.fillStyle = theme.floorMicroB;
      ctx.fillRect(gx, gy - 2, 1.5, 5);
      ctx.fillRect(gx - 2, gy, 5, 1.5);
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
  // Fluffy winter snowdrifts with icy blue underside and bright white sparkle specks
  const h1 = hash01(r, c, 71);
  const h2 = hash01(r, c, 73);
  const h3 = hash01(r, c, 79);

  ctx.fillStyle = theme.mossDark;
  ctx.beginPath();
  ctx.ellipse(x + 11 + h1 * 12, y + 14 + h2 * 10, 9 + h3 * 5, 5.5 + h1 * 2.5, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 16 + h2 * 11, y + 21 + h1 * 7, 8 + h1 * 4, 4.5 + h2 * 2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = theme.mossLight;
  ctx.beginPath();
  ctx.ellipse(x + 11 + h1 * 10, y + 12 + h2 * 9, 7 + h3 * 4, 4 + h2 * 1.5, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 21 - h3 * 8, y + 19 - h2 * 6, 5.5 + h1 * 2.5, 3.2 + h1 * 1.2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = theme.mossSpeck;
  ctx.fillRect(x + 9 + h3 * 16, y + 9 + h1 * 14, 2, 2);
  if (h2 > 0.4) {
    ctx.fillRect(x + 7 + h2 * 20, y + 14 + h3 * 12, 1.8, 1.8);
  }
  if (h1 > 0.72) {
    ctx.fillStyle = theme.mossLight;
    ctx.beginPath();
    ctx.arc(x + ts * 0.72, y + ts * 0.28, 3.6, 0, Math.PI * 2);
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
  const pulse = 0.74 + Math.sin(worldTime * 2.4 + phase) * 0.26;

  // Glowing 6-point Christmas star / snowflake medallion
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = theme.runeGlow;
  ctx.beginPath();
  ctx.arc(cx, cy, ts * 0.44, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = theme.runeColor;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(cx, cy, ts * 0.39, 0, Math.PI * 2);
  ctx.stroke();

  const rot = worldTime * 0.22 + phase;
  const armLen = ts * 0.34;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const a = rot + (i * Math.PI) / 3;
    const tipX = cx + Math.cos(a) * armLen;
    const tipY = cy + Math.sin(a) * armLen;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(tipX, tipY);
    const bx = cx + Math.cos(a) * armLen * 0.62;
    const by = cy + Math.sin(a) * armLen * 0.62;
    const barb = ts * 0.1;
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(a + 0.72) * barb, by + Math.sin(a + 0.72) * barb);
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(a - 0.72) * barb, by + Math.sin(a - 0.72) * barb);
    ctx.stroke();
  }

  ctx.fillStyle = '#fef9c3';
  ctx.beginPath();
  ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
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
  const seed = hash01(r, c, 211);

  // 1. Saturated hazard base fill + animated pulsing inner bright glow (zero shadowBlur)
  ctx.fillStyle = level.palette.hazardBase;
  ctx.fillRect(x, y, ts, ts);

  const glowPulse = Math.sin(worldTime * 3.1 + c * 0.65 + r * 0.55) * 0.5 + 0.5;
  ctx.fillStyle = theme.hazardCoreGlow;
  ctx.globalAlpha = 0.55 + glowPulse * 0.45;
  const inset = 3;
  ctx.fillRect(x + inset, y + inset, ts - inset * 2, ts - inset * 2);

  const corePad = 8 - glowPulse * 1.5;
  ctx.globalAlpha = 0.35 + glowPulse * 0.35;
  ctx.fillRect(x + corePad, y + corePad, ts - corePad * 2, ts - corePad * 2);
  ctx.globalAlpha = 1;

  // 2. Vivid animated diagonal boiling energy caustic bands + secondary specular band
  const clampX = (off: number): number => x + Math.max(0, Math.min(ts, off));
  const wave = Math.sin(worldTime * 2.6 + c * 0.72 + r * 0.61) * 0.5 + 0.5;
  const bandOff = ((worldTime * 18 + r * 11 + c * 9) % (ts + 24)) - 10;
  if (bandOff + 14 > 0 && bandOff - 10 < ts) {
    ctx.fillStyle = theme.hazardCaustic;
    ctx.globalAlpha = 0.55 + wave * 0.4;
    ctx.beginPath();
    ctx.moveTo(clampX(bandOff), y);
    ctx.lineTo(clampX(bandOff + 14), y);
    ctx.lineTo(clampX(bandOff + 4), y + ts);
    ctx.lineTo(clampX(bandOff - 10), y + ts);
    ctx.closePath();
    ctx.fill();
  }

  const secOff = ((worldTime * 24 + r * 7 + c * 13 + ts * 0.5) % (ts + 20)) - 8;
  if (secOff + 5 > 0 && secOff - 8 < ts) {
    ctx.fillStyle = theme.hazardFoam;
    ctx.globalAlpha = 0.32 + wave * 0.38;
    ctx.beginPath();
    ctx.moveTo(clampX(secOff), y);
    ctx.lineTo(clampX(secOff + 5), y);
    ctx.lineTo(clampX(secOff - 3), y + ts);
    ctx.lineTo(clampX(secOff - 8), y + ts);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Subtle jagged surface fissures/spikes so hazards never read as decorative puddles
  const spikeBaseX = x + 8 + hash01(r, c, 233) * (ts - 16);
  const spikeBaseY = y + 9 + hash01(r, c, 239) * (ts - 18);
  const spikeDir = seed > 0.5 ? 1 : -1;
  ctx.strokeStyle = theme.hazardShore;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(spikeBaseX - 5 * spikeDir, spikeBaseY + 3);
  ctx.lineTo(spikeBaseX, spikeBaseY - 4);
  ctx.lineTo(spikeBaseX + 3 * spikeDir, spikeBaseY + 1);
  ctx.lineTo(spikeBaseX + 7 * spikeDir, spikeBaseY - 3);
  ctx.stroke();

  ctx.strokeStyle = level.palette.hazardGlow;
  ctx.globalAlpha = 0.52 + glowPulse * 0.34;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(spikeBaseX - 3 * spikeDir, spikeBaseY + 1);
  ctx.lineTo(spikeBaseX, spikeBaseY - 3);
  ctx.lineTo(spikeBaseX + 4 * spikeDir, spikeBaseY - 1);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // 3. Crisp high-contrast danger border on every exposed edge (!n, !s, !w, !e)
  if (!n || !s || !w || !e) {
    const lipW = 3;
    const rimW = 3;
    const hazardBlack = '#090d16';
    const rimPulse = 0.78 + (Math.sin(worldTime * 4.5 + (r + c) * 0.4) * 0.5 + 0.5) * 0.22;

    // Dark high-contrast outer trench lip (3px, #090d16)
    ctx.fillStyle = hazardBlack;
    if (!n) ctx.fillRect(x, y, ts, lipW);
    if (!s) ctx.fillRect(x, y + ts - lipW, ts, lipW);
    if (!w) ctx.fillRect(x, y, lipW, ts);
    if (!e) ctx.fillRect(x + ts - lipW, y, lipW, ts);

    // Inner shore crust separating warning rim from boiling core
    const crustStart = lipW + rimW;
    ctx.fillStyle = theme.hazardShore;
    if (!n) {
      ctx.fillRect(
        x + (w ? 0 : crustStart),
        y + crustStart,
        ts - (w ? 0 : crustStart) - (e ? 0 : crustStart),
        2,
      );
    }
    if (!s) {
      ctx.fillRect(
        x + (w ? 0 : crustStart),
        y + ts - crustStart - 2,
        ts - (w ? 0 : crustStart) - (e ? 0 : crustStart),
        2,
      );
    }
    if (!w) {
      ctx.fillRect(
        x + crustStart,
        y + (n ? 0 : crustStart),
        2,
        ts - (n ? 0 : crustStart) - (s ? 0 : crustStart),
      );
    }
    if (!e) {
      ctx.fillRect(
        x + ts - crustStart - 2,
        y + (n ? 0 : crustStart),
        2,
        ts - (n ? 0 : crustStart) - (s ? 0 : crustStart),
      );
    }

    // Thick pulsing bright warning perimeter line (3px, theme.hazardWarningRim, alpha 0.78..1.0)
    const innerL = w ? 0 : lipW;
    const innerR = e ? ts : ts - lipW;
    const innerT = n ? 0 : lipW;
    const innerB = s ? ts : ts - lipW;
    ctx.fillStyle = theme.hazardWarningRim;
    ctx.globalAlpha = rimPulse;
    if (!n) ctx.fillRect(x + innerL, y + lipW, innerR - innerL, rimW);
    if (!s) ctx.fillRect(x + innerL, y + ts - lipW - rimW, innerR - innerL, rimW);
    if (!w) ctx.fillRect(x + lipW, y + innerT, rimW, innerB - innerT);
    if (!e) ctx.fillRect(x + ts - lipW - rimW, y + innerT, rimW, innerB - innerT);

    // Alternating angled caution chevron/dash ticks (#090d16 over theme.hazardWarningRim)
    ctx.fillStyle = hazardBlack;
    ctx.globalAlpha = 0.92;
    const tickStep = 8;
    const tickW = 4;
    const slant = 2;
    const clampEdgeX = (off: number): number => x + Math.max(innerL, Math.min(innerR, off));
    const clampEdgeY = (off: number): number => y + Math.max(innerT, Math.min(innerB, off));
    ctx.beginPath();
    if (!n) {
      const topY = y + lipW;
      const botY = topY + rimW;
      for (let tx = innerL; tx < innerR; tx += tickStep) {
        ctx.moveTo(clampEdgeX(tx), topY);
        ctx.lineTo(clampEdgeX(tx + tickW), topY);
        ctx.lineTo(clampEdgeX(tx + tickW + slant), botY);
        ctx.lineTo(clampEdgeX(tx + slant), botY);
        ctx.closePath();
      }
    }
    if (!s) {
      const topY = y + ts - lipW - rimW;
      const botY = topY + rimW;
      for (let tx = innerL; tx < innerR; tx += tickStep) {
        ctx.moveTo(clampEdgeX(tx + slant), topY);
        ctx.lineTo(clampEdgeX(tx + tickW + slant), topY);
        ctx.lineTo(clampEdgeX(tx + tickW), botY);
        ctx.lineTo(clampEdgeX(tx), botY);
        ctx.closePath();
      }
    }
    if (!w) {
      const leftX = x + lipW;
      const rightX = leftX + rimW;
      for (let ty = innerT; ty < innerB; ty += tickStep) {
        ctx.moveTo(leftX, clampEdgeY(ty));
        ctx.lineTo(rightX, clampEdgeY(ty + slant));
        ctx.lineTo(rightX, clampEdgeY(ty + tickW + slant));
        ctx.lineTo(leftX, clampEdgeY(ty + tickW));
        ctx.closePath();
      }
    }
    if (!e) {
      const leftX = x + ts - lipW - rimW;
      const rightX = leftX + rimW;
      for (let ty = innerT; ty < innerB; ty += tickStep) {
        ctx.moveTo(leftX, clampEdgeY(ty + slant));
        ctx.lineTo(rightX, clampEdgeY(ty));
        ctx.lineTo(rightX, clampEdgeY(ty + tickW));
        ctx.lineTo(leftX, clampEdgeY(ty + tickW + slant));
        ctx.closePath();
      }
    }
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // 4. Active rising danger bubbles/sparks/embers (~70% of hazard tiles, seed > 0.3)
  if (seed > 0.3) {
    const cycle = (worldTime * (0.58 + seed * 0.42) + seed * 5) % 1;
    const bx = x + 8 + hash01(r, c, 223) * (ts - 16);
    const by = y + 10 + hash01(r, c, 227) * (ts - 18) - cycle * 5;
    const br = 2.0 + Math.sin(cycle * Math.PI) * 3.4;

    ctx.fillStyle = theme.hazardBubble;
    ctx.globalAlpha = (1 - cycle * 0.65) * 0.9;
    ctx.beginPath();
    ctx.arc(bx, by, Math.max(1.1, br * 0.52), 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = theme.hazardFoam;
    ctx.globalAlpha = (1 - cycle) * 0.92;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.stroke();

    if (seed > 0.6) {
      const cycle2 = (worldTime * (0.85 + seed * 0.3) + seed * 9) % 1;
      const sx = x + 7 + hash01(r, c, 241) * (ts - 14);
      const sy = y + ts - 8 - cycle2 * (ts - 14);
      ctx.fillStyle = level.palette.hazardGlow;
      ctx.globalAlpha = (1 - cycle2) * 0.9;
      ctx.fillRect(sx - 1.2, sy - 1.2, 2.4, 2.4);
    }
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
  worldTime: number,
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

  // Crisp snowdrift blanket along exposed top ledges
  if (!n) {
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(x, y + 3, ts, 2.5);
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(x, y, ts, 3.5);
  }
  if (!w) {
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(x + 2.5, y, 1.5, capH);
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(x, y, 2.8, capH);
  }

  ctx.fillStyle = theme.wallTopShade;
  if (!e) {
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(x + ts - 2.5, y, 2.5, capH);
  }
  if (!s) {
    // Crisp snow-blanketed bevel ledge separating top cap from front cliff face
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(x, y + capH - 1.5, ts, 2.2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, y + capH - 4.2, ts, 3.2);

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

    // Hanging crystal icicles along southern wall ledges
    const icicleSeed = hash01(r, c, 347);
    if (icicleSeed > 0.25) {
      const iCount = icicleSeed > 0.65 ? 3 : 2;
      for (let i = 0; i < iCount; i++) {
        const ix = x + 6 + i * (ts / (iCount + 0.3)) + (hash01(r, c, 360 + i) - 0.5) * 4;
        const ilen = 4.5 + hash01(r, c, 370 + i) * 6;
        ctx.fillStyle = '#7dd3fc';
        ctx.beginPath();
        ctx.moveTo(ix - 2, fy + 0.5);
        ctx.lineTo(ix + 2, fy + 0.5);
        ctx.lineTo(ix, fy + ilen);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.moveTo(ix - 1.2, fy + 0.5);
        ctx.lineTo(ix + 0.2, fy + 0.5);
        ctx.lineTo(ix - 0.2, fy + ilen * 0.85);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Deterministic twinkling Christmas string lights draped across exposed wall faces
    if (hash01(r, c, 353) > 0.32) {
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, fy + 2.5);
      ctx.quadraticCurveTo(x + ts * 0.5, fy + 7.2, x + ts, fy + 2.5);
      ctx.stroke();

      for (let i = 0; i < 3; i++) {
        const t = (i + 0.5) / 3;
        const bx = x + t * ts;
        const by = fy + 2.5 + Math.sin(t * Math.PI) * 3.8;
        const colIdx = (c * 3 + r + i) % CHRISTMAS_LIGHTS_COLORS.length;
        const color = CHRISTMAS_LIGHTS_COLORS[colIdx];
        const pulse = 0.52 + 0.48 * Math.sin(worldTime * 3.6 + c * 1.1 + r * 0.7 + i * 1.4);

        ctx.globalAlpha = 0.25 + pulse * 0.25;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(bx, by + 1.5, 4.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 0.75 + pulse * 0.25;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(bx, by + 1.5, 1.85, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Occasional festive mini Christmas wreath on exposed cliff faces
    if (hash01(r, c, 359) > 0.76) {
      const wx = x + ts * 0.5;
      const wy = fy + faceH * 0.58;
      ctx.strokeStyle = '#16a34a';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(wx, wy, 4.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(wx - 2.2, wy - 5.2, 4.4, 2.2);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(wx - 0.8, wy + 2.8, 1.6, 1.6);
    }

    // Subtle biome accent band
    const orn = hash01(r, c, 331);
    if (biomeId === 2 && orn > 0.5) {
      ctx.fillStyle = theme.wallOrnament;
      ctx.fillRect(x + 6, fy + faceH - 5, ts - 12, 1.5);
    } else if (biomeId === 3 && orn > 0.5) {
      ctx.fillStyle = theme.wallOrnamentAlt;
      ctx.globalAlpha = 0.45;
      ctx.fillRect(x + 5, fy + faceH - 5, ts - 10, 1.5);
      ctx.globalAlpha = 1;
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

  // Stepped snow-dusted stone dais
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  drawRoundedRect(ctx, cx - ts * 0.92, cy - ts * 0.78 + 4, ts * 1.84, ts * 1.62, 10);
  ctx.fill();

  ctx.fillStyle = '#2b3545';
  drawRoundedRect(ctx, cx - ts * 0.88, cy - ts * 0.82, ts * 1.76, ts * 1.64, 9);
  ctx.fill();
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Snow dust top trim
  ctx.fillStyle = 'rgba(241, 245, 249, 0.72)';
  drawRoundedRect(ctx, cx - ts * 0.78, cy - ts * 0.81, ts * 1.56, 5, 3);
  ctx.fill();

  ctx.fillStyle = '#3b4659';
  drawRoundedRect(ctx, cx - ts * 0.64, cy - ts * 0.6, ts * 1.28, ts * 1.2, 7);
  ctx.fill();

  // Engraved pulsing festive gold ring
  ctx.strokeStyle = '#facc15';
  ctx.globalAlpha = pulse;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, ts * 0.42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Corner flickering candy-striped candles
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
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(ox - 2.2, oy - 5, 4.4, 7);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(ox - 2.2, oy - 3.5, 4.4, 1.5);
    ctx.fillRect(ox - 2.2, oy - 0.5, 4.4, 1.5);
    const cg = ctx.createRadialGradient(ox, oy - 7, 0.5, ox, oy - 7, 12 + fl);
    cg.addColorStop(0, theme.flameHalo);
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(ox, oy - 7, 12 + fl, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = theme.flameMid;
    ctx.beginPath();
    ctx.arc(ox, oy - 7, 2.4 + fl * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = theme.flameCore;
    ctx.beginPath();
    ctx.arc(ox, oy - 7.5, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Levitating glowing golden Christmas star crystal
  const bob = Math.sin(worldTime * 2.8) * 3.5;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 5, 8, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  const gy = cy - 6 + bob;
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI * 0.5 + worldTime * 0.4;
    const rad = i % 2 === 0 ? 12.5 : 5.2;
    const px = cx + Math.cos(a) * rad;
    const py = gy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#fef9c3';
  ctx.beginPath();
  ctx.arc(cx, gy, 3.6, 0, Math.PI * 2);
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

  // Stepped circular evergreen Christmas wreath rim
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.arc(cx, cy + 3, rOuter + 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#14532d';
  ctx.beginPath();
  ctx.arc(cx, cy, rOuter + 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = arenaCleared ? '#86efac' : '#22c55e';
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // Subtle festive holly bow at bottom of wreath rim
  drawHollySprig(ctx, cx, cy + rOuter * 0.88, 0.9);

  ctx.fillStyle = '#181822';
  ctx.beginPath();
  ctx.arc(cx, cy, rOuter * 0.72, 0, Math.PI * 2);
  ctx.fill();

  if (arenaCleared) {
    // Active swirling holiday vortex
    const vGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, rOuter * 0.72);
    vGrad.addColorStop(0, '#ecfdf5');
    vGrad.addColorStop(0.35, '#34d399');
    vGrad.addColorStop(0.75, '#059669');
    vGrad.addColorStop(1, '#064e3b');
    ctx.fillStyle = vGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter * 0.7, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(254, 249, 195, 0.78)';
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

  // 6 twinkling colored Christmas ornaments orbiting the portal wreath
  const speed = arenaCleared ? 1.8 : 0.45;
  for (let i = 0; i < 6; i++) {
    const a = worldTime * speed + (i * Math.PI * 2) / 6;
    const rx = cx + Math.cos(a) * (rOuter * 0.86);
    const ry = cy + Math.sin(a) * (rOuter * 0.86);
    const orbColor = CHRISTMAS_LIGHTS_COLORS[i % CHRISTMAS_LIGHTS_COLORS.length];
    const tw = 0.7 + 0.3 * Math.sin(worldTime * 4 + i * 1.3);
    ctx.globalAlpha = arenaCleared ? tw : tw * 0.75;
    ctx.fillStyle = orbColor;
    ctx.beginPath();
    ctx.arc(rx, ry, arenaCleared ? 3.8 : 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(rx - 0.9, ry - 0.9, 1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawProp(
  ctx: CanvasRenderingContext2D,
  theme: BiomeTheme,
  _levelId: number,
  prop: MapProp,
  ts: number,
  worldTime: number,
): void {
  const { x, y, variant, kind } = prop;
  const phase = (prop.row * 1.3 + prop.col * 0.9) % (Math.PI * 2);

  switch (kind) {
    case 'brazier': {
      // Yule holiday brazier with snow-dusted rim & small holly trim
      ctx.fillStyle = '#1f1d24';
      drawRoundedRect(ctx, x - 12, y - 6, 24, 16, 4);
      ctx.fill();
      ctx.strokeStyle = '#52525b';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Snow-dusted bowl corners
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(x - 11, y - 6, 5, 2.5);
      ctx.fillRect(x + 6, y - 6, 5, 2.5);

      // Glowing coals
      ctx.fillStyle = '#7c2d12';
      ctx.beginPath();
      ctx.ellipse(x, y - 4, 9, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Multi-layered flickering holiday gold-crimson flame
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

      // Holly sprig accent on front of bowl
      drawHollySprig(ctx, x, y + 6, 0.55);

      // Rising tiny spark
      const sp = (worldTime * 1.5 + phase) % 1;
      ctx.fillStyle = theme.flameCore;
      ctx.globalAlpha = (1 - sp) * 0.85;
      ctx.fillRect(x + Math.sin(sp * 8 + phase) * 5 - 1, y - 14 - sp * 16, 2, 2);
      ctx.globalAlpha = 1;
      break;
    }

    case 'pillar': {
      // Striped North-Pole candy-cane festive pillar with snow-capped gold finial
      ctx.fillStyle = '#1e293b';
      drawRoundedRect(ctx, x - 12, y - 2, 24, 15, 3);
      ctx.fill();
      ctx.fillStyle = '#f1f5f9';
      drawRoundedRect(ctx, x - 12, y - 2, 24, 4, 2);
      ctx.fill();

      const colTop = y - ts * 0.52;
      const colH = y - colTop + 8;
      ctx.save();
      drawRoundedRect(ctx, x - 9, colTop, 18, colH, 3);
      ctx.clip();

      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(x - 9, colTop, 18, colH);

      // Diagonal crimson candy-cane stripes
      ctx.fillStyle = '#dc2626';
      for (let sy = colTop - 16; sy < colTop + colH + 16; sy += 10) {
        ctx.beginPath();
        ctx.moveTo(x - 11, sy);
        ctx.lineTo(x + 11, sy - 8);
        ctx.lineTo(x + 11, sy - 3);
        ctx.lineTo(x - 11, sy + 5);
        ctx.closePath();
        ctx.fill();
      }
      // Subtle shading along right side for cylindrical volume
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.fillRect(x + 3, colTop, 6, colH);
      ctx.restore();

      ctx.strokeStyle = '#450a0a';
      ctx.lineWidth = 1;
      drawRoundedRect(ctx, x - 9, colTop, 18, colH, 3);
      ctx.stroke();

      // Snow-capped capital & golden North-Pole ball finial
      ctx.fillStyle = '#e2e8f0';
      drawRoundedRect(ctx, x - 11, colTop - 3, 22, 5, 2);
      ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(x, colTop - 6.5, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(x - 1.4, colTop - 7.8, 1.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'mushroom': {
      // Wrapped Christmas gift boxes with cross ribbons and bows
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(x, y + 7, 13, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      const giftPalettes = [
        { box: '#dc2626', shade: '#991b1b', ribbon: '#facc15' },
        { box: '#16a34a', shade: '#14532d', ribbon: '#ef4444' },
        { box: '#2563eb', shade: '#1e3a8a', ribbon: '#f8fafc' },
      ];
      const boxes =
        variant % 2 === 0
          ? [
              { ox: -5.5, oy: 2, w: 11, h: 10, p: 0 },
              { ox: 6, oy: 3.5, w: 9, h: 8.5, p: 1 },
            ]
          : [
              { ox: -5.5, oy: 3, w: 9.5, h: 9, p: 2 },
              { ox: 4.5, oy: 1, w: 11.5, h: 11, p: 0 },
            ];
      for (const b of boxes) {
        const pal = giftPalettes[(b.p + variant) % giftPalettes.length];
        const bx = x + b.ox - b.w * 0.5;
        const by = y + b.oy - b.h;
        ctx.fillStyle = pal.box;
        drawRoundedRect(ctx, bx, by, b.w, b.h, 1.6);
        ctx.fill();
        ctx.fillStyle = pal.shade;
        ctx.fillRect(bx, by + b.h * 0.65, b.w, b.h * 0.35);
        // Cross ribbons
        ctx.fillStyle = pal.ribbon;
        ctx.fillRect(bx + b.w * 0.5 - 1.2, by, 2.4, b.h);
        ctx.fillRect(bx, by + b.h * 0.38, b.w, 2.2);
        // Bow loops on top
        ctx.beginPath();
        ctx.ellipse(x + b.ox - 2.4, by - 1.2, 2.4, 1.5, -0.3, 0, Math.PI * 2);
        ctx.ellipse(x + b.ox + 2.4, by - 1.2, 2.4, 1.5, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
        ctx.lineWidth = 0.8;
        drawRoundedRect(ctx, bx, by, b.w, b.h, 1.6);
        ctx.stroke();
      }
      break;
    }

    case 'crystal': {
      // Frosted winter ice crystals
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
      // Cute mini winter snowman with carrot nose, coal eyes, and crimson scarf
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(x, y + 7, 10, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Lower snowball
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(x, y + 2, 7.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(x - 0.8, y + 1, 6.8, 0, Math.PI * 2);
      ctx.fill();

      // Coal buttons
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x - 1, y - 0.5, 2, 2);
      ctx.fillRect(x - 1, y + 3, 2, 2);

      // Crimson winter scarf
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(x - 5.5, y - 5.5, 11, 2.8);
      ctx.fillRect(x + 2, y - 4, 2.6, 6);

      // Head snowball
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(x, y - 9.5, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 0.7;
      ctx.stroke();

      // Coal eyes
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x - 2.4, y - 11.2, 1.5, 1.5);
      ctx.fillRect(x + 0.9, y - 11.2, 1.5, 1.5);

      // Carrot nose
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(x, y - 9.2);
      ctx.lineTo(x + 4.8, y - 8.2);
      ctx.lineTo(x, y - 7.4);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'fern': {
      // Mini decorated Christmas tree: 3-tier snowy pine + twinkling ornaments + star topper
      const sway = Math.sin(worldTime * 1.4 + phase) * 0.9;
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath();
      ctx.ellipse(x, y + 7, 11, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Trunk
      ctx.fillStyle = '#78350f';
      ctx.fillRect(x - 2.5, y + 1, 5, 6);

      // 3-tier evergreen pine
      const tiers = [
        { by: y + 2, hw: 12, h: 11 },
        { by: y - 5, hw: 9.5, h: 10 },
        { by: y - 12, hw: 7, h: 9.5 },
      ];
      for (let t = 0; t < tiers.length; t++) {
        const tier = tiers[t];
        const sx = sway * ((t + 1) / 3);
        ctx.fillStyle = t % 2 === 0 ? '#166534' : '#15803d';
        ctx.beginPath();
        ctx.moveTo(x + sx, tier.by - tier.h);
        ctx.lineTo(x + tier.hw, tier.by);
        ctx.lineTo(x - tier.hw, tier.by);
        ctx.closePath();
        ctx.fill();

        // Snow tips along bottom branches
        ctx.fillStyle = 'rgba(241, 245, 249, 0.72)';
        ctx.beginPath();
        ctx.moveTo(x - tier.hw + 1, tier.by);
        ctx.lineTo(x - tier.hw * 0.4, tier.by - 2.2);
        ctx.lineTo(x + tier.hw * 0.35, tier.by - 1.2);
        ctx.lineTo(x + tier.hw - 1, tier.by);
        ctx.closePath();
        ctx.fill();
      }

      // Twinkling red/gold/cyan ornaments
      const ornaments = [
        { ox: -5.5, oy: -1, col: '#ef4444' },
        { ox: 4.5, oy: -2, col: '#facc15' },
        { ox: -2.8, oy: -8, col: '#38bdf8' },
        { ox: 3.8, oy: -8.5, col: '#ef4444' },
        { ox: 0.5, oy: -13.5, col: '#facc15' },
      ];
      for (let i = 0; i < ornaments.length; i++) {
        const o = ornaments[i];
        const pulse = 0.65 + 0.35 * Math.sin(worldTime * 3.8 + phase + i * 1.5);
        ctx.globalAlpha = pulse;
        ctx.fillStyle = o.col;
        ctx.beginPath();
        ctx.arc(x + o.ox + sway * 0.4, y + o.oy, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Glowing golden star topper
      const starX = x + sway;
      const starY = y - 22.5;
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 - Math.PI * 0.5;
        const rad = i % 2 === 0 ? 4.2 : 1.7;
        const px = starX + Math.cos(a) * rad;
        const py = starY + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'lantern': {
      // Winter streetlamp with snowy cap, holly wreath, and warm holiday glow
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.ellipse(x, y + 8, 7, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#3f3f46';
      ctx.fillRect(x - 4, y + 4, 8, 4);
      ctx.fillRect(x - 1.5, y - 14, 3, 19);
      ctx.fillRect(x - 5.5, y - 15.5, 11, 2.5);

      // Tiny snow cap atop lamp roof
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(x - 5, y - 17.5, 10, 2.5);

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

      // Mini evergreen wreath + red bow tied on the post
      ctx.strokeStyle = '#16a34a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y + 1, 3.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(x - 1.8, y - 3, 3.6, 1.8);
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
  // World-space snowfall drifting gently across the entire arena
  ctx.save();
  ctx.translate(camX, camY);
  drawFestiveSnowfall(ctx, viewW, viewH, worldTime, 48, camX * 0.65, camY * 0.65, 0.9);
  ctx.restore();

  // Subtle golden holiday twinkle sparks
  const spanW = Math.max(120, viewW + 120);
  const spanH = Math.max(120, viewH + 120);
  const count = 14;
  for (let i = 0; i < count; i++) {
    const sx = hash01(i, levelId, 503) * spanW;
    const sy = hash01(i, levelId, 509) * spanH;
    const speed = 8 + hash01(i, levelId, 521) * 12;
    const phase = hash01(i, levelId, 523) * Math.PI * 2;
    const size = 1.4 + hash01(i, levelId, 541) * 1.3;

    const wx = sx + Math.sin(worldTime * 0.7 + phase) * 28;
    const wy = sy + worldTime * (speed * 0.35);
    const alpha = 0.22 + (Math.sin(worldTime * 3.1 + phase) * 0.5 + 0.5) * 0.62;

    const lx = (((wx - camX) % spanW) + spanW) % spanW - 60;
    const ly = (((wy - camY) % spanH) + spanH) % spanH - 60;
    const dx = camX + lx;
    const dy = camY + ly;

    ctx.globalAlpha = alpha * 0.4;
    ctx.fillStyle = theme.moteColor;
    ctx.beginPath();
    ctx.arc(dx, dy, size * 2.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = alpha;
    ctx.fillStyle = theme.moteCore;
    ctx.beginPath();
    ctx.arc(dx, dy, size * 0.7, 0, Math.PI * 2);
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
      drawAutoTiledWall(ctx, level, theme, biomeId, r, c, c * ts, y, ts, worldTime);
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
