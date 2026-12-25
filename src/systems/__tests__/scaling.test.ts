import { describe, expect, it } from 'vitest';
import type { EnemyKind } from '../../engine/types';
import {
  ENEMY_BASE_STATS,
  computeEnemyScaledStats,
  getArenaEnemyLevelRange,
  normalizePlayerCount,
  rollEnemyLevelForArena,
} from '../scaling';
import {
  ARENA_AUTO_REVIVE_HP_RATIO,
  REVIVE_DURATION_SEC,
  REVIVE_HP_RATIO,
  REVIVE_RADIUS_PX,
  getCoopOrbShareValue,
  getOrbPickupValue,
} from '../economy';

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
  'grinch_boss',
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
    expect(rollEnemyLevelForArena(1, 'grinch_boss', () => 0)).toBe(4);
    expect(rollEnemyLevelForArena(2, 'grinch_boss', () => 0.5)).toBe(6);
    expect(rollEnemyLevelForArena(3, 'grinch_boss', () => 0.99)).toBe(8);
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

  it('normalizes playerCount to 1..4 with safe fallbacks', () => {
    expect(normalizePlayerCount()).toBe(1);
    expect(normalizePlayerCount(1)).toBe(1);
    expect(normalizePlayerCount(2)).toBe(2);
    expect(normalizePlayerCount(3)).toBe(3);
    expect(normalizePlayerCount(4)).toBe(4);
    expect(normalizePlayerCount(2.9)).toBe(2);
    expect(normalizePlayerCount(0)).toBe(1);
    expect(normalizePlayerCount(-5)).toBe(1);
    expect(normalizePlayerCount(5)).toBe(4);
    expect(normalizePlayerCount(99)).toBe(4);
    expect(normalizePlayerCount(Number.NaN)).toBe(1);
    expect(normalizePlayerCount(Number.POSITIVE_INFINITY)).toBe(1);
  });

  it('preserves 100% solo parity when playerCount is 1 vs omitted', () => {
    for (const arena of [1, 2, 3, 6, 10]) {
      expect(getArenaEnemyLevelRange(arena, 1)).toEqual(getArenaEnemyLevelRange(arena));
      for (const kind of ALL_KINDS) {
        expect(rollEnemyLevelForArena(arena, kind, () => 0.2, 1)).toBe(
          rollEnemyLevelForArena(arena, kind, () => 0.2),
        );
        expect(rollEnemyLevelForArena(arena, kind, () => 0.85, 1)).toBe(
          rollEnemyLevelForArena(arena, kind, () => 0.85),
        );
      }
    }
    for (const kind of ALL_KINDS) {
      for (const lv of [1, 4, 9, 15]) {
        expect(computeEnemyScaledStats(kind, lv, 1)).toEqual(computeEnemyScaledStats(kind, lv));
      }
    }
  });

  it('scales enemy level ranges and rolled levels monotonically for 1..4 players', () => {
    for (const arena of [1, 3, 7]) {
      const soloRange = getArenaEnemyLevelRange(arena, 1);
      for (const p of [1, 2, 3, 4] as const) {
        expect(getArenaEnemyLevelRange(arena, p)).toEqual({
          min: soloRange.min + (p - 1),
          max: soloRange.max + (p - 1),
        });
      }

      for (const kind of ALL_KINDS) {
        const rolled = ([1, 2, 3, 4] as const).map((p) =>
          rollEnemyLevelForArena(arena, kind, () => 0.5, p),
        );
        for (let i = 1; i < rolled.length; i++) {
          expect(rolled[i]).toBe(rolled[i - 1] + 1);
        }
      }
    }
  });

  it('scales enemy HP, damage, and score monotonically across 1..4 players with stronger boss HP scaling', () => {
    for (const kind of ALL_KINDS) {
      const base = ENEMY_BASE_STATS[kind];
      for (const lv of [1, 5, 10]) {
        const samples = ([1, 2, 3, 4] as const).map((p) => computeEnemyScaledStats(kind, lv, p));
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
    }

    // Spot-check exact co-op multipliers at Lv.1
    expect(computeEnemyScaledStats('crawler', 1, 4)).toEqual({
      level: 1,
      maxHp: Math.round(130 * 1.9),
      contactDamage: Math.round(28 * 1.12),
      projectileDamage: 0,
      scoreValue: Math.round(100 * 1.45),
    });
    expect(computeEnemyScaledStats('boss', 1, 4)).toEqual({
      level: 1,
      maxHp: Math.round(1200 * 2.26),
      contactDamage: Math.round(48 * 1.12),
      projectileDamage: Math.round(38 * 1.12),
      scoreValue: Math.round(1500 * 1.45),
    });
    expect(computeEnemyScaledStats('grinch_boss', 1, 4)).toEqual({
      level: 1,
      maxHp: Math.round(1200 * 2.26),
      contactDamage: Math.round(48 * 1.12),
      projectileDamage: Math.round(38 * 1.12),
      scoreValue: Math.round(1500 * 1.45),
    });
  });

  it('provides co-op revive constants and balanced shared orb values with 1p parity', () => {
    expect(REVIVE_DURATION_SEC).toBe(2.5);
    expect(REVIVE_RADIUS_PX).toBe(54);
    expect(REVIVE_HP_RATIO).toBe(0.4);
    expect(ARENA_AUTO_REVIVE_HP_RATIO).toBe(0.5);

    for (const arena of [1, 4, 10, 20]) {
      const solo = getOrbPickupValue(arena);
      expect(getCoopOrbShareValue(arena)).toBe(solo);
      expect(getCoopOrbShareValue(arena, 1)).toBe(solo);
      const p2 = getCoopOrbShareValue(arena, 2);
      const p3 = getCoopOrbShareValue(arena, 3);
      const p4 = getCoopOrbShareValue(arena, 4);
      expect(p2).toBeLessThanOrEqual(solo);
      expect(p3).toBeLessThanOrEqual(p2);
      expect(p4).toBeLessThanOrEqual(p3);
      expect(p4).toBeGreaterThanOrEqual(2);
    }
  });
});
