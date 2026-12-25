import type { MeleeWeapon } from '../engine/types';

export type ElementType = 'none' | 'acid' | 'magma' | 'cryo' | 'voltaic';
export type WeaponSlot = MeleeWeapon;
export type BranchId = 'ambar' | 'cobalto' | 'medula';
export type RelicRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'divine';
export type ChestRewardTier = 'normal' | 'boss' | 'challenge';

export type RelicId =
  // Common
  | 'gafas_criticas'
  | 'pezuna_cabra'
  | 'jeringa_goop'
  | 'corazon_gelatina'
  // Rare
  | 'pluma_hermes'
  | 'bateria_carga'
  | 'colmillo_sanguino'
  | 'guantelete_titan'
  // Epic
  | 'ukelele_voltaico'
  | 'fuego_fatuo'
  | 'prisma_arcano'
  | 'escudo_atenea'
  // Legendary
  | 'ojo_ciclope'
  | 'daga_ceremonial'
  | 'pacto_carmesi'
  | 'marca_cazador'
  // Divine
  | 'trebol_57'
  | 'corona_olimpica'
  | 'reloj_cronos'
  | 'furia_zeus';

export interface RarityMeta {
  id: RelicRarity;
  label: string;
  color: string;
  border: string;
  bg: string;
  glow: string;
}

export interface BranchMeta {
  id: BranchId;
  name: string;
  shortName: string;
  archetype: string;
  color: string;
  maxRank: number;
  baseCost: number;
  costStep: number;
  summary: string;
  perRank: string[];
}

export interface RelicMeta {
  id: RelicId;
  name: string;
  rarity: RelicRarity;
  tag: string;
  summary: string;
  synergy: string;
  inspiration: string;
  color: string;
  cost: 0;
  source: 'arena_chest';
}

export interface WeaponCatalogMeta {
  id: MeleeWeapon;
  name: string;
  shortName: string;
  cost: number;
  color: string;
  defaultUnlocked: boolean;
  summary: string;
  chargedSummary: string;
}

export interface ElementMeta {
  id: ElementType;
  name: string;
  color: string;
  cost: number;
  defaultUnlocked: boolean;
  summary: string;
  synergy?: string;
}

export interface ComputedStats {
  maxHp: number;
  meleeDamageMult: number;
  rangedDamageMult: number;
  elementalDamageMult: number;
  critChance: number;
  critMult: number;
  whipSweetspotRatio: number;
  whipCritBonus: number;
  maxEnergy: number;
  energyRegen: number;
  moveSpeed: number;
  dashCooldown: number;
  invulnDuration: number;
  parryDamageMult: number;
  dashDamage: number;
  chargeDurationMult: number;
  specialCooldownMult: number;
  specialEnergyCostMult: number;
  magicCooldownMult: number;
  attackCooldownMult: number;
  weaponReachMult: number;
  knockbackMult: number;
  controlDurationMult: number;
  elementalReactionRadiusMult: number;
  statusBonusDamageMult: number;
  elementalTriggerEnergyGain: number;
  orbValueMult: number;
  crowbarBonusMult: number;
  bossCritBonusMult: number;
  executeThreshold: number;
  ukeleleProcChance: number;
  ukeleleTargets: number;
  ukeleleDamageRatio: number;
  deathNovaDamage: number;
  deathNovaRadius: number;
  ceremonialDaggerCount: number;
  ceremonialDaggerDamage: number;
  luckRerolls: number;
  divineSplashRatio: number;
  divineStrikeDamage: number;
  divineStrikeEvery: number;
  hasEmbestidaElemental: boolean;
  hasEscudoAtenea: boolean;
  hasPactoCarmesi: boolean;
  hasColmilloSanguino: boolean;
  hasPrismaArcano: boolean;
  hasFuriaZeus: boolean;
}

export interface DamageRollInput {
  baseDamage: number;
  kind: 'melee' | 'ranged' | 'dash' | 'parry';
  weapon?: WeaponSlot;
  isWhipSweetspot?: boolean;
  isComboFinisher?: boolean;
  targetCorroded?: boolean;
  targetHasElementalStatus?: boolean;
  targetHpRatio?: number;
  targetIsBoss?: boolean;
  comboCount?: number;
  rng?: () => number;
}

export interface DamageRollResult {
  damage: number;
  isCrit: boolean;
  element: ElementType;
  consumedParryCrit: boolean;
}

export interface BranchUpgradeResult {
  ok: boolean;
  hpDelta: number;
  reason?: string;
}

export interface RelicActionResult {
  ok: boolean;
  action: 'unlocked_equipped' | 'unlocked' | 'equipped' | 'unequipped' | 'failed';
  hpDelta: number;
  reason?: string;
}

export interface ElementSelectResult {
  ok: boolean;
  unlockedNow?: boolean;
  reason?: string;
}

export interface ChestRollOptions {
  arenaNumber?: number;
  tier?: ChestRewardTier;
  rng?: () => number;
}

export const MAX_BRANCH_RANK = 10;
export const BASE_BRANCH_COST = 40;
export const BRANCH_COST_STEP = 30;
export const MAX_RELIC_SLOTS = 20;

export const RARITY_ORDER: readonly RelicRarity[] = [
  'common',
  'rare',
  'epic',
  'legendary',
  'divine',
];

export const RARITY_DISPLAY_ORDER: readonly RelicRarity[] = [
  'divine',
  'legendary',
  'epic',
  'rare',
  'common',
];

export const RARITY_CATALOG: Record<RelicRarity, RarityMeta> = {
  common: {
    id: 'common',
    label: 'Común',
    color: '#94a3b8',
    border: '#cbd5e1',
    bg: 'rgba(51, 65, 85, 0.34)',
    glow: 'rgba(148, 163, 184, 0.35)',
  },
  rare: {
    id: 'rare',
    label: 'Rara',
    color: '#38bdf8',
    border: '#60a5fa',
    bg: 'rgba(14, 116, 144, 0.30)',
    glow: 'rgba(56, 189, 248, 0.42)',
  },
  epic: {
    id: 'epic',
    label: 'Épica',
    color: '#c084fc',
    border: '#a855f7',
    bg: 'rgba(107, 33, 168, 0.32)',
    glow: 'rgba(192, 132, 252, 0.46)',
  },
  legendary: {
    id: 'legendary',
    label: 'Legendaria',
    color: '#f43f5e',
    border: '#ef4444',
    bg: 'rgba(159, 18, 57, 0.34)',
    glow: 'rgba(244, 63, 94, 0.52)',
  },
  divine: {
    id: 'divine',
    label: 'Divina',
    color: '#facc15',
    border: '#fde047',
    bg: 'rgba(161, 98, 7, 0.34)',
    glow: 'rgba(250, 204, 21, 0.56)',
  },
};

export const BASE_STATS = {
  maxHp: 300,
  meleeDamageMult: 1.0,
  rangedDamageMult: 1.0,
  elementalDamageMult: 1.0,
  critChance: 0.05,
  critMult: 1.5,
  whipSweetspotRatio: 0.42,
  whipCritBonus: 0,
  maxEnergy: 100,
  energyRegen: 12,
  moveSpeed: 240,
  dashCooldown: 0.55,
  invulnDuration: 1.0,
  parryDamageMult: 1.0,
  dashDamage: 0,
} as const;

export const STAT_CAPS = {
  maxHpMin: 100,
  maxHpMax: 1450,
  critChanceMax: 0.75,
  critMultMax: 3.25,
  moveSpeedMin: 180,
  moveSpeedMax: 360,
  dashCooldownMin: 0.24,
  attackCooldownMin: 0.55,
  chargeDurationMin: 0.38,
  specialCooldownMin: 0.45,
  magicCooldownMin: 0.45,
} as const;

export const BRANCH_ORDER: readonly BranchId[] = ['ambar', 'cobalto', 'medula'];

export const RELIC_ORDER: readonly RelicId[] = [
  // Common
  'gafas_criticas',
  'pezuna_cabra',
  'jeringa_goop',
  'corazon_gelatina',
  // Rare
  'pluma_hermes',
  'bateria_carga',
  'colmillo_sanguino',
  'guantelete_titan',
  // Epic
  'ukelele_voltaico',
  'fuego_fatuo',
  'prisma_arcano',
  'escudo_atenea',
  // Legendary
  'ojo_ciclope',
  'daga_ceremonial',
  'pacto_carmesi',
  'marca_cazador',
  // Divine
  'trebol_57',
  'corona_olimpica',
  'reloj_cronos',
  'furia_zeus',
];

export const WEAPON_ORDER: readonly MeleeWeapon[] = ['blade', 'whip', 'hammer', 'boomerang'];

export const WEAPON_CATALOG: Record<MeleeWeapon, WeaponCatalogMeta> = {
  blade: {
    id: 'blade',
    name: 'Hoja Goop',
    shortName: 'HOJA',
    cost: 0,
    color: '#38bdf8',
    defaultUnlocked: true,
    summary: 'Combo rápido de 3 cortes en arco.',
    chargedSummary: 'Cargado: Corte Abanico (3 ondas)',
  },
  whip: {
    id: 'whip',
    name: 'Látigo Goop',
    shortName: 'LÁTIGO',
    cost: 45,
    color: '#facc15',
    defaultUnlocked: false,
    summary: 'Largo alcance con punta crítica (sweetspot).',
    chargedSummary: 'Cargado: Tormenta de 6 latigazos',
  },
  hammer: {
    id: 'hammer',
    name: 'Martillo de Guerra',
    shortName: 'MARTILLO',
    cost: 65,
    color: '#fb923c',
    defaultUnlocked: false,
    summary: 'Golpe pesado de alto daño y empuje.',
    chargedSummary: 'Cargado: Slam sísmico en área que aturde (stagger)',
  },
  boomerang: {
    id: 'boomerang',
    name: 'Búmeran Goop',
    shortName: 'BÚMERAN',
    cost: 60,
    color: '#34d399',
    defaultUnlocked: false,
    summary: 'Lanzamiento perforante de ida y vuelta.',
    chargedSummary: 'Cargado: 3 búmerans en cono con brillitos',
  },
};

export const ELEMENT_ORDER: readonly ElementType[] = [
  'none',
  'acid',
  'magma',
  'cryo',
  'voltaic',
];

export const BRANCH_CATALOG: Record<BranchId, BranchMeta> = {
  ambar: {
    id: 'ambar',
    name: 'Ámbar (Brutalidad)',
    shortName: 'Ámbar',
    archetype: 'Brutalidad',
    color: '#fbbf24',
    maxRank: MAX_BRANCH_RANK,
    baseCost: BASE_BRANCH_COST,
    costStep: BRANCH_COST_STEP,
    summary: '+12% daño melee, +0.08× daño crítico por rango',
    perRank: ['+12% daño melee', '+0.08× daño crítico'],
  },
  cobalto: {
    id: 'cobalto',
    name: 'Cobalto (Fluido)',
    shortName: 'Cobalto',
    archetype: 'Fluido',
    color: '#38bdf8',
    maxRank: MAX_BRANCH_RANK,
    baseCost: BASE_BRANCH_COST,
    costStep: BRANCH_COST_STEP,
    summary: '+14% daño de disparo y elemental, +12 energía máx., +2.0/s regeneración por rango',
    perRank: ['+14% daño disparo y elem.', '+12 energía máx.', '+2.0/s regen. energía'],
  },
  medula: {
    id: 'medula',
    name: 'Médula (Supervivencia)',
    shortName: 'Médula',
    archetype: 'Supervivencia',
    color: '#fb7185',
    maxRank: MAX_BRANCH_RANK,
    baseCost: BASE_BRANCH_COST,
    costStep: BRANCH_COST_STEP,
    summary: '+50 HP máx., +2.5% velocidad, -4% cooldown de dash, +12% daño de parry por rango',
    perRank: ['+50 HP máx.', '+2.5% velocidad', '-4% cooldown dash', '+12% daño parry'],
  },
};

export const RELIC_CATALOG: Record<RelicId, RelicMeta> = {
  // COMMON
  gafas_criticas: {
    id: 'gafas_criticas',
    name: 'Lentes del Buscador',
    rarity: 'common',
    tag: 'CRÍTICO',
    summary: '+10% prob. crítica y +0.15× daño crítico con todas las armas.',
    synergy: 'Espada · Látigo · Martillo · Búmeran',
    inspiration: 'RoR2 · Lens-Maker',
    color: RARITY_CATALOG.common.color,
    cost: 0,
    source: 'arena_chest',
  },
  pezuna_cabra: {
    id: 'pezuna_cabra',
    name: 'Pezuña Veloz',
    rarity: 'common',
    tag: 'MOVILIDAD',
    summary: '+12% velocidad de movimiento y -10% enfriamiento de Dash.',
    synergy: 'Todas las armas · Esquiva',
    inspiration: 'RoR2 · Goat Hoof',
    color: RARITY_CATALOG.common.color,
    cost: 0,
    source: 'arena_chest',
  },
  jeringa_goop: {
    id: 'jeringa_goop',
    name: 'Jeringa Viscosa',
    rarity: 'common',
    tag: 'CADENCIA',
    summary: '+14% velocidad de ataque y +10% daño melee con todas las armas.',
    synergy: 'Espada · Látigo · Martillo · Búmeran',
    inspiration: 'RoR2 · Syringe',
    color: RARITY_CATALOG.common.color,
    cost: 0,
    source: 'arena_chest',
  },
  corazon_gelatina: {
    id: 'corazon_gelatina',
    name: 'Corazón de Gelatina',
    rarity: 'common',
    tag: 'VIDA',
    summary: '+60 HP máx., +15 Goop máx. y +2.5/s regeneración de Goop.',
    synergy: 'Supervivencia · Magias',
    inspiration: 'BoI · Raw Liver',
    color: RARITY_CATALOG.common.color,
    cost: 0,
    source: 'arena_chest',
  },

  // RARE
  pluma_hermes: {
    id: 'pluma_hermes',
    name: 'Pluma de Aliento',
    rarity: 'rare',
    tag: 'DASH',
    summary: 'El Dash inflige 85 de daño, aplica el elemento de tu arma y -15% CD.',
    synergy: 'Dash + Elemento activo',
    inspiration: 'Hades · Greatest Reflex',
    color: RARITY_CATALOG.rare.color,
    cost: 0,
    source: 'arena_chest',
  },
  bateria_carga: {
    id: 'bateria_carga',
    name: 'Condensador de Carga',
    rarity: 'rare',
    tag: 'CARGA',
    summary: '-30% tiempo de carga, -20% CD y -20% Goop en habilidades cargadas.',
    synergy: 'Todas las armas · Habilidades cargadas',
    inspiration: 'RoR2 · Backup Mag',
    color: RARITY_CATALOG.rare.color,
    cost: 0,
    source: 'arena_chest',
  },
  colmillo_sanguino: {
    id: 'colmillo_sanguino',
    name: 'Colmillo de Cosecha',
    rarity: 'rare',
    tag: 'DRENAJE',
    summary: '+8% prob. crítica; cura +6 HP cada 3 críticos o cada 5 bajas.',
    synergy: 'Todas las armas · Críticos y bajas',
    inspiration: 'RoR2 · Harvester Scythe',
    color: RARITY_CATALOG.rare.color,
    cost: 0,
    source: 'arena_chest',
  },
  guantelete_titan: {
    id: 'guantelete_titan',
    name: 'Guantelete Sísmico',
    rarity: 'rare',
    tag: 'IMPACTO',
    summary: '+18% alcance/vuelo, +25% empuje, +30% aturdir/congelar y punta amplia.',
    synergy: 'Espada · Látigo · Martillo · Búmeran',
    inspiration: 'Hades · Poseidon',
    color: RARITY_CATALOG.rare.color,
    cost: 0,
    source: 'arena_chest',
  },

  // EPIC
  ukelele_voltaico: {
    id: 'ukelele_voltaico',
    name: 'Ukelele de Tormenta',
    rarity: 'epic',
    tag: 'CADENA',
    summary: '28% al golpear de lanzar rayos (55% daño) a hasta 2 enemigos.',
    synergy: 'Todas las armas · Cadena eléctrica',
    inspiration: 'RoR2 · Ukulele',
    color: RARITY_CATALOG.epic.color,
    cost: 0,
    source: 'arena_chest',
  },
  fuego_fatuo: {
    id: 'fuego_fatuo',
    name: 'Fuego Fatuo',
    rarity: 'epic',
    tag: 'EXPLOSIÓN',
    summary: 'Al derrotar enemigos explotan en una nova abrasadora (95 daño en área).',
    synergy: 'Todas las armas · Limpieza de horda',
    inspiration: 'RoR2 · Will-o-Wisp',
    color: RARITY_CATALOG.epic.color,
    cost: 0,
    source: 'arena_chest',
  },
  prisma_arcano: {
    id: 'prisma_arcano',
    name: 'Prisma Elemental',
    rarity: 'epic',
    tag: 'ELEMENTOS',
    summary: '+32% daño elem., +22% a enemigos con estado, +25% radio, +12 Goop y -22% CD Magia [F].',
    synergy: 'Ácido · Magma · Crio · Voltaico',
    inspiration: 'Hades · Privileged Status',
    color: RARITY_CATALOG.epic.color,
    cost: 0,
    source: 'arena_chest',
  },
  escudo_atenea: {
    id: 'escudo_atenea',
    name: 'Égida Reflejo',
    rarity: 'epic',
    tag: 'ESCUDO',
    summary: 'Escudo que bloquea 1 golpe (recarga 22s); Parry da +30 Goop y Crítico seguro.',
    synergy: 'Supervivencia · Parry',
    inspiration: 'BoI · Holy Mantle',
    color: RARITY_CATALOG.epic.color,
    cost: 0,
    source: 'arena_chest',
  },

  // LEGENDARY
  ojo_ciclope: {
    id: 'ojo_ciclope',
    name: 'Ojo de Polifemo',
    rarity: 'legendary',
    tag: 'BRUTALIDAD',
    summary: '+35% daño armas, +30% disparo, +0.35× crit y +45% vs enemigos ≥80% HP.',
    synergy: 'Todas las armas · Apertura letal',
    inspiration: 'BoI · Polyphemus',
    color: RARITY_CATALOG.legendary.color,
    cost: 0,
    source: 'arena_chest',
  },
  daga_ceremonial: {
    id: 'daga_ceremonial',
    name: 'Dagas Ceremoniales',
    rarity: 'legendary',
    tag: 'PROYECTILES',
    summary: 'Cada baja lanza 2 dagas espirituales teledirigidas (80 daño).',
    synergy: 'Todas las armas · Reacción en cadena',
    inspiration: 'RoR2 · Ceremonial Dagger',
    color: RARITY_CATALOG.legendary.color,
    cost: 0,
    source: 'arena_chest',
  },
  pacto_carmesi: {
    id: 'pacto_carmesi',
    name: 'Pacto de Sangre',
    rarity: 'legendary',
    tag: 'FRENESÍ',
    summary: 'Al matar: -0.30s Dash y +18% vel. (2.5s); Combo ≥4: +20% crit, +20% vel. atq. y +25% daño.',
    synergy: 'Todas las armas · Combo y bajas',
    inspiration: 'Hades · Ares Frenzy',
    color: RARITY_CATALOG.legendary.color,
    cost: 0,
    source: 'arena_chest',
  },
  marca_cazador: {
    id: 'marca_cazador',
    name: 'Marca de Artemisa',
    rarity: 'legendary',
    tag: 'EJECUCIÓN',
    summary: '+16% prob. crítica, +25% daño crit a jefes y ejecuta normales bajo 18% HP.',
    synergy: 'Todas las armas · Cazajefes',
    inspiration: 'Hades · Artemis',
    color: RARITY_CATALOG.legendary.color,
    cost: 0,
    source: 'arena_chest',
  },

  // DIVINE
  trebol_57: {
    id: 'trebol_57',
    name: 'Trébol de 57 Hojas',
    rarity: 'divine',
    tag: 'FORTUNA',
    summary: 'Re-tira críticos y efectos tomando el mejor resultado, +12% crit y +35% orbes.',
    synergy: 'Todas las armas · Economía y suerte',
    inspiration: 'RoR2 · 57 Leaf Clover',
    color: RARITY_CATALOG.divine.color,
    cost: 0,
    source: 'arena_chest',
  },
  corona_olimpica: {
    id: 'corona_olimpica',
    name: 'Corona de los Dioses',
    rarity: 'divine',
    tag: 'OMNIPOTENCIA',
    summary: '+40% daño armas/disparo/elem., +100 HP máx., +0.35s invuln y +20% alcance.',
    synergy: 'Todas las armas y elementos',
    inspiration: 'BoI · Sacred Heart',
    color: RARITY_CATALOG.divine.color,
    cost: 0,
    source: 'arena_chest',
  },
  reloj_cronos: {
    id: 'reloj_cronos',
    name: 'Reloj de Cronos',
    rarity: 'divine',
    tag: 'TIEMPO',
    summary: '-40% CD Magia [F], habilidades cargadas y Dash, -40% carga y +12/s Goop.',
    synergy: 'Todas las armas y magias',
    inspiration: 'RoR2 · Alien Head',
    color: RARITY_CATALOG.divine.color,
    cost: 0,
    source: 'arena_chest',
  },
  furia_zeus: {
    id: 'furia_zeus',
    name: 'Rayo del Olimpo',
    rarity: 'divine',
    tag: 'DIVINIDAD',
    summary: 'Cada ataque detona una onda divina (35% daño) y cada 4º golpe cae un rayo (160 daño).',
    synergy: 'Todas las armas · Área divina',
    inspiration: 'BoI · Godhead',
    color: RARITY_CATALOG.divine.color,
    cost: 0,
    source: 'arena_chest',
  },
};

export function getRelicIdsByRarity(rarity: RelicRarity): RelicId[] {
  return RELIC_ORDER.filter((id) => RELIC_CATALOG[id].rarity === rarity);
}

export function getRarityWeights(
  arenaNumber: number,
  tier: ChestRewardTier,
): Record<RelicRarity, number> {
  if (tier === 'challenge') {
    return { common: 0, rare: 0, epic: 34, legendary: 36, divine: 22 };
  }
  if (tier === 'boss') {
    if (arenaNumber <= 5) {
      return { common: 0, rare: 24, epic: 38, legendary: 25, divine: 13 };
    }
    return { common: 0, rare: 14, epic: 36, legendary: 31, divine: 19 };
  }
  if (arenaNumber <= 2) {
    return { common: 50, rare: 32, epic: 13, legendary: 4, divine: 1 };
  }
  if (arenaNumber <= 5) {
    return { common: 36, rare: 34, epic: 19, legendary: 8, divine: 3 };
  }
  if (arenaNumber <= 8) {
    return { common: 24, rare: 32, epic: 25, legendary: 13, divine: 6 };
  }
  return { common: 15, rare: 27, epic: 29, legendary: 19, divine: 10 };
}

export const ELEMENT_CATALOG: Record<ElementType, ElementMeta> = {
  none: {
    id: 'none',
    name: 'Neutro',
    color: '#e2e8f0',
    cost: 0,
    defaultUnlocked: true,
    summary: 'Sin infusión elemental. Daño físico puro sin estados alterados.',
  },
  acid: {
    id: 'acid',
    name: 'Ácido',
    color: '#4ade80',
    cost: 0,
    defaultUnlocked: true,
    summary: 'Veneno DoT y corrosión (+25% daño recibido).',
  },
  magma: {
    id: 'magma',
    name: 'Magma',
    color: '#fb923c',
    cost: 0,
    defaultUnlocked: true,
    summary: 'Quemadura DoT y detonación explosiva al hacer crítico.',
    synergy: 'Vapor al chocar con Crio-Gel',
  },
  cryo: {
    id: 'cryo',
    name: 'Crio-Gel',
    color: '#38bdf8',
    cost: 45,
    defaultUnlocked: false,
    summary: 'Ralentiza 35% y congela a 3 cargas (+ Vapor con Magma).',
    synergy: 'Reacción Vapor con Magma',
  },
  voltaic: {
    id: 'voltaic',
    name: 'Voltaico',
    color: '#c084fc',
    cost: 45,
    defaultUnlocked: false,
    summary: 'Cadena eléctrica del 40% al enemigo cercano.',
  },
};

function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

export class PlayerBuild {
  public orbs = 0;
  public branches: Record<BranchId, number> = { ambar: 0, cobalto: 0, medula: 0 };
  public unlockedRelics = new Set<RelicId>();
  public equippedRelics: RelicId[] = [];
  public readonly maxRelicSlots = MAX_RELIC_SLOTS;
  public unlockedElements = new Set<ElementType>(['none', 'acid', 'magma']);
  public unlockedWeapons = new Set<MeleeWeapon>(['blade']);
  public weaponElements: Record<MeleeWeapon, ElementType> = {
    blade: 'none',
    whip: 'none',
    hammer: 'none',
    boomerang: 'none',
  };
  public parryGuaranteedCrit = false;
  public killSprintTimer = 0;
  public siphonKillCounter = 0;
  public holyShieldReady = false;
  public holyShieldCooldown = 0;
  public critHealCounter = 0;
  public divineStrikeCounter = 0;

  public get bladeElement(): ElementType {
    return this.weaponElements.blade;
  }

  public set bladeElement(value: ElementType) {
    this.weaponElements.blade = value;
  }

  public get whipElement(): ElementType {
    return this.weaponElements.whip;
  }

  public set whipElement(value: ElementType) {
    this.weaponElements.whip = value;
  }

  public hasRelic(id: RelicId): boolean {
    return this.equippedRelics.includes(id);
  }

  public isWeaponUnlocked(weapon: MeleeWeapon): boolean {
    return this.unlockedWeapons.has(weapon);
  }

  public getUnlockedWeapons(): MeleeWeapon[] {
    return WEAPON_ORDER.filter((weapon) => this.unlockedWeapons.has(weapon));
  }

  public buyWeapon(weapon: MeleeWeapon): { ok: boolean; reason?: string } {
    if (this.unlockedWeapons.has(weapon)) {
      return { ok: false, reason: 'Ya desbloqueada' };
    }
    const meta = WEAPON_CATALOG[weapon];
    if (this.orbs < meta.cost) {
      return { ok: false, reason: 'Orbes insuficientes' };
    }
    this.orbs -= meta.cost;
    this.unlockedWeapons.add(weapon);
    return { ok: true };
  }

  public reset(): void {
    this.orbs = 0;
    this.branches = { ambar: 0, cobalto: 0, medula: 0 };
    this.unlockedRelics = new Set<RelicId>();
    this.equippedRelics = [];
    this.unlockedElements = new Set<ElementType>(['none', 'acid', 'magma']);
    this.unlockedWeapons = new Set<MeleeWeapon>(['blade']);
    this.weaponElements = {
      blade: 'none',
      whip: 'none',
      hammer: 'none',
      boomerang: 'none',
    };
    this.parryGuaranteedCrit = false;
    this.killSprintTimer = 0;
    this.siphonKillCounter = 0;
    this.holyShieldReady = false;
    this.holyShieldCooldown = 0;
    this.critHealCounter = 0;
    this.divineStrikeCounter = 0;
  }

  public resetArenaTransientState(): void {
    this.holyShieldReady = this.hasRelic('escudo_atenea');
    this.holyShieldCooldown = 0;
  }

  public addOrbs(amount: number): void {
    if (!Number.isFinite(amount) || amount <= 0) {
      return;
    }
    this.orbs += Math.floor(amount);
  }

  public getBranchCost(branch: BranchId): number {
    const meta = BRANCH_CATALOG[branch];
    return meta.baseCost + this.branches[branch] * meta.costStep;
  }

  public upgradeBranch(branch: BranchId): BranchUpgradeResult {
    const meta = BRANCH_CATALOG[branch];
    const currentRank = this.branches[branch];
    if (currentRank >= meta.maxRank) {
      return { ok: false, hpDelta: 0, reason: 'Rango máximo alcanzado' };
    }
    const cost = this.getBranchCost(branch);
    if (this.orbs < cost) {
      return { ok: false, hpDelta: 0, reason: 'Orbes insuficientes' };
    }
    const prevMaxHp = this.getStats().maxHp;
    this.orbs -= cost;
    this.branches[branch] = currentRank + 1;
    const nextMaxHp = this.getStats().maxHp;
    return { ok: true, hpDelta: nextMaxHp - prevMaxHp };
  }

  public unlockRelic(id: RelicId): RelicActionResult {
    if (this.unlockedRelics.has(id)) {
      return { ok: false, action: 'failed', hpDelta: 0, reason: 'Ya desbloqueada' };
    }
    const prevMaxHp = this.getStats().maxHp;
    this.unlockedRelics.add(id);
    if (!this.equippedRelics.includes(id)) {
      this.equippedRelics.push(id);
    }
    if (id === 'escudo_atenea') {
      this.holyShieldReady = true;
      this.holyShieldCooldown = 0;
    }
    const nextMaxHp = this.getStats().maxHp;
    return { ok: true, action: 'unlocked_equipped', hpDelta: nextMaxHp - prevMaxHp };
  }

  public toggleRelic(id: RelicId): RelicActionResult {
    if (!this.unlockedRelics.has(id)) {
      return {
        ok: false,
        action: 'failed',
        hpDelta: 0,
        reason: 'Se obtiene en Cofres de Reliquia al despejar arenas',
      };
    }
    return {
      ok: false,
      action: 'failed',
      hpDelta: 0,
      reason: 'Las reliquias recolectadas permanecen siempre activas',
    };
  }

  public rollChestRelicChoices(
    count = 3,
    optsOrRng?: (() => number) | ChestRollOptions,
  ): RelicId[] {
    const targetCount = Math.max(0, Math.floor(count));
    if (targetCount === 0) {
      return [];
    }

    const rng =
      typeof optsOrRng === 'function'
        ? optsOrRng
        : optsOrRng?.rng ?? Math.random;
    const arenaNumber =
      typeof optsOrRng === 'object' && optsOrRng !== null && optsOrRng.arenaNumber !== undefined
        ? optsOrRng.arenaNumber
        : 1;
    const tier: ChestRewardTier =
      typeof optsOrRng === 'object' && optsOrRng !== null && optsOrRng.tier !== undefined
        ? optsOrRng.tier
        : 'normal';

    const weights = getRarityWeights(arenaNumber, tier);
    const availableByRarity: Record<RelicRarity, RelicId[]> = {
      common: [],
      rare: [],
      epic: [],
      legendary: [],
      divine: [],
    };
    for (const id of RELIC_ORDER) {
      if (!this.unlockedRelics.has(id)) {
        availableByRarity[RELIC_CATALOG[id].rarity].push(id);
      }
    }
    if (tier !== 'normal') {
      availableByRarity.common = [];
    }
    if (tier === 'challenge') {
      availableByRarity.rare = [];
    }

    const chosen: RelicId[] = [];
    while (chosen.length < targetCount) {
      const candidates = RARITY_ORDER.filter((rarity) => availableByRarity[rarity].length > 0);
      if (candidates.length === 0) {
        break;
      }

      const weightedCandidates = candidates.filter((rarity) => weights[rarity] > 0);
      const activeRarities = weightedCandidates.length > 0 ? weightedCandidates : candidates;

      let selectedRarity: RelicRarity;
      if (weightedCandidates.length > 0) {
        const totalWeight = activeRarities.reduce((sum, r) => sum + weights[r], 0);
        let roll = rng() * totalWeight;
        selectedRarity = activeRarities[activeRarities.length - 1];
        for (const r of activeRarities) {
          roll -= weights[r];
          if (roll < 0) {
            selectedRarity = r;
            break;
          }
        }
      } else {
        const idx = Math.max(
          0,
          Math.min(activeRarities.length - 1, Math.floor(rng() * activeRarities.length)),
        );
        selectedRarity = activeRarities[idx];
      }

      const bucket = availableByRarity[selectedRarity];
      const pickIdx = Math.max(0, Math.min(bucket.length - 1, Math.floor(rng() * bucket.length)));
      const [picked] = bucket.splice(pickIdx, 1);
      chosen.push(picked);
    }

    return chosen;
  }

  public rollChanceWithLuck(chance: number, rng: () => number = Math.random): boolean {
    if (chance <= 0) {
      return false;
    }
    if (chance >= 1) {
      return true;
    }
    const attempts = 1 + (this.hasRelic('trebol_57') ? 1 : 0);
    for (let i = 0; i < attempts; i += 1) {
      if (rng() < chance) {
        return true;
      }
    }
    return false;
  }

  public tryAbsorbHitWithShield(): boolean {
    if (this.hasRelic('escudo_atenea') && this.holyShieldReady) {
      this.holyShieldReady = false;
      this.holyShieldCooldown = 22;
      return true;
    }
    return false;
  }

  public getWeaponElement(weapon: WeaponSlot): ElementType {
    return this.weaponElements[weapon];
  }

  public selectWeaponElement(weapon: WeaponSlot, element: ElementType): ElementSelectResult {
    const meta = ELEMENT_CATALOG[element];
    let unlockedNow = false;

    if (!this.unlockedElements.has(element)) {
      if (this.orbs < meta.cost) {
        return { ok: false, reason: 'Orbes insuficientes' };
      }
      this.orbs -= meta.cost;
      this.unlockedElements.add(element);
      unlockedNow = true;
    }

    this.weaponElements[weapon] = element;

    return unlockedNow ? { ok: true, unlockedNow: true } : { ok: true };
  }

  public triggerParry(): number {
    if (this.hasRelic('escudo_atenea')) {
      this.parryGuaranteedCrit = true;
      return 30;
    }
    return 0;
  }

  public triggerCrit(): { healAmount: number } {
    let healAmount = 0;
    if (this.hasRelic('colmillo_sanguino')) {
      this.critHealCounter += 1;
      if (this.critHealCounter >= 3) {
        this.critHealCounter = 0;
        healAmount = 6;
      }
    }
    return { healAmount };
  }

  public triggerHit(): { divineStrike: boolean } {
    let divineStrike = false;
    if (this.hasRelic('furia_zeus')) {
      this.divineStrikeCounter += 1;
      if (this.divineStrikeCounter >= 4) {
        this.divineStrikeCounter = 0;
        divineStrike = true;
      }
    }
    return { divineStrike };
  }

  public triggerKill(): { dashCooldownReduction: number; healAmount: number } {
    let dashCooldownReduction = 0;
    let healAmount = 0;

    if (this.hasRelic('pacto_carmesi')) {
      this.killSprintTimer = 2.5;
      dashCooldownReduction = 0.30;
    }

    if (this.hasRelic('colmillo_sanguino')) {
      this.siphonKillCounter += 1;
      if (this.siphonKillCounter >= 5) {
        this.siphonKillCounter = 0;
        healAmount = 6;
      }
    }

    return { dashCooldownReduction, healAmount };
  }

  public updateTimers(dt: number): void {
    if (!Number.isFinite(dt) || dt <= 0) {
      return;
    }
    if (this.killSprintTimer > 0) {
      this.killSprintTimer = Math.max(0, round4(this.killSprintTimer - dt));
    }
    if (this.hasRelic('escudo_atenea') && !this.holyShieldReady && this.holyShieldCooldown > 0) {
      this.holyShieldCooldown = Math.max(0, round4(this.holyShieldCooldown - dt));
      if (this.holyShieldCooldown === 0) {
        this.holyShieldReady = true;
      }
    }
  }

  public getStats(comboCount = 0): ComputedStats {
    const { ambar, cobalto, medula } = this.branches;

    // Common
    const hasGafas = this.hasRelic('gafas_criticas');
    const hasPezuna = this.hasRelic('pezuna_cabra');
    const hasJeringa = this.hasRelic('jeringa_goop');
    const hasCorazon = this.hasRelic('corazon_gelatina');
    // Rare
    const hasPluma = this.hasRelic('pluma_hermes');
    const hasBateria = this.hasRelic('bateria_carga');
    const hasColmilloSanguino = this.hasRelic('colmillo_sanguino');
    const hasGuantelete = this.hasRelic('guantelete_titan');
    // Epic
    const hasUkelele = this.hasRelic('ukelele_voltaico');
    const hasFuegoFatuo = this.hasRelic('fuego_fatuo');
    const hasPrismaArcano = this.hasRelic('prisma_arcano');
    const hasEscudoAtenea = this.hasRelic('escudo_atenea');
    // Legendary
    const hasOjo = this.hasRelic('ojo_ciclope');
    const hasDaga = this.hasRelic('daga_ceremonial');
    const hasPactoCarmesi = this.hasRelic('pacto_carmesi');
    const hasMarca = this.hasRelic('marca_cazador');
    // Divine
    const hasTrebol = this.hasRelic('trebol_57');
    const hasCorona = this.hasRelic('corona_olimpica');
    const hasReloj = this.hasRelic('reloj_cronos');
    const hasFuriaZeus = this.hasRelic('furia_zeus');

    const pactoComboActive = hasPactoCarmesi && comboCount >= 4;

    const maxHp = Math.min(
      STAT_CAPS.maxHpMax,
      Math.max(
        STAT_CAPS.maxHpMin,
        BASE_STATS.maxHp + medula * 50 + (hasCorazon ? 60 : 0) + (hasCorona ? 100 : 0),
      ),
    );
    const meleeDamageMult = round4(
      BASE_STATS.meleeDamageMult +
        ambar * 0.12 +
        (hasJeringa ? 0.10 : 0) +
        (hasOjo ? 0.35 : 0) +
        (hasCorona ? 0.40 : 0) +
        (pactoComboActive ? 0.25 : 0),
    );
    const rangedDamageMult = round4(
      BASE_STATS.rangedDamageMult +
        cobalto * 0.14 +
        (hasOjo ? 0.30 : 0) +
        (hasCorona ? 0.40 : 0) +
        (pactoComboActive ? 0.25 : 0),
    );
    const elementalDamageMult = round4(
      BASE_STATS.elementalDamageMult +
        cobalto * 0.14 +
        (hasPrismaArcano ? 0.32 : 0) +
        (hasCorona ? 0.40 : 0),
    );
    const critChance = Math.min(
      STAT_CAPS.critChanceMax,
      round4(
        BASE_STATS.critChance +
          (hasGafas ? 0.10 : 0) +
          (hasColmilloSanguino ? 0.08 : 0) +
          (hasMarca ? 0.16 : 0) +
          (hasTrebol ? 0.12 : 0) +
          (pactoComboActive ? 0.20 : 0),
      ),
    );
    const critMult = Math.min(
      STAT_CAPS.critMultMax,
      round4(
        BASE_STATS.critMult +
          ambar * 0.08 +
          (hasGafas ? 0.15 : 0) +
          (hasOjo ? 0.35 : 0),
      ),
    );
    const whipSweetspotRatio = round4(
      BASE_STATS.whipSweetspotRatio + (hasGuantelete ? 0.08 : 0),
    );
    const whipCritBonus = BASE_STATS.whipCritBonus;
    const maxEnergy = BASE_STATS.maxEnergy + cobalto * 12 + (hasCorazon ? 15 : 0);
    const energyRegen = round4(
      BASE_STATS.energyRegen +
        cobalto * 2.0 +
        (hasCorazon ? 2.5 : 0) +
        (hasReloj ? 12 : 0),
    );

    const speedMult =
      1 +
      medula * 0.025 +
      (hasPezuna ? 0.12 : 0) +
      (this.killSprintTimer > 0 ? 0.18 : 0);
    const moveSpeed = Math.min(
      STAT_CAPS.moveSpeedMax,
      Math.max(STAT_CAPS.moveSpeedMin, round4(BASE_STATS.moveSpeed * speedMult)),
    );
    const dashCooldown = Math.max(
      STAT_CAPS.dashCooldownMin,
      round4(
        BASE_STATS.dashCooldown *
          (1 - medula * 0.04) *
          (hasPezuna ? 0.90 : 1) *
          (hasPluma ? 0.85 : 1) *
          (hasReloj ? 0.60 : 1),
      ),
    );
    const invulnDuration = round4(
      BASE_STATS.invulnDuration + (hasCorona ? 0.35 : 0),
    );
    const parryDamageMult = round4(BASE_STATS.parryDamageMult + medula * 0.12);
    const dashDamage = hasPluma ? 85 : BASE_STATS.dashDamage;

    const chargeDurationMult = Math.max(
      STAT_CAPS.chargeDurationMin,
      round4((hasBateria ? 0.70 : 1) * (hasReloj ? 0.60 : 1)),
    );
    const specialCooldownMult = Math.max(
      STAT_CAPS.specialCooldownMin,
      round4((hasBateria ? 0.80 : 1) * (hasReloj ? 0.60 : 1)),
    );
    const specialEnergyCostMult = hasBateria ? 0.80 : 1;
    const magicCooldownMult = Math.max(
      STAT_CAPS.magicCooldownMin,
      round4((hasPrismaArcano ? 0.78 : 1) * (hasReloj ? 0.60 : 1)),
    );
    const attackCooldownMult = Math.max(
      STAT_CAPS.attackCooldownMin,
      round4((hasJeringa ? 0.86 : 1) * (pactoComboActive ? 0.80 : 1)),
    );
    const weaponReachMult = round4(
      1 + (hasGuantelete ? 0.18 : 0) + (hasCorona ? 0.20 : 0),
    );
    const knockbackMult = hasGuantelete ? 1.25 : 1;
    const controlDurationMult = hasGuantelete ? 1.30 : 1;
    const elementalReactionRadiusMult = hasPrismaArcano ? 1.25 : 1;
    const statusBonusDamageMult = hasPrismaArcano ? 0.22 : 0;
    const elementalTriggerEnergyGain = hasPrismaArcano ? 12 : 0;
    const orbValueMult = hasTrebol ? 1.35 : 1;

    return {
      maxHp,
      meleeDamageMult,
      rangedDamageMult,
      elementalDamageMult,
      critChance,
      critMult,
      whipSweetspotRatio,
      whipCritBonus,
      maxEnergy,
      energyRegen,
      moveSpeed,
      dashCooldown,
      invulnDuration,
      parryDamageMult,
      dashDamage,
      chargeDurationMult,
      specialCooldownMult,
      specialEnergyCostMult,
      magicCooldownMult,
      attackCooldownMult,
      weaponReachMult,
      knockbackMult,
      controlDurationMult,
      elementalReactionRadiusMult,
      statusBonusDamageMult,
      elementalTriggerEnergyGain,
      orbValueMult,
      crowbarBonusMult: hasOjo ? 0.45 : 0,
      bossCritBonusMult: hasMarca ? 0.25 : 0,
      executeThreshold: hasMarca ? 0.18 : 0,
      ukeleleProcChance: hasUkelele ? 0.28 : 0,
      ukeleleTargets: hasUkelele ? 2 : 0,
      ukeleleDamageRatio: hasUkelele ? 0.55 : 0,
      deathNovaDamage: hasFuegoFatuo ? 95 : 0,
      deathNovaRadius: hasFuegoFatuo ? 130 : 0,
      ceremonialDaggerCount: hasDaga ? 2 : 0,
      ceremonialDaggerDamage: hasDaga ? 80 : 0,
      luckRerolls: hasTrebol ? 1 : 0,
      divineSplashRatio: hasFuriaZeus ? 0.35 : 0,
      divineStrikeDamage: hasFuriaZeus ? 160 : 0,
      divineStrikeEvery: hasFuriaZeus ? 4 : 0,
      hasEmbestidaElemental: hasPluma,
      hasEscudoAtenea,
      hasPactoCarmesi,
      hasColmilloSanguino,
      hasPrismaArcano,
      hasFuriaZeus,
    };
  }

  public rollDamage(input: DamageRollInput): DamageRollResult {
    const stats = this.getStats(input.comboCount ?? 0);

    let kindMult = 1.0;
    switch (input.kind) {
      case 'melee':
        kindMult = stats.meleeDamageMult;
        break;
      case 'ranged':
        kindMult = stats.rangedDamageMult;
        break;
      case 'parry':
        kindMult = stats.parryDamageMult;
        break;
      case 'dash':
        kindMult = 1.0;
        break;
    }

    const element: ElementType = input.weapon ? this.getWeaponElement(input.weapon) : 'none';

    let isCrit = false;
    let consumedParryCrit = false;

    if (this.parryGuaranteedCrit) {
      isCrit = true;
      consumedParryCrit = true;
      this.parryGuaranteedCrit = false;
    } else if (input.isWhipSweetspot) {
      isCrit = true;
    } else {
      const effectiveCritChance = Math.min(
        STAT_CAPS.critChanceMax,
        round4(stats.critChance + (input.isComboFinisher ? 0.15 : 0)),
      );
      isCrit = this.rollChanceWithLuck(effectiveCritChance, input.rng);
    }

    let rawDamage = Math.max(0, input.baseDamage) * kindMult;
    if (input.targetHpRatio !== undefined && input.targetHpRatio >= 0.8 && stats.crowbarBonusMult > 0) {
      rawDamage *= 1 + stats.crowbarBonusMult;
    }
    if (isCrit) {
      rawDamage *= stats.critMult + (input.weapon === 'whip' ? stats.whipCritBonus : 0);
      if (input.targetIsBoss && stats.bossCritBonusMult > 0) {
        rawDamage *= 1 + stats.bossCritBonusMult;
      }
    }
    if (input.targetCorroded) {
      rawDamage *= 1.25;
    }
    if (input.targetHasElementalStatus && stats.statusBonusDamageMult > 0) {
      rawDamage *= 1 + stats.statusBonusDamageMult;
    }

    const damage = Math.max(1, Math.round(rawDamage));
    return {
      damage,
      isCrit,
      element,
      consumedParryCrit,
    };
  }
}
