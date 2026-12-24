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

  it('handles clicking Resumir, Controles, Configuraciones, Volver al menú, outside clicks, and Volver', () => {
    const menu = new PauseMenuController();
    const mainRects = getPauseHitRects('main', 960, 540);
    const resumeCenter = centerOf(mainRects[0]);
    const controlsCenter = centerOf(mainRects[1]);
    const settingsCenter = centerOf(mainRects[2]);
    const menuCenter = centerOf(mainRects[3]);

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
    expect(menu.selectedIndex).toBe(3);

    // Controls view
    expect(menu.handleClick(controlsCenter.x, controlsCenter.y)).toEqual({
      action: 'open_controls',
      sound: 'switch',
    });
    expect(menu.view).toBe('controls');
    expect(menu.hoveredButtonId).toBeNull();
    expect(menu.handleClick(5, 5)).toEqual({ action: 'none' });
    const controlsBack = getPauseHitRects('controls', 960, 540).find((r) => r.id === 'back')!;
    expect(menu.handleClick(centerOf(controlsBack).x, centerOf(controlsBack).y)).toEqual({
      action: 'back',
      sound: 'switch',
    });
    expect(menu.view).toBe('main');
    expect(menu.selectedIndex).toBe(1);

    // Settings view
    expect(menu.handleClick(settingsCenter.x, settingsCenter.y)).toEqual({
      action: 'open_settings',
      sound: 'switch',
    });
    expect(menu.view).toBe('settings');
    expect(menu.hoveredButtonId).toBeNull();

    // Outside click in settings view does nothing
    expect(menu.handleClick(5, 5)).toEqual({ action: 'none' });

    const backRect = getPauseHitRects('settings', 960, 540).find((r) => r.id === 'back')!;
    expect(menu.handleClick(centerOf(backRect).x, centerOf(backRect).y)).toEqual({
      action: 'back',
      sound: 'switch',
    });
    expect(menu.view).toBe('main');
    expect(menu.selectedIndex).toBe(2);
    expect(menu.hoveredButtonId).toBeNull();
  });

  it('supports keyboard navigation across all 4 main options and returning from controls and settings', () => {
    const menu = new PauseMenuController();

    expect(menu.handleKey('Escape')).toEqual({ action: 'resume', sound: 'confirm' });
    expect(menu.handleKey('KeyP')).toEqual({ action: 'resume', sound: 'confirm' });

    expect(menu.handleKey('ArrowDown')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.selectedIndex).toBe(1);
    expect(menu.handleKey('KeyS')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.selectedIndex).toBe(2);
    expect(menu.handleKey('Tab')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.selectedIndex).toBe(3);
    expect(menu.handleKey('Tab')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.selectedIndex).toBe(0);

    expect(menu.handleKey('ArrowUp')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.selectedIndex).toBe(3);
    expect(menu.handleKey('Enter')).toEqual({ action: 'return_to_menu', sound: 'switch' });
    expect(menu.handleKey('Space')).toEqual({ action: 'return_to_menu', sound: 'switch' });

    // Controls via keyboard
    expect(menu.handleKey('KeyW')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.selectedIndex).toBe(2);
    expect(menu.handleKey('KeyW')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.selectedIndex).toBe(1);
    expect(menu.handleKey('Enter')).toEqual({ action: 'open_controls', sound: 'switch' });
    expect(menu.view).toBe('controls');
    expect(menu.handleKey('KeyZ')).toEqual({ action: 'none' });
    expect(menu.handleKey('Escape')).toEqual({ action: 'back', sound: 'switch' });
    expect(menu.view).toBe('main');
    expect(menu.selectedIndex).toBe(1);

    expect(menu.handleKey('Space')).toEqual({ action: 'open_controls', sound: 'switch' });
    expect(menu.handleKey('Backspace')).toEqual({ action: 'back', sound: 'switch' });
    expect(menu.handleKey('Enter')).toEqual({ action: 'open_controls', sound: 'switch' });
    expect(menu.handleKey('Enter')).toEqual({ action: 'back', sound: 'switch' });
    expect(menu.handleKey('Enter')).toEqual({ action: 'open_controls', sound: 'switch' });
    expect(menu.handleKey('Space')).toEqual({ action: 'back', sound: 'switch' });

    // Settings via keyboard
    expect(menu.handleKey('ArrowDown')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.selectedIndex).toBe(2);
    expect(menu.handleKey('Enter')).toEqual({ action: 'open_settings', sound: 'switch' });
    expect(menu.view).toBe('settings');

    expect(menu.handleKey('KeyZ')).toEqual({ action: 'none' });
    expect(menu.handleKey('Escape')).toEqual({ action: 'back', sound: 'switch' });
    expect(menu.view).toBe('main');
    expect(menu.selectedIndex).toBe(2);

    expect(menu.handleKey('Space')).toEqual({ action: 'open_settings', sound: 'switch' });
    expect(menu.view).toBe('settings');
    expect(menu.handleKey('Backspace')).toEqual({ action: 'back', sound: 'switch' });
    expect(menu.view).toBe('main');
    expect(menu.selectedIndex).toBe(2);

    expect(menu.handleKey('Enter')).toEqual({ action: 'open_settings', sound: 'switch' });
    expect(menu.settingsRowIndex).toBe(0);
    expect(menu.handleKey('ArrowDown')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.handleKey('ArrowDown')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.handleKey('ArrowDown')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.settingsRowIndex).toBe(3);
    expect(menu.handleKey('Enter')).toEqual({ action: 'back', sound: 'switch' });
    expect(menu.view).toBe('main');
    expect(menu.selectedIndex).toBe(2);

    expect(menu.handleKey('Enter')).toEqual({ action: 'open_settings', sound: 'switch' });
    expect(menu.handleKey('ArrowUp')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.settingsRowIndex).toBe(3);
    expect(menu.handleKey('Space')).toEqual({ action: 'back', sound: 'switch' });
    expect(menu.view).toBe('main');
    expect(menu.selectedIndex).toBe(2);

    expect(menu.handleKey('KeyW')).toEqual({ action: 'none', sound: 'switch' });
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
    expect(menu.hoveredButtonId).toBe('controls');
    expect(menu.selectedIndex).toBe(1);

    expect(menu.updateHover(centerOf(defaultRects[2]).x, centerOf(defaultRects[2]).y)).toBe(true);
    expect(menu.hoveredButtonId).toBe('settings');
    expect(menu.selectedIndex).toBe(2);

    expect(menu.updateHover(centerOf(defaultRects[3]).x, centerOf(defaultRects[3]).y)).toBe(true);
    expect(menu.hoveredButtonId).toBe('menu');
    expect(menu.selectedIndex).toBe(3);

    expect(menu.updateHover(centerOf(defaultRects[0]).x, centerOf(defaultRects[0]).y)).toBe(true);
    expect(menu.hoveredButtonId).toBe('resume');
    expect(menu.selectedIndex).toBe(0);

    expect(menu.updateHover(0, 0)).toBe(false);
    expect(menu.hoveredButtonId).toBeNull();

    const { ctx } = createSpyContext();
    menu.render(ctx, 1280, 720, 1.5);
    const largeMenuCenter = centerOf(getPauseHitRects('main', 1280, 720)[3]);
    expect(menu.updateHover(largeMenuCenter.x, largeMenuCenter.y)).toBe(true);
    expect(menu.hoveredButtonId).toBe('menu');
    expect(menu.selectedIndex).toBe(3);

    expect(menu.handleClick(largeMenuCenter.x, largeMenuCenter.y)).toEqual({
      action: 'return_to_menu',
      sound: 'switch',
    });

    // Hover in controls view detects back button
    menu.view = 'controls';
    const largeControlsBack = centerOf(getPauseHitRects('controls', 1280, 720)[0]);
    expect(menu.updateHover(largeControlsBack.x, largeControlsBack.y)).toBe(true);
    expect(menu.hoveredButtonId).toBe('back');

    // Hover in settings view detects auto_aim_toggle and back without corrupting selectedIndex
    menu.view = 'settings';
    menu.selectedIndex = 2;
    const autoAimCenter = centerOf(
      getPauseHitRects('settings', 1280, 720).find((r) => r.id === 'auto_aim_toggle')!,
    );
    expect(menu.updateHover(autoAimCenter.x, autoAimCenter.y)).toBe(true);
    expect(menu.hoveredButtonId).toBe('auto_aim_toggle');
    expect(menu.settingsRowIndex).toBe(2);
    expect(menu.selectedIndex).toBe(2);

    const largeBackCenter = centerOf(
      getPauseHitRects('settings', 1280, 720).find((r) => r.id === 'back')!,
    );
    expect(menu.updateHover(largeBackCenter.x, largeBackCenter.y)).toBe(true);
    expect(menu.hoveredButtonId).toBe('back');
    expect(menu.selectedIndex).toBe(2);
    expect(menu.settingsRowIndex).toBe(3);

    menu.reset();
    expect(menu.view).toBe('main');
    expect(menu.selectedIndex).toBe(0);
    expect(menu.settingsRowIndex).toBe(0);
    expect(menu.hoveredButtonId).toBeNull();
  });

  it('keeps all 4 main buttons cleanly inside bounds on desktop and compact viewports', () => {
    for (const [viewW, viewH] of [
      [960, 540],
      [640, 360],
      [480, 320],
    ]) {
      const rects = getPauseHitRects('main', viewW, viewH);
      expect(rects.map((r) => r.id)).toEqual(['resume', 'controls', 'settings', 'menu']);
      for (let i = 1; i < rects.length; i += 1) {
        expect(rects[i].y).toBeGreaterThan(rects[i - 1].y + rects[i - 1].h);
      }
      expect(rects[0].y).toBeGreaterThanOrEqual(40);
      expect(rects[3].y + rects[3].h).toBeLessThanOrEqual(viewH - 28);
    }
  });

  it('renders expected texts in main, controls, and interactive settings views', () => {
    const menu = new PauseMenuController();

    const mainSpy = createSpyContext();
    menu.render(mainSpy.ctx, 960, 540, 2.0);
    expect(mainSpy.texts).toContain('PAUSA');
    expect(mainSpy.texts).toContain('Resumir');
    expect(mainSpy.texts).toContain('▶');
    expect(mainSpy.texts).toContain('Controles');
    expect(mainSpy.texts).toContain('Configuraciones');
    expect(mainSpy.texts).toContain('Volver al menú');
    expect(mainSpy.texts).toContain(
      '[↑/↓] Seleccionar · [Enter] Confirmar · [ESC / P] Resumir · [R] Reiniciar arena',
    );

    menu.view = 'controls';
    const controlsSpy = createSpyContext();
    menu.render(controlsSpy.ctx, 960, 540, 2.2);
    expect(controlsSpy.texts).toContain('CONTROLES');
    expect(controlsSpy.texts).toContain('Atacar (Combo)');
    expect(controlsSpy.texts).toContain('Volver');

    menu.view = 'settings';
    const settingsSpy = createSpyContext();
    menu.render(settingsSpy.ctx, 960, 540, 2.5, {
      volume: 0.8,
      touchControlsMode: 'auto',
      pcAutoAim: false,
    });
    expect(settingsSpy.texts).toContain('CONFIGURACIONES');
    expect(settingsSpy.texts).toContain('Volumen');
    expect(settingsSpy.texts).toContain('80%');
    expect(settingsSpy.texts).toContain('Controles táctiles');
    expect(settingsSpy.texts).toContain('Auto (Solo táctil)');
    expect(settingsSpy.texts).toContain('Auto-apuntado (PC)');
    expect(settingsSpy.texts).toContain('Desactivado');
    expect(settingsSpy.texts).toContain(
      'Apunta solo al enemigo más cercano (ideal sin ratón)',
    );
    expect(settingsSpy.texts).toContain('Volver');
    expect(settingsSpy.texts).toContain('[↑/↓] Elegir · [←/→] Ajustar · [Esc] Volver');

    const mutedSpy = createSpyContext();
    menu.render(mutedSpy.ctx, 960, 540, 2.6, {
      volume: 0,
      touchControlsMode: 'off',
      pcAutoAim: true,
    });
    expect(mutedSpy.texts).toContain('MUTE');
    expect(mutedSpy.texts).toContain('Desactivados');
    expect(mutedSpy.texts).toContain('Activado (Sin ratón)');
  });

  it('supports volume clicks, bar clicks, touch toggle, auto-aim toggle, and keyboard adjustments in settings', () => {
    const menu = new PauseMenuController();
    menu.view = 'settings';
    menu.setSettingsState({ volume: 0.6, touchControlsMode: 'auto', pcAutoAim: false });

    const rects = getPauseHitRects('settings', 960, 540);
    const volDown = rects.find((r) => r.id === 'vol_down')!;
    const volBar = rects.find((r) => r.id === 'vol_bar')!;
    const volUp = rects.find((r) => r.id === 'vol_up')!;
    const touchToggle = rects.find((r) => r.id === 'touch_toggle')!;
    const autoAimToggle = rects.find((r) => r.id === 'auto_aim_toggle')!;

    expect(menu.handleClick(centerOf(volDown).x, centerOf(volDown).y)).toEqual({
      action: 'none',
      sound: 'switch',
      settingsChange: { volume: 0.5 },
    });
    expect(menu.handleClick(centerOf(volUp).x, centerOf(volUp).y)).toEqual({
      action: 'none',
      sound: 'switch',
      settingsChange: { volume: 0.6 },
    });
    expect(menu.handleClick(volBar.x + volBar.w * 0.75, centerOf(volBar).y)).toEqual({
      action: 'none',
      sound: 'switch',
      settingsChange: { volume: 0.75 },
    });
    expect(menu.handleClick(centerOf(touchToggle).x, centerOf(touchToggle).y)).toEqual({
      action: 'none',
      sound: 'switch',
      settingsChange: { touchControlsMode: 'on' },
    });

    // Click auto_aim_toggle (row 2)
    expect(menu.handleClick(centerOf(autoAimToggle).x, centerOf(autoAimToggle).y)).toEqual({
      action: 'none',
      sound: 'switch',
      settingsChange: { pcAutoAim: true },
    });
    expect(menu.settingsRowIndex).toBe(2);

    // Keyboard toggle on row 2
    expect(menu.handleKey('ArrowLeft')).toEqual({
      action: 'none',
      sound: 'switch',
      settingsChange: { pcAutoAim: false },
    });
    expect(menu.handleKey('ArrowRight')).toEqual({
      action: 'none',
      sound: 'switch',
      settingsChange: { pcAutoAim: true },
    });
    expect(menu.handleKey('KeyA')).toEqual({
      action: 'none',
      sound: 'switch',
      settingsChange: { pcAutoAim: false },
    });
    expect(menu.handleKey('KeyD')).toEqual({
      action: 'none',
      sound: 'switch',
      settingsChange: { pcAutoAim: true },
    });
    expect(menu.handleKey('Enter')).toEqual({
      action: 'none',
      sound: 'switch',
      settingsChange: { pcAutoAim: false },
    });
    expect(menu.handleKey('Space')).toEqual({
      action: 'none',
      sound: 'switch',
      settingsChange: { pcAutoAim: true },
    });

    // Up to row 1 (touch toggle)
    expect(menu.handleKey('ArrowUp')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.settingsRowIndex).toBe(1);
    expect(menu.handleKey('Enter')).toEqual({
      action: 'none',
      sound: 'switch',
      settingsChange: { touchControlsMode: 'off' },
    });
    expect(menu.handleKey('ArrowLeft')).toEqual({
      action: 'none',
      sound: 'switch',
      settingsChange: { touchControlsMode: 'on' },
    });

    // Up to row 0 (volume)
    expect(menu.handleKey('ArrowUp')).toEqual({ action: 'none', sound: 'switch' });
    expect(menu.settingsRowIndex).toBe(0);
    expect(menu.handleKey('KeyA')).toEqual({
      action: 'none',
      sound: 'switch',
      settingsChange: { volume: 0.65 },
    });
    expect(menu.handleKey('KeyD')).toEqual({
      action: 'none',
      sound: 'switch',
      settingsChange: { volume: 0.75 },
    });
  });
});
