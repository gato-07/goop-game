import { RARITY_CATALOG, RELIC_CATALOG, RELIC_ORDER } from '../systems/stats';
import type { ChestRewardTier, PlayerBuild, RelicId } from '../systems/stats';
import { drawFestiveLightsGarland, drawGildedFrame, drawSnowCapStrip } from './christmasTheme';

export const BOSS_CHEST_FALLBACK_ORBS = 75;

export interface RelicChestActionResult {
  action: 'none' | 'navigate' | 'pick_relic' | 'claim_fallback';
  relicId?: RelicId;
}

interface ChestHitRect {
  kind: 'relic' | 'fallback';
  index: number;
  relicId?: RelicId;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface ChestTierPalette {
  label: string;
  outerHalo: string;
  innerHalo: string;
  rayPrimary: string;
  raySecondary: string;
  bodyDark: string;
  bodyMid: string;
  plank: string;
  lidFill: string;
  lidHighlight: string;
  lidInner: string;
  strap: string;
  strapHighlight: string;
  trim: string;
  rim: string;
  rimPrompt: string;
  ribbon: string;
  ribbonHighlight: string;
  bowFill: string;
  bowStroke: string;
  knotCenter: string;
  claspFill: string;
  claspStroke: string;
  sparkleA: string;
  sparkleB: string;
  labelBorder: string;
  labelText: string;
  modalGlowBg: string;
  modalGlowBorder: string;
  modalBorder: string;
  modalHeader: string;
  modalSubtitle: string;
  modalDivider: string;
}

const CHEST_TIER_PALETTES: Record<ChestRewardTier, ChestTierPalette> = {
  normal: {
    label: '✦ COFRE DE RELIQUIA ✦',
    outerHalo: '#94a3b8',
    innerHalo: '#fbbf24',
    rayPrimary: '#e2e8f0',
    raySecondary: '#fde68a',
    bodyDark: '#334155',
    bodyMid: '#475569',
    plank: '#1e293b',
    lidFill: '#475569',
    lidHighlight: '#64748b',
    lidInner: '#0f172a',
    strap: '#94a3b8',
    strapHighlight: '#e2e8f0',
    trim: '#fbbf24',
    rim: '#cbd5e1',
    rimPrompt: '#fef08a',
    ribbon: '#b91c1c',
    ribbonHighlight: '#fca5a5',
    bowFill: '#dc2626',
    bowStroke: '#7f1d1d',
    knotCenter: '#fde047',
    claspFill: '#fbbf24',
    claspStroke: '#451a03',
    sparkleA: '#e2e8f0',
    sparkleB: '#fbbf24',
    labelBorder: 'rgba(148, 163, 184, 0.85)',
    labelText: '#f1f5f9',
    modalGlowBg: 'rgba(100, 116, 139, 0.22)',
    modalGlowBorder: 'rgba(251, 191, 36, 0.4)',
    modalBorder: '#cbd5e1',
    modalHeader: '#f8fafc',
    modalSubtitle: '#cbd5e1',
    modalDivider: 'rgba(148, 163, 184, 0.34)',
  },
  boss: {
    label: '✦ COFRE DE JEFE ✦',
    outerHalo: '#f59e0b',
    innerHalo: '#fde047',
    rayPrimary: '#fef08a',
    raySecondary: '#fbbf24',
    bodyDark: '#78350f',
    bodyMid: '#92400e',
    plank: '#5c2d16',
    lidFill: '#b45309',
    lidHighlight: '#d97706',
    lidInner: '#1e0f09',
    strap: '#f59e0b',
    strapHighlight: '#fef08a',
    trim: '#fde047',
    rim: '#fbbf24',
    rimPrompt: '#fef9c3',
    ribbon: '#dc2626',
    ribbonHighlight: '#fca5a5',
    bowFill: '#ef4444',
    bowStroke: '#7f1d1d',
    knotCenter: '#fef08a',
    claspFill: '#fde047',
    claspStroke: '#78350f',
    sparkleA: '#fef08a',
    sparkleB: '#f59e0b',
    labelBorder: 'rgba(251, 191, 36, 0.85)',
    labelText: '#fde68a',
    modalGlowBg: 'rgba(217, 119, 6, 0.24)',
    modalGlowBorder: 'rgba(253, 224, 71, 0.5)',
    modalBorder: '#fbbf24',
    modalHeader: '#fde68a',
    modalSubtitle: '#fef3c7',
    modalDivider: 'rgba(251, 191, 36, 0.34)',
  },
  challenge: {
    label: '✦ COFRE DE DESAFÍO ✦',
    outerHalo: '#f43f5e',
    innerHalo: '#fde047',
    rayPrimary: '#fda4af',
    raySecondary: '#fde047',
    bodyDark: '#4c0519',
    bodyMid: '#881337',
    plank: '#2b0512',
    lidFill: '#9f1239',
    lidHighlight: '#be123c',
    lidInner: '#1f030d',
    strap: '#f43f5e',
    strapHighlight: '#fecdd3',
    trim: '#fde047',
    rim: '#fb7185',
    rimPrompt: '#fef08a',
    ribbon: '#f59e0b',
    ribbonHighlight: '#fef9c3',
    bowFill: '#fbbf24',
    bowStroke: '#78350f',
    knotCenter: '#fff1f2',
    claspFill: '#fde047',
    claspStroke: '#4c0519',
    sparkleA: '#fda4af',
    sparkleB: '#fde047',
    labelBorder: 'rgba(244, 63, 94, 0.88)',
    labelText: '#ffe4e6',
    modalGlowBg: 'rgba(244, 63, 94, 0.24)',
    modalGlowBorder: 'rgba(253, 224, 71, 0.52)',
    modalBorder: '#f43f5e',
    modalHeader: '#ffe4e6',
    modalSubtitle: '#fde68a',
    modalDivider: 'rgba(244, 63, 94, 0.36)',
  },
};

const FONT_FAMILY = '"Inter", "Segoe UI", system-ui, sans-serif';

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): void {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  ctx.beginPath();
  if (typeof ctx.arcTo === 'function' && r > 0) {
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
  } else {
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
  }
  ctx.closePath();
}

function fillRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  stroke?: string,
  lineWidth = 1,
): void {
  roundedRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function traceCirclePath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
): void {
  const safeR = Math.max(0.25, r);
  ctx.beginPath();
  if (typeof ctx.arc === 'function') {
    ctx.arc(cx, cy, safeR, 0, Math.PI * 2);
  } else {
    const sides = 10;
    for (let i = 0; i < sides; i += 1) {
      const a = (i * Math.PI * 2) / sides;
      const px = cx + Math.cos(a) * safeR;
      const py = cy + Math.sin(a) * safeR;
      if (i === 0) {
        ctx.moveTo(px, py);
      } else {
        ctx.lineTo(px, py);
      }
    }
  }
  ctx.closePath();
}

function fillCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fill: string,
): void {
  traceCirclePath(ctx, cx, cy, r);
  ctx.fillStyle = fill;
  ctx.fill();
}

function strokeCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  stroke: string,
  lineWidth = 1.5,
): void {
  traceCirclePath(ctx, cx, cy, r);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

function measureTextWidthSafe(
  ctx: CanvasRenderingContext2D,
  text: string,
  approxFontSize: number,
): number {
  if (typeof ctx.measureText === 'function') {
    const measured = ctx.measureText(text);
    if (measured && Number.isFinite(measured.width)) {
      return measured.width;
    }
  }
  return text.length * approxFontSize * 0.56;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  approxFontSize: number,
  maxLines: number,
): string[] {
  const safeMaxW = Math.max(24, maxWidth);
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return [];
  }

  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (measureTextWidthSafe(ctx, candidate, approxFontSize) <= safeMaxW) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        for (let j = i + 1; j < words.length; j += 1) {
          const tailCandidate = `${current} ${words[j]}`;
          if (measureTextWidthSafe(ctx, tailCandidate, approxFontSize) <= safeMaxW) {
            current = tailCandidate;
          } else {
            while (
              current.length > 3 &&
              measureTextWidthSafe(ctx, `${current}…`, approxFontSize) > safeMaxW
            ) {
              current = current.slice(0, -1).trimEnd();
            }
            current = `${current}…`;
            break;
          }
        }
        break;
      }
    }
  }

  lines.push(current);
  return lines.slice(0, maxLines);
}

function drawPolygon(
  ctx: CanvasRenderingContext2D,
  points: ReadonlyArray<readonly [number, number]>,
  fill?: string,
  stroke?: string,
  lineWidth = 1.5,
): void {
  if (points.length < 2) {
    return;
  }
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) {
    ctx.lineTo(points[i][0], points[i][1]);
  }
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function drawStarSpark(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  sr: number,
  fill: string,
): void {
  drawPolygon(
    ctx,
    [
      [sx, sy - sr],
      [sx + sr * 0.3, sy - sr * 0.3],
      [sx + sr, sy],
      [sx + sr * 0.3, sy + sr * 0.3],
      [sx, sy + sr],
      [sx - sr * 0.3, sy + sr * 0.3],
      [sx - sr, sy],
      [sx - sr * 0.3, sy - sr * 0.3],
    ],
    fill,
  );
}

export function drawBossChest(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  worldTime: number,
  opened: boolean,
  nearPrompt: boolean,
  tier: ChestRewardTier = 'normal',
): void {
  const palette = CHEST_TIER_PALETTES[tier];
  const pulse = 0.5 + 0.5 * Math.sin(worldTime * (tier === 'challenge' ? 4.6 : 3.6));
  const floatBob = opened ? 0 : Math.sin(worldTime * 2.8) * 1.6;

  ctx.save();

  // Pulsing floor halo (flat concentric discs; safe on minimal mocks)
  const haloBoost = tier === 'normal' ? 0 : tier === 'boss' ? 4 : 6;
  ctx.globalAlpha = opened ? 0.14 : 0.18 + pulse * 0.14;
  fillCircle(ctx, x, y + 10, opened ? 34 : 44 + haloBoost + pulse * 8, palette.outerHalo);
  ctx.globalAlpha = opened ? 0.2 : 0.28 + pulse * 0.16;
  fillCircle(ctx, x, y + 10, opened ? 24 : 31 + haloBoost * 0.6 + pulse * 4, palette.innerHalo);
  ctx.globalAlpha = 1;

  // Rotating light rays when unopened
  if (!opened) {
    const rayCount = tier === 'normal' ? 6 : tier === 'boss' ? 8 : 10;
    const baseAngle = worldTime * (tier === 'challenge' ? 0.85 : 0.65);
    for (let i = 0; i < rayCount; i += 1) {
      const a = baseAngle + (i * Math.PI * 2) / rayCount;
      const spread = 0.11;
      const innerR = 14;
      const outerBase = tier === 'normal' ? 46 : tier === 'boss' ? 54 : 58;
      const outerR = i % 2 === 0 ? outerBase + pulse * 8 : outerBase - 14 + pulse * 5;
      ctx.globalAlpha = i % 2 === 0 ? 0.2 + pulse * 0.1 : 0.12 + pulse * 0.08;
      drawPolygon(
        ctx,
        [
          [x + Math.cos(a - spread) * innerR, y + 2 + Math.sin(a - spread) * innerR],
          [x + Math.cos(a) * outerR, y + 2 + Math.sin(a) * outerR],
          [x + Math.cos(a + spread) * innerR, y + 2 + Math.sin(a + spread) * innerR],
        ],
        i % 2 === 0 ? palette.rayPrimary : palette.raySecondary,
      );
    }
    ctx.globalAlpha = 1;
  }

  // Contact ground shadow
  ctx.globalAlpha = 0.42;
  ctx.fillStyle = '#020617';
  ctx.fillRect(x - 27, y + 14, 54, 8);
  ctx.globalAlpha = 1;

  const bodyW = 48;
  const bodyH = 26;
  const bodyX = x - bodyW / 2;
  const bodyY = y - 10 + floatBob;

  if (opened) {
    // Open lid tilted backwards
    drawPolygon(
      ctx,
      [
        [bodyX - 2, bodyY + 1],
        [bodyX + 4, bodyY - 19],
        [bodyX + bodyW - 4, bodyY - 19],
        [bodyX + bodyW + 2, bodyY + 1],
      ],
      palette.plank,
      palette.rim,
      2,
    );
    // Dark inner lid recess
    drawPolygon(
      ctx,
      [
        [bodyX + 3, bodyY - 1],
        [bodyX + 7, bodyY - 14],
        [bodyX + bodyW - 7, bodyY - 14],
        [bodyX + bodyW - 3, bodyY - 1],
      ],
      palette.lidInner,
    );
    // Glowing spill from chest interior
    ctx.globalAlpha = 0.55 + pulse * 0.25;
    ctx.fillStyle = palette.innerHalo;
    ctx.fillRect(bodyX + 5, bodyY - 4, bodyW - 10, 8);
    ctx.globalAlpha = 1;
    // Ribbon band across back lid
    ctx.fillStyle = palette.ribbon;
    ctx.fillRect(x - 4, bodyY - 18, 8, 16);
    ctx.fillStyle = palette.trim;
    ctx.fillRect(x - 2, bodyY - 18, 4, 16);
  }

  // Ornate chest base body
  ctx.fillStyle = palette.bodyDark;
  ctx.fillRect(bodyX, bodyY, bodyW, bodyH);
  ctx.fillStyle = palette.bodyMid;
  ctx.fillRect(bodyX + 3, bodyY + 3, bodyW - 6, bodyH - 8);
  // Horizontal plank accent
  ctx.fillStyle = palette.plank;
  ctx.fillRect(bodyX + 2, bodyY + 14, bodyW - 4, 2);

  // Side trim straps & base edge
  ctx.fillStyle = palette.strap;
  ctx.fillRect(bodyX, bodyY, 6, bodyH);
  ctx.fillRect(bodyX + bodyW - 6, bodyY, 6, bodyH);
  ctx.fillStyle = palette.trim;
  ctx.fillRect(bodyX, bodyY + bodyH - 4, bodyW, 4);
  ctx.fillStyle = palette.strapHighlight;
  ctx.fillRect(bodyX + 1, bodyY + 1, 2, bodyH - 5);
  ctx.fillRect(bodyX + bodyW - 3, bodyY + 1, 2, bodyH - 5);

  // Tier corner rivets / studs on boss & challenge chests
  if (tier === 'boss' || tier === 'challenge') {
    fillCircle(ctx, bodyX + 3, bodyY + 6, 1.5, '#fef9c3');
    fillCircle(ctx, bodyX + bodyW - 3, bodyY + 6, 1.5, '#fef9c3');
    fillCircle(ctx, bodyX + 3, bodyY + 19, 1.5, '#fef9c3');
    fillCircle(ctx, bodyX + bodyW - 3, bodyY + 19, 1.5, '#fef9c3');
  }

  // Ribbon vertical stripe on chest front
  ctx.fillStyle = palette.ribbon;
  ctx.fillRect(x - 4.5, bodyY, 9, bodyH - 2);
  ctx.fillStyle = palette.ribbonHighlight;
  ctx.fillRect(x - 1, bodyY, 2, bodyH - 2);

  // Outer rim stroke
  ctx.strokeStyle = nearPrompt && !opened ? palette.rimPrompt : palette.rim;
  ctx.lineWidth = nearPrompt && !opened ? 2.4 : 1.8;
  ctx.strokeRect(bodyX, bodyY, bodyW, bodyH);

  if (!opened) {
    // Closed vaulted lid
    const lidY = bodyY - 13;
    drawPolygon(
      ctx,
      [
        [bodyX - 2, bodyY + 2],
        [bodyX + 4, lidY],
        [bodyX + bodyW - 4, lidY],
        [bodyX + bodyW + 2, bodyY + 2],
      ],
      palette.lidFill,
      nearPrompt ? palette.rimPrompt : palette.rim,
      2,
    );
    // Lid highlight bevel
    ctx.fillStyle = palette.lidHighlight;
    ctx.fillRect(bodyX + 5, lidY + 2, bodyW - 10, 5);
    // Lid corner straps
    ctx.fillStyle = palette.strap;
    ctx.fillRect(bodyX + 1, lidY + 2, 5, 13);
    ctx.fillRect(bodyX + bodyW - 6, lidY + 2, 5, 13);
    // Ribbon on lid
    ctx.fillStyle = palette.ribbon;
    ctx.fillRect(x - 5, lidY, 10, 15);
    // Decorative bow loops
    drawPolygon(
      ctx,
      [
        [x - 2, lidY + 1],
        [x - 12, lidY - 7],
        [x - 10, lidY + 3],
      ],
      palette.bowFill,
      palette.bowStroke,
      1,
    );
    drawPolygon(
      ctx,
      [
        [x + 2, lidY + 1],
        [x + 12, lidY - 7],
        [x + 10, lidY + 3],
      ],
      palette.bowFill,
      palette.bowStroke,
      1,
    );

    if (tier === 'boss') {
      // Ornate mini crown finial on boss lid
      drawPolygon(
        ctx,
        [
          [x - 9, lidY + 1],
          [x - 10, lidY - 8],
          [x - 4, lidY - 4],
          [x, lidY - 11],
          [x + 4, lidY - 4],
          [x + 10, lidY - 8],
          [x + 9, lidY + 1],
        ],
        '#facc15',
        '#78350f',
        1.1,
      );
      fillCircle(ctx, x, lidY - 3, 2, '#ef4444');
    } else if (tier === 'challenge') {
      // Glowing crimson-gold diamond sigil on challenge lid
      drawPolygon(
        ctx,
        [
          [x, lidY - 9],
          [x + 7, lidY + 1],
          [x, lidY + 9],
          [x - 7, lidY + 1],
        ],
        '#f43f5e',
        '#fde047',
        1.3,
      );
      fillCircle(ctx, x, lidY + 1, 2.2, '#fef9c3');
    } else {
      // Festive holly berry knot at bow center
      fillCircle(ctx, x - 3.5, lidY + 1, 2.2, '#15803d');
      fillCircle(ctx, x + 3.5, lidY + 1, 2.2, '#15803d');
      fillCircle(ctx, x, lidY + 1, 2.3, palette.knotCenter);
    }

    // Glowing clasp & keyhole
    fillRoundedRect(
      ctx,
      x - 6,
      bodyY - 2,
      12,
      12,
      3,
      palette.claspFill,
      palette.claspStroke,
      1.4,
    );
    fillCircle(ctx, x, bodyY + 3, 2.5, '#fef9c3');
    ctx.fillStyle = tier === 'challenge' ? '#4c0519' : '#1e293b';
    ctx.fillRect(x - 1.1, bodyY + 3.5, 2.2, 4.2);
  } else {
    // Rising sparkles above opened chest
    for (let i = 0; i < 6; i += 1) {
      const cycle = (worldTime * 0.9 + i * 0.17) % 1;
      const sx = x + Math.sin(worldTime * 2.2 + i * 1.9) * (10 + (i % 3) * 5);
      const sy = bodyY - 6 - cycle * 32;
      const sr = (1 - cycle) * 3.4 + 0.8;
      ctx.globalAlpha = (1 - cycle) * 0.9;
      drawPolygon(
        ctx,
        [
          [sx, sy - sr * 1.6],
          [sx + sr, sy],
          [sx, sy + sr * 1.6],
          [sx - sr, sy],
        ],
        i % 2 === 0 ? palette.sparkleA : palette.sparkleB,
      );
    }
    ctx.globalAlpha = 1;
  }

  // Floating world label & hint when unopened
  if (!opened) {
    const labelY = bodyY - 34 + Math.sin(worldTime * 3.2) * 2;
    const pillW = Math.max(156, Math.min(200, Math.ceil(measureTextWidthSafe(ctx, palette.label, 10.5)) + 24));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    fillRoundedRect(
      ctx,
      x - pillW / 2,
      labelY - 10,
      pillW,
      20,
      8,
      'rgba(15, 23, 42, 0.85)',
      nearPrompt ? palette.rimPrompt : palette.labelBorder,
      nearPrompt ? 1.6 : 1.1,
    );
    ctx.font = `700 10.5px ${FONT_FAMILY}`;
    ctx.fillStyle = nearPrompt ? '#fef9c3' : palette.labelText;
    ctx.fillText(palette.label, x, labelY);

    const hintY = y + 32;
    if (nearPrompt) {
      fillRoundedRect(
        ctx,
        x - 52,
        hintY - 9,
        104,
        18,
        7,
        tier === 'challenge' ? 'rgba(190, 18, 60, 0.94)' : 'rgba(185, 28, 28, 0.92)',
        '#fde047',
        1.5,
      );
      ctx.font = `800 10px ${FONT_FAMILY}`;
      ctx.fillStyle = '#fef9c3';
      ctx.fillText('¡ABRIR [E]!', x, hintY);
    } else {
      ctx.font = `600 9.5px ${FONT_FAMILY}`;
      ctx.fillStyle = palette.labelText;
      ctx.fillText('Acércate para abrir', x, hintY);
    }
  }

  ctx.restore();
}

export function drawRelicEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  relicId: RelicId,
): void {
  const r = Math.max(8, size * 0.5);
  const strokeW = Math.max(1.2, r * 0.11);

  ctx.save();

  switch (relicId) {
    // ── COMMON ───────────────────────────────────────────────────────────────
    case 'gafas_criticas': {
      // Twin lens critical glasses with red sheen & glint
      const lensR = r * 0.34;
      const lx = cx - r * 0.4;
      const rx = cx + r * 0.4;
      const ly = cy + r * 0.04;
      // Temple arms behind lenses
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = strokeW;
      ctx.beginPath();
      ctx.moveTo(lx - lensR * 0.8, ly - r * 0.18);
      ctx.lineTo(lx - r * 0.18, ly - r * 0.54);
      ctx.moveTo(rx + lensR * 0.8, ly - r * 0.18);
      ctx.lineTo(rx + r * 0.18, ly - r * 0.54);
      ctx.stroke();
      // Lenses
      fillCircle(ctx, lx, ly, lensR, '#dc2626');
      strokeCircle(ctx, lx, ly, lensR, '#e2e8f0', strokeW);
      fillCircle(ctx, rx, ly, lensR, '#dc2626');
      strokeCircle(ctx, rx, ly, lensR, '#e2e8f0', strokeW);
      // Bridge
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(cx - r * 0.08, ly - r * 0.08, r * 0.16, r * 0.12);
      // Crisp specular glare slashes
      ctx.strokeStyle = '#fef2f2';
      ctx.lineWidth = Math.max(1.3, r * 0.1);
      ctx.beginPath();
      ctx.moveTo(lx - lensR * 0.45, ly + lensR * 0.25);
      ctx.lineTo(lx + lensR * 0.25, ly - lensR * 0.48);
      ctx.moveTo(rx - lensR * 0.45, ly + lensR * 0.25);
      ctx.lineTo(rx + lensR * 0.25, ly - lensR * 0.48);
      ctx.stroke();
      drawStarSpark(ctx, rx + lensR * 0.48, ly - lensR * 0.52, r * 0.22, '#fef08a');
      break;
    }

    case 'pezuna_cabra': {
      // Winged swift hoof
      // Left & right swept silver-white wings
      drawPolygon(
        ctx,
        [
          [cx - r * 0.12, cy - r * 0.06],
          [cx - r * 0.9, cy - r * 0.56],
          [cx - r * 0.72, cy - r * 0.18],
          [cx - r * 0.84, cy - r * 0.02],
          [cx - r * 0.52, cy + r * 0.14],
          [cx - r * 0.16, cy + r * 0.16],
        ],
        '#e2e8f0',
        '#64748b',
        1.1,
      );
      drawPolygon(
        ctx,
        [
          [cx + r * 0.12, cy - r * 0.06],
          [cx + r * 0.9, cy - r * 0.56],
          [cx + r * 0.72, cy - r * 0.18],
          [cx + r * 0.84, cy - r * 0.02],
          [cx + r * 0.52, cy + r * 0.14],
          [cx + r * 0.16, cy + r * 0.16],
        ],
        '#e2e8f0',
        '#64748b',
        1.1,
      );
      // Leg ankle + gold band
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(cx - r * 0.2, cy - r * 0.52, r * 0.4, r * 0.56);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(cx - r * 0.24, cy - r * 0.02, r * 0.48, r * 0.14);
      // Cloven dark hoof
      drawPolygon(
        ctx,
        [
          [cx - r * 0.26, cy + r * 0.12],
          [cx + r * 0.26, cy + r * 0.12],
          [cx + r * 0.42, cy + r * 0.68],
          [cx + r * 0.08, cy + r * 0.72],
          [cx, cy + r * 0.4],
          [cx - r * 0.08, cy + r * 0.72],
          [cx - r * 0.42, cy + r * 0.68],
        ],
        '#1e293b',
        '#cbd5e1',
        1.3,
      );
      break;
    }

    case 'jeringa_goop': {
      // Tilted syringe filled with viscous neon green goop
      // Needle pointing bottom-left
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = Math.max(1.4, r * 0.1);
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.42, cy + r * 0.42);
      ctx.lineTo(cx - r * 0.84, cy + r * 0.84);
      ctx.stroke();
      // Syringe barrel outer
      drawPolygon(
        ctx,
        [
          [cx - r * 0.48, cy + r * 0.24],
          [cx + r * 0.14, cy - r * 0.38],
          [cx + r * 0.38, cy - r * 0.14],
          [cx - r * 0.24, cy + r * 0.48],
        ],
        '#1e293b',
        '#cbd5e1',
        1.4,
      );
      // Goop fluid inside lower barrel
      drawPolygon(
        ctx,
        [
          [cx - r * 0.42, cy + r * 0.22],
          [cx - r * 0.04, cy - r * 0.16],
          [cx + r * 0.16, cy + r * 0.04],
          [cx - r * 0.22, cy + r * 0.42],
        ],
        '#4ade80',
      );
      // Plunger rod & handle
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = Math.max(1.5, r * 0.12);
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.26, cy - r * 0.26);
      ctx.lineTo(cx + r * 0.62, cy - r * 0.62);
      // T-handle
      ctx.moveTo(cx + r * 0.44, cy - r * 0.8);
      ctx.lineTo(cx + r * 0.8, cy - r * 0.44);
      // Finger flanges
      ctx.moveTo(cx + r * 0.04, cy - r * 0.48);
      ctx.lineTo(cx + r * 0.48, cy - r * 0.04);
      ctx.stroke();
      // Green goop droplet at tip
      fillCircle(ctx, cx - r * 0.82, cy + r * 0.82, r * 0.12, '#86efac');
      break;
    }

    case 'corazon_gelatina': {
      // Glossy slime heart with wobble droplets
      drawPolygon(
        ctx,
        [
          [cx, cy + r * 0.72],
          [cx - r * 0.72, cy + r * 0.04],
          [cx - r * 0.72, cy - r * 0.4],
          [cx - r * 0.36, cy - r * 0.68],
          [cx, cy - r * 0.36],
          [cx + r * 0.36, cy - r * 0.68],
          [cx + r * 0.72, cy - r * 0.4],
          [cx + r * 0.72, cy + r * 0.04],
        ],
        '#fb7185',
        '#e2e8f0',
        1.5,
      );
      // Inner translucent jelly core
      drawPolygon(
        ctx,
        [
          [cx, cy + r * 0.42],
          [cx - r * 0.44, cy - r * 0.04],
          [cx - r * 0.3, cy - r * 0.38],
          [cx, cy - r * 0.18],
          [cx + r * 0.3, cy - r * 0.38],
          [cx + r * 0.44, cy - r * 0.04],
        ],
        '#f43f5e',
      );
      // Glossy sheen arcs/dots
      fillCircle(ctx, cx - r * 0.32, cy - r * 0.34, r * 0.14, '#ffe4e6');
      fillCircle(ctx, cx - r * 0.14, cy - r * 0.44, r * 0.07, '#ffffff');
      // Slime beads dangling
      fillCircle(ctx, cx - r * 0.28, cy + r * 0.64, r * 0.1, '#fda4af');
      fillCircle(ctx, cx + r * 0.26, cy + r * 0.56, r * 0.09, '#cbd5e1');
      break;
    }

    // ── RARE ─────────────────────────────────────────────────────────────────
    case 'pluma_hermes': {
      // Winged azure dash feather with wind lines
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = Math.max(1.2, r * 0.1);
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.86, cy + r * 0.08);
      ctx.lineTo(cx - r * 0.38, cy + r * 0.08);
      ctx.moveTo(cx - r * 0.78, cy + r * 0.36);
      ctx.lineTo(cx - r * 0.3, cy + r * 0.36);
      ctx.stroke();
      // Feather plume
      drawPolygon(
        ctx,
        [
          [cx + r * 0.72, cy - r * 0.68],
          [cx + r * 0.66, cy - r * 0.12],
          [cx + r * 0.32, cy + r * 0.12],
          [cx + r * 0.22, cy + r * 0.34],
          [cx - r * 0.28, cy + r * 0.52],
          [cx - r * 0.26, cy + r * 0.12],
          [cx - r * 0.08, cy - r * 0.26],
          [cx + r * 0.26, cy - r * 0.56],
        ],
        '#38bdf8',
        '#e0f2fe',
        1.4,
      );
      // Inner pale feather vane
      drawPolygon(
        ctx,
        [
          [cx + r * 0.64, cy - r * 0.6],
          [cx + r * 0.42, cy - r * 0.2],
          [cx - r * 0.16, cy + r * 0.34],
          [cx + r * 0.12, cy - r * 0.3],
        ],
        '#bae6fd',
      );
      // Central quill shaft
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.4, r * 0.11);
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.58, cy + r * 0.78);
      ctx.lineTo(cx + r * 0.6, cy - r * 0.54);
      ctx.stroke();
      break;
    }

    case 'bateria_carga': {
      // Capacitor / battery cell with glowing energy bars & lightning
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(cx - r * 0.2, cy - r * 0.8, r * 0.4, r * 0.16);
      fillRoundedRect(
        ctx,
        cx - r * 0.44,
        cy - r * 0.64,
        r * 0.88,
        r * 1.38,
        r * 0.14,
        '#0c4a6e',
        '#7dd3fc',
        1.6,
      );
      // Glowing stacked charge bars
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(cx - r * 0.32, cy + r * 0.32, r * 0.64, r * 0.28);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(cx - r * 0.32, cy - r * 0.06, r * 0.64, r * 0.28);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(cx - r * 0.32, cy - r * 0.44, r * 0.64, r * 0.28);
      // Center lightning sigil
      drawPolygon(
        ctx,
        [
          [cx + r * 0.08, cy - r * 0.46],
          [cx - r * 0.24, cy + r * 0.06],
          [cx + r * 0.02, cy + r * 0.06],
          [cx - r * 0.1, cy + r * 0.5],
          [cx + r * 0.26, cy - r * 0.04],
          [cx - r * 0.02, cy - r * 0.04],
        ],
        '#facc15',
        '#0f172a',
        0.9,
      );
      break;
    }

    case 'colmillo_sanguino': {
      // Crescent harvest scythe / fang with crimson siphon tip
      // Curved handle shaft
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = Math.max(1.8, r * 0.14);
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.52, cy + r * 0.78);
      ctx.lineTo(cx + r * 0.22, cy - r * 0.52);
      ctx.stroke();
      // Crescent scythe blade / fang arc
      drawPolygon(
        ctx,
        [
          [cx + r * 0.22, cy - r * 0.62],
          [cx - r * 0.36, cy - r * 0.52],
          [cx - r * 0.78, cy - r * 0.14],
          [cx - r * 0.64, cy + r * 0.22],
          [cx - r * 0.44, cy - r * 0.14],
          [cx - r * 0.12, cy - r * 0.32],
          [cx + r * 0.46, cy - r * 0.34],
          [cx + r * 0.68, cy - r * 0.52],
        ],
        '#38bdf8',
        '#e0f2fe',
        1.4,
      );
      // Crimson lifesteal edge tip + drop
      drawPolygon(
        ctx,
        [
          [cx - r * 0.78, cy - r * 0.14],
          [cx - r * 0.64, cy + r * 0.22],
          [cx - r * 0.5, cy - r * 0.06],
        ],
        '#ef4444',
      );
      fillCircle(ctx, cx - r * 0.62, cy + r * 0.42, r * 0.12, '#f43f5e');
      fillCircle(ctx, cx + r * 0.48, cy + r * 0.14, r * 0.14, '#fb7185');
      break;
    }

    case 'guantelete_titan': {
      // Heavy armored sky-blue gauntlet + twin seismic shockwave chevrons
      drawPolygon(
        ctx,
        [
          [cx - r * 0.48, cy - r * 0.66],
          [cx + r * 0.48, cy - r * 0.66],
          [cx + r * 0.58, cy - r * 0.08],
          [cx + r * 0.36, cy + r * 0.26],
          [cx - r * 0.36, cy + r * 0.26],
          [cx - r * 0.58, cy - r * 0.08],
        ],
        '#38bdf8',
        '#e0f2fe',
        1.5,
      );
      // Knuckle plates
      ctx.strokeStyle = '#0c4a6e';
      ctx.lineWidth = Math.max(1.2, r * 0.1);
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.2, cy - r * 0.64);
      ctx.lineTo(cx - r * 0.2, cy - r * 0.1);
      ctx.moveTo(cx + r * 0.12, cy - r * 0.64);
      ctx.lineTo(cx + r * 0.12, cy - r * 0.1);
      ctx.stroke();
      // Gold knuckle rim highlight
      ctx.fillStyle = '#fde047';
      ctx.fillRect(cx - r * 0.46, cy - r * 0.16, r * 0.92, r * 0.14);
      // Shockwave chevrons
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = Math.max(1.6, r * 0.13);
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.72, cy + r * 0.38);
      ctx.lineTo(cx, cy + r * 0.62);
      ctx.lineTo(cx + r * 0.72, cy + r * 0.38);
      ctx.moveTo(cx - r * 0.54, cy + r * 0.64);
      ctx.lineTo(cx, cy + r * 0.86);
      ctx.lineTo(cx + r * 0.54, cy + r * 0.64);
      ctx.stroke();
      break;
    }

    // ── EPIC ─────────────────────────────────────────────────────────────────
    case 'ukelele_voltaico': {
      // Storm ukulele + crackling golden zap
      // Neck & fretboard angling top-right
      drawPolygon(
        ctx,
        [
          [cx - r * 0.04, cy + r * 0.04],
          [cx + r * 0.54, cy - r * 0.58],
          [cx + r * 0.68, cy - r * 0.44],
          [cx + r * 0.1, cy + r * 0.18],
        ],
        '#6b21a8',
        '#e9d5ff',
        1.1,
      );
      // Headstock
      drawPolygon(
        ctx,
        [
          [cx + r * 0.54, cy - r * 0.6],
          [cx + r * 0.78, cy - r * 0.78],
          [cx + r * 0.88, cy - r * 0.64],
          [cx + r * 0.68, cy - r * 0.44],
        ],
        '#a855f7',
        '#f5d0fe',
        1.1,
      );
      // Ukulele pear body (two overlapping circles)
      fillCircle(ctx, cx - r * 0.28, cy + r * 0.3, r * 0.44, '#9333ea');
      strokeCircle(ctx, cx - r * 0.28, cy + r * 0.3, r * 0.44, '#e9d5ff', 1.3);
      fillCircle(ctx, cx - r * 0.02, cy + r * 0.04, r * 0.28, '#a855f7');
      fillCircle(ctx, cx - r * 0.12, cy + r * 0.14, r * 0.14, '#1e1b4b');
      // Voltaic lightning bolt slashing across
      drawPolygon(
        ctx,
        [
          [cx - r * 0.68, cy - r * 0.52],
          [cx - r * 0.14, cy - r * 0.1],
          [cx - r * 0.36, cy + r * 0.08],
          [cx + r * 0.26, cy + r * 0.58],
          [cx + r * 0.04, cy + r * 0.1],
          [cx + r * 0.24, cy - r * 0.08],
        ],
        '#fde047',
        '#3b0764',
        0.9,
      );
      break;
    }

    case 'fuego_fatuo': {
      // Ghostly violet flame wisp with inner pale core & floating embers
      drawPolygon(
        ctx,
        [
          [cx, cy - r * 0.84],
          [cx + r * 0.28, cy - r * 0.34],
          [cx + r * 0.62, cy - r * 0.02],
          [cx + r * 0.54, cy + r * 0.54],
          [cx + r * 0.16, cy + r * 0.78],
          [cx - r * 0.24, cy + r * 0.76],
          [cx - r * 0.6, cy + r * 0.44],
          [cx - r * 0.54, cy - r * 0.12],
          [cx - r * 0.18, cy - r * 0.36],
        ],
        '#9333ea',
        '#f5d0fe',
        1.4,
      );
      drawPolygon(
        ctx,
        [
          [cx - r * 0.02, cy - r * 0.48],
          [cx + r * 0.34, cy + r * 0.08],
          [cx + r * 0.24, cy + r * 0.56],
          [cx - r * 0.26, cy + r * 0.52],
          [cx - r * 0.34, cy + r * 0.06],
        ],
        '#c084fc',
      );
      fillCircle(ctx, cx, cy + r * 0.26, r * 0.22, '#e0f2fe');
      // Subtle ghostly eyes
      fillCircle(ctx, cx - r * 0.12, cy + r * 0.22, r * 0.06, '#3b0764');
      fillCircle(ctx, cx + r * 0.12, cy + r * 0.22, r * 0.06, '#3b0764');
      // Floating embers
      fillCircle(ctx, cx - r * 0.62, cy - r * 0.5, r * 0.1, '#d8b4fe');
      fillCircle(ctx, cx + r * 0.58, cy - r * 0.42, r * 0.11, '#c084fc');
      break;
    }

    case 'prisma_arcano': {
      // Faceted triangular prism refracting 4 elemental beams
      const raySpecs: ReadonlyArray<readonly [number, number, string]> = [
        [r * 0.88, -r * 0.45, '#4ade80'],
        [r * 0.92, -r * 0.12, '#fb923c'],
        [r * 0.92, r * 0.22, '#38bdf8'],
        [r * 0.84, r * 0.52, '#c084fc'],
      ];
      for (let i = 0; i < raySpecs.length; i += 1) {
        const [rx, ry, rc] = raySpecs[i];
        ctx.beginPath();
        ctx.moveTo(cx + r * 0.2, cy);
        ctx.lineTo(cx + rx, cy + ry);
        ctx.strokeStyle = rc;
        ctx.lineWidth = Math.max(1.6, r * 0.13);
        ctx.stroke();
      }
      // Incoming white beam
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.92, cy + r * 0.18);
      ctx.lineTo(cx - r * 0.3, cy + r * 0.02);
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = Math.max(1.8, r * 0.14);
      ctx.stroke();
      // Faceted prism triangle
      drawPolygon(
        ctx,
        [
          [cx - r * 0.1, cy - r * 0.72],
          [cx + r * 0.45, cy + r * 0.6],
          [cx - r * 0.68, cy + r * 0.52],
        ],
        'rgba(192, 132, 252, 0.42)',
        '#f5d0fe',
        1.7,
      );
      drawPolygon(
        ctx,
        [
          [cx - r * 0.1, cy - r * 0.72],
          [cx + r * 0.05, cy + r * 0.56],
          [cx - r * 0.68, cy + r * 0.52],
        ],
        'rgba(248, 250, 252, 0.24)',
      );
      break;
    }

    case 'escudo_atenea': {
      // Radiant violet-gold kite shield with reflective facet
      strokeCircle(ctx, cx, cy, r * 0.86, 'rgba(192, 132, 252, 0.5)', 1.2);
      drawPolygon(
        ctx,
        [
          [cx, cy - r * 0.78],
          [cx + r * 0.64, cy - r * 0.46],
          [cx + r * 0.54, cy + r * 0.22],
          [cx, cy + r * 0.82],
          [cx - r * 0.54, cy + r * 0.22],
          [cx - r * 0.64, cy - r * 0.46],
        ],
        '#6b21a8',
        '#fde047',
        1.7,
      );
      // Left lighter reflective facet
      drawPolygon(
        ctx,
        [
          [cx, cy - r * 0.64],
          [cx, cy + r * 0.66],
          [cx - r * 0.42, cy + r * 0.16],
          [cx - r * 0.5, cy - r * 0.38],
        ],
        '#a855f7',
      );
      // Radiant emblem star/cross in center
      drawStarSpark(ctx, cx, cy - r * 0.04, r * 0.34, '#fef9c3');
      break;
    }

    // ── LEGENDARY ────────────────────────────────────────────────────────────
    case 'ojo_ciclope': {
      // Intense crimson cyclops eye + metallic crowbar glint slash
      drawPolygon(
        ctx,
        [
          [cx - r * 0.84, cy],
          [cx - r * 0.38, cy - r * 0.48],
          [cx + r * 0.38, cy - r * 0.48],
          [cx + r * 0.84, cy],
          [cx + r * 0.38, cy + r * 0.48],
          [cx - r * 0.38, cy + r * 0.48],
        ],
        '#fff1f2',
        '#f43f5e',
        1.8,
      );
      fillCircle(ctx, cx, cy, r * 0.38, '#e11d48');
      fillCircle(ctx, cx, cy, r * 0.22, '#4c0519');
      // Diamond slit pupil glint
      drawPolygon(
        ctx,
        [
          [cx, cy - r * 0.26],
          [cx + r * 0.08, cy],
          [cx, cy + r * 0.26],
          [cx - r * 0.08, cy],
        ],
        '#fef08a',
      );
      // Diagonal crowbar steel glint across corner
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = Math.max(1.8, r * 0.14);
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.72, cy + r * 0.66);
      ctx.lineTo(cx + r * 0.56, cy - r * 0.62);
      ctx.stroke();
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = Math.max(1.4, r * 0.11);
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.56, cy - r * 0.62);
      ctx.lineTo(cx + r * 0.74, cy - r * 0.44);
      ctx.stroke();
      drawStarSpark(ctx, cx + r * 0.28, cy - r * 0.34, r * 0.2, '#ffffff');
      break;
    }

    case 'daga_ceremonial': {
      // Twin crossed spirit daggers
      // Dagger 1 (bottom-left to top-right)
      drawPolygon(
        ctx,
        [
          [cx - r * 0.26, cy + r * 0.26],
          [cx + r * 0.74, cy - r * 0.74],
          [cx + r * 0.12, cy + r * 0.12],
        ],
        '#ffe4e6',
        '#f43f5e',
        1.2,
      );
      // Hilt 1
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = Math.max(1.8, r * 0.14);
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.68, cy + r * 0.68);
      ctx.lineTo(cx - r * 0.22, cy + r * 0.22);
      // Guard 1
      ctx.moveTo(cx - r * 0.46, cy + r * 0.08);
      ctx.lineTo(cx - r * 0.08, cy + r * 0.46);
      ctx.stroke();

      // Dagger 2 (bottom-right to top-left)
      drawPolygon(
        ctx,
        [
          [cx + r * 0.26, cy + r * 0.26],
          [cx - r * 0.74, cy - r * 0.74],
          [cx - r * 0.12, cy + r * 0.12],
        ],
        '#fda4af',
        '#9f1239',
        1.2,
      );
      // Hilt 2
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = Math.max(1.8, r * 0.14);
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.68, cy + r * 0.68);
      ctx.lineTo(cx + r * 0.22, cy + r * 0.22);
      // Guard 2
      ctx.moveTo(cx + r * 0.46, cy + r * 0.08);
      ctx.lineTo(cx + r * 0.08, cy + r * 0.46);
      ctx.stroke();

      fillCircle(ctx, cx, cy - r * 0.02, r * 0.15, '#fff1f2');
      fillCircle(ctx, cx - r * 0.68, cy + r * 0.68, r * 0.1, '#f43f5e');
      fillCircle(ctx, cx + r * 0.68, cy + r * 0.68, r * 0.1, '#f43f5e');
      break;
    }

    case 'pacto_carmesi': {
      // Crimson blood chalice + sacrificial blade plunged in
      // Chalice cup
      drawPolygon(
        ctx,
        [
          [cx - r * 0.56, cy - r * 0.18],
          [cx + r * 0.56, cy - r * 0.18],
          [cx + r * 0.36, cy + r * 0.34],
          [cx - r * 0.36, cy + r * 0.34],
        ],
        '#9f1239',
        '#fde047',
        1.4,
      );
      // Overflowing blood crest inside rim
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(cx - r * 0.48, cy - r * 0.2, r * 0.96, r * 0.18);
      // Stem & base
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(cx - r * 0.1, cy + r * 0.34, r * 0.2, r * 0.3);
      ctx.fillRect(cx - r * 0.38, cy + r * 0.62, r * 0.76, r * 0.16);
      // Vertical sacrificial blade descending into chalice
      drawPolygon(
        ctx,
        [
          [cx, cy + r * 0.12],
          [cx - r * 0.13, cy - r * 0.52],
          [cx + r * 0.13, cy - r * 0.52],
        ],
        '#ffe4e6',
        '#f43f5e',
        1.1,
      );
      // Crossguard + handle
      ctx.fillStyle = '#fde047';
      ctx.fillRect(cx - r * 0.32, cy - r * 0.58, r * 0.64, r * 0.12);
      ctx.fillRect(cx - r * 0.08, cy - r * 0.84, r * 0.16, r * 0.28);
      // Crimson droplets
      fillCircle(ctx, cx - r * 0.58, cy + r * 0.14, r * 0.11, '#fb7185');
      fillCircle(ctx, cx + r * 0.58, cy - r * 0.02, r * 0.1, '#f43f5e');
      break;
    }

    case 'marca_cazador': {
      // Crosshair crescent bow mark
      // Crosshair outer ring
      strokeCircle(ctx, cx, cy, r * 0.62, '#fb7185', 1.4);
      // Crescent bow arc on left
      drawPolygon(
        ctx,
        [
          [cx - r * 0.16, cy - r * 0.82],
          [cx - r * 0.74, cy - r * 0.36],
          [cx - r * 0.8, cy],
          [cx - r * 0.74, cy + r * 0.36],
          [cx - r * 0.16, cy + r * 0.82],
          [cx - r * 0.44, cy + r * 0.3],
          [cx - r * 0.52, cy],
          [cx - r * 0.44, cy - r * 0.3],
        ],
        '#f43f5e',
        '#ffe4e6',
        1.2,
      );
      // Crosshair ticks
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = Math.max(1.3, r * 0.1);
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.84);
      ctx.lineTo(cx, cy - r * 0.46);
      ctx.moveTo(cx, cy + r * 0.46);
      ctx.lineTo(cx, cy + r * 0.84);
      ctx.moveTo(cx - r * 0.66, cy);
      ctx.lineTo(cx + r * 0.82, cy);
      ctx.stroke();
      // Sharp arrow head pointing right
      drawPolygon(
        ctx,
        [
          [cx + r * 0.86, cy],
          [cx + r * 0.38, cy - r * 0.24],
          [cx + r * 0.5, cy],
          [cx + r * 0.38, cy + r * 0.24],
        ],
        '#fff1f2',
        '#f43f5e',
        1.1,
      );
      fillCircle(ctx, cx, cy, r * 0.14, '#fef08a');
      break;
    }

    // ── DIVINE ───────────────────────────────────────────────────────────────
    case 'trebol_57': {
      // Radiant golden multi-leaf clover
      strokeCircle(ctx, cx, cy, r * 0.88, '#fde047', 1.4);
      // Stem
      ctx.strokeStyle = '#16a34a';
      ctx.lineWidth = Math.max(2, r * 0.16);
      ctx.beginPath();
      ctx.moveTo(cx, cy + r * 0.08);
      ctx.lineTo(cx + r * 0.16, cy + r * 0.78);
      ctx.stroke();
      // 5 radiant emerald-gold leaves arranged in a crown ring
      for (let i = 0; i < 5; i += 1) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
        const lx = cx + Math.cos(a) * r * 0.38;
        const ly = cy + Math.sin(a) * r * 0.38;
        fillCircle(ctx, lx, ly, r * 0.28, i % 2 === 0 ? '#22c55e' : '#4ade80');
        strokeCircle(ctx, lx, ly, r * 0.28, '#fde047', 1.1);
      }
      drawStarSpark(ctx, cx, cy, r * 0.34, '#fef9c3');
      break;
    }

    case 'corona_olimpica': {
      // Golden winged crown
      // Outstretched divine wings
      drawPolygon(
        ctx,
        [
          [cx - r * 0.44, cy + r * 0.12],
          [cx - r * 0.94, cy - r * 0.34],
          [cx - r * 0.82, cy + r * 0.18],
          [cx - r * 0.56, cy + r * 0.46],
        ],
        '#fef9c3',
        '#f59e0b',
        1.1,
      );
      drawPolygon(
        ctx,
        [
          [cx + r * 0.44, cy + r * 0.12],
          [cx + r * 0.94, cy - r * 0.34],
          [cx + r * 0.82, cy + r * 0.18],
          [cx + r * 0.56, cy + r * 0.46],
        ],
        '#fef9c3',
        '#f59e0b',
        1.1,
      );
      // 5-point golden Olympic crown
      drawPolygon(
        ctx,
        [
          [cx - r * 0.56, cy + r * 0.48],
          [cx - r * 0.64, cy - r * 0.28],
          [cx - r * 0.28, cy + r * 0.04],
          [cx, cy - r * 0.66],
          [cx + r * 0.28, cy + r * 0.04],
          [cx + r * 0.64, cy - r * 0.28],
          [cx + r * 0.56, cy + r * 0.48],
        ],
        '#facc15',
        '#fef9c3',
        1.5,
      );
      // Base jewel band
      ctx.fillStyle = '#b45309';
      ctx.fillRect(cx - r * 0.52, cy + r * 0.28, r * 1.04, r * 0.18);
      fillCircle(ctx, cx, cy + r * 0.37, r * 0.12, '#f43f5e');
      fillCircle(ctx, cx - r * 0.3, cy + r * 0.37, r * 0.09, '#38bdf8');
      fillCircle(ctx, cx + r * 0.3, cy + r * 0.37, r * 0.09, '#38bdf8');
      drawStarSpark(ctx, cx, cy - r * 0.66, r * 0.2, '#ffffff');
      break;
    }

    case 'reloj_cronos': {
      // Celestial hourglass + clock ring ticks
      strokeCircle(ctx, cx, cy, r * 0.84, '#fde047', 1.4);
      // 4 cardinal clock marks
      ctx.strokeStyle = '#fef9c3';
      ctx.lineWidth = Math.max(1.3, r * 0.1);
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.84);
      ctx.lineTo(cx, cy - r * 0.66);
      ctx.moveTo(cx, cy + r * 0.66);
      ctx.lineTo(cx, cy + r * 0.84);
      ctx.moveTo(cx - r * 0.84, cy);
      ctx.lineTo(cx - r * 0.66, cy);
      ctx.moveTo(cx + r * 0.66, cy);
      ctx.lineTo(cx + r * 0.84, cy);
      ctx.stroke();
      // Hourglass frame caps
      ctx.fillStyle = '#facc15';
      ctx.fillRect(cx - r * 0.44, cy - r * 0.58, r * 0.88, r * 0.13);
      ctx.fillRect(cx - r * 0.44, cy + r * 0.45, r * 0.88, r * 0.13);
      // Glass bulbs
      drawPolygon(
        ctx,
        [
          [cx - r * 0.36, cy - r * 0.45],
          [cx + r * 0.36, cy - r * 0.45],
          [cx + r * 0.06, cy],
          [cx + r * 0.36, cy + r * 0.45],
          [cx - r * 0.36, cy + r * 0.45],
          [cx - r * 0.06, cy],
        ],
        'rgba(56, 189, 248, 0.25)',
        '#fef08a',
        1.4,
      );
      // Glowing golden time sand
      drawPolygon(
        ctx,
        [
          [cx - r * 0.22, cy - r * 0.28],
          [cx + r * 0.22, cy - r * 0.28],
          [cx, cy - r * 0.04],
        ],
        '#fde047',
      );
      drawPolygon(
        ctx,
        [
          [cx, cy + r * 0.12],
          [cx + r * 0.28, cy + r * 0.42],
          [cx - r * 0.28, cy + r * 0.42],
        ],
        '#38bdf8',
      );
      break;
    }

    case 'furia_zeus': {
      // Golden thunderbolt halo
      strokeCircle(ctx, cx, cy, r * 0.72, '#fde047', 1.8);
      // Radial divine halo flares
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = Math.max(1.3, r * 0.1);
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const a = (i * Math.PI) / 4;
        ctx.moveTo(cx + Math.cos(a) * r * 0.68, cy + Math.sin(a) * r * 0.68);
        ctx.lineTo(cx + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 0.9);
      }
      ctx.stroke();
      // Central monumental Olympic thunderbolt
      drawPolygon(
        ctx,
        [
          [cx + r * 0.14, cy - r * 0.86],
          [cx - r * 0.4, cy + r * 0.04],
          [cx + r * 0.04, cy + r * 0.04],
          [cx - r * 0.18, cy + r * 0.86],
          [cx + r * 0.42, cy - r * 0.1],
          [cx - r * 0.02, cy - r * 0.1],
        ],
        '#fef08a',
        '#b45309',
        1.4,
      );
      drawStarSpark(ctx, cx - r * 0.46, cy - r * 0.34, r * 0.18, '#ffffff');
      drawStarSpark(ctx, cx + r * 0.48, cy + r * 0.32, r * 0.18, '#fef9c3');
      break;
    }
  }

  ctx.restore();
}

export class RelicChestModal {
  public isOpen = false;
  public choices: RelicId[] = [];
  public selectedIndex = 0;
  public fallbackMode = false;
  public chestTier: ChestRewardTier = 'normal';

  private hitRects: ChestHitRect[] = [];

  public open(choices: RelicId[], tier: ChestRewardTier = 'normal'): void {
    this.chestTier = tier;
    this.isOpen = true;
    this.choices = choices.slice();
    this.fallbackMode = this.choices.length === 0;
    this.selectedIndex = 0;
    this.hitRects = [];
  }

  public close(): void {
    this.isOpen = false;
    this.choices = [];
    this.fallbackMode = false;
    this.selectedIndex = 0;
    this.chestTier = 'normal';
    this.hitRects = [];
  }

  public updateHover(x: number, y: number): boolean {
    if (!this.isOpen) {
      return false;
    }
    for (let i = this.hitRects.length - 1; i >= 0; i -= 1) {
      const rect = this.hitRects[i];
      if (x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h) {
        this.selectedIndex = rect.index;
        return true;
      }
    }
    return false;
  }

  public handleKey(code: string): RelicChestActionResult {
    if (!this.isOpen) {
      return { action: 'none' };
    }

    if (this.fallbackMode) {
      if (code === 'Enter' || code === 'Space' || code === 'Digit1') {
        return { action: 'claim_fallback' };
      }
      return { action: 'none' };
    }

    const count = this.choices.length;
    if (count === 0) {
      return { action: 'none' };
    }

    switch (code) {
      case 'ArrowLeft':
      case 'KeyA':
        this.selectedIndex = (this.selectedIndex - 1 + count) % count;
        return { action: 'navigate' };

      case 'ArrowRight':
      case 'KeyD':
        this.selectedIndex = (this.selectedIndex + 1) % count;
        return { action: 'navigate' };

      case 'Digit1':
        if (this.choices[0]) {
          this.selectedIndex = 0;
          return { action: 'pick_relic', relicId: this.choices[0] };
        }
        return { action: 'none' };

      case 'Digit2':
        if (this.choices[1]) {
          this.selectedIndex = 1;
          return { action: 'pick_relic', relicId: this.choices[1] };
        }
        return { action: 'none' };

      case 'Digit3':
        if (this.choices[2]) {
          this.selectedIndex = 2;
          return { action: 'pick_relic', relicId: this.choices[2] };
        }
        return { action: 'none' };

      case 'Enter':
      case 'Space': {
        const picked = this.choices[this.selectedIndex];
        return picked ? { action: 'pick_relic', relicId: picked } : { action: 'none' };
      }

      default:
        return { action: 'none' };
    }
  }

  public handleClick(x: number, y: number): RelicChestActionResult {
    if (!this.isOpen) {
      return { action: 'none' };
    }

    for (let i = this.hitRects.length - 1; i >= 0; i -= 1) {
      const rect = this.hitRects[i];
      if (x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h) {
        if (rect.kind === 'fallback') {
          return { action: 'claim_fallback' };
        }
        if (rect.relicId) {
          this.selectedIndex = rect.index;
          return { action: 'pick_relic', relicId: rect.relicId };
        }
      }
    }

    return { action: 'none' };
  }

  private getHeaderTitle(): string {
    if (this.fallbackMode) {
      if (this.chestTier === 'challenge') {
        return 'COFRE DE DESAFÍO · TESORO COMPLETO';
      }
      if (this.chestTier === 'boss') {
        return 'COFRE DE JEFE · TESORO COMPLETO';
      }
      return 'COFRE DE RELIQUIA · TESORO COMPLETO';
    }
    switch (this.chestTier) {
      case 'boss':
        return 'COFRE DE JEFE · ELIGE 1 RELIQUIA';
      case 'challenge':
        return 'COFRE DE DESAFÍO · ELIGE 1 (ÉPICA+)';
      case 'normal':
      default:
        return 'COFRE DE RELIQUIA · ELIGE 1';
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    build: PlayerBuild,
    worldTime: number,
  ): void {
    this.hitRects = [];
    if (!this.isOpen) {
      return;
    }

    const palette = CHEST_TIER_PALETTES[this.chestTier];
    const compact = viewW < 620 || viewH < 390;
    const panelW = Math.min(840, Math.max(280, viewW - 24));
    const panelH = Math.min(460, Math.max(250, viewH - (compact ? 20 : 24)));
    const panelX = Math.floor((viewW - panelW) / 2);
    const panelY = Math.floor((viewH - panelH) / 2);
    const totalRelics = RELIC_ORDER.length;

    const pulse = 0.5 + 0.5 * Math.sin(worldTime * 4.2);

    ctx.save();

    // Backdrop dim overlay
    ctx.fillStyle = 'rgba(8, 10, 22, 0.85)';
    ctx.fillRect(0, 0, viewW, viewH);

    // Outer tier-tinted panel glow frame
    fillRoundedRect(
      ctx,
      panelX - 3,
      panelY - 3,
      panelW + 6,
      panelH + 6,
      16,
      palette.modalGlowBg,
      palette.modalGlowBorder,
      1.5,
    );
    fillRoundedRect(
      ctx,
      panelX,
      panelY,
      panelW,
      panelH,
      14,
      'rgba(14, 16, 28, 0.97)',
      palette.modalBorder,
      2,
    );
    drawGildedFrame(ctx, panelX, panelY, panelW, panelH, 'ingame', palette.modalBorder);

    // Snow cap & festive lights garland across top edge
    drawSnowCapStrip(ctx, panelX + 12, panelY, panelW - 24, compact ? 4 : 6, 5);
    drawFestiveLightsGarland(
      ctx,
      panelX + 26,
      panelY + 3,
      panelX + panelW - 26,
      panelY + 3,
      Math.max(8, Math.floor(panelW / 58)),
      worldTime,
      { sag: 2.5, bulbRadius: compact ? 2.0 : 2.5, drawCord: false },
    );

    const padX = compact ? 10 : 20;
    const headerH = compact ? 44 : 62;
    const footerH = compact ? 22 : 30;

    // Header
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${compact ? 12.5 : 19}px ${FONT_FAMILY}`;
    ctx.fillStyle = palette.modalHeader;
    ctx.fillText(this.getHeaderTitle(), panelX + panelW / 2, panelY + (compact ? 20 : 26));

    ctx.font = `600 ${compact ? 9 : 11.5}px ${FONT_FAMILY}`;
    ctx.fillStyle = palette.modalSubtitle;
    const slotText = this.fallbackMode
      ? this.getFallbackStatus(build, totalRelics)
      : compact
        ? `Activas: ${build.equippedRelics.length}/${build.maxRelicSlots} · Colección pasiva`
        : `Reliquias activas: ${build.equippedRelics.length}/${build.maxRelicSlots} · Colección pasiva permanente`;
    ctx.fillText(slotText, panelX + panelW / 2, panelY + (compact ? 35 : 47));

    // Header separator
    ctx.strokeStyle = palette.modalDivider;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(panelX + padX, panelY + headerH);
    ctx.lineTo(panelX + panelW - padX, panelY + headerH);
    ctx.stroke();

    const bodyX = panelX + padX;
    const bodyY = panelY + headerH + (compact ? 8 : 14);
    const bodyW = panelW - padX * 2;
    const bodyH = panelH - headerH - footerH - (compact ? 14 : 24);

    if (this.fallbackMode) {
      this.renderFallbackCard(
        ctx,
        bodyX,
        bodyY,
        bodyW,
        bodyH,
        this.getFallbackStatus(build, totalRelics),
        compact,
        pulse,
      );
    } else {
      this.renderRelicCards(ctx, bodyX, bodyY, bodyW, bodyH, compact, pulse);
    }

    // Footer divider & hints
    const footerY = panelY + panelH - footerH;
    ctx.strokeStyle = palette.modalDivider;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(panelX + padX, footerY);
    ctx.lineTo(panelX + panelW - padX, footerY);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `500 ${compact ? 8.5 : 11}px ${FONT_FAMILY}`;
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(
      this.fallbackMode
        ? '[Enter / Espacio / Clic] Recoger tesoro'
        : '[A/D o ←/→] Navegar · [1/2/3] Elegir rápido · [Enter/Clic] Confirmar',
      panelX + panelW / 2,
      footerY + footerH / 2,
    );

    ctx.restore();
  }

  private renderFallbackCard(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    statusText: string,
    compact: boolean,
    pulse: number,
  ): void {
    const cardW = Math.min(460, w);
    const cardH = Math.min(264, h);
    const cx = Math.floor(x + (w - cardW) / 2);
    const cy = Math.floor(y + (h - cardH) / 2);

    fillRoundedRect(
      ctx,
      cx,
      cy,
      cardW,
      cardH,
      12,
      'rgba(46, 22, 22, 0.92)',
      '#fde047',
      2.2 + pulse * 0.6,
    );

    const emblemX = cx + cardW / 2;
    const emblemY = cy + (compact ? 48 : 72);
    fillCircle(ctx, emblemX, emblemY, compact ? 26 : 36, 'rgba(251, 191, 36, 0.16)');
    strokeCircle(ctx, emblemX, emblemY, compact ? 26 : 36, '#fbbf24', 1.8);
    // Golden treasure diamond + core
    const sr = compact ? 15 : 22;
    drawPolygon(
      ctx,
      [
        [emblemX, emblemY - sr],
        [emblemX + sr * 0.85, emblemY],
        [emblemX, emblemY + sr],
        [emblemX - sr * 0.85, emblemY],
      ],
      '#facc15',
      '#fef9c3',
      1.6,
    );
    fillCircle(ctx, emblemX, emblemY, sr * 0.34, '#b45309');

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${compact ? 13 : 18}px ${FONT_FAMILY}`;
    ctx.fillStyle = '#fef08a';
    ctx.fillText(
      `+${BOSS_CHEST_FALLBACK_ORBS} Orbes + Curación Completa`,
      emblemX,
      cy + (compact ? 94 : 134),
    );

    ctx.font = `600 ${compact ? 10 : 12.5}px ${FONT_FAMILY}`;
    ctx.fillStyle = '#fde68a';
    ctx.fillText(statusText, emblemX, cy + (compact ? 116 : 162));

    const btnW = Math.min(240, cardW - 28);
    const btnH = compact ? 30 : 38;
    const btnX = Math.floor(emblemX - btnW / 2);
    const btnY = cy + cardH - btnH - (compact ? 14 : 22);
    fillRoundedRect(
      ctx,
      btnX,
      btnY,
      btnW,
      btnH,
      8,
      'rgba(185, 28, 28, 0.92)',
      '#fde047',
      1.8,
    );
    ctx.font = `800 ${compact ? 10.5 : 12}px ${FONT_FAMILY}`;
    ctx.fillStyle = '#fef9c3';
    ctx.fillText('RECOGER TESORO [ENTER]', emblemX, btnY + btnH / 2);

    this.hitRects.push({ kind: 'fallback', index: 0, x: cx, y: cy, w: cardW, h: cardH });
  }

  private getFallbackStatus(build: PlayerBuild, totalRelics: number): string {
    if (build.unlockedRelics.size >= totalRelics) {
      return `¡Colección completa (${totalRelics}/${totalRelics})! · Recibe recompensa extra`;
    }
    return '¡Sin reliquias elegibles! · Recibe recompensa extra';
  }

  private renderRelicCards(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    compact: boolean,
    pulse: number,
  ): void {
    const count = Math.max(1, this.choices.length);
    const gap = compact ? 8 : 14;
    const rawCardW = Math.floor((w - gap * (count - 1)) / count);
    const cardW = count === 1 ? Math.min(340, rawCardW) : rawCardW;
    const totalW = cardW * count + gap * (count - 1);
    const startX = Math.floor(x + (w - totalW) / 2);

    for (let i = 0; i < this.choices.length; i += 1) {
      const relicId = this.choices[i];
      const meta = RELIC_CATALOG[relicId];
      const rarity = RARITY_CATALOG[meta.rarity];
      const isSelected = i === this.selectedIndex;
      const cx = startX + i * (cardW + gap);
      const cy = isSelected ? y - (compact ? 2 : 4) : y;
      const cardH = h;
      const innerPad = compact ? 7 : 13;
      const textMaxW = Math.max(40, cardW - innerPad * 2);

      // Selected rarity aura halo
      if (isSelected) {
        fillRoundedRect(
          ctx,
          cx - 3,
          cy - 3,
          cardW + 6,
          cardH + 6,
          13,
          rarity.glow,
          rarity.border,
          1.4,
        );
      }

      // Base card container
      fillRoundedRect(
        ctx,
        cx,
        cy,
        cardW,
        cardH,
        11,
        isSelected ? 'rgba(24, 24, 42, 0.97)' : 'rgba(18, 20, 34, 0.92)',
        isSelected ? rarity.border : rarity.color,
        isSelected ? 2.2 + pulse * 0.45 : 1.3,
      );

      // Subtle rarity-tinted header backdrop
      const headerBandH = compact ? 64 : 104;
      fillRoundedRect(
        ctx,
        cx + 2,
        cy + 2,
        cardW - 4,
        Math.min(headerBandH, cardH - 4),
        9,
        rarity.bg,
      );

      // Top rarity accent stripe
      ctx.fillStyle = isSelected ? rarity.border : rarity.color;
      ctx.fillRect(cx + 12, cy + 1, Math.max(8, cardW - 24), compact ? 2.5 : 3);

      // Top badge row: [1]/[2]/[3] key badge + Rarity Pill
      const badgeY = cy + (compact ? 7 : 11);
      const keyW = compact ? 20 : 28;
      const keyH = compact ? 15 : 20;
      fillRoundedRect(
        ctx,
        cx + innerPad,
        badgeY,
        keyW,
        keyH,
        5,
        isSelected ? rarity.border : 'rgba(15, 23, 42, 0.85)',
        isSelected ? '#ffffff' : rarity.color,
        1,
      );
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `800 ${compact ? 8.5 : 10.5}px ${FONT_FAMILY}`;
      ctx.fillStyle = isSelected ? '#0f172a' : '#e2e8f0';
      ctx.fillText(`[${i + 1}]`, cx + innerPad + keyW / 2, badgeY + keyH / 2);

      const rarityLabel = rarity.label.toUpperCase();
      const rarityFontSize = compact ? 7.4 : 9.2;
      ctx.font = `800 ${rarityFontSize}px ${FONT_FAMILY}`;
      const maxRarityW = Math.max(42, cardW - innerPad * 2 - keyW - 6);
      const rarityW = Math.min(
        maxRarityW,
        Math.max(40, Math.ceil(measureTextWidthSafe(ctx, rarityLabel, rarityFontSize)) + 12),
      );
      fillRoundedRect(
        ctx,
        cx + cardW - innerPad - rarityW,
        badgeY,
        rarityW,
        keyH,
        keyH / 2,
        rarity.bg,
        rarity.border,
        1.2,
      );
      ctx.fillStyle = isSelected ? '#ffffff' : rarity.color;
      ctx.fillText(rarityLabel, cx + cardW - innerPad - rarityW / 2, badgeY + keyH / 2);

      // Relic emblem medallion
      const emblemR = compact ? 16 : 29;
      const emblemCx = cx + cardW / 2;
      const emblemCy = badgeY + keyH + (compact ? 19 : 36);
      fillCircle(ctx, emblemCx, emblemCy, emblemR + (compact ? 3 : 5), rarity.glow);
      fillCircle(ctx, emblemCx, emblemCy, emblemR, 'rgba(15, 23, 42, 0.94)');
      strokeCircle(
        ctx,
        emblemCx,
        emblemCy,
        emblemR,
        isSelected ? rarity.border : rarity.color,
        isSelected ? 2 : 1.5,
      );
      drawRelicEmblem(ctx, emblemCx, emblemCy, emblemR * 1.48, relicId);

      // Relic name (wrapped cleanly if narrow)
      let cursorY = emblemCy + emblemR + (compact ? 10 : 18);
      const nameFontSize = compact ? 9.4 : 13.5;
      ctx.font = `800 ${nameFontSize}px ${FONT_FAMILY}`;
      ctx.fillStyle = '#fef9c3';
      const nameLines = wrapTextLines(ctx, meta.name, textMaxW, nameFontSize, 2);
      const nameLineStep = compact ? 10.5 : 16;
      for (let li = 0; li < nameLines.length; li += 1) {
        ctx.fillText(nameLines[li], emblemCx, cursorY);
        cursorY += nameLineStep;
      }

      // [TAG] line right beneath the relic name
      const tagLabel = `[${meta.tag}]`;
      const tagFontSize = compact ? 7.2 : 9.2;
      ctx.font = `700 ${tagFontSize}px ${FONT_FAMILY}`;
      ctx.fillStyle = rarity.color;
      ctx.fillText(tagLabel, emblemCx, cursorY + (compact ? 1 : 2));
      cursorY += compact ? 11 : 17;

      // Footer anchors inside card: CTA pill, optional inspiration, synergy
      const btnH = compact ? 22 : 30;
      const btnY = cy + cardH - btnH - (compact ? 7 : 12);
      const inspFontSize = 8.8;
      const inspY = btnY - 12;
      const synFontSize = compact ? 7.4 : 9.5;
      const synY = compact ? btnY - 10 : inspY - 15;
      const maxSummaryBottom = synY - (compact ? 9 : 13);

      // Summary area constrained above synergy + optional inspiration + CTA
      const sumFontSize = compact ? 7.8 : 10.6;
      const sumLineStep = compact ? 9.2 : 13.5;
      const availableSumLines = Math.max(
        1,
        Math.min(5, Math.floor((maxSummaryBottom - cursorY + sumLineStep * 0.5) / sumLineStep)),
      );
      ctx.font = `500 ${sumFontSize}px ${FONT_FAMILY}`;
      ctx.fillStyle = '#e2e8f0';
      const sumLines = wrapTextLines(ctx, meta.summary, textMaxW, sumFontSize, availableSumLines);
      let sumY = cursorY + (compact ? 1 : 4);
      for (let li = 0; li < sumLines.length; li += 1) {
        if (sumY > maxSummaryBottom) {
          break;
        }
        ctx.fillText(sumLines[li], emblemCx, sumY);
        sumY += sumLineStep;
      }

      // Synergy line
      ctx.font = `600 ${synFontSize}px ${FONT_FAMILY}`;
      ctx.fillStyle = rarity.color;
      const synLine = wrapTextLines(ctx, meta.synergy, textMaxW, synFontSize, 1)[0] ?? '';
      ctx.fillText(synLine, emblemCx, synY);

      // Subtle inspiration hint on non-compact viewports
      if (!compact && meta.inspiration) {
        ctx.font = `500 ${inspFontSize}px ${FONT_FAMILY}`;
        ctx.fillStyle = '#94a3b8';
        const inspLine = wrapTextLines(ctx, meta.inspiration, textMaxW, inspFontSize, 1)[0] ?? '';
        ctx.fillText(inspLine, emblemCx, inspY);
      }

      // CTA pill (always passive collection — never shows slot cap)
      const ctaText = 'TOMAR RELIQUIA';
      const ctaFontSize = compact ? 8 : 10.5;
      fillRoundedRect(
        ctx,
        cx + innerPad,
        btnY,
        cardW - innerPad * 2,
        btnH,
        7,
        isSelected ? rarity.color : 'rgba(30, 41, 59, 0.88)',
        isSelected ? '#ffffff' : rarity.border,
        isSelected ? 1.6 : 1,
      );
      ctx.font = `800 ${ctaFontSize}px ${FONT_FAMILY}`;
      ctx.fillStyle = isSelected ? '#0f172a' : rarity.color;
      ctx.fillText(ctaText, emblemCx, btnY + btnH / 2);

      this.hitRects.push({
        kind: 'relic',
        index: i,
        relicId,
        x: cx,
        y: cy,
        w: cardW,
        h: cardH,
      });
    }
  }
}
