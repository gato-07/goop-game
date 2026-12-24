export type TitleScreenView = 'main' | 'leaderboard' | 'settings';
export type TitleMenuAction =
  | 'none'
  | 'start'
  | 'open_coop'
  | 'open_leaderboard'
  | 'open_settings'
  | 'open_auth'
  | 'logout'
  | 'refresh_leaderboard'
  | 'back';

export interface TitleMenuActionResult {
  action: TitleMenuAction;
  sound?: 'confirm' | 'switch';
}

export type TitleButtonId =
  | 'start'
  | 'coop'
  | 'leaderboard'
  | 'settings'
  | 'auth'
  | 'refresh'
  | 'back';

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
const MAIN_MENU_COUNT = 4;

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

function getSettingsPanelLayout(viewW: number, viewH: number): PanelLayout {
  const w = Math.min(460, Math.max(260, viewW - 40));
  const h = Math.min(288, Math.max(210, viewH - 120));
  const x = Math.floor((viewW - w) / 2);
  const y = Math.floor(Math.max(24, Math.min((viewH - h) / 2 + 18, viewH - h - 24)));
  return { x, y, w, h };
}

function getLeaderboardPanelLayout(viewW: number, viewH: number): PanelLayout {
  const w = Math.min(620, Math.max(300, viewW - 48));
  const h = Math.min(410, Math.max(280, viewH - 96));
  const x = Math.floor((viewW - w) / 2);
  const y = Math.floor(Math.max(26, (viewH - h) / 2 + 10));
  return { x, y, w, h };
}

export function getTitleHitRects(
  view: TitleScreenView,
  viewW: number,
  viewH: number,
): TitleHitRect[] {
  if (view === 'settings') {
    const panel = getSettingsPanelLayout(viewW, viewH);
    const btnW = Math.min(240, Math.max(160, panel.w - 56));
    const btnH = viewH < 400 ? 42 : 48;
    const btnX = Math.floor((viewW - btnW) / 2);
    const btnY = Math.floor(panel.y + panel.h - btnH - 40);
    return [{ id: 'back', x: btnX, y: btnY, w: btnW, h: btnH }];
  }

  if (view === 'leaderboard') {
    const panel = getLeaderboardPanelLayout(viewW, viewH);
    const gap = 14;
    const btnH = viewH < 400 ? 38 : 44;
    const btnW = Math.min(180, Math.floor((panel.w - 56 - gap) / 2));
    const totalW = btnW * 2 + gap;
    const startX = Math.floor((viewW - totalW) / 2);
    const btnY = Math.floor(panel.y + panel.h - btnH - 34);
    return [
      { id: 'refresh', x: startX, y: btnY, w: btnW, h: btnH },
      { id: 'back', x: startX + btnW + gap, y: btnY, w: btnW, h: btnH },
    ];
  }

  const btnW = Math.min(320, Math.max(200, viewW - 48));
  const btnH = viewH < 400 ? 36 : 44;
  const gap = viewH < 400 ? 7 : 10;
  const groupH = btnH * MAIN_MENU_COUNT + gap * (MAIN_MENU_COUNT - 1);
  const btnX = Math.floor((viewW - btnW) / 2);
  const minStartY = viewH < 400 ? 110 : viewH * 0.34;
  const bottomReserve = viewH < 400 ? 38 : 72;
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
    { id: 'settings', x: btnX, y: startY + (btnH + gap) * 3, w: btnW, h: btnH },
    { id: 'auth', x: authBtnX, y: authBtnY, w: authBtnW, h: authBtnH },
  ];
}

export class TitleMenuController {
  public view: TitleScreenView = 'main';
  public selectedIndex = 0;
  public hoveredButtonId: TitleButtonId | null = null;
  public userAuthenticated = false;

  private lastViewW = DEFAULT_VIEW_W;
  private lastViewH = DEFAULT_VIEW_H;

  public reset(): void {
    this.view = 'main';
    this.selectedIndex = 0;
    this.hoveredButtonId = null;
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
          } else if (rect.id === 'settings') {
            this.selectedIndex = 3;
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
          this.view = 'leaderboard';
          this.hoveredButtonId = null;
          return { action: 'open_leaderboard', sound: 'switch' };
        }
        if (rect.id === 'settings') {
          this.selectedIndex = 3;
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
        if (rect.id === 'refresh') {
          return { action: 'refresh_leaderboard', sound: 'switch' };
        }
        if (rect.id === 'back') {
          this.view = 'main';
          this.selectedIndex = 2;
          this.hoveredButtonId = null;
          return { action: 'back', sound: 'switch' };
        }
      } else if (rect.id === 'back') {
        this.view = 'main';
        this.selectedIndex = 3;
        this.hoveredButtonId = null;
        return { action: 'back', sound: 'switch' };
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
            this.view = 'leaderboard';
            this.hoveredButtonId = null;
            return { action: 'open_leaderboard', sound: 'switch' };
          }
          this.view = 'settings';
          this.hoveredButtonId = null;
          return { action: 'open_settings', sound: 'switch' };

        default:
          return { action: 'none' };
      }
    }

    switch (code) {
      case 'Escape':
      case 'Backspace':
      case 'Enter':
      case 'Space': {
        const restoreIdx = this.view === 'leaderboard' ? 2 : 3;
        this.view = 'main';
        this.selectedIndex = restoreIdx;
        this.hoveredButtonId = null;
        return { action: 'back', sound: 'switch' };
      }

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
  ): void {
    this.lastViewW = viewW;
    this.lastViewH = viewH;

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
    } else {
      this.renderSettingsView(ctx, viewW, viewH, worldTime, rects);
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
    bgGrad.addColorStop(0, 'rgba(6, 10, 22, 0.78)');
    bgGrad.addColorStop(0.48, 'rgba(9, 14, 28, 0.62)');
    bgGrad.addColorStop(1, 'rgba(5, 8, 18, 0.86)');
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
    centerGlow.addColorStop(0, 'rgba(245, 158, 11, 0.22)');
    centerGlow.addColorStop(0.45, 'rgba(217, 119, 6, 0.09)');
    centerGlow.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = centerGlow;
    ctx.fillRect(0, 0, viewW, viewH);

    for (let i = 0; i < PARTICLES.length; i += 1) {
      const p = PARTICLES[i];
      const yNorm = (p.baseY - worldTime * p.speedY) % 1;
      const wrappedY = yNorm < 0 ? yNorm + 1 : yNorm;
      const px = p.baseX * viewW + Math.sin(worldTime * p.driftFreq + p.phase) * p.driftAmp;
      const py = wrappedY * viewH;
      const twinkle = 0.65 + 0.35 * Math.sin(worldTime * 2.1 + p.phase * 1.7);

      ctx.save();
      ctx.globalAlpha = p.alpha * twinkle;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(px, py, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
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
    logoGrad.addColorStop(0, '#fef3c7');
    logoGrad.addColorStop(0.55, '#fbbf24');
    logoGrad.addColorStop(1, '#d97706');
    ctx.fillStyle = logoGrad;
    ctx.fillText('GOOP', centerX, logoY + floatOffset);

    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';

    if (showSubtitle) {
      const ruleHalfW = Math.min(130, viewW * 0.22);
      const ruleY = logoY + fontSize * 0.56 + floatOffset * 0.4;
      const ruleGrad = ctx.createLinearGradient(centerX - ruleHalfW, ruleY, centerX + ruleHalfW, ruleY);
      ruleGrad.addColorStop(0, 'rgba(251, 191, 36, 0)');
      ruleGrad.addColorStop(0.5, 'rgba(251, 191, 36, 0.65)');
      ruleGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = ruleGrad;
      ctx.fillRect(centerX - ruleHalfW, ruleY, ruleHalfW * 2, 1.5);

      ctx.font = `500 ${viewW < 520 ? 12 : 14}px ${FONT_FAMILY}`;
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(
        'Acción Cenital · Sobrevive a las oleadas del Gloom',
        centerX,
        ruleY + (fontSize <= 44 ? 14 : 20),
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
    const settingsRect = rects[3];
    const authRect = rects[4];
    const logoSize = viewH < 400 ? 40 : viewH < 440 ? 48 : Math.min(70, Math.max(52, Math.round(viewH * 0.13)));
    const logoY = Math.max(36, startRect.y - (viewH < 400 ? 54 : 98));

    this.renderLogo(ctx, viewW, logoY, logoSize, worldTime, true);

    // Top-right user badge + auth pill
    this.renderUserBadge(ctx, authRect, userStatus);

    const isStartFocused = this.selectedIndex === 0 || this.hoveredButtonId === 'start';
    const isCoopFocused = this.selectedIndex === 1 || this.hoveredButtonId === 'coop';
    const isBoardFocused = this.selectedIndex === 2 || this.hoveredButtonId === 'leaderboard';
    const isSettingsFocused = this.selectedIndex === 3 || this.hoveredButtonId === 'settings';

    this.renderPrimaryButton(ctx, startRect, 'Comenzar partida', isStartFocused, worldTime);
    this.renderCoopButton(ctx, coopRect, 'Cooperativo (1–4)', isCoopFocused, worldTime);
    this.renderSecondaryButton(ctx, leaderboardRect, 'Tabla de puntajes', isBoardFocused);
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
    const refreshRect = rects[0];
    const backRect = rects[1];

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
      'rgba(12, 18, 34, 0.95)',
      'rgba(251, 191, 36, 0.38)',
      1.5,
    );
    ctx.restore();

    const centerX = viewW / 2;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 22px ${FONT_FAMILY}`;
    ctx.fillStyle = '#fde68a';
    ctx.fillText('Tabla de puntajes', centerX, panel.y + 32);

    ctx.font = `500 11.5px ${FONT_FAMILY}`;
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('Mejor puntaje registrado por jugador', centerX, panel.y + 52);

    const innerX = panel.x + 22;
    const innerW = panel.w - 44;
    const headerY = panel.y + 72;
    const headerH = 26;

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

    const rowsTop = headerY + headerH + 6;
    const rowsAreaBottom = refreshRect.y - 12;
    const rowsAreaH = Math.max(80, rowsAreaBottom - rowsTop);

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
    } else if (board.entries.length === 0) {
      ctx.font = `600 13.5px ${FONT_FAMILY}`;
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(
        'Aún no hay puntajes registrados. ¡Sé el primero!',
        centerX,
        rowsTop + rowsAreaH / 2,
      );
    } else {
      const maxRows = Math.min(board.entries.length, Math.max(1, Math.floor(rowsAreaH / 28)));
      const rowH = 25;
      const rowGap = 3;
      const currentKey = userStatus.username ? userStatus.username.trim().toLowerCase() : '';

      for (let i = 0; i < maxRows; i += 1) {
        const entry = board.entries[i];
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
        ctx.fillStyle = entry.rank === 1 ? '#facc15' : entry.rank === 2 ? '#e2e8f0' : entry.rank === 3 ? '#fb923c' : '#94a3b8';
        ctx.fillText(`${entry.rank}`, innerX + 12, midY);

        ctx.font = `${isCurrent ? 800 : 600} 12px ${FONT_FAMILY}`;
        ctx.fillStyle = isCurrent ? '#fef3c7' : '#f1f5f9';
        ctx.fillText(entry.username, innerX + 54, midY);

        ctx.textAlign = 'right';
        ctx.font = `600 11px ${FONT_FAMILY}`;
        ctx.fillStyle = entry.bestOutcome === 'victory' ? '#86efac' : '#94a3b8';
        const arenaLabel = entry.bestOutcome === 'victory' ? 'VICTORIA' : `Arena ${entry.bestArena}`;
        ctx.fillText(arenaLabel, innerX + innerW - 106, midY);

        ctx.font = `800 12px ${FONT_FAMILY}`;
        ctx.fillStyle = '#fde047';
        ctx.fillText(`${entry.bestScore}`, innerX + innerW - 14, midY);
      }
    }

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

    ctx.textAlign = 'center';
    ctx.font = `500 11px ${FONT_FAMILY}`;
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('[ESC / Enter] Volver', centerX, panel.y + panel.h - 15);
  }

  private renderSettingsView(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    worldTime: number,
    rects: TitleHitRect[],
  ): void {
    const panel = getSettingsPanelLayout(viewW, viewH);
    const backRect = rects[0];

    if (panel.y >= 92) {
      this.renderLogo(ctx, viewW, Math.max(46, panel.y * 0.5), 42, worldTime, false);
    }

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 28;
    fillRoundedRect(
      ctx,
      panel.x,
      panel.y,
      panel.w,
      panel.h,
      16,
      'rgba(12, 18, 34, 0.94)',
      'rgba(148, 163, 184, 0.34)',
      1.5,
    );
    ctx.restore();

    const centerX = viewW / 2;
    const headerY = panel.y + 34;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 22px ${FONT_FAMILY}`;
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('Configuraciones', centerX, headerY);

    const divPad = 28;
    const divY = panel.y + 58;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(panel.x + divPad, divY);
    ctx.lineTo(panel.x + panel.w - divPad, divY);
    ctx.stroke();

    const badgeW = Math.min(220, panel.w - 48);
    const badgeH = 42;
    const badgeX = Math.floor(centerX - badgeW / 2);
    const spaceTop = divY + 14;
    const spaceBottom = backRect.y - 14;
    const availableH = Math.max(76, spaceBottom - spaceTop);
    const badgeY = Math.floor(spaceTop + availableH * 0.14);

    fillRoundedRect(
      ctx,
      badgeX,
      badgeY,
      badgeW,
      badgeH,
      21,
      'rgba(251, 191, 36, 0.14)',
      'rgba(251, 191, 36, 0.58)',
      1.5,
    );
    ctx.font = `700 17px ${FONT_FAMILY}`;
    ctx.fillStyle = '#fde68a';
    ctx.fillText('Próximamente', centerX, badgeY + badgeH / 2);

    ctx.font = `500 ${panel.w < 340 ? 11.5 : 13}px ${FONT_FAMILY}`;
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(
      'Esta sección estará disponible en una futura actualización.',
      centerX,
      Math.min(spaceBottom - 10, badgeY + badgeH + 26),
    );

    const isBackFocused = this.hoveredButtonId === 'back';
    this.renderSecondaryButton(ctx, backRect, 'Volver', isBackFocused);

    ctx.font = `500 11px ${FONT_FAMILY}`;
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('[ESC / Enter] Volver', centerX, panel.y + panel.h - 18);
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
      ctx.shadowColor = `rgba(251, 191, 36, ${(0.55 * pulse).toFixed(2)})`;
      ctx.shadowBlur = 22;
    } else {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
      ctx.shadowBlur = 10;
    }

    const grad = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
    if (focused) {
      grad.addColorStop(0, '#fcd34d');
      grad.addColorStop(0.5, '#f59e0b');
      grad.addColorStop(1, '#d97706');
    } else {
      grad.addColorStop(0, '#eab308');
      grad.addColorStop(1, '#b45309');
    }

    fillRoundedRect(
      ctx,
      rect.x,
      rect.y,
      rect.w,
      rect.h,
      12,
      grad,
      focused ? '#fef3c7' : 'rgba(254, 243, 199, 0.45)',
      focused ? 2 : 1.2,
    );

    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';

    const midY = rect.y + rect.h / 2;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';

    ctx.font = `700 16px ${FONT_FAMILY}`;
    ctx.fillStyle = '#0f172a';
    ctx.fillText('▶', rect.x + 34, midY + 0.5);

    ctx.font = `800 17.5px ${FONT_FAMILY}`;
    ctx.fillStyle = '#0b1120';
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
      ctx.shadowColor = `rgba(34, 211, 238, ${(0.45 * pulse).toFixed(2)})`;
      ctx.shadowBlur = 18;
    } else {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.32)';
      ctx.shadowBlur = 9;
    }

    const grad = ctx.createLinearGradient(rect.x, rect.y, rect.x + rect.w, rect.y + rect.h);
    if (focused) {
      grad.addColorStop(0, 'rgba(13, 148, 136, 0.94)');
      grad.addColorStop(0.55, 'rgba(8, 145, 178, 0.94)');
      grad.addColorStop(1, 'rgba(14, 116, 144, 0.94)');
    } else {
      grad.addColorStop(0, 'rgba(15, 42, 52, 0.92)');
      grad.addColorStop(1, 'rgba(12, 50, 58, 0.92)');
    }

    const stroke = focused ? 'rgba(103, 232, 249, 0.95)' : 'rgba(45, 212, 191, 0.55)';
    fillRoundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 12, grad, stroke, focused ? 2 : 1.3);

    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';

    const midY = rect.y + rect.h / 2;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';

    ctx.font = `700 15px ${FONT_FAMILY}`;
    ctx.fillStyle = focused ? '#ccfbf1' : '#5eead4';
    ctx.fillText('◈', rect.x + 34, midY + 0.5);

    ctx.font = `800 ${rect.h < 40 ? 15 : 16.5}px ${FONT_FAMILY}`;
    ctx.fillStyle = focused ? '#f0fdfa' : '#ccfbf1';
    ctx.fillText(label, rect.x + rect.w / 2 + 6, midY);

    ctx.restore();
  }

  private renderSecondaryButton(
    ctx: CanvasRenderingContext2D,
    rect: TitleHitRect,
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

    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';

    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.font = `700 16.5px ${FONT_FAMILY}`;
    ctx.fillStyle = focused ? '#f0f9ff' : '#e2e8f0';
    ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2);

    ctx.restore();
  }
}
