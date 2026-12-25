import type { MeleeWeapon } from '../engine/types';

export type ElementType = 'none' | 'acid' | 'magma' | 'cryo' | 'voltaic';
export type WeaponSlot = MeleeWeapon;
export type BranchId = 'ambar' | 'cobalto' | 'medula';
export type RelicId =
  | 'filo_universal'
  | 'nucleo_cargado'
  | 'prisma_elemental'
  | 'catalizador_caustico'
  | 'impulso_sismico'
  | 'embestida_elemental'
  | 'ritmo_frenetico'
  | 'corazon_vampirico';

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
  tag: string;
  summary: string;
  synergy: string;
  color: string;
  cost: 0;
  source: 'boss_chest';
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
  hasPrismaElemental: boolean;
  hasCatalizadorCaustico: boolean;
  hasImpulsoSismico: boolean;
  hasEmbestidaElemental: boolean;
  hasRitmoFrenetico: boolean;
  hasCorazonVampirico: boolean;
}

export interface DamageRollInput {
  baseDamage: number;
  kind: 'melee' | 'ranged' | 'dash' | 'parry';
  weapon?: WeaponSlot;
  isWhipSweetspot?: boolean;
  isComboFinisher?: boolean;
  targetCorroded?: boolean;
  targetHasElementalStatus?: boolean;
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

export const MAX_BRANCH_RANK = 10;
export const BASE_BRANCH_COST = 40;
export const BRANCH_COST_STEP = 30;
export const MAX_RELIC_SLOTS = 3;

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
  critChanceMax: 0.55,
  critMultMax: 2.75,
  moveSpeedMin: 180,
  moveSpeedMax: 320,
  dashCooldownMin: 0.32,
} as const;

export const BRANCH_ORDER: readonly BranchId[] = ['ambar', 'cobalto', 'medula'];

export const RELIC_ORDER: readonly RelicId[] = [
  'filo_universal',
  'nucleo_cargado',
  'prisma_elemental',
  'catalizador_caustico',
  'impulso_sismico',
  'embestida_elemental',
  'ritmo_frenetico',
  'corazon_vampirico',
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
  filo_universal: {
    id: 'filo_universal',
    name: 'Piedra de Afilar Viva',
    tag: 'ARMAS',
    summary: '+18% daño armas, +12% disparo, +12% crit, +0.20× daño crit y punta amplia',
    synergy: 'Espada · Látigo · Martillo · Boomerang',
    color: '#fbbf24',
    cost: 0,
    source: 'boss_chest',
  },
  nucleo_cargado: {
    id: 'nucleo_cargado',
    name: 'Núcleo de Sobrecarga',
    tag: 'CARGA',
    summary: '-35% tiempo de carga, -25% CD y -20% Goop en habilidades de arma',
    synergy: 'Todas las armas · Habilidades cargadas',
    color: '#38bdf8',
    cost: 0,
    source: 'boss_chest',
  },
  prisma_elemental: {
    id: 'prisma_elemental',
    name: 'Prisma Elemental',
    tag: 'ELEMENTOS',
    summary: '+35% daño elemental/magia, +25% radio reacciones y -20% CD Magia [F]',
    synergy: 'Ácido · Magma · Crio · Voltaico',
    color: '#c084fc',
    cost: 0,
    source: 'boss_chest',
  },
  catalizador_caustico: {
    id: 'catalizador_caustico',
    name: 'Catalizador Caústico',
    tag: 'ESTADOS',
    summary: '+15% daño a enemigos con estado elemental y +10 Goop al detonar reacciones',
    synergy: 'Ácido · Magma · Crio · Voltaico',
    color: '#4ade80',
    cost: 0,
    source: 'boss_chest',
  },
  impulso_sismico: {
    id: 'impulso_sismico',
    name: 'Guantelete Sísmico',
    tag: 'IMPACTO',
    summary: '+20% alcance/vuelo en todas las armas, +25% empuje y +35% aturdir/congelar',
    synergy: 'Espada · Látigo · Martillo · Boomerang',
    color: '#fb923c',
    cost: 0,
    source: 'boss_chest',
  },
  embestida_elemental: {
    id: 'embestida_elemental',
    name: 'Estela Elemental',
    tag: 'DASH',
    summary: 'Dash inflige 90 daño, aplica el elemento de tu arma y -15% CD de Dash',
    synergy: 'Dash + Elemento activo del arma',
    color: '#f43f5e',
    cost: 0,
    source: 'boss_chest',
  },
  ritmo_frenetico: {
    id: 'ritmo_frenetico',
    name: 'Compás del Frenesí',
    tag: 'COMBO',
    summary: 'Al matar: -0.25s Dash y +15% vel. (2s); Combo ≥4: +15% crit y +18% vel. ataque',
    synergy: 'Todas las armas · Bajas y combo',
    color: '#facc15',
    cost: 0,
    source: 'boss_chest',
  },
  corazon_vampirico: {
    id: 'corazon_vampirico',
    name: 'Corazón de Sifón',
    tag: 'SUPERVIV.',
    summary: '+100 HP máx, +0.35s invuln, Parry +25 Goop/Crit y cura +8 HP cada 4 bajas',
    synergy: 'Supervivencia · Parry · Drenaje',
    color: '#fb7185',
    cost: 0,
    source: 'boss_chest',
  },
};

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

    if (this.equippedRelics.length < this.maxRelicSlots) {
      this.equippedRelics.push(id);
      const nextMaxHp = this.getStats().maxHp;
      return { ok: true, action: 'unlocked_equipped', hpDelta: nextMaxHp - prevMaxHp };
    }

    return {
      ok: true,
      action: 'unlocked',
      hpDelta: 0,
      reason: 'Guardada (ranuras 3/3 llenas)',
    };
  }

  public toggleRelic(id: RelicId): RelicActionResult {
    if (!this.unlockedRelics.has(id)) {
      return {
        ok: false,
        action: 'failed',
        hpDelta: 0,
        reason: 'Se obtiene en Cofre de Jefe (cada 3 arenas)',
      };
    }

    const prevMaxHp = this.getStats().maxHp;
    const equippedIdx = this.equippedRelics.indexOf(id);
    if (equippedIdx >= 0) {
      this.equippedRelics.splice(equippedIdx, 1);
      const nextMaxHp = this.getStats().maxHp;
      return { ok: true, action: 'unequipped', hpDelta: nextMaxHp - prevMaxHp };
    }

    if (this.equippedRelics.length >= this.maxRelicSlots) {
      return {
        ok: false,
        action: 'failed',
        hpDelta: 0,
        reason: `Ranuras llenas (${this.maxRelicSlots}/${this.maxRelicSlots})`,
      };
    }

    this.equippedRelics.push(id);
    const nextMaxHp = this.getStats().maxHp;
    return { ok: true, action: 'equipped', hpDelta: nextMaxHp - prevMaxHp };
  }

  public rollChestRelicChoices(count = 3, rng: () => number = Math.random): RelicId[] {
    const targetCount = Math.max(0, Math.floor(count));
    if (targetCount === 0) {
      return [];
    }
    const pool = RELIC_ORDER.filter((id) => !this.unlockedRelics.has(id));
    if (pool.length === 0) {
      return [];
    }
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = Math.max(0, Math.min(i, Math.floor(rng() * (i + 1))));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    return pool.slice(0, Math.min(targetCount, pool.length));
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
    if (this.hasRelic('corazon_vampirico')) {
      this.parryGuaranteedCrit = true;
      return 25;
    }
    return 0;
  }

  public triggerKill(): { dashCooldownReduction: number; healAmount: number } {
    let dashCooldownReduction = 0;
    let healAmount = 0;

    if (this.hasRelic('ritmo_frenetico')) {
      this.killSprintTimer = 2.0;
      dashCooldownReduction = 0.25;
    }

    if (this.hasRelic('corazon_vampirico')) {
      this.siphonKillCounter += 1;
      if (this.siphonKillCounter >= 4) {
        this.siphonKillCounter = 0;
        healAmount = 8;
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
  }

  public getStats(comboCount = 0): ComputedStats {
    const { ambar, cobalto, medula } = this.branches;

    const hasFiloUniversal = this.hasRelic('filo_universal');
    const hasNucleoCargado = this.hasRelic('nucleo_cargado');
    const hasPrismaElemental = this.hasRelic('prisma_elemental');
    const hasCatalizadorCaustico = this.hasRelic('catalizador_caustico');
    const hasImpulsoSismico = this.hasRelic('impulso_sismico');
    const hasEmbestidaElemental = this.hasRelic('embestida_elemental');
    const hasRitmoFrenetico = this.hasRelic('ritmo_frenetico');
    const hasCorazonVampirico = this.hasRelic('corazon_vampirico');

    const ritmoComboActive = hasRitmoFrenetico && comboCount >= 4;

    const maxHp = Math.max(
      STAT_CAPS.maxHpMin,
      BASE_STATS.maxHp + medula * 50 + (hasCorazonVampirico ? 100 : 0),
    );
    const meleeDamageMult = round4(
      BASE_STATS.meleeDamageMult + ambar * 0.12 + (hasFiloUniversal ? 0.18 : 0),
    );
    const rangedDamageMult = round4(
      BASE_STATS.rangedDamageMult + cobalto * 0.14 + (hasFiloUniversal ? 0.12 : 0),
    );
    const elementalDamageMult = round4(
      BASE_STATS.elementalDamageMult + cobalto * 0.14 + (hasPrismaElemental ? 0.35 : 0),
    );
    const critChance = Math.min(
      STAT_CAPS.critChanceMax,
      round4(
        BASE_STATS.critChance +
          (hasFiloUniversal ? 0.12 : 0) +
          (ritmoComboActive ? 0.15 : 0),
      ),
    );
    const critMult = Math.min(
      STAT_CAPS.critMultMax,
      round4(BASE_STATS.critMult + ambar * 0.08 + (hasFiloUniversal ? 0.2 : 0)),
    );
    const whipSweetspotRatio = round4(
      BASE_STATS.whipSweetspotRatio + (hasFiloUniversal ? 0.1 : 0),
    );
    const whipCritBonus = BASE_STATS.whipCritBonus;
    const maxEnergy = BASE_STATS.maxEnergy + cobalto * 12;
    const energyRegen = round4(BASE_STATS.energyRegen + cobalto * 2.0);

    const speedMult =
      1 + medula * 0.025 + (this.killSprintTimer > 0 ? 0.15 : 0);
    const moveSpeed = Math.min(
      STAT_CAPS.moveSpeedMax,
      Math.max(STAT_CAPS.moveSpeedMin, round4(BASE_STATS.moveSpeed * speedMult)),
    );
    const baseDashCooldown = BASE_STATS.dashCooldown * (1 - medula * 0.04);
    const dashCooldown = Math.max(
      STAT_CAPS.dashCooldownMin,
      round4(baseDashCooldown * (hasEmbestidaElemental ? 0.85 : 1)),
    );
    const invulnDuration = round4(
      BASE_STATS.invulnDuration + (hasCorazonVampirico ? 0.35 : 0),
    );
    const parryDamageMult = round4(BASE_STATS.parryDamageMult + medula * 0.12);
    const dashDamage = hasEmbestidaElemental ? 90 : BASE_STATS.dashDamage;

    const chargeDurationMult = hasNucleoCargado ? 0.65 : 1;
    const specialCooldownMult = hasNucleoCargado ? 0.75 : 1;
    const specialEnergyCostMult = hasNucleoCargado ? 0.8 : 1;
    const magicCooldownMult = hasPrismaElemental ? 0.8 : 1;
    const attackCooldownMult = ritmoComboActive ? 0.82 : 1;
    const weaponReachMult = hasImpulsoSismico ? 1.2 : 1;
    const knockbackMult = hasImpulsoSismico ? 1.25 : 1;
    const controlDurationMult = hasImpulsoSismico ? 1.35 : 1;
    const elementalReactionRadiusMult = hasPrismaElemental ? 1.25 : 1;
    const statusBonusDamageMult = hasCatalizadorCaustico ? 0.15 : 0;
    const elementalTriggerEnergyGain = hasCatalizadorCaustico ? 10 : 0;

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
      hasPrismaElemental,
      hasCatalizadorCaustico,
      hasImpulsoSismico,
      hasEmbestidaElemental,
      hasRitmoFrenetico,
      hasCorazonVampirico,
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
      const roll = input.rng ? input.rng() : Math.random();
      isCrit = roll < effectiveCritChance;
    }

    let rawDamage = Math.max(0, input.baseDamage) * kindMult;
    if (isCrit) {
      rawDamage *= stats.critMult + (input.weapon === 'whip' ? stats.whipCritBonus : 0);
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
