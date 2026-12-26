import { drawFestiveLightsGarland, drawGildedFrame, drawSnowCapStrip } from './christmasTheme';

export interface ControlsMappingEntry {
  action: string;
  keys: string;
  accent?: string;
}

export const PC_CONTROLS_MAP: readonly ControlsMappingEntry[] = [
  { action: 'Moverse', keys: 'WASD / Flechas', accent: '#38bdf8' },
  { action: 'Dash / Esquivar', keys: 'Shift / Espacio / L', accent: '#22d3ee' },
  { action: 'Atacar (Combo)', keys: 'Clic Izq / J / X', accent: '#fbbf24' },
  { action: 'Hab. Arma (Cargada)', keys: 'Mantener Clic Izq / J / X', accent: '#f59e0b' },
  { action: 'Disparo Goop', keys: 'Clic Der / K / C', accent: '#34d399' },
  { action: 'Magia Elemental', keys: 'Mantener Clic Der / K / C', accent: '#a78bfa' },
  { action: 'Habilidad de Clase', keys: 'F / U / V / Clic Medio', accent: '#c084fc' },
  { action: 'Cambiar Arma', keys: 'Q / Tab / 1–4', accent: '#fb923c' },
  { action: 'Pausa / Menú', keys: 'P / Esc', accent: '#94a3b8' },
  { action: 'Silenciar Audio', keys: 'M', accent: '#f472b6' },
  { action: 'Definitiva', keys: 'R', accent: '#facc15' },
];

export interface ControlsHitRect {
  id: 'back';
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

function fillRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string | CanvasGradient,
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

export function getControlsPanelLayout(
  viewW: number,
  viewH: number,
  yOffset = 0,
): { x: number; y: number; w: number; h: number } {
  const w = Math.min(620, Math.max(300, viewW - 32));
  const maxH = Math.max(250, viewH - 28);
  const desiredH = viewH < 400 ? Math.min(340, maxH) : 430;
  const h = Math.min(desiredH, maxH);
  const x = Math.floor((viewW - w) / 2);
  const minY = 14;
  const maxY = Math.max(minY, viewH - h - 14);
  const rawY = Math.floor((viewH - h) / 2 + yOffset);
  const y = Math.floor(Math.max(minY, Math.min(rawY, maxY)));
  return { x, y, w, h };
}

export function getControlsHitRects(
  viewW: number,
  viewH: number,
  yOffset = 0,
): ControlsHitRect[] {
  const panel = getControlsPanelLayout(viewW, viewH, yOffset);
  const veryCompact = panel.h < 312;
  const compact = panel.h < 355;
  const backH = veryCompact ? 32 : compact ? 36 : 40;
  const backW = Math.min(220, Math.max(150, panel.w - 100));
  const backX = Math.floor(panel.x + (panel.w - backW) / 2);
  const backY = Math.floor(panel.y + panel.h - backH - (veryCompact ? 21 : compact ? 25 : 28));
  return [{ id: 'back', x: backX, y: backY, w: backW, h: backH }];
}

export function renderControlsPanel(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  hoveredBack: boolean,
  yOffset = 0,
): void {
  const panel = getControlsPanelLayout(viewW, viewH, yOffset);
  const [backRect] = getControlsHitRects(viewW, viewH, yOffset);
  const veryCompact = panel.h < 312;
  const compact = panel.h < 355;
  const centerX = panel.x + panel.w / 2;

  // Panel container
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
  ctx.shadowBlur = 28;
  fillRoundedRect(
    ctx,
    panel.x,
    panel.y,
    panel.w,
    panel.h,
    16,
    'rgba(10, 20, 34, 0.95)',
    'rgba(248, 113, 113, 0.44)',
    1.5,
  );
  ctx.restore();

  drawGildedFrame(ctx, panel.x, panel.y, panel.w, panel.h, 'menu');

  drawSnowCapStrip(ctx, panel.x + 12, panel.y, panel.w - 24, 5, 5);
  drawFestiveLightsGarland(
    ctx,
    panel.x + 26,
    panel.y + 3,
    panel.x + panel.w - 26,
    panel.y + 3,
    Math.max(8, Math.floor(panel.w / 56)),
    0,
    { sag: 2.5, bulbRadius: 2.2 },
  );

  // Heading
  const headerY = panel.y + (veryCompact ? 18 : compact ? 22 : 27);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${veryCompact ? 17 : compact ? 19 : 21}px ${FONT_FAMILY}`;
  ctx.fillStyle = '#fde68a';
  ctx.fillText('CONTROLES', centerX, headerY);

  // Divider
  const dividerY = panel.y + (veryCompact ? 31 : compact ? 37 : 46);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(panel.x + 24, dividerY);
  ctx.lineTo(panel.x + panel.w - 24, dividerY);
  ctx.stroke();

  // 2-column keycap grid (6 rows, odd last entry centered)
  const padX = panel.w < 380 ? 12 : veryCompact ? 14 : 20;
  const colGap = veryCompact ? 8 : 12;
  const rowGap = veryCompact ? 3 : compact ? 3 : 7;
  const innerX = panel.x + padX;
  const innerW = panel.w - padX * 2;
  const colW = Math.floor((innerW - colGap) / 2);

  const tipAreaH = veryCompact ? 18 : compact ? 22 : 26;
  const tipY = backRect.y - (veryCompact ? 11 : compact ? 14 : 16);
  const gridTop = dividerY + (veryCompact ? 6 : compact ? 8 : 10);
  const gridBottom = tipY - tipAreaH * 0.5 - (veryCompact ? 4 : 6);
  const numRows = Math.ceil(PC_CONTROLS_MAP.length / 2);
  const gridH = Math.max(numRows * 26, gridBottom - gridTop);
  const cellH = Math.floor((gridH - rowGap * (numRows - 1)) / numRows);

  const actionFontPx = veryCompact ? 9 : compact ? 9.5 : 11.5;
  const keyFontPx = veryCompact ? 8.5 : compact ? 9 : 10.5;
  const keyPillH = veryCompact ? 13 : compact ? 15 : 19;

  for (let i = 0; i < PC_CONTROLS_MAP.length; i += 1) {
    const entry = PC_CONTROLS_MAP[i];
    const row = Math.floor(i / 2);
    const isLastOdd = i === PC_CONTROLS_MAP.length - 1 && PC_CONTROLS_MAP.length % 2 === 1;
    const cellX = isLastOdd
      ? Math.floor(centerX - colW / 2)
      : innerX + (i % 2) * (colW + colGap);
    const cellY = gridTop + row * (cellH + rowGap);
    const accent = entry.accent ?? '#38bdf8';

    fillRoundedRect(
      ctx,
      cellX,
      cellY,
      colW,
      cellH,
      8,
      'rgba(15, 23, 42, 0.78)',
      'rgba(148, 163, 184, 0.22)',
      1,
    );

    // Subtle accent bar on left edge
    fillRoundedRect(ctx, cellX + 4, cellY + 5, 3, Math.max(8, cellH - 10), 1.5, accent);

    // Keycap badge position (bottom line inside cell)
    const maxPillW = Math.max(40, colW - 20);
    const estTextW = entry.keys.length * (keyFontPx * 0.62) + 14;
    const pillW = Math.min(maxPillW, Math.max(38, Math.round(estTextW)));
    const pillX = cellX + 12;
    const pillY = Math.min(
      cellY + cellH - keyPillH - 3,
      cellY + Math.floor(cellH * 0.5),
    );

    // Action label (centered above keycap badge)
    const actionY = cellY + Math.max(6, Math.floor((pillY - cellY) / 2));
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${actionFontPx}px ${FONT_FAMILY}`;
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(entry.action, cellX + 12, actionY);

    fillRoundedRect(
      ctx,
      pillX,
      pillY,
      pillW,
      keyPillH,
      5,
      'rgba(30, 41, 59, 0.95)',
      accent,
      0.9,
    );

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${keyFontPx}px ${FONT_FAMILY}`;
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(entry.keys, pillX + pillW / 2, pillY + keyPillH / 2);
  }

  // Bottom tip
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `500 ${panel.w < 460 ? 9 : compact ? 9.5 : 10.5}px ${FONT_FAMILY}`;
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(
    'Móvil/Táctil: Joystick + botones · Auto-apuntado PC en Configuraciones',
    centerX,
    tipY,
  );

  // Back button
  ctx.save();
  if (hoveredBack) {
    ctx.shadowColor = 'rgba(56, 189, 248, 0.35)';
    ctx.shadowBlur = 16;
  } else {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
    ctx.shadowBlur = 8;
  }
  fillRoundedRect(
    ctx,
    backRect.x,
    backRect.y,
    backRect.w,
    backRect.h,
    12,
    hoveredBack ? 'rgba(30, 48, 78, 0.94)' : 'rgba(15, 23, 42, 0.88)',
    hoveredBack ? 'rgba(125, 211, 252, 0.9)' : 'rgba(148, 163, 184, 0.34)',
    hoveredBack ? 2 : 1.2,
  );
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${veryCompact ? 13.5 : compact ? 14.5 : 15.5}px ${FONT_FAMILY}`;
  ctx.fillStyle = hoveredBack ? '#f0f9ff' : '#e2e8f0';
  ctx.fillText('Volver', backRect.x + backRect.w / 2, backRect.y + backRect.h / 2);

  // Bottom key hint
  const hintY = panel.y + panel.h - (veryCompact ? 10 : compact ? 12 : 14);
  ctx.font = `500 ${panel.w < 360 ? 9.5 : 10.5}px ${FONT_FAMILY}`;
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('[Esc / Enter] Volver', centerX, hintY);
}
