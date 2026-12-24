import type { MeleeWeapon } from '../engine/types';

export type ElementType = 'none' | 'acid' | 'magma' | 'cryo' | 'voltaic';
export type WeaponSlot = MeleeWeapon;
export type BranchId = 'ambar' | 'cobalto' | 'medula';
export type RelicId =
  | 'espina'
  | 'punta_resonante'
  | 'reflejo_viscoso'
  | 'inercia_elastica'
  | 'dash_ofensivo'
  | 'frenesi_ambar'
  | 'corazon_espeso';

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
  color: string;
  cost: number;
  summary: string;
  tradeoff?: string;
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
  hasReflejoViscoso: boolean;
  hasInerciaElastica: boolean;
  hasFrenesiAmbar: boolean;
  hasDashOfensivo: boolean;
}

export interface DamageRollInput {
  baseDamage: number;
  kind: 'melee' | 'ranged' | 'dash' | 'parry';
  weapon?: WeaponSlot;
  isWhipSweetspot?: boolean;
  isComboFinisher?: boolean;
  targetCorroded?: boolean;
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
  action: 'bought_equipped' | 'bought' | 'equipped' | 'unequipped' | 'failed';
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
  'espina',
  'punta_resonante',
  'reflejo_viscoso',
  'inercia_elastica',
  'dash_ofensivo',
  'frenesi_ambar',
  'corazon_espeso',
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
  espina: {
    id: 'espina',
    name: 'Núcleo de Espina',
    tag: 'CRÍTICO',
    color: '#f43f5e',
    cost: 60,
    summary: '+16% Crit %, +0.25× Crit ×',
    tradeoff: '-50 HP máx.',
  },
  punta_resonante: {
    id: 'punta_resonante',
    name: 'Punta Resonante',
    tag: 'LÁTIGO',
    color: '#f59e0b',
    cost: 60,
    summary: 'Sweetspot del Látigo 42% → 56% y +0.20× Crit × con Látigo',
  },
  reflejo_viscoso: {
    id: 'reflejo_viscoso',
    name: 'Reflejo Viscoso',
    tag: 'PARRY',
    color: '#2dd4bf',
    cost: 50,
    summary: 'Parry garantiza crítico en el próximo golpe y recarga +30 energía',
  },
  inercia_elastica: {
    id: 'inercia_elastica',
    name: 'Inercia Elástica',
    tag: 'MOVILIDAD',
    color: '#a3e635',
    cost: 55,
    summary: 'Matar con Látigo reduce CD de Dash 0.25s y +15% vel. por 1.5s',
  },
  dash_ofensivo: {
    id: 'dash_ofensivo',
    name: 'Dash Acometida',
    tag: 'OFENSIVA',
    color: '#fb923c',
    cost: 70,
    summary: 'El Dash inflige 75 daño al atravesar enemigos y aplica elemento del arma activa',
  },
  frenesi_ambar: {
    id: 'frenesi_ambar',
    name: 'Frenesí Ámbar',
    tag: 'COMBO',
    color: '#fbbf24',
    cost: 65,
    summary: 'Con combo x4+: +15% Crit % y +10% velocidad',
  },
  corazon_espeso: {
    id: 'corazon_espeso',
    name: 'Corazón Espeso',
    tag: 'TANQUE',
    color: '#fb7185',
    cost: 55,
    summary: '+100 HP máx. y +0.35s invulnerabilidad al recibir daño',
    tradeoff: '-8% velocidad',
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

  public buyOrToggleRelic(id: RelicId): RelicActionResult {
    const meta = RELIC_CATALOG[id];
    const prevMaxHp = this.getStats().maxHp;

    if (!this.unlockedRelics.has(id)) {
      if (this.orbs < meta.cost) {
        return { ok: false, action: 'failed', hpDelta: 0, reason: 'Orbes insuficientes' };
      }
      this.orbs -= meta.cost;
      this.unlockedRelics.add(id);

      if (this.equippedRelics.length < this.maxRelicSlots) {
        this.equippedRelics.push(id);
        const nextMaxHp = this.getStats().maxHp;
        return { ok: true, action: 'bought_equipped', hpDelta: nextMaxHp - prevMaxHp };
      }

      return {
        ok: true,
        action: 'bought',
        hpDelta: 0,
        reason: `Desbloqueada (ranuras llenas ${this.maxRelicSlots}/${this.maxRelicSlots})`,
      };
    }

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
    if (this.hasRelic('reflejo_viscoso')) {
      this.parryGuaranteedCrit = true;
      return 30;
    }
    return 0;
  }

  public triggerWhipKill(): { dashCooldownReduction: number } {
    if (this.hasRelic('inercia_elastica')) {
      this.killSprintTimer = 1.5;
      return { dashCooldownReduction: 0.25 };
    }
    return { dashCooldownReduction: 0 };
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

    const hasEspina = this.hasRelic('espina');
    const hasPuntaResonante = this.hasRelic('punta_resonante');
    const hasReflejoViscoso = this.hasRelic('reflejo_viscoso');
    const hasInerciaElastica = this.hasRelic('inercia_elastica');
    const hasDashOfensivo = this.hasRelic('dash_ofensivo');
    const hasFrenesiAmbar = this.hasRelic('frenesi_ambar');
    const hasCorazonEspeso = this.hasRelic('corazon_espeso');

    const frenesiActive = hasFrenesiAmbar && comboCount >= 4;

    const maxHp = Math.max(
      STAT_CAPS.maxHpMin,
      BASE_STATS.maxHp + medula * 50 + (hasCorazonEspeso ? 100 : 0) - (hasEspina ? 50 : 0),
    );
    const meleeDamageMult = round4(BASE_STATS.meleeDamageMult + ambar * 0.12);
    const rangedDamageMult = round4(BASE_STATS.rangedDamageMult + cobalto * 0.14);
    const elementalDamageMult = round4(BASE_STATS.elementalDamageMult + cobalto * 0.14);
    const critChance = Math.min(
      STAT_CAPS.critChanceMax,
      round4(
        BASE_STATS.critChance + (hasEspina ? 0.16 : 0) + (frenesiActive ? 0.15 : 0),
      ),
    );
    const critMult = Math.min(
      STAT_CAPS.critMultMax,
      round4(BASE_STATS.critMult + ambar * 0.08 + (hasEspina ? 0.25 : 0)),
    );
    const whipSweetspotRatio = hasPuntaResonante ? 0.56 : BASE_STATS.whipSweetspotRatio;
    const whipCritBonus = hasPuntaResonante ? 0.2 : BASE_STATS.whipCritBonus;
    const maxEnergy = BASE_STATS.maxEnergy + cobalto * 12;
    const energyRegen = round4(BASE_STATS.energyRegen + cobalto * 2.0);

    const speedMult =
      1 +
      medula * 0.025 +
      (this.killSprintTimer > 0 ? 0.15 : 0) +
      (frenesiActive ? 0.1 : 0) -
      (hasCorazonEspeso ? 0.08 : 0);
    const moveSpeed = Math.min(
      STAT_CAPS.moveSpeedMax,
      Math.max(STAT_CAPS.moveSpeedMin, round4(BASE_STATS.moveSpeed * speedMult)),
    );
    const dashCooldown = Math.max(
      STAT_CAPS.dashCooldownMin,
      round4(BASE_STATS.dashCooldown * (1 - medula * 0.04)),
    );
    const invulnDuration = hasCorazonEspeso ? 1.35 : BASE_STATS.invulnDuration;
    const parryDamageMult = round4(BASE_STATS.parryDamageMult + medula * 0.12);
    const dashDamage = hasDashOfensivo ? 75 : BASE_STATS.dashDamage;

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
      hasReflejoViscoso,
      hasInerciaElastica,
      hasFrenesiAmbar,
      hasDashOfensivo,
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

    const damage = Math.max(1, Math.round(rawDamage));
    return {
      damage,
      isCrit,
      element,
      consumedParryCrit,
    };
  }
}
