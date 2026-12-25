import { describe, expect, it, vi } from 'vitest';
import {
  drawRedBossOrb,
  drawRedOrbTouchActionButton,
  type RedOrbButtonRect,
} from '../redBossOrb';

interface SpyCtx {
  ctx: CanvasRenderingContext2D;
  fills: string[];
  strokes: string[];
  texts: string[];
  saveCount: () => number;
  restoreCount: () => number;
  forbiddenCalls: string[];
}

const FORBIDDEN_METHODS = [
  'ellipse',
  'roundRect',
  'createLinearGradient',
  'createRadialGradient',
  'quadraticCurveTo',
  'translate',
  'rotate',
] as const;

function createUltraMinimalCtx(includeOptional = false): SpyCtx {
  const fills: string[] = [];
  const strokes: string[] = [];
  const texts: string[] = [];
  const forbiddenCalls: string[] = [];
  let fillStyle: string | CanvasGradient = '';
  let strokeStyle: string | CanvasGradient = '';
  const save = vi.fn();
  const restore = vi.fn();

  const raw: Record<string, unknown> = {
    get fillStyle() {
      return fillStyle;
    },
    set fillStyle(val: string | CanvasGradient) {
      fillStyle = val;
    },
    get strokeStyle() {
      return strokeStyle;
    },
    set strokeStyle(val: string | CanvasGradient) {
      strokeStyle = val;
    },
    lineWidth: 1,
    globalAlpha: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    save,
    restore,
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    fill: vi.fn(() => {
      if (typeof fillStyle === 'string') {
        fills.push(fillStyle.toLowerCase());
      }
    }),
    stroke: vi.fn(() => {
      if (typeof strokeStyle === 'string') {
        strokes.push(strokeStyle.toLowerCase());
      }
    }),
    fillRect: vi.fn(() => {
      if (typeof fillStyle === 'string') {
        fills.push(fillStyle.toLowerCase());
      }
    }),
    strokeRect: vi.fn(() => {
      if (typeof strokeStyle === 'string') {
        strokes.push(strokeStyle.toLowerCase());
      }
    }),
    fillText: vi.fn((text: string) => {
      texts.push(text);
    }),
  };

  if (includeOptional) {
    raw.arc = vi.fn();
    raw.arcTo = vi.fn();
    raw.measureText = vi.fn((text: string) => ({ width: text.length * 6.2 }));
    for (const method of FORBIDDEN_METHODS) {
      raw[method] = vi.fn(() => {
        forbiddenCalls.push(method);
      });
    }
  }

  return {
    ctx: raw as unknown as CanvasRenderingContext2D,
    fills,
    strokes,
    texts,
    saveCount: () => save.mock.calls.length,
    restoreCount: () => restore.mock.calls.length,
    forbiddenCalls,
  };
}

describe('redBossOrb renderer', () => {
  it('draws unactivated orb far from player on ultra-minimal mock without arc/arcTo/measureText', () => {
    const spy = createUltraMinimalCtx(false);

    expect(() => drawRedBossOrb(spy.ctx, 240, 180, 1.25, false, false, false)).not.toThrow();

    expect(spy.saveCount()).toBe(spy.restoreCount());
    expect(spy.saveCount()).toBeGreaterThanOrEqual(1);
    expect(spy.fills).toContain('#0f172a');
    expect(spy.fills).toContain('#dc2626');
    expect(spy.fills).toContain('#ef4444');
    expect(spy.fills).toContain('#fca5a5');
    expect(spy.fills).toContain('#ffffff');
    expect(spy.strokes).toContain('#7f1d1d');
    expect(spy.texts).toContain('● ORBE ROJO · INVOCAR JEFE');
    expect(spy.texts).not.toContain('[E] Invocar Jefe (Cofre Épico+)');
    expect(spy.texts).not.toContain('TOCA PARA INVOCAR JEFE');
  });

  it('draws PC prompt pill when unactivated and nearPlayer with touchMode=false', () => {
    const spy = createUltraMinimalCtx(false);

    expect(() => drawRedBossOrb(spy.ctx, 300, 200, 0.5, false, true, false)).not.toThrow();

    expect(spy.saveCount()).toBe(spy.restoreCount());
    expect(spy.texts).toContain('● ORBE ROJO · INVOCAR JEFE');
    expect(spy.texts).toContain('[E] Invocar Jefe (Cofre Épico+)');
    expect(spy.texts).not.toContain('TOCA PARA INVOCAR JEFE');
  });

  it('draws touch prompt pill when unactivated and nearPlayer with touchMode=true', () => {
    const spy = createUltraMinimalCtx(false);

    expect(() => drawRedBossOrb(spy.ctx, 300, 200, 2.0, false, true, true)).not.toThrow();

    expect(spy.saveCount()).toBe(spy.restoreCount());
    expect(spy.texts).toContain('● ORBE ROJO · INVOCAR JEFE');
    expect(spy.texts).toContain('TOCA PARA INVOCAR JEFE');
    expect(spy.texts).not.toContain('[E] Invocar Jefe (Cofre Épico+)');
  });

  it('draws spent cracked pedestal with no orb, label, or prompt when activated=true', () => {
    const spyFar = createUltraMinimalCtx(false);
    expect(() => drawRedBossOrb(spyFar.ctx, 180, 140, 3.1, true, false, false)).not.toThrow();
    expect(spyFar.saveCount()).toBe(spyFar.restoreCount());
    expect(spyFar.texts).toHaveLength(0);
    expect(spyFar.fills).toContain('#0f172a');
    expect(spyFar.fills).not.toContain('#dc2626');
    expect(spyFar.fills).not.toContain('#ef4444');
    expect(spyFar.fills).not.toContain('#fca5a5');
    expect(spyFar.fills).not.toContain('#ffffff');

    const spyNear = createUltraMinimalCtx(false);
    expect(() => drawRedBossOrb(spyNear.ctx, 180, 140, 3.1, true, true, true)).not.toThrow();
    expect(spyNear.saveCount()).toBe(spyNear.restoreCount());
    expect(spyNear.texts).toHaveLength(0);
    expect(spyNear.fills).not.toContain('#dc2626');
    expect(spyNear.fills).not.toContain('#ef4444');
  });

  it('never invokes forbidden Canvas2D APIs when optional APIs exist', () => {
    const spy = createUltraMinimalCtx(true);

    drawRedBossOrb(spy.ctx, 200, 160, 0.8, false, true, false);
    drawRedBossOrb(spy.ctx, 200, 160, 1.4, false, true, true);
    drawRedBossOrb(spy.ctx, 200, 160, 2.2, true, true, false);
    drawRedOrbTouchActionButton(spy.ctx, 960, 540, 1.5);

    expect(spy.forbiddenCalls).toEqual([]);
    expect(spy.saveCount()).toBe(spy.restoreCount());
    expect(spy.ctx.shadowBlur).toBeUndefined();
  });

  it('draws touch action button with valid in-bounds rect on desktop (960x540) and narrow mobile (480x320)', () => {
    const cases: Array<{ viewW: number; viewH: number }> = [
      { viewW: 960, viewH: 540 },
      { viewW: 480, viewH: 320 },
    ];

    for (const { viewW, viewH } of cases) {
      const spy = createUltraMinimalCtx(false);
      const rect: RedOrbButtonRect = drawRedOrbTouchActionButton(spy.ctx, viewW, viewH, 1.1);

      expect(spy.saveCount()).toBe(spy.restoreCount());
      expect(spy.texts).toContain('INVOCAR JEFE · COFRE ÉPICO+');

      const expectedW = Math.min(264, Math.max(190, viewW - 80));
      const expectedH = 44;
      const expectedX = (viewW - expectedW) / 2;
      const expectedY = Math.max(76, Math.min(viewH - 122, Math.floor(viewH * 0.72)));

      expect(rect).toEqual({
        x: expectedX,
        y: expectedY,
        w: expectedW,
        h: expectedH,
      });

      expect(rect.x).toBeGreaterThanOrEqual(0);
      expect(rect.y).toBeGreaterThanOrEqual(0);
      expect(rect.x + rect.w).toBeLessThanOrEqual(viewW);
      expect(rect.y + rect.h).toBeLessThanOrEqual(viewH);
    }
  });
});
