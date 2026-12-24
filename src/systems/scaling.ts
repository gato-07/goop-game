import type { EnemyKind } from '../engine/types';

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
};

export function getArenaEnemyLevelRange(arenaNumber: number): ArenaLevelRange {
  const a = Math.max(1, Math.floor(arenaNumber));
  const min = 1 + (a - 1) * 2;
  return { min, max: min + 2 };
}

export function rollEnemyLevelForArena(
  arenaNumber: number,
  kind: EnemyKind,
  rng: () => number = Math.random,
): number {
  const { min, max } = getArenaEnemyLevelRange(arenaNumber);
  if (kind === 'boss') return max + 1;
  const r = rng();
  if (kind === 'bulwark' || kind === 'charger' || kind === 'phantom') {
    return r < 0.55 ? min + 1 : max;
  }
  return r < 0.45 ? min : r < 0.8 ? min + 1 : max;
}

export function computeEnemyScaledStats(kind: EnemyKind, enemyLevel: number): EnemyScaledStats {
  const level = Math.max(1, Math.floor(enemyLevel));
  const delta = level - 1;
  const base = ENEMY_BASE_STATS[kind];
  const hpMult = 1 + delta * 0.24 + delta * delta * 0.015;
  const dmgMult = 1 + delta * 0.12;
  const scoreMult = 1 + delta * 0.2;
  return {
    level,
    maxHp: Math.round(base.hp * hpMult),
    contactDamage: Math.round(base.contactDamage * dmgMult),
    projectileDamage: base.projectileDamage > 0 ? Math.round(base.projectileDamage * dmgMult) : 0,
    scoreValue: Math.round(base.scoreValue * scoreMult),
  };
}
