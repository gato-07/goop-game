import {
  drawGildedFrame,
  drawFestiveLightsGarland,
  drawFestiveSnowfall,
  drawSnowCapStrip,
} from './christmasTheme';
import { getControlsHitRects, renderControlsPanel } from './controlsPanel';
import {
  type SettingsChange,
  type SettingsControlId,
  type SettingsHitRect,
  type SettingsMenuState,
  computeVolumeFromBarClick,
  cycleSettingsTouchMode,
  getSettingsControlRects,
  renderSettingsPanel,
  stepVolume,
} from './settingsPanel';

export type PauseScreenView = 'main' | 'settings' | 'controls';
export type PauseMenuAction =
  | 'none'
  | 'resume'
  | 'open_controls'
  | 'open_settings'
  | 'return_to_menu'
  | 'back';

export interface PauseMenuActionResult {
  action: PauseMenuAction;
  sound?: 'confirm' | 'switch';
  settingsChange?: SettingsChange;
}

export type PauseButtonId =
  | 'resume'
  | 'controls'
  | 'settings'
  | 'menu'
  | 'back'
  | SettingsControlId;

export interface PauseHitRect {
  id: PauseButtonId;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface PanelLayout {
  x: number;
  y: number;
  w: number;
  h: number;
}

const DEFAULT_VIEW_W = 960;
const DEFAULT_VIEW_H = 540;
const FONT_FAMILY = '"Inter", "Segoe UI", system-ui, sans-serif';
const MAIN_MENU_COUNT = 4;
const SETTINGS_ROW_COUNT = 4;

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

function containsPoint(rect: PauseHitRect, x: number, y: number): boolean {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

function getMainPanelLayout(viewW: number, viewH: number): PanelLayout {
  const compact = viewH < 400;
  const btnH = compact ? 36 : 44;
  const gap = compact ? 8 : 10;
  const headerArea = compact ? 56 : 78;
  const bottomPad = compact ? 18 : 26;
  const groupH = btnH * MAIN_MENU_COUNT + gap * (MAIN_MENU_COUNT - 1);
  const w = Math.min(420, Math.max(260, viewW - 40));
  const h = headerArea + groupH + bottomPad;
  const x = Math.floor((viewW - w) / 2);
  const y = Math.floor(Math.max(compact ? 16 : 20, (viewH - h) / 2 - (compact ? 8 : 12)));
  return { x, y, w, h };
}

function isSettingsControlId(id: PauseButtonId | null): id is SettingsControlId {
  return (
    id === 'vol_down' ||
    id === 'vol_bar' ||
    id === 'vol_up' ||
    id === 'touch_toggle' ||
    id === 'auto_aim_toggle' ||
    id === 'back'
  );
}

export function getPauseHitRects(
  view: PauseScreenView,
  viewW: number,
  viewH: number,
): PauseHitRect[] {
  if (view === 'settings') {
    return getSettingsControlRects(viewW, viewH, 0);
  }
  if (view === 'controls') {
    return getControlsHitRects(viewW, viewH, 0);
  }

  const compact = viewH < 400;
  const panel = getMainPanelLayout(viewW, viewH);
  const btnW = Math.min(340, Math.max(200, panel.w - 64));
  const btnH = compact ? 36 : 44;
  const gap = compact ? 8 : 10;
  const headerArea = compact ? 56 : 78;
  const btnX = Math.floor((viewW - btnW) / 2);
  const startY = panel.y + headerArea;

  return [
    { id: 'resume', x: btnX, y: startY, w: btnW, h: btnH },
    { id: 'controls', x: btnX, y: startY + btnH + gap, w: btnW, h: btnH },
    { id: 'settings', x: btnX, y: startY + (btnH + gap) * 2, w: btnW, h: btnH },
    { id: 'menu', x: btnX, y: startY + (btnH + gap) * 3, w: btnW, h: btnH },
  ];
}

export class PauseMenuController {
  public view: PauseScreenView = 'main';
  public selectedIndex = 0;
  public settingsRowIndex = 0;
  public hoveredButtonId: PauseButtonId | null = null;

  private lastViewW = DEFAULT_VIEW_W;
  private lastViewH = DEFAULT_VIEW_H;
  private lastSettings: SettingsMenuState = {
    volume: 1,
    touchControlsMode: 'auto',
    pcAutoAim: false,
  };

  public setSettingsState(settings: SettingsMenuState): void {
    this.lastSettings = {
      volume: stepVolume(settings.volume, 0),
      touchControlsMode: settings.touchControlsMode,
      pcAutoAim: Boolean(settings.pcAutoAim),
    };
  }

  public reset(): void {
    this.view = 'main';
    this.selectedIndex = 0;
    this.settingsRowIndex = 0;
    this.hoveredButtonId = null;
  }

  public updateHover(x: number, y: number, viewW?: number, viewH?: number): boolean {
    const w = viewW ?? this.lastViewW;
    const h = viewH ?? this.lastViewH;
    const rects = getPauseHitRects(this.view, w, h);

    for (let i = 0; i < rects.length; i += 1) {
      const rect = rects[i];
      if (containsPoint(rect, x, y)) {
        this.hoveredButtonId = rect.id;
        if (this.view === 'main') {
          if (rect.id === 'resume') {
            this.selectedIndex = 0;
          } else if (rect.id === 'controls') {
            this.selectedIndex = 1;
          } else if (rect.id === 'settings') {
            this.selectedIndex = 2;
          } else if (rect.id === 'menu') {
            this.selectedIndex = 3;
          }
        } else if (this.view === 'settings') {
          if (rect.id === 'vol_down' || rect.id === 'vol_bar' || rect.id === 'vol_up') {
            this.settingsRowIndex = 0;
          } else if (rect.id === 'touch_toggle') {
            this.settingsRowIndex = 1;
          } else if (rect.id === 'auto_aim_toggle') {
            this.settingsRowIndex = 2;
          } else if (rect.id === 'back') {
            this.settingsRowIndex = 3;
          }
        }
        return true;
      }
    }

    this.hoveredButtonId = null;
    return false;
  }

  public handleClick(
    x: number,
    y: number,
    viewW?: number,
    viewH?: number,
  ): PauseMenuActionResult {
    const w = viewW ?? this.lastViewW;
    const h = viewH ?? this.lastViewH;
    const rects = getPauseHitRects(this.view, w, h);

    for (let i = 0; i < rects.length; i += 1) {
      const rect = rects[i];
      if (!containsPoint(rect, x, y)) {
        continue;
      }

      if (this.view === 'main') {
        if (rect.id === 'resume') {
          this.selectedIndex = 0;
          return { action: 'resume', sound: 'confirm' };
        }
        if (rect.id === 'controls') {
          this.selectedIndex = 1;
          this.view = 'controls';
          this.hoveredButtonId = null;
          return { action: 'open_controls', sound: 'switch' };
        }
        if (rect.id === 'settings') {
          this.selectedIndex = 2;
          this.settingsRowIndex = 0;
          this.view = 'settings';
          this.hoveredButtonId = null;
          return { action: 'open_settings', sound: 'switch' };
        }
        if (rect.id === 'menu') {
          this.selectedIndex = 3;
          return { action: 'return_to_menu', sound: 'switch' };
        }
      } else if (this.view === 'controls') {
        if (rect.id === 'back') {
          this.view = 'main';
          this.selectedIndex = 1;
          this.hoveredButtonId = null;
          return { action: 'back', sound: 'switch' };
        }
      } else {
        if (rect.id === 'vol_down') {
          const nextVol = stepVolume(this.lastSettings.volume, -0.1);
          this.lastSettings = { ...this.lastSettings, volume: nextVol };
          this.settingsRowIndex = 0;
          return { action: 'none', sound: 'switch', settingsChange: { volume: nextVol } };
        }
        if (rect.id === 'vol_up') {
          const nextVol = stepVolume(this.lastSettings.volume, 0.1);
          this.lastSettings = { ...this.lastSettings, volume: nextVol };
          this.settingsRowIndex = 0;
          return { action: 'none', sound: 'switch', settingsChange: { volume: nextVol } };
        }
        if (rect.id === 'vol_bar') {
          const nextVol = computeVolumeFromBarClick(x, rect as SettingsHitRect);
          this.lastSettings = { ...this.lastSettings, volume: nextVol };
          this.settingsRowIndex = 0;
          return { action: 'none', sound: 'switch', settingsChange: { volume: nextVol } };
        }
        if (rect.id === 'touch_toggle') {
          const nextMode = cycleSettingsTouchMode(this.lastSettings.touchControlsMode, 1);
          this.lastSettings = { ...this.lastSettings, touchControlsMode: nextMode };
          this.settingsRowIndex = 1;
          return {
            action: 'none',
            sound: 'switch',
            settingsChange: { touchControlsMode: nextMode },
          };
        }
        if (rect.id === 'auto_aim_toggle') {
          const nextAutoAim = !Boolean(this.lastSettings.pcAutoAim);
          this.lastSettings = { ...this.lastSettings, pcAutoAim: nextAutoAim };
          this.settingsRowIndex = 2;
          return {
            action: 'none',
            sound: 'switch',
            settingsChange: { pcAutoAim: nextAutoAim },
          };
        }
        if (rect.id === 'back') {
          this.view = 'main';
          this.selectedIndex = 2;
          this.hoveredButtonId = null;
          return { action: 'back', sound: 'switch' };
        }
      }
    }

    return { action: 'none' };
  }

  public handleKey(code: string): PauseMenuActionResult {
    if (this.view === 'main') {
      switch (code) {
        case 'Escape':
        case 'KeyP':
          return { action: 'resume', sound: 'confirm' };

        case 'ArrowUp':
        case 'KeyW':
          this.selectedIndex = (this.selectedIndex + MAIN_MENU_COUNT - 1) % MAIN_MENU_COUNT;
          return { action: 'none', sound: 'switch' };

        case 'ArrowDown':
        case 'KeyS':
        case 'Tab':
          this.selectedIndex = (this.selectedIndex + 1) % MAIN_MENU_COUNT;
          return { action: 'none', sound: 'switch' };

        case 'Enter':
        case 'Space':
          if (this.selectedIndex === 0) {
            return { action: 'resume', sound: 'confirm' };
          }
          if (this.selectedIndex === 1) {
            this.view = 'controls';
            this.hoveredButtonId = null;
            return { action: 'open_controls', sound: 'switch' };
          }
          if (this.selectedIndex === 2) {
            this.settingsRowIndex = 0;
            this.view = 'settings';
            this.hoveredButtonId = null;
            return { action: 'open_settings', sound: 'switch' };
          }
          return { action: 'return_to_menu', sound: 'switch' };

        default:
          return { action: 'none' };
      }
    }

    if (this.view === 'controls') {
      switch (code) {
        case 'Escape':
        case 'Backspace':
        case 'Enter':
        case 'Space':
          this.view = 'main';
          this.selectedIndex = 1;
          this.hoveredButtonId = null;
          return { action: 'back', sound: 'switch' };

        default:
          return { action: 'none' };
      }
    }

    switch (code) {
      case 'Escape':
      case 'Backspace':
        this.view = 'main';
        this.selectedIndex = 2;
        this.hoveredButtonId = null;
        return { action: 'back', sound: 'switch' };

      case 'ArrowUp':
      case 'KeyW':
        this.settingsRowIndex =
          (this.settingsRowIndex + SETTINGS_ROW_COUNT - 1) % SETTINGS_ROW_COUNT;
        return { action: 'none', sound: 'switch' };

      case 'ArrowDown':
      case 'KeyS':
      case 'Tab':
        this.settingsRowIndex = (this.settingsRowIndex + 1) % SETTINGS_ROW_COUNT;
        return { action: 'none', sound: 'switch' };

      case 'ArrowLeft':
      case 'KeyA':
        if (this.settingsRowIndex === 0) {
          const nextVol = stepVolume(this.lastSettings.volume, -0.1);
          this.lastSettings = { ...this.lastSettings, volume: nextVol };
          return { action: 'none', sound: 'switch', settingsChange: { volume: nextVol } };
        }
        if (this.settingsRowIndex === 1) {
          const nextMode = cycleSettingsTouchMode(this.lastSettings.touchControlsMode, -1);
          this.lastSettings = { ...this.lastSettings, touchControlsMode: nextMode };
          return {
            action: 'none',
            sound: 'switch',
            settingsChange: { touchControlsMode: nextMode },
          };
        }
        if (this.settingsRowIndex === 2) {
          const nextAutoAim = !Boolean(this.lastSettings.pcAutoAim);
          this.lastSettings = { ...this.lastSettings, pcAutoAim: nextAutoAim };
          return {
            action: 'none',
            sound: 'switch',
            settingsChange: { pcAutoAim: nextAutoAim },
          };
        }
        return { action: 'none' };

      case 'ArrowRight':
      case 'KeyD':
        if (this.settingsRowIndex === 0) {
          const nextVol = stepVolume(this.lastSettings.volume, 0.1);
          this.lastSettings = { ...this.lastSettings, volume: nextVol };
          return { action: 'none', sound: 'switch', settingsChange: { volume: nextVol } };
        }
        if (this.settingsRowIndex === 1) {
          const nextMode = cycleSettingsTouchMode(this.lastSettings.touchControlsMode, 1);
          this.lastSettings = { ...this.lastSettings, touchControlsMode: nextMode };
          return {
            action: 'none',
            sound: 'switch',
            settingsChange: { touchControlsMode: nextMode },
          };
        }
        if (this.settingsRowIndex === 2) {
          const nextAutoAim = !Boolean(this.lastSettings.pcAutoAim);
          this.lastSettings = { ...this.lastSettings, pcAutoAim: nextAutoAim };
          return {
            action: 'none',
            sound: 'switch',
            settingsChange: { pcAutoAim: nextAutoAim },
          };
        }
        return { action: 'none' };

      case 'Enter':
      case 'Space':
        if (this.settingsRowIndex === 1) {
          const nextMode = cycleSettingsTouchMode(this.lastSettings.touchControlsMode, 1);
          this.lastSettings = { ...this.lastSettings, touchControlsMode: nextMode };
          return {
            action: 'none',
            sound: 'switch',
            settingsChange: { touchControlsMode: nextMode },
          };
        }
        if (this.settingsRowIndex === 2) {
          const nextAutoAim = !Boolean(this.lastSettings.pcAutoAim);
          this.lastSettings = { ...this.lastSettings, pcAutoAim: nextAutoAim };
          return {
            action: 'none',
            sound: 'switch',
            settingsChange: { pcAutoAim: nextAutoAim },
          };
        }
        if (this.settingsRowIndex === 3) {
          this.view = 'main';
          this.selectedIndex = 2;
          this.hoveredButtonId = null;
          return { action: 'back', sound: 'switch' };
        }
        return { action: 'none' };

      default:
        return { action: 'none' };
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    worldTime: number,
    settings?: SettingsMenuState,
  ): void {
    this.lastViewW = viewW;
    this.lastViewH = viewH;

    if (settings) {
      this.setSettingsState(settings);
    }

    const rects = getPauseHitRects(this.view, viewW, viewH);

    ctx.save();
    this.renderBackdrop(ctx, viewW, viewH, worldTime);

    if (this.view === 'main') {
      this.renderMainView(ctx, viewW, viewH, worldTime, rects);
    } else if (this.view === 'controls') {
      this.renderControlsView(ctx, viewW, viewH);
    } else {
      this.renderSettingsView(ctx, viewW, viewH);
    }

    ctx.restore();
  }

  private renderBackdrop(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    worldTime: number,
  ): void {
    ctx.fillStyle = 'rgba(6, 14, 28, 0.74)';
    ctx.fillRect(0, 0, viewW, viewH);

    const vignette = ctx.createRadialGradient(
      viewW * 0.5,
      viewH * 0.5,
      Math.min(viewW, viewH) * 0.16,
      viewW * 0.5,
      viewH * 0.5,
      Math.max(viewW, viewH) * 0.72,
    );
    vignette.addColorStop(0, 'rgba(15, 32, 48, 0.08)');
    vignette.addColorStop(1, 'rgba(2, 8, 22, 0.62)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, viewW, viewH);

    drawFestiveSnowfall(ctx, viewW, viewH, worldTime, 32, 0, 0, 0.65);
  }

  private renderMainView(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    worldTime: number,
    rects: PauseHitRect[],
  ): void {
    const panel = getMainPanelLayout(viewW, viewH);
    const resumeRect = rects[0];
    const controlsRect = rects[1];
    const settingsRect = rects[2];
    const menuRect = rects[3];
    const centerX = viewW / 2;

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
    ctx.shadowBlur = 30;
    fillRoundedRect(
      ctx,
      panel.x,
      panel.y,
      panel.w,
      panel.h,
      16,
      'rgba(10, 20, 34, 0.95)',
      'rgba(248, 113, 113, 0.52)',
      1.5,
    );
    ctx.restore();

    drawGildedFrame(ctx, panel.x, panel.y, panel.w, panel.h, 'menu');

    drawSnowCapStrip(ctx, panel.x + 12, panel.y, panel.w - 24, 5, 5);
    drawFestiveLightsGarland(
      ctx,
      panel.x + 22,
      panel.y + 4,
      panel.x + panel.w - 22,
      panel.y + 4,
      Math.max(7, Math.floor(panel.w / 52)),
      worldTime,
      { sag: 3.5, bulbRadius: 2.4 },
    );

    const compact = viewH < 400;
    const titleY = panel.y + (compact ? 25 : 33);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${compact ? 22 : 28}px ${FONT_FAMILY}`;
    ctx.fillStyle = '#fde68a';
    ctx.fillText('PAUSA', centerX, titleY);

    const ruleHalfW = Math.min(110, (panel.w - 64) / 2);
    const ruleY = panel.y + (compact ? 42 : 57);
    const ruleGrad = ctx.createLinearGradient(
      centerX - ruleHalfW,
      ruleY,
      centerX + ruleHalfW,
      ruleY,
    );
    ruleGrad.addColorStop(0, 'rgba(251, 191, 36, 0)');
    ruleGrad.addColorStop(0.5, 'rgba(251, 191, 36, 0.62)');
    ruleGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = ruleGrad;
    ctx.fillRect(centerX - ruleHalfW, ruleY, ruleHalfW * 2, 1.5);

    const isResumeFocused = this.selectedIndex === 0 || this.hoveredButtonId === 'resume';
    const isControlsFocused = this.selectedIndex === 1 || this.hoveredButtonId === 'controls';
    const isSettingsFocused = this.selectedIndex === 2 || this.hoveredButtonId === 'settings';
    const isMenuFocused = this.selectedIndex === 3 || this.hoveredButtonId === 'menu';

    this.renderPrimaryButton(ctx, resumeRect, 'Resumir', isResumeFocused, worldTime);
    this.renderSecondaryButton(ctx, controlsRect, 'Controles', isControlsFocused);
    this.renderSecondaryButton(ctx, settingsRect, 'Configuraciones', isSettingsFocused);
    this.renderDangerButton(ctx, menuRect, 'Volver al menú', isMenuFocused);

    const hintY = Math.min(viewH - 16, panel.y + panel.h + (compact ? 22 : 26));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `500 ${viewW < 640 ? 10 : 11}px ${FONT_FAMILY}`;
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(
      '[↑/↓] Seleccionar · [Enter] Confirmar · [ESC / P] Resumir · [R] Reiniciar arena',
      centerX,
      hintY,
    );
  }

  private renderControlsView(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
  ): void {
    renderControlsPanel(ctx, viewW, viewH, this.hoveredButtonId === 'back', 0);
  }

  private renderSettingsView(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
  ): void {
    const hoveredControl = isSettingsControlId(this.hoveredButtonId) ? this.hoveredButtonId : null;
    renderSettingsPanel(
      ctx,
      viewW,
      viewH,
      this.lastSettings,
      this.settingsRowIndex,
      hoveredControl,
      0,
    );
  }

  private renderPrimaryButton(
    ctx: CanvasRenderingContext2D,
    rect: PauseHitRect,
    label: string,
    focused: boolean,
    worldTime: number,
  ): void {
    ctx.save();

    if (focused) {
      const pulse = 0.8 + 0.2 * Math.sin(worldTime * 4.5);
      ctx.shadowColor = `rgba(239, 68, 68, ${(0.56 * pulse).toFixed(2)})`;
      ctx.shadowBlur = 22;
    } else {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
      ctx.shadowBlur = 10;
    }

    const grad = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
    if (focused) {
      grad.addColorStop(0, '#ef4444');
      grad.addColorStop(0.5, '#dc2626');
      grad.addColorStop(1, '#b91c1c');
    } else {
      grad.addColorStop(0, '#dc2626');
      grad.addColorStop(1, '#7f1d1d');
    }

    fillRoundedRect(
      ctx,
      rect.x,
      rect.y,
      rect.w,
      rect.h,
      12,
      grad,
      focused ? '#fef08a' : 'rgba(253, 224, 71, 0.5)',
      focused ? 2 : 1.2,
    );
    drawGildedFrame(ctx, rect.x, rect.y, rect.w, rect.h, 'button', focused ? '#fef08a' : undefined);

    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';

    const midY = rect.y + rect.h / 2;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';

    ctx.font = `700 ${rect.h < 40 ? 13 : 15}px ${FONT_FAMILY}`;
    ctx.fillStyle = '#fef08a';
    ctx.fillText('▶', rect.x + 34, midY + 0.5);

    ctx.font = `800 ${rect.h < 40 ? 15.5 : 17}px ${FONT_FAMILY}`;
    ctx.fillStyle = '#fffbeb';
    ctx.fillText(label, rect.x + rect.w / 2 + 8, midY);

    ctx.restore();
  }

  private renderSecondaryButton(
    ctx: CanvasRenderingContext2D,
    rect: PauseHitRect,
    label: string,
    focused: boolean,
  ): void {
    ctx.save();

    if (focused) {
      ctx.shadowColor = 'rgba(56, 189, 248, 0.35)';
      ctx.shadowBlur = 16;
    } else {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
      ctx.shadowBlur = 8;
    }

    const fill = focused ? 'rgba(30, 48, 78, 0.94)' : 'rgba(15, 23, 42, 0.88)';
    const stroke = focused ? 'rgba(125, 211, 252, 0.9)' : 'rgba(148, 163, 184, 0.34)';

    fillRoundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 12, fill, stroke, focused ? 2 : 1.2);
    drawGildedFrame(ctx, rect.x, rect.y, rect.w, rect.h, 'button', focused ? '#7dd3fc' : undefined);

    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';

    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.font = `700 ${rect.h < 40 ? 14.5 : 16}px ${FONT_FAMILY}`;
    ctx.fillStyle = focused ? '#f0f9ff' : '#e2e8f0';
    ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2);

    ctx.restore();
  }

  private renderDangerButton(
    ctx: CanvasRenderingContext2D,
    rect: PauseHitRect,
    label: string,
    focused: boolean,
  ): void {
    ctx.save();

    if (focused) {
      ctx.shadowColor = 'rgba(244, 63, 94, 0.35)';
      ctx.shadowBlur = 16;
    } else {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
      ctx.shadowBlur = 8;
    }

    const fill = focused ? 'rgba(76, 22, 36, 0.94)' : 'rgba(34, 18, 28, 0.88)';
    const stroke = focused ? 'rgba(251, 113, 133, 0.88)' : 'rgba(244, 63, 94, 0.34)';

    fillRoundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 12, fill, stroke, focused ? 2 : 1.2);
    drawGildedFrame(ctx, rect.x, rect.y, rect.w, rect.h, 'button', focused ? '#fda4af' : '#be4459');

    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';

    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.font = `700 ${rect.h < 40 ? 14.5 : 16}px ${FONT_FAMILY}`;
    ctx.fillStyle = focused ? '#fff1f2' : '#f1d5db';
    ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2);

    ctx.restore();
  }
}
