import { describe, expect, it, vi } from 'vitest';
import type { ElementType } from '../../engine/types';
import {
  drawElementIcon,
  drawGoopPortrait,
  drawHeartIcon,
  drawManaDropIcon,
  drawOrbCoinIcon,
  drawStatIcon,
  drawWeaponIcon,
} from '../rpgIcons';
import type { RpgStatIconKind, WeaponIconKind } from '../rpgIcons';

interface MinimalCanvasMock {
  ctx: CanvasRenderingContext2D;
  fillTextCalls: string[];
  saveCount: () => number;
  restoreCount: () => number;
  fillCount: () => number;
  strokeCount: () => number;
}

function createMinimalCtxMock(): MinimalCanvasMock {
  const fillTextCalls: string[] = [];
  const save = vi.fn();
  const restore = vi.fn();
  const fill = vi.fn();
  const stroke = vi.fn();

  // Deliberately omits `roundRect`, `ellipse`, and gradient helpers
  // to guarantee compatibility with minimal test mocks.
  const raw: Record<string, unknown> = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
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
    arc: vi.fn(),
    arcTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    fill,
    stroke,
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    scale: vi.fn(),
    fillText: vi.fn((text: string) => {
      fillTextCalls.push(text);
    }),
    measureText: vi.fn((text: string) => ({ width: text.length * 6 })),
  };

  return {
    ctx: raw as unknown as CanvasRenderingContext2D,
    fillTextCalls,
    saveCount: () => save.mock.calls.length,
    restoreCount: () => restore.mock.calls.length,
    fillCount: () => fill.mock.calls.length,
    strokeCount: () => stroke.mock.calls.length,
  };
}

describe('rpgIcons Canvas2D helpers', () => {
  it('draws Goop portrait medallion with ARENA ribbon in normal and low-HP states without roundRect', () => {
    const mock = createMinimalCtxMock();
    expect('roundRect' in mock.ctx).toBe(false);

    drawGoopPortrait(mock.ctx, 48, 48, 26, {
      activeElement: 'magma',
      hpRatio: 0.85,
      arenaNumber: 3,
      animTime: 1.25,
    });

    drawGoopPortrait(mock.ctx, 120, 48, 26, {
      activeElement: 'cryo',
      hpRatio: 0.2,
      arenaNumber: 7,
      animTime: 2.5,
      accentColor: '#38bdf8',
    });

    expect(mock.fillTextCalls).toContain('ARENA 3');
    expect(mock.fillTextCalls).toContain('ARENA 7');
    expect(mock.saveCount()).toBe(mock.restoreCount());
    expect(mock.fillCount()).toBeGreaterThan(10);
    expect(mock.strokeCount()).toBeGreaterThan(6);
  });

  it.each(['ninja', 'mage', 'orc', 'engineer'] as const)(
    'draws class-matched Goop portrait for characterId="%s" in normal and low-HP states without throwing',
    (characterId) => {
      const mock = createMinimalCtxMock();
      expect('roundRect' in mock.ctx).toBe(false);

      expect(() =>
        drawGoopPortrait(mock.ctx, 48, 48, 26, {
          activeElement: 'none',
          hpRatio: 0.9,
          arenaNumber: 2,
          animTime: 1.1,
          characterId,
        }),
      ).not.toThrow();

      expect(() =>
        drawGoopPortrait(mock.ctx, 120, 48, 26, {
          activeElement: 'voltaic',
          hpRatio: 0.2,
          arenaNumber: 5,
          animTime: 2.3,
          characterId,
        }),
      ).not.toThrow();

      expect(mock.fillTextCalls).toContain('ARENA 2');
      expect(mock.fillTextCalls).toContain('ARENA 5');
      expect(mock.saveCount()).toBe(mock.restoreCount());
      expect(mock.fillCount()).toBeGreaterThan(12);
      expect(mock.strokeCount()).toBeGreaterThan(8);
    },
  );

  it.each(['full', 'half', 'empty'] as const)(
    'draws heart icon cleanly for fillState="%s"',
    (fillState) => {
      const mock = createMinimalCtxMock();
      expect(() => drawHeartIcon(mock.ctx, 20, 20, 16, fillState)).not.toThrow();
      expect(mock.saveCount()).toBe(1);
      expect(mock.restoreCount()).toBe(1);
      expect(mock.fillCount()).toBeGreaterThan(0);
      expect(mock.strokeCount()).toBeGreaterThan(0);
    },
  );

  it('draws mana droplet and golden orb coin icons cleanly', () => {
    const mock = createMinimalCtxMock();
    expect(() => drawManaDropIcon(mock.ctx, 16, 16, 16)).not.toThrow();
    expect(() => drawOrbCoinIcon(mock.ctx, 40, 16, 16)).not.toThrow();
    expect(mock.saveCount()).toBe(2);
    expect(mock.restoreCount()).toBe(2);
    expect(mock.fillCount()).toBeGreaterThan(5);
    expect(mock.strokeCount()).toBeGreaterThan(1);
  });

  it.each<ElementType>(['none', 'acid', 'magma', 'cryo', 'voltaic'])(
    'draws element icon cleanly for element="%s"',
    (element) => {
      const mock = createMinimalCtxMock();
      expect(() => drawElementIcon(mock.ctx, 24, 24, 20, element)).not.toThrow();
      expect(mock.saveCount()).toBe(1);
      expect(mock.restoreCount()).toBe(1);
      expect(mock.fillCount() + mock.strokeCount()).toBeGreaterThan(2);
    },
  );

  it.each<WeaponIconKind>(['blade', 'whip', 'hammer', 'boomerang'])(
    'draws weapon icon cleanly for weapon="%s"',
    (weapon) => {
      const mock = createMinimalCtxMock();
      expect(() => drawWeaponIcon(mock.ctx, 24, 24, 20, weapon)).not.toThrow();
      expect(mock.saveCount()).toBe(1);
      expect(mock.restoreCount()).toBe(1);
      expect(mock.fillCount() + mock.strokeCount()).toBeGreaterThan(3);
    },
  );

  it.each<RpgStatIconKind>(['hp', 'pwr', 'mov', 'crit', 'energy', 'cd'])(
    'draws stat icon cleanly for stat="%s"',
    (stat) => {
      const mock = createMinimalCtxMock();
      expect(() => drawStatIcon(mock.ctx, 16, 16, 14, stat)).not.toThrow();
      expect(mock.saveCount()).toBe(mock.restoreCount());
      expect(mock.saveCount()).toBeGreaterThan(0);
      expect(mock.fillCount() + mock.strokeCount()).toBeGreaterThan(1);
    },
  );
});
