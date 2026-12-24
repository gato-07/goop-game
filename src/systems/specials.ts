import type { MeleeWeapon } from '../engine/types';

export interface WeaponSpecialConfig {
  weapon: MeleeWeapon;
  name: string;
  shortName: string;
  cooldown: number;
  energyCost: number;
}

export const BLADE_SPECIAL = {
  weapon: 'blade' as const,
  name: 'Corte Abanico',
  shortName: 'ABANICO',
  cooldown: 4.5,
  energyCost: 25,
  waveCount: 3,
  fanSpreadRad: 0.34,
  waveSpeed: 430,
  waveLife: 0.62,
  waveRadius: 24,
  waveBaseDamage: 135,
  meleeArcRange: 74,
  meleeHalfArc: 1.15,
  knockback: 240,
  lockoutTime: 0.24,
};

export const WHIP_SPECIAL = {
  weapon: 'whip' as const,
  name: 'Tormenta de Latigazos',
  shortName: 'RÁFAGA',
  cooldown: 6.0,
  energyCost: 30,
  totalStrikes: 6,
  strikeInterval: 0.085,
  strikeRange: 144,
  finisherRange: 162,
  strikeBaseDamage: 55,
  strikeSweetspotDamage: 80,
  finisherBaseDamage: 125,
  finisherSweetspotDamage: 175,
  strikeKnockback: 90,
  finisherKnockback: 320,
  moveSpeedMult: 0.65,
  angleJitterRad: 0.14,
};

export function getWeaponSpecialConfig(weapon: MeleeWeapon): WeaponSpecialConfig {
  return weapon === 'blade' ? BLADE_SPECIAL : WHIP_SPECIAL;
}
