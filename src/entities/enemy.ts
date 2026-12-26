import { approach, normalize } from '../engine/math';
import { findWalkableSpawnAround, moveAndCollideTopDown } from '../engine/physics';
import { isBossEnemyKind, type ElementType, type EnemyKind, type Facing, type ParsedLevel, type Rect } from '../engine/types';
import { getEnemyBiomeTheme, type EnemyBiomeTheme } from '../render/enemyPalettes';
import { drawSantaHat } from '../render/christmasTheme';
import { computeEnemyScaledStats } from '../systems/scaling';

export interface EnemyProjectileSpawn {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  color: string;
  shape?: 'orb' | 'gift_bomb' | 'mech_missile' | 'cryo_shard';
}

export interface EnemyUpdateOutput {
  projectiles: EnemyProjectileSpawn[];
  landedShockwave: boolean;
}

export interface StatusTickEvent {
  damage: number;
  color: string;
  label: string;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? `${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`
      : clean;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) {
    return `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radii: number | [number, number, number, number],
): void {
  const maxR = Math.max(0, Math.min(Math.abs(w) * 0.5, Math.abs(h) * 0.5));
  const [rawTl, rawTr, rawBr, rawBl] =
    typeof radii === 'number' ? [radii, radii, radii, radii] : radii;
  const tl = Math.min(maxR, Math.max(0, rawTl));
  const tr = Math.min(maxR, Math.max(0, rawTr));
  const br = Math.min(maxR, Math.max(0, rawBr));
  const bl = Math.min(maxR, Math.max(0, rawBl));

  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
  ctx.lineTo(x + w, y + h - br);
  ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
  ctx.lineTo(x + bl, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
  ctx.lineTo(x, y + tl);
  ctx.quadraticCurveTo(x, y, x + tl, y);
  ctx.closePath();
}

export class Enemy {
  public readonly id: number;
  public readonly kind: EnemyKind;
  public readonly levelId: number;
  public readonly enemyLevel: number;
  public readonly playerCount: number;
  public x: number;
  public y: number;
  public readonly w: number;
  public readonly h: number;
  public vx = 0;
  public vy = 0;
  public facing: Facing = -1;

  public hp: number;
  public maxHp: number;
  public readonly contactDamage: number;
  public readonly projectileDamage: number;
  public readonly scoreValue: number;
  public readonly stompImmune: boolean;

  public dead = false;
  public hurtFlashTimer = 0;
  public staggerTimer = 0;
  public jumpZ = 0;
  public chargeDirX = 1;
  public chargeDirY = 0;

  // Elemental status timers & stacks
  public acidTimer = 0;
  public burnTimer = 0;
  public chillTimer = 0;
  public chillStacks = 0;
  public freezeTimer = 0;
  private acidTickAccum = 0;
  private burnTickAccum = 0;
  private acidTickDamage = 25;
  private burnTickDamage = 30;

  private aiTimer = 0;
  private actionState: 'patrol' | 'windup' | 'charge' | 'leap' = 'patrol';
  private animTime = 0;
  private jumpTimer = 0;
  private jumpDuration = 0.46;
  private leapDirX = 0;
  private leapDirY = 0;
  private bossPatternIndex = 0;
  private bossAttackKind:
    | 'ring'
    | 'spread'
    | 'missiles'
    | 'spiral'
    | 'shards'
    | 'twin_rings'
    | 'glide_charge'
    | 'fireball'
    | 'bull_charge'
    | 'lava_ring'
    | 'blink_ring'
    | 'cosmic_spiral'
    | 'cross_barrage' = 'spread';
  private aimDirX = 1;
  private aimDirY = 0;
  private orbiterShotIndex = 0;
  private slamCount = 0;
  private telegraphProgress = 0;

  constructor(
    id: number,
    kind: EnemyKind,
    x: number,
    y: number,
    levelId = 1,
    enemyLevel = 1,
    playerCount = 1,
  ) {
    this.id = id;
    this.kind = kind;
    this.levelId = levelId;
    this.enemyLevel = Math.max(1, Math.floor(enemyLevel));
    this.playerCount = Math.max(1, Math.floor(playerCount));

    const scaled = computeEnemyScaledStats(kind, this.enemyLevel, this.playerCount);
    this.hp = scaled.maxHp;
    this.maxHp = scaled.maxHp;
    this.contactDamage = scaled.contactDamage;
    this.projectileDamage = scaled.projectileDamage;
    this.scoreValue = scaled.scoreValue;

    switch (kind) {
      case 'crawler':
        this.w = 28;
        this.h = 24;
        this.stompImmune = false;
        break;
      case 'jumper':
        this.w = 28;
        this.h = 26;
        this.stompImmune = false;
        break;
      case 'spitter':
        this.w = 30;
        this.h = 34;
        this.stompImmune = false;
        break;
      case 'charger':
        this.w = 36;
        this.h = 30;
        this.stompImmune = true;
        break;
      case 'boss':
      case 'grinch_boss':
        this.w = 64;
        this.h = 68;
        this.stompImmune = false;
        break;
      case 'mech_boss':
        this.w = 68;
        this.h = 68;
        this.stompImmune = true;
        break;
      case 'frost_boss':
        this.w = 64;
        this.h = 66;
        this.stompImmune = false;
        break;
      case 'magma_boss':
        this.w = 70;
        this.h = 68;
        this.stompImmune = true;
        break;
      case 'void_boss':
        this.w = 66;
        this.h = 66;
        this.stompImmune = false;
        break;
      case 'orbiter':
        this.w = 28;
        this.h = 28;
        this.stompImmune = false;
        this.jumpZ = 8 + Math.sin(this.id) * 4;
        break;
      case 'bulwark':
        this.w = 40;
        this.h = 38;
        this.stompImmune = true;
        break;
      case 'bomber':
        this.w = 30;
        this.h = 30;
        this.stompImmune = false;
        break;
      case 'phantom':
        this.w = 28;
        this.h = 34;
        this.stompImmune = false;
        break;
    }

    // Center spawn on tile center (x, y)
    this.x = x - this.w * 0.5;
    this.y = y - this.h * 0.5;
    this.aiTimer = 0.6 + Math.random() * 0.8;
  }

  public getBiomeTheme(): EnemyBiomeTheme {
    return getEnemyBiomeTheme(this.levelId);
  }

  get corroded(): boolean {
    return this.acidTimer > 0;
  }

  get burning(): boolean {
    return this.burnTimer > 0;
  }

  get chilled(): boolean {
    return this.chillTimer > 0;
  }

  get frozen(): boolean {
    return this.freezeTimer > 0;
  }

  public get staggered(): boolean {
    return this.staggerTimer > 0;
  }

  public applyStagger(duration: number): void {
    if (this.dead || !Number.isFinite(duration) || duration <= 0) return;
    const isBoss = isBossEnemyKind(this.kind);
    const effectiveDuration = isBoss ? duration * 0.5 : duration;
    this.staggerTimer = Math.max(this.staggerTimer, effectiveDuration);
    if (!isBoss && (this.actionState === 'windup' || this.actionState === 'charge')) {
      this.actionState = 'patrol';
      this.telegraphProgress = 0;
      this.aiTimer = Math.max(this.aiTimer, 0.5);
    }
  }

  get grounded(): boolean {
    return this.jumpZ <= 1;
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

  applyElement(
    element: ElementType,
    elementalDamageMult = 1,
  ): { reaction?: 'vapor'; frozenNow?: boolean } {
    if (this.dead) return {};

    switch (element) {
      case 'acid':
        if (this.acidTimer <= 0) {
          this.acidTickAccum = 0;
        }
        this.acidTimer = 3.0;
        this.acidTickDamage = Math.max(1, Math.round(25 * elementalDamageMult));
        return {};

      case 'magma':
        if (this.frozen) {
          this.freezeTimer = 0;
          this.chillStacks = 0;
          this.chillTimer = 0;
          return { reaction: 'vapor' };
        }
        if (this.burnTimer <= 0) {
          this.burnTickAccum = 0;
        }
        this.burnTimer = 2.5;
        this.burnTickDamage = Math.max(1, Math.round(30 * elementalDamageMult));
        return {};

      case 'cryo':
        this.chillTimer = 2.5;
        if (!this.frozen) {
          this.chillStacks += 1;
          if (this.chillStacks >= 3) {
            this.freezeTimer = 1.2;
            this.chillStacks = 0;
            return { frozenNow: true };
          }
        }
        return {};

      case 'voltaic':
      case 'none':
        return {};
    }
  }

  consumeBurn(): boolean {
    if (this.burnTimer > 0) {
      this.burnTimer = 0;
      this.burnTickAccum = 0;
      return true;
    }
    return false;
  }

  updateStatuses(dt: number): StatusTickEvent[] {
    const events: StatusTickEvent[] = [];
    if (this.dead) return events;

    if (this.acidTimer > 0) {
      this.acidTimer = Math.max(0, this.acidTimer - dt);
      this.acidTickAccum += dt;
      while (this.acidTickAccum >= 0.5 && !this.dead) {
        this.acidTickAccum -= 0.5;
        this.hp = Math.max(0, this.hp - this.acidTickDamage);
        events.push({
          damage: this.acidTickDamage,
          color: '#4ade80',
          label: `-${this.acidTickDamage}`,
        });
        if (this.hp <= 0) {
          this.dead = true;
        }
      }
      if (this.acidTimer <= 0) this.acidTickAccum = 0;
    }

    if (!this.dead && this.burnTimer > 0) {
      this.burnTimer = Math.max(0, this.burnTimer - dt);
      this.burnTickAccum += dt;
      while (this.burnTickAccum >= 0.5 && !this.dead) {
        this.burnTickAccum -= 0.5;
        this.hp = Math.max(0, this.hp - this.burnTickDamage);
        events.push({
          damage: this.burnTickDamage,
          color: '#fb923c',
          label: `-${this.burnTickDamage}`,
        });
        if (this.hp <= 0) {
          this.dead = true;
        }
      }
      if (this.burnTimer <= 0) this.burnTickAccum = 0;
    }

    if (this.chillTimer > 0) {
      this.chillTimer = Math.max(0, this.chillTimer - dt);
      if (this.chillTimer <= 0) {
        this.chillStacks = 0;
      }
    }

    if (this.freezeTimer > 0) {
      this.freezeTimer = Math.max(0, this.freezeTimer - dt);
    }

    return events;
  }

  takeDamage(amount: number, knockX: number, knockY: number): boolean {
    if (this.dead) return false;
    this.hp = Math.max(0, this.hp - amount);
    this.hurtFlashTimer = 0.14;
    const kbResist =
      isBossEnemyKind(this.kind)
        ? 0.25
        : this.kind === 'bulwark'
          ? 0.2
          : this.kind === 'charger'
            ? 0.5
            : 1;
    this.vx = knockX * kbResist;
    this.vy = knockY * kbResist;
    if (this.hp <= 0) {
      this.dead = true;
    }
    return this.dead;
  }

  private selectTargetRect(playerOrTargets: Rect | readonly Rect[]): Rect {
    if (!Array.isArray(playerOrTargets)) {
      return playerOrTargets as Rect;
    }
    if (playerOrTargets.length === 0) {
      return { x: this.centerX, y: this.centerY, w: 0, h: 0 };
    }
    let closest = playerOrTargets[0];
    let bestDistSq = Infinity;
    for (let i = 0; i < playerOrTargets.length; i++) {
      const candidate = playerOrTargets[i];
      const cx = candidate.x + candidate.w * 0.5;
      const cy = candidate.y + candidate.h * 0.5;
      const ddx = cx - this.centerX;
      const ddy = cy - this.centerY;
      const distSq = ddx * ddx + ddy * ddy;
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        closest = candidate;
      }
    }
    return closest;
  }

  update(dt: number, playerOrTargets: Rect | readonly Rect[], level: ParsedLevel): EnemyUpdateOutput {
    const projectiles: EnemyProjectileSpawn[] = [];
    let landedShockwave = false;
    if (this.dead) return { projectiles, landedShockwave };

    const theme = this.getBiomeTheme();
    this.animTime += dt;
    if (this.hurtFlashTimer > 0) this.hurtFlashTimer = Math.max(0, this.hurtFlashTimer - dt);

    // Frozen enemies halt AI & motion cleanly
    if (this.frozen) {
      if (this.staggerTimer > 0) this.staggerTimer = Math.max(0, this.staggerTimer - dt);
      this.vx = approach(this.vx, 0, 900 * dt);
      this.vy = approach(this.vy, 0, 900 * dt);
      this.jumpZ = approach(this.jumpZ, 0, 220 * dt);
      return { projectiles, landedShockwave };
    }

    // Staggered enemies damp velocity and skip AI attacks/movement
    if (this.staggerTimer > 0) {
      this.staggerTimer = Math.max(0, this.staggerTimer - dt);
      this.vx = approach(this.vx, 0, 900 * dt);
      this.vy = approach(this.vy, 0, 900 * dt);
      if (this.kind !== 'orbiter') {
        this.jumpZ = approach(this.jumpZ, 0, 220 * dt);
      }
      moveAndCollideTopDown(this, level, dt);
      return { projectiles, landedShockwave };
    }

    const playerRect = this.selectTargetRect(playerOrTargets);
    const playerCx = playerRect.x + playerRect.w * 0.5;
    const playerCy = playerRect.y + playerRect.h * 0.5;
    const dx = playerCx - this.centerX;
    const dy = playerCy - this.centerY;
    const dist = Math.hypot(dx, dy);
    const dirToPlayer = normalize(dx, dy);
    if (dist > 1) {
      this.aimDirX = dirToPlayer.x;
      this.aimDirY = dirToPlayer.y;
    }
    const speedMult = this.chilled ? 0.65 : 1.0;

    if (this.hurtFlashTimer > 0) {
      this.vx = approach(this.vx, 0, 600 * dt);
      this.vy = approach(this.vy, 0, 600 * dt);
      if (this.kind !== 'jumper' && !isBossEnemyKind(this.kind) && this.kind !== 'orbiter') {
        this.jumpZ = approach(this.jumpZ, 0, 220 * dt);
      }
      moveAndCollideTopDown(this, level, dt);
      return { projectiles, landedShockwave };
    }

    let moveHitWall = false;

    switch (this.kind) {
      case 'crawler': {
        const speed = 88 * speedMult;
        const weave = Math.sin(this.animTime * 4.5 + this.id * 1.7) * 0.38;
        const perpX = -dirToPlayer.y;
        const perpY = dirToPlayer.x;
        const desired = normalize(dirToPlayer.x + perpX * weave, dirToPlayer.y + perpY * weave);
        this.vx = desired.x * speed;
        this.vy = desired.y * speed;
        if (Math.abs(this.vx) > 4) this.facing = this.vx >= 0 ? 1 : -1;
        break;
      }

      case 'jumper': {
        if (this.actionState === 'leap') {
          this.jumpTimer += dt;
          const progress = Math.min(1, this.jumpTimer / this.jumpDuration);
          this.jumpZ = Math.sin(progress * Math.PI) * 34;
          this.vx = this.leapDirX * 235 * speedMult;
          this.vy = this.leapDirY * 235 * speedMult;
          if (progress >= 1) {
            this.jumpZ = 0;
            this.actionState = 'patrol';
            this.aiTimer = 0.9 + Math.random() * 0.4;
            this.vx = 0;
            this.vy = 0;
          }
        } else {
          this.jumpZ = 0;
          this.vx = approach(this.vx, 0, 900 * dt);
          this.vy = approach(this.vy, 0, 900 * dt);
          this.aiTimer -= dt;
          if (Math.abs(dx) > 2) this.facing = dx >= 0 ? 1 : -1;
          if (this.aiTimer <= 0) {
            this.leapDirX = dirToPlayer.x || this.facing;
            this.leapDirY = dirToPlayer.y;
            this.jumpTimer = 0;
            this.jumpDuration = 0.46;
            this.actionState = 'leap';
          }
        }
        break;
      }

      case 'spitter': {
        if (Math.abs(dx) > 2) this.facing = dx >= 0 ? 1 : -1;
        const speed = 82 * speedMult;
        const orbitSign = this.id % 2 === 0 ? 1 : -1;
        const tangentX = -dirToPlayer.y * orbitSign;
        const tangentY = dirToPlayer.x * orbitSign;

        if (dist > 320) {
          this.vx = dirToPlayer.x * speed;
          this.vy = dirToPlayer.y * speed;
        } else if (dist < 200) {
          const retreat = normalize(
            -dirToPlayer.x * 0.8 + tangentX * 0.5,
            -dirToPlayer.y * 0.8 + tangentY * 0.5,
          );
          this.vx = retreat.x * speed;
          this.vy = retreat.y * speed;
        } else {
          this.vx = tangentX * speed * 0.72;
          this.vy = tangentY * speed * 0.72;
        }

        this.aiTimer -= dt;
        if (this.aiTimer <= 0 && dist < 560) {
          const angle = Math.atan2(dy, dx);
          const projSpeed = 250;
          projectiles.push({
            x: this.centerX + Math.cos(angle) * 14,
            y: this.centerY + Math.sin(angle) * 14,
            vx: Math.cos(angle) * projSpeed,
            vy: Math.sin(angle) * projSpeed,
            radius: 6,
            damage: this.projectileDamage,
            color: theme.projectile,
          });
          this.aiTimer = 1.9;
        }
        break;
      }

      case 'charger': {
        this.aiTimer -= dt;
        if (this.actionState === 'patrol') {
          const speed = 72 * speedMult;
          this.vx = dirToPlayer.x * speed;
          this.vy = dirToPlayer.y * speed;
          if (Math.abs(dx) > 2) this.facing = dx >= 0 ? 1 : -1;
          if (dist < 340 && this.aiTimer <= 0) {
            this.chargeDirX = dirToPlayer.x || this.facing;
            this.chargeDirY = dirToPlayer.y;
            this.facing = this.chargeDirX >= 0 ? 1 : -1;
            this.actionState = 'windup';
            this.aiTimer = 0.55;
            this.vx = 0;
            this.vy = 0;
          }
        } else if (this.actionState === 'windup') {
          this.vx = 0;
          this.vy = 0;
          if (this.aiTimer <= 0) {
            this.actionState = 'charge';
            this.aiTimer = 0.75;
            this.vx = this.chargeDirX * 330 * speedMult;
            this.vy = this.chargeDirY * 330 * speedMult;
          }
        } else if (this.actionState === 'charge') {
          this.vx = this.chargeDirX * 330 * speedMult;
          this.vy = this.chargeDirY * 330 * speedMult;
          if (this.aiTimer <= 0) {
            this.actionState = 'patrol';
            this.aiTimer = 1.2;
          }
        }
        break;
      }

      case 'orbiter': {
        this.jumpZ = 8 + Math.sin(this.animTime * 4.5 + this.id) * 4;
        if (Math.abs(dx) > 2) this.facing = dx >= 0 ? 1 : -1;
        const speed = 96 * speedMult;
        const orbitSign = this.id % 2 === 0 ? 1 : -1;
        const tangentX = -dirToPlayer.y * orbitSign;
        const tangentY = dirToPlayer.x * orbitSign;

        if (dist > 210) {
          const approachDir = normalize(
            dirToPlayer.x * 0.8 + tangentX * 0.6,
            dirToPlayer.y * 0.8 + tangentY * 0.6,
          );
          this.vx = approachDir.x * speed;
          this.vy = approachDir.y * speed;
        } else if (dist < 160) {
          const retreatDir = normalize(
            -dirToPlayer.x * 0.78 + tangentX * 0.62,
            -dirToPlayer.y * 0.78 + tangentY * 0.62,
          );
          this.vx = retreatDir.x * speed;
          this.vy = retreatDir.y * speed;
        } else {
          this.vx = tangentX * speed;
          this.vy = tangentY * speed;
        }

        this.aiTimer -= dt;
        if (this.aiTimer <= 0 && dist < 620) {
          const baseAngle = Math.atan2(dy, dx);
          const spread = this.orbiterShotIndex % 2 === 0 ? 0.14 : 0.24;
          const offsets = [-spread, spread];
          this.orbiterShotIndex += 1;
          const projSpeed = 275;
          for (const offset of offsets) {
            const a = baseAngle + offset;
            projectiles.push({
              x: this.centerX + Math.cos(a) * 15,
              y: this.centerY + Math.sin(a) * 15,
              vx: Math.cos(a) * projSpeed,
              vy: Math.sin(a) * projSpeed,
              radius: 5.5,
              damage: this.projectileDamage,
              color: theme.projectile,
            });
          }
          this.aiTimer = 1.7;
        }
        break;
      }

      case 'bulwark': {
        this.aiTimer -= dt;
        if (this.actionState === 'patrol') {
          this.telegraphProgress = 0;
          const speed = 54 * speedMult;
          this.vx = dirToPlayer.x * speed;
          this.vy = dirToPlayer.y * speed;
          if (Math.abs(dx) > 2) this.facing = dx >= 0 ? 1 : -1;
          if (dist < 220 && this.aiTimer <= 0) {
            this.actionState = 'windup';
            this.aiTimer = 0.65;
            this.telegraphProgress = 0;
            this.vx = 0;
            this.vy = 0;
          }
        } else if (this.actionState === 'windup') {
          this.vx = 0;
          this.vy = 0;
          this.telegraphProgress = Math.min(1, 1 - Math.max(0, this.aiTimer) / 0.65);
          if (this.aiTimer <= 0) {
            landedShockwave = true;
            const baseAngle = this.slamCount % 2 === 0 ? 0 : Math.PI * 0.25;
            this.slamCount += 1;
            const orbSpeed = 200;
            for (let i = 0; i < 4; i++) {
              const a = baseAngle + i * (Math.PI * 0.5);
              projectiles.push({
                x: this.centerX + Math.cos(a) * 22,
                y: this.centerY + Math.sin(a) * 22,
                vx: Math.cos(a) * orbSpeed,
                vy: Math.sin(a) * orbSpeed,
                radius: 7,
                damage: this.projectileDamage,
                color: theme.projectileAlt,
              });
            }
            this.actionState = 'patrol';
            this.aiTimer = 2.4;
            this.telegraphProgress = 0;
          }
        }
        break;
      }

      case 'bomber': {
        if (this.actionState === 'patrol') {
          this.telegraphProgress = 0;
          const speed = 108 * speedMult;
          this.vx = dirToPlayer.x * speed;
          this.vy = dirToPlayer.y * speed;
          if (Math.abs(dx) > 2) this.facing = dx >= 0 ? 1 : -1;
          if (dist < 92) {
            this.actionState = 'windup';
            this.aiTimer = 0.72;
            this.telegraphProgress = 0;
            this.vx = 0;
            this.vy = 0;
          }
        } else if (this.actionState === 'windup') {
          this.vx = 0;
          this.vy = 0;
          this.aiTimer -= dt;
          this.telegraphProgress = Math.min(1, 1 - Math.max(0, this.aiTimer) / 0.72);
          if (this.aiTimer <= 0) {
            this.dead = true;
            landedShockwave = true;
            const count = 6;
            const orbSpeed = 235;
            for (let i = 0; i < count; i++) {
              const a = (i * Math.PI * 2) / count;
              projectiles.push({
                x: this.centerX + Math.cos(a) * 14,
                y: this.centerY + Math.sin(a) * 14,
                vx: Math.cos(a) * orbSpeed,
                vy: Math.sin(a) * orbSpeed,
                radius: 6.5,
                damage: this.projectileDamage,
                color: theme.projectile,
              });
            }
          }
        }
        break;
      }

      case 'phantom': {
        this.aiTimer -= dt;
        if (this.actionState === 'patrol') {
          this.telegraphProgress = 0;
          const speed = 80 * speedMult;
          this.vx = dirToPlayer.x * speed;
          this.vy = dirToPlayer.y * speed;
          if (Math.abs(dx) > 2) this.facing = dx >= 0 ? 1 : -1;
          if (this.aiTimer <= 0) {
            const blinkPos = findWalkableSpawnAround(level, playerCx, playerCy, 95, 165);
            this.x = blinkPos.x - this.w * 0.5;
            this.y = blinkPos.y - this.h * 0.5;
            const aim = normalize(playerCx - this.centerX, playerCy - this.centerY);
            this.chargeDirX = aim.x || this.facing;
            this.chargeDirY = aim.y;
            this.facing = this.chargeDirX >= 0 ? 1 : -1;
            this.actionState = 'windup';
            this.aiTimer = 0.42;
            this.telegraphProgress = 0;
            this.vx = 0;
            this.vy = 0;
          }
        } else if (this.actionState === 'windup') {
          this.vx = 0;
          this.vy = 0;
          this.telegraphProgress = Math.min(1, 1 - Math.max(0, this.aiTimer) / 0.42);
          if (this.aiTimer <= 0) {
            this.actionState = 'charge';
            this.aiTimer = 0.34;
            this.telegraphProgress = 0;
            this.vx = this.chargeDirX * 310 * speedMult;
            this.vy = this.chargeDirY * 310 * speedMult;
          }
        } else if (this.actionState === 'charge') {
          this.vx = this.chargeDirX * 310 * speedMult;
          this.vy = this.chargeDirY * 310 * speedMult;
          if (this.aiTimer <= 0) {
            this.actionState = 'patrol';
            this.aiTimer = 1.45;
            this.vx = 0;
            this.vy = 0;
          }
        }
        break;
      }

      case 'boss': {
        const enraged = this.hp <= this.maxHp * 0.5;
        this.aiTimer -= dt;
        if (this.actionState === 'patrol') {
          const speed = (enraged ? 112 : 84) * speedMult;
          this.vx = dirToPlayer.x * speed;
          this.vy = dirToPlayer.y * speed;
          if (Math.abs(dx) > 2) this.facing = dx >= 0 ? 1 : -1;

          if (this.aiTimer <= 0) {
            const pattern = this.bossPatternIndex % 3;
            this.bossPatternIndex += 1;
            if (pattern === 0) {
              this.bossAttackKind = 'spread';
              this.actionState = 'windup';
              this.aiTimer = enraged ? 0.36 : 0.5;
              this.vx = 0;
              this.vy = 0;
            } else if (pattern === 1) {
              this.leapDirX = dirToPlayer.x || this.facing;
              this.leapDirY = dirToPlayer.y;
              this.jumpTimer = 0;
              this.jumpDuration = enraged ? 0.52 : 0.62;
              this.actionState = 'leap';
            } else {
              this.bossAttackKind = 'ring';
              this.actionState = 'windup';
              this.aiTimer = enraged ? 0.4 : 0.56;
              this.vx = 0;
              this.vy = 0;
            }
          }
        } else if (this.actionState === 'windup') {
          this.vx = 0;
          this.vy = 0;
          if (Math.abs(dx) > 2) this.facing = dx >= 0 ? 1 : -1;
          if (this.aiTimer <= 0) {
            if (this.bossAttackKind === 'ring') {
              const count = enraged ? 12 : 8;
              const orbSpeed = enraged ? 275 : 230;
              for (let i = 0; i < count; i++) {
                const a = (i * Math.PI * 2) / count + this.animTime * 0.4;
                projectiles.push({
                  x: this.centerX + Math.cos(a) * 28,
                  y: this.centerY + Math.sin(a) * 28,
                  vx: Math.cos(a) * orbSpeed,
                  vy: Math.sin(a) * orbSpeed,
                  radius: 8,
                  damage: this.projectileDamage,
                  color: enraged ? '#fb7185' : theme.arcane.mid,
                });
              }
            } else {
              const baseAngle = Math.atan2(dy, dx);
              const offsets = enraged ? [-0.42, -0.21, 0, 0.21, 0.42] : [-0.26, 0, 0.26];
              const orbSpeed = enraged ? 310 : 265;
              for (const offset of offsets) {
                const a = baseAngle + offset;
                projectiles.push({
                  x: this.centerX + Math.cos(a) * 28,
                  y: this.centerY + Math.sin(a) * 28,
                  vx: Math.cos(a) * orbSpeed,
                  vy: Math.sin(a) * orbSpeed,
                  radius: 8,
                  damage: this.projectileDamage,
                  color: enraged ? '#fb7185' : theme.projectile,
                });
              }
            }
            this.actionState = 'patrol';
            this.aiTimer = enraged ? 1.15 : 1.6;
          }
        } else if (this.actionState === 'leap') {
          this.jumpTimer += dt;
          const progress = Math.min(1, this.jumpTimer / this.jumpDuration);
          this.jumpZ = Math.sin(progress * Math.PI) * 58;
          const leapSpeed = (enraged ? 260 : 205) * speedMult;
          this.vx = this.leapDirX * leapSpeed;
          this.vy = this.leapDirY * leapSpeed;

          if (progress >= 1) {
            this.jumpZ = 0;
            landedShockwave = true;
            const ringCount = enraged ? 10 : 6;
            const orbSpeed = enraged ? 255 : 210;
            for (let i = 0; i < ringCount; i++) {
              const a = (i * Math.PI * 2) / ringCount;
              projectiles.push({
                x: this.centerX + Math.cos(a) * 26,
                y: this.centerY + Math.sin(a) * 26,
                vx: Math.cos(a) * orbSpeed,
                vy: Math.sin(a) * orbSpeed,
                radius: 7,
                damage: this.projectileDamage,
                color: enraged ? '#f43f5e' : theme.projectileAlt,
              });
            }
            this.actionState = 'patrol';
            this.aiTimer = enraged ? 1.0 : 1.4;
            this.vx = 0;
            this.vy = 0;
          }
        }
        break;
      }

      case 'grinch_boss': {
        const enraged = this.hp <= this.maxHp * 0.5;
        this.aiTimer -= dt;
        if (this.actionState === 'patrol') {
          const speed = (enraged ? 116 : 88) * speedMult;
          this.vx = dirToPlayer.x * speed;
          this.vy = dirToPlayer.y * speed;
          if (Math.abs(dx) > 2) this.facing = dx >= 0 ? 1 : -1;

          if (this.aiTimer <= 0) {
            const pattern = this.bossPatternIndex % 3;
            this.bossPatternIndex += 1;
            if (pattern === 0) {
              this.bossAttackKind = 'spread';
              this.actionState = 'windup';
              this.aiTimer = enraged ? 0.34 : 0.48;
              this.vx = 0;
              this.vy = 0;
            } else if (pattern === 1) {
              this.leapDirX = dirToPlayer.x || this.facing;
              this.leapDirY = dirToPlayer.y;
              this.jumpTimer = 0;
              this.jumpDuration = enraged ? 0.5 : 0.6;
              this.actionState = 'leap';
            } else {
              this.bossAttackKind = 'ring';
              this.actionState = 'windup';
              this.aiTimer = enraged ? 0.38 : 0.54;
              this.vx = 0;
              this.vy = 0;
            }
          }
        } else if (this.actionState === 'windup') {
          this.vx = 0;
          this.vy = 0;
          if (Math.abs(dx) > 2) this.facing = dx >= 0 ? 1 : -1;
          if (this.aiTimer <= 0) {
            if (this.bossAttackKind === 'ring') {
              const count = enraged ? 12 : 8;
              const orbSpeed = enraged ? 280 : 235;
              for (let i = 0; i < count; i++) {
                const a = (i * Math.PI * 2) / count + this.animTime * 0.45;
                const isGift = i % 2 === 0;
                projectiles.push({
                  x: this.centerX + Math.cos(a) * 28,
                  y: this.centerY + Math.sin(a) * 28,
                  vx: Math.cos(a) * orbSpeed,
                  vy: Math.sin(a) * orbSpeed,
                  radius: 8,
                  damage: this.projectileDamage,
                  color: isGift ? (enraged ? '#ef4444' : theme.projectile) : '#22c55e',
                  shape: isGift ? 'gift_bomb' : 'orb',
                });
              }
            } else {
              const baseAngle = Math.atan2(dy, dx);
              const offsets = enraged ? [-0.44, -0.22, 0, 0.22, 0.44] : [-0.28, 0, 0.28];
              const orbSpeed = enraged ? 310 : 265;
              const festiveColors = ['#ef4444', '#22c55e', '#facc15'];
              for (let i = 0; i < offsets.length; i++) {
                const offset = offsets[i];
                const a = baseAngle + offset;
                projectiles.push({
                  x: this.centerX + Math.cos(a) * 28,
                  y: this.centerY + Math.sin(a) * 28,
                  vx: Math.cos(a) * orbSpeed,
                  vy: Math.sin(a) * orbSpeed,
                  radius: 9,
                  damage: this.projectileDamage,
                  color: offset === 0 ? theme.projectile : festiveColors[i % festiveColors.length],
                  shape: 'gift_bomb',
                });
              }
            }
            this.actionState = 'patrol';
            this.aiTimer = enraged ? 1.1 : 1.55;
          }
        } else if (this.actionState === 'leap') {
          this.jumpTimer += dt;
          const progress = Math.min(1, this.jumpTimer / this.jumpDuration);
          this.jumpZ = Math.sin(progress * Math.PI) * 60;
          const leapSpeed = (enraged ? 270 : 215) * speedMult;
          this.vx = this.leapDirX * leapSpeed;
          this.vy = this.leapDirY * leapSpeed;

          if (progress >= 1) {
            this.jumpZ = 0;
            landedShockwave = true;
            const ringCount = enraged ? 10 : 6;
            const orbSpeed = enraged ? 260 : 215;
            const burstColors = ['#ef4444', '#22c55e', theme.projectileAlt];
            for (let i = 0; i < ringCount; i++) {
              const a = (i * Math.PI * 2) / ringCount;
              projectiles.push({
                x: this.centerX + Math.cos(a) * 26,
                y: this.centerY + Math.sin(a) * 26,
                vx: Math.cos(a) * orbSpeed,
                vy: Math.sin(a) * orbSpeed,
                radius: 7.5,
                damage: this.projectileDamage,
                color: burstColors[i % burstColors.length],
                shape: 'orb',
              });
            }
            this.actionState = 'patrol';
            this.aiTimer = enraged ? 0.95 : 1.35;
            this.vx = 0;
            this.vy = 0;
          }
        }
        break;
      }

      case 'mech_boss': {
        const enraged = this.hp < this.maxHp * 0.5;
        this.aiTimer -= dt;
        if (this.actionState === 'patrol') {
          this.telegraphProgress = 0;
          const speed = (enraged ? 98 : 74) * speedMult;
          this.vx = dirToPlayer.x * speed;
          this.vy = dirToPlayer.y * speed;
          if (Math.abs(dx) > 2) this.facing = dx >= 0 ? 1 : -1;

          if (this.aiTimer <= 0) {
            const pattern = this.bossPatternIndex % 3;
            this.bossPatternIndex += 1;
            if (pattern === 0) {
              this.bossAttackKind = 'missiles';
              this.actionState = 'windup';
              this.aiTimer = enraged ? 0.36 : 0.5;
              this.telegraphProgress = 0;
              this.vx = 0;
              this.vy = 0;
            } else if (pattern === 1) {
              this.leapDirX = dirToPlayer.x || this.facing;
              this.leapDirY = dirToPlayer.y;
              this.jumpTimer = 0;
              this.jumpDuration = enraged ? 0.52 : 0.62;
              this.actionState = 'leap';
            } else {
              this.bossAttackKind = 'spiral';
              this.actionState = 'windup';
              this.aiTimer = enraged ? 0.38 : 0.52;
              this.telegraphProgress = 0;
              this.vx = 0;
              this.vy = 0;
            }
          }
        } else if (this.actionState === 'windup') {
          this.vx = 0;
          this.vy = 0;
          if (Math.abs(dx) > 2) this.facing = dx >= 0 ? 1 : -1;
          const windupDur =
            this.bossAttackKind === 'missiles'
              ? enraged ? 0.36 : 0.5
              : enraged ? 0.38 : 0.52;
          this.telegraphProgress = Math.min(1, 1 - Math.max(0, this.aiTimer) / windupDur);
          if (this.aiTimer <= 0) {
            if (this.bossAttackKind === 'missiles') {
              const baseAngle = Math.atan2(dy, dx);
              const perSide = enraged ? 4 : 3;
              const speed = enraged ? 305 : 260;
              const perpX = -Math.sin(baseAngle);
              const perpY = Math.cos(baseAngle);
              for (const side of [-1, 1] as const) {
                const podX = this.centerX + perpX * side * 28;
                const podY = this.centerY + perpY * side * 28 - 10;
                for (let i = 0; i < perSide; i++) {
                  const spread = (i - (perSide - 1) * 0.5) * 0.14 + side * 0.1;
                  const a = baseAngle + spread;
                  projectiles.push({
                    x: podX + Math.cos(a) * 10,
                    y: podY + Math.sin(a) * 10,
                    vx: Math.cos(a) * (speed + i * 12),
                    vy: Math.sin(a) * (speed + i * 12),
                    radius: 7.5,
                    damage: this.projectileDamage,
                    color: i % 2 === 0 ? '#f97316' : '#38bdf8',
                    shape: 'mech_missile',
                  });
                }
              }
              this.aiTimer = enraged ? 1.1 : 1.55;
            } else {
              const count = enraged ? 10 : 8;
              const baseSpeed = enraged ? 260 : 220;
              for (let i = 0; i < count; i++) {
                const a = (i * Math.PI * 2) / count + this.animTime * 0.65;
                const orbSpeed = baseSpeed + (i % 2) * 35;
                projectiles.push({
                  x: this.centerX + Math.cos(a) * 28,
                  y: this.centerY + Math.sin(a) * 28,
                  vx: Math.cos(a) * orbSpeed,
                  vy: Math.sin(a) * orbSpeed,
                  radius: 7.5,
                  damage: this.projectileDamage,
                  color: theme.projectile,
                  shape: 'orb',
                });
              }
              this.aiTimer = enraged ? 1.05 : 1.5;
            }
            this.telegraphProgress = 0;
            this.actionState = 'patrol';
          }
        } else if (this.actionState === 'leap') {
          this.jumpTimer += dt;
          const progress = Math.min(1, this.jumpTimer / this.jumpDuration);
          this.jumpZ = Math.sin(progress * Math.PI) * 68;
          const leapSpeed = (enraged ? 265 : 210) * speedMult;
          this.vx = this.leapDirX * leapSpeed;
          this.vy = this.leapDirY * leapSpeed;

          if (progress >= 1) {
            this.jumpZ = 0;
            landedShockwave = true;
            const ringCount = enraged ? 8 : 6;
            const orbSpeed = enraged ? 255 : 215;
            for (let i = 0; i < ringCount; i++) {
              const a = (i * Math.PI * 2) / ringCount;
              projectiles.push({
                x: this.centerX + Math.cos(a) * 28,
                y: this.centerY + Math.sin(a) * 28,
                vx: Math.cos(a) * orbSpeed,
                vy: Math.sin(a) * orbSpeed,
                radius: 7,
                damage: this.projectileDamage,
                color: i % 2 === 0 ? theme.projectile : '#38bdf8',
                shape: 'orb',
              });
            }
            this.actionState = 'patrol';
            this.aiTimer = enraged ? 1.0 : 1.4;
            this.vx = 0;
            this.vy = 0;
          }
        }
        break;
      }

      case 'frost_boss': {
        const enraged = this.hp < this.maxHp * 0.5;
        this.aiTimer -= dt;
        if (this.actionState === 'patrol') {
          this.telegraphProgress = 0;
          const speed = (enraged ? 114 : 88) * speedMult;
          this.vx = dirToPlayer.x * speed;
          this.vy = dirToPlayer.y * speed;
          if (Math.abs(dx) > 2) this.facing = dx >= 0 ? 1 : -1;

          if (this.aiTimer <= 0) {
            const pattern = this.bossPatternIndex % 3;
            this.bossPatternIndex += 1;
            if (pattern === 0) {
              this.bossAttackKind = 'shards';
              this.actionState = 'windup';
              this.aiTimer = enraged ? 0.32 : 0.46;
              this.telegraphProgress = 0;
              this.vx = 0;
              this.vy = 0;
            } else if (pattern === 1) {
              this.bossAttackKind = 'twin_rings';
              this.actionState = 'windup';
              this.aiTimer = enraged ? 0.36 : 0.5;
              this.telegraphProgress = 0;
              this.vx = 0;
              this.vy = 0;
            } else {
              this.bossAttackKind = 'glide_charge';
              this.chargeDirX = dirToPlayer.x || this.facing;
              this.chargeDirY = dirToPlayer.y;
              this.facing = this.chargeDirX >= 0 ? 1 : -1;
              this.actionState = 'windup';
              this.aiTimer = enraged ? 0.38 : 0.52;
              this.telegraphProgress = 0;
              this.vx = 0;
              this.vy = 0;
            }
          }
        } else if (this.actionState === 'windup') {
          this.vx = 0;
          this.vy = 0;
          if (this.bossAttackKind !== 'glide_charge' && Math.abs(dx) > 2) {
            this.facing = dx >= 0 ? 1 : -1;
          }
          const windupDur =
            this.bossAttackKind === 'shards'
              ? enraged ? 0.32 : 0.46
              : this.bossAttackKind === 'twin_rings'
                ? enraged ? 0.36 : 0.5
                : enraged ? 0.38 : 0.52;
          this.telegraphProgress = Math.min(1, 1 - Math.max(0, this.aiTimer) / windupDur);
          if (this.aiTimer <= 0) {
            if (this.bossAttackKind === 'shards') {
              const count = enraged ? 7 : 5;
              const baseAngle = Math.atan2(dy, dx);
              const step = enraged ? 0.16 : 0.2;
              const speed = enraged ? 320 : 275;
              for (let i = 0; i < count; i++) {
                const a = baseAngle + (i - (count - 1) * 0.5) * step;
                projectiles.push({
                  x: this.centerX + Math.cos(a) * 26,
                  y: this.centerY + Math.sin(a) * 26,
                  vx: Math.cos(a) * speed,
                  vy: Math.sin(a) * speed,
                  radius: 7,
                  damage: this.projectileDamage,
                  color: i % 2 === 0 ? '#38bdf8' : '#bae6fd',
                  shape: 'cryo_shard',
                });
              }
              this.actionState = 'patrol';
              this.aiTimer = enraged ? 1.05 : 1.5;
            } else if (this.bossAttackKind === 'twin_rings') {
              const ringCount = 8;
              const outerSpeed = enraged ? 280 : 240;
              const innerSpeed = enraged ? 225 : 185;
              const outerBase = this.animTime * 0.5;
              const innerBase = -this.animTime * 0.5 + Math.PI / ringCount;
              for (let i = 0; i < ringCount; i++) {
                const ao = outerBase + (i * Math.PI * 2) / ringCount;
                projectiles.push({
                  x: this.centerX + Math.cos(ao) * 28,
                  y: this.centerY + Math.sin(ao) * 28,
                  vx: Math.cos(ao) * outerSpeed,
                  vy: Math.sin(ao) * outerSpeed,
                  radius: 6.5,
                  damage: this.projectileDamage,
                  color: '#38bdf8',
                  shape: 'cryo_shard',
                });
                const ai = innerBase + (i * Math.PI * 2) / ringCount;
                projectiles.push({
                  x: this.centerX + Math.cos(ai) * 22,
                  y: this.centerY + Math.sin(ai) * 22,
                  vx: Math.cos(ai) * innerSpeed,
                  vy: Math.sin(ai) * innerSpeed,
                  radius: 6.5,
                  damage: this.projectileDamage,
                  color: theme.projectile,
                  shape: 'orb',
                });
              }
              this.actionState = 'patrol';
              this.aiTimer = enraged ? 1.15 : 1.6;
            } else {
              this.actionState = 'charge';
              this.aiTimer = enraged ? 0.62 : 0.58;
              this.vx = this.chargeDirX * (enraged ? 360 : 300) * speedMult;
              this.vy = this.chargeDirY * (enraged ? 360 : 300) * speedMult;
            }
            this.telegraphProgress = 0;
          }
        } else if (this.actionState === 'charge') {
          this.vx = this.chargeDirX * (enraged ? 360 : 300) * speedMult;
          this.vy = this.chargeDirY * (enraged ? 360 : 300) * speedMult;
          if (this.aiTimer <= 0) {
            this.actionState = 'patrol';
            this.aiTimer = enraged ? 1.0 : 1.45;
            this.vx = 0;
            this.vy = 0;
          }
        }
        break;
      }

      case 'magma_boss': {
        const enraged = this.hp < this.maxHp * 0.5;
        this.aiTimer -= dt;
        if (this.actionState === 'patrol') {
          this.telegraphProgress = 0;
          const speed = (enraged ? 96 : 72) * speedMult;
          this.vx = dirToPlayer.x * speed;
          this.vy = dirToPlayer.y * speed;
          if (Math.abs(dx) > 2) this.facing = dx >= 0 ? 1 : -1;

          if (this.aiTimer <= 0) {
            const pattern = this.bossPatternIndex % 3;
            this.bossPatternIndex += 1;
            if (pattern === 0) {
              this.bossAttackKind = 'fireball';
              this.actionState = 'windup';
              this.aiTimer = enraged ? 0.36 : 0.5;
              this.telegraphProgress = 0;
              this.vx = 0;
              this.vy = 0;
            } else if (pattern === 1) {
              this.bossAttackKind = 'bull_charge';
              this.chargeDirX = dirToPlayer.x || this.facing;
              this.chargeDirY = dirToPlayer.y;
              this.facing = this.chargeDirX >= 0 ? 1 : -1;
              this.actionState = 'windup';
              this.aiTimer = enraged ? 0.44 : 0.6;
              this.telegraphProgress = 0;
              this.vx = 0;
              this.vy = 0;
            } else {
              this.bossAttackKind = 'lava_ring';
              this.actionState = 'windup';
              this.aiTimer = enraged ? 0.38 : 0.52;
              this.telegraphProgress = 0;
              this.vx = 0;
              this.vy = 0;
            }
          }
        } else if (this.actionState === 'windup') {
          this.vx = 0;
          this.vy = 0;
          if (this.bossAttackKind !== 'bull_charge' && Math.abs(dx) > 2) {
            this.facing = dx >= 0 ? 1 : -1;
          }
          const windupDur =
            this.bossAttackKind === 'fireball'
              ? enraged ? 0.36 : 0.5
              : this.bossAttackKind === 'bull_charge'
                ? enraged ? 0.44 : 0.6
                : enraged ? 0.38 : 0.52;
          this.telegraphProgress = Math.min(1, 1 - Math.max(0, this.aiTimer) / windupDur);
          if (this.aiTimer <= 0) {
            if (this.bossAttackKind === 'fireball') {
              const baseAngle = Math.atan2(dy, dx);
              const offsets = enraged ? [-0.46, -0.23, 0, 0.23, 0.46] : [-0.28, 0, 0.28];
              const speed = enraged ? 285 : 240;
              const radius = enraged ? 10 : 9;
              for (const offset of offsets) {
                const a = baseAngle + offset;
                projectiles.push({
                  x: this.centerX + Math.cos(a) * 30,
                  y: this.centerY + Math.sin(a) * 30,
                  vx: Math.cos(a) * speed,
                  vy: Math.sin(a) * speed,
                  radius,
                  damage: this.projectileDamage,
                  color: '#f97316',
                  shape: 'orb',
                });
              }
              this.actionState = 'patrol';
              this.aiTimer = enraged ? 1.05 : 1.5;
            } else if (this.bossAttackKind === 'lava_ring') {
              const count = enraged ? 12 : 8;
              const speed = enraged ? 265 : 225;
              for (let i = 0; i < count; i++) {
                const a = (i * Math.PI * 2) / count + this.animTime * 0.35;
                projectiles.push({
                  x: this.centerX + Math.cos(a) * 30,
                  y: this.centerY + Math.sin(a) * 30,
                  vx: Math.cos(a) * speed,
                  vy: Math.sin(a) * speed,
                  radius: 8.5,
                  damage: this.projectileDamage,
                  color: i % 2 === 0 ? '#fb923c' : theme.projectile,
                  shape: 'orb',
                });
              }
              this.actionState = 'patrol';
              this.aiTimer = enraged ? 1.1 : 1.55;
            } else {
              this.actionState = 'charge';
              this.aiTimer = enraged ? 0.68 : 0.62;
              this.vx = this.chargeDirX * (enraged ? 355 : 295) * speedMult;
              this.vy = this.chargeDirY * (enraged ? 355 : 295) * speedMult;
            }
            this.telegraphProgress = 0;
          }
        } else if (this.actionState === 'charge') {
          this.vx = this.chargeDirX * (enraged ? 355 : 295) * speedMult;
          this.vy = this.chargeDirY * (enraged ? 355 : 295) * speedMult;
          if (this.aiTimer <= 0) {
            landedShockwave = true;
            const count = enraged ? 8 : 5;
            const speed = enraged ? 240 : 200;
            for (let i = 0; i < count; i++) {
              const a = (i * Math.PI * 2) / count;
              projectiles.push({
                x: this.centerX + Math.cos(a) * 28,
                y: this.centerY + Math.sin(a) * 28,
                vx: Math.cos(a) * speed,
                vy: Math.sin(a) * speed,
                radius: 7.5,
                damage: this.projectileDamage,
                color: i % 2 === 0 ? '#f97316' : theme.projectile,
                shape: 'orb',
              });
            }
            this.actionState = 'patrol';
            this.aiTimer = enraged ? 1.0 : 1.45;
            this.vx = 0;
            this.vy = 0;
          }
        }
        break;
      }

      case 'void_boss': {
        const enraged = this.hp < this.maxHp * 0.5;
        this.jumpZ = 10 + Math.sin(this.animTime * (enraged ? 5.8 : 3.8) + this.id) * 4;
        this.aiTimer -= dt;
        if (this.actionState === 'patrol') {
          this.telegraphProgress = 0;
          const speed = (enraged ? 104 : 80) * speedMult;
          this.vx = dirToPlayer.x * speed;
          this.vy = dirToPlayer.y * speed;
          if (Math.abs(dx) > 2) this.facing = dx >= 0 ? 1 : -1;

          if (this.aiTimer <= 0) {
            const pattern = this.bossPatternIndex % 3;
            this.bossPatternIndex += 1;
            if (pattern === 0) {
              this.bossAttackKind = 'blink_ring';
              this.aiTimer = enraged ? 0.3 : 0.44;
            } else if (pattern === 1) {
              this.bossAttackKind = 'cosmic_spiral';
              this.aiTimer = enraged ? 0.34 : 0.48;
            } else {
              this.bossAttackKind = 'cross_barrage';
              this.aiTimer = enraged ? 0.36 : 0.5;
            }
            this.actionState = 'windup';
            this.telegraphProgress = 0;
            this.vx = 0;
            this.vy = 0;
          }
        } else if (this.actionState === 'windup') {
          this.vx = 0;
          this.vy = 0;
          if (Math.abs(dx) > 2) this.facing = dx >= 0 ? 1 : -1;
          const windupDur =
            this.bossAttackKind === 'blink_ring'
              ? enraged ? 0.3 : 0.44
              : this.bossAttackKind === 'cosmic_spiral'
                ? enraged ? 0.34 : 0.48
                : enraged ? 0.36 : 0.5;
          this.telegraphProgress = Math.min(1, 1 - Math.max(0, this.aiTimer) / windupDur);
          if (this.aiTimer <= 0) {
            if (this.bossAttackKind === 'blink_ring') {
              const blinkPos = findWalkableSpawnAround(level, playerCx, playerCy, 120, 210);
              this.x = blinkPos.x - this.w * 0.5;
              this.y = blinkPos.y - this.h * 0.5;
              const arrivalAim = normalize(playerCx - this.centerX, playerCy - this.centerY);
              if (Math.hypot(playerCx - this.centerX, playerCy - this.centerY) > 1) {
                this.aimDirX = arrivalAim.x;
                this.aimDirY = arrivalAim.y;
                this.facing = arrivalAim.x >= 0 ? 1 : -1;
              }
              const count = enraged ? 8 : 6;
              const speed = enraged ? 265 : 220;
              for (let i = 0; i < count; i++) {
                const a = (i * Math.PI * 2) / count;
                projectiles.push({
                  x: this.centerX + Math.cos(a) * 28,
                  y: this.centerY + Math.sin(a) * 28,
                  vx: Math.cos(a) * speed,
                  vy: Math.sin(a) * speed,
                  radius: 7.5,
                  damage: this.projectileDamage,
                  color: i % 2 === 0 ? '#c084fc' : theme.projectile,
                  shape: 'orb',
                });
              }
              this.aiTimer = enraged ? 1.05 : 1.5;
            } else if (this.bossAttackKind === 'cosmic_spiral') {
              const count = enraged ? 10 : 8;
              const fastSpeed = enraged ? 265 : 225;
              const slowSpeed = enraged ? 205 : 170;
              for (let i = 0; i < count; i++) {
                const staggered = i % 2 === 1;
                const a = (i * Math.PI * 2) / count + this.animTime * 0.55 + (staggered ? 0.14 : 0);
                const speed = staggered ? slowSpeed : fastSpeed;
                projectiles.push({
                  x: this.centerX + Math.cos(a) * 26,
                  y: this.centerY + Math.sin(a) * 26,
                  vx: Math.cos(a) * speed,
                  vy: Math.sin(a) * speed,
                  radius: 7,
                  damage: this.projectileDamage,
                  color: staggered ? '#c084fc' : theme.projectile,
                  shape: 'orb',
                });
              }
              this.aiTimer = enraged ? 1.05 : 1.5;
            } else {
              const baseAngle = Math.atan2(dy, dx);
              const layers = enraged ? 2 : 1;
              for (let layer = 0; layer < layers; layer++) {
                const cardinalSpeed = (enraged ? 295 : 250) - layer * 50;
                const diagonalSpeed = (enraged ? 245 : 205) - layer * 40;
                for (let i = 0; i < 4; i++) {
                  const ca = baseAngle + i * (Math.PI * 0.5);
                  projectiles.push({
                    x: this.centerX + Math.cos(ca) * (28 + layer * 10),
                    y: this.centerY + Math.sin(ca) * (28 + layer * 10),
                    vx: Math.cos(ca) * cardinalSpeed,
                    vy: Math.sin(ca) * cardinalSpeed,
                    radius: 7.5,
                    damage: this.projectileDamage,
                    color: theme.projectile,
                    shape: 'orb',
                  });
                  const da = baseAngle + Math.PI * 0.25 + i * (Math.PI * 0.5);
                  projectiles.push({
                    x: this.centerX + Math.cos(da) * (26 + layer * 10),
                    y: this.centerY + Math.sin(da) * (26 + layer * 10),
                    vx: Math.cos(da) * diagonalSpeed,
                    vy: Math.sin(da) * diagonalSpeed,
                    radius: 6.5,
                    damage: this.projectileDamage,
                    color: '#c084fc',
                    shape: 'orb',
                  });
                }
              }
              this.aiTimer = enraged ? 1.15 : 1.6;
            }
            this.telegraphProgress = 0;
            this.actionState = 'patrol';
          }
        }
        break;
      }
    }

    if (!this.dead) {
      const move = moveAndCollideTopDown(this, level, dt);
      moveHitWall = move.hitX || move.hitY;

      if (
        (this.kind === 'charger' ||
          this.kind === 'phantom' ||
          this.kind === 'frost_boss' ||
          this.kind === 'magma_boss') &&
        this.actionState === 'charge' &&
        moveHitWall
      ) {
        if (this.kind === 'magma_boss') {
          const enraged = this.hp < this.maxHp * 0.5;
          landedShockwave = true;
          const count = enraged ? 8 : 5;
          const speed = enraged ? 240 : 200;
          for (let i = 0; i < count; i++) {
            const a = (i * Math.PI * 2) / count;
            projectiles.push({
              x: this.centerX + Math.cos(a) * 28,
              y: this.centerY + Math.sin(a) * 28,
              vx: Math.cos(a) * speed,
              vy: Math.sin(a) * speed,
              radius: 7.5,
              damage: this.projectileDamage,
              color: i % 2 === 0 ? '#f97316' : theme.projectile,
              shape: 'orb',
            });
          }
        }
        this.actionState = 'patrol';
        this.aiTimer =
          this.kind === 'phantom'
            ? 1.45
            : this.kind === 'magma_boss'
              ? 1.15
              : 1.1;
        this.vx = 0;
        this.vy = 0;
      }
    }

    return { projectiles, landedShockwave };
  }

  render(ctx: CanvasRenderingContext2D): void {
    if (this.dead || !Number.isFinite(this.x) || !Number.isFinite(this.y)) return;
    const theme = this.getBiomeTheme();
    const [tr, tg, tb] = theme.telegraphRgb;
    const flash = this.hurtFlashTimer > 0;
    const cx = this.centerX;
    const bottomY = this.y + this.h;

    this.renderGroundShadow(ctx, cx, bottomY);

    // Charger telegraph aim line
    if (this.kind === 'charger' && this.actionState === 'windup') {
      ctx.save();
      const pulse = 0.55 + Math.sin(this.animTime * 28) * 0.35;
      ctx.strokeStyle = `rgba(${tr}, ${tg}, ${tb}, ${pulse.toFixed(3)})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(this.centerX, this.centerY);
      ctx.lineTo(this.centerX + this.chargeDirX * 220, this.centerY + this.chargeDirY * 220);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Bulwark pulsing expanding slam warning ring
    if (this.kind === 'bulwark' && this.actionState === 'windup') {
      ctx.save();
      const prog = this.telegraphProgress;
      const ringR = 24 + prog * 86;
      const pulse = 0.45 + Math.sin(this.animTime * 22) * 0.25;
      ctx.strokeStyle = `rgba(${tr}, ${tg}, ${tb}, ${Math.min(0.95, pulse + prog * 0.35).toFixed(3)})`;
      ctx.fillStyle = `rgba(${tr}, ${tg}, ${tb}, ${(0.08 + prog * 0.14).toFixed(3)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(cx, bottomY - 4, ringR, ringR * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = `rgba(${tr}, ${tg}, ${tb}, 0.55)`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.ellipse(cx, bottomY - 4, 110, 57, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Bomber armed detonation danger ring (radius 84)
    if (this.kind === 'bomber' && this.actionState === 'windup') {
      ctx.save();
      const prog = this.telegraphProgress;
      const pulse = 0.5 + Math.sin(this.animTime * (20 + prog * 24)) * 0.35;
      ctx.fillStyle = `rgba(${tr}, ${tg}, ${tb}, ${(0.1 + prog * 0.2).toFixed(3)})`;
      ctx.strokeStyle = `rgba(${tr}, ${tg}, ${tb}, ${Math.min(0.98, 0.55 + pulse * 0.4).toFixed(3)})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(this.centerX, this.centerY, 84, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 255, 255, ${(0.35 + prog * 0.45).toFixed(3)})`;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(this.centerX, this.centerY, 20 + prog * 64, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Phantom dashed lunge aim line
    if (this.kind === 'phantom' && this.actionState === 'windup') {
      ctx.save();
      const pulse = 0.6 + Math.sin(this.animTime * 34) * 0.3;
      ctx.strokeStyle = `rgba(${tr}, ${tg}, ${tb}, ${pulse.toFixed(3)})`;
      ctx.lineWidth = 2.6;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(this.centerX, this.centerY);
      ctx.lineTo(this.centerX + this.chargeDirX * 190, this.centerY + this.chargeDirY * 190);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Boss glide/bull-charge telegraph aim line
    if (
      ((this.kind === 'frost_boss' && this.bossAttackKind === 'glide_charge') ||
        (this.kind === 'magma_boss' && this.bossAttackKind === 'bull_charge')) &&
      this.actionState === 'windup'
    ) {
      ctx.save();
      const pulse = 0.6 + Math.sin(this.animTime * 30) * 0.3;
      ctx.strokeStyle =
        this.kind === 'frost_boss'
          ? `rgba(56, 189, 248, ${pulse.toFixed(3)})`
          : `rgba(249, 115, 22, ${pulse.toFixed(3)})`;
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.moveTo(this.centerX, this.centerY);
      ctx.lineTo(this.centerX + this.chargeDirX * 260, this.centerY + this.chargeDirY * 260);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(cx, bottomY - this.jumpZ);
    ctx.scale(this.facing, 1);

    if (this.kind === 'crawler') {
      this.renderCrawler(ctx, flash, theme);
    } else if (this.kind === 'jumper') {
      this.renderJumper(ctx, flash, theme);
    } else if (this.kind === 'spitter') {
      this.renderSpitter(ctx, flash, theme);
    } else if (this.kind === 'charger') {
      this.renderCharger(ctx, flash, theme);
    } else if (this.kind === 'boss') {
      this.renderBoss(ctx, flash, theme);
    } else if (this.kind === 'grinch_boss') {
      this.renderGrinchBoss(ctx, flash, theme);
    } else if (this.kind === 'mech_boss') {
      this.renderMechBoss(ctx, flash, theme);
    } else if (this.kind === 'frost_boss') {
      this.renderFrostBoss(ctx, flash, theme);
    } else if (this.kind === 'magma_boss') {
      this.renderMagmaBoss(ctx, flash, theme);
    } else if (this.kind === 'void_boss') {
      this.renderVoidBoss(ctx, flash, theme);
    } else if (this.kind === 'orbiter') {
      this.renderOrbiter(ctx, flash, theme);
    } else if (this.kind === 'bulwark') {
      this.renderBulwark(ctx, flash, theme);
    } else if (this.kind === 'bomber') {
      this.renderBomber(ctx, flash, theme);
    } else if (this.kind === 'phantom') {
      this.renderPhantom(ctx, flash, theme);
    }

    ctx.restore();

    this.renderStatusEffects(ctx, cx, bottomY - this.jumpZ);

    // Small health bar for damaged non-boss enemies
    const isDamaged = this.hp < this.maxHp;
    if (!isBossEnemyKind(this.kind) && isDamaged) {
      const barW = this.w + 4;
      const bx = this.x - 2;
      const by = this.y - this.jumpZ - 20;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
      ctx.fillRect(bx, by, barW, 5);
      ctx.fillStyle = this.corroded ? '#4ade80' : '#ef4444';
      ctx.fillRect(bx + 1, by + 1, (barW - 2) * (this.hp / this.maxHp), 3);
    }

    // Compact level badge above non-boss enemies
    if (!isBossEnemyKind(this.kind) && typeof ctx.fillText === 'function') {
      const label = `Nv.${this.enemyLevel}`;
      const badgeY = this.y - this.jumpZ - (isDamaged ? 29 : 21);
      const badgeH = 12;
      ctx.save();
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const measuredW =
        typeof ctx.measureText === 'function'
          ? ctx.measureText(label).width
          : label.length * 5.6;
      const badgeW = Math.ceil(measuredW) + 8;
      const badgeX = cx - badgeW * 0.5;
      const badgeTop = badgeY - badgeH * 0.5;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
      ctx.beginPath();
      roundRectPath(ctx, badgeX, badgeTop, badgeW, badgeH, 3);
      ctx.fill();

      ctx.strokeStyle =
        this.enemyLevel >= 6
          ? 'rgba(248, 113, 113, 0.85)'
          : this.enemyLevel >= 4
            ? 'rgba(251, 191, 36, 0.85)'
            : 'rgba(148, 163, 184, 0.72)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle =
        this.enemyLevel >= 6
          ? '#fecaca'
          : this.enemyLevel >= 4
            ? '#fef08a'
            : '#f8fafc';
      ctx.fillText(label, cx, badgeY + 0.5);
      ctx.restore();
    }
  }

  private renderStatusEffects(
    ctx: CanvasRenderingContext2D,
    cx: number,
    bodyBottomY: number,
  ): void {
    const bodyCenterY = bodyBottomY - this.h * 0.5;

    if (this.corroded) {
      ctx.save();
      for (let i = 0; i < 3; i++) {
        const t = (this.animTime * 1.4 + i * 0.33) % 1;
        const bx = cx + Math.sin(this.animTime * 3 + i * 2.1) * (this.w * 0.38);
        const by = bodyBottomY - 4 - t * (this.h + 8);
        ctx.fillStyle = `rgba(74, 222, 128, ${(0.85 * (1 - t * 0.5)).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(bx, by, 2.2 + (i % 2), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (this.burning) {
      ctx.save();
      for (let i = 0; i < 4; i++) {
        const t = (this.animTime * 2.1 + i * 0.25) % 1;
        const fx = cx + Math.cos(this.animTime * 5 + i * 1.7) * (this.w * 0.34);
        const fy = bodyBottomY - 6 - t * (this.h + 10);
        ctx.fillStyle = i % 2 === 0 ? '#fb923c' : '#fde047';
        ctx.globalAlpha = Math.max(0, 1 - t * 0.8);
        ctx.beginPath();
        ctx.arc(fx, fy, 2.8 * (1 - t * 0.45), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (this.chilled && !this.frozen) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(cx, bodyBottomY - 2, this.w * 0.52, 5, 0, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < Math.max(1, this.chillStacks); i++) {
        const angle = this.animTime * 3 + (i * Math.PI * 2) / Math.max(1, this.chillStacks);
        const sx = cx + Math.cos(angle) * (this.w * 0.45);
        const sy = bodyCenterY + Math.sin(angle) * (this.h * 0.32);
        ctx.fillStyle = '#bae6fd';
        ctx.beginPath();
        ctx.arc(sx, sy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (this.frozen) {
      const padX = 5;
      const padY = 5;
      const rx = cx - this.w * 0.5 - padX;
      const ry = bodyBottomY - this.h - padY;
      const rw = this.w + padX * 2;
      const rh = this.h + padY + 2;

      ctx.save();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.34)';
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.92)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(rx + 4, ry);
      ctx.lineTo(rx + rw - 5, ry + 2);
      ctx.lineTo(rx + rw, ry + rh - 4);
      ctx.lineTo(rx + rw - 3, ry + rh);
      ctx.lineTo(rx + 2, ry + rh);
      ctx.lineTo(rx, ry + 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Diagonal ice sheen
      ctx.fillStyle = 'rgba(224, 242, 254, 0.45)';
      ctx.beginPath();
      ctx.moveTo(rx + 6, ry + 2);
      ctx.lineTo(rx + 14, ry + 2);
      ctx.lineTo(rx + 6, ry + rh - 6);
      ctx.lineTo(rx + 2, ry + rh - 10);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    if (this.staggerTimer > 0) {
      ctx.save();
      const orbitCenterY = bodyBottomY - this.h - 10;
      const orbitRx = Math.max(12, this.w * 0.45);
      const orbitRy = 4.5;
      const starCount = 3;
      for (let i = 0; i < starCount; i++) {
        const angle = this.animTime * 5.2 + (i * Math.PI * 2) / starCount;
        const sx = cx + Math.cos(angle) * orbitRx;
        const sy = orbitCenterY + Math.sin(angle) * orbitRy;
        const outerR = 4.2;
        const innerR = 1.7;
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#b45309';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        for (let p = 0; p < 8; p++) {
          const r = p % 2 === 0 ? outerR : innerR;
          const a = (p * Math.PI) / 4;
          const px = sx + Math.cos(a) * r;
          const py = sy + Math.sin(a) * r;
          if (p === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private renderGroundShadow(ctx: CanvasRenderingContext2D, cx: number, bottomY: number): void {
    ctx.save();
    const isBoss = isBossEnemyKind(this.kind);
    const baseRy = isBoss ? 8 : this.kind === 'bulwark' ? 6.4 : 4.2;
    const widthScale = this.kind === 'phantom' ? 0.4 : 0.52;
    if (this.jumpZ <= 1) {
      const rx = this.w * widthScale;
      ctx.fillStyle = this.kind === 'phantom' ? 'rgba(2, 6, 23, 0.2)' : 'rgba(2, 6, 23, 0.32)';
      ctx.beginPath();
      ctx.ellipse(cx, bottomY - 0.5, rx, baseRy, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const airFactor = Math.max(0.35, 1 - this.jumpZ / 95);
      const rx = this.w * 0.42 * airFactor;
      const ry = (isBoss ? 6 : 3.2) * airFactor;
      ctx.fillStyle = `rgba(2, 6, 23, ${(0.24 * airFactor).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(cx, bottomY + 1.5, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private renderCrawler(
    ctx: CanvasRenderingContext2D,
    flash: boolean,
    theme: EnemyBiomeTheme,
  ): void {
    const bob = Math.sin(this.animTime * 11) * 1.1;
    const scuttle = this.animTime * 18;

    // Dark underbelly
    ctx.fillStyle = flash ? theme.accent.highlight : theme.outline.primary;
    ctx.beginPath();
    ctx.ellipse(0, -4.5 + bob * 0.3, 12.5, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // 4 animated jointed chitin legs
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const legBases = [-10, -4, 3, 9];
    for (let i = 0; i < legBases.length; i++) {
      const phase = scuttle + i * 1.6;
      const stride = Math.sin(phase) * 2.4;
      const lift = Math.max(0, Math.cos(phase)) * 1.9;
      const bx = legBases[i];
      ctx.strokeStyle = flash ? theme.accent.rim : theme.primary.dark;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(bx, -5.5);
      ctx.lineTo(bx + stride * 0.55 - 1, -3.2 - lift * 0.6);
      ctx.lineTo(bx + stride, -lift);
      ctx.stroke();

      ctx.strokeStyle = flash ? '#ffffff' : theme.primary.mid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(bx, -5.5);
      ctx.lineTo(bx + stride * 0.55 - 1, -3.2 - lift * 0.6);
      ctx.stroke();
    }

    // Animated mandibles/pincers
    const snap = Math.sin(this.animTime * 10) * 1.2;
    ctx.strokeStyle = flash ? '#ffffff' : theme.accent.highlight;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(11, -6 + bob * 0.4);
    ctx.quadraticCurveTo(16.5, -5.2 + snap, 15.2, -2.5 + snap * 0.5);
    ctx.moveTo(10.2, -7.8 + bob * 0.4);
    ctx.quadraticCurveTo(17, -9 - snap * 0.7, 16, -6 - snap * 0.5);
    ctx.stroke();

    // Segmented glossy biome beetle-slime shell
    const shellGrad = ctx.createLinearGradient(-4, -23 + bob, 4, -4);
    if (flash) {
      shellGrad.addColorStop(0, '#ffffff');
      shellGrad.addColorStop(1, theme.accent.highlight);
    } else {
      shellGrad.addColorStop(0, theme.primary.light);
      shellGrad.addColorStop(0.26, theme.primary.mid);
      shellGrad.addColorStop(0.68, theme.primary.dark);
      shellGrad.addColorStop(1, theme.primary.deep);
    }

    ctx.fillStyle = shellGrad;
    ctx.beginPath();
    ctx.moveTo(-14.2, -6.5 + bob * 0.3);
    ctx.bezierCurveTo(-14.8, -19.5 + bob, -5.5, -24 + bob, 2, -22.2 + bob);
    ctx.bezierCurveTo(10.2, -20.5 + bob, 14.5, -14.2 + bob, 13.8, -6.5 + bob * 0.3);
    ctx.closePath();
    ctx.fill();

    // Dark carapace segment seams & biome rims
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-14.2, -6.5 + bob * 0.3);
    ctx.bezierCurveTo(-14.8, -19.5 + bob, -5.5, -24 + bob, 2, -22.2 + bob);
    ctx.bezierCurveTo(10.2, -20.5 + bob, 14.5, -14.2 + bob, 13.8, -6.5 + bob * 0.3);
    ctx.closePath();
    ctx.clip();

    const seams = [-5.5, 2.5];
    for (const sx of seams) {
      ctx.strokeStyle = flash ? theme.accent.rim : theme.outline.primary;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sx - 2, -24 + bob);
      ctx.quadraticCurveTo(sx + 2.5, -14 + bob, sx - 1, -5);
      ctx.stroke();

      ctx.strokeStyle = flash ? '#ffffff' : hexToRgba(theme.accent.rim, 0.45);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(sx - 0.6, -24 + bob);
      ctx.quadraticCurveTo(sx + 3.8, -14 + bob, sx + 0.4, -5);
      ctx.stroke();
    }

    // Organic dark spots
    ctx.fillStyle = flash ? theme.accent.highlight : hexToRgba(theme.primary.deep, 0.55);
    ctx.beginPath();
    ctx.ellipse(-9.5, -13 + bob * 0.7, 2.8, 2.1, -0.3, 0, Math.PI * 2);
    ctx.ellipse(-1.2, -16.5 + bob * 0.8, 2.5, 1.8, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Shell outline
    ctx.strokeStyle = flash ? '#ffffff' : theme.outline.primary;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-14.2, -6.5 + bob * 0.3);
    ctx.bezierCurveTo(-14.8, -19.5 + bob, -5.5, -24 + bob, 2, -22.2 + bob);
    ctx.bezierCurveTo(10.2, -20.5 + bob, 14.5, -14.2 + bob, 13.8, -6.5 + bob * 0.3);
    ctx.closePath();
    ctx.stroke();

    // Glossy specular crescent & rim light
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.beginPath();
    ctx.ellipse(-3, -18.5 + bob, 5.5, 2, -0.25, 0, Math.PI * 2);
    ctx.fill();

    // Glowing eye under head plate
    ctx.fillStyle = theme.eye.socket;
    ctx.beginPath();
    ctx.ellipse(9.2, -11.5 + bob * 0.5, 3.6, 2.8, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = theme.eye.core;
    ctx.beginPath();
    ctx.ellipse(9.8, -11.4 + bob * 0.5, 2.3, 1.8, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(10.4, -12.1 + bob * 0.5, 0.8, 0, Math.PI * 2);
    ctx.fill();

    // Twitching antennae with glowing bulbs
    const tw1 = Math.sin(this.animTime * 14) * 2.1;
    const tw2 = Math.cos(this.animTime * 11 + 0.8) * 1.9;
    ctx.strokeStyle = flash ? '#ffffff' : theme.primary.dark;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(8, -18 + bob);
    ctx.quadraticCurveTo(13, -24 + bob + tw1, 17, -23.5 + bob + tw1);
    ctx.moveTo(5.5, -19.5 + bob);
    ctx.quadraticCurveTo(9, -27 + bob + tw2, 13.5, -27.5 + bob + tw2);
    ctx.stroke();

    ctx.fillStyle = theme.glow.bright;
    ctx.beginPath();
    ctx.arc(17, -23.5 + bob + tw1, 1.8, 0, Math.PI * 2);
    ctx.arc(13.5, -27.5 + bob + tw2, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Festive Santa hat perched atop crawler shell
    drawSantaHat(ctx, {
      x: 0.5,
      y: -20.8 + bob,
      width: 20,
      height: 14,
      tilt: -0.14,
      droop: Math.sin(this.animTime * 11) * 2,
      flash,
    });
  }

  private renderJumper(
    ctx: CanvasRenderingContext2D,
    flash: boolean,
    theme: EnemyBiomeTheme,
  ): void {
    const airborne = this.jumpZ > 4;
    const bob = airborne ? 0 : Math.sin(this.animTime * 6.5) * 1.8;
    const sacPuff = airborne ? 1.5 : 1 + Math.sin(this.animTime * 5.2) * 1.8;

    // Hind webbed legs
    ctx.fillStyle = flash ? theme.accent.highlight : theme.secondary.dark;
    ctx.strokeStyle = flash ? '#ffffff' : theme.outline.secondary;
    ctx.lineWidth = 1.2;
    ctx.lineJoin = 'round';
    if (airborne) {
      ctx.beginPath();
      ctx.moveTo(-7, -9);
      ctx.lineTo(-17, -2);
      ctx.lineTo(-22, 5);
      ctx.lineTo(-15, 3);
      ctx.lineTo(-11, -3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(8, -8);
      ctx.lineTo(15, -3);
      ctx.lineTo(12.5, -1);
      ctx.lineTo(6.5, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(-8.5, -8.5 + bob * 0.5, 7, 6.2, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-14, -1.5);
      ctx.lineTo(-5, -1.5);
      ctx.lineTo(-4, 0.2);
      ctx.lineTo(-16, 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Puffing throat sac under chin
    const sacGrad = ctx.createRadialGradient(8.5, -9.5 + bob, 1, 8.5, -9.5 + bob, 6.5);
    if (flash) {
      sacGrad.addColorStop(0, '#ffffff');
      sacGrad.addColorStop(1, theme.accent.highlight);
    } else {
      sacGrad.addColorStop(0, theme.arcane.light);
      sacGrad.addColorStop(0.65, theme.secondary.light);
      sacGrad.addColorStop(1, theme.secondary.mid);
    }
    ctx.fillStyle = sacGrad;
    ctx.beginPath();
    ctx.ellipse(8.2, -8.5 + bob * 0.8, 5.2 + sacPuff * 0.85, 4 + sacPuff * 0.65, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = flash ? '#ffffff' : theme.outline.secondary;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Plump biome slime frog body
    const bodyGrad = ctx.createLinearGradient(-4, -24 + bob, 4, -2);
    if (flash) {
      bodyGrad.addColorStop(0, '#ffffff');
      bodyGrad.addColorStop(1, theme.secondary.light);
    } else {
      bodyGrad.addColorStop(0, theme.secondary.light);
      bodyGrad.addColorStop(0.32, theme.secondary.mid);
      bodyGrad.addColorStop(0.75, theme.secondary.dark);
      bodyGrad.addColorStop(1, theme.secondary.deep);
    }

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-13.5, -7 + bob * 0.6);
    ctx.bezierCurveTo(-14.5, -20 + bob, -4, -24.5 + bob, 5, -22 + bob);
    ctx.bezierCurveTo(13, -19.5 + bob, 14.5, -12 + bob, 12.5, -6 + bob * 0.5);
    ctx.quadraticCurveTo(0, -2 + bob * 0.2, -13.5, -7 + bob * 0.6);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = flash ? '#ffffff' : theme.outline.secondary;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    // Grounded forelegs tucked cleanly in front
    if (!airborne) {
      ctx.fillStyle = flash ? theme.accent.highlight : theme.secondary.mid;
      ctx.beginPath();
      roundRectPath(ctx, 4, -5.5, 4.5, 5.8, 2);
      ctx.fill();
      ctx.stroke();
    }

    // Dorsal spots
    ctx.fillStyle = flash ? theme.secondary.light : theme.secondary.deep;
    ctx.beginPath();
    ctx.ellipse(-7, -15 + bob * 0.8, 2.8, 1.9, -0.35, 0, Math.PI * 2);
    ctx.ellipse(-1, -18.5 + bob * 0.9, 2.2, 1.6, 0.2, 0, Math.PI * 2);
    ctx.ellipse(-3, -11.5 + bob * 0.7, 1.8, 1.3, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = flash ? '#ffffff' : theme.glow.soft;
    ctx.beginPath();
    ctx.arc(-6.6, -15.4 + bob * 0.8, 0.75, 0, Math.PI * 2);
    ctx.arc(-0.8, -18.8 + bob * 0.9, 0.65, 0, Math.PI * 2);
    ctx.fill();

    // Mouth line
    ctx.strokeStyle = theme.outline.secondary;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(4.5, -11.5 + bob * 0.8);
    ctx.quadraticCurveTo(10, -10.5 + bob * 0.8, 12.6, -12.2 + bob * 0.8);
    ctx.stroke();

    // Wet slime specular highlights on back
    ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
    ctx.beginPath();
    ctx.ellipse(-4.5, -20.2 + bob * 0.9, 4.2, 1.6, -0.3, 0, Math.PI * 2);
    ctx.fill();

    // Festive Santa hat tucked behind perched frog eyes so eyes remain clear
    drawSantaHat(ctx, {
      x: -4.2,
      y: -21.5 + bob,
      width: 17,
      height: 13,
      tilt: -0.26,
      droop: airborne ? 3.2 : Math.sin(this.animTime * 6.5) * 1.8,
      flash,
    });

    // Two bulging glossy perched eyes
    const eyes = [
      { x: 1.5, y: -23.5 + bob, r: 4.3 },
      { x: 8.2, y: -22.2 + bob, r: 5 },
    ];
    for (const e of eyes) {
      ctx.fillStyle = flash ? '#ffffff' : theme.secondary.mid;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r + 1.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = theme.eye.core;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = theme.outline.secondary;
      ctx.lineWidth = 0.9;
      ctx.stroke();

      // Horizontal frog pupil
      ctx.fillStyle = theme.eye.pupil;
      ctx.beginPath();
      roundRectPath(ctx, e.x - 1.2, e.y - 1, 3.6, 2.2, 1);
      ctx.fill();

      // Wet highlight dot
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(e.x - 1.2, e.y - 1.5, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private renderSpitter(
    ctx: CanvasRenderingContext2D,
    flash: boolean,
    theme: EnemyBiomeTheme,
  ): void {
    const charging = this.aiTimer < 0.45;
    const sway = Math.sin(this.animTime * (charging ? 11 : 4.2)) * (charging ? 2 : 1.1);
    const flare = charging ? 1.22 : 1;

    // Rooted creeping base tendrils
    ctx.strokeStyle = flash ? theme.accent.highlight : theme.arcane.deep;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, -3);
    ctx.quadraticCurveTo(-11, -3, -15, -0.5);
    ctx.moveTo(4, -3);
    ctx.quadraticCurveTo(10, -2.5, 14.5, -0.5);
    ctx.moveTo(0, -3);
    ctx.quadraticCurveTo(-3, -1, -6, 0);
    ctx.stroke();

    // Layered back petals/frills
    const backPetals = [
      { ax: -6, ay: -28, cx: -19 * flare, cy: -34, tx: -16 * flare, ty: -18 },
      { ax: -2, ay: -30, cx: -12 * flare, cy: -43, tx: -3, ty: -32 },
      { ax: 4, ay: -30, cx: 8 * flare, cy: -42, tx: 12 * flare, ty: -29 },
    ];
    for (let i = 0; i < backPetals.length; i++) {
      const pt = backPetals[i];
      const pGrad = ctx.createLinearGradient(pt.ax, pt.ay, pt.tx, pt.ty);
      if (flash) {
        pGrad.addColorStop(0, '#ffffff');
        pGrad.addColorStop(1, theme.accent.highlight);
      } else {
        pGrad.addColorStop(0, theme.arcane.dark);
        pGrad.addColorStop(0.6, theme.arcane.mid);
        pGrad.addColorStop(1, charging ? theme.glow.bright : theme.arcane.light);
      }
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.moveTo(pt.ax + sway * 0.4, pt.ay);
      ctx.quadraticCurveTo(pt.cx + sway, pt.cy, pt.tx + sway * 0.7, pt.ty);
      ctx.quadraticCurveTo(pt.ax + 2, pt.ay + 6, pt.ax + sway * 0.4, pt.ay);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = theme.outline.arcane;
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Bulbous mutated slime-plant body
    const bodyGrad = ctx.createLinearGradient(-8, -33, 8, -2);
    if (flash) {
      bodyGrad.addColorStop(0, '#ffffff');
      bodyGrad.addColorStop(1, theme.accent.highlight);
    } else {
      bodyGrad.addColorStop(0, theme.arcane.light);
      bodyGrad.addColorStop(0.32, theme.arcane.mid);
      bodyGrad.addColorStop(0.74, theme.arcane.dark);
      bodyGrad.addColorStop(1, theme.arcane.deep);
    }

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-9.5, -1);
    ctx.bezierCurveTo(-11, -10, -14.5 + sway * 0.5, -21, -11.5 + sway * 0.8, -29.5);
    ctx.bezierCurveTo(-7 + sway, -35.5, 6 + sway, -35.5, 11 + sway * 0.8, -27);
    ctx.bezierCurveTo(14.5 + sway * 0.5, -19, 11.5, -9, 9.5, -1);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = flash ? '#ffffff' : theme.outline.arcane;
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Bioluminescent veins & glossy brow sheen
    ctx.strokeStyle = charging
      ? hexToRgba(theme.glow.bright, 0.65)
      : hexToRgba(theme.arcane.light, 0.4);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-5, -4);
    ctx.quadraticCurveTo(-7 + sway * 0.4, -14, -4 + sway * 0.6, -22);
    ctx.moveTo(2, -4);
    ctx.quadraticCurveTo(0 + sway * 0.4, -12, 3 + sway * 0.5, -17);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
    ctx.beginPath();
    ctx.ellipse(-4.5 + sway * 0.7, -28.5, 4.2, 1.8, -0.35, 0, Math.PI * 2);
    ctx.fill();

    // Front flared side petal
    ctx.fillStyle = flash ? theme.accent.highlight : theme.arcane.dark;
    ctx.beginPath();
    ctx.moveTo(-8 + sway * 0.5, -20);
    ctx.quadraticCurveTo(-17 * flare + sway, -21, -14 * flare + sway * 0.6, -12);
    ctx.quadraticCurveTo(-8, -14, -8 + sway * 0.5, -20);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = theme.outline.arcane;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Pulsing glowing plasma gland/maw
    const pulse = Math.sin(this.animTime * (charging ? 26 : 8)) * 1.1;
    const mawX = 10 + sway * 0.55;
    const mawY = -18;
    const haloR = (charging ? 13 : 9.5) + pulse;
    const mawGlow = ctx.createRadialGradient(mawX, mawY, 1.5, mawX, mawY, haloR);
    if (charging) {
      mawGlow.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
      mawGlow.addColorStop(0.35, hexToRgba(theme.glow.bright, 0.9));
      mawGlow.addColorStop(0.7, hexToRgba(theme.projectile, 0.55));
      mawGlow.addColorStop(1, hexToRgba(theme.projectile, 0));
    } else {
      mawGlow.addColorStop(0, hexToRgba(theme.arcane.light, 0.9));
      mawGlow.addColorStop(0.45, hexToRgba(theme.projectile, 0.55));
      mawGlow.addColorStop(1, hexToRgba(theme.arcane.mid, 0));
    }
    ctx.fillStyle = mawGlow;
    ctx.beginPath();
    ctx.arc(mawX, mawY, haloR, 0, Math.PI * 2);
    ctx.fill();

    // Maw rim and core
    ctx.fillStyle = theme.outline.arcane;
    ctx.beginPath();
    ctx.ellipse(mawX - 0.5, mawY, 5.2, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = charging ? theme.glow.bright : theme.projectile;
    ctx.beginPath();
    ctx.ellipse(mawX + 0.5, mawY, 3.6 + pulse * 0.25, 4.4 + pulse * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();
    if (charging) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(mawX + 0.6, mawY, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Expressive fierce brow-ridged eyes
    ctx.fillStyle = theme.eye.socket;
    ctx.beginPath();
    roundRectPath(ctx, -2 + sway * 0.7, -28, 10, 6.2, 2);
    ctx.fill();

    ctx.fillStyle = charging ? theme.glow.bright : theme.eye.core;
    ctx.beginPath();
    ctx.moveTo(0 + sway * 0.7, -27);
    ctx.lineTo(6.8 + sway * 0.7, -24.5);
    ctx.lineTo(6.2 + sway * 0.7, -22.5);
    ctx.lineTo(0.2 + sway * 0.7, -23.2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = theme.eye.pupil;
    ctx.beginPath();
    ctx.arc(4.2 + sway * 0.7, -24.4, 1.3, 0, Math.PI * 2);
    ctx.fill();

    // Animated dripping projectile beads
    for (let i = 0; i < 3; i++) {
      const t = (this.animTime * (0.9 + i * 0.25) + i * 0.37) % 1;
      const dx = i === 0 ? mawX + 1.5 : i === 1 ? -11.5 * flare + sway * 0.6 : mawX - 3.5;
      const startY = i === 1 ? -12 : mawY + 5.5;
      const dy = startY + t * (i === 1 ? 11 : 14);
      const r = Math.max(0.6, (1 - t * 0.5) * 1.9);
      ctx.fillStyle =
        charging && i === 0
          ? hexToRgba(theme.glow.bright, 1 - t * 0.7)
          : hexToRgba(theme.projectile, 1 - t * 0.7);
      ctx.beginPath();
      ctx.arc(dx, dy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Festive Santa hat swaying with spitter head
    drawSantaHat(ctx, {
      x: sway * 0.9,
      y: -33.2,
      width: 20,
      height: 15,
      tilt: -0.12 + sway * 0.025,
      droop: sway * 1.4,
      flash,
    });
  }

  private renderCharger(
    ctx: CanvasRenderingContext2D,
    flash: boolean,
    theme: EnemyBiomeTheme,
  ): void {
    const [tr, tg, tb] = theme.telegraphRgb;
    const windup = this.actionState === 'windup';
    const charging = this.actionState === 'charge';
    const activeCharge = windup || charging;
    const jitterX = windup ? Math.sin(this.animTime * 55) * 1.6 : 0;
    const bob = charging
      ? Math.sin(this.animTime * 26) * 1.4
      : windup
        ? 1.5
        : Math.sin(this.animTime * 8) * 0.8;

    ctx.save();
    ctx.translate(jitterX, 0);

    // Radial heat glow during windup/charge
    if (activeCharge) {
      const heatR = charging ? 30 : 25;
      const heat = ctx.createRadialGradient(2, -16 + bob, 4, 2, -16 + bob, heatR);
      heat.addColorStop(0, hexToRgba(theme.glow.bright, 0.35));
      heat.addColorStop(0.55, `rgba(${tr}, ${tg}, ${tb}, 0.32)`);
      heat.addColorStop(1, `rgba(${tr}, ${tg}, ${tb}, 0)`);
      ctx.fillStyle = heat;
      ctx.beginPath();
      ctx.arc(2, -16 + bob, heatR, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3 gleaming beveled metallic dorsal spikes (clear stomp-immunity cue)
    const spikeXs = [-11, 0, 10];
    for (const sx of spikeXs) {
      const topY = sx === 0 ? -40 + bob : -37.5 + bob;
      ctx.fillStyle = flash ? theme.accent.highlight : theme.armor.mid;
      ctx.beginPath();
      ctx.moveTo(sx - 5.2, -26.5 + bob);
      ctx.lineTo(sx, topY);
      ctx.lineTo(sx, -26.5 + bob);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = flash ? '#ffffff' : activeCharge ? theme.glow.bright : theme.armor.light;
      ctx.beginPath();
      ctx.moveTo(sx, topY);
      ctx.lineTo(sx + 5.2, -26.5 + bob);
      ctx.lineTo(sx, -26.5 + bob);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = theme.outline.armor;
      ctx.lineWidth = 1.1;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(sx - 5.2, -26.5 + bob);
      ctx.lineTo(sx, topY);
      ctx.lineTo(sx + 5.2, -26.5 + bob);
      ctx.closePath();
      ctx.stroke();
    }

    // Animated stomping hooves/feet
    const hoofCycle = this.animTime * (charging ? 26 : 10);
    const hoofOff = windup ? -1.5 : Math.sin(hoofCycle) * 2.5;
    ctx.fillStyle = flash ? theme.armor.light : theme.outline.armor;
    ctx.beginPath();
    roundRectPath(ctx, -14 + hoofOff, -6, 7.5, 6.2, 2);
    roundRectPath(ctx, 6 - hoofOff, -6, 7.5, 6.2, 2);
    ctx.fill();

    // Muscular armored bull-slime body
    const bodyGrad = ctx.createLinearGradient(-16, -29 + bob, 16, -2);
    if (flash) {
      bodyGrad.addColorStop(0, '#ffffff');
      bodyGrad.addColorStop(1, theme.armor.light);
    } else if (activeCharge) {
      bodyGrad.addColorStop(0, theme.primary.light);
      bodyGrad.addColorStop(0.55, theme.primary.dark);
      bodyGrad.addColorStop(1, theme.armor.dark);
    } else {
      bodyGrad.addColorStop(0, theme.armor.light);
      bodyGrad.addColorStop(0.42, theme.armor.mid);
      bodyGrad.addColorStop(0.85, theme.armor.dark);
      bodyGrad.addColorStop(1, theme.armor.deep);
    }
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    roundRectPath(ctx, -18, -29 + bob, 36, 26, [11, 10, 6, 6]);
    ctx.fill();
    ctx.strokeStyle = flash ? '#ffffff' : theme.outline.armor;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Riveted shoulder & brow armor plates
    ctx.fillStyle = flash ? theme.accent.highlight : theme.armor.dark;
    ctx.beginPath();
    roundRectPath(ctx, -15.5, -24 + bob, 15.5, 16, 4);
    roundRectPath(ctx, 2.5, -26.5 + bob, 15, 11.5, 3.5);
    ctx.fill();

    ctx.strokeStyle = flash ? '#ffffff' : theme.armor.light;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-14, -22.5 + bob);
    ctx.lineTo(-1.5, -22.5 + bob);
    ctx.moveTo(4, -25 + bob);
    ctx.lineTo(16, -25 + bob);
    ctx.stroke();

    ctx.strokeStyle = theme.outline.armor;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    roundRectPath(ctx, -15.5, -24 + bob, 15.5, 16, 4);
    roundRectPath(ctx, 2.5, -26.5 + bob, 15, 11.5, 3.5);
    ctx.stroke();

    // Crisp metallic rivets
    const rivets = [
      [-12.8, -21 + bob],
      [-3, -21 + bob],
      [-12.8, -11 + bob],
      [-3, -11 + bob],
      [5, -23.5 + bob],
      [14.5, -23.5 + bob],
    ];
    for (const [rx, ry] of rivets) {
      ctx.fillStyle = theme.accent.highlight;
      ctx.beginPath();
      ctx.arc(rx, ry, 1.05, 0, Math.PI * 2);
      ctx.fill();
    }

    // Curved sweeping ivory horn with growth ridges
    const hornGrad = ctx.createLinearGradient(13, -13 + bob, 27, -26 + bob);
    hornGrad.addColorStop(0, theme.armor.light);
    hornGrad.addColorStop(0.45, theme.accent.highlight);
    hornGrad.addColorStop(1, '#ffffff');
    ctx.fillStyle = hornGrad;
    ctx.beginPath();
    ctx.moveTo(13, -17.5 + bob);
    ctx.quadraticCurveTo(22.5, -19.5 + bob, 27, -26.5 + bob);
    ctx.quadraticCurveTo(24.5, -14 + bob, 14.5, -10.5 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = theme.outline.armor;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.strokeStyle = hexToRgba(theme.armor.mid, 0.55);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(17, -17 + bob);
    ctx.lineTo(18.2, -13.2 + bob);
    ctx.moveTo(20.8, -19 + bob);
    ctx.lineTo(22, -15.8 + bob);
    ctx.stroke();

    // Glowing eye
    ctx.fillStyle = theme.outline.armor;
    ctx.beginPath();
    roundRectPath(ctx, 5.2, -21.2 + bob, 9, 5.2, 1.5);
    ctx.fill();
    ctx.fillStyle = activeCharge ? theme.glow.bright : theme.eye.iris;
    ctx.beginPath();
    ctx.moveTo(6.2, -20.2 + bob);
    ctx.lineTo(13.2, -18.5 + bob);
    ctx.lineTo(12.2, -16.8 + bob);
    ctx.lineTo(6.5, -17 + bob);
    ctx.closePath();
    ctx.fill();
    if (activeCharge) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(10.5, -18.4 + bob, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Animated snort steam puffs during windup
    if (windup) {
      for (let i = 0; i < 2; i++) {
        const pt = (this.animTime * 4.5 + i * 0.5) % 1;
        const px = 18 + pt * 11;
        const py = -10 + bob + pt * 4;
        ctx.fillStyle = hexToRgba(theme.accent.highlight, (1 - pt) * 0.85);
        ctx.beginPath();
        ctx.arc(px, py, 2 + pt * 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Aerodynamic flare streaks during charge
    if (charging) {
      ctx.strokeStyle = hexToRgba(theme.glow.bright, 0.82);
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-29, -20 + bob);
      ctx.lineTo(-16, -20 + bob);
      ctx.moveTo(-33, -10 + bob);
      ctx.lineTo(-19, -10 + bob);
      ctx.stroke();

      ctx.strokeStyle = `rgba(${tr}, ${tg}, ${tb}, 0.72)`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(27, -26.5 + bob);
      ctx.lineTo(13, -33 + bob);
      ctx.moveTo(24, -18 + bob);
      ctx.lineTo(10, -25 + bob);
      ctx.stroke();
    }

    // Festive Santa hat perched on brow keeping dorsal spikes visible
    drawSantaHat(ctx, {
      x: 4.5,
      y: -28.2 + bob,
      width: 19,
      height: 14,
      tilt: 0.08,
      droop: charging ? 4.5 : Math.sin(this.animTime * 12) * 1.8,
      flash,
    });

    ctx.restore();
  }

  private renderOrbiter(
    ctx: CanvasRenderingContext2D,
    flash: boolean,
    theme: EnemyBiomeTheme,
  ): void {
    const hover = Math.sin(this.animTime * 4.8 + this.id) * 1.4;
    const cy = -18 + hover;

    // Outer ambient glow
    const haloR = 22 + Math.sin(this.animTime * 6 + this.id) * 2.5;
    const halo = ctx.createRadialGradient(0, cy, 2, 0, cy, haloR);
    halo.addColorStop(0, hexToRgba(theme.glow.bright, flash ? 0.85 : 0.45));
    halo.addColorStop(0.55, hexToRgba(theme.projectile, 0.24));
    halo.addColorStop(1, hexToRgba(theme.projectile, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, cy, haloR, 0, Math.PI * 2);
    ctx.fill();

    // Outer counter-rotating rune ring
    ctx.save();
    ctx.translate(0, cy);
    ctx.rotate(this.animTime * 1.65 + this.id);
    ctx.strokeStyle = flash ? '#ffffff' : theme.arcane.light;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, 17.5, 8.2, 0.35, 0, Math.PI * 2);
    ctx.stroke();

    // Tiny rune ticks on outer ring
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const rx = Math.cos(a) * 17.5;
      const ry = Math.sin(a) * 8.2;
      ctx.fillStyle = theme.glow.bright;
      ctx.beginPath();
      ctx.arc(rx, ry, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Inner counter-rotating rune ring
    ctx.save();
    ctx.translate(0, cy);
    ctx.rotate(-this.animTime * 2.35 + this.id * 0.5);
    ctx.strokeStyle = flash ? '#ffffff' : theme.primary.light;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.ellipse(0, 0, 13.5, 13.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // 3 orbiting faceted crystal shards
    for (let i = 0; i < 3; i++) {
      const a = this.animTime * 3.1 + this.id + (i * Math.PI * 2) / 3;
      const sx = Math.cos(a) * 18.5;
      const sy = cy + Math.sin(a) * 10.5;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(a + Math.PI * 0.5);
      ctx.fillStyle = flash ? '#ffffff' : i % 2 === 0 ? theme.secondary.light : theme.arcane.mid;
      ctx.strokeStyle = theme.outline.arcane;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(0, -4.5);
      ctx.lineTo(2.8, 0);
      ctx.lineTo(0, 4.5);
      ctx.lineTo(-2.8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Faceted glowing eye-crystal core
    const coreGrad = ctx.createLinearGradient(-8, cy - 11, 8, cy + 11);
    if (flash) {
      coreGrad.addColorStop(0, '#ffffff');
      coreGrad.addColorStop(1, theme.accent.highlight);
    } else {
      coreGrad.addColorStop(0, theme.primary.light);
      coreGrad.addColorStop(0.5, theme.arcane.mid);
      coreGrad.addColorStop(1, theme.primary.deep);
    }
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.moveTo(0, cy - 11.5);
    ctx.lineTo(10, cy);
    ctx.lineTo(0, cy + 11.5);
    ctx.lineTo(-10, cy);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = flash ? '#ffffff' : theme.outline.arcane;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Inner bright crystal facet highlight
    ctx.fillStyle = hexToRgba(theme.accent.highlight, 0.45);
    ctx.beginPath();
    ctx.moveTo(0, cy - 9.2);
    ctx.lineTo(5.8, cy - 1);
    ctx.lineTo(0, cy - 2);
    ctx.lineTo(-5.8, cy - 1);
    ctx.closePath();
    ctx.fill();

    // Eye iris & slit pupil
    ctx.fillStyle = theme.eye.socket;
    ctx.beginPath();
    ctx.ellipse(2.2, cy, 4.6, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = theme.glow.bright;
    ctx.beginPath();
    ctx.ellipse(2.6, cy, 3.3, 3.9, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = theme.eye.pupil;
    ctx.beginPath();
    ctx.ellipse(3.1, cy, 1.3, 3.1, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(1.5, cy - 1.7, 1.1, 0, Math.PI * 2);
    ctx.fill();

    // Festive Santa hat atop hovering orbiter crystal
    drawSantaHat(ctx, {
      x: 0,
      y: cy - 10.5,
      width: 17,
      height: 13,
      tilt: -0.12,
      droop: Math.sin(this.animTime * 4.8 + this.id) * 2.2,
      flash,
    });
  }

  private renderBulwark(
    ctx: CanvasRenderingContext2D,
    flash: boolean,
    theme: EnemyBiomeTheme,
  ): void {
    const windup = this.actionState === 'windup';
    const lift = windup ? Math.sin(this.telegraphProgress * Math.PI) * 5.5 : 0;
    const bob = windup ? -lift : Math.sin(this.animTime * 4.5 + this.id) * 1.1;
    const step = windup ? 0 : Math.sin(this.animTime * 6.5) * 1.8;

    // Massive grounded feet/boots
    ctx.fillStyle = flash ? theme.armor.light : theme.armor.deep;
    ctx.strokeStyle = theme.outline.armor;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    roundRectPath(ctx, -17 + step, -9, 12, 9, 2.5);
    roundRectPath(ctx, 5 - step, -9, 12, 9, 2.5);
    ctx.fill();
    ctx.stroke();

    // Heavy armored monolith torso
    const torsoGrad = ctx.createLinearGradient(-20, -40 + bob, 20, -6);
    if (flash) {
      torsoGrad.addColorStop(0, '#ffffff');
      torsoGrad.addColorStop(1, theme.armor.light);
    } else {
      torsoGrad.addColorStop(0, theme.armor.light);
      torsoGrad.addColorStop(0.38, theme.armor.mid);
      torsoGrad.addColorStop(0.78, theme.armor.dark);
      torsoGrad.addColorStop(1, theme.armor.deep);
    }
    ctx.fillStyle = torsoGrad;
    ctx.beginPath();
    roundRectPath(ctx, -19, -39 + bob, 38, 33, [8, 8, 5, 5]);
    ctx.fill();
    ctx.strokeStyle = flash ? '#ffffff' : theme.outline.armor;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Rear heavy shoulder pauldron
    ctx.fillStyle = flash ? theme.accent.highlight : theme.armor.dark;
    ctx.beginPath();
    roundRectPath(ctx, -23.5, -36 + bob, 11, 14, [5, 3, 4, 3]);
    ctx.fill();
    ctx.strokeStyle = theme.outline.armor;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Front raised shoulder pauldron with biome trim
    ctx.fillStyle = flash ? theme.accent.highlight : theme.armor.mid;
    ctx.beginPath();
    roundRectPath(ctx, -6, -42 + bob, 18, 11, [5, 6, 3, 3]);
    ctx.fill();
    ctx.strokeStyle = theme.outline.armor;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.strokeStyle = theme.primary.light;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-4, -39.5 + bob);
    ctx.lineTo(10, -39.5 + bob);
    ctx.stroke();

    // Pulsing core crack across monolith chest
    const crackPulse = windup ? 0.95 : 0.55 + Math.sin(this.animTime * 6) * 0.25;
    ctx.save();
    ctx.globalAlpha = crackPulse;
    ctx.strokeStyle = windup ? theme.glow.bright : theme.glow.soft;
    ctx.lineWidth = windup ? 2.6 : 1.8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-12, -28 + bob);
    ctx.lineTo(-6, -22 + bob);
    ctx.lineTo(-9, -15 + bob);
    ctx.lineTo(-2, -10 + bob);
    ctx.stroke();
    ctx.restore();

    // Visor slit eyes recessed into head block
    ctx.fillStyle = theme.outline.armor;
    ctx.beginPath();
    roundRectPath(ctx, -2, -32.5 + bob, 15, 6.2, 2);
    ctx.fill();

    ctx.fillStyle = windup ? theme.glow.bright : theme.eye.core;
    ctx.beginPath();
    roundRectPath(ctx, 1, -30.5 + bob, 10.5, 2.3, 1);
    ctx.fill();

    // Massive biome runic front tower shield plate
    const shieldGrad = ctx.createLinearGradient(8, -29 + bob, 22, -2 + bob);
    if (flash) {
      shieldGrad.addColorStop(0, '#ffffff');
      shieldGrad.addColorStop(1, theme.accent.highlight);
    } else {
      shieldGrad.addColorStop(0, theme.primary.light);
      shieldGrad.addColorStop(0.28, theme.armor.dark);
      shieldGrad.addColorStop(0.76, theme.primary.dark);
      shieldGrad.addColorStop(1, theme.armor.deep);
    }
    ctx.fillStyle = shieldGrad;
    ctx.beginPath();
    ctx.moveTo(8, -28 + bob);
    ctx.lineTo(22.5, -24 + bob);
    ctx.lineTo(22.5, -9 + bob);
    ctx.lineTo(15.5, -1.5 + bob);
    ctx.lineTo(8, -8 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = theme.outline.armor;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Glowing rune cross etched into shield face
    ctx.strokeStyle = windup ? theme.glow.bright : theme.glow.soft;
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(15.5, -21 + bob);
    ctx.lineTo(15.5, -7.5 + bob);
    ctx.moveTo(11, -15 + bob);
    ctx.lineTo(20, -15 + bob);
    ctx.stroke();

    ctx.fillStyle = theme.accent.highlight;
    ctx.beginPath();
    ctx.arc(15.5, -15 + bob, windup ? 2.6 : 1.9, 0, Math.PI * 2);
    ctx.fill();

    // Festive Santa hat with holly atop armored bulwark helm
    drawSantaHat(ctx, {
      x: 2,
      y: -39.5 + bob,
      width: 28,
      height: 19,
      tilt: -0.1,
      droop: Math.sin(this.animTime * 4.5 + this.id) * 1.8,
      withHolly: true,
      flash,
    });
  }

  private renderBomber(
    ctx: CanvasRenderingContext2D,
    flash: boolean,
    theme: EnemyBiomeTheme,
  ): void {
    const armed = this.actionState === 'windup';
    const prog = armed ? this.telegraphProgress : 0;
    const swell = armed
      ? 1 + prog * 0.28 + Math.sin(this.animTime * (24 + prog * 28)) * 0.06
      : 1 + Math.sin(this.animTime * 6.5 + this.id) * 0.04;
    const bob = armed ? 0 : Math.sin(this.animTime * 9 + this.id) * 1.6;
    const blinkWhite = armed && Math.sin(this.animTime * (22 + prog * 30)) > 0.55;

    ctx.save();
    ctx.translate(0, -15 + bob);
    ctx.scale(swell, swell);

    // Outer unstable spore glow when armed
    if (armed) {
      const gR = 24 + prog * 8;
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, gR);
      glow.addColorStop(0, hexToRgba(theme.glow.bright, 0.72));
      glow.addColorStop(0.55, hexToRgba(theme.projectile, 0.35));
      glow.addColorStop(1, hexToRgba(theme.projectile, 0));
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, gR, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glowing undulating fuse tendrils radiating from top/sides
    ctx.lineCap = 'round';
    const tendrils = [
      { bx: -7, by: -10, cx: -14, cy: -18, tx: -11, ty: -22 },
      { bx: 0, by: -12, cx: 4, cy: -22, tx: 1, ty: -25 },
      { bx: 8, by: -9, cx: 16, cy: -15, tx: 14, ty: -19 },
    ];
    for (let i = 0; i < tendrils.length; i++) {
      const t = tendrils[i];
      const wave = Math.sin(this.animTime * (armed ? 18 : 8) + i * 2.1) * 2.2;
      ctx.strokeStyle = flash || blinkWhite ? '#ffffff' : theme.primary.dark;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(t.bx, t.by);
      ctx.quadraticCurveTo(t.cx + wave, t.cy, t.tx + wave * 0.7, t.ty);
      ctx.stroke();

      ctx.fillStyle = armed ? '#ffffff' : theme.glow.bright;
      ctx.beginPath();
      ctx.arc(t.tx + wave * 0.7, t.ty, armed ? 2.6 : 1.9, 0, Math.PI * 2);
      ctx.fill();
    }

    // Tiny scurrying root legs underneath
    ctx.strokeStyle = theme.outline.secondary;
    ctx.lineWidth = 2.2;
    const kick = Math.sin(this.animTime * 16) * 2.5;
    ctx.beginPath();
    ctx.moveTo(-6, 9);
    ctx.lineTo(-9 + kick, 14.5);
    ctx.moveTo(6, 9);
    ctx.lineTo(9 - kick, 14.5);
    ctx.stroke();

    // Translucent bulbous spore body
    const bodyGrad = ctx.createRadialGradient(-3, -4, 2, 0, 0, 15.5);
    if (flash || blinkWhite) {
      bodyGrad.addColorStop(0, '#ffffff');
      bodyGrad.addColorStop(1, theme.accent.highlight);
    } else {
      bodyGrad.addColorStop(0, hexToRgba(theme.secondary.light, 0.94));
      bodyGrad.addColorStop(0.55, hexToRgba(theme.secondary.mid, 0.88));
      bodyGrad.addColorStop(1, hexToRgba(theme.primary.dark, 0.95));
    }
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 13.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = flash ? '#ffffff' : theme.outline.secondary;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Pulsing inner core sac visible inside translucent dome
    const coreR = 5.4 + Math.sin(this.animTime * (armed ? 32 : 9)) * 1.1 + prog * 2.2;
    ctx.fillStyle = armed ? '#ffffff' : theme.glow.bright;
    ctx.globalAlpha = armed ? 0.95 : 0.72;
    ctx.beginPath();
    ctx.arc(0, 1, coreR, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.fillStyle = hexToRgba(theme.projectile, 0.65);
    ctx.beginPath();
    ctx.arc(0, 1, coreR * 0.58, 0, Math.PI * 2);
    ctx.fill();

    // Dark spore spots & glossy rim sheen
    ctx.fillStyle = hexToRgba(theme.outline.secondary, 0.55);
    ctx.beginPath();
    ctx.ellipse(-7, 2, 2.2, 1.7, -0.4, 0, Math.PI * 2);
    ctx.ellipse(6, -6, 2.1, 1.5, 0.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.beginPath();
    ctx.ellipse(-4.5, -7.2, 4.4, 1.9, -0.4, 0, Math.PI * 2);
    ctx.fill();

    // Frenzied glowing eyes
    ctx.fillStyle = theme.eye.socket;
    ctx.beginPath();
    ctx.arc(4.5, -1.5, 2.7, 0, Math.PI * 2);
    ctx.arc(10.2, -2, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = armed ? theme.glow.bright : theme.eye.core;
    ctx.beginPath();
    ctx.arc(4.9, -1.5, 1.5, 0, Math.PI * 2);
    ctx.arc(10.4, -2, 1.2, 0, Math.PI * 2);
    ctx.fill();

    // Festive Santa hat swelling with the armed bomber spore
    drawSantaHat(ctx, {
      x: 0,
      y: -12.6,
      width: 19,
      height: 14,
      tilt: -0.15,
      droop: Math.sin(this.animTime * (armed ? 22 : 9)) * 2,
      flash: flash || blinkWhite,
    });

    ctx.restore();
  }

  private renderPhantom(
    ctx: CanvasRenderingContext2D,
    flash: boolean,
    theme: EnemyBiomeTheme,
  ): void {
    const windup = this.actionState === 'windup';
    const lunging = this.actionState === 'charge';
    const hover = Math.sin(this.animTime * 5.2 + this.id) * 2.2;
    const wave = Math.sin(this.animTime * (lunging ? 18 : 7.5) + this.id) * 3.2;
    const alpha = flash
      ? 1
      : windup || lunging
        ? 0.94
        : 0.72 + Math.sin(this.animTime * 8 + this.id) * 0.16;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(lunging ? 3 : 0, hover);

    // Subtle spectral backglow during windup/lunge
    if (windup || lunging) {
      const aura = ctx.createRadialGradient(0, -18, 2, 0, -18, 24);
      aura.addColorStop(0, hexToRgba(theme.glow.soft, 0.45));
      aura.addColorStop(1, hexToRgba(theme.arcane.mid, 0));
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -18, 24, 0, Math.PI * 2);
      ctx.fill();
    }

    // Undulating spectral smoke tail & hooded cloak
    const cloakGrad = ctx.createLinearGradient(-12, -36, 12, 0);
    if (flash) {
      cloakGrad.addColorStop(0, '#ffffff');
      cloakGrad.addColorStop(1, theme.accent.highlight);
    } else {
      cloakGrad.addColorStop(0, theme.arcane.light);
      cloakGrad.addColorStop(0.32, theme.arcane.mid);
      cloakGrad.addColorStop(0.75, theme.arcane.dark);
      cloakGrad.addColorStop(1, theme.arcane.deep);
    }

    ctx.fillStyle = cloakGrad;
    ctx.beginPath();
    ctx.moveTo(0, -37);
    ctx.quadraticCurveTo(13, -34, 12.5, -20);
    ctx.quadraticCurveTo(13.5, -10, 9.5 + wave * 0.4, -2);
    ctx.lineTo(4.5, -6.5);
    ctx.lineTo(-0.5 + wave * 0.6, 0);
    ctx.lineTo(-5.5, -7);
    ctx.lineTo(-11.5 - wave * 0.5, -1.5);
    ctx.quadraticCurveTo(-15.5, -12, -13, -23);
    ctx.quadraticCurveTo(-11.5, -35, 0, -37);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = flash ? '#ffffff' : theme.outline.arcane;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Bright cloak edge highlight
    ctx.strokeStyle = hexToRgba(theme.accent.rim, 0.5);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-2, -35.5);
    ctx.quadraticCurveTo(-11, -33, -11.5, -22);
    ctx.stroke();

    // Dark void hood interior
    ctx.fillStyle = theme.outline.arcane;
    ctx.beginPath();
    ctx.ellipse(4.5, -25.5, 7.2, 8.2, 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Sharp glowing spectral eyes
    ctx.fillStyle = windup || lunging ? '#ffffff' : theme.glow.bright;
    ctx.beginPath();
    ctx.moveTo(1.5, -27.5);
    ctx.lineTo(6.2, -25.2);
    ctx.lineTo(2.4, -24.2);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(10.5, -27.2);
    ctx.lineTo(7.4, -25.2);
    ctx.lineTo(10, -24.4);
    ctx.closePath();
    ctx.fill();

    // Twin floating spectral blades/claws
    const bladeSwing = windup ? -0.45 : lunging ? 0.35 : Math.sin(this.animTime * 6 + this.id) * 0.18;
    const claws = [
      { x: 13.5, y: -17, scale: 1 },
      { x: -12, y: -15, scale: 0.85 },
    ];
    for (const c of claws) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(bladeSwing * c.scale);
      ctx.scale(c.scale, c.scale);
      ctx.fillStyle = flash ? '#ffffff' : theme.glow.soft;
      ctx.strokeStyle = theme.outline.arcane;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-4, 4);
      ctx.lineTo(10, -7);
      ctx.lineTo(3, 5);
      ctx.lineTo(-1, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = theme.accent.highlight;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.lineTo(9, -6);
      ctx.stroke();
      ctx.restore();
    }

    // Festive Santa hat perched atop phantom hood peak
    drawSantaHat(ctx, {
      x: 0,
      y: -35.8,
      width: 20,
      height: 16,
      tilt: -0.2,
      droop: wave * 1.1,
      flash,
    });

    ctx.restore();
  }

  private renderBoss(
    ctx: CanvasRenderingContext2D,
    flash: boolean,
    theme: EnemyBiomeTheme,
  ): void {
    const enraged = this.hp <= this.maxHp * 0.5;
    const windup = this.actionState === 'windup';
    const bob = Math.sin(this.animTime * (enraged ? 7.5 : 4.2)) * (enraged ? 3.2 : 2.2);

    // Enraged crackling crimson/magenta aura (dramatic phase shift)
    if (enraged) {
      const auraR = 54 + Math.sin(this.animTime * 14) * 5;
      const aura = ctx.createRadialGradient(0, -34 + bob, 14, 0, -34 + bob, auraR);
      aura.addColorStop(0, 'rgba(244, 63, 94, 0.44)');
      aura.addColorStop(0.55, 'rgba(190, 24, 93, 0.25)');
      aura.addColorStop(1, 'rgba(190, 24, 93, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -34 + bob, auraR, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(253, 164, 175, 0.85)';
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 0; i < 4; i++) {
        const baseA = this.animTime * 4 + i * (Math.PI * 0.5);
        const flicker = Math.sin(this.animTime * 28 + i * 3.1);
        if (flicker < -0.15) continue;
        const r1 = 30;
        const r2 = 38 + flicker * 6;
        const r3 = 45 + flicker * 5;
        ctx.beginPath();
        ctx.moveTo(Math.cos(baseA) * r1, -34 + bob + Math.sin(baseA) * r1);
        ctx.lineTo(Math.cos(baseA + 0.14) * r2, -34 + bob + Math.sin(baseA + 0.14) * r2);
        ctx.lineTo(Math.cos(baseA - 0.08) * r3, -34 + bob + Math.sin(baseA - 0.08) * r3);
        ctx.stroke();
      }
    }

    // Tattered royal mantle/cloak billowing behind
    const capeWave = Math.sin(this.animTime * (enraged ? 11 : 6)) * 4;
    const capeGrad = ctx.createLinearGradient(-16, -54 + bob, -44, -2);
    capeGrad.addColorStop(0, enraged ? '#881337' : theme.primary.dark);
    capeGrad.addColorStop(0.7, enraged ? '#be123c' : theme.arcane.dark);
    capeGrad.addColorStop(1, enraged ? '#4c0519' : theme.arcane.deep);
    ctx.fillStyle = capeGrad;
    ctx.beginPath();
    ctx.moveTo(-22, -52 + bob);
    ctx.quadraticCurveTo(-40, -32 + bob + capeWave * 0.5, -45, -10 + capeWave);
    ctx.lineTo(-37, -13 + capeWave * 0.7);
    ctx.lineTo(-35, -3 + capeWave * 0.9);
    ctx.lineTo(-27, -9 + capeWave * 0.5);
    ctx.lineTo(-24, -1);
    ctx.lineTo(-10, -8);
    ctx.closePath();
    ctx.fill();

    // Gold/biome frayed trim on mantle edge
    ctx.strokeStyle = enraged ? '#fda4af' : theme.accent.trim;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-22, -52 + bob);
    ctx.quadraticCurveTo(-40, -32 + bob + capeWave * 0.5, -45, -10 + capeWave);
    ctx.stroke();

    // Imposing monarch body with dripping bottom tendrils
    const drip1 = Math.sin(this.animTime * 4.1) * 1.8;
    const drip2 = Math.sin(this.animTime * 4.8 + 1.5) * 2.1;
    const drip3 = Math.sin(this.animTime * 5.2 + 3.2) * 1.7;
    const bodyGrad = ctx.createLinearGradient(-18, -64 + bob, 18, 0);
    if (flash) {
      bodyGrad.addColorStop(0, '#ffffff');
      bodyGrad.addColorStop(1, theme.accent.highlight);
    } else if (enraged) {
      bodyGrad.addColorStop(0, '#e11d48');
      bodyGrad.addColorStop(0.45, '#881337');
      bodyGrad.addColorStop(1, '#2e0526');
    } else {
      bodyGrad.addColorStop(0, theme.arcane.mid);
      bodyGrad.addColorStop(0.45, theme.arcane.dark);
      bodyGrad.addColorStop(1, theme.arcane.deep);
    }

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-31.5, -24 + bob * 0.6);
    ctx.bezierCurveTo(-34, -50 + bob, -24, -64.5 + bob, 0, -64.5 + bob);
    ctx.bezierCurveTo(24, -64.5 + bob, 34, -50 + bob, 31.5, -24 + bob * 0.6);
    ctx.bezierCurveTo(33, -12, 31, -2.5, 25, -2.2 + drip3 * 0.5);
    ctx.quadraticCurveTo(18, 2 + drip3, 12, -2.6);
    ctx.quadraticCurveTo(5, 2.5 + drip2, -2, -2.4);
    ctx.quadraticCurveTo(-10, 2 + drip1, -18, -2.4);
    ctx.quadraticCurveTo(-25, 1.8 + drip2, -29.5, -3);
    ctx.bezierCurveTo(-32.5, -8, -32.5, -16, -31.5, -24 + bob * 0.6);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = flash ? '#ffffff' : enraged ? '#4c0519' : theme.outline.arcane;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Glossy slime brow highlights
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.beginPath();
    ctx.ellipse(-15, -52 + bob, 10, 4.2, -0.45, 0, Math.PI * 2);
    ctx.fill();

    // Glowing arcane runic markings on chest and flanks
    const runeColor = enraged || windup ? '#fde047' : theme.glow.soft;
    const runeGlowAlpha = windup ? 0.95 : 0.65 + Math.sin(this.animTime * 6) * 0.25;
    ctx.save();
    ctx.globalAlpha = Math.max(0.3, Math.min(1, runeGlowAlpha));
    ctx.strokeStyle = runeColor;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -14 + bob);
    ctx.lineTo(-5, -8 + bob);
    ctx.lineTo(0, -2.5 + bob);
    ctx.lineTo(5, -8 + bob);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-20, -34 + bob);
    ctx.lineTo(-24, -26 + bob);
    ctx.lineTo(-18, -20 + bob);
    ctx.moveTo(-22, -26 + bob);
    ctx.lineTo(-16, -26 + bob);
    ctx.stroke();
    ctx.restore();

    // Ornate 5-pointed jeweled golden crown
    const crownGrad = ctx.createLinearGradient(-22, -84 + bob, 22, -62 + bob);
    crownGrad.addColorStop(0, '#fef08a');
    crownGrad.addColorStop(0.5, '#facc15');
    crownGrad.addColorStop(1, '#b45309');
    ctx.fillStyle = crownGrad;
    ctx.beginPath();
    ctx.moveTo(-22, -61 + bob);
    ctx.lineTo(-24, -77 + bob);
    ctx.lineTo(-14, -67 + bob);
    ctx.lineTo(-10, -80 + bob);
    ctx.lineTo(-3, -67 + bob);
    ctx.lineTo(0, -85 + bob);
    ctx.lineTo(3, -67 + bob);
    ctx.lineTo(10, -80 + bob);
    ctx.lineTo(14, -67 + bob);
    ctx.lineTo(24, -77 + bob);
    ctx.lineTo(22, -61 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.4;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Crown circlet band & embedded faceted jewels
    ctx.fillStyle = '#d97706';
    ctx.fillRect(-21.5, -65.5 + bob, 43, 4.5);
    const jewels = [
      { x: 0, y: -63.3 + bob, r: 3.1, color: enraged ? '#ef4444' : theme.projectile },
      { x: -12, y: -63.3 + bob, r: 2.2, color: enraged ? '#fbbf24' : theme.primary.light },
      { x: 12, y: -63.3 + bob, r: 2.2, color: enraged ? '#fbbf24' : theme.primary.light },
    ];
    for (const j of jewels) {
      ctx.fillStyle = j.color;
      ctx.beginPath();
      ctx.moveTo(j.x, j.y - j.r);
      ctx.lineTo(j.x + j.r, j.y);
      ctx.lineTo(j.x, j.y + j.r);
      ctx.lineTo(j.x - j.r, j.y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.beginPath();
      ctx.arc(j.x - 0.6, j.y - 0.8, 0.9, 0, Math.PI * 2);
      ctx.fill();
    }

    // Menacing furrowed brow & glowing eyes
    const eyeColor = enraged ? '#fef08a' : theme.glow.bright;
    const eyeGlow = ctx.createRadialGradient(13, -41 + bob, 2, 13, -41 + bob, 16);
    eyeGlow.addColorStop(0, enraged ? 'rgba(254, 240, 138, 0.5)' : hexToRgba(theme.glow.bright, 0.45));
    eyeGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = eyeGlow;
    ctx.beginPath();
    ctx.arc(13, -41 + bob, 16, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = eyeColor;
    ctx.beginPath();
    ctx.moveTo(1, -46 + bob);
    ctx.lineTo(13, -41.5 + bob);
    ctx.lineTo(12, -37 + bob);
    ctx.lineTo(2, -38.5 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(27, -45.5 + bob);
    ctx.lineTo(17, -41.5 + bob);
    ctx.lineTo(18, -37 + bob);
    ctx.lineTo(26.5, -38.8 + bob);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(9, -40.2 + bob, 1.8, 0, Math.PI * 2);
    ctx.arc(21.2, -40.2 + bob, 1.6, 0, Math.PI * 2);
    ctx.fill();

    // Jagged fanged grin
    ctx.fillStyle = '#09030f';
    ctx.beginPath();
    ctx.moveTo(-10, -27 + bob);
    ctx.quadraticCurveTo(6, -15 + bob, 26, -27 + bob);
    ctx.quadraticCurveTo(10, -31 + bob, -10, -27 + bob);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = enraged ? 'rgba(244, 63, 94, 0.55)' : hexToRgba(theme.arcane.mid, 0.45);
    ctx.beginPath();
    ctx.ellipse(8, -24 + bob, 9, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    const upperFangs = [-5, 1, 8, 15, 21];
    for (let i = 0; i < upperFangs.length; i++) {
      const fx = upperFangs[i];
      const len = i === 1 || i === 3 ? 6.5 : 4.5;
      ctx.beginPath();
      ctx.moveTo(fx - 2.3, -27.2 + bob);
      ctx.lineTo(fx, -27.2 + len + bob);
      ctx.lineTo(fx + 2.3, -27.2 + bob);
      ctx.closePath();
      ctx.fill();
    }
    const lowerFangs = [-1, 11, 18];
    for (const fx of lowerFangs) {
      ctx.beginPath();
      ctx.moveTo(fx - 1.9, -20.8 + bob);
      ctx.lineTo(fx, -25.2 + bob);
      ctx.lineTo(fx + 1.9, -20.8 + bob);
      ctx.closePath();
      ctx.fill();
    }

    // Grand royal Santa hat perched jauntily atop Rey Gloom's golden crown
    drawSantaHat(ctx, {
      x: -2,
      y: -74 + bob,
      width: 42,
      height: 30,
      tilt: -0.18,
      droop: Math.sin(this.animTime * (enraged ? 9 : 4.5)) * 4.5,
      withHolly: true,
      flash,
      pomScale: 1.1,
    });
  }

  private renderGrinchBoss(
    ctx: CanvasRenderingContext2D,
    flash: boolean,
    theme: EnemyBiomeTheme,
  ): void {
    const enraged = this.hp <= this.maxHp * 0.5;
    const windup = this.actionState === 'windup';
    const bob = Math.sin(this.animTime * (enraged ? 8.2 : 4.4)) * (enraged ? 3.2 : 2.1);
    const step = this.actionState === 'leap' ? 3 : Math.sin(this.animTime * (enraged ? 11 : 6.5)) * 2.4;

    // Enraged crackling lime-crimson aura + spark arcs
    if (enraged) {
      const auraR = 56 + Math.sin(this.animTime * 15) * 5;
      const aura = ctx.createRadialGradient(0, -34 + bob, 12, 0, -34 + bob, auraR);
      aura.addColorStop(0, 'rgba(163, 230, 53, 0.36)');
      aura.addColorStop(0.5, 'rgba(239, 68, 68, 0.30)');
      aura.addColorStop(1, 'rgba(127, 29, 29, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -34 + bob, auraR, 0, Math.PI * 2);
      ctx.fill();

      ctx.lineWidth = 1.9;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 0; i < 4; i++) {
        const baseA = this.animTime * 4.4 + i * (Math.PI * 0.5);
        const flicker = Math.sin(this.animTime * 30 + i * 2.7);
        if (flicker < -0.15) continue;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(190, 242, 100, 0.9)' : 'rgba(252, 165, 165, 0.88)';
        const r1 = 29;
        const r2 = 39 + flicker * 6;
        const r3 = 47 + flicker * 5;
        ctx.beginPath();
        ctx.moveTo(Math.cos(baseA) * r1, -34 + bob + Math.sin(baseA) * r1);
        ctx.lineTo(Math.cos(baseA + 0.16) * r2, -34 + bob + Math.sin(baseA + 0.16) * r2);
        ctx.lineTo(Math.cos(baseA - 0.1) * r3, -34 + bob + Math.sin(baseA - 0.1) * r3);
        ctx.stroke();
      }
    } else if (windup) {
      const pulse = 38 + Math.sin(this.animTime * 22) * 4;
      const chargeGlow = ctx.createRadialGradient(0, -34 + bob, 10, 0, -34 + bob, pulse);
      chargeGlow.addColorStop(0, hexToRgba(theme.glow.soft, 0.34));
      chargeGlow.addColorStop(1, hexToRgba(theme.projectile, 0));
      ctx.fillStyle = chargeGlow;
      ctx.beginPath();
      ctx.arc(0, -34 + bob, pulse, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bulging stolen crimson gift sack behind his back (x: -36..-12, y: -50..-6)
    const sackSway = Math.sin(this.animTime * (enraged ? 9 : 4.8)) * 2;
    const sackGrad = ctx.createLinearGradient(-36, -50 + bob, -12, -6 + bob);
    if (flash) {
      sackGrad.addColorStop(0, '#ffffff');
      sackGrad.addColorStop(1, '#fecaca');
    } else {
      sackGrad.addColorStop(0, '#dc2626');
      sackGrad.addColorStop(0.55, '#991b1b');
      sackGrad.addColorStop(1, '#450a0a');
    }
    ctx.fillStyle = sackGrad;
    ctx.beginPath();
    ctx.moveTo(-14, -44 + bob);
    ctx.quadraticCurveTo(-24, -50 + bob, -34 + sackSway, -42 + bob);
    ctx.bezierCurveTo(-39 + sackSway, -28 + bob, -37 + sackSway, -12 + bob, -28, -6 + bob * 0.5);
    ctx.quadraticCurveTo(-18, -5 + bob * 0.4, -12, -14 + bob * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = flash ? '#ffffff' : '#450a0a';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Peeking gift box & biome-tinted glowing jewel out of the sack top
    ctx.save();
    ctx.translate(-25 + sackSway * 0.4, -48 + bob);
    ctx.rotate(-0.32);
    ctx.fillStyle = flash ? '#ffffff' : '#16a34a';
    ctx.beginPath();
    roundRectPath(ctx, -6, -6, 12, 10, 1.5);
    ctx.fill();
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-1.5, -6, 3, 10);
    ctx.fillRect(-6, -2.5, 12, 3);
    ctx.restore();

    // Biome-tinted stolen glowing jewel peeking from the sack mouth
    const jewelX = -17.5 + sackSway * 0.3;
    const jewelY = -49 + bob;
    const jewelGlow = ctx.createRadialGradient(jewelX, jewelY, 1, jewelX, jewelY, 9);
    jewelGlow.addColorStop(0, hexToRgba(theme.glow.soft, 0.72));
    jewelGlow.addColorStop(1, hexToRgba(theme.arcane.mid, 0));
    ctx.fillStyle = jewelGlow;
    ctx.beginPath();
    ctx.arc(jewelX, jewelY, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = flash ? '#ffffff' : theme.primary.light;
    ctx.strokeStyle = theme.arcane.mid;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(jewelX, jewelY - 5);
    ctx.lineTo(jewelX + 4.5, jewelY);
    ctx.lineTo(jewelX, jewelY + 5);
    ctx.lineTo(jewelX - 4.5, jewelY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Gold rope tie cinching the gift sack
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-29 + sackSway * 0.4, -40 + bob);
    ctx.quadraticCurveTo(-21, -37 + bob, -13, -41 + bob);
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(-21, -39 + bob, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Shaggy dark furry legs and curling green feet
    ctx.fillStyle = flash ? '#d9f99d' : '#365314';
    ctx.strokeStyle = flash ? '#ffffff' : '#1a2e05';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    roundRectPath(ctx, -16 + step * 0.5, -12, 10, 11, 3.5);
    roundRectPath(ctx, 5 - step * 0.5, -12, 10, 11, 3.5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = flash ? '#ecfccb' : '#4d7c0f';
    ctx.beginPath();
    ctx.ellipse(-10 + step * 0.5, -2.5, 8, 3.6, -0.05, 0, Math.PI * 2);
    ctx.ellipse(11 - step * 0.5, -2.5, 8.5, 3.6, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Bright velvet crimson stolen Santa coat torso
    const coatGrad = ctx.createLinearGradient(-22, -40 + bob, 22, -8 + bob);
    if (flash) {
      coatGrad.addColorStop(0, '#ffffff');
      coatGrad.addColorStop(1, '#fecaca');
    } else if (enraged) {
      coatGrad.addColorStop(0, '#ef4444');
      coatGrad.addColorStop(0.55, '#b91c1c');
      coatGrad.addColorStop(1, '#450a0a');
    } else {
      coatGrad.addColorStop(0, '#ef4444');
      coatGrad.addColorStop(0.5, '#dc2626');
      coatGrad.addColorStop(1, '#7f1d1d');
    }
    ctx.fillStyle = coatGrad;
    ctx.beginPath();
    ctx.moveTo(-17, -40 + bob);
    ctx.bezierCurveTo(-24, -28 + bob * 0.7, -26, -15 + bob * 0.3, -22, -9 + bob * 0.2);
    ctx.lineTo(22, -9 + bob * 0.2);
    ctx.bezierCurveTo(26, -15 + bob * 0.3, 24, -28 + bob * 0.7, 17, -40 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = flash ? '#ffffff' : '#450a0a';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Fluffy white fur hem trim & center coat placket
    ctx.fillStyle = flash ? '#ffffff' : '#f8fafc';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    roundRectPath(ctx, -23.5, -13.5 + bob * 0.2, 47, 7, 3.5);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    roundRectPath(ctx, -4, -39 + bob, 8, 28 + bob * -0.8, 3);
    ctx.fill();
    ctx.stroke();

    // Black belt with ornate gold buckle & biome-tinted brooch
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-22.5, -24 + bob * 0.4, 45, 5.5);
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    roundRectPath(ctx, -6.5, -25.5 + bob * 0.4, 13, 8.5, 1.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-3.2, -23.2 + bob * 0.4, 6.4, 4);

    // Biome-tinted stolen brooch on coat chest
    ctx.fillStyle = flash ? '#ffffff' : theme.projectile;
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, -32.5 + bob * 0.8, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-1.2, -33.6 + bob * 0.8, 1.3, 0, Math.PI * 2);
    ctx.fill();

    // Arms with crimson sleeves, white fur cuffs, and green clawed hands
    const armSwing = windup ? -0.35 : Math.sin(this.animTime * (enraged ? 10 : 5)) * 0.16;
    const arms = [
      { sx: -16, sy: -35 + bob, ex: -26, ey: -22 + bob, dir: -1 },
      { sx: 15, sy: -35 + bob, ex: 27, ey: -24 + bob, dir: 1 },
    ];
    for (const arm of arms) {
      ctx.save();
      ctx.translate(arm.sx, arm.sy);
      ctx.rotate(armSwing * arm.dir);
      const ax = arm.ex - arm.sx;
      const ay = arm.ey - arm.sy;
      ctx.strokeStyle = flash ? '#ffffff' : '#dc2626';
      ctx.lineWidth = 8.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(ax, ay);
      ctx.stroke();

      // White fur cuff
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(ax, ay, 5.6, 4.2, 0.2 * arm.dir, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Shaggy lime-green clawed hand
      ctx.fillStyle = flash ? '#ecfccb' : '#65a30d';
      ctx.strokeStyle = '#1a2e05';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(ax + 3.5 * arm.dir, ay + 2, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Fluffy fur collar around neck
    ctx.fillStyle = flash ? '#ffffff' : '#f8fafc';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, -39 + bob, 18.5, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Expressive Grinch head & face: shaggy pear-shaped lime-green head
    const headGrad = ctx.createLinearGradient(-16, -66 + bob, 16, -34 + bob);
    if (flash) {
      headGrad.addColorStop(0, '#ffffff');
      headGrad.addColorStop(1, '#d9f99d');
    } else {
      headGrad.addColorStop(0, '#a3e635');
      headGrad.addColorStop(0.55, '#65a30d');
      headGrad.addColorStop(1, '#365314');
    }
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.moveTo(0, -64 + bob);
    ctx.bezierCurveTo(14, -64 + bob, 20, -56 + bob, 19, -49 + bob);
    // Furry right cheek tuft
    ctx.lineTo(25, -46 + bob);
    ctx.lineTo(18, -42 + bob);
    ctx.quadraticCurveTo(16, -35 + bob, 2, -35 + bob);
    ctx.quadraticCurveTo(-15, -35 + bob, -19, -42 + bob);
    // Furry left cheek tuft
    ctx.lineTo(-26, -45 + bob);
    ctx.lineTo(-19, -50 + bob);
    ctx.bezierCurveTo(-19, -58 + bob, -13, -64 + bob, 0, -64 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = flash ? '#ffffff' : '#1a2e05';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Lighter furry crown-of-cheek highlights
    ctx.fillStyle = flash ? '#ffffff' : 'rgba(217, 249, 157, 0.35)';
    ctx.beginPath();
    ctx.ellipse(-6, -54 + bob, 6.5, 3, -0.35, 0, Math.PI * 2);
    ctx.fill();

    // Piercing glowing yellow-gold slanted eyes with dark slit pupils
    const eyeGlow = ctx.createRadialGradient(8, -51 + bob, 2, 8, -51 + bob, 15);
    eyeGlow.addColorStop(0, enraged ? 'rgba(254, 240, 138, 0.52)' : 'rgba(253, 224, 71, 0.36)');
    eyeGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = eyeGlow;
    ctx.beginPath();
    ctx.arc(8, -51 + bob, 15, 0, Math.PI * 2);
    ctx.fill();

    // Left eye (far side of slight turn)
    ctx.fillStyle = enraged ? '#fef08a' : '#fde047';
    ctx.strokeStyle = '#1a2e05';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-4, -55 + bob);
    ctx.lineTo(6.5, -51.2 + bob);
    ctx.lineTo(4.5, -48.2 + bob);
    ctx.lineTo(-3.2, -50.2 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Right eye
    ctx.beginPath();
    ctx.moveTo(19, -54.5 + bob);
    ctx.lineTo(10.5, -51.2 + bob);
    ctx.lineTo(12.2, -48.2 + bob);
    ctx.lineTo(18.5, -50 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sharp dark slit pupils
    ctx.fillStyle = '#09030f';
    ctx.beginPath();
    ctx.ellipse(2.6, -51 + bob, 1.1, 2.4, 0.25, 0, Math.PI * 2);
    ctx.ellipse(14.8, -51 + bob, 1.1, 2.4, -0.25, 0, Math.PI * 2);
    ctx.fill();

    // Eye glints
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(1.8, -52 + bob, 0.9, 0, Math.PI * 2);
    ctx.arc(14, -52 + bob, 0.9, 0, Math.PI * 2);
    ctx.fill();

    // Menacing dark V-shaped furrowed eyebrows
    ctx.strokeStyle = '#1a2e05';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-8, -59 + bob);
    ctx.lineTo(8.5, -52.5 + bob);
    ctx.lineTo(21, -58.5 + bob);
    ctx.stroke();

    // Dark green snout / nose
    ctx.fillStyle = '#1a2e05';
    ctx.beginPath();
    ctx.ellipse(8.5, -47 + bob, 3.2, 2.2, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4d7c0f';
    ctx.beginPath();
    ctx.arc(7.6, -47.6 + bob, 0.9, 0, Math.PI * 2);
    ctx.fill();

    // Wide wicked crooked Grinch smirk with grinning white fangs
    ctx.strokeStyle = '#1a2e05';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-9, -42.5 + bob);
    ctx.quadraticCurveTo(6, -34.5 + bob, 19.5, -43.5 + bob);
    ctx.stroke();

    ctx.fillStyle = '#09030f';
    ctx.beginPath();
    ctx.moveTo(-7, -42 + bob);
    ctx.quadraticCurveTo(6, -34.5 + bob, 18.2, -42.8 + bob);
    ctx.quadraticCurveTo(6, -39.5 + bob, -7, -42 + bob);
    ctx.closePath();
    ctx.fill();

    // Grinning sharp white fangs
    ctx.fillStyle = '#f8fafc';
    const grinFangs = [-2, 3.5, 9, 14];
    for (let i = 0; i < grinFangs.length; i++) {
      const fx = grinFangs[i];
      const len = i === 1 || i === 2 ? 3.8 : 2.9;
      ctx.beginPath();
      ctx.moveTo(fx - 1.5, -41.1 + bob);
      ctx.lineTo(fx, -41.1 + len + bob);
      ctx.lineTo(fx + 1.5, -41.1 + bob);
      ctx.closePath();
      ctx.fill();
    }

    // Oversized stolen Santa hat perched atop the Grinch's head
    drawSantaHat(ctx, {
      x: -1,
      y: -62 + bob,
      width: 42,
      height: 28,
      tilt: -0.18,
      droop: Math.sin(this.animTime * (enraged ? 10 : 5)) * 4.5,
      withHolly: true,
      flash,
      pomScale: 1.15,
    });
  }

  private renderMechBoss(
    ctx: CanvasRenderingContext2D,
    flash: boolean,
    theme: EnemyBiomeTheme,
  ): void {
    const enraged = this.hp < this.maxHp * 0.5;
    const windup = this.actionState === 'windup';
    const leaping = this.actionState === 'leap';
    const bob = Math.sin(this.animTime * (enraged ? 8 : 4.5)) * (enraged ? 2.4 : 1.5);
    const step = leaping ? 3 : Math.sin(this.animTime * (enraged ? 11 : 6.2)) * 2.2;

    // Enraged overload aura
    if (enraged) {
      const auraR = 58 + Math.sin(this.animTime * 16) * 5;
      const aura = ctx.createRadialGradient(0, -34 + bob, 14, 0, -34 + bob, auraR);
      aura.addColorStop(0, 'rgba(249, 115, 22, 0.42)');
      aura.addColorStop(0.55, 'rgba(239, 68, 68, 0.24)');
      aura.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -34 + bob, auraR, 0, Math.PI * 2);
      ctx.fill();
    } else if (windup) {
      const glow = ctx.createRadialGradient(0, -34 + bob, 10, 0, -34 + bob, 44);
      glow.addColorStop(0, hexToRgba(theme.projectile, 0.32));
      glow.addColorStop(1, hexToRgba(theme.projectile, 0));
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -34 + bob, 44, 0, Math.PI * 2);
      ctx.fill();
    }

    // Twin jetpack thruster flames behind torso
    const flameLen = (leaping ? 24 : enraged ? 16 : 11) + Math.sin(this.animTime * 32) * 4;
    for (const tx of [-20, 20]) {
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      roundRectPath(ctx, tx - 5, -42 + bob, 10, 18, 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = enraged ? '#ef4444' : '#f97316';
      ctx.beginPath();
      ctx.moveTo(tx - 4.5, -24 + bob);
      ctx.lineTo(tx, -24 + bob + flameLen);
      ctx.lineTo(tx + 4.5, -24 + bob);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(tx - 2.3, -24 + bob);
      ctx.lineTo(tx, -24 + bob + flameLen * 0.62);
      ctx.lineTo(tx + 2.3, -24 + bob);
      ctx.closePath();
      ctx.fill();
    }

    // Articulated armored legs & hydraulic boots
    ctx.fillStyle = flash ? '#e2e8f0' : '#334155';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    roundRectPath(ctx, -18 + step * 0.5, -16, 13, 14, 2.5);
    roundRectPath(ctx, 5 - step * 0.5, -16, 13, 14, 2.5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = flash ? '#f8fafc' : '#475569';
    ctx.beginPath();
    roundRectPath(ctx, -20 + step * 0.5, -6, 17, 6, 2);
    roundRectPath(ctx, 3 - step * 0.5, -6, 17, 6, 2);
    ctx.fill();
    ctx.stroke();

    // Articulated shoulders & twin shoulder missile pods
    for (const side of [-1, 1] as const) {
      const podX = side < 0 ? -36 : 19;
      ctx.fillStyle = flash ? '#f8fafc' : '#334155';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      roundRectPath(ctx, podX, -58 + bob, 17, 19, 3);
      ctx.fill();
      ctx.stroke();

      // Biome trim stripe on shoulder pod
      ctx.fillStyle = flash ? '#ffffff' : theme.accent.trim;
      ctx.fillRect(podX + 2, -55 + bob, 13, 2.5);

      // Exposed warhead tips inside pod
      const warheadColor = windup || enraged ? '#f97316' : '#38bdf8';
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 2; col++) {
          ctx.fillStyle = (row + col) % 2 === 0 ? warheadColor : '#f97316';
          ctx.beginPath();
          ctx.arc(podX + 5.2 + col * 6.5, -48.5 + bob + row * 6, 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Heavy titanium armored torso
    const torsoGrad = ctx.createLinearGradient(-22, -52 + bob, 22, -12 + bob);
    if (flash) {
      torsoGrad.addColorStop(0, '#ffffff');
      torsoGrad.addColorStop(1, '#cbd5e1');
    } else {
      torsoGrad.addColorStop(0, '#94a3b8');
      torsoGrad.addColorStop(0.45, '#475569');
      torsoGrad.addColorStop(1, '#334155');
    }
    ctx.fillStyle = torsoGrad;
    ctx.strokeStyle = flash ? '#ffffff' : '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    roundRectPath(ctx, -23, -52 + bob, 46, 39, [7, 7, 5, 5]);
    ctx.fill();
    ctx.stroke();

    // Biome accent chest armor band & riveted steel plates
    ctx.fillStyle = flash ? '#ffffff' : theme.primary.mid;
    ctx.fillRect(-20, -49 + bob, 40, 4.5);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    roundRectPath(ctx, -18, -42 + bob, 36, 24, 4);
    ctx.stroke();

    const rivets: [number, number][] = [
      [-19, -46 + bob],
      [19, -46 + bob],
      [-19, -18 + bob],
      [19, -18 + bob],
    ];
    ctx.fillStyle = '#e2e8f0';
    for (const [rx, ry] of rivets) {
      ctx.beginPath();
      ctx.arc(rx, ry, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Spinning central reactor core
    const coreY = -30 + bob;
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, coreY, 10.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(0, coreY);
    ctx.rotate(this.animTime * (enraged ? 7 : 3.2));
    ctx.strokeStyle = enraged ? '#f97316' : theme.projectile;
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 9, Math.sin(a) * 9);
      ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = enraged ? '#ef4444' : theme.glow.bright;
    ctx.beginPath();
    ctx.arc(0, coreY, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-1.4, coreY - 1.4, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Heavy hydraulic arms
    for (const side of [-1, 1] as const) {
      const armX = side < 0 ? -30 : 21;
      const swing = Math.sin(this.animTime * 6 + side) * 2;
      ctx.fillStyle = flash ? '#e2e8f0' : '#475569';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      roundRectPath(ctx, armX, -38 + bob + swing, 9, 20, 3);
      ctx.fill();
      ctx.stroke();
    }

    // Armored mech head & scanning red-cyan optic visor
    ctx.fillStyle = flash ? '#ffffff' : '#64748b';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    roundRectPath(ctx, -16, -68 + bob, 32, 17, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    roundRectPath(ctx, -12, -62.5 + bob, 24, 6.5, 2);
    ctx.fill();

    // Horizontal scanning beam inside visor
    const scanX = Math.sin(this.animTime * (enraged ? 9 : 4.5)) * 7;
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-11, -60.5 + bob, 22, 2.5);
    ctx.fillStyle = enraged ? '#ef4444' : '#f97316';
    ctx.beginPath();
    roundRectPath(ctx, scanX - 4.5, -61.5 + bob, 9, 4.5, 1.5);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(scanX, -59.2 + bob, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Mini welded festive Santa hat perched on mech head
    drawSantaHat(ctx, {
      x: -1,
      y: -67 + bob,
      width: 24,
      height: 18,
      tilt: 0.14,
      droop: Math.sin(this.animTime * 5) * 2.2,
      flash,
      pomScale: 0.9,
    });
  }

  private renderFrostBoss(
    ctx: CanvasRenderingContext2D,
    flash: boolean,
    theme: EnemyBiomeTheme,
  ): void {
    const enraged = this.hp < this.maxHp * 0.5;
    const windup = this.actionState === 'windup';
    const bob = Math.sin(this.animTime * (enraged ? 7.2 : 3.8)) * (enraged ? 3 : 2.1);

    // Enraged blizzard aura
    if (enraged || windup) {
      const auraR = enraged ? 58 + Math.sin(this.animTime * 14) * 5 : 46;
      const aura = ctx.createRadialGradient(0, -34 + bob, 12, 0, -34 + bob, auraR);
      aura.addColorStop(0, enraged ? 'rgba(186, 230, 253, 0.45)' : 'rgba(56, 189, 248, 0.32)');
      aura.addColorStop(0.6, 'rgba(2, 132, 199, 0.22)');
      aura.addColorStop(1, 'rgba(2, 132, 199, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -34 + bob, auraR, 0, Math.PI * 2);
      ctx.fill();
    }

    // Flowing royal frost cloak
    const cloakWave = Math.sin(this.animTime * (enraged ? 9 : 5)) * 4;
    const cloakGrad = ctx.createLinearGradient(-18, -50 + bob, -40, 0);
    if (flash) {
      cloakGrad.addColorStop(0, '#ffffff');
      cloakGrad.addColorStop(1, '#e0f2fe');
    } else {
      cloakGrad.addColorStop(0, '#0284c7');
      cloakGrad.addColorStop(0.6, '#0369a1');
      cloakGrad.addColorStop(1, '#0c4a6e');
    }
    ctx.fillStyle = cloakGrad;
    ctx.beginPath();
    ctx.moveTo(-16, -48 + bob);
    ctx.quadraticCurveTo(-36, -28 + bob, -38 + cloakWave * 0.4, -4 + cloakWave * 0.4);
    ctx.lineTo(-22, -9 + cloakWave * 0.3);
    ctx.lineTo(-10, -2);
    ctx.lineTo(14, -3);
    ctx.lineTo(28 + cloakWave * 0.3, -6 - cloakWave * 0.3);
    ctx.quadraticCurveTo(30, -28 + bob, 16, -48 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = flash ? '#ffffff' : theme.accent.trim;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Crystalline sovereign body/gown
    const bodyGrad = ctx.createLinearGradient(-18, -56 + bob, 18, -4);
    if (flash) {
      bodyGrad.addColorStop(0, '#ffffff');
      bodyGrad.addColorStop(1, '#e0f2fe');
    } else {
      bodyGrad.addColorStop(0, '#f0f9ff');
      bodyGrad.addColorStop(0.45, '#7dd3fc');
      bodyGrad.addColorStop(1, '#0284c7');
    }
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = flash ? '#ffffff' : '#0369a1';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -54 + bob);
    ctx.lineTo(18, -40 + bob);
    ctx.lineTo(23, -8 + bob * 0.3);
    ctx.lineTo(0, -2);
    ctx.lineTo(-23, -8 + bob * 0.3);
    ctx.lineTo(-18, -40 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing frost core with biome accent glint
    const coreY = -30 + bob;
    ctx.fillStyle = enraged ? '#e0f2fe' : theme.projectile;
    ctx.strokeStyle = '#f0f9ff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, coreY - 9);
    ctx.lineTo(7, coreY);
    ctx.lineTo(0, coreY + 9);
    ctx.lineTo(-7, coreY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, coreY, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Crystalline head & sovereign eyes
    ctx.fillStyle = flash ? '#ffffff' : '#f0f9ff';
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, -52 + bob, 13.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Jagged ice crown horns
    ctx.fillStyle = flash ? '#ffffff' : '#7dd3fc';
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-14, -58 + bob);
    ctx.lineTo(-20, -78 + bob);
    ctx.lineTo(-7, -64 + bob);
    ctx.lineTo(0, -83 + bob);
    ctx.lineTo(7, -64 + bob);
    ctx.lineTo(20, -78 + bob);
    ctx.lineTo(14, -58 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Piercing frost eyes
    ctx.fillStyle = enraged ? '#38bdf8' : '#0284c7';
    ctx.beginPath();
    ctx.moveTo(-6, -54 + bob);
    ctx.lineTo(-1, -51.5 + bob);
    ctx.lineTo(-6, -49.5 + bob);
    ctx.closePath();
    ctx.moveTo(10, -54 + bob);
    ctx.lineTo(4, -51.5 + bob);
    ctx.lineTo(10, -49.5 + bob);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-3.5, -51.7 + bob, 1.2, 0, Math.PI * 2);
    ctx.arc(7.5, -51.7 + bob, 1.2, 0, Math.PI * 2);
    ctx.fill();

    // 4 orbiting ice crystal shards
    for (let i = 0; i < 4; i++) {
      const a = this.animTime * (enraged ? 3.8 : 2.3) + (i * Math.PI * 2) / 4;
      const sx = Math.cos(a) * 34;
      const sy = -34 + bob + Math.sin(a) * 16;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(a + Math.PI * 0.5);
      ctx.fillStyle = i % 2 === 0 ? '#7dd3fc' : '#f0f9ff';
      ctx.strokeStyle = i % 2 === 0 ? '#0284c7' : theme.projectile;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(4.2, 0);
      ctx.lineTo(0, 8);
      ctx.lineTo(-4.2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Festive frost-trimmed Santa hat with holly accent
    drawSantaHat(ctx, {
      x: 1,
      y: -63 + bob,
      width: 24,
      height: 18,
      tilt: -0.14,
      droop: Math.sin(this.animTime * 4.2) * 2.5,
      withHolly: true,
      flash,
      pomScale: 0.9,
    });
  }

  private renderMagmaBoss(
    ctx: CanvasRenderingContext2D,
    flash: boolean,
    theme: EnemyBiomeTheme,
  ): void {
    const enraged = this.hp < this.maxHp * 0.5;
    const windup = this.actionState === 'windup';
    const charging = this.actionState === 'charge';
    const bob = Math.sin(this.animTime * (enraged ? 7.8 : 4.2)) * (enraged ? 2.6 : 1.7);
    const step = charging ? 3 : Math.sin(this.animTime * (enraged ? 10 : 6)) * 2;

    // Enraged superheated corona
    if (enraged || windup || charging) {
      const auraR = enraged ? 60 + Math.sin(this.animTime * 15) * 6 : 48;
      const aura = ctx.createRadialGradient(0, -34 + bob, 14, 0, -34 + bob, auraR);
      aura.addColorStop(0, 'rgba(250, 204, 21, 0.36)');
      aura.addColorStop(0.55, 'rgba(249, 115, 22, 0.30)');
      aura.addColorStop(1, 'rgba(28, 25, 23, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -34 + bob, auraR, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rising ember sparks
    for (let i = 0; i < 4; i++) {
      const pt = (this.animTime * (enraged ? 1.5 : 0.9) + i * 0.27) % 1;
      const ex = Math.sin(i * 2.3 + this.animTime * 2.5) * 24;
      const ey = -12 - pt * 66;
      ctx.fillStyle = i % 2 === 0 ? '#facc15' : '#f97316';
      ctx.globalAlpha = 1 - pt;
      ctx.beginPath();
      ctx.arc(ex, ey, 2.2 * (1 - pt * 0.4), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Obsidian legs & feet
    ctx.fillStyle = flash ? '#e7e5e4' : '#1c1917';
    ctx.strokeStyle = '#44403c';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    roundRectPath(ctx, -21 + step * 0.5, -14, 15, 14, 3);
    roundRectPath(ctx, 6 - step * 0.5, -14, 15, 14, 3);
    ctx.fill();
    ctx.stroke();

    // Twin massive molten hammer fists
    const fistLift = windup ? -14 : charging ? 4 : Math.sin(this.animTime * 5) * 3;
    for (const side of [-1, 1] as const) {
      const fx = side < 0 ? -42 : 24;
      const fy = -34 + bob + fistLift;
      ctx.fillStyle = flash ? '#fafaf9' : '#44403c';
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      roundRectPath(ctx, fx, fy, 18, 22, 4);
      ctx.fill();
      ctx.stroke();

      // Molten striking face glow
      ctx.fillStyle = enraged ? '#facc15' : '#f97316';
      ctx.fillRect(fx + 2, fy + 16, 14, 4);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(fx + 4, fy + 7, 10, 3);
    }

    // Cracked obsidian titan torso
    const torsoGrad = ctx.createLinearGradient(-26, -54 + bob, 26, -8 + bob);
    if (flash) {
      torsoGrad.addColorStop(0, '#ffffff');
      torsoGrad.addColorStop(1, '#fed7aa');
    } else {
      torsoGrad.addColorStop(0, '#44403c');
      torsoGrad.addColorStop(0.5, '#292524');
      torsoGrad.addColorStop(1, '#1c1917');
    }
    ctx.fillStyle = torsoGrad;
    ctx.strokeStyle = flash ? '#ffffff' : '#0c0a09';
    ctx.lineWidth = 2;
    ctx.beginPath();
    roundRectPath(ctx, -27, -54 + bob, 54, 42, [10, 10, 6, 6]);
    ctx.fill();
    ctx.stroke();

    // Glowing pulsing lava fissures across chest & biome accent glow
    ctx.strokeStyle = enraged ? '#facc15' : '#f97316';
    ctx.lineWidth = enraged ? 3 : 2.3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-18, -46 + bob);
    ctx.lineTo(-8, -34 + bob);
    ctx.lineTo(-14, -18 + bob);
    ctx.moveTo(16, -46 + bob);
    ctx.lineTo(8, -32 + bob);
    ctx.lineTo(15, -18 + bob);
    ctx.stroke();

    // Furnace core ring tinted by biome projectile color
    const coreY = -31 + bob;
    ctx.fillStyle = '#f97316';
    ctx.strokeStyle = theme.projectile;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, coreY, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(0, coreY, 5.2, 0, Math.PI * 2);
    ctx.fill();

    // Horned obsidian head & blazing furnace visor eyes
    ctx.fillStyle = flash ? '#ffffff' : '#292524';
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    roundRectPath(ctx, -16, -68 + bob, 32, 18, 5);
    ctx.fill();
    ctx.stroke();

    // Curved volcanic horns
    ctx.fillStyle = flash ? '#fed7aa' : '#44403c';
    ctx.beginPath();
    ctx.moveTo(-14, -66 + bob);
    ctx.lineTo(-24, -78 + bob);
    ctx.lineTo(-8, -68 + bob);
    ctx.closePath();
    ctx.moveTo(14, -66 + bob);
    ctx.lineTo(24, -78 + bob);
    ctx.lineTo(8, -68 + bob);
    ctx.closePath();
    ctx.fill();

    // Blazing furnace eyes
    ctx.fillStyle = '#1c1917';
    ctx.beginPath();
    roundRectPath(ctx, -12, -62 + bob, 24, 6.5, 2);
    ctx.fill();
    ctx.fillStyle = enraged ? '#fef08a' : '#f97316';
    ctx.fillRect(-10, -60.5 + bob, 8, 3.5);
    ctx.fillRect(2, -60.5 + bob, 8, 3.5);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-8, -60 + bob, 4, 2.2);
    ctx.fillRect(4, -60 + bob, 4, 2.2);

    // Tiny fire-proof Santa cap perched atop volcanic helm
    drawSantaHat(ctx, {
      x: 0,
      y: -67 + bob,
      width: 24,
      height: 17,
      tilt: -0.14,
      droop: Math.sin(this.animTime * 4.8) * 2,
      flash,
      pomScale: 0.9,
    });
  }

  private renderVoidBoss(
    ctx: CanvasRenderingContext2D,
    flash: boolean,
    theme: EnemyBiomeTheme,
  ): void {
    const enraged = this.hp < this.maxHp * 0.5;
    const windup = this.actionState === 'windup';
    const cy = -36 + Math.sin(this.animTime * (enraged ? 7 : 4)) * 2.5;

    // Outer cosmic distortion aura
    const auraR = enraged ? 62 + Math.sin(this.animTime * 14) * 5 : windup ? 52 : 46;
    const aura = ctx.createRadialGradient(0, cy, 12, 0, cy, auraR);
    aura.addColorStop(0, enraged ? 'rgba(232, 121, 249, 0.4)' : 'rgba(76, 29, 149, 0.36)');
    aura.addColorStop(0.55, hexToRgba(theme.projectile, 0.22));
    aura.addColorStop(1, 'rgba(30, 27, 75, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, cy, auraR, 0, Math.PI * 2);
    ctx.fill();

    // Rotating violet-gold geometric halo rings
    ctx.save();
    ctx.translate(0, cy);
    ctx.rotate(this.animTime * (enraged ? 2.4 : 1.3));
    ctx.strokeStyle = flash ? '#ffffff' : '#facc15';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 38, 22, 0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(0, cy);
    ctx.rotate(-this.animTime * (enraged ? 2.8 : 1.6));
    ctx.strokeStyle = flash ? '#ffffff' : '#c084fc';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 34, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // 4 orbiting void-crystal tendrils
    for (let i = 0; i < 4; i++) {
      const a = this.animTime * (enraged ? 3.2 : 1.9) + (i * Math.PI * 2) / 4;
      const tx = Math.cos(a) * 32;
      const ty = cy + Math.sin(a) * 24;
      ctx.strokeStyle = flash ? '#ffffff' : '#4c1d95';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 18, cy + Math.sin(a) * 14);
      ctx.quadraticCurveTo(tx * 0.72, cy + (ty - cy) * 1.18, tx, ty);
      ctx.stroke();

      ctx.fillStyle = i % 2 === 0 ? '#c084fc' : theme.projectile;
      ctx.beginPath();
      ctx.moveTo(tx, ty - 6);
      ctx.lineTo(tx + 4.5, ty);
      ctx.lineTo(tx, ty + 6);
      ctx.lineTo(tx - 4.5, ty);
      ctx.closePath();
      ctx.fill();
    }

    // Cosmic eye sphere shell
    const shellGrad = ctx.createRadialGradient(-8, cy - 8, 4, 0, cy, 27);
    if (flash) {
      shellGrad.addColorStop(0, '#ffffff');
      shellGrad.addColorStop(1, '#e9d5ff');
    } else {
      shellGrad.addColorStop(0, '#4c1d95');
      shellGrad.addColorStop(0.65, '#1e1b4b');
      shellGrad.addColorStop(1, '#09030f');
    }
    ctx.fillStyle = shellGrad;
    ctx.strokeStyle = flash ? '#ffffff' : theme.accent.trim;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, cy, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner bright sclera disk
    ctx.fillStyle = flash ? '#ffffff' : '#f5f3ff';
    ctx.beginPath();
    ctx.ellipse(0, cy, 19, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Player-tracking crimson-violet iris (compensate horizontal ctx.scale(this.facing, 1))
    const lookX = this.aimDirX * this.facing * 7;
    const lookY = this.aimDirY * 4.5;
    ctx.fillStyle = enraged ? '#e11d48' : '#7e22ce';
    ctx.beginPath();
    ctx.arc(lookX, cy + lookY, 8.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = enraged ? '#f43f5e' : '#c084fc';
    ctx.beginPath();
    ctx.arc(lookX, cy + lookY, 6, 0, Math.PI * 2);
    ctx.fill();

    // Slit void pupil
    ctx.fillStyle = '#09030f';
    ctx.beginPath();
    ctx.ellipse(lookX, cy + lookY, 2.2, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cosmic star highlight glint
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(lookX - 2.6, cy + lookY - 2.6, 2, 0, Math.PI * 2);
    ctx.fill();

    // Tiny tilted cosmic Santa hat
    drawSantaHat(ctx, {
      x: 4,
      y: cy - 24,
      width: 24,
      height: 18,
      tilt: 0.22,
      droop: Math.sin(this.animTime * 4.6) * 2.5,
      flash,
      pomScale: 0.9,
    });
  }
}
