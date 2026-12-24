import { describe, expect, it, vi } from 'vitest';
import { TitleMenuController, getTitleHitRects } from '../titleMenu';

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

  it('handles clicking Comenzar partida, Cooperativo, Tabla de puntajes, Configuraciones, auth button, and Volver', () => {
    const menu = new TitleMenuController();
    const mainRects = getTitleHitRects('main', 960, 540);
    const startCenter = centerOf(mainRects[0]);
    const coopCenter = centerOf(mainRects[1]);
    const boardCenter = centerOf(mainRects[2]);
    const settingsCenter = centerOf(mainRects[3]);
    const authCenter = centerOf(mainRects[4]);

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

    // Settings view
    expect(menu.handleClick(settingsCenter.x, settingsCenter.y)).toEqual({
      action: 'open_settings',
      sound: 'switch',
    });
    expect(menu.view).toBe('settings');
    expect(menu.handleClick(5, 5)).toEqual({ action: 'none' });
    const backRect = getTitleHitRects('settings', 960, 540)[0];
    expect(menu.handleClick(centerOf(backRect).x, centerOf(backRect).y)).toEqual({
      action: 'back',
      sound: 'switch',
    });
    expect(menu.view).toBe('main');
    expect(menu.selectedIndex).toBe(3);
  });

  it('supports keyboard navigation across all 4 main options and returning from subviews', () => {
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
    expect(menu.handleKey('Enter')).toEqual({ action: 'open_settings', sound: 'switch' });
    expect(menu.view).toBe('settings');
    expect(menu.handleKey('Escape')).toEqual({ action: 'back', sound: 'switch' });
    expect(menu.view).toBe('main');
    expect(menu.selectedIndex).toBe(3);

    expect(menu.handleKey('ArrowDown')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.selectedIndex).toBe(0);
    expect(menu.handleKey('Enter')).toEqual({ action: 'start', sound: 'confirm' });

    expect(menu.handleKey('ArrowUp')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.selectedIndex).toBe(3);
    expect(menu.handleKey('KeyW')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.selectedIndex).toBe(2);
    expect(menu.handleKey('KeyS')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.selectedIndex).toBe(3);
    expect(menu.handleKey('KeyZ')).toEqual({ action: 'none' });
  });

  it('updates hover state, syncs selectedIndex on main, and tracks last rendered viewport', () => {
    const menu = new TitleMenuController();
    const defaultRects = getTitleHitRects('main', 960, 540);

    expect(menu.updateHover(centerOf(defaultRects[1]).x, centerOf(defaultRects[1]).y)).toBe(true);
    expect(menu.hoveredButtonId).toBe('coop');
    expect(menu.selectedIndex).toBe(1);

    expect(menu.updateHover(centerOf(defaultRects[2]).x, centerOf(defaultRects[2]).y)).toBe(true);
    expect(menu.hoveredButtonId).toBe('leaderboard');
    expect(menu.selectedIndex).toBe(2);

    expect(menu.updateHover(centerOf(defaultRects[3]).x, centerOf(defaultRects[3]).y)).toBe(true);
    expect(menu.hoveredButtonId).toBe('settings');
    expect(menu.selectedIndex).toBe(3);

    expect(menu.updateHover(centerOf(defaultRects[0]).x, centerOf(defaultRects[0]).y)).toBe(true);
    expect(menu.hoveredButtonId).toBe('start');
    expect(menu.selectedIndex).toBe(0);

    expect(menu.updateHover(centerOf(defaultRects[4]).x, centerOf(defaultRects[4]).y)).toBe(true);
    expect(menu.hoveredButtonId).toBe('auth');

    expect(menu.updateHover(0, 0)).toBe(false);
    expect(menu.hoveredButtonId).toBeNull();

    const { ctx } = createSpyContext();
    menu.render(ctx, 1280, 720, 1.5);
    const largeSettingsCenter = centerOf(getTitleHitRects('main', 1280, 720)[3]);
    expect(menu.updateHover(largeSettingsCenter.x, largeSettingsCenter.y)).toBe(true);
    expect(menu.hoveredButtonId).toBe('settings');
    expect(menu.selectedIndex).toBe(3);

    menu.reset();
    expect(menu.view).toBe('main');
    expect(menu.selectedIndex).toBe(0);
    expect(menu.hoveredButtonId).toBeNull();
  });

  it('keeps all 4 main buttons within bounds on both 960x540 and compact viewports', () => {
    for (const [viewW, viewH] of [
      [960, 540],
      [640, 360],
      [480, 320],
    ]) {
      const rects = getTitleHitRects('main', viewW, viewH);
      const mainButtons = rects.slice(0, 4);
      expect(mainButtons.map((r) => r.id)).toEqual(['start', 'coop', 'leaderboard', 'settings']);
      expect(mainButtons[0].y).toBeGreaterThanOrEqual(110);
      const last = mainButtons[3];
      expect(last.y + last.h).toBeLessThanOrEqual(viewH - 32);
      for (let i = 1; i < mainButtons.length; i += 1) {
        expect(mainButtons[i].y).toBeGreaterThan(mainButtons[i - 1].y + mainButtons[i - 1].h);
      }
    }
  });

  it('renders expected texts in main, leaderboard, and settings views', () => {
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
    expect(mainSpy.texts).toContain('Configuraciones');
    expect(mainSpy.texts).toContain('Caski · Récord 1850');
    expect(mainSpy.texts).toContain('Salir');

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
    menu.render(settingsSpy.ctx, 960, 540, 2.5);
    expect(settingsSpy.texts).toContain('Configuraciones');
    expect(settingsSpy.texts).toContain('Próximamente');
    expect(settingsSpy.texts).toContain('Volver');
  });
});
