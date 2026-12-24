import { approach, normalize } from '../engine/math';
import { moveAndCollideTopDown } from '../engine/physics';
import { renderPlayerSprite } from '../render/playerSprite';
import { BASE_STATS, type ComputedStats } from '../systems/stats';
import type { InputManager } from '../engine/input';
import type { ElementType, Facing, MeleeWeapon, ParsedLevel, Rect } from '../engine/types';

export function createDefaultStats(): ComputedStats {
  return {
    ...BASE_STATS,
    hasReflejoViscoso: false,
    hasInerciaElastica: false,
    hasFrenesiAmbar: false,
    hasDashOfensivo: false,
  };
}

export interface AttackEvent {
  weapon: MeleeWeapon;
  kind: 'arc' | 'whip';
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

export interface PlayerUpdateOutput {
  attack: AttackEvent | null;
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

  public hp = 60;
  public maxHp = 60;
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
  public activeWeapon: MeleeWeapon = 'blade';
  private meleeCooldown = 0;
  public comboStep: 0 | 1 | 2 | 3 = 0;
  private comboResetTimer = 0;
  private shootCooldown = 0;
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
  }

  reduceDashCooldown(amount: number): void {
    this.dashCooldown = Math.max(0, this.dashCooldown - Math.max(0, amount));
  }

  getDashCooldown(): number {
    return this.dashCooldown;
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
  ): PlayerUpdateOutput {
    const out: PlayerUpdateOutput = {
      attack: null,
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
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.hurtStunTimer > 0) this.hurtStunTimer = Math.max(0, this.hurtStunTimer - dt);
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

    // 360° aiming: mouse cursor when moved, otherwise movement direction
    if (input.hasMouseMoved) {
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
      const speed = stats.moveSpeed * (this.boostTimer > 0 ? 1.4 : 1);
      if (moveVec.x !== 0 || moveVec.y !== 0) {
        this.vx = approach(this.vx, moveVec.x * speed, 2200 * dt);
        this.vy = approach(this.vy, moveVec.y * speed, 2200 * dt);
      } else {
        this.vx = approach(this.vx, 0, 2000 * dt);
        this.vy = approach(this.vy, 0, 2000 * dt);
      }
    }

    // Weapon switching
    let desiredWeapon: MeleeWeapon | null = null;
    if (input.isPressed('weaponBlade')) {
      desiredWeapon = 'blade';
    } else if (input.isPressed('weaponWhip')) {
      desiredWeapon = 'whip';
    } else if (input.isPressed('switchWeapon')) {
      desiredWeapon = this.activeWeapon === 'blade' ? 'whip' : 'blade';
    }

    if (desiredWeapon && desiredWeapon !== this.activeWeapon) {
      this.activeWeapon = desiredWeapon;
      this.comboStep = 0;
      this.comboResetTimer = 0;
      out.switchedWeapon = desiredWeapon;
    }

    // 360° Melee Attack (Hoja Goop combo arc or Látigo Goop elastic line)
    if (input.isPressed('melee') && this.meleeCooldown <= 0 && this.hurtStunTimer <= 0) {
      const cosA = Math.cos(this.aimAngle);
      const sinA = Math.sin(this.aimAngle);

      if (this.activeWeapon === 'blade') {
        const nextStep = ((this.comboStep % 3) + 1) as 1 | 2 | 3;
        this.comboStep = nextStep;
        this.comboResetTimer = 0.56;
        this.meleeCooldown = nextStep === 3 ? 0.34 : 0.2;
        this.attackVisualTimer = 0.16;

        if (this.dashTimer <= 0) {
          const lunge = nextStep === 3 ? 130 : 65;
          this.vx += cosA * lunge;
          this.vy += sinA * lunge;
        }

        const range = nextStep === 3 ? 72 : nextStep === 2 ? 62 : 56;
        const halfArc = nextStep === 3 ? 1.15 : nextStep === 2 ? 1.0 : 0.9;
        const baseDamage = nextStep === 3 ? 30 : nextStep === 2 ? 20 : 10;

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
          knockback: nextStep === 3 ? 320 : 210,
          comboStep: nextStep,
        };
      } else {
        this.comboStep = 1;
        this.comboResetTimer = 0.36;
        this.meleeCooldown = 0.36;
        this.attackVisualTimer = 0.22;

        if (this.dashTimer <= 0) {
          this.vx += cosA * 35;
          this.vy += sinA * 35;
        }

        const range = 138;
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
          baseDamage: 20,
          sweetspotBaseDamage: 30,
          knockback: 180,
          sweetspotKnockback: 310,
          comboStep: 1,
        };
      }
    }

    // 360° Goop Bolt
    const energyCost = 22;
    if (
      input.isPressed('shoot') &&
      this.shootCooldown <= 0 &&
      this.energy >= energyCost &&
      this.hurtStunTimer <= 0
    ) {
      this.energy -= energyCost;
      this.shootCooldown = 0.28;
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
        baseDamage: 20,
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

  render(ctx: CanvasRenderingContext2D, activeElement: ElementType = 'none'): void {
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
    });
  }
}
