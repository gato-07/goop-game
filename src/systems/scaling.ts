import { isBossEnemyKind, type EnemyKind } from '../engine/types';

export interface EnemyScaledStats {
  level: number;
  maxHp: number;
  contactDamage: number;
  projectileDamage: number;
  scoreValue: number;
}

export interface ArenaLevelRange {
  min: number;
  max: number;
}

export const ENEMY_BASE_STATS: Record<EnemyKind, {
  hp: number;
  contactDamage: number;
  projectileDamage: number;
  scoreValue: number;
}> = {
  crawler: { hp: 130, contactDamage: 28, projectileDamage: 0, scoreValue: 100 },
  jumper: { hp: 165, contactDamage: 32, projectileDamage: 0, scoreValue: 150 },
  spitter: { hp: 195, contactDamage: 28, projectileDamage: 34, scoreValue: 200 },
  orbiter: { hp: 180, contactDamage: 26, projectileDamage: 30, scoreValue: 190 },
  bomber: { hp: 145, contactDamage: 36, projectileDamage: 38, scoreValue: 230 },
  phantom: { hp: 220, contactDamage: 40, projectileDamage: 0, scoreValue: 270 },
  charger: { hp: 290, contactDamage: 44, projectileDamage: 0, scoreValue: 260 },
  bulwark: { hp: 440, contactDamage: 48, projectileDamage: 40, scoreValue: 340 },
  boss: { hp: 1200, contactDamage: 48, projectileDamage: 38, scoreValue: 1500 },
  grinch_boss: { hp: 1200, contactDamage: 48, projectileDamage: 38, scoreValue: 1500 },
  mech_boss: { hp: 1300, contactDamage: 52, projectileDamage: 40, scoreValue: 1500 },
  frost_boss: { hp: 1220, contactDamage: 46, projectileDamage: 38, scoreValue: 1500 },
  magma_boss: { hp: 1350, contactDamage: 54, projectileDamage: 42, scoreValue: 1500 },
  void_boss: { hp: 1250, contactDamage: 48, projectileDamage: 40, scoreValue: 1500 },
};

export function normalizePlayerCount(playerCount = 1): 1 | 2 | 3 | 4 {
  if (!Number.isFinite(playerCount)) return 1;
  const clamped = Math.max(1, Math.min(4, Math.floor(playerCount)));
  return clamped as 1 | 2 | 3 | 4;
}

export function getArenaEnemyLevelRange(arenaNumber: number, playerCount = 1): ArenaLevelRange {
  const a = Math.max(1, Math.floor(arenaNumber));
  const p = normalizePlayerCount(playerCount);
  const levelBonus = p - 1;
  const min = 1 + (a - 1) * 2 + levelBonus;
  return { min, max: min + 2 };
}

export function rollEnemyLevelForArena(
  arenaNumber: number,
  kind: EnemyKind,
  rng: () => number = Math.random,
  playerCount = 1,
): number {
  const { min, max } = getArenaEnemyLevelRange(arenaNumber, playerCount);
  if (isBossEnemyKind(kind)) return max + 1;
  const r = rng();
  if (kind === 'bulwark' || kind === 'charger' || kind === 'phantom') {
    return r < 0.55 ? min + 1 : max;
  }
  return r < 0.45 ? min : r < 0.8 ? min + 1 : max;
}

export function computeEnemyScaledStats(
  kind: EnemyKind,
  enemyLevel: number,
  playerCount = 1,
): EnemyScaledStats {
  const level = Math.max(1, Math.floor(enemyLevel));
  const delta = level - 1;
  const base = ENEMY_BASE_STATS[kind];
  const p = normalizePlayerCount(playerCount);
  const coopHpMult = isBossEnemyKind(kind) ? 1 + (p - 1) * 0.42 : 1 + (p - 1) * 0.3;
  const coopDmgMult = 1 + (p - 1) * 0.04;
  const coopScoreMult = 1 + (p - 1) * 0.15;
  const hpMult = (1 + delta * 0.24 + delta * delta * 0.015) * coopHpMult;
  const dmgMult = (1 + delta * 0.12) * coopDmgMult;
  const scoreMult = (1 + delta * 0.2) * coopScoreMult;
  return {
    level,
    maxHp: Math.round(base.hp * hpMult),
    contactDamage: Math.round(base.contactDamage * dmgMult),
    projectileDamage: base.projectileDamage > 0 ? Math.round(base.projectileDamage * dmgMult) : 0,
    scoreValue: Math.round(base.scoreValue * scoreMult),
  };
}
