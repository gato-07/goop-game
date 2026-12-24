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

  it('handles clicking Comenzar partida, Configuraciones, Volver, and outside buttons', () => {
    const menu = new TitleMenuController();
    const mainRects = getTitleHitRects('main', 960, 540);
    const startCenter = centerOf(mainRects[0]);
    const settingsCenter = centerOf(mainRects[1]);

    expect(menu.handleClick(10, 10)).toEqual({ action: 'none' });
    expect(menu.handleClick(startCenter.x, startCenter.y)).toEqual({
      action: 'start',
      sound: 'confirm',
    });

    menu.hoveredButtonId = 'settings';
    expect(menu.handleClick(settingsCenter.x, settingsCenter.y)).toEqual({
      action: 'open_settings',
      sound: 'switch',
    });
    expect(menu.view).toBe('settings');
    expect(menu.hoveredButtonId).toBeNull();

    // Outside click in settings does nothing
    expect(menu.handleClick(5, 5)).toEqual({ action: 'none' });
    expect(menu.view).toBe('settings');

    const backRect = getTitleHitRects('settings', 960, 540)[0];
    const backCenter = centerOf(backRect);
    menu.hoveredButtonId = 'back';
    expect(menu.handleClick(backCenter.x, backCenter.y)).toEqual({
      action: 'back',
      sound: 'switch',
    });
    expect(menu.view).toBe('main');
    expect(menu.selectedIndex).toBe(1);
    expect(menu.hoveredButtonId).toBeNull();
  });

  it('supports keyboard navigation on main and returning from settings', () => {
    const menu = new TitleMenuController();

    expect(menu.handleKey('ArrowDown')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.selectedIndex).toBe(1);

    expect(menu.handleKey('Enter')).toEqual({ action: 'open_settings', sound: 'switch' });
    expect(menu.view).toBe('settings');

    expect(menu.handleKey('Escape')).toEqual({ action: 'back', sound: 'switch' });
    expect(menu.view).toBe('main');
    expect(menu.selectedIndex).toBe(1);

    expect(menu.handleKey('ArrowUp')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.selectedIndex).toBe(0);

    expect(menu.handleKey('Enter')).toEqual({ action: 'start', sound: 'confirm' });

    expect(menu.handleKey('Tab')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.selectedIndex).toBe(1);
    expect(menu.handleKey('Space')).toEqual({ action: 'open_settings', sound: 'switch' });
    expect(menu.view).toBe('settings');
    expect(menu.handleKey('Enter')).toEqual({ action: 'back', sound: 'switch' });
    expect(menu.view).toBe('main');
    expect(menu.selectedIndex).toBe(1);

    expect(menu.handleKey('KeyW')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.selectedIndex).toBe(0);
    expect(menu.handleKey('KeyS')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.selectedIndex).toBe(1);
    expect(menu.handleKey('KeyZ')).toEqual({ action: 'none' });
  });

  it('updates hover state, syncs selectedIndex on main, and tracks last rendered viewport', () => {
    const menu = new TitleMenuController();
    const defaultRects = getTitleHitRects('main', 960, 540);
    const startCenter = centerOf(defaultRects[0]);
    const settingsCenter = centerOf(defaultRects[1]);

    // Works before first render using default 960x540 bounds
    expect(menu.updateHover(settingsCenter.x, settingsCenter.y)).toBe(true);
    expect(menu.hoveredButtonId).toBe('settings');
    expect(menu.selectedIndex).toBe(1);

    expect(menu.updateHover(startCenter.x, startCenter.y)).toBe(true);
    expect(menu.hoveredButtonId).toBe('start');
    expect(menu.selectedIndex).toBe(0);

    expect(menu.updateHover(0, 0)).toBe(false);
    expect(menu.hoveredButtonId).toBeNull();

    // After render with custom viewport, defaults should track that viewport
    const { ctx } = createSpyContext();
    menu.render(ctx, 1280, 720, 1.5);
    const largeSettingsRect = getTitleHitRects('main', 1280, 720)[1];
    const largeSettingsCenter = centerOf(largeSettingsRect);
    expect(menu.updateHover(largeSettingsCenter.x, largeSettingsCenter.y)).toBe(true);
    expect(menu.hoveredButtonId).toBe('settings');
    expect(menu.selectedIndex).toBe(1);

    expect(menu.handleClick(largeSettingsCenter.x, largeSettingsCenter.y)).toEqual({
      action: 'open_settings',
      sound: 'switch',
    });
    const largeBackCenter = centerOf(getTitleHitRects('settings', 1280, 720)[0]);
    expect(menu.updateHover(largeBackCenter.x, largeBackCenter.y)).toBe(true);
    expect(menu.hoveredButtonId).toBe('back');
    expect(menu.updateHover(0, 0)).toBe(false);
    expect(menu.hoveredButtonId).toBeNull();

    menu.reset();
    expect(menu.view).toBe('main');
    expect(menu.selectedIndex).toBe(0);
    expect(menu.hoveredButtonId).toBeNull();
  });

  it('renders expected texts in both main and settings views', () => {
    const menu = new TitleMenuController();

    const mainSpy = createSpyContext();
    menu.render(mainSpy.ctx, 960, 540, 2.0);
    expect(mainSpy.texts).toContain('GOOP');
    expect(mainSpy.texts).toContain('Comenzar partida');
    expect(mainSpy.texts).toContain('Configuraciones');

    menu.view = 'settings';
    const settingsSpy = createSpyContext();
    menu.render(settingsSpy.ctx, 960, 540, 2.5);
    expect(settingsSpy.texts).toContain('Configuraciones');
    expect(settingsSpy.texts).toContain('Próximamente');
    expect(settingsSpy.texts).toContain('Volver');
  });
});
