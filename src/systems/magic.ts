import type { ElementType, MagicElement } from '../engine/types';

export const MAGIC_CHARGE_DURATION = 0.45;

export interface ElementalMagicConfig {
  element: MagicElement;
  name: string;
  shortName: string;
  color: string;
  glowColor: string;
  cooldown: number;
  energyCost: number;
  description: string;
}

export const ACID_MAGIC = {
  element: 'acid' as const,
  name: 'Orbe Tóxico',
  shortName: 'ÁCIDO',
  color: '#4ade80',
  glowColor: '#86efac',
  cooldown: 4.5,
  energyCost: 26,
  description: 'Lanza un glóbulo ácido que estalla en un charco venenoso persistente.',
  speed: 370,
  radius: 11,
  life: 0.65,
  impactDamage: 75,
  poolRadius: 68,
  poolDuration: 4.2,
  poolTickInterval: 0.45,
  poolTickDamage: 48,
};

export const MAGMA_MAGIC = {
  element: 'magma' as const,
  name: 'Llamarada',
  shortName: 'MAGMA',
  color: '#fb923c',
  glowColor: '#fdba74',
  cooldown: 4.2,
  energyCost: 28,
  description: 'Proyecta una llamarada constante de fuego frente a ti que incinera enemigos.',
  range: 175,
  halfArc: 0.42,
  duration: 1.35,
  tickInterval: 0.15,
  tickDamage: 30,
  knockback: 55,
  emberCount: 24,
};

export const CRYO_MAGIC = {
  element: 'cryo' as const,
  name: 'Abanico Glacial',
  shortName: 'CRIO',
  color: '#38bdf8',
  glowColor: '#bae6fd',
  cooldown: 4.2,
  energyCost: 26,
  description: 'Dispara 5 fragmentos de hielo perforantes en abanico.',
  shardCount: 5,
  spreadStepRad: 0.24,
  speed: 440,
  life: 0.58,
  radius: 10,
  baseDamage: 115,
  pierce: 2,
};

export const VOLTAIC_MAGIC = {
  element: 'voltaic' as const,
  name: 'Arco Relámpago',
  shortName: 'RAYO',
  color: '#c084fc',
  glowColor: '#e9d5ff',
  cooldown: 4.8,
  energyCost: 30,
  description: 'Proyecta un haz eléctrico que encadena descargas entre enemigos.',
  range: 265,
  beamWidth: 26,
  duration: 0.34,
  baseDamage: 155,
  chainRange: 160,
  chainDamageRatio: 0.45,
  knockback: 110,
};

export const ELEMENTAL_MAGIC_CATALOG: Record<MagicElement, ElementalMagicConfig> = {
  acid: ACID_MAGIC,
  magma: MAGMA_MAGIC,
  cryo: CRYO_MAGIC,
  voltaic: VOLTAIC_MAGIC,
};

export function getElementalMagicConfig(element: MagicElement): ElementalMagicConfig {
  return ELEMENTAL_MAGIC_CATALOG[element];
}

export function resolveActiveMagicElement(
  activeWeaponElement: ElementType,
  secondaryWeaponElement: ElementType,
): MagicElement {
  if (activeWeaponElement !== 'none') {
    return activeWeaponElement;
  }
  if (secondaryWeaponElement !== 'none') {
    return secondaryWeaponElement;
  }
  return 'acid';
}
