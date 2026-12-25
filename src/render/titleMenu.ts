import {
  drawGildedFrame,
  drawFestiveLightsGarland,
  drawFestiveSnowfall,
  drawSantaHat,
  drawSnowCapStrip,
} from './christmasTheme';
import {
  getControlsHitRects,
  getControlsPanelLayout,
  renderControlsPanel,
} from './controlsPanel';
import {
  type SettingsChange,
  type SettingsControlId,
  type SettingsHitRect,
  type SettingsMenuState,
  computeVolumeFromBarClick,
  cycleSettingsTouchMode,
  getSettingsControlRects,
  getSettingsPanelLayout,
  renderSettingsPanel,
  stepVolume,
} from './settingsPanel';

export type TitleScreenView = 'main' | 'leaderboard' | 'settings' | 'controls';
export type TitleMenuAction =
  | 'none'
  | 'start'
  | 'open_coop'
  | 'open_leaderboard'
  | 'open_controls'
  | 'open_settings'
  | 'open_auth'
  | 'logout'
  | 'refresh_leaderboard'
  | 'back';

export interface TitleMenuActionResult {
  action: TitleMenuAction;
  sound?: 'confirm' | 'switch';
  settingsChange?: SettingsChange;
}

export type TitleButtonId =
  | 'start'
  | 'coop'
  | 'leaderboard'
  | 'controls'
  | 'settings'
  | 'auth'
  | 'refresh'
  | 'back'
  | 'lb_prev'
  | 'lb_next'
  | SettingsControlId;

export interface TitleHitRect {
  id: TitleButtonId;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TitleUserStatus {
  authenticated: boolean;
  username: string | null;
  bestScore: number;
}

export interface TitleLeaderboardRow {
  rank: number;
  username: string;
  bestScore: number;
  bestArena: number;
  bestOutcome: string;
}

export interface TitleLeaderboardState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  entries: TitleLeaderboardRow[];
  errorMessage?: string;
}

interface PanelLayout {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface DecorativeParticle {
  baseX: number;
  baseY: number;
  radius: number;
  speedY: number;
  driftAmp: number;
  driftFreq: number;
  phase: number;
  color: string;
  alpha: number;
}

const DEFAULT_VIEW_W = 960;
const DEFAULT_VIEW_H = 540;
const FONT_FAMILY = '"Inter", "Segoe UI", system-ui, sans-serif';
const MAIN_MENU_COUNT = 5;
const SETTINGS_ROW_COUNT = 4;
const SETTINGS_Y_OFFSET = 16;
const LEADERBOARD_MAX_ENTRIES = 50;

const PARTICLES: readonly DecorativeParticle[] = Array.from({ length: 22 }, (_, i) => {
  const s = (i * 0.61803398875) % 1;
  const t = ((i + 5) * 0.38196601125) % 1;
  const warm = i % 3 !== 0;
  return {
    baseX: 0.05 + s * 0.9,
    baseY: t,
    radius: 1.5 + (i % 4) * 0.95,
    speedY: 0.012 + (i % 5) * 0.0045,
    driftAmp: 10 + (i % 4) * 7,
    driftFreq: 0.45 + (i % 3) * 0.25,
    phase: i * 1.17,
    color: warm ? '#fbbf24' : '#38bdf8',
    alpha: 0.16 + (i % 4) * 0.07,
  };
});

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

function containsPoint(rect: TitleHitRect, x: number, y: number): boolean {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

function isSettingsControlId(id: TitleButtonId | null): id is SettingsControlId {
  return (
    id === 'vol_down' ||
    id === 'vol_bar' ||
    id === 'vol_up' ||
    id === 'touch_toggle' ||
    id === 'auto_aim_toggle' ||
    id === 'back'
  );
}

export function getLeaderboardPageSize(viewH: number): number {
  return viewH < 400 ? 6 : 10;
}

export function getLeaderboardTotalPages(totalEntries: number, pageSize: number): number {
  return Math.max(1, Math.ceil(Math.max(0, totalEntries) / Math.max(1, pageSize)));
}

function getLeaderboardPanelLayout(viewW: number, viewH: number): PanelLayout {
  const w = Math.min(620, Math.max(300, viewW - 48));
  const h = Math.min(460, Math.max(280, viewH - 64));
  const x = Math.floor((viewW - w) / 2);
  const y = Math.floor(Math.max(18, (viewH - h) / 2));
  return { x, y, w, h };
}

export function getTitleHitRects(
  view: TitleScreenView,
  viewW: number,
  viewH: number,
): TitleHitRect[] {
  if (view === 'settings') {
    return getSettingsControlRects(viewW, viewH, SETTINGS_Y_OFFSET);
  }

  if (view === 'controls') {
    return getControlsHitRects(viewW, viewH, SETTINGS_Y_OFFSET);
  }

  if (view === 'leaderboard') {
    const panel = getLeaderboardPanelLayout(viewW, viewH);
    const innerW = panel.w - 44;
    const gap = panel.w < 380 ? 8 : 10;
    const btnH = viewH < 400 ? 34 : 38;
    const navW = panel.w < 420 ? 44 : 58;
    const actionW = Math.min(160, Math.floor((innerW - navW * 2 - gap * 3) / 2));
    const totalW = navW * 2 + actionW * 2 + gap * 3;
    const startX = Math.floor(panel.x + (panel.w - totalW) / 2);
    const btnY = Math.floor(panel.y + panel.h - btnH - (viewH < 400 ? 24 : 28));
    const prevX = startX;
    const refreshX = prevX + navW + gap;
    const backX = refreshX + actionW + gap;
    const nextX = backX + actionW + gap;
    return [
      { id: 'refresh', x: refreshX, y: btnY, w: actionW, h: btnH },
      { id: 'back', x: backX, y: btnY, w: actionW, h: btnH },
      { id: 'lb_prev', x: prevX, y: btnY, w: navW, h: btnH },
      { id: 'lb_next', x: nextX, y: btnY, w: navW, h: btnH },
    ];
  }

  const btnW = Math.min(320, Math.max(200, viewW - 48));
  const btnH = viewH < 400 ? 30 : 40;
  const gap = viewH < 400 ? 5 : 8;
  const groupH = btnH * MAIN_MENU_COUNT + gap * (MAIN_MENU_COUNT - 1);
  const btnX = Math.floor((viewW - btnW) / 2);
  const minStartY = viewH < 400 ? 110 : viewH * 0.34;
  const bottomReserve = viewH < 400 ? 34 : 72;
  const startY = Math.round(
    Math.max(minStartY, Math.min(viewH * 0.41, viewH - groupH - bottomReserve)),
  );

  const authBtnW = 104;
  const authBtnH = 30;
  const authBtnX = viewW - 18 - authBtnW;
  const authBtnY = 18;

  return [
    { id: 'start', x: btnX, y: startY, w: btnW, h: btnH },
    { id: 'coop', x: btnX, y: startY + btnH + gap, w: btnW, h: btnH },
    { id: 'leaderboard', x: btnX, y: startY + (btnH + gap) * 2, w: btnW, h: btnH },
    { id: 'controls', x: btnX, y: startY + (btnH + gap) * 3, w: btnW, h: btnH },
    { id: 'settings', x: btnX, y: startY + (btnH + gap) * 4, w: btnW, h: btnH },
    { id: 'auth', x: authBtnX, y: authBtnY, w: authBtnW, h: authBtnH },
  ];
}

export class TitleMenuController {
  public view: TitleScreenView = 'main';
  public selectedIndex = 0;
  public settingsRowIndex = 0;
  public hoveredButtonId: TitleButtonId | null = null;
  public userAuthenticated = false;
  public leaderboardPage = 0;

  private lastViewW = DEFAULT_VIEW_W;
  private lastViewH = DEFAULT_VIEW_H;
  private lastLeaderboardTotal = 0;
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
    this.leaderboardPage = 0;
  }

  public updateHover(x: number, y: number, viewW?: number, viewH?: number): boolean {
    const w = viewW ?? this.lastViewW;
    const h = viewH ?? this.lastViewH;
    const rects = getTitleHitRects(this.view, w, h);

    for (let i = 0; i < rects.length; i += 1) {
      const rect = rects[i];
      if (containsPoint(rect, x, y)) {
        this.hoveredButtonId = rect.id;
        if (this.view === 'main') {
          if (rect.id === 'start') {
            this.selectedIndex = 0;
          } else if (rect.id === 'coop') {
            this.selectedIndex = 1;
          } else if (rect.id === 'leaderboard') {
            this.selectedIndex = 2;
          } else if (rect.id === 'controls') {
            this.selectedIndex = 3;
          } else if (rect.id === 'settings') {
            this.selectedIndex = 4;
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
  ): TitleMenuActionResult {
    const w = viewW ?? this.lastViewW;
    const h = viewH ?? this.lastViewH;
    const rects = getTitleHitRects(this.view, w, h);

    for (let i = 0; i < rects.length; i += 1) {
      const rect = rects[i];
      if (!containsPoint(rect, x, y)) {
        continue;
      }

      if (this.view === 'main') {
        if (rect.id === 'start') {
          this.selectedIndex = 0;
          return { action: 'start', sound: 'confirm' };
        }
        if (rect.id === 'coop') {
          this.selectedIndex = 1;
          this.hoveredButtonId = null;
          return { action: 'open_coop', sound: 'confirm' };
        }
        if (rect.id === 'leaderboard') {
          this.selectedIndex = 2;
          this.leaderboardPage = 0;
          this.view = 'leaderboard';
          this.hoveredButtonId = null;
          return { action: 'open_leaderboard', sound: 'switch' };
        }
        if (rect.id === 'controls') {
          this.selectedIndex = 3;
          this.view = 'controls';
          this.hoveredButtonId = null;
          return { action: 'open_controls', sound: 'switch' };
        }
        if (rect.id === 'settings') {
          this.selectedIndex = 4;
          this.settingsRowIndex = 0;
          this.view = 'settings';
          this.hoveredButtonId = null;
          return { action: 'open_settings', sound: 'switch' };
        }
        if (rect.id === 'auth') {
          this.hoveredButtonId = null;
          return {
            action: this.userAuthenticated ? 'logout' : 'open_auth',
            sound: 'switch',
          };
        }
      } else if (this.view === 'leaderboard') {
        const totalPages = getLeaderboardTotalPages(
          Math.min(LEADERBOARD_MAX_ENTRIES, this.lastLeaderboardTotal),
          getLeaderboardPageSize(h),
        );
        if (rect.id === 'lb_prev') {
          this.leaderboardPage = Math.max(0, this.leaderboardPage - 1);
          return { action: 'none', sound: 'switch' };
        }
        if (rect.id === 'lb_next') {
          this.leaderboardPage = Math.min(totalPages - 1, this.leaderboardPage + 1);
          return { action: 'none', sound: 'switch' };
        }
        if (rect.id === 'refresh') {
          this.leaderboardPage = 0;
          return { action: 'refresh_leaderboard', sound: 'switch' };
        }
        if (rect.id === 'back') {
          this.view = 'main';
          this.selectedIndex = 2;
          this.hoveredButtonId = null;
          return { action: 'back', sound: 'switch' };
        }
      } else if (this.view === 'controls') {
        if (rect.id === 'back') {
          this.view = 'main';
          this.selectedIndex = 3;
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
          this.selectedIndex = 4;
          this.hoveredButtonId = null;
          return { action: 'back', sound: 'switch' };
        }
      }
    }

    return { action: 'none' };
  }

  public handleKey(code: string): TitleMenuActionResult {
    if (this.view === 'main') {
      switch (code) {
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
            return { action: 'start', sound: 'confirm' };
          }
          if (this.selectedIndex === 1) {
            this.hoveredButtonId = null;
            return { action: 'open_coop', sound: 'confirm' };
          }
          if (this.selectedIndex === 2) {
            this.leaderboardPage = 0;
            this.view = 'leaderboard';
            this.hoveredButtonId = null;
            return { action: 'open_leaderboard', sound: 'switch' };
          }
          if (this.selectedIndex === 3) {
            this.view = 'controls';
            this.hoveredButtonId = null;
            return { action: 'open_controls', sound: 'switch' };
          }
          this.settingsRowIndex = 0;
          this.view = 'settings';
          this.hoveredButtonId = null;
          return { action: 'open_settings', sound: 'switch' };

        default:
          return { action: 'none' };
      }
    }

    if (this.view === 'leaderboard') {
      const totalPages = getLeaderboardTotalPages(
        Math.min(LEADERBOARD_MAX_ENTRIES, this.lastLeaderboardTotal),
        getLeaderboardPageSize(this.lastViewH),
      );
      switch (code) {
        case 'ArrowLeft':
        case 'KeyA':
          if (this.leaderboardPage > 0) {
            this.leaderboardPage -= 1;
            return { action: 'none', sound: 'switch' };
          }
          return { action: 'none' };

        case 'ArrowRight':
        case 'KeyD':
          if (this.leaderboardPage < totalPages - 1) {
            this.leaderboardPage += 1;
            return { action: 'none', sound: 'switch' };
          }
          return { action: 'none' };

        case 'KeyR':
          this.leaderboardPage = 0;
          return { action: 'refresh_leaderboard', sound: 'switch' };

        case 'Escape':
        case 'Backspace':
        case 'Enter':
        case 'Space':
          this.view = 'main';
          this.selectedIndex = 2;
          this.hoveredButtonId = null;
          return { action: 'back', sound: 'switch' };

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
          this.selectedIndex = 3;
          this.hoveredButtonId = null;
          return { action: 'back', sound: 'switch' };

        default:
          return { action: 'none' };
      }
    }

    // Settings view keyboard handling
    switch (code) {
      case 'Escape':
      case 'Backspace':
        this.view = 'main';
        this.selectedIndex = 4;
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
          this.selectedIndex = 4;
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
    userStatus?: TitleUserStatus,
    leaderboardState?: TitleLeaderboardState,
    settings?: SettingsMenuState,
  ): void {
    this.lastViewW = viewW;
    this.lastViewH = viewH;

    if (settings) {
      this.setSettingsState(settings);
    }

    const safeUser: TitleUserStatus = userStatus ?? {
      authenticated: false,
      username: null,
      bestScore: 0,
    };
    this.userAuthenticated = safeUser.authenticated;

    const safeBoard: TitleLeaderboardState = leaderboardState ?? {
      status: 'idle',
      entries: [],
    };

    const rects = getTitleHitRects(this.view, viewW, viewH);

    ctx.save();
    this.renderAtmosphere(ctx, viewW, viewH, worldTime);

    if (this.view === 'main') {
      this.renderMainView(ctx, viewW, viewH, worldTime, rects, safeUser);
    } else if (this.view === 'leaderboard') {
      this.renderLeaderboardView(ctx, viewW, viewH, rects, safeUser, safeBoard);
    } else if (this.view === 'controls') {
      this.renderControlsView(ctx, viewW, viewH, worldTime);
    } else {
      this.renderSettingsView(ctx, viewW, viewH, worldTime);
    }

    ctx.restore();
  }

  private renderAtmosphere(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    worldTime: number,
  ): void {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, viewH);
    bgGrad.addColorStop(0, 'rgba(6, 14, 28, 0.80)');
    bgGrad.addColorStop(0.48, 'rgba(10, 22, 36, 0.64)');
    bgGrad.addColorStop(1, 'rgba(6, 12, 22, 0.88)');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, viewW, viewH);

    const pulse = 0.92 + Math.sin(worldTime * 1.4) * 0.08;
    const glowRadius = Math.max(viewW, viewH) * 0.44 * pulse;
    const centerGlow = ctx.createRadialGradient(
      viewW * 0.5,
      viewH * 0.34,
      0,
      viewW * 0.5,
      viewH * 0.34,
      glowRadius,
    );
    centerGlow.addColorStop(0, 'rgba(220, 38, 38, 0.22)');
    centerGlow.addColorStop(0.42, 'rgba(245, 158, 11, 0.14)');
    centerGlow.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = centerGlow;
    ctx.fillRect(0, 0, viewW, viewH);

    // Subtle winter holiday snowfall
    drawFestiveSnowfall(ctx, viewW, viewH, worldTime, 46);

    // Subtle warm festive twinkling sparks
    for (let i = 0; i < PARTICLES.length; i += 1) {
      const p = PARTICLES[i];
      const yNorm = (p.baseY - worldTime * p.speedY) % 1;
      const wrappedY = yNorm < 0 ? yNorm + 1 : yNorm;
      const px = p.baseX * viewW + Math.sin(worldTime * p.driftFreq + p.phase) * p.driftAmp;
      const py = wrappedY * viewH;
      const twinkle = 0.65 + 0.35 * Math.sin(worldTime * 2.1 + p.phase * 1.7);

      ctx.save();
      ctx.globalAlpha = p.alpha * 0.7 * twinkle;
      ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#ef4444';
      ctx.beginPath();
      ctx.arc(px, py, p.radius * 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Twinkling Christmas lights garland draped along top of screen
    drawFestiveLightsGarland(
      ctx,
      18,
      12,
      viewW - 18,
      12,
      Math.max(10, Math.floor(viewW / 44)),
      worldTime,
      { sag: 12 },
    );
  }

  private renderLogo(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    logoY: number,
    fontSize: number,
    worldTime: number,
    showSubtitle: boolean,
  ): void {
    const floatOffset = Math.sin(worldTime * 1.8) * 3;
    const centerX = viewW / 2;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = `900 ${fontSize}px ${FONT_FAMILY}`;
    ctx.shadowColor = 'rgba(245, 158, 11, 0.52)';
    ctx.shadowBlur = 26;

    const logoGrad = ctx.createLinearGradient(0, logoY - fontSize * 0.5, 0, logoY + fontSize * 0.5);
    logoGrad.addColorStop(0, '#ffffff');
    logoGrad.addColorStop(0.5, '#fde68a');
    logoGrad.addColorStop(1, '#f59e0b');
    ctx.fillStyle = logoGrad;
    ctx.fillText('GOOP', centerX, logoY + floatOffset);

    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';

    // Festive Santa hat perched jauntily over the top-left of GOOP logo
    drawSantaHat(ctx, {
      x: centerX - fontSize * 0.92,
      y: logoY - fontSize * 0.34 + floatOffset,
      width: fontSize * 0.72,
      height: fontSize * 0.56,
      tilt: -0.24,
      droop: Math.sin(worldTime * 2.4) * 3,
      withHolly: true,
    });

    if (showSubtitle) {
      const ruleHalfW = Math.min(130, viewW * 0.22);
      const ruleY = logoY + fontSize * 0.56 + floatOffset * 0.4;
      const ruleGrad = ctx.createLinearGradient(
        centerX - ruleHalfW,
        ruleY,
        centerX + ruleHalfW,
        ruleY,
      );
      ruleGrad.addColorStop(0, 'rgba(239, 68, 68, 0)');
      ruleGrad.addColorStop(0.5, 'rgba(250, 204, 21, 0.78)');
      ruleGrad.addColorStop(1, 'rgba(34, 197, 94, 0)');
      ctx.fillStyle = ruleGrad;
      ctx.fillRect(centerX - ruleHalfW, ruleY, ruleHalfW * 2, 1.5);

      ctx.font = `500 ${viewW < 520 ? 11.5 : 14}px ${FONT_FAMILY}`;
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(
        'Edición Navidad · Sobrevive a las oleadas del Gloom',
        centerX,
        ruleY + (fontSize <= 44 ? 13 : 20),
      );
    }

    ctx.restore();
  }

  private renderMainView(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    worldTime: number,
    rects: TitleHitRect[],
    userStatus: TitleUserStatus,
  ): void {
    const startRect = rects[0];
    const coopRect = rects[1];
    const leaderboardRect = rects[2];
    const controlsRect = rects[3];
    const settingsRect = rects[4];
    const authRect = rects[5];
    const logoSize =
      viewH < 400
        ? 36
        : viewH < 440
          ? 46
          : Math.min(62, Math.max(50, Math.round(viewH * 0.115)));
    const logoY = Math.max(32, startRect.y - (viewH < 400 ? 58 : 96));

    this.renderLogo(ctx, viewW, logoY, logoSize, worldTime, true);

    // Top-right user badge + auth pill
    this.renderUserBadge(ctx, authRect, userStatus);

    const isStartFocused = this.selectedIndex === 0 || this.hoveredButtonId === 'start';
    const isCoopFocused = this.selectedIndex === 1 || this.hoveredButtonId === 'coop';
    const isBoardFocused = this.selectedIndex === 2 || this.hoveredButtonId === 'leaderboard';
    const isControlsFocused = this.selectedIndex === 3 || this.hoveredButtonId === 'controls';
    const isSettingsFocused = this.selectedIndex === 4 || this.hoveredButtonId === 'settings';

    this.renderPrimaryButton(ctx, startRect, 'Comenzar partida', isStartFocused, worldTime);
    this.renderCoopButton(ctx, coopRect, 'Cooperativo (1–4)', isCoopFocused, worldTime);
    this.renderSecondaryButton(ctx, leaderboardRect, 'Tabla de puntajes', isBoardFocused);
    this.renderSecondaryButton(ctx, controlsRect, 'Controles', isControlsFocused);
    this.renderSecondaryButton(ctx, settingsRect, 'Configuraciones', isSettingsFocused);

    // Controls reference strip
    const controlsText =
      'WASD Mover · Click/J Atacar · Click Der/K Disparo · Espacio Dash · Q/1/2 Arma · I/E Altar';
    const stripW = Math.min(viewW - 32, Math.max(300, controlsText.length * 6.3 + 36));
    const stripH = 26;
    const stripX = Math.floor((viewW - stripW) / 2);
    const stripY = viewH - 58;

    if (stripY > settingsRect.y + settingsRect.h + 8) {
      fillRoundedRect(
        ctx,
        stripX,
        stripY,
        stripW,
        stripH,
        13,
        'rgba(15, 23, 42, 0.72)',
        'rgba(148, 163, 184, 0.22)',
        1,
      );
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `500 ${viewW < 640 ? 9.5 : 10.5}px ${FONT_FAMILY}`;
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(controlsText, viewW / 2, stripY + stripH / 2);
    }

    // Bottom navigation hint
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `500 11px ${FONT_FAMILY}`;
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(
      '[↑/↓ o W/S] Seleccionar · [Enter / Espacio] Confirmar',
      viewW / 2,
      viewH - 20,
    );
  }

  private renderUserBadge(
    ctx: CanvasRenderingContext2D,
    authRect: TitleHitRect,
    userStatus: TitleUserStatus,
  ): void {
    const labelText =
      userStatus.authenticated && userStatus.username
        ? `${userStatus.username} · Récord ${userStatus.bestScore}`
        : userStatus.username
          ? `${userStatus.username} (sin sesión)`
          : 'Invitado';

    const badgePadX = 12;
    ctx.font = `600 11.5px ${FONT_FAMILY}`;
    const infoW = Math.min(240, Math.max(96, labelText.length * 6.8 + badgePadX * 2));
    const infoX = authRect.x - 8 - infoW;
    const infoY = authRect.y;

    fillRoundedRect(
      ctx,
      infoX,
      infoY,
      infoW,
      authRect.h,
      15,
      'rgba(15, 23, 42, 0.84)',
      userStatus.authenticated ? 'rgba(251, 191, 36, 0.5)' : 'rgba(148, 163, 184, 0.28)',
      1.2,
    );
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = userStatus.authenticated ? '#fde68a' : '#cbd5e1';
    ctx.fillText(labelText, infoX + infoW / 2, infoY + authRect.h / 2);

    const authHovered = this.hoveredButtonId === 'auth';
    fillRoundedRect(
      ctx,
      authRect.x,
      authRect.y,
      authRect.w,
      authRect.h,
      15,
      authHovered ? 'rgba(56, 189, 248, 0.22)' : 'rgba(30, 41, 59, 0.9)',
      authHovered ? 'rgba(125, 211, 252, 0.85)' : 'rgba(148, 163, 184, 0.35)',
      1.2,
    );
    ctx.font = `700 11.5px ${FONT_FAMILY}`;
    ctx.fillStyle = authHovered ? '#f0f9ff' : '#e2e8f0';
    ctx.fillText(
      userStatus.authenticated ? 'Salir' : 'Iniciar sesión',
      authRect.x + authRect.w / 2,
      authRect.y + authRect.h / 2,
    );
  }

  private renderLeaderboardView(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    rects: TitleHitRect[],
    userStatus: TitleUserStatus,
    board: TitleLeaderboardState,
  ): void {
    const panel = getLeaderboardPanelLayout(viewW, viewH);
    const refreshRect = rects.find((r) => r.id === 'refresh') ?? rects[0];
    const backRect = rects.find((r) => r.id === 'back') ?? rects[1];
    const prevRect = rects.find((r) => r.id === 'lb_prev') ?? rects[2];
    const nextRect = rects.find((r) => r.id === 'lb_next') ?? rects[3];

    const cappedEntries = board.entries.slice(0, LEADERBOARD_MAX_ENTRIES);
    this.lastLeaderboardTotal = cappedEntries.length;
    const pageSize = getLeaderboardPageSize(viewH);
    const totalPages = getLeaderboardTotalPages(cappedEntries.length, pageSize);
    this.leaderboardPage = Math.max(0, Math.min(totalPages - 1, this.leaderboardPage));
    const startIdx = this.leaderboardPage * pageSize;
    const pageEntries = cappedEntries.slice(startIdx, startIdx + pageSize);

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
      'rgba(248, 113, 113, 0.48)',
      1.5,
    );
    ctx.restore();

    drawGildedFrame(ctx, panel.x, panel.y, panel.w, panel.h, 'menu');

    drawSnowCapStrip(ctx, panel.x + 12, panel.y, panel.w - 24, 5, 5);
    drawFestiveLightsGarland(
      ctx,
      panel.x + 26,
      panel.y + 4,
      panel.x + panel.w - 26,
      panel.y + 4,
      Math.max(8, Math.floor(panel.w / 56)),
      0.8,
      { sag: 3, bulbRadius: 2.3 },
    );

    const compact = viewH < 400;
    const centerX = viewW / 2;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${compact ? 19 : 22}px ${FONT_FAMILY}`;
    ctx.fillStyle = '#fde68a';
    ctx.fillText('Tabla de puntajes', centerX, panel.y + (compact ? 22 : 28));

    ctx.font = `500 11.5px ${FONT_FAMILY}`;
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(
      `Top 50 · Pág. ${this.leaderboardPage + 1}/${totalPages}`,
      centerX,
      panel.y + (compact ? 40 : 46),
    );

    const innerX = panel.x + 22;
    const innerW = panel.w - 44;
    const headerY = panel.y + (compact ? 54 : 62);
    const headerH = compact ? 22 : 24;

    // Table header
    fillRoundedRect(ctx, innerX, headerY, innerW, headerH, 6, 'rgba(30, 41, 59, 0.85)');
    ctx.font = `700 11px ${FONT_FAMILY}`;
    ctx.fillStyle = '#cbd5e1';
    ctx.textAlign = 'left';
    ctx.fillText('#', innerX + 12, headerY + headerH / 2);
    ctx.fillText('Jugador', innerX + 54, headerY + headerH / 2);
    ctx.textAlign = 'right';
    ctx.fillText('Arena', innerX + innerW - 106, headerY + headerH / 2);
    ctx.fillText('Puntaje', innerX + innerW - 14, headerY + headerH / 2);

    const rowsTop = headerY + headerH + (compact ? 4 : 6);
    const rowsAreaBottom = refreshRect.y - (compact ? 8 : 10);
    const rowsAreaH = Math.max(60, rowsAreaBottom - rowsTop);

    ctx.textAlign = 'center';
    if (board.status === 'loading' || board.status === 'idle') {
      ctx.font = `600 14px ${FONT_FAMILY}`;
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('Cargando puntajes...', centerX, rowsTop + rowsAreaH / 2);
    } else if (board.status === 'error') {
      ctx.font = `600 13.5px ${FONT_FAMILY}`;
      ctx.fillStyle = '#fda4af';
      ctx.fillText(
        board.errorMessage ?? 'No se pudo cargar la tabla de puntajes.',
        centerX,
        rowsTop + rowsAreaH / 2,
      );
    } else if (cappedEntries.length === 0) {
      ctx.font = `600 13.5px ${FONT_FAMILY}`;
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(
        'Aún no hay puntajes registrados. ¡Sé el primero!',
        centerX,
        rowsTop + rowsAreaH / 2,
      );
    } else {
      const rowGap = rowsAreaH >= pageSize * 27 ? 3 : 2;
      const rowH = Math.max(
        16,
        Math.min(25, Math.floor((rowsAreaH - rowGap * Math.max(0, pageSize - 1)) / pageSize)),
      );
      const currentKey = userStatus.username ? userStatus.username.trim().toLowerCase() : '';

      for (let i = 0; i < pageEntries.length; i += 1) {
        const entry = pageEntries[i];
        const ry = rowsTop + i * (rowH + rowGap);
        const isCurrent = Boolean(currentKey && entry.username.trim().toLowerCase() === currentKey);

        fillRoundedRect(
          ctx,
          innerX,
          ry,
          innerW,
          rowH,
          5,
          isCurrent
            ? 'rgba(251, 191, 36, 0.2)'
            : i % 2 === 0
              ? 'rgba(15, 23, 42, 0.72)'
              : 'rgba(22, 31, 50, 0.62)',
          isCurrent ? 'rgba(251, 191, 36, 0.65)' : undefined,
          1,
        );

        const midY = ry + rowH / 2;
        ctx.textAlign = 'left';
        ctx.font = `800 11.5px ${FONT_FAMILY}`;
        ctx.fillStyle =
          entry.rank === 1
            ? '#facc15'
            : entry.rank === 2
              ? '#e2e8f0'
              : entry.rank === 3
                ? '#fb923c'
                : '#94a3b8';
        ctx.fillText(`${entry.rank}`, innerX + 12, midY);

        ctx.font = `${isCurrent ? 800 : 600} 12px ${FONT_FAMILY}`;
        ctx.fillStyle = isCurrent ? '#fef3c7' : '#f1f5f9';
        ctx.fillText(entry.username, innerX + 54, midY);

        ctx.textAlign = 'right';
        ctx.font = `600 11px ${FONT_FAMILY}`;
        ctx.fillStyle = entry.bestOutcome === 'victory' ? '#86efac' : '#94a3b8';
        const arenaLabel =
          entry.bestOutcome === 'victory' ? 'VICTORIA' : `Arena ${entry.bestArena}`;
        ctx.fillText(arenaLabel, innerX + innerW - 106, midY);

        ctx.font = `800 12px ${FONT_FAMILY}`;
        ctx.fillStyle = '#fde047';
        ctx.fillText(`${entry.bestScore}`, innerX + innerW - 14, midY);
      }
    }

    const prevDisabled = this.leaderboardPage <= 0;
    const nextDisabled = this.leaderboardPage >= totalPages - 1;

    this.renderSecondaryButton(
      ctx,
      prevRect,
      '◀',
      !prevDisabled && this.hoveredButtonId === 'lb_prev',
      prevDisabled,
    );
    this.renderSecondaryButton(
      ctx,
      refreshRect,
      'Actualizar',
      this.hoveredButtonId === 'refresh',
    );
    this.renderSecondaryButton(
      ctx,
      backRect,
      'Volver',
      this.hoveredButtonId === 'back',
    );
    this.renderSecondaryButton(
      ctx,
      nextRect,
      '▶',
      !nextDisabled && this.hoveredButtonId === 'lb_next',
      nextDisabled,
    );

    ctx.textAlign = 'center';
    ctx.font = `500 11px ${FONT_FAMILY}`;
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(
      '[←/→] Página · [R] Actualizar · [ESC / Enter] Volver',
      centerX,
      panel.y + panel.h - (compact ? 12 : 14),
    );
  }

  private renderControlsView(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    worldTime: number,
  ): void {
    const panel = getControlsPanelLayout(viewW, viewH, SETTINGS_Y_OFFSET);

    if (panel.y >= 88) {
      this.renderLogo(ctx, viewW, Math.max(44, panel.y * 0.5), 40, worldTime, false);
    }

    renderControlsPanel(
      ctx,
      viewW,
      viewH,
      this.hoveredButtonId === 'back',
      SETTINGS_Y_OFFSET,
    );
  }

  private renderSettingsView(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    worldTime: number,
  ): void {
    const panel = getSettingsPanelLayout(viewW, viewH, SETTINGS_Y_OFFSET);

    if (panel.y >= 92) {
      this.renderLogo(ctx, viewW, Math.max(46, panel.y * 0.5), 42, worldTime, false);
    }

    const hoveredControl = isSettingsControlId(this.hoveredButtonId) ? this.hoveredButtonId : null;
    renderSettingsPanel(
      ctx,
      viewW,
      viewH,
      this.lastSettings,
      this.settingsRowIndex,
      hoveredControl,
      SETTINGS_Y_OFFSET,
    );
  }

  private renderPrimaryButton(
    ctx: CanvasRenderingContext2D,
    rect: TitleHitRect,
    label: string,
    focused: boolean,
    worldTime: number,
  ): void {
    ctx.save();

    if (focused) {
      const pulse = 0.8 + 0.2 * Math.sin(worldTime * 4.5);
      ctx.shadowColor = `rgba(239, 68, 68, ${(0.58 * pulse).toFixed(2)})`;
      ctx.shadowBlur = 22;
    } else {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
      ctx.shadowBlur = 10;
    }

    const grad = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
    if (focused) {
      grad.addColorStop(0, '#ef4444');
      grad.addColorStop(0.5, '#dc2626');
      grad.addColorStop(1, '#991b1b');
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
      focused ? '#fef08a' : 'rgba(253, 224, 71, 0.55)',
      focused ? 2 : 1.2,
    );
    drawGildedFrame(ctx, rect.x, rect.y, rect.w, rect.h, 'button', focused ? '#fef08a' : undefined);

    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';

    const midY = rect.y + rect.h / 2;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';

    ctx.font = `700 ${rect.h <= 32 ? 13 : 16}px ${FONT_FAMILY}`;
    ctx.fillStyle = '#fef08a';
    ctx.fillText('▶', rect.x + 34, midY + 0.5);

    ctx.font = `800 ${rect.h <= 32 ? 15 : 17}px ${FONT_FAMILY}`;
    ctx.fillStyle = '#fffbeb';
    ctx.fillText(label, rect.x + rect.w / 2 + 8, midY);

    ctx.restore();
  }

  private renderCoopButton(
    ctx: CanvasRenderingContext2D,
    rect: TitleHitRect,
    label: string,
    focused: boolean,
    worldTime: number,
  ): void {
    ctx.save();

    if (focused) {
      const pulse = 0.8 + 0.2 * Math.sin(worldTime * 4.2);
      ctx.shadowColor = `rgba(34, 197, 94, ${(0.5 * pulse).toFixed(2)})`;
      ctx.shadowBlur = 18;
    } else {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.32)';
      ctx.shadowBlur = 9;
    }

    const grad = ctx.createLinearGradient(rect.x, rect.y, rect.x + rect.w, rect.y + rect.h);
    if (focused) {
      grad.addColorStop(0, '#16a34a');
      grad.addColorStop(0.55, '#15803d');
      grad.addColorStop(1, '#166534');
    } else {
      grad.addColorStop(0, 'rgba(20, 83, 45, 0.94)');
      grad.addColorStop(1, 'rgba(22, 101, 52, 0.94)');
    }

    const stroke = focused ? '#fde047' : 'rgba(187, 247, 208, 0.62)';
    fillRoundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 12, grad, stroke, focused ? 2 : 1.3);
    drawGildedFrame(ctx, rect.x, rect.y, rect.w, rect.h, 'button', focused ? '#fef08a' : '#86efac');

    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';

    const midY = rect.y + rect.h / 2;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';

    ctx.font = `700 ${rect.h <= 32 ? 12.5 : 15}px ${FONT_FAMILY}`;
    ctx.fillStyle = focused ? '#fef08a' : '#86efac';
    ctx.fillText('◈', rect.x + 34, midY + 0.5);

    ctx.font = `800 ${rect.h <= 32 ? 14 : rect.h < 40 ? 15 : 16}px ${FONT_FAMILY}`;
    ctx.fillStyle = focused ? '#f0fdf4' : '#dcfce7';
    ctx.fillText(label, rect.x + rect.w / 2 + 6, midY);

    ctx.restore();
  }

  private renderSecondaryButton(
    ctx: CanvasRenderingContext2D,
    rect: TitleHitRect,
    label: string,
    focused: boolean,
    disabled = false,
  ): void {
    ctx.save();

    if (disabled) {
      ctx.globalAlpha = 0.42;
    }

    if (focused && !disabled) {
      ctx.shadowColor = 'rgba(56, 189, 248, 0.35)';
      ctx.shadowBlur = 16;
    } else {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
      ctx.shadowBlur = 8;
    }

    const fill = focused && !disabled ? 'rgba(30, 48, 78, 0.94)' : 'rgba(15, 23, 42, 0.88)';
    const stroke = focused && !disabled ? 'rgba(125, 211, 252, 0.9)' : 'rgba(148, 163, 184, 0.34)';

    fillRoundedRect(
      ctx,
      rect.x,
      rect.y,
      rect.w,
      rect.h,
      12,
      fill,
      stroke,
      focused && !disabled ? 2 : 1.2,
    );
    drawGildedFrame(
      ctx,
      rect.x,
      rect.y,
      rect.w,
      rect.h,
      'button',
      focused && !disabled ? '#7dd3fc' : 'rgba(203, 213, 225, 0.42)',
    );

    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';

    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.font = `700 ${rect.h <= 36 ? 13.5 : 15.5}px ${FONT_FAMILY}`;
    ctx.fillStyle = focused && !disabled ? '#f0f9ff' : '#e2e8f0';
    ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2);

    ctx.restore();
  }
}
