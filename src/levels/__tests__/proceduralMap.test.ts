import { describe, expect, it } from 'vitest';
import type { ParsedLevel, WaveDefinition } from '../../engine/types';
import { LEVELS, TILE_SIZE } from '../levels';
import {
  PROCEDURAL_HEIGHT,
  PROCEDURAL_LAYOUTS,
  PROCEDURAL_WIDTH,
  createSeededRng,
  deriveArenaSeed,
  generateProceduralLevel,
  getBiomeIdForArena,
  type ProceduralLayoutKind,
} from '../proceduralMap';

const SAMPLE_WAVES: WaveDefinition[] = [
  {
    delay: 2,
    spawns: [
      { kind: 'crawler', count: 4 },
      { kind: 'spitter', count: 2 },
    ],
  },
  {
    delay: 10,
    spawns: [
      { kind: 'jumper', count: 3 },
      { kind: 'charger', count: 2 },
    ],
  },
];

const TEST_SEEDS: readonly number[] = [
  1, 7, 13, 42, 99, 137, 256, 512, 1024, 1337, 2026, 4099, 7777, 9999,
  12345, 31415, 54321, 65535, 98765, 111111, 271828, 8675309, 0xdeadbeef, 0xcafebabe,
  0x12345678, 0x9e3779b9,
];

const TEST_ARENAS: readonly number[] = [1, 2, 3, 4, 6, 10];

function computeBfsReachable(level: ParsedLevel): boolean[][] {
  const visited: boolean[][] = Array.from({ length: level.height }, () =>
    Array<boolean>(level.width).fill(false),
  );
  const startC = Math.floor(level.playerSpawn.x / level.tileSize);
  const startR = Math.floor(level.playerSpawn.y / level.tileSize);

  const isWalkable = (r: number, c: number): boolean => {
    const tile = level.tiles[r][c];
    return tile !== 'wall' && tile !== 'hazard';
  };

  if (!isWalkable(startR, startC)) {
    return visited;
  }

  const queue: [number, number][] = [[startR, startC]];
  visited[startR][startC] = true;
  let head = 0;

  while (head < queue.length) {
    const [r, c] = queue[head++];
    for (const [nr, nc] of [
      [r - 1, c],
      [r + 1, c],
      [r, c - 1],
      [r, c + 1],
    ] as const) {
      if (nr < 0 || nr >= level.height || nc < 0 || nc >= level.width) continue;
      if (visited[nr][nc] || !isWalkable(nr, nc)) continue;
      visited[nr][nc] = true;
      queue.push([nr, nc]);
    }
  }

  return visited;
}

function collisionSignature(level: ParsedLevel): string {
  let out = '';
  for (let r = 0; r < level.height; r++) {
    for (let c = 0; c < level.width; c++) {
      const tile = level.tiles[r][c];
      out += tile === 'wall' ? '#' : tile === 'hazard' ? '~' : '.';
    }
  }
  return out;
}

describe('proceduralMap', () => {
  it('produces deterministic mulberry32 sequences in [0, 1)', () => {
    const a = createSeededRng(42);
    const b = createSeededRng(42);
    const c = createSeededRng(43);

    const seqA = Array.from({ length: 12 }, () => a());
    const seqB = Array.from({ length: 12 }, () => b());
    const seqC = Array.from({ length: 12 }, () => c());

    expect(seqA).toEqual(seqB);
    expect(seqA).not.toEqual(seqC);
    for (const value of seqA) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('cycles biome IDs and derives stable distinct arena seeds', () => {
    expect(getBiomeIdForArena(1)).toBe(1);
    expect(getBiomeIdForArena(2)).toBe(2);
    expect(getBiomeIdForArena(3)).toBe(3);
    expect(getBiomeIdForArena(4)).toBe(1);
    expect(getBiomeIdForArena(5)).toBe(2);
    expect(getBiomeIdForArena(6)).toBe(3);
    expect(getBiomeIdForArena(7)).toBe(1);
    expect(getBiomeIdForArena(10)).toBe(1);

    expect(deriveArenaSeed(1234, 1)).toBe(deriveArenaSeed(1234, 1));
    expect(deriveArenaSeed(1234, 1)).not.toBe(deriveArenaSeed(1234, 2));
    expect(deriveArenaSeed(1234, 1)).not.toBe(deriveArenaSeed(5678, 1));
  });

  it('applies Roman numeral cycle suffixes past arena 3 and deep copies waves', () => {
    const inputWaves: WaveDefinition[] = [
      { delay: 3, spawns: [{ kind: 'crawler', count: 5 }] },
    ];
    const arena1 = generateProceduralLevel(1, 100, inputWaves, 'pillars_grid');
    const arena4 = generateProceduralLevel(4, 100, inputWaves, 'pillars_grid');
    const arena6 = generateProceduralLevel(6, 100, inputWaves, 'central_fort');
    const arena10 = generateProceduralLevel(10, 100, inputWaves, 'citadel_nave');

    expect(arena1.name).toBe(LEVELS[0].name);
    expect(arena4.name).toBe(`${LEVELS[0].name} II`);
    expect(arena6.name).toBe(`${LEVELS[2].name} II`);
    expect(arena10.name).toBe(`${LEVELS[0].name} IV`);

    inputWaves[0].delay = 999;
    inputWaves[0].spawns[0].count = 99;
    expect(arena4.waves[0].delay).toBe(3);
    expect(arena4.waves[0].spawns[0].count).toBe(5);
  });

  it('generates identical levels for identical (arenaNumber, seed)', () => {
    for (const layout of PROCEDURAL_LAYOUTS) {
      const a = generateProceduralLevel(4, 1337, SAMPLE_WAVES, layout);
      const b = generateProceduralLevel(4, 1337, SAMPLE_WAVES, layout);
      expect(a).toEqual(b);
    }
  });

  it('generates distinct collision/obstacle grids across all 6 layouts and across seeds', () => {
    const layoutSignatures = new Set<string>();
    for (const layout of PROCEDURAL_LAYOUTS) {
      const level = generateProceduralLevel(2, 2026, SAMPLE_WAVES, layout);
      expect(level.layoutKind).toBe(layout);
      layoutSignatures.add(collisionSignature(level));
    }
    expect(layoutSignatures.size).toBe(PROCEDURAL_LAYOUTS.length);

    for (const layout of PROCEDURAL_LAYOUTS) {
      const seedSignatures = new Set<string>();
      for (const seed of TEST_SEEDS.slice(0, 8)) {
        const level = generateProceduralLevel(5, seed, SAMPLE_WAVES, layout);
        seedSignatures.add(collisionSignature(level));
      }
      expect(seedSignatures.size).toBeGreaterThanOrEqual(6);
    }
  });

  it('satisfies dimensions, perimeter, safe zones, BFS reachability, entity rules, props, and decor across 26 seeds x 6 layouts and target arenas', () => {
    const layoutOrder: readonly ProceduralLayoutKind[] = PROCEDURAL_LAYOUTS;

    for (let i = 0; i < TEST_SEEDS.length; i++) {
      const seed = TEST_SEEDS[i];
      const arena = TEST_ARENAS[i % TEST_ARENAS.length];
      const layout = layoutOrder[i % layoutOrder.length];
      const level = generateProceduralLevel(arena, seed, SAMPLE_WAVES, layout);

      // Dimensions & metadata
      expect(level.width).toBe(PROCEDURAL_WIDTH);
      expect(level.height).toBe(PROCEDURAL_HEIGHT);
      expect(level.tiles.length).toBe(PROCEDURAL_HEIGHT);
      expect(level.decor.length).toBe(PROCEDURAL_HEIGHT);
      expect(level.tileSize).toBe(TILE_SIZE);
      expect(level.id).toBe(arena);
      expect(level.arenaNumber).toBe(arena);
      expect(level.biomeId).toBe(getBiomeIdForArena(arena));
      expect(level.layoutKind).toBe(layout);
      expect(level.altarPoints).toEqual([]);
      expect(level.portalRect).not.toBeNull();

      // Complete 4-sided wall perimeter
      for (let c = 0; c < PROCEDURAL_WIDTH; c++) {
        expect(level.tiles[0][c]).toBe('wall');
        expect(level.tiles[PROCEDURAL_HEIGHT - 1][c]).toBe('wall');
      }
      for (let r = 0; r < PROCEDURAL_HEIGHT; r++) {
        expect(level.tiles[r][0]).toBe('wall');
        expect(level.tiles[r][PROCEDURAL_WIDTH - 1]).toBe('wall');
      }

      // Portal tile & 4-tile safe zones around spawn and portal
      const portalRect = level.portalRect!;
      const portalC = Math.floor(portalRect.x / TILE_SIZE);
      const portalR = Math.floor(portalRect.y / TILE_SIZE);
      const spawnC = Math.floor(level.playerSpawn.x / TILE_SIZE);
      const spawnR = Math.floor(level.playerSpawn.y / TILE_SIZE);
      expect(level.tiles[portalR][portalC]).toBe('portal');

      for (let r = 1; r < PROCEDURAL_HEIGHT - 1; r++) {
        for (let c = 1; c < PROCEDURAL_WIDTH - 1; c++) {
          if (
            Math.hypot(c - spawnC, r - spawnR) <= 4 ||
            Math.hypot(c - portalC, r - portalR) <= 4
          ) {
            expect(level.tiles[r][c]).not.toBe('wall');
            expect(level.tiles[r][c]).not.toBe('hazard');
          }
        }
      }

      // BFS reachability from playerSpawn
      const reachable = computeBfsReachable(level);
      expect(reachable[portalR][portalC]).toBe(true);

      // Boost pad count & reachability
      let boostCount = 0;
      const boostKeys = new Set<string>();
      for (let r = 0; r < PROCEDURAL_HEIGHT; r++) {
        for (let c = 0; c < PROCEDURAL_WIDTH; c++) {
          if (level.tiles[r][c] === 'boost') {
            boostCount++;
            boostKeys.add(`${r},${c}`);
            expect(reachable[r][c]).toBe(true);
          }
        }
      }
      expect(boostCount).toBeGreaterThanOrEqual(2);
      expect(boostCount).toBeLessThanOrEqual(4);

      // Initial enemies: count, BFS reachable, distance >= 220px, no overlap with spawn/portal/boost
      expect(level.enemies.length).toBeGreaterThanOrEqual(2);
      expect(level.enemies.length).toBeLessThanOrEqual(4);
      const occupiedEntities = new Set<string>([`${spawnR},${spawnC}`, `${portalR},${portalC}`]);

      for (const enemy of level.enemies) {
        const ec = Math.floor(enemy.x / TILE_SIZE);
        const er = Math.floor(enemy.y / TILE_SIZE);
        const key = `${er},${ec}`;
        expect(reachable[er][ec]).toBe(true);
        expect(level.tiles[er][ec]).toBe('floor');
        expect(boostKeys.has(key)).toBe(false);
        expect(occupiedEntities.has(key)).toBe(false);
        occupiedEntities.add(key);

        const dist = Math.hypot(enemy.x - level.playerSpawn.x, enemy.y - level.playerSpawn.y);
        expect(dist).toBeGreaterThanOrEqual(220);
      }

      // Pickups: exactly 3 orbs, 1 heart, 2 energy, all BFS reachable and non-overlapping
      expect(level.pickups.length).toBe(6);
      expect(level.pickups.filter((p) => p.kind === 'orb').length).toBe(3);
      expect(level.pickups.filter((p) => p.kind === 'heart').length).toBe(1);
      expect(level.pickups.filter((p) => p.kind === 'energy').length).toBe(2);

      for (const pickup of level.pickups) {
        const pc = Math.floor(pickup.x / TILE_SIZE);
        const pr = Math.floor(pickup.y / TILE_SIZE);
        const key = `${pr},${pc}`;
        expect(reachable[pr][pc]).toBe(true);
        expect(level.tiles[pr][pc]).toBe('floor');
        expect(boostKeys.has(key)).toBe(false);
        expect(occupiedEntities.has(key)).toBe(false);
        occupiedEntities.add(key);
      }

      // Props & decor richness and placement consistency
      expect(level.props.length).toBeGreaterThan(0);
      for (const prop of level.props) {
        if (prop.kind === 'brazier' || prop.kind === 'pillar') {
          expect(level.tiles[prop.row][prop.col]).toBe('wall');
        } else {
          expect(level.tiles[prop.row][prop.col]).toBe('floor');
          expect(occupiedEntities.has(`${prop.row},${prop.col}`)).toBe(false);
        }
      }

      let nonNoneDecorCount = 0;
      for (let r = 0; r < PROCEDURAL_HEIGHT; r++) {
        for (let c = 0; c < PROCEDURAL_WIDTH; c++) {
          if (level.decor[r][c] !== 'none') nonNoneDecorCount++;
        }
      }
      expect(nonNoneDecorCount).toBeGreaterThan(100);
    }
  });

  it('guarantees reachability across every (arena, layout) pair with derived seeds', () => {
    for (const arena of TEST_ARENAS) {
      for (const layout of PROCEDURAL_LAYOUTS) {
        const seed = deriveArenaSeed(9001, arena);
        const level = generateProceduralLevel(arena, seed, SAMPLE_WAVES, layout);
        const reachable = computeBfsReachable(level);
        const portalC = Math.floor(level.portalRect!.x / TILE_SIZE);
        const portalR = Math.floor(level.portalRect!.y / TILE_SIZE);

        expect(reachable[portalR][portalC]).toBe(true);
        for (const enemy of level.enemies) {
          expect(reachable[Math.floor(enemy.y / TILE_SIZE)][Math.floor(enemy.x / TILE_SIZE)]).toBe(
            true,
          );
        }
        for (const pickup of level.pickups) {
          expect(
            reachable[Math.floor(pickup.y / TILE_SIZE)][Math.floor(pickup.x / TILE_SIZE)],
          ).toBe(true);
        }
      }
    }
  });
});
