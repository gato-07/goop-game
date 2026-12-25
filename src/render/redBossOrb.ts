export interface RedOrbButtonRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const FONT_FAMILY = '"Inter", "Segoe UI", system-ui, sans-serif';
const WORLD_LABEL_TEXT = '● ORBE ROJO · INVOCAR JEFE';
const PC_PROMPT_TEXT = '[E] Invocar Jefe (Cofre Épico+)';
const TOUCH_PROMPT_TEXT = 'TOCA PARA INVOCAR JEFE';
const TOUCH_BUTTON_LABEL = 'INVOCAR JEFE · COFRE ÉPICO+';

function safeSave(ctx: CanvasRenderingContext2D): void {
  if (typeof ctx.save === 'function') {
    ctx.save();
  }
}

function safeRestore(ctx: CanvasRenderingContext2D): void {
  if (typeof ctx.restore === 'function') {
    ctx.restore();
  }
}

function traceRoundedRectPath(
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
  traceRoundedRectPath(ctx, x, y, w, h, r);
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
    const sides = 12;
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

function traceOvalPolygon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  sides = 16,
): void {
  const safeRx = Math.max(0.5, rx);
  const safeRy = Math.max(0.5, ry);
  ctx.beginPath();
  for (let i = 0; i < sides; i += 1) {
    const a = (i * Math.PI * 2) / sides;
    const px = cx + Math.cos(a) * safeRx;
    const py = cy + Math.sin(a) * safeRy;
    if (i === 0) {
      ctx.moveTo(px, py);
    } else {
      ctx.lineTo(px, py);
    }
  }
  ctx.closePath();
}

function fillOval(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  fill: string,
  stroke?: string,
  lineWidth = 1.5,
): void {
  traceOvalPolygon(ctx, cx, cy, rx, ry, 16);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function strokeOval(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  stroke: string,
  lineWidth = 1.5,
): void {
  traceOvalPolygon(ctx, cx, cy, rx, ry, 16);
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
  return text.length * approxFontSize * 0.58;
}

function drawPolygon(
  ctx: CanvasRenderingContext2D,
  points: ReadonlyArray<readonly [number, number]>,
  fill?: string,
  stroke?: string,
  lineWidth = 1,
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

function drawLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  stroke: string,
  lineWidth = 1,
): void {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

function drawPillText(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  text: string,
  fontSize: number,
  fill: string,
  stroke: string,
  textColor: string,
  lineWidth = 1.5,
  padX = 10,
  height = 22,
): void {
  ctx.font = `700 ${fontSize}px ${FONT_FAMILY}`;
  const textW = measureTextWidthSafe(ctx, text, fontSize);
  const w = Math.max(48, textW + padX * 2);
  const x = cx - w / 2;
  const y = cy - height / 2;

  fillRoundedRect(ctx, x, y, w, height, height / 2, fill, stroke, lineWidth);

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, cy + 0.5);
}

function drawActivatedPedestal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  t: number,
): void {
  const baseAlpha = ctx.globalAlpha;

  // Ground shadow under spent altar
  ctx.globalAlpha = baseAlpha * 0.45;
  fillOval(ctx, x, y + 6, 33, 9, '#020617');

  // Dark obsidian plinth
  ctx.globalAlpha = baseAlpha;
  drawPolygon(
    ctx,
    [
      [x - 27, y + 5],
      [x + 27, y + 5],
      [x + 22, y - 3],
      [x - 22, y - 3],
    ],
    '#0f172a',
    '#450a0a',
    1.5,
  );

  // Spent cracked top ring disc
  fillOval(ctx, x, y - 3, 25, 7.5, '#0f172a', '#7f1d1d', 1.5);
  strokeOval(ctx, x, y - 3, 15, 4.5, '#450a0a', 1);
  fillOval(ctx, x, y - 3, 7, 2.5, '#020617');

  // Subtle jagged fracture lines across the pedestal
  drawLine(ctx, x - 3, y - 3, x - 11, y - 5, '#020617', 1.5);
  drawLine(ctx, x - 11, y - 5, x - 19, y - 2, '#020617', 1.25);
  drawLine(ctx, x + 2, y - 3, x + 10, y - 6, '#020617', 1.5);
  drawLine(ctx, x + 10, y - 6, x + 18, y - 4, '#020617', 1.2);
  drawLine(ctx, x - 1, y - 1, x + 4, y + 2, '#020617', 1.4);
  drawLine(ctx, x + 4, y + 2, x + 7, y + 5, '#450a0a', 1.1);
  drawLine(ctx, x - 8, y - 1, x - 14, y + 4, '#450a0a', 1.1);

  // Hairline dying crimson crack glint
  ctx.globalAlpha = baseAlpha * 0.45;
  drawLine(ctx, x - 4, y - 3, x - 10, y - 4, '#7f1d1d', 1);
  drawLine(ctx, x + 3, y - 3, x + 9, y - 5, '#7f1d1d', 1);

  // 3 fading dark-ember flecks drifting subtly above the spent altar
  for (let i = 0; i < 3; i += 1) {
    const cycle = (t * 0.45 + i * 0.37) % 1;
    const ex = x + (i - 1) * 9 + Math.sin(t * 1.6 + i * 2.1) * 3;
    const ey = y - 8 - cycle * 18;
    const alpha = (1 - cycle) * 0.55;
    if (alpha <= 0.02) {
      continue;
    }
    ctx.globalAlpha = baseAlpha * alpha;
    const r = 1.6 + (1 - cycle) * 0.9;
    fillCircle(ctx, ex, ey, r, i === 1 ? '#991b1b' : '#7f1d1d');
  }

  ctx.globalAlpha = baseAlpha;
}

export function drawRedBossOrb(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  worldTime: number,
  activated: boolean,
  nearPlayer: boolean,
  touchMode: boolean,
): void {
  const t = Number.isFinite(worldTime) ? worldTime : 0;

  safeSave(ctx);
  try {
    if (activated) {
      drawActivatedPedestal(ctx, x, y, t);
      return;
    }

    const baseAlpha = ctx.globalAlpha;
    const pulse = 0.5 + 0.5 * Math.sin(t * 4.2);
    const slowPulse = 0.5 + 0.5 * Math.sin(t * 2.4);
    const bob = Math.sin(t * 2.8) * 4.5;
    const orbY = y - 34 + bob;
    const orbR = 15.5 + pulse * 1.8;

    // Soft concentric crimson floor glow
    ctx.globalAlpha = baseAlpha * (0.16 + pulse * 0.12);
    fillOval(ctx, x, y + 4, 44 + pulse * 6, 12 + pulse * 1.5, '#dc2626');
    ctx.globalAlpha = baseAlpha * (0.24 + pulse * 0.14);
    fillOval(ctx, x, y + 3, 31 + pulse * 4, 8.5 + pulse * 1, '#ef4444');

    // Ground contact shadow
    ctx.globalAlpha = baseAlpha * 0.55;
    fillOval(ctx, x, y + 6, 33, 9, '#020617');

    // Dark obsidian ritual floor pedestal
    ctx.globalAlpha = baseAlpha;
    drawPolygon(
      ctx,
      [
        [x - 28, y + 5],
        [x + 28, y + 5],
        [x + 23, y - 3],
        [x - 23, y - 3],
      ],
      '#0f172a',
      '#7f1d1d',
      1.6,
    );
    fillOval(ctx, x, y - 3, 26, 8, '#0f172a', '#7f1d1d', 1.8);
    strokeOval(ctx, x, y - 3, 19, 5.8, '#dc2626', 1.15);

    // Pulsing crimson rune spokes across the ritual ring
    const spokeCount = 6;
    const spokeColor = pulse > 0.55 ? '#ef4444' : '#dc2626';
    for (let i = 0; i < spokeCount; i += 1) {
      const a = t * 0.45 + (i * Math.PI * 2) / spokeCount;
      const sx1 = x + Math.cos(a) * 6.5;
      const sy1 = y - 3 + Math.sin(a) * 2.1;
      const sx2 = x + Math.cos(a) * 24;
      const sy2 = y - 3 + Math.sin(a) * 7.2;
      ctx.globalAlpha = baseAlpha * (0.55 + pulse * 0.35);
      drawLine(ctx, sx1, sy1, sx2, sy2, spokeColor, 1.35);
    }

    // Subtle rising ritual tether lines from pedestal to orb
    ctx.globalAlpha = baseAlpha * (0.2 + pulse * 0.16);
    drawLine(ctx, x - 9, y - 3, x - 5, orbY + orbR * 0.72, '#dc2626', 1.2);
    drawLine(ctx, x + 9, y - 3, x + 5, orbY + orbR * 0.72, '#dc2626', 1.2);
    drawLine(ctx, x, y - 3, x, orbY + orbR * 0.85, '#ef4444', 1.4);

    // Back orbiting embers (behind orb)
    for (let i = 0; i < 4; i += 1) {
      const angle = t * 2.15 + (i * Math.PI) / 2;
      if (Math.sin(angle) >= 0) {
        continue;
      }
      const rx = 25 + Math.sin(t * 3 + i) * 3;
      const sx = x + Math.cos(angle) * rx;
      const sy = orbY + Math.sin(angle) * 9 + Math.cos(t * 2.6 + i * 1.4) * 2.5;
      ctx.globalAlpha = baseAlpha * 0.65;
      fillCircle(ctx, sx, sy, 2.2, '#dc2626');
    }

    // Outer dark crimson halo + bright pulsing aura ring
    ctx.globalAlpha = baseAlpha * (0.22 + pulse * 0.12);
    fillCircle(ctx, x, orbY, orbR * 1.72, '#7f1d1d');
    ctx.globalAlpha = baseAlpha * (0.28 + pulse * 0.14);
    fillCircle(ctx, x, orbY, orbR * 1.36, '#dc2626');
    ctx.globalAlpha = baseAlpha * (0.45 + pulse * 0.3);
    strokeCircle(ctx, x, orbY, orbR * (1.28 + slowPulse * 0.16), '#ef4444', 1.2);

    // Floating pulsing blood-crimson orb
    ctx.globalAlpha = baseAlpha;
    fillCircle(ctx, x, orbY, orbR, '#dc2626');
    strokeCircle(ctx, x, orbY, orbR, '#7f1d1d', 1.6);

    // Mid crimson sheen
    fillCircle(ctx, x - orbR * 0.12, orbY - orbR * 0.15, orbR * 0.68, '#ef4444');

    // Specular highlight & crisp glint
    fillCircle(ctx, x - orbR * 0.3, orbY - orbR * 0.32, orbR * 0.34, '#fca5a5');
    fillCircle(
      ctx,
      x - orbR * 0.38,
      orbY - orbR * 0.4,
      Math.max(2, orbR * 0.14),
      '#ffffff',
    );
    ctx.globalAlpha = baseAlpha * 0.85;
    fillCircle(ctx, x + orbR * 0.24, orbY + orbR * 0.3, 1.7, '#fca5a5');

    // Front orbiting embers (in front of orb)
    for (let i = 0; i < 4; i += 1) {
      const angle = t * 2.15 + (i * Math.PI) / 2;
      if (Math.sin(angle) < 0) {
        continue;
      }
      const rx = 25 + Math.sin(t * 3 + i) * 3;
      const sx = x + Math.cos(angle) * rx;
      const sy = orbY + Math.sin(angle) * 9 + Math.cos(t * 2.6 + i * 1.4) * 2.5;
      const tailA = angle - 0.3;
      const tx = x + Math.cos(tailA) * rx;
      const ty = orbY + Math.sin(tailA) * 9 + Math.cos(t * 2.6 + i * 1.4) * 2.5;

      ctx.globalAlpha = baseAlpha * 0.45;
      fillCircle(ctx, tx, ty, 1.5, '#ef4444');

      ctx.globalAlpha = baseAlpha;
      drawPolygon(
        ctx,
        [
          [sx, sy - 3.6],
          [sx + 2.8, sy],
          [sx, sy + 3.6],
          [sx - 2.8, sy],
        ],
        '#ef4444',
        '#fca5a5',
        0.8,
      );
      fillCircle(ctx, sx, sy, 1.1, '#ffffff');
    }

    // Floating world pill label above the orb
    ctx.globalAlpha = baseAlpha;
    const labelY = y - 78 + Math.sin(t * 2.0) * 1.8;
    const labelStroke = nearPlayer ? '#fca5a5' : '#ef4444';
    drawPillText(
      ctx,
      x,
      labelY,
      WORLD_LABEL_TEXT,
      11,
      'rgba(15, 23, 42, 0.92)',
      labelStroke,
      '#fee2e2',
      nearPlayer ? 1.8 : 1.4,
      10,
      22,
    );

    // Subtle crimson inner bar accent on the label
    ctx.fillStyle = 'rgba(220, 38, 38, 0.35)';
    ctx.fillRect(x - 18, labelY + 8, 36, 1.5);

    // Crisp bright prompt pill underneath when player is near
    if (nearPlayer) {
      const promptText = touchMode ? TOUCH_PROMPT_TEXT : PC_PROMPT_TEXT;
      const promptY = y + 26;
      const promptStroke = pulse > 0.5 ? '#fca5a5' : '#ef4444';
      drawPillText(
        ctx,
        x,
        promptY,
        promptText,
        11.5,
        'rgba(127, 29, 29, 0.95)',
        promptStroke,
        '#ffffff',
        1.8,
        12,
        24,
      );
    }

    ctx.globalAlpha = baseAlpha;
  } finally {
    safeRestore(ctx);
  }
}

export function drawRedOrbTouchActionButton(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  worldTime: number,
): RedOrbButtonRect {
  const t = Number.isFinite(worldTime) ? worldTime : 0;
  const w = Math.min(264, Math.max(190, viewW - 80));
  const h = 44;
  const x = (viewW - w) / 2;
  const y = Math.max(76, Math.min(viewH - 122, Math.floor(viewH * 0.72)));

  const pulse = 0.5 + 0.5 * Math.sin(t * 5.0);
  const r = h / 2;

  safeSave(ctx);
  try {
    const baseAlpha = ctx.globalAlpha;

    // Outer pulsing crimson halo
    ctx.globalAlpha = baseAlpha * (0.28 + pulse * 0.22);
    fillRoundedRect(ctx, x - 4, y - 4, w + 8, h + 8, r + 4, '#ef4444');

    // Main pulsing crimson pill with gold-red border
    ctx.globalAlpha = baseAlpha * 0.96;
    const fill = pulse > 0.5 ? '#b91c1c' : '#991b1b';
    fillRoundedRect(ctx, x, y, w, h, r, fill, '#fbbf24', 2);

    // Inner crimson trim
    ctx.globalAlpha = baseAlpha * 0.9;
    traceRoundedRectPath(ctx, x + 2.5, y + 2.5, w - 5, h - 5, Math.max(2, r - 2.5));
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 1.25;
    ctx.stroke();

    // Subtle top sheen bar
    ctx.globalAlpha = baseAlpha * 0.2;
    ctx.fillStyle = '#fecaca';
    ctx.fillRect(x + r, y + 5, Math.max(16, w - r * 2), 6);

    // Glowing red orb dot inside the left side of the button
    const dotX = x + 22;
    const dotY = y + h / 2;
    ctx.globalAlpha = baseAlpha * (0.35 + pulse * 0.25);
    fillCircle(ctx, dotX, dotY, 10 + pulse * 1.5, '#ef4444');
    ctx.globalAlpha = baseAlpha;
    fillCircle(ctx, dotX, dotY, 6.5, '#dc2626');
    strokeCircle(ctx, dotX, dotY, 6.5, '#fca5a5', 1);
    fillCircle(ctx, dotX - 2, dotY - 2, 2.2, '#fca5a5');
    fillCircle(ctx, dotX - 2.4, dotY - 2.4, 1.0, '#ffffff');

    // Bold white contextual label
    const fontSize = w >= 238 ? 11 : 10;
    const textCenterX = x + 18 + (w - 18) / 2;
    ctx.font = `700 ${fontSize}px ${FONT_FAMILY}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(TOUCH_BUTTON_LABEL, textCenterX, y + h / 2 + 0.5);

    ctx.globalAlpha = baseAlpha;
  } finally {
    safeRestore(ctx);
  }

  return { x, y, w, h };
}
