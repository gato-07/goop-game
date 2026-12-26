import { approach, normalize } from '../engine/math';
import { moveAndCollideTopDown } from '../engine/physics';
import { renderPlayerSprite } from '../render/playerSprite';
import { BASE_STATS, type ComputedStats } from '../systems/stats';
import {
  BLADE_SPECIAL,
  BOOMERANG_SPECIAL,
  HAMMER_SPECIAL,
  WEAPON_CHARGE_DURATION,
  WHIP_SPECIAL,
  getWeaponSpecialConfig,
} from '../systems/specials';
import {
  MAGIC_CHARGE_DURATION,
  getElementalMagicConfig,
} from '../systems/magic';
import {
  CHARACTER_CATALOG,
  DEFAULT_CHARACTER_ID,
  ULTIMATE_MAX_CHARGE,
  getCharacterMeta,
  type CharacterId,
  type ClassAbilityId,
  type UltimateId,
} from '../systems/characters';
import type { InputManager } from '../engine/input';
import type {
  ElementType,
  Facing,
  MagicElement,
  MeleeWeapon,
  ParsedLevel,
  Rect,
} from '../engine/types';

export function createDefaultStats(): ComputedStats {
  return {
    ...BASE_STATS,
    chargeDurationMult: 1,
    specialCooldownMult: 1,
    specialEnergyCostMult: 1,
    magicCooldownMult: 1,
    attackCooldownMult: 1,
    weaponReachMult: 1,
    knockbackMult: 1,
    controlDurationMult: 1,
    elementalReactionRadiusMult: 1,
    statusBonusDamageMult: 0,
    elementalTriggerEnergyGain: 0,
    orbValueMult: 1,
    crowbarBonusMult: 0,
    bossCritBonusMult: 0,
    executeThreshold: 0,
    ukeleleProcChance: 0,
    ukeleleTargets: 0,
    ukeleleDamageRatio: 0,
    deathNovaDamage: 0,
    deathNovaRadius: 0,
    ceremonialDaggerCount: 0,
    ceremonialDaggerDamage: 0,
    luckRerolls: 0,
    divineSplashRatio: 0,
    divineStrikeDamage: 0,
    divineStrikeEvery: 0,
    hasEmbestidaElemental: false,
    hasEscudoAtenea: false,
    hasPactoCarmesi: false,
    hasColmilloSanguino: false,
    hasPrismaArcano: false,
    hasFuriaZeus: false,
  };
}

export interface AttackEvent {
  weapon: MeleeWeapon;
  kind: 'arc' | 'whip' | 'hammer' | 'boomerang';
  originX: number;
  originY: number;
  angle: number;
  range: number;
  halfArc?: number;
  isComboFinisher?: boolean;
  tipX?: number;
  tipY?: number;
  sweetspotStartRatio?: number;
  sweetspotBaseDamage?: number;
  sweetspotKnockback?: number;
  boomerangSpeed?: number;
  boomerangMaxDist?: number;
  boomerangRadius?: number;
  baseDamage: number;
  knockback: number;
  comboStep: 1 | 2 | 3;
}

export interface ShootEvent {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  baseDamage: number;
}

export interface BladeFanSpecialEvent {
  kind: 'blade_fan';
  weapon: 'blade';
  originX: number;
  originY: number;
  angle: number;
  meleeRange: number;
  meleeHalfArc: number;
  waveAngles: number[];
  waveSpeed: number;
  waveLife: number;
  waveRadius: number;
  baseDamage: number;
  knockback: number;
}

export interface WhipFlurryStrikeEvent {
  kind: 'whip_flurry_strike';
  weapon: 'whip';
  originX: number;
  originY: number;
  angle: number;
  range: number;
  tipX: number;
  tipY: number;
  sweetspotStartRatio: number;
  baseDamage: number;
  sweetspotBaseDamage: number;
  knockback: number;
  strikeIndex: number;
  totalStrikes: number;
  isFinisher: boolean;
}

export interface HammerSlamSpecialEvent {
  kind: 'hammer_slam';
  weapon: 'hammer';
  originX: number;
  originY: number;
  radius: number;
  baseDamage: number;
  knockback: number;
  staggerDuration: number;
}

export interface BoomerangConeSpecialEvent {
  kind: 'boomerang_cone';
  weapon: 'boomerang';
  originX: number;
  originY: number;
  angles: number[];
  speed: number;
  maxDist: number;
  radius: number;
  baseDamage: number;
}

export type SpecialEvent =
  | BladeFanSpecialEvent
  | WhipFlurryStrikeEvent
  | HammerSlamSpecialEvent
  | BoomerangConeSpecialEvent;

export interface MagicCastEvent {
  element: MagicElement;
  originX: number;
  originY: number;
  angle: number;
}

export interface ClassAbilityEvent {
  characterId: CharacterId;
  abilityId: ClassAbilityId;
  originX: number;
  originY: number;
  angle: number;
}

export interface UltimateEvent {
  characterId: CharacterId;
  ultimateId: UltimateId;
  originX: number;
  originY: number;
  angle: number;
}

export interface PlayerRenderOptions {
  displayName?: string;
  nameColor?: string;
  slotIndex?: number;
  downed?: boolean;
  reviveProgress?: number;
  characterId?: CharacterId;
  isShadowClone?: boolean;
  orcRoarActive?: boolean;
  ultimateReady?: boolean;
  orcUltActive?: boolean;
}

export interface PlayerUpdateOutput {
  attack: AttackEvent | null;
  special: SpecialEvent | null;
  magic: MagicCastEvent | null;
  classAbility: ClassAbilityEvent | null;
  ultimate: UltimateEvent | null;
  switchedWeapon: MeleeWeapon | null;
  shoot: ShootEvent | null;
  dashed: boolean;
  boosted: boolean;
  touchedHazard: boolean;
  nearAltar: boolean;
}

export class Player {
  public x: number;
  public y: number;
  public readonly w = 26;
  public readonly h = 28;
  public vx = 0;
  public vy = 0;
  public aimAngle = 0;
  public facing: Facing = 1;
  public readonly grounded = true;

  public hp: number = BASE_STATS.maxHp;
  public maxHp: number = BASE_STATS.maxHp;
  public energy = 100;
  public maxEnergy = 100;

  // Dash
  public dashTimer = 0;
  public dashDirX = 1;
  public dashDirY = 0;
  private dashCooldown = 0;
  public dashHitIds = new Set<number>();

  // Boost pad
  public boostTimer = 0;

  // Combat
  public characterId: CharacterId = DEFAULT_CHARACTER_ID;
  public activeWeapon: MeleeWeapon = 'blade';
  private meleeCooldown = 0;
  public comboStep: 0 | 1 | 2 | 3 = 0;
  private comboResetTimer = 0;
  private shootCooldown = 0;
  public bladeSpecialCooldown = 0;
  public whipSpecialCooldown = 0;
  public hammerSpecialCooldown = 0;
  public boomerangSpecialCooldown = 0;
  public weaponChargeTimer = 0;
  public magicChargeTimer = 0;
  public magicCooldown = 0;
  public classAbilityCooldown = 0;
  public orcRoarBuffTimer = 0;
  public ultimateCharge = 0;
  public orcUltBuffTimer = 0;
  private cachedChargeDuration = WEAPON_CHARGE_DURATION;
  private cachedMagicChargeDuration = MAGIC_CHARGE_DURATION;
  private cachedSpecialCooldownMult = 1;
  private cachedSpecialEnergyCostMult = 1;
  private whipFlurryRemaining = 0;
  private whipFlurryTimer = 0;
  private whipFlurryStrikeIndex = 0;
  public invulnTimer = 0;
  public hurtStunTimer = 0;

  // Animation
  public animTime = 0;
  public scaleX = 1;
  public scaleY = 1;
  public attackVisualTimer = 0;

  constructor(spawnX: number, spawnY: number) {
    this.x = spawnX;
    this.y = spawnY;
  }

  resetAt(x: number, y: number, fullHeal = false): void {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.dashHitIds.clear();
    this.boostTimer = 0;
    this.meleeCooldown = 0;
    this.comboStep = 0;
    this.comboResetTimer = 0;
    this.shootCooldown = 0;
    this.bladeSpecialCooldown = 0;
    this.whipSpecialCooldown = 0;
    this.hammerSpecialCooldown = 0;
    this.boomerangSpecialCooldown = 0;
    this.weaponChargeTimer = 0;
    this.magicChargeTimer = 0;
    this.magicCooldown = 0;
    this.classAbilityCooldown = 0;
    this.orcRoarBuffTimer = 0;
    this.orcUltBuffTimer = 0;
    this.whipFlurryRemaining = 0;
    this.whipFlurryTimer = 0;
    this.whipFlurryStrikeIndex = 0;
    this.invulnTimer = 0.8;
    this.hurtStunTimer = 0;
    this.attackVisualTimer = 0;
    if (fullHeal) {
      this.hp = this.maxHp;
      this.energy = this.maxEnergy;
    }
  }

  syncStats(stats: ComputedStats, hpDelta = 0): void {
    this.maxHp = stats.maxHp;
    if (this.hp > 0) {
      this.hp = Math.max(1, Math.min(this.maxHp, this.hp + hpDelta));
    }
    this.maxEnergy = stats.maxEnergy;
    this.energy = Math.min(this.maxEnergy, this.energy);
    this.cachedChargeDuration = WEAPON_CHARGE_DURATION * stats.chargeDurationMult;
    this.cachedMagicChargeDuration = MAGIC_CHARGE_DURATION * stats.chargeDurationMult;
    this.cachedSpecialCooldownMult = stats.specialCooldownMult;
    this.cachedSpecialEnergyCostMult = stats.specialEnergyCostMult;
  }

  reduceDashCooldown(amount: number): void {
    this.dashCooldown = Math.max(0, this.dashCooldown - Math.max(0, amount));
  }

  getDashCooldown(): number {
    return this.dashCooldown;
  }

  getSpecialCooldown(weapon: MeleeWeapon = this.activeWeapon): number {
    switch (weapon) {
      case 'blade':
        return this.bladeSpecialCooldown;
      case 'whip':
        return this.whipSpecialCooldown;
      case 'hammer':
        return this.hammerSpecialCooldown;
      case 'boomerang':
        return this.boomerangSpecialCooldown;
    }
  }

  getSpecialMaxCooldown(weapon: MeleeWeapon = this.activeWeapon): number {
    return getWeaponSpecialConfig(weapon).cooldown;
  }

  getSpecialEnergyCost(
    weapon: MeleeWeapon = this.activeWeapon,
    stats?: ComputedStats,
  ): number {
    const base = getWeaponSpecialConfig(weapon).energyCost;
    const mult = stats?.specialEnergyCostMult ?? this.cachedSpecialEnergyCostMult;
    return Math.max(1, Math.round(base * mult));
  }

  isWhipFlurryActive(): boolean {
    return this.whipFlurryRemaining > 0;
  }

  isSpecialReady(
    weapon: MeleeWeapon = this.activeWeapon,
    stats?: ComputedStats,
  ): boolean {
    return (
      this.getSpecialCooldown(weapon) <= 0 &&
      this.energy >= this.getSpecialEnergyCost(weapon, stats)
    );
  }

  getWeaponChargeRatio(stats?: ComputedStats): number {
    const duration = stats
      ? WEAPON_CHARGE_DURATION * stats.chargeDurationMult
      : this.cachedChargeDuration;
    return Math.max(0, Math.min(1, this.weaponChargeTimer / Math.max(0.01, duration)));
  }

  getMagicChargeRatio(stats?: ComputedStats): number {
    const duration = stats
      ? MAGIC_CHARGE_DURATION * stats.chargeDurationMult
      : this.cachedMagicChargeDuration;
    return Math.max(0, Math.min(1, this.magicChargeTimer / Math.max(0.05, duration)));
  }

  getMagicCooldown(): number {
    return this.magicCooldown;
  }

  getMagicMaxCooldown(element: MagicElement): number {
    return getElementalMagicConfig(element).cooldown;
  }

  isMagicReady(element: MagicElement): boolean {
    return this.magicCooldown <= 0 && this.energy >= getElementalMagicConfig(element).energyCost;
  }

  getClassAbilityCooldown(): number {
    return this.classAbilityCooldown;
  }

  getClassAbilityMaxCooldown(stats?: ComputedStats): number {
    return (
      CHARACTER_CATALOG[this.characterId].ability.cooldown *
      (stats?.specialCooldownMult ?? this.cachedSpecialCooldownMult)
    );
  }

  isClassAbilityReady(_stats?: ComputedStats): boolean {
    return (
      this.classAbilityCooldown <= 0 &&
      this.energy >= CHARACTER_CATALOG[this.characterId].ability.energyCost
    );
  }

  isOrcRoarActive(): boolean {
    return this.orcRoarBuffTimer > 0;
  }

  public addUltimateCharge(amount: number): boolean {
    if (!Number.isFinite(amount) || amount <= 0) return false;
    const wasReady = this.ultimateCharge >= ULTIMATE_MAX_CHARGE;
    this.ultimateCharge = Math.min(ULTIMATE_MAX_CHARGE, this.ultimateCharge + amount);
    return !wasReady && this.ultimateCharge >= ULTIMATE_MAX_CHARGE;
  }

  public getUltimateChargeRatio(): number {
    return Math.max(0, Math.min(1, this.ultimateCharge / ULTIMATE_MAX_CHARGE));
  }

  public isUltimateReady(): boolean {
    return this.ultimateCharge >= ULTIMATE_MAX_CHARGE;
  }

  public isOrcUltActive(): boolean {
    return this.orcUltBuffTimer > 0;
  }

  public resetUltimateState(): void {
    this.ultimateCharge = 0;
    this.orcUltBuffTimer = 0;
  }

  private createWhipFlurryStrikeEvent(
    strikeIndex: number,
    stats: ComputedStats,
  ): WhipFlurryStrikeEvent {
    const isFinisher = strikeIndex === WHIP_SPECIAL.totalStrikes;
    const angleOffset = isFinisher
      ? 0
      : (strikeIndex % 2 === 0 ? 1 : -1) * WHIP_SPECIAL.angleJitterRad;
    const strikeAngle = this.aimAngle + angleOffset;
    const cosA = Math.cos(strikeAngle);
    const sinA = Math.sin(strikeAngle);
    const range =
      (isFinisher ? WHIP_SPECIAL.finisherRange : WHIP_SPECIAL.strikeRange) *
      stats.weaponReachMult;
    const originX = this.centerX + cosA * 10;
    const originY = this.centerY + sinA * 10;
    const tipX = originX + cosA * range;
    const tipY = originY + sinA * range;

    return {
      kind: 'whip_flurry_strike',
      weapon: 'whip',
      originX,
      originY,
      angle: strikeAngle,
      range,
      tipX,
      tipY,
      sweetspotStartRatio: 1 - stats.whipSweetspotRatio,
      baseDamage: isFinisher ? WHIP_SPECIAL.finisherBaseDamage : WHIP_SPECIAL.strikeBaseDamage,
      sweetspotBaseDamage: isFinisher
        ? WHIP_SPECIAL.finisherSweetspotDamage
        : WHIP_SPECIAL.strikeSweetspotDamage,
      knockback:
        (isFinisher ? WHIP_SPECIAL.finisherKnockback : WHIP_SPECIAL.strikeKnockback) *
        stats.knockbackMult,
      strikeIndex,
      totalStrikes: WHIP_SPECIAL.totalStrikes,
      isFinisher,
    };
  }

  getRect(): Rect {
    return { x: this.x, y: this.y, w: this.w, h: this.h };
  }

  get centerX(): number {
    return this.x + this.w * 0.5;
  }

  get centerY(): number {
    return this.y + this.h * 0.5;
  }

  isDashing(): boolean {
    return this.dashTimer > 0;
  }

  gainEnergy(amount: number): void {
    this.energy = Math.min(this.maxEnergy, this.energy + amount);
  }

  heal(amount: number): void {
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  takeDamage(
    amount: number,
    fromX: number,
    fromY = this.centerY,
    invulnDuration = 1.0,
  ): boolean {
    if (this.invulnTimer > 0 || this.dashTimer > 0) return false;
    this.hp = Math.max(0, this.hp - amount);
    this.invulnTimer = invulnDuration;
    this.hurtStunTimer = 0.16;

    const dx = this.centerX - fromX;
    const dy = this.centerY - fromY;
    let dir = normalize(dx, dy);
    if (dir.x === 0 && dir.y === 0) {
      dir = { x: -Math.cos(this.aimAngle), y: -Math.sin(this.aimAngle) };
    }
    this.vx = dir.x * 260;
    this.vy = dir.y * 260;
    this.scaleX = 1.28;
    this.scaleY = 0.76;
    return true;
  }

  update(
    dt: number,
    input: InputManager,
    level: ParsedLevel,
    stats: ComputedStats = createDefaultStats(),
    cameraX = 0,
    cameraY = 0,
    activeMagicElement: MagicElement = 'acid',
    unlockedWeapons: readonly MeleeWeapon[] = ['blade', 'whip', 'hammer', 'boomerang'],
  ): PlayerUpdateOutput {
    const out: PlayerUpdateOutput = {
      attack: null,
      special: null,
      magic: null,
      classAbility: null,
      ultimate: null,
      switchedWeapon: null,
      shoot: null,
      dashed: false,
      boosted: false,
      touchedHazard: false,
      nearAltar: false,
    };

    this.animTime += dt;

    // Timers
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.boostTimer > 0) this.boostTimer = Math.max(0, this.boostTimer - dt);
    if (this.meleeCooldown > 0) this.meleeCooldown = Math.max(0, this.meleeCooldown - dt);
    if (this.shootCooldown > 0) this.shootCooldown = Math.max(0, this.shootCooldown - dt);
    if (this.bladeSpecialCooldown > 0) {
      this.bladeSpecialCooldown = Math.max(0, this.bladeSpecialCooldown - dt);
    }
    if (this.whipSpecialCooldown > 0) {
      this.whipSpecialCooldown = Math.max(0, this.whipSpecialCooldown - dt);
    }
    if (this.hammerSpecialCooldown > 0) {
      this.hammerSpecialCooldown = Math.max(0, this.hammerSpecialCooldown - dt);
    }
    if (this.boomerangSpecialCooldown > 0) {
      this.boomerangSpecialCooldown = Math.max(0, this.boomerangSpecialCooldown - dt);
    }
    if (this.magicCooldown > 0) {
      this.magicCooldown = Math.max(0, this.magicCooldown - dt);
    }
    if (this.classAbilityCooldown > 0) {
      this.classAbilityCooldown = Math.max(0, this.classAbilityCooldown - dt);
    }
    if (this.orcRoarBuffTimer > 0) {
      this.orcRoarBuffTimer = Math.max(0, this.orcRoarBuffTimer - dt);
    }
    if (this.orcUltBuffTimer > 0) {
      this.orcUltBuffTimer = Math.max(0, this.orcUltBuffTimer - dt);
    }
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.hurtStunTimer > 0) {
      this.hurtStunTimer = Math.max(0, this.hurtStunTimer - dt);
      if (this.whipFlurryRemaining > 0) {
        this.whipFlurryRemaining = 0;
        this.whipFlurryTimer = 0;
      }
    }
    if (this.attackVisualTimer > 0) this.attackVisualTimer = Math.max(0, this.attackVisualTimer - dt);
    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) this.comboStep = 0;
    }

    // Passive energy regeneration
    this.energy = Math.min(this.maxEnergy, this.energy + stats.energyRegen * dt);

    // Squash/stretch recovery
    this.scaleX = approach(this.scaleX, 1, 4.5 * dt);
    this.scaleY = approach(this.scaleY, 1, 4.5 * dt);

    const moveVec = input.getMoveVector();

    // 360° aiming: virtual aim first, then desktop mouse when not in touch mode, else movement direction
    if (input.virtualAimAngle !== null) {
      this.aimAngle = input.virtualAimAngle;
    } else if (!input.touchMode && input.hasMouseMoved) {
      const targetX = cameraX + input.mouseX;
      const targetY = cameraY + input.mouseY;
      const dx = targetX - this.centerX;
      const dy = targetY - this.centerY;
      if (Math.hypot(dx, dy) > 1) {
        this.aimAngle = Math.atan2(dy, dx);
      }
    } else if (moveVec.x !== 0 || moveVec.y !== 0) {
      this.aimAngle = Math.atan2(moveVec.y, moveVec.x);
    }
    this.facing = Math.cos(this.aimAngle) >= 0 ? 1 : -1;

    // 8-directional Dash trigger
    if (input.isPressed('dash') && this.dashCooldown <= 0 && this.hurtStunTimer <= 0) {
      if (this.whipFlurryRemaining > 0) {
        this.whipFlurryRemaining = 0;
        this.whipFlurryTimer = 0;
      }
      const dir =
        moveVec.x !== 0 || moveVec.y !== 0
          ? moveVec
          : { x: Math.cos(this.aimAngle), y: Math.sin(this.aimAngle) };
      this.dashDirX = dir.x;
      this.dashDirY = dir.y;
      this.dashTimer = 0.15;
      this.dashCooldown = stats.dashCooldown;
      this.dashHitIds.clear();
      this.vx = this.dashDirX * 620;
      this.vy = this.dashDirY * 620;
      this.scaleX = 1.32;
      this.scaleY = 0.74;
      out.dashed = true;
    }

    // 8-directional top-down movement (zero gravity)
    if (this.dashTimer > 0) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      this.vx = this.dashDirX * 620;
      this.vy = this.dashDirY * 620;
    } else if (this.hurtStunTimer > 0) {
      this.vx = approach(this.vx, 0, 900 * dt);
      this.vy = approach(this.vy, 0, 900 * dt);
    } else {
      const flurryMult = this.whipFlurryRemaining > 0 ? WHIP_SPECIAL.moveSpeedMult : 1;
      const orcMoveMult =
        this.orcUltBuffTimer > 0
          ? Math.max(
              CHARACTER_CATALOG.orc.ultimate.moveSpeedMult,
              this.orcRoarBuffTimer > 0 ? CHARACTER_CATALOG.orc.ability.moveSpeedMult : 1,
            )
          : this.orcRoarBuffTimer > 0
            ? CHARACTER_CATALOG.orc.ability.moveSpeedMult
            : 1;
      const speed = stats.moveSpeed * (this.boostTimer > 0 ? 1.4 : 1) * flurryMult * orcMoveMult;
      if (moveVec.x !== 0 || moveVec.y !== 0) {
        this.vx = approach(this.vx, moveVec.x * speed, 2200 * dt);
        this.vy = approach(this.vy, moveVec.y * speed, 2200 * dt);
      } else {
        this.vx = approach(this.vx, 0, 2000 * dt);
        this.vy = approach(this.vy, 0, 2000 * dt);
      }
    }

    // Active whip flurry channel progression (suppresses switch, melee, shoot, and re-cast)
    const channelingFlurry = this.whipFlurryRemaining > 0;
    if (channelingFlurry) {
      this.whipFlurryTimer -= dt;
      if (this.whipFlurryTimer <= 0 && this.hurtStunTimer <= 0) {
        this.whipFlurryStrikeIndex += 1;
        this.whipFlurryRemaining = Math.max(0, this.whipFlurryRemaining - 1);
        this.whipFlurryTimer = this.whipFlurryRemaining > 0 ? WHIP_SPECIAL.strikeInterval : 0;
        const strikeEvent = this.createWhipFlurryStrikeEvent(this.whipFlurryStrikeIndex, stats);
        this.attackVisualTimer = strikeEvent.isFinisher ? 0.24 : 0.14;
        out.special = strikeEvent;
      }
    }

    // Weapon switching
    if (!channelingFlurry) {
      let desiredWeapon: MeleeWeapon | null = null;
      if (input.isPressed('weaponBlade') && unlockedWeapons.includes('blade')) {
        desiredWeapon = 'blade';
      } else if (input.isPressed('weaponWhip') && unlockedWeapons.includes('whip')) {
        desiredWeapon = 'whip';
      } else if (input.isPressed('weaponHammer') && unlockedWeapons.includes('hammer')) {
        desiredWeapon = 'hammer';
      } else if (input.isPressed('weaponBoomerang') && unlockedWeapons.includes('boomerang')) {
        desiredWeapon = 'boomerang';
      } else if (input.isPressed('switchWeapon') && unlockedWeapons.length > 1) {
        const idx = unlockedWeapons.indexOf(this.activeWeapon);
        desiredWeapon = unlockedWeapons[(idx + 1) % unlockedWeapons.length];
      }

      if (desiredWeapon && desiredWeapon !== this.activeWeapon) {
        this.activeWeapon = desiredWeapon;
        this.comboStep = 0;
        this.comboResetTimer = 0;
        this.weaponChargeTimer = 0;
        this.magicChargeTimer = 0;
        out.switchedWeapon = desiredWeapon;
      }
    }

    // Hold-to-charge Weapon Special abilities
    if (
      !channelingFlurry &&
      !this.isWhipFlurryActive() &&
      this.hurtStunTimer <= 0 &&
      input.isDown('melee') &&
      this.isSpecialReady(this.activeWeapon, stats)
    ) {
      this.weaponChargeTimer += dt;
      if (this.weaponChargeTimer >= WEAPON_CHARGE_DURATION * stats.chargeDurationMult) {
        this.weaponChargeTimer = 0;
        if (this.activeWeapon === 'blade') {
          this.energy -= this.getSpecialEnergyCost('blade', stats);
          this.bladeSpecialCooldown = BLADE_SPECIAL.cooldown * stats.specialCooldownMult;
          this.meleeCooldown = Math.max(this.meleeCooldown, BLADE_SPECIAL.lockoutTime);
          this.comboStep = 3;
          this.comboResetTimer = 0.45;
          this.attackVisualTimer = 0.22;

          if (this.dashTimer <= 0) {
            this.vx += Math.cos(this.aimAngle) * 90;
            this.vy += Math.sin(this.aimAngle) * 90;
          }

          out.special = {
            kind: 'blade_fan',
            weapon: 'blade',
            originX: this.centerX,
            originY: this.centerY,
            angle: this.aimAngle,
            meleeRange: BLADE_SPECIAL.meleeArcRange * stats.weaponReachMult,
            meleeHalfArc: BLADE_SPECIAL.meleeHalfArc,
            waveAngles: [
              this.aimAngle - BLADE_SPECIAL.fanSpreadRad,
              this.aimAngle,
              this.aimAngle + BLADE_SPECIAL.fanSpreadRad,
            ],
            waveSpeed: BLADE_SPECIAL.waveSpeed,
            waveLife: BLADE_SPECIAL.waveLife * stats.weaponReachMult,
            waveRadius: BLADE_SPECIAL.waveRadius,
            baseDamage: BLADE_SPECIAL.waveBaseDamage,
            knockback: BLADE_SPECIAL.knockback * stats.knockbackMult,
          };
        } else if (this.activeWeapon === 'whip') {
          this.energy -= this.getSpecialEnergyCost('whip', stats);
          this.whipSpecialCooldown = WHIP_SPECIAL.cooldown * stats.specialCooldownMult;
          this.meleeCooldown = Math.max(this.meleeCooldown, 0.25);
          this.whipFlurryStrikeIndex = 1;
          this.whipFlurryRemaining = WHIP_SPECIAL.totalStrikes - 1;
          this.whipFlurryTimer = WHIP_SPECIAL.strikeInterval;
          this.attackVisualTimer = 0.16;
          out.special = this.createWhipFlurryStrikeEvent(1, stats);
        } else if (this.activeWeapon === 'hammer') {
          this.energy -= this.getSpecialEnergyCost('hammer', stats);
          this.hammerSpecialCooldown = HAMMER_SPECIAL.cooldown * stats.specialCooldownMult;
          this.meleeCooldown = Math.max(this.meleeCooldown, HAMMER_SPECIAL.lockoutTime);
          this.comboStep = 1;
          this.comboResetTimer = 0.5;
          this.attackVisualTimer = 0.3;
          this.scaleX = 1.32;
          this.scaleY = 0.72;
          out.special = {
            kind: 'hammer_slam',
            weapon: 'hammer',
            originX: this.centerX,
            originY: this.centerY,
            radius: HAMMER_SPECIAL.slamRadius * stats.weaponReachMult,
            baseDamage: HAMMER_SPECIAL.baseDamage,
            knockback: HAMMER_SPECIAL.knockback * stats.knockbackMult,
            staggerDuration: HAMMER_SPECIAL.staggerDuration * stats.controlDurationMult,
          };
        } else {
          this.energy -= this.getSpecialEnergyCost('boomerang', stats);
          this.boomerangSpecialCooldown = BOOMERANG_SPECIAL.cooldown * stats.specialCooldownMult;
          this.meleeCooldown = Math.max(this.meleeCooldown, BOOMERANG_SPECIAL.lockoutTime);
          this.comboStep = 1;
          this.comboResetTimer = 0.42;
          this.attackVisualTimer = 0.22;
          out.special = {
            kind: 'boomerang_cone',
            weapon: 'boomerang',
            originX: this.centerX,
            originY: this.centerY,
            angles: [
              this.aimAngle - BOOMERANG_SPECIAL.spreadRad,
              this.aimAngle,
              this.aimAngle + BOOMERANG_SPECIAL.spreadRad,
            ],
            speed: BOOMERANG_SPECIAL.speed * stats.weaponReachMult,
            maxDist: BOOMERANG_SPECIAL.maxDist * stats.weaponReachMult,
            radius: BOOMERANG_SPECIAL.radius,
            baseDamage: BOOMERANG_SPECIAL.baseDamage,
          };
        }
      }
    } else {
      this.weaponChargeTimer = 0;
    }

    const suppressStandardActions = channelingFlurry || this.isWhipFlurryActive();

    // Elemental Magic cast by holding 'shoot'
    if (
      !suppressStandardActions &&
      !this.isWhipFlurryActive() &&
      this.hurtStunTimer <= 0 &&
      input.isDown('shoot') &&
      this.isMagicReady(activeMagicElement)
    ) {
      this.magicChargeTimer += dt;
      if (this.magicChargeTimer >= MAGIC_CHARGE_DURATION * stats.chargeDurationMult) {
        const magicCfg = getElementalMagicConfig(activeMagicElement);
        this.magicChargeTimer = 0;
        this.energy -= magicCfg.energyCost;
        this.magicCooldown = magicCfg.cooldown * stats.magicCooldownMult;
        this.attackVisualTimer = 0.2;
        out.magic = {
          element: activeMagicElement,
          originX: this.centerX,
          originY: this.centerY,
          angle: this.aimAngle,
        };
      }
    } else {
      this.magicChargeTimer = 0;
    }

    // Character Class Ability on 'special' press (F/U/V/Middle-Click/Touch Special)
    if (
      !suppressStandardActions &&
      input.isPressed('special') &&
      this.hurtStunTimer <= 0 &&
      this.isClassAbilityReady(stats)
    ) {
      const meta = getCharacterMeta(this.characterId);
      this.energy -= meta.ability.energyCost;
      this.classAbilityCooldown = meta.ability.cooldown * stats.specialCooldownMult;
      if (this.characterId === 'orc') {
        this.orcRoarBuffTimer = CHARACTER_CATALOG.orc.ability.buffDuration;
      }
      this.attackVisualTimer = 0.22;
      out.classAbility = {
        characterId: this.characterId,
        abilityId: meta.ability.id,
        originX: this.centerX,
        originY: this.centerY,
        angle: this.aimAngle,
      };
    }

    // Character Class Ultimate on 'ultimate' press (R / Touch Ultimate button)
    if (
      !suppressStandardActions &&
      input.isPressed('ultimate') &&
      this.hurtStunTimer <= 0 &&
      this.isUltimateReady()
    ) {
      const meta = getCharacterMeta(this.characterId);
      this.ultimateCharge = 0;
      if (this.characterId === 'orc') {
        this.orcUltBuffTimer = CHARACTER_CATALOG.orc.ultimate.buffDuration;
        this.invulnTimer = Math.max(
          this.invulnTimer,
          CHARACTER_CATALOG.orc.ultimate.invulnDuration,
        );
      } else if (this.characterId === 'ninja') {
        this.invulnTimer = Math.max(
          this.invulnTimer,
          CHARACTER_CATALOG.ninja.ultimate.invulnDuration,
        );
      }
      this.attackVisualTimer = 0.28;
      out.ultimate = {
        characterId: this.characterId,
        ultimateId: meta.ultimate.id,
        originX: this.centerX,
        originY: this.centerY,
        angle: this.aimAngle,
      };
    }

    const orcAttackCooldownMult =
      this.orcUltBuffTimer > 0
        ? Math.min(
            CHARACTER_CATALOG.orc.ultimate.attackCooldownMult,
            this.orcRoarBuffTimer > 0 ? CHARACTER_CATALOG.orc.ability.attackCooldownMult : 1,
          )
        : this.orcRoarBuffTimer > 0
          ? CHARACTER_CATALOG.orc.ability.attackCooldownMult
          : 1;

    // 360° Melee Attack (Hoja Goop combo arc or Látigo Goop elastic line)
    if (
      !suppressStandardActions &&
      input.isPressed('melee') &&
      this.meleeCooldown <= 0 &&
      this.hurtStunTimer <= 0
    ) {
      const cosA = Math.cos(this.aimAngle);
      const sinA = Math.sin(this.aimAngle);

      if (this.activeWeapon === 'blade') {
        const nextStep = ((this.comboStep % 3) + 1) as 1 | 2 | 3;
        this.comboStep = nextStep;
        this.comboResetTimer = 0.56;
        this.meleeCooldown =
          (nextStep === 3 ? 0.34 : 0.2) * stats.attackCooldownMult * orcAttackCooldownMult;
        this.attackVisualTimer = 0.16;

        if (this.dashTimer <= 0) {
          const lunge = nextStep === 3 ? 130 : 65;
          this.vx += cosA * lunge;
          this.vy += sinA * lunge;
        }

        const range = (nextStep === 3 ? 96 : nextStep === 2 ? 84 : 76) * stats.weaponReachMult;
        const halfArc = nextStep === 3 ? 1.15 : nextStep === 2 ? 1.0 : 0.9;
        const baseDamage = nextStep === 3 ? 150 : nextStep === 2 ? 95 : 55;

        out.attack = {
          weapon: 'blade',
          kind: 'arc',
          originX: this.centerX,
          originY: this.centerY,
          angle: this.aimAngle,
          range,
          halfArc,
          isComboFinisher: nextStep === 3,
          baseDamage,
          knockback: (nextStep === 3 ? 320 : 210) * stats.knockbackMult,
          comboStep: nextStep,
        };
      } else if (this.activeWeapon === 'whip') {
        this.comboStep = 1;
        this.comboResetTimer = 0.36;
        this.meleeCooldown = 0.36 * stats.attackCooldownMult * orcAttackCooldownMult;
        this.attackVisualTimer = 0.22;

        if (this.dashTimer <= 0) {
          this.vx += cosA * 35;
          this.vy += sinA * 35;
        }

        const range = 138 * stats.weaponReachMult;
        const originX = this.centerX + cosA * 10;
        const originY = this.centerY + sinA * 10;
        const tipX = originX + cosA * range;
        const tipY = originY + sinA * range;

        out.attack = {
          weapon: 'whip',
          kind: 'whip',
          originX,
          originY,
          angle: this.aimAngle,
          range,
          tipX,
          tipY,
          sweetspotStartRatio: 1 - stats.whipSweetspotRatio,
          baseDamage: 90,
          sweetspotBaseDamage: 145,
          knockback: 180 * stats.knockbackMult,
          sweetspotKnockback: 310 * stats.knockbackMult,
          comboStep: 1,
        };
      } else if (this.activeWeapon === 'hammer') {
        this.comboStep = 1;
        this.comboResetTimer = 0.56;
        this.meleeCooldown = 0.56 * stats.attackCooldownMult * orcAttackCooldownMult;
        this.attackVisualTimer = 0.26;
        this.scaleX = 1.24;
        this.scaleY = 0.8;

        if (this.dashTimer <= 0) {
          this.vx += cosA * 80;
          this.vy += sinA * 80;
        }

        out.attack = {
          weapon: 'hammer',
          kind: 'hammer',
          originX: this.centerX,
          originY: this.centerY,
          angle: this.aimAngle,
          range: 82 * stats.weaponReachMult,
          halfArc: 1.25,
          baseDamage: 165,
          knockback: 340 * stats.knockbackMult,
          comboStep: 1,
        };
      } else {
        this.comboStep = 1;
        this.comboResetTimer = 0.44;
        this.meleeCooldown = 0.44 * stats.attackCooldownMult * orcAttackCooldownMult;
        this.attackVisualTimer = 0.2;

        out.attack = {
          weapon: 'boomerang',
          kind: 'boomerang',
          originX: this.centerX + cosA * 14,
          originY: this.centerY + sinA * 14,
          angle: this.aimAngle,
          range: 250 * stats.weaponReachMult,
          boomerangSpeed: 490 * stats.weaponReachMult,
          boomerangMaxDist: 250 * stats.weaponReachMult,
          boomerangRadius: 13,
          baseDamage: 85,
          knockback: 130 * stats.knockbackMult,
          comboStep: 1,
        };
      }
    }

    // 360° Goop Bolt
    const energyCost = 22;
    if (
      !suppressStandardActions &&
      input.isPressed('shoot') &&
      this.shootCooldown <= 0 &&
      this.energy >= energyCost &&
      this.hurtStunTimer <= 0
    ) {
      this.energy -= energyCost;
      this.shootCooldown = 0.28 * orcAttackCooldownMult;
      this.scaleX = 0.86;
      this.scaleY = 1.14;
      const cosA = Math.cos(this.aimAngle);
      const sinA = Math.sin(this.aimAngle);
      out.shoot = {
        x: this.centerX + cosA * 16,
        y: this.centerY + sinA * 16,
        vx: cosA * 540,
        vy: sinA * 540,
        angle: this.aimAngle,
        baseDamage: 95,
      };
    }

    // Top-down collision & floor triggers
    const move = moveAndCollideTopDown(this, level, dt);
    if (move.onBoost) {
      if (this.boostTimer <= 0.1) {
        out.boosted = true;
      }
      this.boostTimer = 0.65;
    }
    if (move.onHazard) {
      out.touchedHazard = true;
    }
    if (move.onAltar) {
      out.nearAltar = true;
    }

    return out;
  }

  render(
    ctx: CanvasRenderingContext2D,
    activeElement: ElementType = 'none',
    options?: PlayerRenderOptions,
  ): void {
    renderPlayerSprite(ctx, {
      x: this.x,
      y: this.y,
      w: this.w,
      h: this.h,
      vx: this.vx,
      vy: this.vy,
      facing: this.facing,
      grounded: this.grounded,
      animTime: this.animTime,
      scaleX: this.scaleX,
      scaleY: this.scaleY,
      invulnTimer: this.invulnTimer,
      dashTimer: this.dashTimer,
      hurtStunTimer: this.hurtStunTimer,
      attackVisualTimer: this.attackVisualTimer,
      activeWeapon: this.activeWeapon,
      comboStep: this.comboStep,
      aimAngle: this.aimAngle,
      activeElement,
      weaponChargeRatio: this.getWeaponChargeRatio(),
      displayName: options?.displayName,
      nameColor: options?.nameColor,
      slotIndex: options?.slotIndex,
      downed: options?.downed,
      reviveProgress: options?.reviveProgress,
      characterId: options?.characterId ?? this.characterId,
      isShadowClone: options?.isShadowClone,
      orcRoarActive: options?.orcRoarActive ?? this.isOrcRoarActive(),
      ultimateReady: options?.ultimateReady ?? this.isUltimateReady(),
      orcUltActive: options?.orcUltActive ?? this.isOrcUltActive(),
    });
  }
}
