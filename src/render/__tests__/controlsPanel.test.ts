import { describe, expect, it, vi } from 'vitest';
import {
  PC_CONTROLS_MAP,
  getControlsHitRects,
  getControlsPanelLayout,
  renderControlsPanel,
} from '../controlsPanel';

function createMinimalSpyContext(): { ctx: CanvasRenderingContext2D; texts: string[] } {
  const texts: string[] = [];
  const gradient = {
    addColorStop: vi.fn(),
  };

  // Deliberately omits roundRect and measureText to verify compatibility with minimal Canvas2D mocks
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

describe('controlsPanel', () => {
  it('defines all 11 PC control bindings', () => {
    expect(PC_CONTROLS_MAP).toHaveLength(11);
    expect(PC_CONTROLS_MAP).toEqual([
      expect.objectContaining({ action: 'Moverse', keys: 'WASD / Flechas' }),
      expect.objectContaining({ action: 'Dash / Esquivar', keys: 'Shift / Espacio / L' }),
      expect.objectContaining({ action: 'Atacar (Combo)', keys: 'Clic Izq / J / X' }),
      expect.objectContaining({ action: 'Hab. Arma (Cargada)', keys: 'Mantener Clic Izq / J / X' }),
      expect.objectContaining({ action: 'Disparo Goop', keys: 'Clic Der / K / C' }),
      expect.objectContaining({ action: 'Magia Elemental', keys: 'Mantener Clic Der / K / C' }),
      expect.objectContaining({ action: 'Habilidad de Clase', keys: 'F / U / V / Clic Medio' }),
      expect.objectContaining({ action: 'Cambiar Arma', keys: 'Q / Tab / 1–4' }),
      expect.objectContaining({ action: 'Pausa / Menú', keys: 'P / Esc' }),
      expect.objectContaining({ action: 'Silenciar Audio', keys: 'M' }),
      expect.objectContaining({ action: 'Definitiva', keys: 'R', accent: '#facc15' }),
    ]);
  });

  it('keeps panel layout and back hit rect cleanly inside desktop and compact viewports', () => {
    for (const [viewW, viewH, yOffset] of [
      [960, 540, 0],
      [960, 540, 16],
      [640, 360, 0],
      [480, 320, 16],
    ]) {
      const layout = getControlsPanelLayout(viewW, viewH, yOffset);
      expect(layout.x).toBeGreaterThanOrEqual(0);
      expect(layout.y).toBeGreaterThanOrEqual(14);
      expect(layout.x + layout.w).toBeLessThanOrEqual(viewW);
      expect(layout.y + layout.h).toBeLessThanOrEqual(viewH - 14);

      const rects = getControlsHitRects(viewW, viewH, yOffset);
      expect(rects).toHaveLength(1);
      const back = rects[0];
      expect(back.id).toBe('back');
      expect(back.h).toBeGreaterThanOrEqual(32);
      expect(back.x).toBeGreaterThanOrEqual(layout.x);
      expect(back.x + back.w).toBeLessThanOrEqual(layout.x + layout.w);
      expect(back.y + back.h).toBeLessThanOrEqual(layout.y + layout.h);
    }
  });

  it('renders heading, all 11 bindings, tip, and back button without using roundRect or measureText', () => {
    const { ctx, texts } = createMinimalSpyContext();
    renderControlsPanel(ctx, 960, 540, false, 0);

    expect(texts).toContain('CONTROLES');
    for (const entry of PC_CONTROLS_MAP) {
      expect(texts).toContain(entry.action);
      expect(texts).toContain(entry.keys);
    }
    expect(texts).toContain(
      'Móvil/Táctil: Joystick + botones · Auto-apuntado PC en Configuraciones',
    );
    expect(texts).toContain('Volver');

    const hoverSpy = createMinimalSpyContext();
    expect(() => renderControlsPanel(hoverSpy.ctx, 480, 320, true, 16)).not.toThrow();
    expect(hoverSpy.texts).toContain('CONTROLES');
    expect(hoverSpy.texts).toContain('Volver');
  });
});
