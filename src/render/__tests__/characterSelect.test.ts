import { describe, expect, it, vi } from 'vitest';
import { CHARACTER_ORDER } from '../../systems/characters';
import { CharacterSelectController } from '../characterSelect';
import {
  drawBlackHole,
  drawClassEmblem,
  drawEngineerTurret,
  type TurretRenderState,
} from '../classEntities';

interface MinimalMockCanvas {
  ctx: CanvasRenderingContext2D;
  texts: string[];
  fillRects: Array<[number, number, number, number]>;
}

/**
 * Ultra-minimal Canvas2D mock:
 * Intentionally omits roundRect, ellipse, createLinearGradient, createRadialGradient,
 * quadraticCurveTo, bezierCurveTo, translate, rotate, measureText, arc, arcTo, setLineDash.
 */
function createMinimalMockCtx(): MinimalMockCanvas {
  const texts: string[] = [];
  const fillRects: Array<[number, number, number, number]> = [];
  const mock = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineJoin: 'miter',
    lineCap: 'butt',
    globalAlpha: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    save: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    fillRect: vi.fn((x: number, y: number, w: number, h: number) => {
      fillRects.push([x, y, w, h]);
    }),
    strokeRect: vi.fn(),
    fillText: vi.fn((text: string) => {
      texts.push(String(text));
    }),
  };

  return {
    ctx: mock as unknown as CanvasRenderingContext2D,
    texts,
    fillRects,
  };
}

describe('CharacterSelectController', () => {
  it('resets to default ninja or explicit valid character and clears invalid values', () => {
    const ctrl = new CharacterSelectController();
    expect(ctrl.selectedCharacter).toBe('ninja');

    ctrl.reset('mage');
    expect(ctrl.selectedCharacter).toBe('mage');

    ctrl.reset('invalid' as never);
    expect(ctrl.selectedCharacter).toBe('ninja');

    ctrl.reset();
    expect(ctrl.selectedCharacter).toBe('ninja');
  });

  it('cycles selection via keyboard arrows, WASD, digits, Enter/Space, and Escape', () => {
    const ctrl = new CharacterSelectController();

    expect(ctrl.handleKey('ArrowRight')).toEqual({ action: 'select', characterId: 'mage' });
    expect(ctrl.handleKey('KeyD')).toEqual({ action: 'select', characterId: 'orc' });
    expect(ctrl.handleKey('ArrowRight')).toEqual({ action: 'select', characterId: 'engineer' });
    expect(ctrl.handleKey('ArrowRight')).toEqual({ action: 'select', characterId: 'ninja' });

    expect(ctrl.handleKey('ArrowLeft')).toEqual({ action: 'select', characterId: 'engineer' });
    expect(ctrl.handleKey('KeyA')).toEqual({ action: 'select', characterId: 'orc' });

    expect(ctrl.handleKey('ArrowDown')).toEqual({ action: 'select', characterId: 'ninja' });
    expect(ctrl.handleKey('KeyS')).toEqual({ action: 'select', characterId: 'orc' });
    expect(ctrl.handleKey('ArrowUp')).toEqual({ action: 'select', characterId: 'ninja' });
    expect(ctrl.handleKey('KeyW')).toEqual({ action: 'select', characterId: 'orc' });

    expect(ctrl.handleKey('Digit1')).toEqual({ action: 'select', characterId: 'ninja' });
    expect(ctrl.handleKey('Digit2')).toEqual({ action: 'select', characterId: 'mage' });
    expect(ctrl.handleKey('Digit3')).toEqual({ action: 'select', characterId: 'orc' });
    expect(ctrl.handleKey('Digit4')).toEqual({ action: 'select', characterId: 'engineer' });

    expect(ctrl.handleKey('Enter')).toEqual({ action: 'start', characterId: 'engineer' });
    expect(ctrl.handleKey('Space')).toEqual({ action: 'start', characterId: 'engineer' });
    expect(ctrl.handleKey('Escape')).toEqual({ action: 'back' });
    expect(ctrl.handleKey('KeyQ')).toEqual({ action: 'none' });
  });

  it('handles hover transitions and clicks on cards, VOLVER, and EMPEZAR PARTIDA at 960x540', () => {
    const ctrl = new CharacterSelectController();
    const viewW = 960;
    const viewH = 540;

    // Outside panel
    expect(ctrl.updateHover(4, 4, viewW, viewH)).toBe(false);
    expect(ctrl.handleClick(4, 4, viewW, viewH)).toEqual({ action: 'none' });

    // Hover and click card 2 (mage) in 4-column layout
    const mageX = 360;
    const mageY = 240;
    expect(ctrl.updateHover(mageX, mageY, viewW, viewH)).toBe(true);
    expect(ctrl.updateHover(mageX, mageY, viewW, viewH)).toBe(false);
    expect(ctrl.handleClick(mageX, mageY, viewW, viewH)).toEqual({
      action: 'select',
      characterId: 'mage',
    });
    expect(ctrl.selectedCharacter).toBe('mage');

    // Click card 4 (engineer)
    expect(ctrl.handleClick(800, 240, viewW, viewH)).toEqual({
      action: 'select',
      characterId: 'engineer',
    });
    expect(ctrl.selectedCharacter).toBe('engineer');

    // Hover and click VOLVER (bottom-left)
    expect(ctrl.updateHover(120, 480, viewW, viewH)).toBe(true);
    expect(ctrl.handleClick(120, 480, viewW, viewH)).toEqual({ action: 'back' });

    // Hover and click EMPEZAR PARTIDA (bottom-right)
    expect(ctrl.updateHover(780, 480, viewW, viewH)).toBe(true);
    expect(ctrl.handleClick(780, 480, viewW, viewH)).toEqual({
      action: 'start',
      characterId: 'engineer',
    });
  });

  it('handles 2x2 grid card clicks on compact 480x320 viewport', () => {
    const ctrl = new CharacterSelectController();
    const viewW = 480;
    const viewH = 320;

    // Top-left = ninja, top-right = mage, bottom-left = orc, bottom-right = engineer
    expect(ctrl.handleClick(120, 100, viewW, viewH)).toEqual({
      action: 'select',
      characterId: 'ninja',
    });
    expect(ctrl.handleClick(360, 100, viewW, viewH)).toEqual({
      action: 'select',
      characterId: 'mage',
    });
    expect(ctrl.handleClick(120, 210, viewW, viewH)).toEqual({
      action: 'select',
      characterId: 'orc',
    });
    expect(ctrl.handleClick(360, 210, viewW, viewH)).toEqual({
      action: 'select',
      characterId: 'engineer',
    });

    expect(ctrl.handleClick(60, 290, viewW, viewH)).toEqual({ action: 'back' });
    expect(ctrl.handleClick(400, 290, viewW, viewH)).toEqual({
      action: 'start',
      characterId: 'engineer',
    });
  });

  it('renders cleanly on minimal Canvas2D mock at both 960x540 and 480x320 with all labels', () => {
    const expectedLabels = [
      'ELIGE TU PERSONAJE',
      'Ninja',
      'Mago',
      'Orko',
      'Ingeniero',
      'Clon de Sombra',
      'Black Hole',
      'Grito Orko',
      'Torreta Automática',
      '[R] Danza Umbría',
      '[R] Supernova Astral',
      '[R] Furia Titánica',
      '[R] Fortaleza Orbital',
      'EMPEZAR PARTIDA',
      'VOLVER',
    ];

    for (const [viewW, viewH] of [
      [960, 540],
      [480, 320],
    ] as const) {
      const ctrl = new CharacterSelectController();
      ctrl.reset('orc');
      ctrl.updateHover(viewW * 0.5, viewH * 0.5, viewW, viewH);
      const { ctx, texts } = createMinimalMockCtx();

      expect(() => ctrl.render(ctx, viewW, viewH, 1.25)).not.toThrow();
      for (const label of expectedLabels) {
        expect(texts).toContain(label);
      }
      expect(texts.some((t) => t.startsWith('CD: '))).toBe(true);
      expect(texts.some((t) => t.endsWith(' Goop'))).toBe(true);
    }
  });
});

describe('classEntities renderers on minimal Canvas2D mock', () => {
  it('draws all 4 class emblems without throwing', () => {
    const { ctx } = createMinimalMockCtx();
    for (const id of CHARACTER_ORDER) {
      expect(() => drawClassEmblem(ctx, 100, 100, 48, id)).not.toThrow();
    }
  });

  it('draws black hole across life ratios without throwing', () => {
    const { ctx } = createMinimalMockCtx();
    expect(() => drawBlackHole(ctx, 200, 160, 26, 120, 0.5, 1)).not.toThrow();
    expect(() => drawBlackHole(ctx, 200, 160, 26, 120, 2.3, 0.4)).not.toThrow();
    expect(() => drawBlackHole(ctx, 200, 160, 26, 120, 4.1, 0.05)).not.toThrow();
  });

  it('draws engineer turret healthy, hurt flash, and muzzle flash without throwing', () => {
    const base: TurretRenderState = {
      x: 120,
      y: 180,
      w: 32,
      h: 34,
      hp: 100,
      maxHp: 120,
      aimAngle: -0.45,
      life: 10,
      maxLife: 16,
    };

    const { ctx } = createMinimalMockCtx();
    expect(() => drawEngineerTurret(ctx, base, 0.7)).not.toThrow();
    expect(() =>
      drawEngineerTurret(ctx, { ...base, hp: 20, hurtFlashTimer: 0.12 }, 1.1),
    ).not.toThrow();
    expect(() =>
      drawEngineerTurret(ctx, { ...base, aimAngle: 2.6, muzzleFlashTimer: 0.09 }, 1.8),
    ).not.toThrow();
  });
});
