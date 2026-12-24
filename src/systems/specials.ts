import type { MeleeWeapon } from '../engine/types';

export const WEAPON_CHARGE_DURATION = 0.42;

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

export const HAMMER_SPECIAL = {
  weapon: 'hammer' as const,
  name: 'Impacto Sísmico',
  shortName: 'SLAM',
  cooldown: 5.2,
  energyCost: 28,
  slamRadius: 155,
  baseDamage: 225,
  knockback: 360,
  staggerDuration: 1.45,
  lockoutTime: 0.36,
};

export const BOOMERANG_SPECIAL = {
  weapon: 'boomerang' as const,
  name: 'Trío Brillante',
  shortName: 'TRÍO',
  cooldown: 4.6,
  energyCost: 24,
  count: 3,
  spreadRad: 0.36,
  speed: 510,
  maxDist: 270,
  radius: 14,
  baseDamage: 95,
  lockoutTime: 0.26,
};

export function getWeaponSpecialConfig(weapon: MeleeWeapon): WeaponSpecialConfig {
  switch (weapon) {
    case 'blade':
      return BLADE_SPECIAL;
    case 'whip':
      return WHIP_SPECIAL;
    case 'hammer':
      return HAMMER_SPECIAL;
    case 'boomerang':
      return BOOMERANG_SPECIAL;
  }
}
