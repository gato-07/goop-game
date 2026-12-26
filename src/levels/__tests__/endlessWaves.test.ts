import { describe, expect, it } from 'vitest';
import { isBossEnemyKind, type EnemyKind, type WaveDefinition } from '../../engine/types';
import {
  BOSS_ROTATION,
  RED_BOSS_ORB_CHANCE_BOSS_ARENA,
  RED_BOSS_ORB_CHANCE_NORMAL,
  generateEndlessWaves,
  getArenaCycle,
  getBossKindForArena,
  isBossArena,
  pickRedOrbBossKind,
  rollRedBossOrbSpawn,
} from '../endlessWaves';

const NON_BOSS_KINDS: readonly EnemyKind[] = [
  'crawler',
  'jumper',
  'spitter',
  'charger',
  'orbiter',
  'bulwark',
  'bomber',
  'phantom',
];

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function waveTotal(wave: WaveDefinition): number {
  return wave.spawns.reduce((sum, s) => sum + s.count, 0);
}

function arenaTotal(waves: WaveDefinition[]): number {
  return waves.reduce((sum, w) => sum + waveTotal(w), 0);
}

function hasBoss(waves: WaveDefinition[]): boolean {
  return waves.some((w) => w.spawns.some((s) => isBossEnemyKind(s.kind)));
}

function uniqueNonBossKinds(waves: WaveDefinition[]): Set<EnemyKind> {
  const seen = new Set<EnemyKind>();
  for (const w of waves) {
    for (const s of w.spawns) {
      if (!isBossEnemyKind(s.kind)) seen.add(s.kind);
    }
  }
  return seen;
}

describe('endlessWaves', () => {
  it('identifies boss arenas every 3 arenas starting at arena 3', () => {
    for (const arena of [1, 2, 4, 5, 7, 8, 10]) {
      expect(isBossArena(arena)).toBe(false);
    }
    for (const arena of [3, 6, 9, 12]) {
      expect(isBossArena(arena)).toBe(true);
    }
    expect(isBossArena(0)).toBe(false);
    expect(isBossArena(-3)).toBe(false);
  });

  it('computes arena cycles in groups of 3', () => {
    expect(getArenaCycle(1)).toBe(1);
    expect(getArenaCycle(2)).toBe(1);
    expect(getArenaCycle(3)).toBe(1);
    expect(getArenaCycle(4)).toBe(2);
    expect(getArenaCycle(5)).toBe(2);
    expect(getArenaCycle(6)).toBe(2);
    expect(getArenaCycle(7)).toBe(3);
    expect(getArenaCycle(8)).toBe(3);
    expect(getArenaCycle(9)).toBe(3);
    expect(getArenaCycle(10)).toBe(4);
    expect(getArenaCycle(0)).toBe(1);
  });

  it('matches early arena roster and enemy count targets', () => {
    const arena1 = generateEndlessWaves(1, createSeededRng(101));
    expect(arena1).toHaveLength(3);
    const total1 = arenaTotal(arena1);
    expect(total1).toBeGreaterThanOrEqual(12);
    expect(total1).toBeLessThanOrEqual(16);
    expect(arena1[2].spawns.some((s) => s.kind === 'bomber' && s.count === 1)).toBe(true);

    const arena2 = generateEndlessWaves(2, createSeededRng(202));
    expect(arena2).toHaveLength(3);
    const total2 = arenaTotal(arena2);
    expect(total2).toBeGreaterThanOrEqual(17);
    expect(total2).toBeLessThanOrEqual(22);
    const kinds2 = uniqueNonBossKinds(arena2);
    for (const kind of ['charger', 'phantom', 'bomber', 'orbiter'] as const) {
      expect(kinds2.has(kind)).toBe(true);
    }

    const arena3 = generateEndlessWaves(3, createSeededRng(303));
    expect(arena3).toHaveLength(4);
    const total3 = arenaTotal(arena3);
    expect(total3).toBeGreaterThanOrEqual(22);
    expect(total3).toBeLessThanOrEqual(28);
    const kinds3 = uniqueNonBossKinds(arena3);
    for (const kind of NON_BOSS_KINDS) {
      expect(kinds3.has(kind)).toBe(true);
    }
    expect(arena3[3].spawns.some((s) => s.kind === getBossKindForArena(3) && s.count === 1)).toBe(true);
  });

  it('generates valid, bounded, progressive waves across endless arenas', () => {
    const rng = createSeededRng(42);
    for (const arena of [1, 2, 3, 4, 6, 10, 25]) {
      const waves = generateEndlessWaves(arena, rng);
      expect(waves.length).toBeGreaterThanOrEqual(3);

      if (arena >= 7) {
        expect(waves).toHaveLength(5);
      } else if (arena >= 3) {
        expect(waves).toHaveLength(4);
      }

      waves.forEach((wave, idx) => {
        expect(wave.spawns.length).toBeGreaterThanOrEqual(1);
        for (const group of wave.spawns) {
          expect(Number.isInteger(group.count)).toBe(true);
          expect(group.count).toBeGreaterThanOrEqual(1);
        }

        if (idx === 0) {
          expect(wave.delay).toBeGreaterThanOrEqual(2.2);
        } else {
          expect(wave.delay).toBeGreaterThanOrEqual(8.5);
          expect(wave.delay).toBeLessThanOrEqual(12);
        }

        expect(waveTotal(wave)).toBeLessThanOrEqual(22);
      });

      if (isBossArena(arena)) {
        const finalWave = waves[waves.length - 1];
        expect(
          finalWave.spawns.some((s) => s.kind === getBossKindForArena(arena) && s.count === 1),
        ).toBe(true);
      } else {
        expect(hasBoss(waves)).toBe(false);
      }
    }

    for (const bossArena of [3, 6, 9, 12, 15, 18, 21]) {
      const waves = generateEndlessWaves(bossArena, createSeededRng(bossArena * 17));
      const finalWave = waves[waves.length - 1];
      const expectedBoss = getBossKindForArena(bossArena);
      const bossGroup = finalWave.spawns.find((s) => s.kind === expectedBoss);
      expect(bossGroup?.count).toBe(1);
      expect(finalWave.spawns.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('includes all 8 non-boss enemy kinds in higher arenas', () => {
    for (const arena of [4, 6, 9, 10, 25]) {
      const waves = generateEndlessWaves(arena, createSeededRng(arena * 31));
      const seen = uniqueNonBossKinds(waves);
      for (const kind of NON_BOSS_KINDS) {
        expect(seen.has(kind)).toBe(true);
      }
    }
  });

  it('scales boss escort mix more strongly from arena 9 onward', () => {
    const arena6BossWave = generateEndlessWaves(6, createSeededRng(60)).at(-1)!;
    const arena9BossWave = generateEndlessWaves(9, createSeededRng(90)).at(-1)!;
    const arena12BossWave = generateEndlessWaves(12, createSeededRng(120)).at(-1)!;

    expect(waveTotal(arena9BossWave)).toBeGreaterThan(waveTotal(arena6BossWave));
    expect(waveTotal(arena12BossWave)).toBeGreaterThanOrEqual(waveTotal(arena9BossWave));
    expect(arena9BossWave.spawns.some((s) => s.kind === 'bulwark')).toBe(true);
    expect(arena9BossWave.spawns.some((s) => s.kind === 'phantom')).toBe(true);
  });

  it('preserves 100% solo wave parity when playerCount is 1 vs omitted', () => {
    for (const arena of [1, 2, 3, 4, 6, 9, 12, 25]) {
      const omitted = generateEndlessWaves(arena, createSeededRng(arena * 73));
      const explicit1 = generateEndlessWaves(arena, createSeededRng(arena * 73), 1);
      expect(explicit1).toEqual(omitted);
    }
  });

  it('scales co-op wave counts monotonically for 1..4 players without duplicating bosses and respects mobile caps', () => {
    for (const arena of [1, 2, 3, 4, 6, 9, 12, 25]) {
      const byPlayers = ([1, 2, 3, 4] as const).map((p) =>
        generateEndlessWaves(arena, createSeededRng(arena * 97), p),
      );

      for (let pIdx = 0; pIdx < byPlayers.length; pIdx++) {
        const waves = byPlayers[pIdx];
        expect(waves.length).toBe(byPlayers[0].length);

        for (let wIdx = 0; wIdx < waves.length; wIdx++) {
          const wave = waves[wIdx];
          const isBossWave = wave.spawns.some((s) => isBossEnemyKind(s.kind));
          const cap = isBossWave ? 28 : 26;
          expect(waveTotal(wave)).toBeLessThanOrEqual(cap);

          for (const group of wave.spawns) {
            expect(Number.isInteger(group.count)).toBe(true);
            expect(group.count).toBeGreaterThanOrEqual(1);
          }

          if (isBossWave) {
            const bossEntries = wave.spawns.filter((s) => isBossEnemyKind(s.kind));
            expect(bossEntries).toHaveLength(1);
            expect(bossEntries[0].kind).toBe(getBossKindForArena(arena));
            expect(bossEntries[0].count).toBe(1);
          }

          if (pIdx > 0) {
            expect(waveTotal(wave)).toBeGreaterThanOrEqual(waveTotal(byPlayers[pIdx - 1][wIdx]));
          }
        }
      }

      // Arena total should strictly increase from 1p to 4p
      expect(arenaTotal(byPlayers[3])).toBeGreaterThan(arenaTotal(byPlayers[0]));
    }
  });

  it('rolls optional red boss orb spawns using arena-specific thresholds', () => {
    expect(RED_BOSS_ORB_CHANCE_NORMAL).toBe(0.45);
    expect(RED_BOSS_ORB_CHANCE_BOSS_ARENA).toBe(0.30);

    for (const normalArena of [1, 2, 4, 5]) {
      expect(rollRedBossOrbSpawn(normalArena, () => 0.44)).toBe(true);
      expect(rollRedBossOrbSpawn(normalArena, () => 0.45)).toBe(false);
    }

    for (const bossArena of [3, 6, 9, 12]) {
      expect(rollRedBossOrbSpawn(bossArena, () => 0.29)).toBe(true);
      expect(rollRedBossOrbSpawn(bossArena, () => 0.30)).toBe(false);
    }
  });

  it('rotates boss arenas cleanly through all 6 bosses via BOSS_ROTATION', () => {
    expect(BOSS_ROTATION).toEqual([
      'grinch_boss',
      'mech_boss',
      'frost_boss',
      'magma_boss',
      'void_boss',
      'boss',
    ]);

    expect(getBossKindForArena(0)).toBe('grinch_boss');
    expect(getBossKindForArena(1)).toBe('grinch_boss');
    expect(getBossKindForArena(2)).toBe('grinch_boss');
    expect(getBossKindForArena(3)).toBe('grinch_boss');
    expect(getBossKindForArena(6)).toBe('mech_boss');
    expect(getBossKindForArena(9)).toBe('frost_boss');
    expect(getBossKindForArena(12)).toBe('magma_boss');
    expect(getBossKindForArena(15)).toBe('void_boss');
    expect(getBossKindForArena(18)).toBe('boss');
    expect(getBossKindForArena(21)).toBe('grinch_boss');
  });

  it('picks red orb boss kind rotating through all 6 bosses', () => {
    expect(pickRedOrbBossKind(0)).toBe('mech_boss');
    expect(pickRedOrbBossKind(1)).toBe('mech_boss');
    expect(pickRedOrbBossKind(2)).toBe('frost_boss');
    expect(pickRedOrbBossKind(3)).toBe('magma_boss');
    expect(pickRedOrbBossKind(4)).toBe('void_boss');
    expect(pickRedOrbBossKind(5)).toBe('boss');
    expect(pickRedOrbBossKind(6)).toBe('grinch_boss');
    expect(pickRedOrbBossKind(7)).toBe('mech_boss');
    expect(pickRedOrbBossKind(8)).toBe('frost_boss');
    expect(pickRedOrbBossKind(9)).toBe('magma_boss');
  });
});
