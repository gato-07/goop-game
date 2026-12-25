import { drawFestiveLightsGarland, drawGildedFrame, drawSnowCapStrip } from './christmasTheme';

export type SettingsTouchMode = 'auto' | 'on' | 'off';

export interface SettingsMenuState {
  volume: number;
  touchControlsMode: SettingsTouchMode;
  pcAutoAim?: boolean;
}

export interface SettingsChange {
  volume?: number;
  touchControlsMode?: SettingsTouchMode;
  pcAutoAim?: boolean;
}

export type SettingsControlId =
  | 'vol_down'
  | 'vol_bar'
  | 'vol_up'
  | 'touch_toggle'
  | 'auto_aim_toggle'
  | 'back';

export interface SettingsHitRect {
  id: SettingsControlId;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SettingsPanelLayout {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface InternalSettingsGeometry {
  panel: SettingsPanelLayout;
  compact: boolean;
  veryCompact: boolean;
  headerY: number;
  dividerY: number;
  row0: { x: number; y: number; w: number; h: number };
  row1: { x: number; y: number; w: number; h: number };
  row2: { x: number; y: number; w: number; h: number };
  volDown: SettingsHitRect;
  volBar: SettingsHitRect;
  volUp: SettingsHitRect;
  touchToggle: SettingsHitRect;
  autoAimToggle: SettingsHitRect;
  back: SettingsHitRect;
  hintY: number;
}

const FONT_FAMILY = '"Inter", "Segoe UI", system-ui, sans-serif';
const TOUCH_MODE_ORDER: readonly SettingsTouchMode[] = ['auto', 'on', 'off'];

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

export function getSettingsPanelLayout(
  viewW: number,
  viewH: number,
  yOffset = 0,
): SettingsPanelLayout {
  const w = Math.min(480, Math.max(280, viewW - 32));
  const maxH = Math.max(240, viewH - 28);
  const desiredH = viewH < 400 ? Math.min(340, maxH) : 374;
  const h = Math.min(desiredH, maxH);
  const x = Math.floor((viewW - w) / 2);
  const minY = 14;
  const maxY = Math.max(minY, viewH - h - 14);
  const rawY = Math.floor((viewH - h) / 2 + yOffset);
  const y = Math.floor(Math.max(minY, Math.min(rawY, maxY)));
  return { x, y, w, h };
}

function getGeometry(viewW: number, viewH: number, yOffset = 0): InternalSettingsGeometry {
  const panel = getSettingsPanelLayout(viewW, viewH, yOffset);
  const veryCompact = panel.h < 312;
  const compact = panel.h < 350;
  const innerPadX = panel.w < 340 ? 14 : 22;
  const innerX = panel.x + innerPadX;
  const innerW = panel.w - innerPadX * 2;
  const ctrlPadX = 12;

  const headerY = panel.y + (veryCompact ? 18 : compact ? 20 : 26);
  const dividerY = panel.y + (veryCompact ? 30 : compact ? 34 : 44);

  const rowGap = veryCompact ? 6 : compact ? 8 : 10;
  const row0Y = dividerY + (veryCompact ? 6 : compact ? 8 : 10);
  const row0H = veryCompact ? 52 : compact ? 58 : 66;
  const btnSize = veryCompact ? 24 : compact ? 26 : 30;
  const ctrlGap = 10;
  const volCtrlY = row0Y + row0H - btnSize - (veryCompact ? 5 : compact ? 6 : 8);
  const volDownX = innerX + ctrlPadX;
  const volUpX = innerX + innerW - ctrlPadX - btnSize;
  const volBarX = volDownX + btnSize + ctrlGap;
  const volBarW = Math.max(60, volUpX - ctrlGap - volBarX);

  const row1Y = row0Y + row0H + rowGap;
  const row1H = veryCompact ? 62 : compact ? 68 : 74;
  const toggleH = veryCompact ? 24 : compact ? 25 : 28;
  const toggleY = row1Y + (veryCompact ? 20 : compact ? 22 : 25);

  const row2Y = row1Y + row1H + rowGap;
  const row2H = veryCompact ? 62 : compact ? 68 : 74;
  const autoAimToggleY = row2Y + (veryCompact ? 20 : compact ? 22 : 25);

  const backH = veryCompact ? 32 : compact ? 36 : 38;
  const backW = Math.min(220, Math.max(150, panel.w - 80));
  const backX = Math.floor(panel.x + (panel.w - backW) / 2);
  const backY = Math.floor(panel.y + panel.h - backH - (veryCompact ? 22 : compact ? 26 : 30));
  const hintY = panel.y + panel.h - (veryCompact ? 11 : compact ? 13 : 14);

  return {
    panel,
    compact,
    veryCompact,
    headerY,
    dividerY,
    row0: { x: innerX, y: row0Y, w: innerW, h: row0H },
    row1: { x: innerX, y: row1Y, w: innerW, h: row1H },
    row2: { x: innerX, y: row2Y, w: innerW, h: row2H },
    volDown: { id: 'vol_down', x: volDownX, y: volCtrlY, w: btnSize, h: btnSize },
    volBar: { id: 'vol_bar', x: volBarX, y: volCtrlY, w: volBarW, h: btnSize },
    volUp: { id: 'vol_up', x: volUpX, y: volCtrlY, w: btnSize, h: btnSize },
    touchToggle: {
      id: 'touch_toggle',
      x: innerX + ctrlPadX,
      y: toggleY,
      w: innerW - ctrlPadX * 2,
      h: toggleH,
    },
    autoAimToggle: {
      id: 'auto_aim_toggle',
      x: innerX + ctrlPadX,
      y: autoAimToggleY,
      w: innerW - ctrlPadX * 2,
      h: toggleH,
    },
    back: { id: 'back', x: backX, y: backY, w: backW, h: backH },
    hintY,
  };
}

export function getSettingsControlRects(
  viewW: number,
  viewH: number,
  yOffset = 0,
): SettingsHitRect[] {
  const g = getGeometry(viewW, viewH, yOffset);
  return [g.volDown, g.volBar, g.volUp, g.touchToggle, g.autoAimToggle, g.back];
}

export function computeVolumeFromBarClick(clickX: number, barRect: SettingsHitRect): number {
  if (barRect.w <= 0) {
    return 0;
  }
  const ratio = Math.max(0, Math.min(1, (clickX - barRect.x) / barRect.w));
  const snapped = Math.round(ratio * 20) / 20;
  return Math.max(0, Math.min(1, Math.round(snapped * 100) / 100));
}

export function stepVolume(current: number, delta: number): number {
  const safe = Number.isFinite(current) ? current : 1;
  const clamped = Math.max(0, Math.min(1, safe + delta));
  return Math.round(clamped * 100) / 100;
}

export function cycleSettingsTouchMode(
  current: SettingsTouchMode,
  dir: 1 | -1 = 1,
): SettingsTouchMode {
  const idx = TOUCH_MODE_ORDER.indexOf(current);
  const base = idx === -1 ? 0 : idx;
  return TOUCH_MODE_ORDER[(base + dir + TOUCH_MODE_ORDER.length) % TOUCH_MODE_ORDER.length];
}

function getTouchModeCopy(mode: SettingsTouchMode): { label: string; hint: string } {
  if (mode === 'on') {
    return {
      label: 'Activados (PC y móvil)',
      hint: 'Muestra controles táctiles también en PC',
    };
  }
  if (mode === 'off') {
    return {
      label: 'Desactivados',
      hint: 'Ocultos en todos los dispositivos',
    };
  }
  return {
    label: 'Auto (Solo táctil)',
    hint: 'Ocultos en PC · Visibles en pantallas táctiles',
  };
}

export function renderSettingsPanel(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  settings: SettingsMenuState,
  selectedRow: number,
  hoveredId: SettingsControlId | null,
  yOffset = 0,
): void {
  const g = getGeometry(viewW, viewH, yOffset);
  const { panel, compact, veryCompact } = g;
  const centerX = panel.x + panel.w / 2;
  const volume = stepVolume(settings.volume, 0);
  const volumeLabel = volume <= 0 ? 'MUTE' : `${Math.round(volume * 100)}%`;
  const autoAimEnabled = Boolean(settings.pcAutoAim);

  // Panel container
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.48)';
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
    panel.x + 24,
    panel.y + 3,
    panel.x + panel.w - 24,
    panel.y + 3,
    Math.max(7, Math.floor(panel.w / 56)),
    0,
    { sag: 2.5, bulbRadius: 2.2 },
  );

  // Heading
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${veryCompact ? 16 : compact ? 18 : 20}px ${FONT_FAMILY}`;
  ctx.fillStyle = '#fde68a';
  ctx.fillText('CONFIGURACIONES', centerX, g.headerY);

  // Divider
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(panel.x + 24, g.dividerY);
  ctx.lineTo(panel.x + panel.w - 24, g.dividerY);
  ctx.stroke();

  // Row 0: Volume
  const row0Active =
    selectedRow === 0 ||
    hoveredId === 'vol_down' ||
    hoveredId === 'vol_bar' ||
    hoveredId === 'vol_up';
  fillRoundedRect(
    ctx,
    g.row0.x,
    g.row0.y,
    g.row0.w,
    g.row0.h,
    10,
    row0Active ? 'rgba(30, 41, 59, 0.88)' : 'rgba(15, 23, 42, 0.72)',
    row0Active ? 'rgba(251, 191, 36, 0.55)' : 'rgba(148, 163, 184, 0.2)',
    row0Active ? 1.5 : 1,
  );

  const row0LabelY = g.row0.y + (veryCompact ? 11 : compact ? 12 : 15);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = `700 ${veryCompact ? 11.5 : compact ? 12 : 13}px ${FONT_FAMILY}`;
  ctx.fillStyle = row0Active ? '#fef3c7' : '#e2e8f0';
  ctx.fillText('Volumen', g.row0.x + 12, row0LabelY);

  ctx.textAlign = 'right';
  ctx.font = `800 ${veryCompact ? 11.5 : compact ? 12 : 13}px ${FONT_FAMILY}`;
  ctx.fillStyle = volume <= 0 ? '#fda4af' : '#fbbf24';
  ctx.fillText(volumeLabel, g.row0.x + g.row0.w - 12, row0LabelY);

  // Volume - button
  const downHovered = hoveredId === 'vol_down';
  fillRoundedRect(
    ctx,
    g.volDown.x,
    g.volDown.y,
    g.volDown.w,
    g.volDown.h,
    8,
    downHovered ? 'rgba(56, 189, 248, 0.28)' : 'rgba(30, 41, 59, 0.95)',
    downHovered ? 'rgba(125, 211, 252, 0.9)' : 'rgba(148, 163, 184, 0.35)',
    1.2,
  );
  ctx.textAlign = 'center';
  ctx.font = `800 ${veryCompact ? 14 : 16}px ${FONT_FAMILY}`;
  ctx.fillStyle = downHovered ? '#f0f9ff' : '#e2e8f0';
  ctx.fillText('-', g.volDown.x + g.volDown.w / 2, g.volDown.y + g.volDown.h / 2);

  // Volume + button
  const upHovered = hoveredId === 'vol_up';
  fillRoundedRect(
    ctx,
    g.volUp.x,
    g.volUp.y,
    g.volUp.w,
    g.volUp.h,
    8,
    upHovered ? 'rgba(56, 189, 248, 0.28)' : 'rgba(30, 41, 59, 0.95)',
    upHovered ? 'rgba(125, 211, 252, 0.9)' : 'rgba(148, 163, 184, 0.35)',
    1.2,
  );
  ctx.fillStyle = upHovered ? '#f0f9ff' : '#e2e8f0';
  ctx.fillText('+', g.volUp.x + g.volUp.w / 2, g.volUp.y + g.volUp.h / 2);

  // Volume bar track + fill
  const barHovered = hoveredId === 'vol_bar';
  const trackH = veryCompact ? 9 : compact ? 10 : 12;
  const trackY = g.volBar.y + (g.volBar.h - trackH) / 2;
  fillRoundedRect(
    ctx,
    g.volBar.x,
    trackY,
    g.volBar.w,
    trackH,
    trackH / 2,
    'rgba(15, 23, 42, 0.95)',
    barHovered ? 'rgba(251, 191, 36, 0.85)' : 'rgba(148, 163, 184, 0.35)',
    1.2,
  );

  if (volume > 0) {
    const fillW = Math.max(trackH, Math.round(g.volBar.w * volume));
    const barGrad = ctx.createLinearGradient(g.volBar.x, trackY, g.volBar.x + g.volBar.w, trackY);
    barGrad.addColorStop(0, '#ef4444');
    barGrad.addColorStop(0.55, '#f59e0b');
    barGrad.addColorStop(1, '#fde047');
    fillRoundedRect(
      ctx,
      g.volBar.x,
      trackY,
      Math.min(g.volBar.w, fillW),
      trackH,
      trackH / 2,
      barGrad,
    );
  }

  // Row 1: Touch Controls Mode
  const row1Active = selectedRow === 1 || hoveredId === 'touch_toggle';
  fillRoundedRect(
    ctx,
    g.row1.x,
    g.row1.y,
    g.row1.w,
    g.row1.h,
    10,
    row1Active ? 'rgba(30, 41, 59, 0.88)' : 'rgba(15, 23, 42, 0.72)',
    row1Active ? 'rgba(56, 189, 248, 0.65)' : 'rgba(148, 163, 184, 0.2)',
    row1Active ? 1.5 : 1,
  );

  const row1LabelY = g.row1.y + (veryCompact ? 11 : compact ? 12 : 14);
  ctx.textAlign = 'left';
  ctx.font = `700 ${veryCompact ? 11.5 : compact ? 12 : 13}px ${FONT_FAMILY}`;
  ctx.fillStyle = row1Active ? '#e0f2fe' : '#e2e8f0';
  ctx.fillText('Controles táctiles', g.row1.x + 12, row1LabelY);

  const touchCopy = getTouchModeCopy(settings.touchControlsMode);
  const toggleHovered = hoveredId === 'touch_toggle';
  const toggleFill =
    settings.touchControlsMode === 'on'
      ? toggleHovered
        ? 'rgba(16, 185, 129, 0.32)'
        : 'rgba(16, 185, 129, 0.2)'
      : settings.touchControlsMode === 'off'
        ? toggleHovered
          ? 'rgba(244, 63, 94, 0.28)'
          : 'rgba(244, 63, 94, 0.16)'
        : toggleHovered
          ? 'rgba(56, 189, 248, 0.28)'
          : 'rgba(56, 189, 248, 0.16)';
  const toggleStroke =
    settings.touchControlsMode === 'on'
      ? 'rgba(52, 211, 153, 0.75)'
      : settings.touchControlsMode === 'off'
        ? 'rgba(251, 113, 133, 0.7)'
        : 'rgba(125, 211, 252, 0.75)';

  fillRoundedRect(
    ctx,
    g.touchToggle.x,
    g.touchToggle.y,
    g.touchToggle.w,
    g.touchToggle.h,
    g.touchToggle.h / 2,
    toggleFill,
    toggleStroke,
    toggleHovered ? 1.8 : 1.2,
  );

  ctx.textAlign = 'center';
  ctx.font = `700 ${veryCompact ? 11 : compact ? 11.5 : 12.5}px ${FONT_FAMILY}`;
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(
    touchCopy.label,
    g.touchToggle.x + g.touchToggle.w / 2,
    g.touchToggle.y + g.touchToggle.h / 2,
  );

  // Micro-hint for touch controls
  ctx.font = `500 ${veryCompact ? 9 : compact ? 9.5 : 10}px ${FONT_FAMILY}`;
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(
    touchCopy.hint,
    centerX,
    g.touchToggle.y + g.touchToggle.h + (veryCompact ? 9 : compact ? 10 : 11),
  );

  // Row 2: PC Auto-Aim
  const row2Active = selectedRow === 2 || hoveredId === 'auto_aim_toggle';
  fillRoundedRect(
    ctx,
    g.row2.x,
    g.row2.y,
    g.row2.w,
    g.row2.h,
    10,
    row2Active ? 'rgba(30, 41, 59, 0.88)' : 'rgba(15, 23, 42, 0.72)',
    row2Active
      ? autoAimEnabled
        ? 'rgba(52, 211, 153, 0.7)'
        : 'rgba(148, 163, 184, 0.65)'
      : 'rgba(148, 163, 184, 0.2)',
    row2Active ? 1.5 : 1,
  );

  const row2LabelY = g.row2.y + (veryCompact ? 11 : compact ? 12 : 14);
  ctx.textAlign = 'left';
  ctx.font = `700 ${veryCompact ? 11.5 : compact ? 12 : 13}px ${FONT_FAMILY}`;
  ctx.fillStyle = row2Active ? (autoAimEnabled ? '#d1fae5' : '#f1f5f9') : '#e2e8f0';
  ctx.fillText('Auto-apuntado (PC)', g.row2.x + 12, row2LabelY);

  const autoAimHovered = hoveredId === 'auto_aim_toggle';
  const autoAimFill = autoAimEnabled
    ? autoAimHovered
      ? 'rgba(16, 185, 129, 0.34)'
      : 'rgba(16, 185, 129, 0.22)'
    : autoAimHovered
      ? 'rgba(71, 85, 105, 0.56)'
      : 'rgba(51, 65, 85, 0.42)';
  const autoAimStroke = autoAimEnabled
    ? 'rgba(52, 211, 153, 0.82)'
    : 'rgba(148, 163, 184, 0.48)';

  fillRoundedRect(
    ctx,
    g.autoAimToggle.x,
    g.autoAimToggle.y,
    g.autoAimToggle.w,
    g.autoAimToggle.h,
    g.autoAimToggle.h / 2,
    autoAimFill,
    autoAimStroke,
    autoAimHovered ? 1.8 : 1.2,
  );

  ctx.textAlign = 'center';
  ctx.font = `700 ${veryCompact ? 11 : compact ? 11.5 : 12.5}px ${FONT_FAMILY}`;
  ctx.fillStyle = autoAimEnabled ? '#ecfdf5' : '#cbd5e1';
  ctx.fillText(
    autoAimEnabled ? 'Activado (Sin ratón)' : 'Desactivado',
    g.autoAimToggle.x + g.autoAimToggle.w / 2,
    g.autoAimToggle.y + g.autoAimToggle.h / 2,
  );

  // Micro-hint for PC auto-aim
  ctx.font = `500 ${veryCompact ? 9 : compact ? 9.5 : 10}px ${FONT_FAMILY}`;
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(
    'Apunta solo al enemigo más cercano (ideal sin ratón)',
    centerX,
    g.autoAimToggle.y + g.autoAimToggle.h + (veryCompact ? 9 : compact ? 10 : 11),
  );

  // Row 3: Back button
  const backFocused = selectedRow === 3 || hoveredId === 'back';
  ctx.save();
  if (backFocused) {
    ctx.shadowColor = 'rgba(56, 189, 248, 0.35)';
    ctx.shadowBlur = 16;
  } else {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
    ctx.shadowBlur = 8;
  }
  fillRoundedRect(
    ctx,
    g.back.x,
    g.back.y,
    g.back.w,
    g.back.h,
    12,
    backFocused ? 'rgba(30, 48, 78, 0.94)' : 'rgba(15, 23, 42, 0.88)',
    backFocused ? 'rgba(125, 211, 252, 0.9)' : 'rgba(148, 163, 184, 0.34)',
    backFocused ? 2 : 1.2,
  );
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${veryCompact ? 13.5 : compact ? 14.5 : 15.5}px ${FONT_FAMILY}`;
  ctx.fillStyle = backFocused ? '#f0f9ff' : '#e2e8f0';
  ctx.fillText('Volver', g.back.x + g.back.w / 2, g.back.y + g.back.h / 2);

  // Bottom hint
  ctx.font = `500 ${panel.w < 360 ? 9.5 : 10.5}px ${FONT_FAMILY}`;
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('[↑/↓] Elegir · [←/→] Ajustar · [Esc] Volver', centerX, g.hintY);
}
