import { describe, expect, it, vi } from 'vitest';
import { PauseMenuController, getPauseHitRects } from '../pauseMenu';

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

describe('PauseMenuController', () => {
  it('starts in the main view with Resumir selected and no hover', () => {
    const menu = new PauseMenuController();
    expect(menu.view).toBe('main');
    expect(menu.selectedIndex).toBe(0);
    expect(menu.hoveredButtonId).toBeNull();
  });

  it('handles clicking Resumir, Configuraciones, Volver al menú, outside clicks, and Volver', () => {
    const menu = new PauseMenuController();
    const mainRects = getPauseHitRects('main', 960, 540);
    const resumeCenter = centerOf(mainRects[0]);
    const settingsCenter = centerOf(mainRects[1]);
    const menuCenter = centerOf(mainRects[2]);

    expect(menu.handleClick(10, 10)).toEqual({ action: 'none' });
    expect(menu.handleClick(resumeCenter.x, resumeCenter.y)).toEqual({
      action: 'resume',
      sound: 'confirm',
    });
    expect(menu.selectedIndex).toBe(0);

    expect(menu.handleClick(menuCenter.x, menuCenter.y)).toEqual({
      action: 'return_to_menu',
      sound: 'switch',
    });
    expect(menu.selectedIndex).toBe(2);

    expect(menu.handleClick(settingsCenter.x, settingsCenter.y)).toEqual({
      action: 'open_settings',
      sound: 'switch',
    });
    expect(menu.view).toBe('settings');
    expect(menu.hoveredButtonId).toBeNull();

    // Outside click in settings view does nothing
    expect(menu.handleClick(5, 5)).toEqual({ action: 'none' });

    const backRect = getPauseHitRects('settings', 960, 540)[0];
    expect(menu.handleClick(centerOf(backRect).x, centerOf(backRect).y)).toEqual({
      action: 'back',
      sound: 'switch',
    });
    expect(menu.view).toBe('main');
    expect(menu.selectedIndex).toBe(1);
    expect(menu.hoveredButtonId).toBeNull();
  });

  it('supports keyboard navigation across all 3 main options and returning from settings', () => {
    const menu = new PauseMenuController();

    expect(menu.handleKey('Escape')).toEqual({ action: 'resume', sound: 'confirm' });
    expect(menu.handleKey('KeyP')).toEqual({ action: 'resume', sound: 'confirm' });

    expect(menu.handleKey('ArrowDown')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.selectedIndex).toBe(1);
    expect(menu.handleKey('KeyS')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.selectedIndex).toBe(2);
    expect(menu.handleKey('Tab')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.selectedIndex).toBe(0);

    expect(menu.handleKey('ArrowUp')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.selectedIndex).toBe(2);
    expect(menu.handleKey('Enter')).toEqual({ action: 'return_to_menu', sound: 'switch' });
    expect(menu.handleKey('Space')).toEqual({ action: 'return_to_menu', sound: 'switch' });

    expect(menu.handleKey('KeyW')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.selectedIndex).toBe(1);
    expect(menu.handleKey('Enter')).toEqual({ action: 'open_settings', sound: 'switch' });
    expect(menu.view).toBe('settings');

    expect(menu.handleKey('KeyZ')).toEqual({ action: 'none' });
    expect(menu.handleKey('Escape')).toEqual({ action: 'back', sound: 'switch' });
    expect(menu.view).toBe('main');
    expect(menu.selectedIndex).toBe(1);

    expect(menu.handleKey('Space')).toEqual({ action: 'open_settings', sound: 'switch' });
    expect(menu.view).toBe('settings');
    expect(menu.handleKey('Backspace')).toEqual({ action: 'back', sound: 'switch' });
    expect(menu.view).toBe('main');
    expect(menu.selectedIndex).toBe(1);

    expect(menu.handleKey('Enter')).toEqual({ action: 'open_settings', sound: 'switch' });
    expect(menu.handleKey('Enter')).toEqual({ action: 'back', sound: 'switch' });
    expect(menu.view).toBe('main');
    expect(menu.selectedIndex).toBe(1);

    expect(menu.handleKey('Enter')).toEqual({ action: 'open_settings', sound: 'switch' });
    expect(menu.handleKey('Space')).toEqual({ action: 'back', sound: 'switch' });
    expect(menu.view).toBe('main');
    expect(menu.selectedIndex).toBe(1);

    expect(menu.handleKey('KeyW')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.selectedIndex).toBe(0);
    expect(menu.handleKey('Enter')).toEqual({ action: 'resume', sound: 'confirm' });
    expect(menu.handleKey('Space')).toEqual({ action: 'resume', sound: 'confirm' });
    expect(menu.handleKey('KeyZ')).toEqual({ action: 'none' });
  });

  it('updates hover state, syncs selectedIndex on main, tracks last rendered viewport, and resets cleanly', () => {
    const menu = new PauseMenuController();
    const defaultRects = getPauseHitRects('main', 960, 540);

    expect(menu.updateHover(centerOf(defaultRects[1]).x, centerOf(defaultRects[1]).y)).toBe(true);
    expect(menu.hoveredButtonId).toBe('settings');
    expect(menu.selectedIndex).toBe(1);

    expect(menu.updateHover(centerOf(defaultRects[2]).x, centerOf(defaultRects[2]).y)).toBe(true);
    expect(menu.hoveredButtonId).toBe('menu');
    expect(menu.selectedIndex).toBe(2);

    expect(menu.updateHover(centerOf(defaultRects[0]).x, centerOf(defaultRects[0]).y)).toBe(true);
    expect(menu.hoveredButtonId).toBe('resume');
    expect(menu.selectedIndex).toBe(0);

    expect(menu.updateHover(0, 0)).toBe(false);
    expect(menu.hoveredButtonId).toBeNull();

    const { ctx } = createSpyContext();
    menu.render(ctx, 1280, 720, 1.5);
    const largeMenuCenter = centerOf(getPauseHitRects('main', 1280, 720)[2]);
    expect(menu.updateHover(largeMenuCenter.x, largeMenuCenter.y)).toBe(true);
    expect(menu.hoveredButtonId).toBe('menu');
    expect(menu.selectedIndex).toBe(2);

    expect(menu.handleClick(largeMenuCenter.x, largeMenuCenter.y)).toEqual({
      action: 'return_to_menu',
      sound: 'switch',
    });

    // Hover in settings view detects back button without corrupting selectedIndex
    menu.view = 'settings';
    menu.selectedIndex = 1;
    const largeBackCenter = centerOf(getPauseHitRects('settings', 1280, 720)[0]);
    expect(menu.updateHover(largeBackCenter.x, largeBackCenter.y)).toBe(true);
    expect(menu.hoveredButtonId).toBe('back');
    expect(menu.selectedIndex).toBe(1);

    menu.reset();
    expect(menu.view).toBe('main');
    expect(menu.selectedIndex).toBe(0);
    expect(menu.hoveredButtonId).toBeNull();
  });

  it('renders expected texts in main and settings views without any settings controls', () => {
    const menu = new PauseMenuController();

    const mainSpy = createSpyContext();
    menu.render(mainSpy.ctx, 960, 540, 2.0);
    expect(mainSpy.texts).toContain('PAUSA');
    expect(mainSpy.texts).toContain('Resumir');
    expect(mainSpy.texts).toContain('▶');
    expect(mainSpy.texts).toContain('Configuraciones');
    expect(mainSpy.texts).toContain('Volver al menú');
    expect(mainSpy.texts).toContain(
      '[↑/↓] Seleccionar · [Enter] Confirmar · [ESC / P] Resumir · [R] Reiniciar arena',
    );

    menu.view = 'settings';
    const settingsSpy = createSpyContext();
    menu.render(settingsSpy.ctx, 960, 540, 2.5);
    expect(settingsSpy.texts).toContain('Configuraciones');
    expect(settingsSpy.texts).toContain('Próximamente');
    expect(settingsSpy.texts).toContain(
      'Esta sección estará disponible en una futura actualización.',
    );
    expect(settingsSpy.texts).toContain('Volver');
    expect(settingsSpy.texts).toContain('[ESC / Enter] Volver');
  });
});
