import { describe, expect, it, vi } from 'vitest';
import { LEVELS, parseLevel, TILE_SIZE } from '../../levels/levels';
import type { ParsedLevel } from '../../engine/types';
import { renderLevelMap } from '../mapRenderer';

interface SpyCtx {
  ctx: CanvasRenderingContext2D;
  fills: string[];
  strokes: string[];
  saveCount: () => number;
  restoreCount: () => number;
  shadowBlurs: number[];
}

function createHazardOnlyMinimalCtx(): SpyCtx {
  const fills: string[] = [];
  const strokes: string[] = [];
  const shadowBlurs: number[] = [];
  let fillStyle: string | CanvasGradient = '';
  let strokeStyle: string | CanvasGradient = '';
  let shadowBlur = 0;
  const save = vi.fn();
  const restore = vi.fn();

  // Deliberately omits createRadialGradient, ellipse, roundRect, quadraticCurveTo,
  // rotate, clip, and arcTo to prove drawHazardTile uses only universal 2D primitives.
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
    get shadowBlur() {
      return shadowBlur;
    },
    set shadowBlur(val: number) {
      shadowBlur = val;
      shadowBlurs.push(val);
    },
    lineWidth: 1,
    globalAlpha: 1,
    save,
    restore,
    translate: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(() => {
      if (typeof fillStyle === 'string') fills.push(fillStyle.toLowerCase());
    }),
    stroke: vi.fn(() => {
      if (typeof strokeStyle === 'string') strokes.push(strokeStyle.toLowerCase());
    }),
    fillRect: vi.fn(() => {
      if (typeof fillStyle === 'string') fills.push(fillStyle.toLowerCase());
    }),
  };

  return {
    ctx: raw as unknown as CanvasRenderingContext2D,
    fills,
    strokes,
    saveCount: () => save.mock.calls.length,
    restoreCount: () => restore.mock.calls.length,
    shadowBlurs,
  };
}

function createMapMinimalCtx(): SpyCtx {
  const fills: string[] = [];
  const strokes: string[] = [];
  const shadowBlurs: number[] = [];
  let fillStyle: string | CanvasGradient = '';
  let strokeStyle: string | CanvasGradient = '';
  let shadowBlur = 0;
  const save = vi.fn();
  const restore = vi.fn();

  const makeGrad = (): CanvasGradient => ({
    addColorStop: (_offset: number, color: string) => {
      fills.push(color.toLowerCase());
    },
  });

  // Deliberately omits roundRect and shadow helpers; includes only methods used by
  // unrelated floor/wall/altar/portal/prop renderers inside renderLevelMap.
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
    get shadowBlur() {
      return shadowBlur;
    },
    set shadowBlur(val: number) {
      shadowBlur = val;
      shadowBlurs.push(val);
    },
    lineWidth: 1,
    lineCap: 'butt',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    save,
    restore,
    translate: vi.fn(),
    rotate: vi.fn(),
    clip: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arcTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    arc: vi.fn(),
    ellipse: vi.fn(),
    fill: vi.fn(() => {
      if (typeof fillStyle === 'string') fills.push(fillStyle.toLowerCase());
    }),
    stroke: vi.fn(() => {
      if (typeof strokeStyle === 'string') strokes.push(strokeStyle.toLowerCase());
    }),
    fillRect: vi.fn(() => {
      if (typeof fillStyle === 'string') fills.push(fillStyle.toLowerCase());
    }),
    strokeRect: vi.fn(() => {
      if (typeof strokeStyle === 'string') strokes.push(strokeStyle.toLowerCase());
    }),
    createRadialGradient: makeGrad,
  };

  return {
    ctx: raw as unknown as CanvasRenderingContext2D,
    fills,
    strokes,
    saveCount: () => save.mock.calls.length,
    restoreCount: () => restore.mock.calls.length,
    shadowBlurs,
  };
}

function makeSingleTileLevel(biomeIndex: number, tileChar: string): ParsedLevel {
  const baseDef = LEVELS[biomeIndex];
  return parseLevel({
    ...baseDef,
    grid: [tileChar],
  });
}

function makeFloorSurroundedHazard(biomeIndex: number): ParsedLevel {
  const baseDef = LEVELS[biomeIndex];
  return parseLevel({
    ...baseDef,
    grid: ['...', '.~.', '...'],
  });
}

describe('mapRenderer hazard zones', () => {
  const expectedByBiome = [
    {
      index: 0,
      id: 1,
      hazardBase: '#15803d',
      hazardGlow: '#bef264',
      warningRim: '#fde047',
      edgeLip: '#090d16',
    },
    {
      index: 1,
      id: 2,
      hazardBase: '#7e22ce',
      hazardGlow: '#f472b6',
      warningRim: '#f9a8d4',
      edgeLip: '#090d16',
    },
    {
      index: 2,
      id: 3,
      hazardBase: '#dc2626',
      hazardGlow: '#fde047',
      warningRim: '#fde047',
      edgeLip: '#090d16',
    },
  ];

  it.each(expectedByBiome)(
    'renders full level $id cleanly without throwing or using shadowBlur',
    ({ index, hazardBase, warningRim, edgeLip }) => {
      const level = parseLevel(LEVELS[index]);
      const spy = createMapMinimalCtx();

      expect(() =>
        renderLevelMap(
          spy.ctx,
          level,
          0,
          0,
          level.width * level.tileSize,
          level.height * level.tileSize,
          1.4,
          true,
        ),
      ).not.toThrow();

      expect(spy.saveCount()).toBe(spy.restoreCount());
      expect(spy.shadowBlurs).toHaveLength(0);
      expect(spy.fills).toContain(hazardBase);
      expect(spy.fills).toContain(warningRim);
      expect(spy.fills).toContain(edgeLip);
    },
  );

  it.each(expectedByBiome)(
    'renders exposed biome $id hazard tile on ultra-minimal mock with high-contrast warning palette',
    ({ index, hazardBase, hazardGlow, warningRim, edgeLip }) => {
      const singleHazard = makeSingleTileLevel(index, '~');
      const spy = createHazardOnlyMinimalCtx();

      expect(() =>
        renderLevelMap(spy.ctx, singleHazard, 0, 0, TILE_SIZE, TILE_SIZE, 2.25, false),
      ).not.toThrow();

      expect(spy.saveCount()).toBe(spy.restoreCount());
      expect(spy.shadowBlurs).toHaveLength(0);
      expect(spy.fills).toContain(hazardBase);
      expect(spy.fills).toContain(warningRim);
      expect(spy.fills).toContain(edgeLip);
      expect(spy.strokes).toContain(hazardGlow);

      const surroundedHazard = makeFloorSurroundedHazard(index);
      const spy2 = createMapMinimalCtx();
      expect(() =>
        renderLevelMap(
          spy2.ctx,
          surroundedHazard,
          0,
          0,
          TILE_SIZE * 3,
          TILE_SIZE * 3,
          0.75,
          false,
        ),
      ).not.toThrow();
      expect(spy2.saveCount()).toBe(spy2.restoreCount());
      expect(spy2.fills).toContain(hazardBase);
      expect(spy2.fills).toContain(warningRim);
      expect(spy2.fills).toContain(edgeLip);
    },
  );

  it.each(expectedByBiome)(
    'keeps biome $id hazard colors distinct from puddle tiles and dark floors',
    ({ index, hazardBase, hazardGlow, warningRim }) => {
      const level = parseLevel(LEVELS[index]);
      expect(level.palette.hazardBase.toLowerCase()).toBe(hazardBase);
      expect(level.palette.hazardGlow.toLowerCase()).toBe(hazardGlow);
      expect(level.palette.hazardBase.toLowerCase()).not.toBe(
        level.palette.floorBase.toLowerCase(),
      );
      expect(level.palette.hazardBase.toLowerCase()).not.toBe(
        level.palette.floorAlt.toLowerCase(),
      );
      expect(level.palette.hazardBase.toLowerCase()).not.toBe(
        level.palette.floorDetail.toLowerCase(),
      );

      // Render a standalone puddle tile and verify it never shares hazardBase or warningRim
      const puddleLevel = makeSingleTileLevel(index, 'w');
      const puddleSpy = createMapMinimalCtx();
      renderLevelMap(puddleSpy.ctx, puddleLevel, 0, 0, TILE_SIZE, TILE_SIZE, 1.0, false);

      expect(puddleSpy.fills).not.toContain(hazardBase);
      expect(puddleSpy.fills).not.toContain(warningRim);
      expect(puddleSpy.fills).not.toContain('#090d16');
    },
  );

  it('draws no interior border when adjacent tiles are both hazards', () => {
    const level = parseLevel({
      ...LEVELS[0],
      grid: ['~~~', '~~~', '~~~'],
    });
    const spy = createHazardOnlyMinimalCtx();
    renderLevelMap(spy.ctx, level, 0, 0, TILE_SIZE * 3, TILE_SIZE * 3, 1.2, false);

    // Count how many times the outer trench lip (#090d16) is filled:
    // 8 perimeter tiles have 12 exposed edges total (4 corners * 2 + 4 sides * 1)
    // plus 1 fill per tile with exposed edges for angled caution ticks = 20 fills.
    // The center tile (r=1,c=1) has zero exposed edges, so it contributes 0 trench lip fills.
    const lipFills = spy.fills.filter((c) => c === '#090d16').length;
    expect(lipFills).toBe(20);
  });
});
