import { describe, expect, it, vi } from 'vitest';
import { EndScreenController, getEndScreenHitRects } from '../endScreen';

interface SpyContextResult {
  ctx: CanvasRenderingContext2D;
  texts: string[];
  fills: string[];
  strokes: string[];
  arcTo: ReturnType<typeof vi.fn>;
  save: ReturnType<typeof vi.fn>;
  restore: ReturnType<typeof vi.fn>;
}

function createMinimalSpyContext(): SpyContextResult {
  const texts: string[] = [];
  const fills: string[] = [];
  const strokes: string[] = [];
  const gradient = {
    addColorStop: vi.fn(),
  };

  let fillStyle: string | CanvasGradient = '';
  let strokeStyle: string | CanvasGradient = '';

  const save = vi.fn();
  const restore = vi.fn();
  const arcTo = vi.fn();

  // Intentionally omits ctx.roundRect to verify fallback path using arcTo.
  const mock = {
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
    font: '',
    textAlign: 'left' as CanvasTextAlign,
    textBaseline: 'alphabetic' as CanvasTextBaseline,
    globalAlpha: 1,
    shadowColor: '',
    shadowBlur: 0,
    save,
    restore,
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arcTo,
    fill: vi.fn(() => {
      if (typeof fillStyle === 'string') {
        fills.push(fillStyle);
      }
    }),
    stroke: vi.fn(() => {
      if (typeof strokeStyle === 'string') {
        strokes.push(strokeStyle);
      }
    }),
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
    fills,
    strokes,
    arcTo,
    save,
    restore,
  };
}

function centerOf(rect: { x: number; y: number; w: number; h: number }): { x: number; y: number } {
  return {
    x: rect.x + rect.w / 2,
    y: rect.y + rect.h / 2,
  };
}

function overlaps(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

describe('getEndScreenHitRects', () => {
  const viewports: Array<[number, number]> = [
    [1280, 720],
    [960, 540],
    [640, 360],
    [568, 320],
    [360, 640],
    [320, 568],
    [260, 200],
  ];

  it('returns non-overlapping, in-bounds, touch-friendly retry and menu hit rects', () => {
    for (const [viewW, viewH] of viewports) {
      const rects = getEndScreenHitRects(viewW, viewH);
      expect(rects).toHaveLength(2);

      const retry = rects.find((r) => r.id === 'retry');
      const menu = rects.find((r) => r.id === 'menu');
      expect(retry).toBeDefined();
      expect(menu).toBeDefined();
      if (!retry || !menu) continue;

      for (const rect of [retry, menu]) {
        expect(rect.w).toBeGreaterThan(0);
        expect(rect.h).toBeGreaterThanOrEqual(48);
        expect(rect.x).toBeGreaterThanOrEqual(0);
        expect(rect.y).toBeGreaterThanOrEqual(0);
        expect(rect.x + rect.w).toBeLessThanOrEqual(viewW);
        expect(rect.y + rect.h).toBeLessThanOrEqual(viewH);
      }

      expect(overlaps(retry, menu)).toBe(false);
      expect(retry.x + retry.w).toBeLessThanOrEqual(menu.x);
    }
  });
});

describe('EndScreenController', () => {
  it('updates hover state, handles clicks, and resets cleanly', () => {
    const controller = new EndScreenController();
    const viewW = 960;
    const viewH = 540;
    const rects = getEndScreenHitRects(viewW, viewH);
    const retry = rects.find((r) => r.id === 'retry')!;
    const menu = rects.find((r) => r.id === 'menu')!;
    const retryCenter = centerOf(retry);
    const menuCenter = centerOf(menu);
    const gapX = (retry.x + retry.w + menu.x) / 2;

    expect(controller.hoveredButtonId).toBeNull();

    expect(controller.updateHover(retryCenter.x, retryCenter.y, viewW, viewH)).toBe('retry');
    expect(controller.hoveredButtonId).toBe('retry');

    expect(controller.updateHover(menuCenter.x, menuCenter.y, viewW, viewH)).toBe('menu');
    expect(controller.hoveredButtonId).toBe('menu');

    expect(controller.updateHover(gapX, retryCenter.y, viewW, viewH)).toBeNull();
    expect(controller.hoveredButtonId).toBeNull();

    expect(controller.updateHover(10, 10, viewW, viewH)).toBeNull();
    expect(controller.hoveredButtonId).toBeNull();

    expect(controller.handleClick(retryCenter.x, retryCenter.y, viewW, viewH)).toBe('retry');
    expect(controller.handleClick(menuCenter.x, menuCenter.y, viewW, viewH)).toBe('menu');
    expect(controller.handleClick(gapX, retryCenter.y, viewW, viewH)).toBe('none');
    expect(controller.handleClick(10, 10, viewW, viewH)).toBe('none');

    controller.updateHover(retryCenter.x, retryCenter.y, viewW, viewH);
    expect(controller.hoveredButtonId).toBe('retry');
    controller.reset();
    expect(controller.hoveredButtonId).toBeNull();
  });

  it('renders victory and defeat screens with a minimal Canvas2D mock lacking roundRect', () => {
    const controller = new EndScreenController();

    const victorySpy = createMinimalSpyContext();
    controller.render(victorySpy.ctx, 960, 540, {
      victory: true,
      score: 1250,
      arena: 4,
    });
    expect(victorySpy.texts).toContain('¡VICTORIA TOTAL!');
    expect(victorySpy.texts).toContain('Puntaje final: 1250  ·  Arena alcanzada: 4');
    expect(victorySpy.texts).toContain('Reintentar');
    expect(victorySpy.texts).toContain('Volver al menú');
    expect(victorySpy.texts).toContain('Espacio / R: Reintentar  ·  Esc: Menú principal');
    expect(victorySpy.arcTo).toHaveBeenCalled();
    expect(victorySpy.save.mock.calls.length).toBe(victorySpy.restore.mock.calls.length);

    const defeatSpy = createMinimalSpyContext();
    controller.render(defeatSpy.ctx, 960, 540, {
      victory: false,
      score: 340,
      arena: 2,
      statusLine: '   ',
    });
    expect(defeatSpy.texts).toContain('DERROTADO');
    expect(defeatSpy.texts).toContain('Puntaje final: 340  ·  Arena alcanzada: 2');
    expect(defeatSpy.texts).toContain('Reintentar');
    expect(defeatSpy.texts).toContain('Volver al menú');
    expect(defeatSpy.texts).toContain('Espacio / R: Reintentar  ·  Esc: Menú principal');
    expect(defeatSpy.texts).not.toContain('   ');
    expect(defeatSpy.strokes[0]).not.toBe(victorySpy.strokes[0]);
    expect(defeatSpy.save.mock.calls.length).toBe(defeatSpy.restore.mock.calls.length);
  });

  it('renders optional statusLine with distinct tints for ok, error, and neutral tones', () => {
    const controller = new EndScreenController();

    const okSpy = createMinimalSpyContext();
    controller.render(okSpy.ctx, 960, 540, {
      victory: true,
      score: 2000,
      arena: 5,
      statusLine: 'Puntuación guardada',
      statusTone: 'ok',
    });

    const errSpy = createMinimalSpyContext();
    controller.render(errSpy.ctx, 960, 540, {
      victory: false,
      score: 120,
      arena: 1,
      statusLine: 'Error de red',
      statusTone: 'error',
    });

    const neutralSpy = createMinimalSpyContext();
    controller.render(neutralSpy.ctx, 960, 540, {
      victory: false,
      score: 120,
      arena: 1,
      statusLine: 'Guardando puntuación...',
    });

    expect(okSpy.texts).toContain('Puntuación guardada');
    expect(errSpy.texts).toContain('Error de red');
    expect(neutralSpy.texts).toContain('Guardando puntuación...');

    // Card stroke is index 0; status pill stroke is index 1.
    expect(okSpy.strokes[1]).not.toBe(errSpy.strokes[1]);
    expect(errSpy.strokes[1]).not.toBe(neutralSpy.strokes[1]);
    expect(okSpy.strokes[1]).not.toBe(neutralSpy.strokes[1]);
  });

  it('highlights hovered retry and menu buttons', () => {
    const controller = new EndScreenController();

    const idleSpy = createMinimalSpyContext();
    controller.render(idleSpy.ctx, 960, 540, { victory: true, score: 500, arena: 2 });

    controller.hoveredButtonId = 'retry';
    const retryHoverSpy = createMinimalSpyContext();
    controller.render(retryHoverSpy.ctx, 960, 540, { victory: true, score: 500, arena: 2 });
    expect(retryHoverSpy.strokes).not.toEqual(idleSpy.strokes);

    controller.hoveredButtonId = 'menu';
    const menuHoverSpy = createMinimalSpyContext();
    controller.render(menuHoverSpy.ctx, 960, 540, { victory: true, score: 500, arena: 2 });
    expect(menuHoverSpy.strokes).not.toEqual(idleSpy.strokes);
  });
});
