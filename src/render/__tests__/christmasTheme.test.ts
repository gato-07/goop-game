import { describe, expect, it, vi } from 'vitest';
import {
  CHRISTMAS_LIGHTS_COLORS,
  drawFestiveLightsGarland,
  drawFestiveSnowfall,
  drawHollySprig,
  drawSantaHat,
  drawSnowCapStrip,
  drawSnowflakeGlyph,
} from '../christmasTheme';
import { renderPlayerSprite, type PlayerRenderState } from '../playerSprite';

interface SpyCtx {
  ctx: CanvasRenderingContext2D;
  fills: string[];
  strokes: string[];
  saveCount: () => number;
  restoreCount: () => number;
  strokeCount: () => number;
}

function createUltraMinimalCtx(): SpyCtx {
  const fills: string[] = [];
  const strokes: string[] = [];
  let fillStyle: string | CanvasGradient = '';
  let strokeStyle: string | CanvasGradient = '';
  const save = vi.fn();
  const restore = vi.fn();
  const stroke = vi.fn(() => {
    if (typeof strokeStyle === 'string') strokes.push(strokeStyle.toLowerCase());
  });

  // Deliberately omits translate, rotate, quadraticCurveTo, createLinearGradient, and arc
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
    lineCap: 'butt',
    lineJoin: 'miter',
    globalAlpha: 1,
    save,
    restore,
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    fill: vi.fn(() => {
      if (typeof fillStyle === 'string') fills.push(fillStyle.toLowerCase());
    }),
    stroke,
    fillRect: vi.fn(),
  };

  return {
    ctx: raw as unknown as CanvasRenderingContext2D,
    fills,
    strokes,
    saveCount: () => save.mock.calls.length,
    restoreCount: () => restore.mock.calls.length,
    strokeCount: () => stroke.mock.calls.length,
  };
}

function createFullCtx(): SpyCtx {
  const fills: string[] = [];
  const strokes: string[] = [];
  let fillStyle: string | CanvasGradient = '';
  let strokeStyle: string | CanvasGradient = '';
  const save = vi.fn();
  const restore = vi.fn();
  const stroke = vi.fn(() => {
    if (typeof strokeStyle === 'string') strokes.push(strokeStyle.toLowerCase());
  });

  const makeGrad = (): CanvasGradient => ({
    addColorStop: (_offset: number, color: string) => {
      fills.push(color.toLowerCase());
    },
  });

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
    lineCap: 'butt',
    lineJoin: 'miter',
    globalAlpha: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    save,
    restore,
    translate: vi.fn(),
    rotate: vi.fn(),
    scale: vi.fn(),
    transform: vi.fn(),
    clip: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    bezierCurveTo: vi.fn(),
    arc: vi.fn(),
    ellipse: vi.fn(),
    roundRect: vi.fn(),
    fill: vi.fn(() => {
      if (typeof fillStyle === 'string') fills.push(fillStyle.toLowerCase());
    }),
    stroke,
    fillRect: vi.fn(),
    fillText: vi.fn(),
    measureText: vi.fn((text: string) => ({ width: text.length * 6 })),
    createLinearGradient: makeGrad,
    createRadialGradient: makeGrad,
  };

  return {
    ctx: raw as unknown as CanvasRenderingContext2D,
    fills,
    strokes,
    saveCount: () => save.mock.calls.length,
    restoreCount: () => restore.mock.calls.length,
    strokeCount: () => stroke.mock.calls.length,
  };
}

describe('christmasTheme primitives', () => {
  it('draws Santa hat cleanly on ultra-minimal mock lacking translate/rotate/quad/gradient/arc', () => {
    const spy = createUltraMinimalCtx();
    expect(() =>
      drawSantaHat(spy.ctx, {
        x: 100,
        y: 80,
        width: 28,
        height: 20,
        tilt: -0.15,
        droop: 3,
        withHolly: true,
      }),
    ).not.toThrow();

    expect(spy.saveCount()).toBe(spy.restoreCount());
    expect(spy.saveCount()).toBeGreaterThanOrEqual(1);
    expect(spy.fills).toContain('#dc2626');
    expect(spy.fills).toContain('#f8fafc');
    expect(spy.fills).toContain('#16a34a');
    expect(spy.fills).toContain('#ef4444');
  });

  it('draws Santa hat on full mock with gradient, flash mode, and stroke=false', () => {
    const normal = createFullCtx();
    drawSantaHat(normal.ctx, {
      x: 50,
      y: 50,
      width: 30,
      height: 22,
      tilt: 0.1,
      droop: 2,
      withHolly: true,
      pomScale: 1.1,
    });
    expect(normal.saveCount()).toBe(normal.restoreCount());
    expect(normal.fills).toContain('#dc2626');
    expect(normal.fills).toContain('#f8fafc');

    const flashed = createFullCtx();
    drawSantaHat(flashed.ctx, {
      x: 50,
      y: 50,
      width: 20,
      height: 15,
      flash: true,
      stroke: false,
    });
    expect(flashed.saveCount()).toBe(flashed.restoreCount());
    expect(flashed.fills).toContain('#fecaca');
    expect(flashed.fills).toContain('#ffffff');
  });

  it('draws festive lights, snowfall, snowflake glyph, snow cap, and holly safely on ultra-minimal mock', () => {
    const lights = createUltraMinimalCtx();
    expect(() =>
      drawFestiveLightsGarland(lights.ctx, 10, 10, 300, 10, 8, 1.5, { sag: 6 }),
    ).not.toThrow();
    expect(lights.saveCount()).toBe(lights.restoreCount());
    for (const c of CHRISTMAS_LIGHTS_COLORS) {
      expect(lights.fills).toContain(c.toLowerCase());
    }

    const noCord = createUltraMinimalCtx();
    drawFestiveLightsGarland(noCord.ctx, 0, 0, 100, 0, 4, 0, { drawCord: false });
    expect(noCord.strokeCount()).toBe(0);

    const snow = createUltraMinimalCtx();
    expect(() => drawFestiveSnowfall(snow.ctx, 960, 540, 2.3, 30, 10, 20)).not.toThrow();
    expect(snow.saveCount()).toBe(snow.restoreCount());
    expect(snow.strokeCount()).toBe(0);
    expect(snow.fills).toContain('#ffffff');

    const cap = createUltraMinimalCtx();
    expect(() => drawSnowCapStrip(cap.ctx, 20, 10, 240, 5, 4)).not.toThrow();
    expect(cap.saveCount()).toBe(cap.restoreCount());
    expect(cap.strokeCount()).toBe(0);
    expect(cap.fills).toContain('#f8fafc');

    const flake = createUltraMinimalCtx();
    expect(() => drawSnowflakeGlyph(flake.ctx, 50, 50, 8, 0.9)).not.toThrow();
    expect(flake.saveCount()).toBe(flake.restoreCount());
    expect(flake.strokeCount()).toBe(6);

    const holly = createUltraMinimalCtx();
    expect(() => drawHollySprig(holly.ctx, 25, 25, 1.0)).not.toThrow();
    expect(holly.saveCount()).toBe(holly.restoreCount());
    expect(holly.fills).toContain('#16a34a');
    expect(holly.fills).toContain('#ef4444');
  });

  it('renders player sprite with festive Christmas scarf and Santa hat cleanly', () => {
    const spy = createFullCtx();
    const state: PlayerRenderState = {
      x: 100,
      y: 120,
      w: 26,
      h: 28,
      vx: 140,
      vy: 0,
      facing: 1,
      grounded: true,
      animTime: 1.2,
      scaleX: 1,
      scaleY: 1,
      invulnTimer: 0,
      dashTimer: 0,
      hurtStunTimer: 0,
      attackVisualTimer: 0,
      activeWeapon: 'blade',
      comboStep: 0,
      displayName: 'Gato',
      nameColor: '#4ade80',
      slotIndex: 0,
    };

    expect(() => renderPlayerSprite(spy.ctx, state)).not.toThrow();
    expect(spy.saveCount()).toBe(spy.restoreCount());
    expect(spy.fills).toContain('#dc2626');
    expect(spy.fills).toContain('#f8fafc');
    expect(spy.strokes.some((s) => s.includes('248, 250, 252'))).toBe(true);
    expect(spy.strokes.some((s) => s.includes('34, 197, 94'))).toBe(true);
  });
});
