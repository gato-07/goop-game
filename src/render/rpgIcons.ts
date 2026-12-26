import type { ElementType } from '../engine/types';
import { drawHollySprig, drawSantaHat } from './christmasTheme';

export type WeaponIconKind = 'blade' | 'whip' | 'hammer' | 'boomerang';

export type RpgStatIconKind = 'hp' | 'pwr' | 'mov' | 'crit' | 'energy' | 'cd';

export interface GoopPortraitOptions {
  activeElement?: ElementType;
  hpRatio: number;
  arenaNumber: number;
  animTime: number;
  accentColor?: string;
  characterId?: 'ninja' | 'mage' | 'orc' | 'engineer';
}

const DARK_OUTLINE = '#090d16';

const ELEMENT_AURA_COLORS: Record<ElementType, { glow: string; rim: string }> = {
  none: { glow: 'rgba(52, 211, 153, 0.24)', rim: '#34d399' },
  acid: { glow: 'rgba(74, 222, 128, 0.34)', rim: '#4ade80' },
  magma: { glow: 'rgba(251, 146, 60, 0.34)', rim: '#fb923c' },
  cryo: { glow: 'rgba(56, 189, 248, 0.34)', rim: '#38bdf8' },
  voltaic: { glow: 'rgba(192, 132, 252, 0.34)', rim: '#c084fc' },
};

function safeTranslate(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  if (typeof ctx.translate === 'function') {
    ctx.translate(x, y);
  }
}

function safeRotate(ctx: CanvasRenderingContext2D, angle: number): void {
  if (typeof ctx.rotate === 'function') {
    ctx.rotate(angle);
  }
}

function safeStrokeRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  if (typeof ctx.strokeRect === 'function') {
    ctx.strokeRect(x, y, w, h);
  }
}

function quadTo(
  ctx: CanvasRenderingContext2D,
  cpx: number,
  cpy: number,
  x: number,
  y: number,
): void {
  if (typeof ctx.quadraticCurveTo === 'function') {
    ctx.quadraticCurveTo(cpx, cpy, x, y);
  } else {
    ctx.lineTo(x, y);
  }
}

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): void {
  const r = Math.max(0, Math.min(radius, w * 0.5, h * 0.5));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

function traceHeartPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy + r * 0.86);
  quadTo(ctx, cx - r * 1.12, cy + r * 0.16, cx - r * 0.96, cy - r * 0.36);
  quadTo(ctx, cx - r * 0.84, cy - r * 0.95, cx - r * 0.36, cy - r * 0.88);
  quadTo(ctx, cx - r * 0.08, cy - r * 0.82, cx, cy - r * 0.46);
  quadTo(ctx, cx + r * 0.08, cy - r * 0.82, cx + r * 0.36, cy - r * 0.88);
  quadTo(ctx, cx + r * 0.84, cy - r * 0.95, cx + r * 0.96, cy - r * 0.36);
  quadTo(ctx, cx + r * 1.12, cy + r * 0.16, cx, cy + r * 0.86);
  ctx.closePath();
}

function traceHalfHeartLeftPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy + r * 0.86);
  quadTo(ctx, cx - r * 1.12, cy + r * 0.16, cx - r * 0.96, cy - r * 0.36);
  quadTo(ctx, cx - r * 0.84, cy - r * 0.95, cx - r * 0.36, cy - r * 0.88);
  quadTo(ctx, cx - r * 0.08, cy - r * 0.82, cx, cy - r * 0.46);
  ctx.lineTo(cx, cy + r * 0.86);
  ctx.closePath();
}

function drawFourPointSparkle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fill: string,
): void {
  const inner = r * 0.28;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + inner, cy - inner);
  ctx.lineTo(cx + r, cy);
  ctx.lineTo(cx + inner, cy + inner);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - inner, cy + inner);
  ctx.lineTo(cx - r, cy);
  ctx.lineTo(cx - inner, cy - inner);
  ctx.closePath();
  ctx.fill();
}

export function drawGoopPortrait(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  opts: GoopPortraitOptions,
): void {
  const r = Math.max(10, radius);
  const hpRatio = Math.max(0, Math.min(1, opts.hpRatio));
  const isLowHp = hpRatio < 0.3;
  const element: ElementType = opts.activeElement ?? 'none';
  const aura = ELEMENT_AURA_COLORS[element];
  const bob = Math.sin(opts.animTime * 4) * r * 0.035;
  const lowHpPulse = isLowHp ? 0.5 + 0.5 * Math.sin(opts.animTime * 9) : 0;

  ctx.save();

  // Outer dark shadow border
  ctx.beginPath();
  ctx.arc(cx, cy, r + 2.4, 0, Math.PI * 2);
  ctx.fillStyle = DARK_OUTLINE;
  ctx.fill();

  // Gold-trimmed bevelled outer ring
  ctx.beginPath();
  ctx.arc(cx, cy, r + 0.8, 0, Math.PI * 2);
  ctx.fillStyle = isLowHp ? '#ea580c' : '#d97706';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, r - 0.5, 0, Math.PI * 2);
  ctx.strokeStyle = isLowHp ? '#fca5a5' : '#fde68a';
  ctx.lineWidth = Math.max(1.2, r * 0.08);
  ctx.stroke();

  // Inner dark medallion recess
  const innerR = r * 0.82;
  ctx.beginPath();
  ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
  ctx.fillStyle = '#0f172a';
  ctx.fill();

  // Subtle elemental / danger aura tint inside medallion
  ctx.beginPath();
  ctx.arc(cx, cy, innerR * 0.92, 0, Math.PI * 2);
  ctx.fillStyle = isLowHp
    ? `rgba(239, 68, 68, ${(0.22 + lowHpPulse * 0.22).toFixed(2)})`
    : opts.accentColor
      ? opts.accentColor
      : aura.glow;
  if (!isLowHp && opts.accentColor) {
    ctx.globalAlpha = 0.22;
  }
  ctx.fill();
  ctx.globalAlpha = 1;

  // Inner bevel ring
  ctx.beginPath();
  ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
  ctx.strokeStyle = isLowHp ? '#fb7185' : aura.rim;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Four ornate gold bezel rivets
  const rivetR = Math.max(1.2, r * 0.065);
  const rivetDist = r * 0.91;
  const rivetAngles = [-Math.PI * 0.5, 0, Math.PI * 0.5, Math.PI];
  for (let i = 0; i < rivetAngles.length; i += 1) {
    const rx = cx + Math.cos(rivetAngles[i]) * rivetDist;
    const ry = cy + Math.sin(rivetAngles[i]) * rivetDist;
    ctx.beginPath();
    ctx.arc(rx, ry, rivetR, 0, Math.PI * 2);
    ctx.fillStyle = '#fef3c7';
    ctx.fill();
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 0.7;
    ctx.stroke();
  }

  // Mini Goop hero dome silhouette (class-matched when characterId is set)
  const charId = opts.characterId;
  const headY = cy + r * 0.1 + bob;
  const headW = charId === 'orc' ? innerR * 0.84 : innerR * 0.76;
  const headH = innerR * 0.72;

  const bodyFill =
    charId === 'ninja'
      ? '#312e81'
      : charId === 'mage'
        ? '#7e22ce'
        : charId === 'orc'
          ? '#15803d'
          : charId === 'engineer'
            ? '#c2410c'
            : '#16a34a';
  const bodyHighlight =
    charId === 'ninja'
      ? '#6366f1'
      : charId === 'mage'
        ? '#c084fc'
        : charId === 'orc'
          ? '#4ade80'
          : charId === 'engineer'
            ? '#fbbf24'
            : '#4ade80';
  const bodyOutline =
    charId === 'ninja'
      ? '#0f172a'
      : charId === 'mage'
        ? '#3b0764'
        : charId === 'engineer'
          ? '#451a03'
          : '#052e16';
  const bandFill =
    charId === 'ninja'
      ? '#e11d48'
      : charId === 'orc'
        ? '#dc2626'
        : charId === 'engineer'
          ? '#b45309'
          : '#ef4444';
  const bandStroke =
    charId === 'ninja' ? '#4c0519' : charId === 'engineer' ? '#451a03' : '#7f1d1d';

  ctx.beginPath();
  ctx.moveTo(cx - headW, headY + headH * 0.52);
  quadTo(ctx, cx - headW * 1.05, headY - headH * 0.68, cx, headY - headH * 0.82);
  quadTo(ctx, cx + headW * 1.05, headY - headH * 0.68, cx + headW, headY + headH * 0.52);
  quadTo(ctx, cx, headY + headH * 0.72, cx - headW, headY + headH * 0.52);
  ctx.closePath();
  ctx.fillStyle = bodyFill;
  ctx.fill();
  ctx.strokeStyle = bodyOutline;
  ctx.lineWidth = Math.max(1.1, r * 0.06);
  ctx.stroke();

  // Upper bright jelly dome highlight
  ctx.beginPath();
  ctx.moveTo(cx - headW * 0.84, headY + headH * 0.12);
  quadTo(ctx, cx - headW * 0.82, headY - headH * 0.62, cx, headY - headH * 0.72);
  quadTo(ctx, cx + headW * 0.78, headY - headH * 0.6, cx + headW * 0.8, headY + headH * 0.08);
  quadTo(ctx, cx, headY - headH * 0.1, cx - headW * 0.84, headY + headH * 0.12);
  ctx.closePath();
  ctx.fillStyle = bodyHighlight;
  ctx.fill();

  // Headband / warband / brass helmet rim (mage wears wide starry wizard hat rim instead)
  const bandY = headY - headH * 0.28;
  if (charId !== 'mage') {
    ctx.beginPath();
    ctx.moveTo(cx - headW * 0.92, bandY);
    quadTo(ctx, cx, bandY - headH * 0.14, cx + headW * 0.92, bandY);
    ctx.lineTo(cx + headW * 0.94, bandY + headH * 0.22);
    quadTo(ctx, cx, bandY + headH * 0.1, cx - headW * 0.94, bandY + headH * 0.22);
    ctx.closePath();
    ctx.fillStyle = bandFill;
    ctx.fill();
    ctx.strokeStyle = bandStroke;
    ctx.lineWidth = 0.9;
    ctx.stroke();

    if (charId === 'engineer') {
      // Brass helmet rim rivets
      ctx.fillStyle = '#fef3c7';
      for (const rxOff of [-0.55, 0, 0.55]) {
        ctx.beginPath();
        ctx.arc(cx + headW * rxOff, bandY + headH * 0.07, Math.max(0.9, r * 0.045), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Ninja: dark shinobi face mask wrapping lower face beneath visor
  if (charId === 'ninja') {
    const maskTopY = headY + headH * 0.22;
    ctx.beginPath();
    ctx.moveTo(cx - headW * 0.92, maskTopY - headH * 0.08);
    quadTo(ctx, cx, maskTopY + headH * 0.12, cx + headW * 0.92, maskTopY - headH * 0.08);
    quadTo(ctx, cx + headW * 0.88, headY + headH * 0.54, cx, headY + headH * 0.68);
    quadTo(ctx, cx - headW * 0.88, headY + headH * 0.54, cx - headW * 0.92, maskTopY - headH * 0.08);
    ctx.closePath();
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(cx - headW * 0.72, maskTopY + headH * 0.02);
    quadTo(ctx, cx, maskTopY + headH * 0.18, cx + headW * 0.72, maskTopY + headH * 0.02);
    ctx.stroke();
  }

  // Glossy jelly specular dot on forehead
  ctx.beginPath();
  ctx.arc(cx - headW * 0.34, headY - headH * 0.46, Math.max(1.4, r * 0.085), 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fill();

  // Class-matched festive headwear
  if (charId === 'mage') {
    // Tall pointed starry wizard hat with festive white fur rim & gold pom-pom
    const hatBaseY = headY - headH * 0.46;
    const tipX = cx - headW * 0.58 + Math.sin(opts.animTime * 4) * (r * 0.06);
    const tipY = hatBaseY - headH * 0.98;

    // Wide violet brim
    ctx.fillStyle = '#4c1d95';
    ctx.strokeStyle = '#1e1b4b';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(cx - headW * 1.18, hatBaseY + headH * 0.04);
    quadTo(ctx, cx, hatBaseY - headH * 0.2, cx + headW * 1.18, hatBaseY + headH * 0.04);
    quadTo(ctx, cx, hatBaseY + headH * 0.24, cx - headW * 1.18, hatBaseY + headH * 0.04);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Pointed starry cone
    ctx.fillStyle = '#6d28d9';
    ctx.strokeStyle = '#2e1065';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(cx - headW * 0.78, hatBaseY - headH * 0.02);
    quadTo(ctx, cx - headW * 0.36, hatBaseY - headH * 0.62, tipX, tipY);
    quadTo(ctx, cx + headW * 0.24, hatBaseY - headH * 0.65, cx + headW * 0.76, hatBaseY - headH * 0.02);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Gold stars on hat
    drawFourPointSparkle(ctx, cx + headW * 0.14, hatBaseY - headH * 0.34, Math.max(1.8, r * 0.12), '#fde047');
    drawFourPointSparkle(ctx, cx - headW * 0.24, hatBaseY - headH * 0.62, Math.max(1.3, r * 0.08), '#fde047');

    // White winter fur rim puffs
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.6;
    for (let i = -3; i <= 3; i += 1) {
      const fx = cx + i * headW * 0.24;
      const fy = hatBaseY + Math.abs(i) * headH * 0.015;
      ctx.beginPath();
      ctx.arc(fx, fy, Math.max(1.6, r * 0.11), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Glowing gold pom-pom at hat tip
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.arc(tipX, tipY, Math.max(2.0, r * 0.13), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Floating cyan sparkle beside hat
    drawFourPointSparkle(ctx, cx + headW * 0.92, hatBaseY - headH * 0.28, Math.max(1.6, r * 0.11), '#38bdf8');
  } else {
    // Festive Santa hat atop portrait (slightly smaller & tilted on orc crest)
    drawSantaHat(ctx, {
      x: charId === 'orc' ? cx + headW * 0.18 : cx,
      y: charId === 'orc' ? headY - headH * 0.5 : headY - headH * 0.42,
      width: charId === 'orc' ? headW * 1.38 : charId === 'engineer' ? headW * 1.82 : headW * 2.05,
      height: charId === 'orc' ? headH * 0.72 : headH * 0.95,
      tilt: charId === 'orc' ? 0.22 : -0.14,
      droop: Math.sin(opts.animTime * 4.5) * (r * 0.08),
      withHolly: false,
      pomScale: charId === 'orc' ? 0.8 : 0.95,
    });
  }

  // Dark visor mask
  const visorW = headW * 1.24;
  const visorH = headH * 0.46;
  const visorX = cx - visorW * 0.5;
  const visorY = headY - headH * 0.02;
  roundedRectPath(ctx, visorX, visorY, visorW, visorH, visorH * 0.42);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.strokeStyle =
    charId === 'ninja'
      ? '#4338ca'
      : charId === 'mage'
        ? '#38bdf8'
        : charId === 'orc'
          ? '#7c2d12'
          : charId === 'engineer'
            ? '#d97706'
            : '#312e81';
  ctx.lineWidth = 0.9;
  ctx.stroke();

  // Expressive eyes
  const eyeY = visorY + visorH * 0.52;
  const eyeOffsetX = visorW * 0.23;
  const eyeR = Math.max(1.6, r * 0.095);

  if (isLowHp) {
    // Worried eyes + blue sweat drop
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = Math.max(1.3, r * 0.07);
    ctx.lineCap = 'round';
    // Left worried eye
    ctx.beginPath();
    ctx.moveTo(cx - eyeOffsetX - eyeR, eyeY + eyeR * 0.25);
    ctx.lineTo(cx - eyeOffsetX + eyeR * 0.8, eyeY - eyeR * 0.45);
    // Right worried eye
    ctx.moveTo(cx + eyeOffsetX + eyeR, eyeY + eyeR * 0.25);
    ctx.lineTo(cx + eyeOffsetX - eyeR * 0.8, eyeY - eyeR * 0.45);
    ctx.stroke();

    // Worried pupils
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(cx - eyeOffsetX, eyeY + eyeR * 0.3, eyeR * 0.55, 0, Math.PI * 2);
    ctx.arc(cx + eyeOffsetX, eyeY + eyeR * 0.3, eyeR * 0.55, 0, Math.PI * 2);
    ctx.fill();

    // Tiny cyan sweat drop on right cheek
    const sx = cx + headW * 0.62;
    const sy = headY - headH * 0.1;
    ctx.beginPath();
    ctx.moveTo(sx, sy - r * 0.13);
    quadTo(ctx, sx + r * 0.1, sy + r * 0.04, sx, sy + r * 0.08);
    quadTo(ctx, sx - r * 0.1, sy + r * 0.04, sx, sy - r * 0.13);
    ctx.closePath();
    ctx.fillStyle = '#38bdf8';
    ctx.fill();
  } else if (charId === 'engineer') {
    // Brass goggles with twin glowing cyan lenses + nose bridge
    for (const dir of [-1, 1]) {
      const ex = cx + dir * eyeOffsetX;
      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.arc(ex, eyeY, eyeR * 1.48, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(ex, eyeY, eyeR * 1.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = Math.max(1.2, r * 0.075);
      ctx.beginPath();
      ctx.arc(ex, eyeY, eyeR * 1.48, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - eyeR * 0.42, eyeY - eyeR * 0.42, Math.max(0.9, eyeR * 0.38), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = Math.max(1.0, r * 0.06);
    ctx.beginPath();
    ctx.moveTo(cx - eyeOffsetX + eyeR * 1.45, eyeY);
    ctx.lineTo(cx + eyeOffsetX - eyeR * 1.45, eyeY);
    ctx.stroke();
  } else {
    // Determined bright hero eyes (class-tinted!)
    for (const dir of [-1, 1]) {
      const ex = cx + dir * eyeOffsetX;
      const eyeFill =
        charId === 'ninja'
          ? dir < 0
            ? '#22d3ee'
            : '#fb7185'
          : charId === 'mage'
            ? '#38bdf8'
            : charId === 'orc'
              ? '#fb923c'
              : '#fef08a';
      ctx.fillStyle = eyeFill;
      ctx.beginPath();
      ctx.moveTo(ex - dir * eyeR * 0.9, eyeY - eyeR * 0.3);
      ctx.lineTo(ex + dir * eyeR * 0.95, eyeY - eyeR * 0.85);
      ctx.lineTo(ex + dir * eyeR * 0.85, eyeY + eyeR * 0.85);
      ctx.lineTo(ex - dir * eyeR * 0.85, eyeY + eyeR * 0.75);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - eyeR * 0.2, eyeY - eyeR * 0.15, eyeR * 0.34, 0, Math.PI * 2);
      ctx.fill();
    }

    // Orc fierce furrowed war-brow lines
    if (charId === 'orc') {
      ctx.strokeStyle = '#052e16';
      ctx.lineWidth = Math.max(1.3, r * 0.085);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - eyeOffsetX - eyeR * 1.15, eyeY - eyeR * 1.05);
      ctx.lineTo(cx - eyeOffsetX + eyeR * 0.95, eyeY - eyeR * 0.32);
      ctx.moveTo(cx + eyeOffsetX + eyeR * 1.15, eyeY - eyeR * 1.05);
      ctx.lineTo(cx + eyeOffsetX - eyeR * 0.95, eyeY - eyeR * 0.32);
      ctx.stroke();
    }
  }

  // Class-specific cheek/lower-face badges
  if (charId === 'orc') {
    // Crimson war-paint streaks
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = Math.max(1.1, r * 0.06);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - headW * 0.72, visorY + visorH * 0.65);
    ctx.lineTo(cx - headW * 0.48, visorY + visorH * 1.18);
    ctx.moveTo(cx + headW * 0.72, visorY + visorH * 0.65);
    ctx.lineTo(cx + headW * 0.48, visorY + visorH * 1.18);
    ctx.stroke();

    // Curved ivory bottom tusks jutting upward
    ctx.fillStyle = '#fefce8';
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = Math.max(0.75, r * 0.045);
    for (const dir of [-1, 1]) {
      const tx = cx + dir * headW * 0.42;
      const ty = visorY + visorH * 1.15;
      ctx.beginPath();
      ctx.moveTo(tx - dir * r * 0.08, ty + r * 0.08);
      quadTo(ctx, tx + dir * r * 0.16, ty - r * 0.04, tx + dir * r * 0.12, ty - r * 0.24);
      quadTo(ctx, tx + dir * r * 0.01, ty - r * 0.06, tx + dir * r * 0.08, ty + r * 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (charId === 'engineer') {
    // Miniature 6-tooth brass gear badge near lower-right collar
    const gx = cx + headW * 0.62;
    const gy = headY + headH * 0.44;
    const gr = Math.max(2.6, r * 0.16);
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 0.7;
    for (let i = 0; i < 6; i += 1) {
      const a = (i * Math.PI) / 3;
      const tx = gx + Math.cos(a) * gr * 1.08;
      const ty = gy + Math.sin(a) * gr * 1.08;
      ctx.fillRect(tx - gr * 0.24, ty - gr * 0.24, gr * 0.48, gr * 0.48);
    }
    ctx.beginPath();
    ctx.arc(gx, gy, gr * 0.78, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(gx, gy, gr * 0.34, 0, Math.PI * 2);
    ctx.fill();
  }

  // Festive holly sprig tucked on the top-left gold bezel
  drawHollySprig(ctx, cx - r * 0.72, cy - r * 0.72, Math.max(0.55, r * 0.032));

  // Compact dark-gold ribbon banner underneath: "ARENA N"
  const ribbonW = Math.max(r * 2.15, 48);
  const ribbonH = Math.max(12, Math.round(r * 0.48));
  const ribbonX = cx - ribbonW * 0.5;
  const ribbonY = cy + r * 0.66;

  // Ribbon side tails
  ctx.fillStyle = '#92400e';
  ctx.strokeStyle = DARK_OUTLINE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(ribbonX - 5, ribbonY + 2);
  ctx.lineTo(ribbonX + 4, ribbonY + 2);
  ctx.lineTo(ribbonX + 4, ribbonY + ribbonH - 1);
  ctx.lineTo(ribbonX - 5, ribbonY + ribbonH - 1);
  ctx.lineTo(ribbonX - 2, ribbonY + ribbonH * 0.5 + 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(ribbonX + ribbonW + 5, ribbonY + 2);
  ctx.lineTo(ribbonX + ribbonW - 4, ribbonY + 2);
  ctx.lineTo(ribbonX + ribbonW - 4, ribbonY + ribbonH - 1);
  ctx.lineTo(ribbonX + ribbonW + 5, ribbonY + ribbonH - 1);
  ctx.lineTo(ribbonX + ribbonW + 2, ribbonY + ribbonH * 0.5 + 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Main ribbon body
  roundedRectPath(ctx, ribbonX, ribbonY, ribbonW, ribbonH, 3.5);
  ctx.fillStyle = '#111827';
  ctx.fill();
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 1.25;
  ctx.stroke();

  if (typeof ctx.fillText === 'function') {
    const fontSize = Math.max(8, Math.round(ribbonH * 0.68));
    ctx.font = `800 ${fontSize}px "Inter", "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fde68a';
    ctx.fillText(`ARENA ${opts.arenaNumber}`, cx, ribbonY + ribbonH * 0.54);
  }

  ctx.restore();
}

export function drawHeartIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  fillState: 'full' | 'half' | 'empty',
): void {
  const r = Math.max(4, size * 0.5);
  ctx.save();

  // Base hollow fill (used for empty and right half of half-heart)
  traceHeartPath(ctx, cx, cy, r);
  if (fillState === 'full') {
    ctx.fillStyle = '#dc2626';
    ctx.fill();

    // Bright ruby upper-left highlight
    ctx.beginPath();
    ctx.arc(cx - r * 0.34, cy - r * 0.3, r * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = '#f43f5e';
    ctx.fill();

    // Deep crimson lower shade
    ctx.beginPath();
    ctx.moveTo(cx, cy + r * 0.8);
    quadTo(ctx, cx + r * 0.92, cy + r * 0.14, cx + r * 0.78, cy - r * 0.25);
    quadTo(ctx, cx + r * 0.38, cy + r * 0.22, cx, cy + r * 0.8);
    ctx.closePath();
    ctx.fillStyle = '#991b1b';
    ctx.fill();
  } else {
    ctx.fillStyle = '#1e293b';
    ctx.fill();

    // Subtle inner bronze-slate bevel
    ctx.beginPath();
    ctx.arc(cx + r * 0.32, cy - r * 0.3, r * 0.3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(100, 116, 139, 0.28)';
    ctx.fill();

    if (fillState === 'half') {
      traceHalfHeartLeftPath(ctx, cx, cy, r);
      ctx.fillStyle = '#dc2626';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx - r * 0.36, cy - r * 0.3, r * 0.34, 0, Math.PI * 2);
      ctx.fillStyle = '#f43f5e';
      ctx.fill();
    }
  }

  // Dark crisp outer outline
  traceHeartPath(ctx, cx, cy, r);
  ctx.strokeStyle = DARK_OUTLINE;
  ctx.lineWidth = Math.max(1.2, r * 0.18);
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Specular glint on filled left lobe
  if (fillState !== 'empty') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath();
    ctx.arc(cx - r * 0.42, cy - r * 0.42, Math.max(1.1, r * 0.17), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function drawManaDropIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
): void {
  const r = Math.max(4, size * 0.5);
  ctx.save();

  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 0.95);
  quadTo(ctx, cx + r * 0.88, cy - r * 0.05, cx + r * 0.72, cy + r * 0.42);
  quadTo(ctx, cx + r * 0.56, cy + r * 0.94, cx, cy + r * 0.94);
  quadTo(ctx, cx - r * 0.56, cy + r * 0.94, cx - r * 0.72, cy + r * 0.42);
  quadTo(ctx, cx - r * 0.88, cy - r * 0.05, cx, cy - r * 0.95);
  ctx.closePath();

  ctx.fillStyle = '#0284c7';
  ctx.fill();

  // Luminous cyan inner droplet
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.05, cy - r * 0.62);
  quadTo(ctx, cx + r * 0.44, cy + r * 0.02, cx + r * 0.34, cy + r * 0.44);
  quadTo(ctx, cx, cy + r * 0.72, cx - r * 0.42, cy + r * 0.38);
  quadTo(ctx, cx - r * 0.52, cy, cx - r * 0.05, cy - r * 0.62);
  ctx.closePath();
  ctx.fillStyle = '#38bdf8';
  ctx.fill();

  // Dark outline
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 0.95);
  quadTo(ctx, cx + r * 0.88, cy - r * 0.05, cx + r * 0.72, cy + r * 0.42);
  quadTo(ctx, cx + r * 0.56, cy + r * 0.94, cx, cy + r * 0.94);
  quadTo(ctx, cx - r * 0.56, cy + r * 0.94, cx - r * 0.72, cy + r * 0.42);
  quadTo(ctx, cx - r * 0.88, cy - r * 0.05, cx, cy - r * 0.95);
  ctx.closePath();
  ctx.strokeStyle = DARK_OUTLINE;
  ctx.lineWidth = Math.max(1.2, r * 0.18);
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Bright white highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.beginPath();
  ctx.arc(cx - r * 0.24, cy + r * 0.12, Math.max(1.1, r * 0.18), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawOrbCoinIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
): void {
  const r = Math.max(4, size * 0.5);
  ctx.save();

  // Octagonal faceted golden gem
  const pts: Array<[number, number]> = [
    [cx, cy - r * 0.92],
    [cx + r * 0.68, cy - r * 0.52],
    [cx + r * 0.86, cy + r * 0.12],
    [cx + r * 0.46, cy + r * 0.84],
    [cx - r * 0.46, cy + r * 0.84],
    [cx - r * 0.86, cy + r * 0.12],
    [cx - r * 0.68, cy - r * 0.52],
  ];

  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i += 1) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.closePath();
  ctx.fillStyle = '#d97706';
  ctx.fill();

  // Bright upper facet
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 0.86);
  ctx.lineTo(cx + r * 0.62, cy - r * 0.48);
  ctx.lineTo(cx, cy + r * 0.08);
  ctx.lineTo(cx - r * 0.62, cy - r * 0.48);
  ctx.closePath();
  ctx.fillStyle = '#fde047';
  ctx.fill();

  // Mid amber facet
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.62, cy - r * 0.48);
  ctx.lineTo(cx, cy + r * 0.08);
  ctx.lineTo(cx - r * 0.42, cy + r * 0.78);
  ctx.lineTo(cx - r * 0.78, cy + r * 0.1);
  ctx.closePath();
  ctx.fillStyle = '#f59e0b';
  ctx.fill();

  // Inner bright diamond core
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 0.44);
  ctx.lineTo(cx + r * 0.34, cy);
  ctx.lineTo(cx, cy + r * 0.44);
  ctx.lineTo(cx - r * 0.34, cy);
  ctx.closePath();
  ctx.fillStyle = '#fef9c3';
  ctx.fill();

  // Dark outer border
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i += 1) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.closePath();
  ctx.strokeStyle = DARK_OUTLINE;
  ctx.lineWidth = Math.max(1.1, r * 0.17);
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Crisp sparkle at top-right
  drawFourPointSparkle(ctx, cx + r * 0.64, cy - r * 0.64, r * 0.34, '#ffffff');

  ctx.restore();
}

export function drawElementIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  element: ElementType,
): void {
  const r = Math.max(4, size * 0.5);
  ctx.save();

  switch (element) {
    case 'acid': {
      // Emerald bubbling poison droplet
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.92);
      quadTo(ctx, cx + r * 0.88, cy - r * 0.05, cx + r * 0.74, cy + r * 0.44);
      quadTo(ctx, cx + r * 0.54, cy + r * 0.92, cx, cy + r * 0.92);
      quadTo(ctx, cx - r * 0.54, cy + r * 0.92, cx - r * 0.74, cy + r * 0.44);
      quadTo(ctx, cx - r * 0.88, cy - r * 0.05, cx, cy - r * 0.92);
      ctx.closePath();
      ctx.fillStyle = '#16a34a';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx - r * 0.1, cy + r * 0.25, r * 0.46, 0, Math.PI * 2);
      ctx.fillStyle = '#4ade80';
      ctx.fill();

      ctx.strokeStyle = '#052e16';
      ctx.lineWidth = Math.max(1.2, r * 0.17);
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.92);
      quadTo(ctx, cx + r * 0.88, cy - r * 0.05, cx + r * 0.74, cy + r * 0.44);
      quadTo(ctx, cx + r * 0.54, cy + r * 0.92, cx, cy + r * 0.92);
      quadTo(ctx, cx - r * 0.54, cy + r * 0.92, cx - r * 0.74, cy + r * 0.44);
      quadTo(ctx, cx - r * 0.88, cy - r * 0.05, cx, cy - r * 0.92);
      ctx.closePath();
      ctx.stroke();

      // Poison bubbles
      ctx.fillStyle = '#dcfce7';
      ctx.beginPath();
      ctx.arc(cx - r * 0.22, cy + r * 0.28, Math.max(1.1, r * 0.18), 0, Math.PI * 2);
      ctx.arc(cx + r * 0.18, cy + r * 0.05, Math.max(0.9, r * 0.13), 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'magma': {
      // Layered orange-gold flame
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.96);
      quadTo(ctx, cx + r * 0.62, cy - r * 0.35, cx + r * 0.74, cy + r * 0.22);
      quadTo(ctx, cx + r * 0.72, cy + r * 0.88, cx, cy + r * 0.92);
      quadTo(ctx, cx - r * 0.74, cy + r * 0.88, cx - r * 0.76, cy + r * 0.24);
      quadTo(ctx, cx - r * 0.68, cy - r * 0.18, cx - r * 0.32, cy - r * 0.45);
      quadTo(ctx, cx - r * 0.25, cy - r * 0.1, cx - r * 0.12, cy - r * 0.22);
      quadTo(ctx, cx - r * 0.18, cy - r * 0.66, cx, cy - r * 0.96);
      ctx.closePath();
      ctx.fillStyle = '#fb923c';
      ctx.fill();
      ctx.strokeStyle = '#431407';
      ctx.lineWidth = Math.max(1.2, r * 0.17);
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Inner gold flame
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.04, cy - r * 0.42);
      quadTo(ctx, cx + r * 0.46, cy + r * 0.12, cx + r * 0.36, cy + r * 0.62);
      quadTo(ctx, cx, cy + r * 0.84, cx - r * 0.36, cy + r * 0.58);
      quadTo(ctx, cx - r * 0.42, cy + r * 0.12, cx + r * 0.04, cy - r * 0.42);
      ctx.closePath();
      ctx.fillStyle = '#fde047';
      ctx.fill();

      // Hot core
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.44, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'cryo': {
      // 6-point frost crystal star
      const armLen = r * 0.88;
      ctx.lineCap = 'round';

      // Dark backing spokes
      ctx.strokeStyle = '#082f49';
      ctx.lineWidth = Math.max(2.6, r * 0.34);
      for (let i = 0; i < 3; i += 1) {
        const a = (i * Math.PI) / 3 - Math.PI * 0.5;
        ctx.beginPath();
        ctx.moveTo(cx - Math.cos(a) * armLen, cy - Math.sin(a) * armLen);
        ctx.lineTo(cx + Math.cos(a) * armLen, cy + Math.sin(a) * armLen);
        ctx.stroke();
      }

      // Bright frost spokes + tiny crystalline barbs
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = Math.max(1.5, r * 0.18);
      for (let i = 0; i < 6; i += 1) {
        const a = (i * Math.PI) / 3 - Math.PI * 0.5;
        const tipX = cx + Math.cos(a) * armLen;
        const tipY = cy + Math.sin(a) * armLen;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(tipX, tipY);
        ctx.stroke();

        const barbBaseX = cx + Math.cos(a) * armLen * 0.62;
        const barbBaseY = cy + Math.sin(a) * armLen * 0.62;
        const barbLen = r * 0.26;
        ctx.beginPath();
        ctx.moveTo(barbBaseX, barbBaseY);
        ctx.lineTo(
          barbBaseX + Math.cos(a + 0.72) * barbLen,
          barbBaseY + Math.sin(a + 0.72) * barbLen,
        );
        ctx.moveTo(barbBaseX, barbBaseY);
        ctx.lineTo(
          barbBaseX + Math.cos(a - 0.72) * barbLen,
          barbBaseY + Math.sin(a - 0.72) * barbLen,
        );
        ctx.stroke();
      }

      // Center ice diamond
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.34);
      ctx.lineTo(cx + r * 0.3, cy);
      ctx.lineTo(cx, cy + r * 0.34);
      ctx.lineTo(cx - r * 0.3, cy);
      ctx.closePath();
      ctx.fillStyle = '#e0f2fe';
      ctx.fill();
      break;
    }

    case 'voltaic': {
      // Jagged purple-gold lightning bolt
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.22, cy - r * 0.94);
      ctx.lineTo(cx - r * 0.58, cy + r * 0.04);
      ctx.lineTo(cx - r * 0.04, cy + r * 0.04);
      ctx.lineTo(cx - r * 0.28, cy + r * 0.94);
      ctx.lineTo(cx + r * 0.62, cy - r * 0.14);
      ctx.lineTo(cx + r * 0.08, cy - r * 0.14);
      ctx.closePath();

      ctx.strokeStyle = '#3b0764';
      ctx.lineWidth = Math.max(2.4, r * 0.34);
      ctx.lineJoin = 'round';
      ctx.stroke();

      ctx.fillStyle = '#c084fc';
      ctx.fill();

      // Inner electric gold core
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.16, cy - r * 0.72);
      ctx.lineTo(cx - r * 0.36, cy - r * 0.02);
      ctx.lineTo(cx + r * 0.06, cy - r * 0.02);
      ctx.lineTo(cx - r * 0.14, cy + r * 0.66);
      ctx.lineTo(cx + r * 0.42, cy - r * 0.12);
      ctx.lineTo(cx + r * 0.02, cy - r * 0.12);
      ctx.closePath();
      ctx.fillStyle = '#fde047';
      ctx.fill();
      break;
    }

    case 'none':
    default: {
      // Neutral silver crystal diamond
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.92);
      ctx.lineTo(cx + r * 0.72, cy);
      ctx.lineTo(cx, cy + r * 0.92);
      ctx.lineTo(cx - r * 0.72, cy);
      ctx.closePath();
      ctx.fillStyle = '#94a3b8';
      ctx.fill();

      // Left bright silver facet
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.88);
      ctx.lineTo(cx, cy + r * 0.88);
      ctx.lineTo(cx - r * 0.68, cy);
      ctx.closePath();
      ctx.fillStyle = '#cbd5e1';
      ctx.fill();

      // Top white glint facet
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.86);
      ctx.lineTo(cx + r * 0.32, cy - r * 0.12);
      ctx.lineTo(cx - r * 0.32, cy - r * 0.12);
      ctx.closePath();
      ctx.fillStyle = '#f8fafc';
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.92);
      ctx.lineTo(cx + r * 0.72, cy);
      ctx.lineTo(cx, cy + r * 0.92);
      ctx.lineTo(cx - r * 0.72, cy);
      ctx.closePath();
      ctx.strokeStyle = DARK_OUTLINE;
      ctx.lineWidth = Math.max(1.2, r * 0.17);
      ctx.lineJoin = 'round';
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}

export function drawWeaponIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  weapon: WeaponIconKind,
): void {
  const r = Math.max(4, size * 0.5);
  ctx.save();
  safeTranslate(ctx, cx, cy);

  if (weapon === 'blade') {
    // Diagonal crystal RPG sword pointing top-right
    safeRotate(ctx, -Math.PI * 0.25);

    // Blade dark outline
    ctx.beginPath();
    ctx.moveTo(-r * 0.22, -r * 0.22);
    ctx.lineTo(r * 0.68, -r * 0.2);
    ctx.lineTo(r * 1.02, 0);
    ctx.lineTo(r * 0.68, r * 0.2);
    ctx.lineTo(-r * 0.22, r * 0.22);
    ctx.closePath();
    ctx.fillStyle = '#38bdf8';
    ctx.fill();

    // Upper bright bevel
    ctx.beginPath();
    ctx.moveTo(-r * 0.2, -r * 0.2);
    ctx.lineTo(r * 0.68, -r * 0.18);
    ctx.lineTo(r * 0.98, 0);
    ctx.lineTo(-r * 0.2, 0);
    ctx.closePath();
    ctx.fillStyle = '#e0f2fe';
    ctx.fill();

    ctx.strokeStyle = DARK_OUTLINE;
    ctx.lineWidth = Math.max(1.1, r * 0.15);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.22, -r * 0.22);
    ctx.lineTo(r * 0.68, -r * 0.2);
    ctx.lineTo(r * 1.02, 0);
    ctx.lineTo(r * 0.68, r * 0.2);
    ctx.lineTo(-r * 0.22, r * 0.22);
    ctx.closePath();
    ctx.stroke();

    // Gold crossguard
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = DARK_OUTLINE;
    ctx.lineWidth = Math.max(1, r * 0.14);
    ctx.beginPath();
    ctx.moveTo(-r * 0.34, -r * 0.48);
    ctx.lineTo(-r * 0.14, -r * 0.38);
    ctx.lineTo(-r * 0.14, r * 0.38);
    ctx.lineTo(-r * 0.34, r * 0.48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Grip + bronze pommel
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-r * 0.78, -r * 0.12, r * 0.44, r * 0.24);
    ctx.beginPath();
    ctx.arc(-r * 0.86, 0, r * 0.18, 0, Math.PI * 2);
    ctx.fillStyle = '#fde047';
    ctx.fill();
    ctx.stroke();
  } else if (weapon === 'whip') {
    // Coiled glowing energy whip
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Dark outer lash shadow
    ctx.strokeStyle = DARK_OUTLINE;
    ctx.lineWidth = Math.max(3.2, r * 0.42);
    ctx.beginPath();
    ctx.moveTo(-r * 0.62, r * 0.62);
    quadTo(ctx, -r * 0.18, r * 0.86, r * 0.34, r * 0.38);
    quadTo(ctx, r * 0.82, -r * 0.08, r * 0.12, -r * 0.28);
    quadTo(ctx, -r * 0.52, -r * 0.46, r * 0.66, -r * 0.74);
    ctx.stroke();

    // Glowing cyan/violet coil
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = Math.max(1.8, r * 0.24);
    ctx.stroke();

    // Inner bright core
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = Math.max(0.9, r * 0.1);
    ctx.stroke();

    // Whip handle at bottom-left
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = Math.max(2.4, r * 0.3);
    ctx.beginPath();
    ctx.moveTo(-r * 0.84, r * 0.84);
    ctx.lineTo(-r * 0.5, r * 0.5);
    ctx.stroke();

    // Glowing crack tip sparkle
    drawFourPointSparkle(ctx, r * 0.72, -r * 0.74, r * 0.32, '#fde047');
  } else if (weapon === 'hammer') {
    // Chunky, dark-outlined warhammer angled diagonally
    safeRotate(ctx, -Math.PI * 0.25);

    // Wooden/iron handle shaft
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-r * 0.86, -r * 0.14, r * 1.18, r * 0.28);
    ctx.strokeStyle = DARK_OUTLINE;
    ctx.lineWidth = Math.max(1, r * 0.14);
    safeStrokeRect(ctx, -r * 0.86, -r * 0.14, r * 1.18, r * 0.28);

    // Mid-shaft iron band & pommel cap
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-r * 0.46, -r * 0.16, r * 0.2, r * 0.32);
    safeStrokeRect(ctx, -r * 0.46, -r * 0.16, r * 0.2, r * 0.32);

    ctx.beginPath();
    ctx.arc(-r * 0.88, 0, r * 0.18, 0, Math.PI * 2);
    ctx.fillStyle = '#d97706';
    ctx.fill();
    ctx.stroke();

    // Heavy beveled steel hammer head
    ctx.beginPath();
    ctx.moveTo(r * 0.2, -r * 0.62);
    ctx.lineTo(r * 0.36, -r * 0.78);
    ctx.lineTo(r * 0.74, -r * 0.78);
    ctx.lineTo(r * 0.9, -r * 0.58);
    ctx.lineTo(r * 0.9, r * 0.58);
    ctx.lineTo(r * 0.74, r * 0.78);
    ctx.lineTo(r * 0.36, r * 0.78);
    ctx.lineTo(r * 0.2, r * 0.62);
    ctx.closePath();
    ctx.fillStyle = '#64748b';
    ctx.fill();

    // Upper steel highlight bevel
    ctx.beginPath();
    ctx.moveTo(r * 0.24, -r * 0.58);
    ctx.lineTo(r * 0.38, -r * 0.72);
    ctx.lineTo(r * 0.72, -r * 0.72);
    ctx.lineTo(r * 0.84, -r * 0.54);
    ctx.lineTo(r * 0.84, -r * 0.18);
    ctx.lineTo(r * 0.24, -r * 0.18);
    ctx.closePath();
    ctx.fillStyle = '#cbd5e1';
    ctx.fill();

    // Crisp specular edge glint
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(r * 0.36, -r * 0.68, r * 0.34, r * 0.12);

    // Amber power band across hammer head core
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(r * 0.22, -r * 0.18, r * 0.66, r * 0.36);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(r * 0.26, -r * 0.12, r * 0.56, r * 0.12);

    // Top crown nub
    ctx.beginPath();
    ctx.moveTo(r * 0.9, -r * 0.16);
    ctx.lineTo(r * 1.04, 0);
    ctx.lineTo(r * 0.9, r * 0.16);
    ctx.closePath();
    ctx.fillStyle = '#fbbf24';
    ctx.fill();
    ctx.stroke();

    // Dark outer outline on hammer head
    ctx.beginPath();
    ctx.moveTo(r * 0.2, -r * 0.62);
    ctx.lineTo(r * 0.36, -r * 0.78);
    ctx.lineTo(r * 0.74, -r * 0.78);
    ctx.lineTo(r * 0.9, -r * 0.58);
    ctx.lineTo(r * 0.9, r * 0.58);
    ctx.lineTo(r * 0.74, r * 0.78);
    ctx.lineTo(r * 0.36, r * 0.78);
    ctx.lineTo(r * 0.2, r * 0.62);
    ctx.closePath();
    ctx.strokeStyle = DARK_OUTLINE;
    ctx.lineWidth = Math.max(1.2, r * 0.16);
    ctx.lineJoin = 'round';
    ctx.stroke();
  } else {
    // Crisp curved V-shaped emerald/gold boomerang
    ctx.beginPath();
    ctx.moveTo(-r * 0.84, -r * 0.28);
    quadTo(ctx, r * 0.56, -r * 0.76, r * 0.7, -r * 0.46);
    quadTo(ctx, r * 0.76, -r * 0.24, r * 0.34, r * 0.84);
    quadTo(ctx, r * 0.16, r * 0.92, r * 0.02, r * 0.72);
    quadTo(ctx, r * 0.28, -r * 0.04, r * 0.16, -r * 0.16);
    quadTo(ctx, r * 0.02, -r * 0.28, -r * 0.72, -r * 0.02);
    quadTo(ctx, -r * 0.92, -r * 0.14, -r * 0.84, -r * 0.28);
    ctx.closePath();
    ctx.fillStyle = '#10b981';
    ctx.fill();

    // Bright emerald leading-edge highlight
    ctx.beginPath();
    ctx.moveTo(-r * 0.78, -r * 0.26);
    quadTo(ctx, r * 0.48, -r * 0.7, r * 0.62, -r * 0.44);
    quadTo(ctx, r * 0.68, -r * 0.22, r * 0.3, r * 0.74);
    ctx.strokeStyle = '#6ee7b7';
    ctx.lineWidth = Math.max(1.3, r * 0.18);
    ctx.lineCap = 'round';
    ctx.stroke();

    // Gold elbow chevron & wingtip accents
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(r * 0.22, -r * 0.42);
    ctx.lineTo(r * 0.56, -r * 0.46);
    ctx.lineTo(r * 0.48, -r * 0.14);
    ctx.lineTo(r * 0.2, -r * 0.2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(-r * 0.66, -r * 0.16, Math.max(1.2, r * 0.14), 0, Math.PI * 2);
    ctx.arc(r * 0.2, r * 0.66, Math.max(1.2, r * 0.14), 0, Math.PI * 2);
    ctx.fill();

    // Dark outline around silhouette
    ctx.beginPath();
    ctx.moveTo(-r * 0.84, -r * 0.28);
    quadTo(ctx, r * 0.56, -r * 0.76, r * 0.7, -r * 0.46);
    quadTo(ctx, r * 0.76, -r * 0.24, r * 0.34, r * 0.84);
    quadTo(ctx, r * 0.16, r * 0.92, r * 0.02, r * 0.72);
    quadTo(ctx, r * 0.28, -r * 0.04, r * 0.16, -r * 0.16);
    quadTo(ctx, r * 0.02, -r * 0.28, -r * 0.72, -r * 0.02);
    quadTo(ctx, -r * 0.92, -r * 0.14, -r * 0.84, -r * 0.28);
    ctx.closePath();
    ctx.strokeStyle = DARK_OUTLINE;
    ctx.lineWidth = Math.max(1.2, r * 0.16);
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Subtle gleam near the outer elbow
    drawFourPointSparkle(ctx, r * 0.6, -r * 0.54, r * 0.24, '#fef9c3');
  }

  ctx.restore();
}

export function drawStatIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  stat: RpgStatIconKind,
): void {
  switch (stat) {
    case 'hp':
      drawHeartIcon(ctx, cx, cy, size, 'full');
      return;

    case 'energy':
      drawManaDropIcon(ctx, cx, cy, size);
      return;

    case 'pwr': {
      // Crisp mini golden-crimson battle sword
      const r = Math.max(4, size * 0.5);
      ctx.save();
      safeTranslate(ctx, cx, cy);
      safeRotate(ctx, -Math.PI * 0.25);

      ctx.beginPath();
      ctx.moveTo(-r * 0.18, -r * 0.24);
      ctx.lineTo(r * 0.64, -r * 0.2);
      ctx.lineTo(r * 0.98, 0);
      ctx.lineTo(r * 0.64, r * 0.2);
      ctx.lineTo(-r * 0.18, r * 0.24);
      ctx.closePath();
      ctx.fillStyle = '#fbbf24';
      ctx.fill();
      ctx.strokeStyle = DARK_OUTLINE;
      ctx.lineWidth = Math.max(1.1, r * 0.16);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-r * 0.14, -r * 0.16);
      ctx.lineTo(r * 0.62, -r * 0.14);
      ctx.lineTo(r * 0.88, 0);
      ctx.lineTo(-r * 0.14, 0);
      ctx.closePath();
      ctx.fillStyle = '#fef3c7';
      ctx.fill();

      // Guard + handle
      ctx.fillStyle = '#f97316';
      ctx.fillRect(-r * 0.34, -r * 0.44, r * 0.18, r * 0.88);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-r * 0.78, -r * 0.12, r * 0.44, r * 0.24);
      ctx.restore();
      return;
    }

    case 'mov': {
      // Winged speed boot
      const r = Math.max(4, size * 0.5);
      ctx.save();
      // Boot silhouette
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.48, cy - r * 0.72);
      ctx.lineTo(cx + r * 0.12, cy - r * 0.72);
      ctx.lineTo(cx + r * 0.16, cy + r * 0.16);
      ctx.lineTo(cx + r * 0.84, cy + r * 0.36);
      ctx.lineTo(cx + r * 0.84, cy + r * 0.76);
      ctx.lineTo(cx - r * 0.58, cy + r * 0.76);
      ctx.closePath();
      ctx.fillStyle = '#84cc16';
      ctx.fill();
      ctx.strokeStyle = DARK_OUTLINE;
      ctx.lineWidth = Math.max(1.1, r * 0.16);
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Wing feather on heel
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.32, cy - r * 0.12);
      ctx.lineTo(cx - r * 0.94, cy - r * 0.56);
      ctx.lineTo(cx - r * 0.76, cy - r * 0.08);
      ctx.lineTo(cx - r * 0.92, cy + r * 0.18);
      ctx.lineTo(cx - r * 0.36, cy + r * 0.22);
      ctx.closePath();
      ctx.fillStyle = '#fef9c3';
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }

    case 'crit': {
      // Golden spark + crimson reticle ring
      const r = Math.max(4, size * 0.5);
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.66, 0, Math.PI * 2);
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = Math.max(1.4, r * 0.22);
      ctx.stroke();

      drawFourPointSparkle(ctx, cx, cy, r * 0.96, '#fde047');
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(1.1, r * 0.22), 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.restore();
      return;
    }

    case 'cd': {
      // RPG hourglass
      const r = Math.max(4, size * 0.5);
      ctx.save();

      // Glass bulbs
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.62, cy - r * 0.72);
      ctx.lineTo(cx + r * 0.62, cy - r * 0.72);
      ctx.lineTo(cx + r * 0.12, cy);
      ctx.lineTo(cx + r * 0.62, cy + r * 0.72);
      ctx.lineTo(cx - r * 0.62, cy + r * 0.72);
      ctx.lineTo(cx - r * 0.12, cy);
      ctx.closePath();
      ctx.fillStyle = '#1e293b';
      ctx.fill();

      // Sand in top and bottom
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.36, cy - r * 0.48);
      ctx.lineTo(cx + r * 0.36, cy - r * 0.48);
      ctx.lineTo(cx, cy - r * 0.08);
      ctx.closePath();
      ctx.fillStyle = '#38bdf8';
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(cx, cy + r * 0.18);
      ctx.lineTo(cx + r * 0.44, cy + r * 0.66);
      ctx.lineTo(cx - r * 0.44, cy + r * 0.66);
      ctx.closePath();
      ctx.fillStyle = '#fde047';
      ctx.fill();

      // Glass outline
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.62, cy - r * 0.72);
      ctx.lineTo(cx + r * 0.62, cy - r * 0.72);
      ctx.lineTo(cx + r * 0.12, cy);
      ctx.lineTo(cx + r * 0.62, cy + r * 0.72);
      ctx.lineTo(cx - r * 0.62, cy + r * 0.72);
      ctx.lineTo(cx - r * 0.12, cy);
      ctx.closePath();
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = Math.max(1, r * 0.14);
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Gold top & bottom caps
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = DARK_OUTLINE;
      ctx.lineWidth = 0.9;
      ctx.fillRect(cx - r * 0.76, cy - r * 0.92, r * 1.52, r * 0.24);
      safeStrokeRect(ctx, cx - r * 0.76, cy - r * 0.92, r * 1.52, r * 0.24);
      ctx.fillRect(cx - r * 0.76, cy + r * 0.68, r * 1.52, r * 0.24);
      safeStrokeRect(ctx, cx - r * 0.76, cy + r * 0.68, r * 1.52, r * 0.24);
      ctx.restore();
      return;
    }
  }
}
