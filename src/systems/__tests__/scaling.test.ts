import { describe, expect, it } from 'vitest';
import type { EnemyKind } from '../../engine/types';
import {
  ENEMY_BASE_STATS,
  computeEnemyScaledStats,
  getArenaEnemyLevelRange,
  rollEnemyLevelForArena,
} from '../scaling';

const ALL_KINDS: EnemyKind[] = [
  'crawler',
  'jumper',
  'spitter',
  'orbiter',
  'bomber',
  'phantom',
  'charger',
  'bulwark',
  'boss',
];

describe('Enemy Level & Scaling System', () => {
  it('computes progressive per-arena level ranges with floor clamping at arena 1', () => {
    expect(getArenaEnemyLevelRange(0)).toEqual({ min: 1, max: 3 });
    expect(getArenaEnemyLevelRange(-4)).toEqual({ min: 1, max: 3 });
    expect(getArenaEnemyLevelRange(1)).toEqual({ min: 1, max: 3 });
    expect(getArenaEnemyLevelRange(2)).toEqual({ min: 3, max: 5 });
    expect(getArenaEnemyLevelRange(3)).toEqual({ min: 5, max: 7 });
    expect(getArenaEnemyLevelRange(3.9)).toEqual({ min: 5, max: 7 });
    expect(getArenaEnemyLevelRange(10)).toEqual({ min: 19, max: 21 });
  });

  it('rolls arena-appropriate enemy levels, weights elites higher, and puts bosses at max + 1', () => {
    // Arena 1 standard enemy distribution: [0, 0.45) -> 1, [0.45, 0.8) -> 2, [0.8, 1) -> 3
    expect(rollEnemyLevelForArena(1, 'crawler', () => 0.0)).toBe(1);
    expect(rollEnemyLevelForArena(1, 'crawler', () => 0.44)).toBe(1);
    expect(rollEnemyLevelForArena(1, 'crawler', () => 0.45)).toBe(2);
    expect(rollEnemyLevelForArena(1, 'crawler', () => 0.79)).toBe(2);
    expect(rollEnemyLevelForArena(1, 'crawler', () => 0.8)).toBe(3);
    expect(rollEnemyLevelForArena(1, 'crawler', () => 0.99)).toBe(3);

    // Elites (bulwark, charger, phantom) never roll min; [0, 0.55) -> min + 1, [0.55, 1) -> max
    for (const elite of ['bulwark', 'charger', 'phantom'] as const) {
      expect(rollEnemyLevelForArena(1, elite, () => 0.0)).toBe(2);
      expect(rollEnemyLevelForArena(1, elite, () => 0.54)).toBe(2);
      expect(rollEnemyLevelForArena(1, elite, () => 0.55)).toBe(3);
      expect(rollEnemyLevelForArena(2, elite, () => 0.1)).toBe(4);
      expect(rollEnemyLevelForArena(2, elite, () => 0.9)).toBe(5);
    }

    // Bosses roll max + 1 regardless of RNG
    expect(rollEnemyLevelForArena(1, 'boss', () => 0)).toBe(4);
    expect(rollEnemyLevelForArena(2, 'boss', () => 0.5)).toBe(6);
    expect(rollEnemyLevelForArena(3, 'boss', () => 0.99)).toBe(8);
  });

  it('returns exact ENEMY_BASE_STATS at Lv.1 and clamps invalid levels to Lv.1', () => {
    for (const kind of ALL_KINDS) {
      const base = ENEMY_BASE_STATS[kind];
      const lv1 = computeEnemyScaledStats(kind, 1);
      expect(lv1).toEqual({
        level: 1,
        maxHp: base.hp,
        contactDamage: base.contactDamage,
        projectileDamage: base.projectileDamage,
        scoreValue: base.scoreValue,
      });
      expect(computeEnemyScaledStats(kind, 0)).toEqual(lv1);
      expect(computeEnemyScaledStats(kind, -3)).toEqual(lv1);
    }
    expect(computeEnemyScaledStats('crawler', 5.9).level).toBe(5);
  });

  it('scales stats strictly monotonically across Lv.1, 3, 5, 10, 20', () => {
    const levels = [1, 3, 5, 10, 20];
    for (const kind of ALL_KINDS) {
      const base = ENEMY_BASE_STATS[kind];
      const samples = levels.map((lv) => computeEnemyScaledStats(kind, lv));
      for (let i = 1; i < samples.length; i++) {
        expect(samples[i].maxHp).toBeGreaterThan(samples[i - 1].maxHp);
        expect(samples[i].contactDamage).toBeGreaterThan(samples[i - 1].contactDamage);
        expect(samples[i].scoreValue).toBeGreaterThan(samples[i - 1].scoreValue);
        if (base.projectileDamage > 0) {
          expect(samples[i].projectileDamage).toBeGreaterThan(samples[i - 1].projectileDamage);
        } else {
          expect(samples[i].projectileDamage).toBe(0);
        }
      }
    }

    // Spot-check exact formula values for crawler at Lv.5 (delta=4) and Lv.10 (delta=9)
    expect(computeEnemyScaledStats('crawler', 5)).toEqual({
      level: 5,
      maxHp: Math.round(130 * (1 + 4 * 0.24 + 16 * 0.015)),
      contactDamage: Math.round(28 * (1 + 4 * 0.12)),
      projectileDamage: 0,
      scoreValue: Math.round(100 * (1 + 4 * 0.2)),
    });
    expect(computeEnemyScaledStats('spitter', 10)).toEqual({
      level: 10,
      maxHp: Math.round(195 * (1 + 9 * 0.24 + 81 * 0.015)),
      contactDamage: Math.round(28 * (1 + 9 * 0.12)),
      projectileDamage: Math.round(34 * (1 + 9 * 0.12)),
      scoreValue: Math.round(200 * (1 + 9 * 0.2)),
    });
  });
});
