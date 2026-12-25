export const CHRISTMAS_LIGHTS_COLORS = [
  '#ef4444',
  '#22c55e',
  '#facc15',
  '#38bdf8',
] as const;

export type GildedFrameVariant = 'menu' | 'button' | 'ingame';

/**
 * Draws a layered, block-cut gold frame around an existing panel or button.
 * The panel fill stays owned by the caller so this can wrap different surfaces.
 */
export function drawGildedFrame(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  variant: GildedFrameVariant = 'menu',
  accentColor?: string,
): void {
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width < 12 ||
    height < 12 ||
    typeof ctx.strokeRect !== 'function'
  ) {
    return;
  }

  const scale = Math.max(0.58, Math.min(1.2, Math.min(width, height) / 360));
  const isMenu = variant === 'menu';
  const isButton = variant === 'button';
  const shadowWidth = (isMenu ? 8 : isButton ? 4 : 3) * scale;
  const baseWidth = (isMenu ? 5.5 : isButton ? 3 : 2.2) * scale;
  const highlightWidth = (isMenu ? 2.4 : isButton ? 1.5 : 1.1) * scale;
  const highlight = accentColor ?? (isMenu || isButton ? '#facc15' : 'rgba(250, 204, 21, 0.78)');

  ctx.save();
  ctx.lineJoin = 'miter';
  ctx.lineCap = 'square';

  // A small lower-right offset creates the dark, dimensional backing edge.
  ctx.strokeStyle = isButton ? 'rgba(69, 30, 8, 0.86)' : 'rgba(45, 24, 10, 0.92)';
  ctx.lineWidth = shadowWidth;
  ctx.strokeRect(x + (isMenu ? 2.5 : 1.5), y + (isMenu ? 3 : 2), width, height);

  // Bronze foundation and warm gold bevel.
  ctx.strokeStyle = isMenu ? '#7c4a12' : isButton ? '#8a5711' : 'rgba(124, 74, 18, 0.82)';
  ctx.lineWidth = baseWidth;
  ctx.strokeRect(x, y, width, height);
  ctx.strokeStyle = isMenu ? '#d18b1a' : isButton ? '#c17b12' : 'rgba(209, 139, 26, 0.88)';
  ctx.lineWidth = Math.max(1, baseWidth * 0.58);
  ctx.strokeRect(x + 1.2, y + 1.2, width - 2.4, height - 2.4);

  // Crisp top and left glints echo the reference's raised metallic rim.
  ctx.strokeStyle = highlight;
  ctx.lineWidth = highlightWidth;
  ctx.beginPath();
  ctx.moveTo(x + 10 * scale, y + 1.6 * scale);
  ctx.lineTo(x + width - 10 * scale, y + 1.6 * scale);
  ctx.moveTo(x + 1.6 * scale, y + 10 * scale);
  ctx.lineTo(x + 1.6 * scale, y + height - 10 * scale);
  ctx.stroke();

  // Tiny stepped corner caps give the border a crafted, pixel-cut silhouette.
  if (isMenu) {
    const cap = Math.max(3, 5 * scale);
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(x + 7 * scale, y - 0.5 * scale, cap, Math.max(1, 1.5 * scale));
    ctx.fillRect(x - 0.5 * scale, y + 7 * scale, Math.max(1, 1.5 * scale), cap);
    ctx.fillStyle = '#6b3c10';
    ctx.fillRect(x + width - (7 + cap) * scale, y + height - 0.5 * scale, cap, Math.max(1, 1.5 * scale));
    ctx.fillRect(x + width - 0.5 * scale, y + height - (7 + cap) * scale, Math.max(1, 1.5 * scale), cap);
  }

  ctx.restore();
}

export interface SantaHatOptions {
  x: number;
  y: number;
  width: number;
  height: number;
  tilt?: number;
  droop?: number;
  withHolly?: boolean;
  flash?: boolean;
  pomScale?: number;
  stroke?: boolean;
}

export interface FestiveLightsOptions {
  sag?: number;
  phaseOffset?: number;
  bulbRadius?: number;
  drawCord?: boolean;
  allowArc?: boolean;
}

function safeQuadTo(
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

function traceCirclePath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  allowArc = true,
): void {
  const safeR = Math.max(0.25, r);
  ctx.beginPath();
  if (allowArc && typeof ctx.arc === 'function') {
    ctx.arc(cx, cy, safeR, 0, Math.PI * 2);
  } else {
    const sides = 8;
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

function safeCircleFill(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  allowArc = true,
): void {
  traceCirclePath(ctx, cx, cy, r, allowArc);
  ctx.fill();
}

function safeCircleStroke(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  allowArc = true,
): void {
  traceCirclePath(ctx, cx, cy, r, allowArc);
  ctx.stroke();
}

function hash01(index: number, salt: number): number {
  let h = (index * 73856093) ^ (salt * 19349663) ^ 0x27d4eb2d;
  h = ((h >>> 16) ^ h) * 0x45d9f3b;
  h = ((h >>> 16) ^ h) * 0x45d9f3b;
  h = (h >>> 16) ^ h;
  return ((h >>> 0) & 0xffff) / 65536;
}

export function drawHollySprig(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale = 1,
  withStroke = true,
): void {
  const s = Math.max(0.2, scale);
  ctx.save();

  // Left and right evergreen holly leaves
  const leafDirs = [
    { dir: -1, ang: -0.42 },
    { dir: 1, ang: -0.18 },
  ];
  for (let i = 0; i < leafDirs.length; i += 1) {
    const { dir, ang } = leafDirs[i];
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    const lp = (lx: number, ly: number): [number, number] => [
      cx + (lx * cos - ly * sin) * s,
      cy + (lx * sin + ly * cos) * s,
    ];

    const p0 = lp(0, 0);
    const p1 = lp(dir * 3.8, -3.4);
    const p2 = lp(dir * 8.2, -1.6);
    const p3 = lp(dir * 5.2, 2.2);
    const p4 = lp(dir * 1.4, 2.0);

    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1]);
    safeQuadTo(ctx, p1[0], p1[1], p2[0], p2[1]);
    safeQuadTo(ctx, p3[0], p3[1], p4[0], p4[1]);
    ctx.closePath();

    ctx.fillStyle = i === 0 ? '#15803d' : '#16a34a';
    ctx.fill();
    if (withStroke) {
      ctx.strokeStyle = '#052e16';
      ctx.lineWidth = Math.max(0.6, 0.8 * s);
      ctx.stroke();
    }
  }

  // Two bright crimson berries + tiny white specular glint
  const berryR = Math.max(1.2, 2.0 * s);
  const b1x = cx - 1.3 * s;
  const b1y = cy + 0.8 * s;
  const b2x = cx + 1.5 * s;
  const b2y = cy + 0.4 * s;

  ctx.fillStyle = '#ef4444';
  safeCircleFill(ctx, b1x, b1y, berryR);
  safeCircleFill(ctx, b2x, b2y, berryR);
  if (withStroke) {
    ctx.strokeStyle = '#450a0a';
    ctx.lineWidth = Math.max(0.45, 0.55 * s);
    safeCircleStroke(ctx, b1x, b1y, berryR);
    safeCircleStroke(ctx, b2x, b2y, berryR);
  }

  ctx.fillStyle = '#ffffff';
  safeCircleFill(ctx, b1x - berryR * 0.28, b1y - berryR * 0.3, Math.max(0.45, berryR * 0.32));
  safeCircleFill(ctx, b2x - berryR * 0.28, b2y - berryR * 0.3, Math.max(0.45, berryR * 0.32));

  ctx.restore();
}

export function drawSantaHat(ctx: CanvasRenderingContext2D, opts: SantaHatOptions): void {
  const {
    x,
    y,
    width,
    height,
    tilt = 0,
    droop = 0,
    withHolly = false,
    flash = false,
    pomScale = 1,
    stroke = true,
  } = opts;

  if (!Number.isFinite(x) || !Number.isFinite(y) || width <= 0 || height <= 0) {
    return;
  }

  const halfW = width * 0.5;
  const brimH = Math.max(4, height * 0.28);
  const cos = Math.cos(tilt);
  const sin = Math.sin(tilt);
  const pt = (lx: number, ly: number): [number, number] => [
    x + lx * cos - ly * sin,
    y + lx * sin + ly * cos,
  ];

  ctx.save();

  // 1. Floppy crimson velvet cone
  const leftBase = pt(-halfW * 0.88, -brimH * 0.25);
  const rightBase = pt(halfW * 0.88, -brimH * 0.25);
  const peakCtrl = pt(-halfW * 0.1, -height * 1.06);
  const backCtrl = pt(-halfW * 0.86 - droop * 0.22, -height * 0.72);
  const tipLocalX = -halfW * 0.92 - droop * 0.55;
  const tipLocalY = -height * 0.52 + Math.abs(droop) * 0.22;
  const tip = pt(tipLocalX, tipLocalY);
  const rightCurveCtrl = pt(halfW * 0.42, -height * 1.02);

  const traceCone = (): void => {
    ctx.beginPath();
    ctx.moveTo(leftBase[0], leftBase[1]);
    safeQuadTo(ctx, backCtrl[0], backCtrl[1], tip[0], tip[1]);
    safeQuadTo(ctx, peakCtrl[0], peakCtrl[1], rightCurveCtrl[0], rightCurveCtrl[1]);
    safeQuadTo(ctx, rightBase[0], rightBase[1] - height * 0.36, rightBase[0], rightBase[1]);
    ctx.closePath();
  };

  traceCone();
  if (typeof ctx.createLinearGradient === 'function') {
    const gradTop = pt(0, -height);
    const gradBot = pt(0, 0);
    const grad = ctx.createLinearGradient(gradTop[0], gradTop[1], gradBot[0], gradBot[1]);
    if (flash) {
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(1, '#fecaca');
    } else {
      grad.addColorStop(0, '#f87171');
      grad.addColorStop(0.5, '#dc2626');
      grad.addColorStop(1, '#991b1b');
    }
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = flash ? '#fecaca' : '#dc2626';
  }
  ctx.fill();

  // Subtle specular velvet fold highlight
  const hStart = pt(halfW * 0.14, -height * 0.78);
  const hMid = pt(halfW * 0.42, -height * 0.52);
  const hEnd = pt(halfW * 0.56, -brimH * 0.45);
  ctx.beginPath();
  ctx.moveTo(hStart[0], hStart[1]);
  safeQuadTo(ctx, hMid[0], hMid[1], hEnd[0], hEnd[1]);
  ctx.strokeStyle = flash ? 'rgba(255, 255, 255, 0.75)' : 'rgba(254, 202, 202, 0.45)';
  ctx.lineWidth = Math.max(1, width * 0.065);
  ctx.lineCap = 'round';
  ctx.stroke();

  if (stroke) {
    traceCone();
    ctx.strokeStyle = flash ? '#f87171' : '#450a0a';
    ctx.lineWidth = Math.max(0.9, Math.min(1.8, width * 0.055));
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  // 2. Fluffy scalloped white fur brim (5 overlapping soft puffs)
  const puffCount = 5;
  const puffR = Math.max(2.6, Math.min(brimH * 0.78, width * 0.165));
  const brimSpan = halfW * 0.76;

  // Lower subtle shadow band along brim underside
  ctx.fillStyle = flash ? '#e2e8f0' : '#cbd5e1';
  for (let i = 0; i < puffCount; i += 1) {
    const t = puffCount > 1 ? i / (puffCount - 1) : 0.5;
    const lx = -brimSpan + t * brimSpan * 2;
    const ly = 0.85 + Math.sin(t * Math.PI) * 0.45;
    const p = pt(lx, ly);
    safeCircleFill(ctx, p[0], p[1], puffR * 0.96);
  }

  // Main snow-white puffs
  ctx.fillStyle = '#f8fafc';
  for (let i = 0; i < puffCount; i += 1) {
    const t = puffCount > 1 ? i / (puffCount - 1) : 0.5;
    const lx = -brimSpan + t * brimSpan * 2;
    const ly = -0.35 + Math.sin(t * Math.PI) * -0.4;
    const p = pt(lx, ly);
    safeCircleFill(ctx, p[0], p[1], puffR);
  }

  if (stroke) {
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = Math.max(0.7, Math.min(1.25, width * 0.036));
    const leftEdge = pt(-brimSpan - puffR * 0.85, 0.2);
    const rightEdge = pt(brimSpan + puffR * 0.85, 0.2);
    const botMid = pt(0, puffR * 1.15);
    ctx.beginPath();
    ctx.moveTo(leftEdge[0], leftEdge[1]);
    safeQuadTo(ctx, botMid[0], botMid[1], rightEdge[0], rightEdge[1]);
    ctx.stroke();
  }

  // 3. Bouncing white pom-pom at drooping tip
  const pomR = Math.max(2.2, width * 0.14 * pomScale);
  ctx.fillStyle = '#cbd5e1';
  safeCircleFill(ctx, tip[0], tip[1] + pomR * 0.16, pomR * 0.95);
  ctx.fillStyle = '#f8fafc';
  safeCircleFill(ctx, tip[0], tip[1], pomR);
  if (stroke) {
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = Math.max(0.7, Math.min(1.2, width * 0.036));
    safeCircleStroke(ctx, tip[0], tip[1], pomR);
  }
  ctx.fillStyle = '#ffffff';
  safeCircleFill(ctx, tip[0] - pomR * 0.28, tip[1] - pomR * 0.28, Math.max(0.7, pomR * 0.34));

  // 4. Optional holly sprig tucked on front-right corner of brim
  if (withHolly) {
    const hollyPos = pt(halfW * 0.48, -brimH * 0.15);
    drawHollySprig(ctx, hollyPos[0], hollyPos[1], Math.max(0.45, width / 30), stroke);
  }

  ctx.restore();
}

export function drawSnowflakeGlyph(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  alpha = 0.85,
  color = '#e0f2fe',
): void {
  const safeR = Math.max(2, r);
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, safeR * 0.16);
  ctx.lineCap = 'round';

  for (let i = 0; i < 6; i += 1) {
    const a = (i * Math.PI) / 3 - Math.PI * 0.5;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const tipX = cx + cos * safeR;
    const tipY = cy + sin * safeR;

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(tipX, tipY);
    if (safeR >= 5) {
      const bx = cx + cos * safeR * 0.58;
      const by = cy + sin * safeR * 0.58;
      const barb = safeR * 0.3;
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(a + 0.72) * barb, by + Math.sin(a + 0.72) * barb);
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(a - 0.72) * barb, by + Math.sin(a - 0.72) * barb);
    }
    ctx.stroke();
  }

  ctx.restore();
}

export function drawFestiveLightsGarland(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  bulbCount: number,
  worldTime: number,
  options?: FestiveLightsOptions,
): void {
  const count = Math.max(2, Math.floor(bulbCount));
  const sag = options?.sag ?? 8;
  const phaseOffset = options?.phaseOffset ?? 0;
  const bulbR = options?.bulbRadius ?? 3.1;
  const drawCord = options?.drawCord !== false;
  const allowArc = options?.allowArc !== false;

  ctx.save();

  const cordPts: Array<[number, number]> = [];
  for (let i = 0; i < count; i += 1) {
    const t = i / (count - 1);
    const px = x1 + (x2 - x1) * t;
    const py = y1 + (y2 - y1) * t + Math.sin(t * Math.PI) * sag;
    cordPts.push([px, py]);
  }

  if (drawCord) {
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cordPts[0][0], cordPts[0][1]);
    for (let i = 1; i < cordPts.length; i += 1) {
      ctx.lineTo(cordPts[i][0], cordPts[i][1]);
    }
    ctx.stroke();
  }

  for (let i = 0; i < count; i += 1) {
    const [bx, by] = cordPts[i];
    const color = CHRISTMAS_LIGHTS_COLORS[i % CHRISTMAS_LIGHTS_COLORS.length];
    const pulse = 0.55 + 0.45 * Math.sin(worldTime * 3.2 + i * 1.15 + phaseOffset);

    // Soft outer glow halo (fill only)
    ctx.globalAlpha = 0.24 + pulse * 0.22;
    ctx.fillStyle = color;
    safeCircleFill(ctx, bx, by + 2.4, bulbR * 2.2, allowArc);

    // Bulb socket cap
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = '#0f2f24';
    ctx.fillRect(bx - 1.4, by - 0.5, 2.8, 2.2);

    // Glowing colored glass bulb
    ctx.globalAlpha = 0.72 + pulse * 0.28;
    ctx.fillStyle = color;
    safeCircleFill(ctx, bx, by + 2.4, bulbR, allowArc);

    // White specular core
    ctx.globalAlpha = 0.65 + pulse * 0.35;
    ctx.fillStyle = '#ffffff';
    safeCircleFill(ctx, bx - bulbR * 0.25, by + 1.8, Math.max(0.8, bulbR * 0.38), allowArc);
  }

  ctx.restore();
}

export function drawSnowCapStrip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h = 6,
  radius = 8,
): void {
  if (w <= 0 || h <= 0) return;

  ctx.save();
  const r = Math.max(0, Math.min(radius, h * 0.5, w * 0.5));
  const bumpCount = Math.max(3, Math.min(18, Math.floor(w / 28)));
  const segW = w / bumpCount;

  // Soft icy underside shadow strip (fill only — 0 strokes)
  ctx.fillStyle = 'rgba(186, 230, 253, 0.52)';
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.lineTo(x + w, y + h * 0.75);
  for (let i = bumpCount - 1; i >= 0; i -= 1) {
    const startX = x + i * segW;
    const midX = startX + segW * 0.5;
    const drop = i % 2 === 0 ? h * 1.15 : h * 0.78;
    safeQuadTo(ctx, midX, y + drop + 1.5, startX, y + h * 0.75);
  }
  ctx.closePath();
  ctx.fill();

  // Crisp bright snow cap layer (fill only — 0 strokes)
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(x + r, y - 1);
  ctx.lineTo(x + w - r, y - 1);
  ctx.lineTo(x + w, y + h * 0.58);
  for (let i = bumpCount - 1; i >= 0; i -= 1) {
    const startX = x + i * segW;
    const midX = startX + segW * 0.5;
    const drop = i % 2 === 0 ? h * 0.98 : h * 0.66;
    safeQuadTo(ctx, midX, y + drop, startX, y + h * 0.58);
  }
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

export function drawFestiveSnowfall(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  worldTime: number,
  count = 48,
  camX = 0,
  camY = 0,
  alphaScale = 1,
): void {
  if (viewW <= 0 || viewH <= 0 || count <= 0) return;

  const spanW = Math.max(80, viewW + 40);
  const spanH = Math.max(80, viewH + 40);

  ctx.save();
  for (let i = 0; i < count; i += 1) {
    const isFront = i % 3 === 0;
    const baseX = hash01(i, 17) * spanW;
    const baseY = hash01(i, 31) * spanH;
    const fallSpeed = isFront ? 34 + hash01(i, 43) * 24 : 16 + hash01(i, 59) * 16;
    const driftSpeed = isFront ? 12 + hash01(i, 71) * 10 : 6 + hash01(i, 83) * 8;
    const swayAmp = isFront ? 18 + hash01(i, 97) * 14 : 9 + hash01(i, 101) * 8;
    const phase = hash01(i, 113) * Math.PI * 2;
    const radius = isFront ? 2.1 + hash01(i, 131) * 1.4 : 1.1 + hash01(i, 149) * 1.0;

    const wx = baseX + worldTime * driftSpeed + Math.sin(worldTime * 0.9 + phase) * swayAmp;
    const wy = baseY + worldTime * fallSpeed;

    const lx = ((((wx - camX) % spanW) + spanW) % spanW) - 20;
    const ly = ((((wy - camY) % spanH) + spanH) % spanH) - 20;
    const twinkle = 0.72 + 0.28 * Math.sin(worldTime * 2.1 + phase);
    const baseAlpha = isFront ? 0.76 : 0.44;

    ctx.globalAlpha = baseAlpha * twinkle * alphaScale;
    ctx.fillStyle = isFront ? '#ffffff' : '#bae6fd';
    safeCircleFill(ctx, lx, ly, radius);
  }
  ctx.restore();
}
