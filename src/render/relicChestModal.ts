import { RELIC_CATALOG } from '../systems/stats';
import type { PlayerBuild, RelicId } from '../systems/stats';
import { drawFestiveLightsGarland, drawSnowCapStrip } from './christmasTheme';

export const BOSS_CHEST_FALLBACK_ORBS = 65;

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

export function drawBossChest(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  worldTime: number,
  opened: boolean,
  nearPrompt: boolean,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(worldTime * 3.6);
  const floatBob = opened ? 0 : Math.sin(worldTime * 2.8) * 1.6;

  ctx.save();

  // Pulsing golden floor halo (flat concentric discs; safe on minimal mocks)
  ctx.globalAlpha = opened ? 0.14 : 0.18 + pulse * 0.14;
  fillCircle(ctx, x, y + 10, opened ? 34 : 44 + pulse * 8, '#f59e0b');
  ctx.globalAlpha = opened ? 0.2 : 0.28 + pulse * 0.16;
  fillCircle(ctx, x, y + 10, opened ? 24 : 31 + pulse * 4, '#fde68a');
  ctx.globalAlpha = 1;

  // Rotating golden light rays when unopened
  if (!opened) {
    const rayCount = 8;
    const baseAngle = worldTime * 0.65;
    for (let i = 0; i < rayCount; i += 1) {
      const a = baseAngle + (i * Math.PI * 2) / rayCount;
      const spread = 0.11;
      const innerR = 14;
      const outerR = i % 2 === 0 ? 52 + pulse * 8 : 38 + pulse * 5;
      ctx.globalAlpha = i % 2 === 0 ? 0.2 + pulse * 0.1 : 0.12 + pulse * 0.08;
      drawPolygon(
        ctx,
        [
          [x + Math.cos(a - spread) * innerR, y + 2 + Math.sin(a - spread) * innerR],
          [x + Math.cos(a) * outerR, y + 2 + Math.sin(a) * outerR],
          [x + Math.cos(a + spread) * innerR, y + 2 + Math.sin(a + spread) * innerR],
        ],
        '#fef08a',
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
      '#5c2d16',
      '#fbbf24',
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
      '#1e0f09',
    );
    // Warm golden glow spilling from chest interior
    ctx.globalAlpha = 0.55 + pulse * 0.25;
    ctx.fillStyle = '#facc15';
    ctx.fillRect(bodyX + 5, bodyY - 4, bodyW - 10, 8);
    ctx.globalAlpha = 1;
    // Festive ribbon band across back lid
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(x - 4, bodyY - 18, 8, 16);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(x - 2, bodyY - 18, 4, 16);
  }

  // Ornate chest base body
  ctx.fillStyle = '#78350f';
  ctx.fillRect(bodyX, bodyY, bodyW, bodyH);
  ctx.fillStyle = '#92400e';
  ctx.fillRect(bodyX + 3, bodyY + 3, bodyW - 6, bodyH - 8);
  // Horizontal wood plank accent
  ctx.fillStyle = '#5c2d16';
  ctx.fillRect(bodyX + 2, bodyY + 14, bodyW - 4, 2);

  // Gold side trim straps & base edge
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(bodyX, bodyY, 6, bodyH);
  ctx.fillRect(bodyX + bodyW - 6, bodyY, 6, bodyH);
  ctx.fillRect(bodyX, bodyY + bodyH - 4, bodyW, 4);
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(bodyX + 1, bodyY + 1, 2, bodyH - 5);
  ctx.fillRect(bodyX + bodyW - 3, bodyY + 1, 2, bodyH - 5);

  // Festive crimson ribbon vertical stripe on chest front
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(x - 4.5, bodyY, 9, bodyH - 2);
  ctx.fillStyle = '#fca5a5';
  ctx.fillRect(x - 1, bodyY, 2, bodyH - 2);

  // Outer gold rim stroke
  ctx.strokeStyle = nearPrompt && !opened ? '#fef08a' : '#fbbf24';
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
      '#b45309',
      nearPrompt ? '#fef08a' : '#fbbf24',
      2,
    );
    // Lid highlight bevel
    ctx.fillStyle = '#d97706';
    ctx.fillRect(bodyX + 5, lidY + 2, bodyW - 10, 5);
    // Gold lid corner straps
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(bodyX + 1, lidY + 2, 5, 13);
    ctx.fillRect(bodyX + bodyW - 6, lidY + 2, 5, 13);
    // Festive crimson bow ribbon on lid
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(x - 5, lidY, 10, 15);
    // Decorative bow loops
    drawPolygon(
      ctx,
      [
        [x - 2, lidY + 1],
        [x - 12, lidY - 7],
        [x - 10, lidY + 3],
      ],
      '#ef4444',
      '#7f1d1d',
      1,
    );
    drawPolygon(
      ctx,
      [
        [x + 2, lidY + 1],
        [x + 12, lidY - 7],
        [x + 10, lidY + 3],
      ],
      '#ef4444',
      '#7f1d1d',
      1,
    );
    // Holly berry knot at bow center
    fillCircle(ctx, x - 3.5, lidY + 1, 2.2, '#15803d');
    fillCircle(ctx, x + 3.5, lidY + 1, 2.2, '#15803d');
    fillCircle(ctx, x, lidY + 1, 2.3, '#fde047');

    // Glowing gold clasp & keyhole
    fillRoundedRect(ctx, x - 6, bodyY - 2, 12, 12, 3, '#fbbf24', '#78350f', 1.4);
    fillCircle(ctx, x, bodyY + 3, 2.5, '#fef9c3');
    ctx.fillStyle = '#451a03';
    ctx.fillRect(x - 1.1, bodyY + 3.5, 2.2, 4.2);
  } else {
    // Rising golden sparkles above opened chest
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
        i % 2 === 0 ? '#fef08a' : '#fbbf24',
      );
    }
    ctx.globalAlpha = 1;
  }

  // Floating world label & hint when unopened
  if (!opened) {
    const labelY = bodyY - 34 + Math.sin(worldTime * 3.2) * 2;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Subtle dark backing pill for crisp readability
    fillRoundedRect(
      ctx,
      x - 78,
      labelY - 10,
      156,
      20,
      8,
      'rgba(15, 23, 42, 0.82)',
      nearPrompt ? '#fef08a' : 'rgba(251, 191, 36, 0.72)',
      nearPrompt ? 1.6 : 1,
    );
    ctx.font = `700 10.5px ${FONT_FAMILY}`;
    ctx.fillStyle = nearPrompt ? '#fef9c3' : '#fde68a';
    ctx.fillText('✦ COFRE DE RELIQUIA ✦', x, labelY);

    const hintY = y + 32;
    if (nearPrompt) {
      fillRoundedRect(
        ctx,
        x - 52,
        hintY - 9,
        104,
        18,
        7,
        'rgba(185, 28, 28, 0.92)',
        '#fde047',
        1.5,
      );
      ctx.font = `800 10px ${FONT_FAMILY}`;
      ctx.fillStyle = '#fef9c3';
      ctx.fillText('¡ABRIR [E]!', x, hintY);
    } else {
      ctx.font = `600 9.5px ${FONT_FAMILY}`;
      ctx.fillStyle = '#fef3c7';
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
  const color = RELIC_CATALOG[relicId].color;

  ctx.save();

  switch (relicId) {
    case 'filo_universal': {
      // Sparkling living whetstone + crossed gleam edge
      drawPolygon(
        ctx,
        [
          [cx - r * 0.65, cy + r * 0.55],
          [cx + r * 0.35, cy - r * 0.68],
          [cx + r * 0.72, cy - r * 0.32],
          [cx - r * 0.28, cy + r * 0.78],
        ],
        '#f59e0b',
        '#fef3c7',
        1.6,
      );
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.42, cy + r * 0.42);
      ctx.lineTo(cx + r * 0.48, cy - r * 0.48);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.5, r * 0.14);
      ctx.stroke();
      // Gleam spark star
      const sx = cx + r * 0.32;
      const sy = cy - r * 0.56;
      const sr = r * 0.28;
      drawPolygon(
        ctx,
        [
          [sx, sy - sr],
          [sx + sr * 0.32, sy - sr * 0.32],
          [sx + sr, sy],
          [sx + sr * 0.32, sy + sr * 0.32],
          [sx, sy + sr],
          [sx - sr * 0.32, sy + sr * 0.32],
          [sx - sr, sy],
          [sx - sr * 0.32, sy - sr * 0.32],
        ],
        '#fef9c3',
      );
      break;
    }

    case 'nucleo_cargado': {
      // Overcharge orbital core with lightning bolt center
      strokeCircle(ctx, cx, cy, r * 0.72, color, Math.max(1.6, r * 0.12));
      for (let i = 0; i < 4; i += 1) {
        const a = (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r * 0.54, cy + Math.sin(a) * r * 0.54);
        ctx.lineTo(cx + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 0.9);
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = Math.max(1.5, r * 0.14);
        ctx.stroke();
      }
      fillCircle(ctx, cx, cy, r * 0.44, 'rgba(56, 189, 248, 0.32)');
      drawPolygon(
        ctx,
        [
          [cx + r * 0.08, cy - r * 0.48],
          [cx - r * 0.28, cy + r * 0.05],
          [cx + r * 0.02, cy + r * 0.05],
          [cx - r * 0.1, cy + r * 0.48],
          [cx + r * 0.3, cy - r * 0.06],
          [cx - r * 0.02, cy - r * 0.06],
        ],
        '#fef08a',
        '#0c4a6e',
        1,
      );
      break;
    }

    case 'prisma_elemental': {
      // Triangular crystal prism emitting 4 elemental rays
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
        'rgba(192, 132, 252, 0.35)',
        '#f5d0fe',
        1.8,
      );
      drawPolygon(
        ctx,
        [
          [cx - r * 0.1, cy - r * 0.72],
          [cx + r * 0.05, cy + r * 0.56],
          [cx - r * 0.68, cy + r * 0.52],
        ],
        'rgba(248, 250, 252, 0.22)',
      );
      break;
    }

    case 'catalizador_caustico': {
      // Alchemical flask with glowing green catalyst liquid & bubbles
      drawPolygon(
        ctx,
        [
          [cx - r * 0.22, cy - r * 0.72],
          [cx + r * 0.22, cy - r * 0.72],
          [cx + r * 0.22, cy - r * 0.26],
          [cx + r * 0.68, cy + r * 0.54],
          [cx + r * 0.44, cy + r * 0.76],
          [cx - r * 0.44, cy + r * 0.76],
          [cx - r * 0.68, cy + r * 0.54],
          [cx - r * 0.22, cy - r * 0.26],
        ],
        '#052e16',
        '#dcfce7',
        1.6,
      );
      drawPolygon(
        ctx,
        [
          [cx - r * 0.36, cy + r * 0.04],
          [cx + r * 0.36, cy + r * 0.04],
          [cx + r * 0.58, cy + r * 0.5],
          [cx + r * 0.38, cy + r * 0.68],
          [cx - r * 0.38, cy + r * 0.68],
          [cx - r * 0.58, cy + r * 0.5],
        ],
        color,
      );
      fillCircle(ctx, cx - r * 0.18, cy + r * 0.34, r * 0.13, '#dcfce7');
      fillCircle(ctx, cx + r * 0.16, cy - r * 0.48, r * 0.12, '#86efac');
      fillCircle(ctx, cx - r * 0.08, cy - r * 0.84, r * 0.1, '#4ade80');
      break;
    }

    case 'impulso_sismico': {
      // Heavy gauntlet fist above twin seismic shockwave chevrons
      drawPolygon(
        ctx,
        [
          [cx - r * 0.46, cy - r * 0.62],
          [cx + r * 0.46, cy - r * 0.62],
          [cx + r * 0.58, cy - r * 0.08],
          [cx + r * 0.32, cy + r * 0.24],
          [cx - r * 0.32, cy + r * 0.24],
          [cx - r * 0.58, cy - r * 0.08],
        ],
        color,
        '#ffedd5',
        1.6,
      );
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = Math.max(1.2, r * 0.1);
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.18, cy - r * 0.6);
      ctx.lineTo(cx - r * 0.18, cy - r * 0.12);
      ctx.moveTo(cx + r * 0.12, cy - r * 0.6);
      ctx.lineTo(cx + r * 0.12, cy - r * 0.12);
      ctx.stroke();
      // Shockwave chevrons
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = Math.max(1.6, r * 0.13);
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.72, cy + r * 0.34);
      ctx.lineTo(cx, cy + r * 0.58);
      ctx.lineTo(cx + r * 0.72, cy + r * 0.34);
      ctx.moveTo(cx - r * 0.54, cy + r * 0.62);
      ctx.lineTo(cx, cy + r * 0.84);
      ctx.lineTo(cx + r * 0.54, cy + r * 0.62);
      ctx.stroke();
      break;
    }

    case 'embestida_elemental': {
      // Swept forward dash arrowhead with trailing elemental streaks
      ctx.strokeStyle = '#fda4af';
      ctx.lineWidth = Math.max(1.5, r * 0.14);
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.88, cy - r * 0.32);
      ctx.lineTo(cx - r * 0.18, cy - r * 0.32);
      ctx.moveTo(cx - r * 0.76, cy);
      ctx.lineTo(cx - r * 0.08, cy);
      ctx.moveTo(cx - r * 0.88, cy + r * 0.32);
      ctx.lineTo(cx - r * 0.18, cy + r * 0.32);
      ctx.stroke();
      drawPolygon(
        ctx,
        [
          [cx + r * 0.82, cy],
          [cx - r * 0.24, cy - r * 0.64],
          [cx + r * 0.04, cy],
          [cx - r * 0.24, cy + r * 0.64],
        ],
        color,
        '#ffe4e6',
        1.6,
      );
      break;
    }

    case 'ritmo_frenetico': {
      // Golden tempo star flanked by twin kinetic chevrons
      drawPolygon(
        ctx,
        [
          [cx, cy - r * 0.76],
          [cx + r * 0.34, cy - r * 0.2],
          [cx + r * 0.22, cy + r * 0.52],
          [cx, cy + r * 0.78],
          [cx - r * 0.22, cy + r * 0.52],
          [cx - r * 0.34, cy - r * 0.2],
        ],
        color,
        '#fef9c3',
        1.5,
      );
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = Math.max(1.6, r * 0.13);
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.62, cy - r * 0.42);
      ctx.lineTo(cx - r * 0.86, cy);
      ctx.lineTo(cx - r * 0.62, cy + r * 0.42);
      ctx.moveTo(cx + r * 0.62, cy - r * 0.42);
      ctx.lineTo(cx + r * 0.86, cy);
      ctx.lineTo(cx + r * 0.62, cy + r * 0.42);
      ctx.stroke();
      fillCircle(ctx, cx, cy, r * 0.2, '#ffffff');
      break;
    }

    case 'corazon_vampirico': {
      // Faceted crimson siphon heart with inner golden vitality core
      drawPolygon(
        ctx,
        [
          [cx, cy + r * 0.8],
          [cx - r * 0.76, cy + r * 0.02],
          [cx - r * 0.72, cy - r * 0.46],
          [cx - r * 0.34, cy - r * 0.74],
          [cx, cy - r * 0.42],
          [cx + r * 0.34, cy - r * 0.74],
          [cx + r * 0.72, cy - r * 0.46],
          [cx + r * 0.76, cy + r * 0.02],
        ],
        '#e11d48',
        '#ffe4e6',
        1.6,
      );
      drawPolygon(
        ctx,
        [
          [cx, cy - r * 0.18],
          [cx + r * 0.26, cy + r * 0.12],
          [cx, cy + r * 0.48],
          [cx - r * 0.26, cy + r * 0.12],
        ],
        '#fde047',
      );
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

  private hitRects: ChestHitRect[] = [];

  public open(choices: RelicId[]): void {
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

    const compact = viewW < 620 || viewH < 390;
    const panelW = Math.min(820, Math.max(280, viewW - 24));
    const panelH = Math.min(430, Math.max(250, viewH - 24));
    const panelX = Math.floor((viewW - panelW) / 2);
    const panelY = Math.floor((viewH - panelH) / 2);

    const pulse = 0.5 + 0.5 * Math.sin(worldTime * 4.2);

    ctx.save();

    // Backdrop dim overlay
    ctx.fillStyle = 'rgba(8, 10, 22, 0.84)';
    ctx.fillRect(0, 0, viewW, viewH);

    // Outer festive crimson-gold panel glow frame
    fillRoundedRect(
      ctx,
      panelX - 3,
      panelY - 3,
      panelW + 6,
      panelH + 6,
      16,
      'rgba(185, 28, 28, 0.24)',
      'rgba(251, 191, 36, 0.45)',
      1.5,
    );
    fillRoundedRect(
      ctx,
      panelX,
      panelY,
      panelW,
      panelH,
      14,
      'rgba(16, 17, 30, 0.97)',
      '#fbbf24',
      2,
    );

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

    const padX = compact ? 12 : 20;
    const headerH = compact ? 48 : 64;
    const footerH = compact ? 24 : 32;

    // Header
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${compact ? 13.5 : 19}px ${FONT_FAMILY}`;
    ctx.fillStyle = '#fde68a';
    ctx.fillText(
      this.fallbackMode
        ? 'COFRE DE JEFE · TESORO COMPLETO'
        : 'COFRE DE JEFE · ELIGE 1 RELIQUIA',
      panelX + panelW / 2,
      panelY + (compact ? 22 : 28),
    );

    ctx.font = `600 ${compact ? 9.5 : 11.5}px ${FONT_FAMILY}`;
    ctx.fillStyle = '#fecaca';
    const slotText = this.fallbackMode
      ? 'Ya desbloqueaste las 8 reliquias · Recibe recompensa extra'
      : `Reliquias equipadas: ${build.equippedRelics.length}/${build.maxRelicSlots} · Gratis (Cofre de Jefe)`;
    ctx.fillText(slotText, panelX + panelW / 2, panelY + (compact ? 38 : 49));

    // Header separator
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(panelX + padX, panelY + headerH);
    ctx.lineTo(panelX + panelW - padX, panelY + headerH);
    ctx.stroke();

    const bodyX = panelX + padX;
    const bodyY = panelY + headerH + (compact ? 10 : 16);
    const bodyW = panelW - padX * 2;
    const bodyH = panelH - headerH - footerH - (compact ? 18 : 26);

    if (this.fallbackMode) {
      this.renderFallbackCard(ctx, bodyX, bodyY, bodyW, bodyH, compact, pulse);
    } else {
      this.renderRelicCards(ctx, bodyX, bodyY, bodyW, bodyH, build, compact, pulse);
    }

    // Footer divider & hints
    const footerY = panelY + panelH - footerH;
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(panelX + padX, footerY);
    ctx.lineTo(panelX + panelW - padX, footerY);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `500 ${compact ? 9 : 11}px ${FONT_FAMILY}`;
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
    compact: boolean,
    pulse: number,
  ): void {
    const cardW = Math.min(440, w);
    const cardH = Math.min(248, h);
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
    const emblemY = cy + (compact ? 48 : 68);
    fillCircle(ctx, emblemX, emblemY, compact ? 26 : 34, 'rgba(251, 191, 36, 0.16)');
    strokeCircle(ctx, emblemX, emblemY, compact ? 26 : 34, '#fbbf24', 1.8);
    // Golden treasure star + coin diamond
    const sr = compact ? 15 : 21;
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
    ctx.font = `800 ${compact ? 14 : 18}px ${FONT_FAMILY}`;
    ctx.fillStyle = '#fef08a';
    ctx.fillText(
      `+${BOSS_CHEST_FALLBACK_ORBS} Orbes + Curación Completa`,
      emblemX,
      cy + (compact ? 94 : 128),
    );

    ctx.font = `500 ${compact ? 10 : 12}px ${FONT_FAMILY}`;
    ctx.fillStyle = '#fde68a';
    ctx.fillText(
      'Colección completa: 8/8 reliquias obtenidas',
      emblemX,
      cy + (compact ? 116 : 156),
    );

    const btnW = Math.min(220, cardW - 28);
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

  private renderRelicCards(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    build: PlayerBuild,
    compact: boolean,
    pulse: number,
  ): void {
    const count = Math.max(1, this.choices.length);
    const gap = compact ? 8 : 14;
    const rawCardW = Math.floor((w - gap * (count - 1)) / count);
    const cardW = count === 1 ? Math.min(340, rawCardW) : rawCardW;
    const totalW = cardW * count + gap * (count - 1);
    const startX = Math.floor(x + (w - totalW) / 2);
    const slotsFull = build.equippedRelics.length >= build.maxRelicSlots;

    for (let i = 0; i < this.choices.length; i += 1) {
      const relicId = this.choices[i];
      const meta = RELIC_CATALOG[relicId];
      const isSelected = i === this.selectedIndex;
      const cx = startX + i * (cardW + gap);
      const cy = isSelected ? y - (compact ? 2 : 4) : y;
      const cardH = h;
      const innerPad = compact ? 8 : 13;
      const textMaxW = Math.max(40, cardW - innerPad * 2);

      // Selected aura halo
      if (isSelected) {
        fillRoundedRect(
          ctx,
          cx - 2,
          cy - 2,
          cardW + 4,
          cardH + 4,
          13,
          'rgba(251, 191, 36, 0.14)',
          meta.color,
          1.2,
        );
      }

      fillRoundedRect(
        ctx,
        cx,
        cy,
        cardW,
        cardH,
        11,
        isSelected ? 'rgba(38, 22, 30, 0.96)' : 'rgba(20, 22, 38, 0.9)',
        isSelected ? '#fde047' : 'rgba(251, 191, 36, 0.34)',
        isSelected ? 2.2 + pulse * 0.4 : 1.2,
      );

      // Top badge row: [1]/[2]/[3] and [TAG]
      const badgeY = cy + (compact ? 8 : 12);
      const keyW = compact ? 22 : 28;
      const keyH = compact ? 16 : 20;
      fillRoundedRect(
        ctx,
        cx + innerPad,
        badgeY,
        keyW,
        keyH,
        5,
        isSelected ? '#fbbf24' : 'rgba(30, 41, 59, 0.9)',
        isSelected ? '#fef9c3' : 'rgba(148, 163, 184, 0.4)',
        1,
      );
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `800 ${compact ? 9 : 10.5}px ${FONT_FAMILY}`;
      ctx.fillStyle = isSelected ? '#451a03' : '#e2e8f0';
      ctx.fillText(`[${i + 1}]`, cx + innerPad + keyW / 2, badgeY + keyH / 2);

      const tagLabel = `[${meta.tag}]`;
      const tagFontSize = compact ? 7.8 : 9.5;
      ctx.font = `700 ${tagFontSize}px ${FONT_FAMILY}`;
      const maxTagW = Math.max(40, cardW - innerPad * 2 - keyW - 6);
      const tagW = Math.min(maxTagW, Math.max(38, Math.ceil(measureTextWidthSafe(ctx, tagLabel, tagFontSize)) + 10));
      fillRoundedRect(
        ctx,
        cx + cardW - innerPad - tagW,
        badgeY,
        tagW,
        keyH,
        5,
        'rgba(15, 23, 42, 0.85)',
        meta.color,
        1,
      );
      ctx.fillStyle = meta.color;
      ctx.fillText(tagLabel, cx + cardW - innerPad - tagW / 2, badgeY + keyH / 2);

      // Relic emblem medallion
      const emblemR = compact ? 18 : 29;
      const emblemCx = cx + cardW / 2;
      const emblemCy = badgeY + keyH + (compact ? 22 : 38);
      fillCircle(ctx, emblemCx, emblemCy, emblemR + 4, 'rgba(251, 191, 36, 0.12)');
      fillCircle(ctx, emblemCx, emblemCy, emblemR, 'rgba(15, 23, 42, 0.92)');
      strokeCircle(ctx, emblemCx, emblemCy, emblemR, isSelected ? '#fde047' : meta.color, 1.8);
      drawRelicEmblem(ctx, emblemCx, emblemCy, emblemR * 1.48, relicId);

      // Relic name (wrapped cleanly if narrow)
      let cursorY = emblemCy + emblemR + (compact ? 12 : 18);
      const nameFontSize = compact ? 10 : 13.5;
      ctx.font = `800 ${nameFontSize}px ${FONT_FAMILY}`;
      ctx.fillStyle = '#fef9c3';
      const nameLines = wrapTextLines(ctx, meta.name, textMaxW, nameFontSize, compact ? 2 : 2);
      const nameLineStep = compact ? 11.5 : 16;
      for (let li = 0; li < nameLines.length; li += 1) {
        ctx.fillText(nameLines[li], emblemCx, cursorY);
        cursorY += nameLineStep;
      }

      // Summary area constrained above synergy + CTA
      const btnH = compact ? 24 : 30;
      const btnY = cy + cardH - btnH - (compact ? 8 : 12);
      const synFontSize = compact ? 7.8 : 9.5;
      const synY = btnY - (compact ? 12 : 17);
      const maxSummaryBottom = synY - (compact ? 10 : 14);

      const sumFontSize = compact ? 8.2 : 10.8;
      const sumLineStep = compact ? 9.8 : 14;
      const availableSumLines = Math.max(
        1,
        Math.min(4, Math.floor((maxSummaryBottom - cursorY + sumLineStep * 0.5) / sumLineStep)),
      );
      ctx.font = `500 ${sumFontSize}px ${FONT_FAMILY}`;
      ctx.fillStyle = '#e2e8f0';
      const sumLines = wrapTextLines(ctx, meta.summary, textMaxW, sumFontSize, availableSumLines);
      let sumY = cursorY + (compact ? 2 : 6);
      for (let li = 0; li < sumLines.length; li += 1) {
        if (sumY > maxSummaryBottom) {
          break;
        }
        ctx.fillText(sumLines[li], emblemCx, sumY);
        sumY += sumLineStep;
      }

      // Synergy line
      ctx.font = `600 ${synFontSize}px ${FONT_FAMILY}`;
      ctx.fillStyle = meta.color;
      const synLine = wrapTextLines(ctx, meta.synergy, textMaxW, synFontSize, 1)[0] ?? '';
      ctx.fillText(synLine, emblemCx, synY);

      // CTA pill
      const ctaText = slotsFull ? 'GUARDAR (3/3 LLENO)' : 'ELEGIR RELIQUIA';
      const ctaFontSize = compact ? 8.2 : 10.5;
      fillRoundedRect(
        ctx,
        cx + innerPad,
        btnY,
        cardW - innerPad * 2,
        btnH,
        7,
        isSelected ? 'rgba(185, 28, 28, 0.92)' : 'rgba(30, 41, 59, 0.85)',
        isSelected ? '#fde047' : 'rgba(251, 191, 36, 0.45)',
        isSelected ? 1.6 : 1,
      );
      ctx.font = `800 ${ctaFontSize}px ${FONT_FAMILY}`;
      ctx.fillStyle = isSelected ? '#fef9c3' : '#fde68a';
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
