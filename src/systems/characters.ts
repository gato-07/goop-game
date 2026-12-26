export type CharacterId = 'ninja' | 'mage' | 'orc' | 'engineer';

export type ClassAbilityId = 'shadow_clone' | 'black_hole' | 'orc_roar' | 'deploy_turret';

export type UltimateId = 'ninja_ult' | 'mage_ult' | 'orc_ult' | 'engineer_ult';

export const ULTIMATE_MAX_CHARGE = 100;

export const ULTIMATE_CHARGE_RULES = {
  hitBase: 1.2,
  hitPerDamageDiv: 75,
  hitMin: 1.2,
  hitMax: 5.5,
  critBonus: 1.5,
  killNormal: 6,
  killBoss: 25,
  hurt: 14,
  shieldBlock: 10,
  parry: 12,
} as const;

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

export interface BaseUltimateConfig {
  id: UltimateId;
  name: string;
  glyph: string;
  description: string;
}

export interface NinjaUltimate extends BaseUltimateConfig {
  id: 'ninja_ult';
  cloneCount: number;
  cloneDuration: number;
  invulnDuration: number;
  waveCount: number;
  waveBaseDamage: number;
}

export interface MageUltimate extends BaseUltimateConfig {
  id: 'mage_ult';
  blastRadius: number;
  blastDamage: number;
  staggerDuration: number;
  megaPullRadius: number;
  megaDamageRadius: number;
  megaDuration: number;
  megaTickDamage: number;
  megaCollapseDamage: number;
}

export interface OrcUltimate extends BaseUltimateConfig {
  id: 'orc_ult';
  waveCount: number;
  radius: number;
  shockDamage: number;
  staggerDuration: number;
  knockback: number;
  healRatio: number;
  invulnDuration: number;
  buffDuration: number;
  moveSpeedMult: number;
  attackCooldownMult: number;
  meleeDamageMultBonus: number;
}

export interface EngineerUltimate extends BaseUltimateConfig {
  id: 'engineer_ult';
  turretCount: number;
  maxTotalTurrets: number;
  turretHpMult: number;
  turretDuration: number;
  turretFireInterval: number;
  beamTargets: number;
  beamDamage: number;
  beamStaggerDuration: number;
}

export type UltimateConfig =
  | NinjaUltimate
  | MageUltimate
  | OrcUltimate
  | EngineerUltimate;

export interface CharacterMeta {
  id: CharacterId;
  name: string;
  role: string;
  color: string;
  accent: string;
  glyph: string;
  description: string;
  ability: ClassAbilityConfig;
  ultimate: UltimateConfig;
}

export const CHARACTER_CATALOG: {
  ninja: CharacterMeta & { id: 'ninja'; ability: ShadowCloneAbility; ultimate: NinjaUltimate };
  mage: CharacterMeta & { id: 'mage'; ability: BlackHoleAbility; ultimate: MageUltimate };
  orc: CharacterMeta & { id: 'orc'; ability: OrcRoarAbility; ultimate: OrcUltimate };
  engineer: CharacterMeta & { id: 'engineer'; ability: DeployTurretAbility; ultimate: EngineerUltimate };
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
    ultimate: {
      id: 'ninja_ult',
      name: 'Danza Umbría',
      glyph: '刃',
      description:
        'Invoca 2 clones espejo (7s), otorga invisibilidad breve y lanza 12 ondas espectrales en 360°.',
      cloneCount: 2,
      cloneDuration: 7.0,
      invulnDuration: 1.2,
      waveCount: 12,
      waveBaseDamage: 140,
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
    ultimate: {
      id: 'mage_ult',
      name: 'Supernova Astral',
      glyph: '✸',
      description:
        'Detonación cósmica que aplica los 4 elementos y genera un Mega Black Hole (5s).',
      blastRadius: 290,
      blastDamage: 240,
      staggerDuration: 1.5,
      megaPullRadius: 260,
      megaDamageRadius: 125,
      megaDuration: 5.0,
      megaTickDamage: 62,
      megaCollapseDamage: 180,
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
    ultimate: {
      id: 'orc_ult',
      name: 'Furia Titánica',
      glyph: 'Ω',
      description:
        '3 ondas sísmicas, cura +35% HP, invulnerabilidad breve y modo Coloso por 8s.',
      waveCount: 3,
      radius: 260,
      shockDamage: 200,
      staggerDuration: 2.8,
      knockback: 360,
      healRatio: 0.35,
      invulnDuration: 1.5,
      buffDuration: 8.0,
      moveSpeedMult: 1.40,
      attackCooldownMult: 0.60,
      meleeDamageMultBonus: 0.35,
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
    ultimate: {
      id: 'engineer_ult',
      name: 'Fortaleza Orbital',
      glyph: '◈',
      description:
        'Despliega 2 mega-torretas sobrecargadas (20s) y dispara un bombardeo EMP orbital a 6 enemigos.',
      turretCount: 2,
      maxTotalTurrets: 3,
      turretHpMult: 1.6,
      turretDuration: 20.0,
      turretFireInterval: 0.42,
      beamTargets: 6,
      beamDamage: 185,
      beamStaggerDuration: 1.6,
    },
  },
};

export function getCharacterMeta(id: CharacterId): CharacterMeta {
  return isCharacterId(id) ? CHARACTER_CATALOG[id] : CHARACTER_CATALOG[DEFAULT_CHARACTER_ID];
}
