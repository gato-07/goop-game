import type { EnemyKind } from '../engine/types';

export const BASE_ORB_PICKUP_VALUE = 4;
export const MAX_ORB_PICKUP_VALUE = 10;
export const HEART_HEAL_AMOUNT = 100;
export const ENERGY_PICKUP_AMOUNT = 45;
export const BETWEEN_ARENA_HEAL_RATIO = 0.25;
export const PARRY_BASE_DAMAGE = 150;
export const VAPOR_BASE_DAMAGE = 125;
export const DETONATION_BASE_DAMAGE = 115;

export function getOrbPickupValue(arenaNumber: number): number {
  const arena = Math.max(1, Math.floor(arenaNumber));
  return Math.min(MAX_ORB_PICKUP_VALUE, BASE_ORB_PICKUP_VALUE + Math.floor((arena - 1) / 3));
}

export function getArenaClearOrbBonus(arenaNumber: number): number {
  const arena = Math.max(1, Math.floor(arenaNumber));
  return 15 + arena * 5;
}

export function getArenaClearScoreBonus(arenaNumber: number, remainingHp: number): number {
  const arena = Math.max(1, Math.floor(arenaNumber));
  return 500 + arena * 150 + Math.max(0, Math.round(remainingHp));
}

export function rollEnemyOrbDropCount(kind: EnemyKind, rng: () => number = Math.random): number {
  if (kind === 'boss') return 6;
  if (kind === 'charger' || kind === 'bulwark') return 2;
  return rng() < 0.55 ? 1 : 0;
}

export function getHazardDamage(arenaNumber: number): number {
  const arena = Math.max(1, Math.floor(arenaNumber));
  return 38 + (arena - 1) * 7;
}
