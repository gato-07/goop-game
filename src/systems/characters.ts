export type CharacterId = 'ninja' | 'mage' | 'orc' | 'engineer';

export type ClassAbilityId = 'shadow_clone' | 'black_hole' | 'orc_roar' | 'deploy_turret';

export const DEFAULT_CHARACTER_ID: CharacterId = 'ninja';

export const CHARACTER_ORDER: readonly CharacterId[] = ['ninja', 'mage', 'orc', 'engineer'];

export function isCharacterId(value: unknown): value is CharacterId {
  return (
    value === 'ninja' ||
    value === 'mage' ||
    value === 'orc' ||
    value === 'engineer'
  );
}

export interface BaseClassAbility {
  id: ClassAbilityId;
  name: string;
  cooldown: number;
  energyCost: number;
}

export interface ShadowCloneAbility extends BaseClassAbility {
  id: 'shadow_clone';
  duration: number;
  damageScale: number;
  mirrorDistance: number;
}

export interface BlackHoleAbility extends BaseClassAbility {
  id: 'black_hole';
  duration: number;
  castRange: number;
  pullRadius: number;
  pullStrength: number;
  bossPullMult: number;
  damageRadius: number;
  tickInterval: number;
  tickDamage: number;
  collapseDamage: number;
}

export interface OrcRoarAbility extends BaseClassAbility {
  id: 'orc_roar';
  buffDuration: number;
  radius: number;
  staggerDuration: number;
  shockDamage: number;
  knockback: number;
  moveSpeedMult: number;
  attackCooldownMult: number;
}

export interface DeployTurretAbility extends BaseClassAbility {
  id: 'deploy_turret';
  duration: number;
  maxActive: number;
  hpRatio: number;
  minHp: number;
  range: number;
  fireInterval: number;
  baseDamage: number;
  projectileSpeed: number;
}

export type ClassAbilityConfig =
  | ShadowCloneAbility
  | BlackHoleAbility
  | OrcRoarAbility
  | DeployTurretAbility;

export interface CharacterMeta {
  id: CharacterId;
  name: string;
  role: string;
  color: string;
  accent: string;
  glyph: string;
  description: string;
  ability: ClassAbilityConfig;
}

export const CHARACTER_CATALOG: {
  ninja: CharacterMeta & { id: 'ninja'; ability: ShadowCloneAbility };
  mage: CharacterMeta & { id: 'mage'; ability: BlackHoleAbility };
  orc: CharacterMeta & { id: 'orc'; ability: OrcRoarAbility };
  engineer: CharacterMeta & { id: 'engineer'; ability: DeployTurretAbility };
} = {
  ninja: {
    id: 'ninja',
    name: 'Ninja',
    role: 'Asesino Ágil',
    color: '#6366f1',
    accent: '#f43f5e',
    glyph: '影',
    description:
      'Crea un clon espejo que se mueve contigo y replica todos tus ataques y magias (60% daño) por 8s.',
    ability: {
      id: 'shadow_clone',
      name: 'Clon de Sombra',
      cooldown: 13.5,
      energyCost: 30,
      duration: 8.0,
      damageScale: 0.60,
      mirrorDistance: 56,
    },
  },
  mage: {
    id: 'mage',
    name: 'Mago',
    role: 'Arcanista de Área',
    color: '#a855f7',
    accent: '#38bdf8',
    glyph: '✦',
    description:
      'Invoca un agujero negro que atrae enemigos al centro, inflige daño de área continuo y colapsa.',
    ability: {
      id: 'black_hole',
      name: 'Black Hole',
      cooldown: 11.5,
      energyCost: 35,
      duration: 4.2,
      castRange: 135,
      pullRadius: 195,
      pullStrength: 230,
      bossPullMult: 0.38,
      damageRadius: 95,
      tickInterval: 0.35,
      tickDamage: 42,
      collapseDamage: 110,
    },
  },
  orc: {
    id: 'orc',
    name: 'Orko',
    role: 'Berserker de Choque',
    color: '#22c55e',
    accent: '#fb923c',
    glyph: '⚡',
    description:
      'Aturde enemigos en área y otorga +28% velocidad de movimiento y +30% vel. de ataque por 5.5s.',
    ability: {
      id: 'orc_roar',
      name: 'Grito Orko',
      cooldown: 10.5,
      energyCost: 28,
      buffDuration: 5.5,
      radius: 190,
      staggerDuration: 2.1,
      shockDamage: 55,
      knockback: 260,
      moveSpeedMult: 1.28,
      attackCooldownMult: 0.70,
    },
  },
  engineer: {
    id: 'engineer',
    name: 'Ingeniero',
    role: 'Táctico de Torretas',
    color: '#f59e0b',
    accent: '#38bdf8',
    glyph: '⚙',
    description:
      'Despliega hasta 2 torretas (16s) con vida propia que atraen enemigos y escalan con tu daño, vel. ataque y crítico.',
    ability: {
      id: 'deploy_turret',
      name: 'Torreta Automática',
      cooldown: 8.0,
      energyCost: 28,
      duration: 16.0,
      maxActive: 2,
      hpRatio: 0.45,
      minHp: 90,
      range: 330,
      fireInterval: 0.68,
      baseDamage: 62,
      projectileSpeed: 500,
    },
  },
};

export function getCharacterMeta(id: CharacterId): CharacterMeta {
  return isCharacterId(id) ? CHARACTER_CATALOG[id] : CHARACTER_CATALOG[DEFAULT_CHARACTER_ID];
}
