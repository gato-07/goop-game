import { describe, expect, it, vi } from 'vitest';
import {
  TitleMenuController,
  getLeaderboardPageSize,
  getLeaderboardTotalPages,
  getTitleHitRects,
} from '../titleMenu';

function createSpyContext(): { ctx: CanvasRenderingContext2D; texts: string[] } {
  const texts: string[] = [];
  const gradient = {
    addColorStop: vi.fn(),
  };

  const mock = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left' as CanvasTextAlign,
    textBaseline: 'alphabetic' as CanvasTextBaseline,
    globalAlpha: 1,
    shadowColor: '',
    shadowBlur: 0,
    save: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arcTo: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    fillRect: vi.fn(),
    fillText: vi.fn((text: string) => {
      texts.push(text);
    }),
    createLinearGradient: vi.fn(() => gradient),
    createRadialGradient: vi.fn(() => gradient),
  };

  return {
    ctx: mock as unknown as CanvasRenderingContext2D,
    texts,
  };
}

function centerOf(rect: { x: number; y: number; w: number; h: number }): { x: number; y: number } {
  return {
    x: rect.x + rect.w / 2,
    y: rect.y + rect.h / 2,
  };
}

describe('TitleMenuController', () => {
  it('starts in the main view with Comenzar partida selected and no hover', () => {
    const menu = new TitleMenuController();
    expect(menu.view).toBe('main');
    expect(menu.selectedIndex).toBe(0);
    expect(menu.hoveredButtonId).toBeNull();
  });

  it('handles clicking all 5 main buttons, auth button, controls view, leaderboard, settings, and Volver', () => {
    const menu = new TitleMenuController();
    const mainRects = getTitleHitRects('main', 960, 540);
    const startCenter = centerOf(mainRects[0]);
    const coopCenter = centerOf(mainRects[1]);
    const boardCenter = centerOf(mainRects[2]);
    const controlsCenter = centerOf(mainRects[3]);
    const settingsCenter = centerOf(mainRects[4]);
    const authCenter = centerOf(mainRects[5]);

    expect(menu.handleClick(10, 10)).toEqual({ action: 'none' });
    expect(menu.handleClick(startCenter.x, startCenter.y)).toEqual({
      action: 'start',
      sound: 'confirm',
    });

    expect(menu.handleClick(coopCenter.x, coopCenter.y)).toEqual({
      action: 'open_coop',
      sound: 'confirm',
    });
    expect(menu.view).toBe('main');
    expect(menu.selectedIndex).toBe(1);

    // Auth button emits open_auth when logged out, logout when authenticated
    expect(menu.handleClick(authCenter.x, authCenter.y)).toEqual({
      action: 'open_auth',
      sound: 'switch',
    });
    menu.userAuthenticated = true;
    expect(menu.handleClick(authCenter.x, authCenter.y)).toEqual({
      action: 'logout',
      sound: 'switch',
    });

    // Leaderboard view
    expect(menu.handleClick(boardCenter.x, boardCenter.y)).toEqual({
      action: 'open_leaderboard',
      sound: 'switch',
    });
    expect(menu.view).toBe('leaderboard');
    const boardRects = getTitleHitRects('leaderboard', 960, 540);
    expect(menu.handleClick(centerOf(boardRects[0]).x, centerOf(boardRects[0]).y)).toEqual({
      action: 'refresh_leaderboard',
      sound: 'switch',
    });
    expect(menu.handleClick(centerOf(boardRects[1]).x, centerOf(boardRects[1]).y)).toEqual({
      action: 'back',
      sound: 'switch',
    });
    expect(menu.view).toBe('main');
    expect(menu.selectedIndex).toBe(2);

    // Controls view
    expect(menu.handleClick(controlsCenter.x, controlsCenter.y)).toEqual({
      action: 'open_controls',
      sound: 'switch',
    });
    expect(menu.view).toBe('controls');
    expect(menu.handleClick(5, 5)).toEqual({ action: 'none' });
    const controlsBack = getTitleHitRects('controls', 960, 540).find((r) => r.id === 'back')!;
    expect(menu.handleClick(centerOf(controlsBack).x, centerOf(controlsBack).y)).toEqual({
      action: 'back',
      sound: 'switch',
    });
    expect(menu.view).toBe('main');
    expect(menu.selectedIndex).toBe(3);

    // Settings view
    expect(menu.handleClick(settingsCenter.x, settingsCenter.y)).toEqual({
      action: 'open_settings',
      sound: 'switch',
    });
    expect(menu.view).toBe('settings');
    expect(menu.handleClick(5, 5)).toEqual({ action: 'none' });
    const backRect = getTitleHitRects('settings', 960, 540).find((r) => r.id === 'back')!;
    expect(menu.handleClick(centerOf(backRect).x, centerOf(backRect).y)).toEqual({
      action: 'back',
      sound: 'switch',
    });
    expect(menu.view).toBe('main');
    expect(menu.selectedIndex).toBe(4);
  });

  it('supports keyboard navigation across all 5 main options and returning from subviews', () => {
    const menu = new TitleMenuController();

    expect(menu.handleKey('ArrowDown')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.selectedIndex).toBe(1);
    expect(menu.handleKey('Enter')).toEqual({ action: 'open_coop', sound: 'confirm' });
    expect(menu.view).toBe('main');
    expect(menu.handleKey('Space')).toEqual({ action: 'open_coop', sound: 'confirm' });

    expect(menu.handleKey('ArrowDown')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.selectedIndex).toBe(2);
    expect(menu.handleKey('Enter')).toEqual({ action: 'open_leaderboard', sound: 'switch' });
    expect(menu.view).toBe('leaderboard');
    expect(menu.handleKey('Escape')).toEqual({ action: 'back', sound: 'switch' });
    expect(menu.view).toBe('main');
    expect(menu.selectedIndex).toBe(2);

    expect(menu.handleKey('ArrowDown')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.selectedIndex).toBe(3);
    expect(menu.handleKey('Enter')).toEqual({ action: 'open_controls', sound: 'switch' });
    expect(menu.view).toBe('controls');
    expect(menu.handleKey('KeyZ')).toEqual({ action: 'none' });
    expect(menu.handleKey('Escape')).toEqual({ action: 'back', sound: 'switch' });
    expect(menu.view).toBe('main');
    expect(menu.selectedIndex).toBe(3);

    expect(menu.handleKey('Space')).toEqual({ action: 'open_controls', sound: 'switch' });
    expect(menu.handleKey('Backspace')).toEqual({ action: 'back', sound: 'switch' });
    expect(menu.handleKey('Enter')).toEqual({ action: 'open_controls', sound: 'switch' });
    expect(menu.handleKey('Enter')).toEqual({ action: 'back', sound: 'switch' });
    expect(menu.handleKey('Enter')).toEqual({ action: 'open_controls', sound: 'switch' });
    expect(menu.handleKey('Space')).toEqual({ action: 'back', sound: 'switch' });

    expect(menu.handleKey('ArrowDown')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.selectedIndex).toBe(4);
    expect(menu.handleKey('Enter')).toEqual({ action: 'open_settings', sound: 'switch' });
    expect(menu.view).toBe('settings');
    expect(menu.handleKey('Escape')).toEqual({ action: 'back', sound: 'switch' });
    expect(menu.view).toBe('main');
    expect(menu.selectedIndex).toBe(4);

    expect(menu.handleKey('ArrowDown')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.selectedIndex).toBe(0);
    expect(menu.handleKey('Enter')).toEqual({ action: 'start', sound: 'confirm' });

    expect(menu.handleKey('ArrowUp')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.selectedIndex).toBe(4);
    expect(menu.handleKey('KeyW')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.selectedIndex).toBe(3);
    expect(menu.handleKey('KeyS')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.selectedIndex).toBe(4);
    expect(menu.handleKey('KeyZ')).toEqual({ action: 'none' });
  });

  it('updates hover state, syncs selectedIndex on main and controls/settings, and tracks last rendered viewport', () => {
    const menu = new TitleMenuController();
    const defaultRects = getTitleHitRects('main', 960, 540);

    expect(menu.updateHover(centerOf(defaultRects[1]).x, centerOf(defaultRects[1]).y)).toBe(true);
    expect(menu.hoveredButtonId).toBe('coop');
    expect(menu.selectedIndex).toBe(1);

    expect(menu.updateHover(centerOf(defaultRects[2]).x, centerOf(defaultRects[2]).y)).toBe(true);
    expect(menu.hoveredButtonId).toBe('leaderboard');
    expect(menu.selectedIndex).toBe(2);

    expect(menu.updateHover(centerOf(defaultRects[3]).x, centerOf(defaultRects[3]).y)).toBe(true);
    expect(menu.hoveredButtonId).toBe('controls');
    expect(menu.selectedIndex).toBe(3);

    expect(menu.updateHover(centerOf(defaultRects[4]).x, centerOf(defaultRects[4]).y)).toBe(true);
    expect(menu.hoveredButtonId).toBe('settings');
    expect(menu.selectedIndex).toBe(4);

    expect(menu.updateHover(centerOf(defaultRects[0]).x, centerOf(defaultRects[0]).y)).toBe(true);
    expect(menu.hoveredButtonId).toBe('start');
    expect(menu.selectedIndex).toBe(0);

    expect(menu.updateHover(centerOf(defaultRects[5]).x, centerOf(defaultRects[5]).y)).toBe(true);
    expect(menu.hoveredButtonId).toBe('auth');

    expect(menu.updateHover(0, 0)).toBe(false);
    expect(menu.hoveredButtonId).toBeNull();

    const { ctx } = createSpyContext();
    menu.render(ctx, 1280, 720, 1.5);
    const largeSettingsCenter = centerOf(getTitleHitRects('main', 1280, 720)[4]);
    expect(menu.updateHover(largeSettingsCenter.x, largeSettingsCenter.y)).toBe(true);
    expect(menu.hoveredButtonId).toBe('settings');
    expect(menu.selectedIndex).toBe(4);

    // Controls hover
    menu.view = 'controls';
    const largeControlsBack = centerOf(getTitleHitRects('controls', 1280, 720)[0]);
    expect(menu.updateHover(largeControlsBack.x, largeControlsBack.y)).toBe(true);
    expect(menu.hoveredButtonId).toBe('back');

    // Settings hover on auto_aim_toggle syncs settingsRowIndex to 2
    menu.view = 'settings';
    const autoAimCenter = centerOf(
      getTitleHitRects('settings', 1280, 720).find((r) => r.id === 'auto_aim_toggle')!,
    );
    expect(menu.updateHover(autoAimCenter.x, autoAimCenter.y)).toBe(true);
    expect(menu.hoveredButtonId).toBe('auto_aim_toggle');
    expect(menu.settingsRowIndex).toBe(2);

    menu.reset();
    expect(menu.view).toBe('main');
    expect(menu.selectedIndex).toBe(0);
    expect(menu.hoveredButtonId).toBeNull();
  });

  it('keeps all 5 main buttons within bounds on both 960x540 and compact viewports', () => {
    for (const [viewW, viewH] of [
      [960, 540],
      [640, 360],
      [480, 320],
    ]) {
      const rects = getTitleHitRects('main', viewW, viewH);
      const mainButtons = rects.slice(0, 5);
      expect(mainButtons.map((r) => r.id)).toEqual([
        'start',
        'coop',
        'leaderboard',
        'controls',
        'settings',
      ]);
      expect(mainButtons[0].y).toBeGreaterThanOrEqual(110);
      const last = mainButtons[4];
      expect(last.y + last.h).toBeLessThanOrEqual(viewH - 32);
      for (let i = 1; i < mainButtons.length; i += 1) {
        expect(mainButtons[i].y).toBeGreaterThan(mainButtons[i - 1].y + mainButtons[i - 1].h);
      }
    }
  });

  it('renders expected texts in main, leaderboard, controls, and settings views', () => {
    const menu = new TitleMenuController();

    const mainSpy = createSpyContext();
    menu.render(mainSpy.ctx, 960, 540, 2.0, {
      authenticated: true,
      username: 'Caski',
      bestScore: 1850,
    });
    expect(mainSpy.texts).toContain('GOOP');
    expect(mainSpy.texts).toContain('Comenzar partida');
    expect(mainSpy.texts).toContain('Cooperativo (1–4)');
    expect(mainSpy.texts).toContain('Tabla de puntajes');
    expect(mainSpy.texts).toContain('Controles');
    expect(mainSpy.texts).toContain('Configuraciones');
    expect(mainSpy.texts).toContain('Caski · Récord 1850');
    expect(mainSpy.texts).toContain('Salir');

    menu.view = 'controls';
    const controlsSpy = createSpyContext();
    menu.render(controlsSpy.ctx, 960, 540, 2.1);
    expect(controlsSpy.texts).toContain('CONTROLES');
    expect(controlsSpy.texts).toContain('Moverse');
    expect(controlsSpy.texts).toContain('Magia Elemental');
    expect(controlsSpy.texts).toContain('Silenciar Audio');
    expect(controlsSpy.texts).toContain('Volver');

    menu.view = 'leaderboard';
    const boardSpy = createSpyContext();
    menu.render(
      boardSpy.ctx,
      960,
      540,
      2.2,
      { authenticated: true, username: 'Caski', bestScore: 1850 },
      {
        status: 'ready',
        entries: [
          { rank: 1, username: 'Caski', bestScore: 1850, bestArena: 3, bestOutcome: 'victory' },
        ],
      },
    );
    expect(boardSpy.texts).toContain('Tabla de puntajes');
    expect(boardSpy.texts).toContain('Caski');
    expect(boardSpy.texts).toContain('1850');
    expect(boardSpy.texts).toContain('VICTORIA');
    expect(boardSpy.texts).toContain('Actualizar');
    expect(boardSpy.texts).toContain('Volver');

    menu.view = 'settings';
    const settingsSpy = createSpyContext();
    menu.render(settingsSpy.ctx, 960, 540, 2.5, undefined, undefined, {
      volume: 0.75,
      touchControlsMode: 'auto',
      pcAutoAim: false,
    });
    expect(settingsSpy.texts).toContain('CONFIGURACIONES');
    expect(settingsSpy.texts).toContain('Volumen');
    expect(settingsSpy.texts).toContain('75%');
    expect(settingsSpy.texts).toContain('Controles táctiles');
    expect(settingsSpy.texts).toContain('Auto (Solo táctil)');
    expect(settingsSpy.texts).toContain('Ocultos en PC · Visibles en pantallas táctiles');
    expect(settingsSpy.texts).toContain('Auto-apuntado (PC)');
    expect(settingsSpy.texts).toContain('Desactivado');
    expect(settingsSpy.texts).toContain(
      'Apunta solo al enemigo más cercano (ideal sin ratón)',
    );
    expect(settingsSpy.texts).toContain('Volver');
    expect(settingsSpy.texts).toContain('[↑/↓] Elegir · [←/→] Ajustar · [Esc] Volver');

    const mutedSpy = createSpyContext();
    menu.render(mutedSpy.ctx, 960, 540, 2.6, undefined, undefined, {
      volume: 0,
      touchControlsMode: 'on',
      pcAutoAim: true,
    });
    expect(mutedSpy.texts).toContain('MUTE');
    expect(mutedSpy.texts).toContain('Activados (PC y móvil)');
    expect(mutedSpy.texts).toContain('Muestra controles táctiles también en PC');
    expect(mutedSpy.texts).toContain('Activado (Sin ratón)');

    const offSpy = createSpyContext();
    menu.render(offSpy.ctx, 480, 320, 2.7, undefined, undefined, {
      volume: 0.5,
      touchControlsMode: 'off',
      pcAutoAim: false,
    });
    expect(offSpy.texts).toContain('50%');
    expect(offSpy.texts).toContain('Desactivados');
    expect(offSpy.texts).toContain('Ocultos en todos los dispositivos');
  });

  it('supports interactive settings clicks (volume buttons, bar, touch mode toggle, auto-aim toggle)', () => {
    const menu = new TitleMenuController();
    menu.view = 'settings';
    menu.setSettingsState({ volume: 0.5, touchControlsMode: 'auto', pcAutoAim: false });

    const rects = getTitleHitRects('settings', 960, 540);
    const volDown = rects.find((r) => r.id === 'vol_down')!;
    const volBar = rects.find((r) => r.id === 'vol_bar')!;
    const volUp = rects.find((r) => r.id === 'vol_up')!;
    const touchToggle = rects.find((r) => r.id === 'touch_toggle')!;
    const autoAimToggle = rects.find((r) => r.id === 'auto_aim_toggle')!;

    expect(menu.handleClick(centerOf(volDown).x, centerOf(volDown).y)).toEqual({
      action: 'none',
      sound: 'switch',
      settingsChange: { volume: 0.4 },
    });
    expect(menu.handleClick(centerOf(volUp).x, centerOf(volUp).y)).toEqual({
      action: 'none',
      sound: 'switch',
      settingsChange: { volume: 0.5 },
    });

    // Bar click at ~25% snaps to 0.25
    expect(menu.handleClick(volBar.x + volBar.w * 0.25, centerOf(volBar).y)).toEqual({
      action: 'none',
      sound: 'switch',
      settingsChange: { volume: 0.25 },
    });

    // Touch mode toggle cycles auto -> on -> off -> auto
    expect(menu.handleClick(centerOf(touchToggle).x, centerOf(touchToggle).y)).toEqual({
      action: 'none',
      sound: 'switch',
      settingsChange: { touchControlsMode: 'on' },
    });
    expect(menu.handleClick(centerOf(touchToggle).x, centerOf(touchToggle).y)).toEqual({
      action: 'none',
      sound: 'switch',
      settingsChange: { touchControlsMode: 'off' },
    });
    expect(menu.handleClick(centerOf(touchToggle).x, centerOf(touchToggle).y)).toEqual({
      action: 'none',
      sound: 'switch',
      settingsChange: { touchControlsMode: 'auto' },
    });

    // PC Auto-Aim toggle flips false -> true -> false
    expect(menu.handleClick(centerOf(autoAimToggle).x, centerOf(autoAimToggle).y)).toEqual({
      action: 'none',
      sound: 'switch',
      settingsChange: { pcAutoAim: true },
    });
    expect(menu.settingsRowIndex).toBe(2);
    expect(menu.handleClick(centerOf(autoAimToggle).x, centerOf(autoAimToggle).y)).toEqual({
      action: 'none',
      sound: 'switch',
      settingsChange: { pcAutoAim: false },
    });
  });

  it('supports keyboard navigation and adjustment across all 4 rows inside settings view', () => {
    const menu = new TitleMenuController();
    menu.view = 'settings';
    menu.settingsRowIndex = 0;
    menu.setSettingsState({ volume: 0.5, touchControlsMode: 'auto', pcAutoAim: false });

    // Row 0: Volume
    expect(menu.handleKey('ArrowLeft')).toEqual({
      action: 'none',
      sound: 'switch',
      settingsChange: { volume: 0.4 },
    });
    expect(menu.handleKey('ArrowRight')).toEqual({
      action: 'none',
      sound: 'switch',
      settingsChange: { volume: 0.5 },
    });
    expect(menu.handleKey('Enter')).toEqual({ action: 'none' });

    // Row 1: Touch mode
    expect(menu.handleKey('ArrowDown')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.settingsRowIndex).toBe(1);
    expect(menu.handleKey('ArrowRight')).toEqual({
      action: 'none',
      sound: 'switch',
      settingsChange: { touchControlsMode: 'on' },
    });
    expect(menu.handleKey('ArrowLeft')).toEqual({
      action: 'none',
      sound: 'switch',
      settingsChange: { touchControlsMode: 'auto' },
    });
    expect(menu.handleKey('Space')).toEqual({
      action: 'none',
      sound: 'switch',
      settingsChange: { touchControlsMode: 'on' },
    });

    // Row 2: PC Auto-Aim
    expect(menu.handleKey('ArrowDown')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.settingsRowIndex).toBe(2);
    expect(menu.handleKey('ArrowRight')).toEqual({
      action: 'none',
      sound: 'switch',
      settingsChange: { pcAutoAim: true },
    });
    expect(menu.handleKey('ArrowLeft')).toEqual({
      action: 'none',
      sound: 'switch',
      settingsChange: { pcAutoAim: false },
    });
    expect(menu.handleKey('KeyD')).toEqual({
      action: 'none',
      sound: 'switch',
      settingsChange: { pcAutoAim: true },
    });
    expect(menu.handleKey('KeyA')).toEqual({
      action: 'none',
      sound: 'switch',
      settingsChange: { pcAutoAim: false },
    });
    expect(menu.handleKey('Enter')).toEqual({
      action: 'none',
      sound: 'switch',
      settingsChange: { pcAutoAim: true },
    });
    expect(menu.handleKey('Space')).toEqual({
      action: 'none',
      sound: 'switch',
      settingsChange: { pcAutoAim: false },
    });

    // Row 3: Back
    expect(menu.handleKey('ArrowDown')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.settingsRowIndex).toBe(3);
    expect(menu.handleKey('Enter')).toEqual({ action: 'back', sound: 'switch' });
    expect(menu.view).toBe('main');
    expect(menu.selectedIndex).toBe(4);
  });

  it('paginates Top 50 leaderboard entries cleanly via clicks and keyboard with clamping', () => {
    expect(getLeaderboardPageSize(540)).toBe(10);
    expect(getLeaderboardPageSize(360)).toBe(6);
    expect(getLeaderboardTotalPages(50, 10)).toBe(5);
    expect(getLeaderboardTotalPages(25, 10)).toBe(3);
    expect(getLeaderboardTotalPages(0, 10)).toBe(1);

    // Verify hit rects for leaderboard on desktop and compact viewports (no overlap, height >= 34)
    for (const [viewW, viewH] of [
      [960, 540],
      [480, 320],
    ]) {
      const rects = getTitleHitRects('leaderboard', viewW, viewH);
      const ids = rects.map((r) => r.id);
      expect(ids).toContain('lb_prev');
      expect(ids).toContain('lb_next');
      expect(ids).toContain('refresh');
      expect(ids).toContain('back');
      for (const r of rects) {
        expect(r.h).toBeGreaterThanOrEqual(34);
        expect(r.x).toBeGreaterThanOrEqual(0);
        expect(r.x + r.w).toBeLessThanOrEqual(viewW);
        expect(r.y + r.h).toBeLessThanOrEqual(viewH);
      }
      const sortedByX = [...rects].sort((a, b) => a.x - b.x);
      for (let i = 1; i < sortedByX.length; i += 1) {
        expect(sortedByX[i].x).toBeGreaterThan(sortedByX[i - 1].x + sortedByX[i - 1].w);
      }
    }

    // Create 55 entries to verify Top 50 capping
    const entries = Array.from({ length: 55 }, (_, i) => ({
      rank: i + 1,
      username: `Player${i + 1}`,
      bestScore: 5000 - i * 50,
      bestArena: 3,
      bestOutcome: i === 0 ? 'victory' : 'gameover',
    }));

    const menu = new TitleMenuController();
    menu.view = 'leaderboard';
    const user = { authenticated: true, username: 'Player1', bestScore: 5000 };
    const board = { status: 'ready' as const, entries };

    // Page 1 (index 0): #1..#10
    const page1Spy = createSpyContext();
    menu.render(page1Spy.ctx, 960, 540, 1.0, user, board);
    expect(menu.leaderboardPage).toBe(0);
    expect(page1Spy.texts).toContain('Top 50 · Pág. 1/5');
    expect(page1Spy.texts).toContain('Player1');
    expect(page1Spy.texts).toContain('Player10');
    expect(page1Spy.texts).not.toContain('Player11');

    // Clamping at page 0 via click & key
    const lbRects = getTitleHitRects('leaderboard', 960, 540);
    const prevRect = lbRects.find((r) => r.id === 'lb_prev')!;
    const nextRect = lbRects.find((r) => r.id === 'lb_next')!;
    const refreshRect = lbRects.find((r) => r.id === 'refresh')!;

    expect(menu.handleClick(centerOf(prevRect).x, centerOf(prevRect).y)).toEqual({
      action: 'none',
      sound: 'switch',
    });
    expect(menu.leaderboardPage).toBe(0);
    expect(menu.handleKey('ArrowLeft')).toEqual({ action: 'none' });
    expect(menu.leaderboardPage).toBe(0);

    // Click next -> Page 2 (#11..#20)
    expect(menu.handleClick(centerOf(nextRect).x, centerOf(nextRect).y)).toEqual({
      action: 'none',
      sound: 'switch',
    });
    expect(menu.leaderboardPage).toBe(1);

    const page2Spy = createSpyContext();
    menu.render(page2Spy.ctx, 960, 540, 1.1, user, board);
    expect(page2Spy.texts).toContain('Top 50 · Pág. 2/5');
    expect(page2Spy.texts).toContain('Player11');
    expect(page2Spy.texts).toContain('Player20');
    expect(page2Spy.texts).not.toContain('Player10');
    expect(page2Spy.texts).not.toContain('Player21');

    // Keyboard ArrowRight / KeyD to last page (page index 4) and clamp
    expect(menu.handleKey('ArrowRight')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.leaderboardPage).toBe(2);
    expect(menu.handleKey('KeyD')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.leaderboardPage).toBe(3);
    expect(menu.handleKey('ArrowRight')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.leaderboardPage).toBe(4);
    expect(menu.handleKey('ArrowRight')).toEqual({ action: 'none' });
    expect(menu.leaderboardPage).toBe(4);

    // Page 5 (#41..#50), #51 is capped out
    const page5Spy = createSpyContext();
    menu.render(page5Spy.ctx, 960, 540, 1.2, user, board);
    expect(page5Spy.texts).toContain('Top 50 · Pág. 5/5');
    expect(page5Spy.texts).toContain('Player41');
    expect(page5Spy.texts).toContain('Player50');
    expect(page5Spy.texts).not.toContain('Player51');

    // Click next at last page stays clamped at 4
    expect(menu.handleClick(centerOf(nextRect).x, centerOf(nextRect).y)).toEqual({
      action: 'none',
      sound: 'switch',
    });
    expect(menu.leaderboardPage).toBe(4);

    // Go back with ArrowLeft / KeyA
    expect(menu.handleKey('ArrowLeft')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.leaderboardPage).toBe(3);
    expect(menu.handleKey('KeyA')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.leaderboardPage).toBe(2);

    // Refresh resets page to 0 (click and KeyR)
    expect(menu.handleClick(centerOf(refreshRect).x, centerOf(refreshRect).y)).toEqual({
      action: 'refresh_leaderboard',
      sound: 'switch',
    });
    expect(menu.leaderboardPage).toBe(0);

    menu.leaderboardPage = 2;
    expect(menu.handleKey('KeyR')).toEqual({
      action: 'refresh_leaderboard',
      sound: 'switch',
    });
    expect(menu.leaderboardPage).toBe(0);

    // Reset clears leaderboardPage
    menu.leaderboardPage = 3;
    menu.reset();
    expect(menu.leaderboardPage).toBe(0);
  });
});
