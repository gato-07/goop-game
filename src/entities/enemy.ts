import { approach, normalize } from '../engine/math';
import { moveAndCollideTopDown } from '../engine/physics';
import type { ElementType, EnemyKind, Facing, ParsedLevel, Rect } from '../engine/types';

export interface EnemyProjectileSpawn {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  color: string;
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

export class Enemy {
  public readonly id: number;
  public readonly kind: EnemyKind;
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
  public readonly scoreValue: number;
  public readonly stompImmune: boolean;

  public dead = false;
  public hurtFlashTimer = 0;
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
  private acidTickDamage = 5;
  private burnTickDamage = 6;

  private aiTimer = 0;
  private actionState: 'patrol' | 'windup' | 'charge' | 'leap' = 'patrol';
  private animTime = 0;
  private jumpTimer = 0;
  private jumpDuration = 0.46;
  private leapDirX = 0;
  private leapDirY = 0;
  private bossPatternIndex = 0;
  private bossAttackKind: 'ring' | 'spread' = 'spread';

  constructor(id: number, kind: EnemyKind, x: number, y: number) {
    this.id = id;
    this.kind = kind;

    switch (kind) {
      case 'crawler':
        this.w = 28;
        this.h = 24;
        this.hp = 30;
        this.contactDamage = 10;
        this.scoreValue = 100;
        this.stompImmune = false;
        break;
      case 'jumper':
        this.w = 28;
        this.h = 26;
        this.hp = 40;
        this.contactDamage = 10;
        this.scoreValue = 150;
        this.stompImmune = false;
        break;
      case 'spitter':
        this.w = 30;
        this.h = 34;
        this.hp = 50;
        this.contactDamage = 10;
        this.scoreValue = 200;
        this.stompImmune = false;
        break;
      case 'charger':
        this.w = 36;
        this.h = 30;
        this.hp = 70;
        this.contactDamage = 12;
        this.scoreValue = 250;
        this.stompImmune = true;
        break;
      case 'boss':
        this.w = 64;
        this.h = 68;
        this.hp = 360;
        this.contactDamage = 12;
        this.scoreValue = 1500;
        this.stompImmune = false;
        break;
    }

    this.maxHp = this.hp;
    // Center spawn on tile center (x, y)
    this.x = x - this.w * 0.5;
    this.y = y - this.h * 0.5;
    this.aiTimer = 0.6 + Math.random() * 0.8;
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
        this.acidTickDamage = Math.max(1, Math.round(5 * elementalDamageMult));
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
        this.burnTickDamage = Math.max(1, Math.round(6 * elementalDamageMult));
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
    const kbResist = this.kind === 'boss' ? 0.25 : this.kind === 'charger' ? 0.5 : 1;
    this.vx = knockX * kbResist;
    this.vy = knockY * kbResist;
    if (this.hp <= 0) {
      this.dead = true;
    }
    return this.dead;
  }

  update(dt: number, playerRect: Rect, level: ParsedLevel): EnemyUpdateOutput {
    const projectiles: EnemyProjectileSpawn[] = [];
    let landedShockwave = false;
    if (this.dead) return { projectiles, landedShockwave };

    this.animTime += dt;
    if (this.hurtFlashTimer > 0) this.hurtFlashTimer = Math.max(0, this.hurtFlashTimer - dt);

    // Frozen enemies halt AI & motion cleanly
    if (this.frozen) {
      this.vx = approach(this.vx, 0, 900 * dt);
      this.vy = approach(this.vy, 0, 900 * dt);
      this.jumpZ = approach(this.jumpZ, 0, 220 * dt);
      return { projectiles, landedShockwave };
    }

    const playerCx = playerRect.x + playerRect.w * 0.5;
    const playerCy = playerRect.y + playerRect.h * 0.5;
    const dx = playerCx - this.centerX;
    const dy = playerCy - this.centerY;
    const dist = Math.hypot(dx, dy);
    const dirToPlayer = normalize(dx, dy);
    const speedMult = this.chilled ? 0.65 : 1.0;

    if (this.hurtFlashTimer > 0) {
      this.vx = approach(this.vx, 0, 600 * dt);
      this.vy = approach(this.vy, 0, 600 * dt);
      if (this.kind !== 'jumper' && this.kind !== 'boss') {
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
          const retreat = normalize(-dirToPlayer.x * 0.8 + tangentX * 0.5, -dirToPlayer.y * 0.8 + tangentY * 0.5);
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
            damage: 10,
            color: '#c084fc',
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
                  damage: 10,
                  color: enraged ? '#fb7185' : '#a855f7',
                });
              }
            } else {
              const baseAngle = Math.atan2(dy, dx);
              const offsets = enraged
                ? [-0.42, -0.21, 0, 0.21, 0.42]
                : [-0.26, 0, 0.26];
              const orbSpeed = enraged ? 310 : 265;
              for (const offset of offsets) {
                const a = baseAngle + offset;
                projectiles.push({
                  x: this.centerX + Math.cos(a) * 28,
                  y: this.centerY + Math.sin(a) * 28,
                  vx: Math.cos(a) * orbSpeed,
                  vy: Math.sin(a) * orbSpeed,
                  radius: 8,
                  damage: 10,
                  color: enraged ? '#fb7185' : '#c084fc',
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
                damage: 10,
                color: '#f43f5e',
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
    }

    const move = moveAndCollideTopDown(this, level, dt);
    moveHitWall = move.hitX || move.hitY;

    if (this.kind === 'charger' && this.actionState === 'charge' && moveHitWall) {
      this.actionState = 'patrol';
      this.aiTimer = 1.1;
      this.vx = 0;
      this.vy = 0;
    }

    return { projectiles, landedShockwave };
  }

  render(ctx: CanvasRenderingContext2D): void {
    if (this.dead) return;
    const flash = this.hurtFlashTimer > 0;
    const cx = this.centerX;
    const bottomY = this.y + this.h;

    this.renderGroundShadow(ctx, cx, bottomY);

    // Charger telegraph aim line
    if (this.kind === 'charger' && this.actionState === 'windup') {
      ctx.save();
      const pulse = 0.55 + Math.sin(this.animTime * 28) * 0.35;
      ctx.strokeStyle = `rgba(249, 115, 22, ${pulse.toFixed(3)})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(this.centerX, this.centerY);
      ctx.lineTo(this.centerX + this.chargeDirX * 220, this.centerY + this.chargeDirY * 220);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(cx, bottomY - this.jumpZ);
    ctx.scale(this.facing, 1);

    if (this.kind === 'crawler') {
      this.renderCrawler(ctx, flash);
    } else if (this.kind === 'jumper') {
      this.renderJumper(ctx, flash);
    } else if (this.kind === 'spitter') {
      this.renderSpitter(ctx, flash);
    } else if (this.kind === 'charger') {
      this.renderCharger(ctx, flash);
    } else if (this.kind === 'boss') {
      this.renderBoss(ctx, flash);
    }

    ctx.restore();

    this.renderStatusEffects(ctx, cx, bottomY - this.jumpZ);

    // Small health bar for damaged non-boss enemies
    if (this.kind !== 'boss' && this.hp < this.maxHp) {
      const barW = this.w + 4;
      const bx = this.x - 2;
      const by = this.y - this.jumpZ - 10;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
      ctx.fillRect(bx, by, barW, 5);
      ctx.fillStyle = this.corroded ? '#4ade80' : '#ef4444';
      ctx.fillRect(bx + 1, by + 1, (barW - 2) * (this.hp / this.maxHp), 3);
    }
  }

  private renderStatusEffects(ctx: CanvasRenderingContext2D, cx: number, bodyBottomY: number): void {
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
  }

  private renderGroundShadow(ctx: CanvasRenderingContext2D, cx: number, bottomY: number): void {
    ctx.save();
    if (this.jumpZ <= 1) {
      const rx = this.w * 0.52;
      const ry = this.kind === 'boss' ? 8 : 4.2;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.32)';
      ctx.beginPath();
      ctx.ellipse(cx, bottomY - 0.5, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const airFactor = Math.max(0.35, 1 - this.jumpZ / 95);
      const rx = this.w * 0.42 * airFactor;
      const ry = (this.kind === 'boss' ? 6 : 3.2) * airFactor;
      ctx.fillStyle = `rgba(2, 6, 23, ${(0.24 * airFactor).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(cx, bottomY + 1.5, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private renderCrawler(ctx: CanvasRenderingContext2D, flash: boolean): void {
    const bob = Math.sin(this.animTime * 11) * 1.1;
    const scuttle = this.animTime * 18;

    // Dark underbelly
    ctx.fillStyle = flash ? '#fecaca' : '#2a0808';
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
      ctx.strokeStyle = flash ? '#fda4af' : '#7f1d1d';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(bx, -5.5);
      ctx.lineTo(bx + stride * 0.55 - 1, -3.2 - lift * 0.6);
      ctx.lineTo(bx + stride, -lift);
      ctx.stroke();

      ctx.strokeStyle = flash ? '#ffffff' : '#b91c1c';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(bx, -5.5);
      ctx.lineTo(bx + stride * 0.55 - 1, -3.2 - lift * 0.6);
      ctx.stroke();
    }

    // Animated mandibles/pincers
    const snap = Math.sin(this.animTime * 10) * 1.2;
    ctx.strokeStyle = flash ? '#ffffff' : '#e2e8f0';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(11, -6 + bob * 0.4);
    ctx.quadraticCurveTo(16.5, -5.2 + snap, 15.2, -2.5 + snap * 0.5);
    ctx.moveTo(10.2, -7.8 + bob * 0.4);
    ctx.quadraticCurveTo(17, -9 - snap * 0.7, 16, -6 - snap * 0.5);
    ctx.stroke();

    // Segmented glossy crimson beetle-slime shell
    const shellGrad = ctx.createLinearGradient(-4, -23 + bob, 4, -4);
    if (flash) {
      shellGrad.addColorStop(0, '#ffffff');
      shellGrad.addColorStop(1, '#fecaca');
    } else {
      shellGrad.addColorStop(0, '#fb7185');
      shellGrad.addColorStop(0.26, '#ef4444');
      shellGrad.addColorStop(0.68, '#b91c1c');
      shellGrad.addColorStop(1, '#7f1d1d');
    }

    ctx.fillStyle = shellGrad;
    ctx.beginPath();
    ctx.moveTo(-14.2, -6.5 + bob * 0.3);
    ctx.bezierCurveTo(-14.8, -19.5 + bob, -5.5, -24 + bob, 2, -22.2 + bob);
    ctx.bezierCurveTo(10.2, -20.5 + bob, 14.5, -14.2 + bob, 13.8, -6.5 + bob * 0.3);
    ctx.closePath();
    ctx.fill();

    // Dark carapace segment seams & coral rims
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-14.2, -6.5 + bob * 0.3);
    ctx.bezierCurveTo(-14.8, -19.5 + bob, -5.5, -24 + bob, 2, -22.2 + bob);
    ctx.bezierCurveTo(10.2, -20.5 + bob, 14.5, -14.2 + bob, 13.8, -6.5 + bob * 0.3);
    ctx.closePath();
    ctx.clip();

    const seams = [-5.5, 2.5];
    for (const sx of seams) {
      ctx.strokeStyle = flash ? '#fca5a5' : '#450a0a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sx - 2, -24 + bob);
      ctx.quadraticCurveTo(sx + 2.5, -14 + bob, sx - 1, -5);
      ctx.stroke();

      ctx.strokeStyle = flash ? '#ffffff' : 'rgba(254, 202, 202, 0.45)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(sx - 0.6, -24 + bob);
      ctx.quadraticCurveTo(sx + 3.8, -14 + bob, sx + 0.4, -5);
      ctx.stroke();
    }

    // Organic dark spots
    ctx.fillStyle = flash ? '#fecaca' : 'rgba(69, 10, 10, 0.55)';
    ctx.beginPath();
    ctx.ellipse(-9.5, -13 + bob * 0.7, 2.8, 2.1, -0.3, 0, Math.PI * 2);
    ctx.ellipse(-1.2, -16.5 + bob * 0.8, 2.5, 1.8, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Shell outline
    ctx.strokeStyle = flash ? '#ffffff' : '#450a0a';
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

    // Glowing amber eye under head plate
    ctx.fillStyle = '#450a0a';
    ctx.beginPath();
    ctx.ellipse(9.2, -11.5 + bob * 0.5, 3.6, 2.8, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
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
    ctx.strokeStyle = flash ? '#ffffff' : '#7f1d1d';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(8, -18 + bob);
    ctx.quadraticCurveTo(13, -24 + bob + tw1, 17, -23.5 + bob + tw1);
    ctx.moveTo(5.5, -19.5 + bob);
    ctx.quadraticCurveTo(9, -27 + bob + tw2, 13.5, -27.5 + bob + tw2);
    ctx.stroke();

    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(17, -23.5 + bob + tw1, 1.8, 0, Math.PI * 2);
    ctx.arc(13.5, -27.5 + bob + tw2, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  private renderJumper(ctx: CanvasRenderingContext2D, flash: boolean): void {
    const airborne = this.jumpZ > 4;
    const bob = airborne ? 0 : Math.sin(this.animTime * 6.5) * 1.8;
    const sacPuff = airborne ? 1.5 : 1 + Math.sin(this.animTime * 5.2) * 1.8;

    // Hind webbed legs (extended trailing when airborne, folded when grounded)
    ctx.fillStyle = flash ? '#dcfce7' : '#15803d';
    ctx.strokeStyle = flash ? '#ffffff' : '#052e16';
    ctx.lineWidth = 1.2;
    ctx.lineJoin = 'round';
    if (airborne) {
      // Stretched trailing webbed hind leg
      ctx.beginPath();
      ctx.moveTo(-7, -9);
      ctx.lineTo(-17, -2);
      ctx.lineTo(-22, 5);
      ctx.lineTo(-15, 3);
      ctx.lineTo(-11, -3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Extended forelimb
      ctx.beginPath();
      ctx.moveTo(8, -8);
      ctx.lineTo(15, -3);
      ctx.lineTo(12.5, -1);
      ctx.lineTo(6.5, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Folded muscular hind thigh + webbed foot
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
      sacGrad.addColorStop(1, '#dcfce7');
    } else {
      sacGrad.addColorStop(0, '#d9f99d');
      sacGrad.addColorStop(0.65, '#84cc16');
      sacGrad.addColorStop(1, '#4d7c0f');
    }
    ctx.fillStyle = sacGrad;
    ctx.beginPath();
    ctx.ellipse(8.2, -8.5 + bob * 0.8, 5.2 + sacPuff * 0.85, 4 + sacPuff * 0.65, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = flash ? '#ffffff' : '#14532d';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Plump toxic-green slime frog body
    const bodyGrad = ctx.createLinearGradient(-4, -24 + bob, 4, -2);
    if (flash) {
      bodyGrad.addColorStop(0, '#ffffff');
      bodyGrad.addColorStop(1, '#bbf7d0');
    } else {
      bodyGrad.addColorStop(0, '#86efac');
      bodyGrad.addColorStop(0.32, '#22c55e');
      bodyGrad.addColorStop(0.75, '#16a34a');
      bodyGrad.addColorStop(1, '#14532d');
    }

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-13.5, -7 + bob * 0.6);
    ctx.bezierCurveTo(-14.5, -20 + bob, -4, -24.5 + bob, 5, -22 + bob);
    ctx.bezierCurveTo(13, -19.5 + bob, 14.5, -12 + bob, 12.5, -6 + bob * 0.5);
    ctx.quadraticCurveTo(0, -2 + bob * 0.2, -13.5, -7 + bob * 0.6);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = flash ? '#ffffff' : '#052e16';
    ctx.lineWidth = 1.25;
    ctx.stroke();

    // Grounded forelegs tucked cleanly in front
    if (!airborne) {
      ctx.fillStyle = flash ? '#dcfce7' : '#16a34a';
      ctx.beginPath();
      ctx.roundRect(4, -5.5, 4.5, 5.8, 2);
      ctx.fill();
      ctx.stroke();
    }

    // Toxic dorsal spots
    ctx.fillStyle = flash ? '#bbf7d0' : '#14532d';
    ctx.beginPath();
    ctx.ellipse(-7, -15 + bob * 0.8, 2.8, 1.9, -0.35, 0, Math.PI * 2);
    ctx.ellipse(-1, -18.5 + bob * 0.9, 2.2, 1.6, 0.2, 0, Math.PI * 2);
    ctx.ellipse(-3, -11.5 + bob * 0.7, 1.8, 1.3, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = flash ? '#ffffff' : '#a3e635';
    ctx.beginPath();
    ctx.arc(-6.6, -15.4 + bob * 0.8, 0.75, 0, Math.PI * 2);
    ctx.arc(-0.8, -18.8 + bob * 0.9, 0.65, 0, Math.PI * 2);
    ctx.fill();

    // Mouth line
    ctx.strokeStyle = '#052e16';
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

    // Two bulging glossy perched eyes (back eye slightly recessed)
    const eyes = [
      { x: 1.5, y: -23.5 + bob, r: 4.3 },
      { x: 8.2, y: -22.2 + bob, r: 5 },
    ];
    for (const e of eyes) {
      ctx.fillStyle = flash ? '#ffffff' : '#15803d';
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r + 1.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#052e16';
      ctx.lineWidth = 0.9;
      ctx.stroke();

      // Horizontal frog pupil
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(e.x - 1.2, e.y - 1, 3.6, 2.2, 1);
      ctx.fill();

      // Wet highlight dot
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(e.x - 1.2, e.y - 1.5, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private renderSpitter(ctx: CanvasRenderingContext2D, flash: boolean): void {
    const charging = this.aiTimer < 0.45;
    const sway = Math.sin(this.animTime * (charging ? 11 : 4.2)) * (charging ? 2 : 1.1);
    const flare = charging ? 1.22 : 1;

    // Rooted creeping dark-violet base tendrils
    ctx.strokeStyle = flash ? '#f3e8ff' : '#3b0764';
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

    // Layered back violet petals/frills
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
        pGrad.addColorStop(1, '#e9d5ff');
      } else {
        pGrad.addColorStop(0, '#581c87');
        pGrad.addColorStop(0.6, '#9333ea');
        pGrad.addColorStop(1, charging ? '#f5d0fe' : '#c084fc');
      }
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.moveTo(pt.ax + sway * 0.4, pt.ay);
      ctx.quadraticCurveTo(pt.cx + sway, pt.cy, pt.tx + sway * 0.7, pt.ty);
      ctx.quadraticCurveTo(pt.ax + 2, pt.ay + 6, pt.ax + sway * 0.4, pt.ay);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#3b0764';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Bulbous mutated purple slime-plant body
    const bodyGrad = ctx.createLinearGradient(-8, -33, 8, -2);
    if (flash) {
      bodyGrad.addColorStop(0, '#ffffff');
      bodyGrad.addColorStop(1, '#e9d5ff');
    } else {
      bodyGrad.addColorStop(0, '#c084fc');
      bodyGrad.addColorStop(0.32, '#9333ea');
      bodyGrad.addColorStop(0.74, '#6b21a8');
      bodyGrad.addColorStop(1, '#3b0764');
    }

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-9.5, -1);
    ctx.bezierCurveTo(-11, -10, -14.5 + sway * 0.5, -21, -11.5 + sway * 0.8, -29.5);
    ctx.bezierCurveTo(-7 + sway, -35.5, 6 + sway, -35.5, 11 + sway * 0.8, -27);
    ctx.bezierCurveTo(14.5 + sway * 0.5, -19, 11.5, -9, 9.5, -1);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = flash ? '#ffffff' : '#2e1065';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Bioluminescent veins & glossy brow sheen
    ctx.strokeStyle = charging ? 'rgba(253, 224, 71, 0.58)' : 'rgba(216, 180, 254, 0.35)';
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
    ctx.fillStyle = flash ? '#f3e8ff' : '#7e22ce';
    ctx.beginPath();
    ctx.moveTo(-8 + sway * 0.5, -20);
    ctx.quadraticCurveTo(-17 * flare + sway, -21, -14 * flare + sway * 0.6, -12);
    ctx.quadraticCurveTo(-8, -14, -8 + sway * 0.5, -20);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#2e1065';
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
      mawGlow.addColorStop(0.35, 'rgba(253, 224, 71, 0.9)');
      mawGlow.addColorStop(0.7, 'rgba(244, 63, 94, 0.55)');
      mawGlow.addColorStop(1, 'rgba(244, 63, 94, 0)');
    } else {
      mawGlow.addColorStop(0, 'rgba(245, 208, 254, 0.9)');
      mawGlow.addColorStop(0.45, 'rgba(192, 132, 252, 0.55)');
      mawGlow.addColorStop(1, 'rgba(147, 51, 234, 0)');
    }
    ctx.fillStyle = mawGlow;
    ctx.beginPath();
    ctx.arc(mawX, mawY, haloR, 0, Math.PI * 2);
    ctx.fill();

    // Maw rim and core
    ctx.fillStyle = '#2e1065';
    ctx.beginPath();
    ctx.ellipse(mawX - 0.5, mawY, 5.2, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = charging ? '#fef08a' : '#e879f9';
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
    ctx.fillStyle = '#1e1b4b';
    ctx.beginPath();
    ctx.roundRect(-2 + sway * 0.7, -28, 10, 6.2, 2);
    ctx.fill();

    ctx.fillStyle = charging ? '#fef08a' : '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0 + sway * 0.7, -27);
    ctx.lineTo(6.8 + sway * 0.7, -24.5);
    ctx.lineTo(6.2 + sway * 0.7, -22.5);
    ctx.lineTo(0.2 + sway * 0.7, -23.2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#4c1d95';
    ctx.beginPath();
    ctx.arc(4.2 + sway * 0.7, -24.4, 1.3, 0, Math.PI * 2);
    ctx.fill();

    // Tiny animated dripping acid beads
    for (let i = 0; i < 3; i++) {
      const t = (this.animTime * (0.9 + i * 0.25) + i * 0.37) % 1;
      const dx = i === 0 ? mawX + 1.5 : i === 1 ? -11.5 * flare + sway * 0.6 : mawX - 3.5;
      const startY = i === 1 ? -12 : mawY + 5.5;
      const dy = startY + t * (i === 1 ? 11 : 14);
      const r = Math.max(0.6, (1 - t * 0.5) * 1.9);
      ctx.fillStyle = charging && i === 0 ? `rgba(253, 224, 71, ${(1 - t * 0.7).toFixed(2)})` : `rgba(216, 180, 254, ${(1 - t * 0.7).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(dx, dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private renderCharger(ctx: CanvasRenderingContext2D, flash: boolean): void {
    const windup = this.actionState === 'windup';
    const charging = this.actionState === 'charge';
    const activeCharge = windup || charging;
    const jitterX = windup ? Math.sin(this.animTime * 55) * 1.6 : 0;
    const bob = charging ? Math.sin(this.animTime * 26) * 1.4 : windup ? 1.5 : Math.sin(this.animTime * 8) * 0.8;

    ctx.save();
    ctx.translate(jitterX, 0);

    // Fiery radial heat glow during windup/charge
    if (activeCharge) {
      const heatR = charging ? 30 : 25;
      const heat = ctx.createRadialGradient(2, -16 + bob, 4, 2, -16 + bob, heatR);
      heat.addColorStop(0, 'rgba(254, 240, 138, 0.35)');
      heat.addColorStop(0.55, 'rgba(249, 115, 22, 0.32)');
      heat.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = heat;
      ctx.beginPath();
      ctx.arc(2, -16 + bob, heatR, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3 gleaming beveled metallic dorsal spikes (clear stomp-immunity cue)
    const spikeXs = [-11, 0, 10];
    for (const sx of spikeXs) {
      const topY = sx === 0 ? -40 + bob : -37.5 + bob;
      // Shaded back facet
      ctx.fillStyle = flash ? '#e2e8f0' : '#64748b';
      ctx.beginPath();
      ctx.moveTo(sx - 5.2, -26.5 + bob);
      ctx.lineTo(sx, topY);
      ctx.lineTo(sx, -26.5 + bob);
      ctx.closePath();
      ctx.fill();

      // Bright gleaming front facet
      ctx.fillStyle = flash ? '#ffffff' : activeCharge ? '#ffedd5' : '#f1f5f9';
      ctx.beginPath();
      ctx.moveTo(sx, topY);
      ctx.lineTo(sx + 5.2, -26.5 + bob);
      ctx.lineTo(sx, -26.5 + bob);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#0f172a';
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
    ctx.fillStyle = flash ? '#cbd5e1' : '#0f172a';
    ctx.beginPath();
    ctx.roundRect(-14 + hoofOff, -6, 7.5, 6.2, 2);
    ctx.roundRect(6 - hoofOff, -6, 7.5, 6.2, 2);
    ctx.fill();

    // Muscular metallic-slate bull-slime body
    const bodyGrad = ctx.createLinearGradient(-16, -29 + bob, 16, -2);
    if (flash) {
      bodyGrad.addColorStop(0, '#ffffff');
      bodyGrad.addColorStop(1, '#e2e8f0');
    } else if (activeCharge) {
      bodyGrad.addColorStop(0, '#f97316');
      bodyGrad.addColorStop(0.55, '#9a3412');
      bodyGrad.addColorStop(1, '#334155');
    } else {
      bodyGrad.addColorStop(0, '#64748b');
      bodyGrad.addColorStop(0.42, '#475569');
      bodyGrad.addColorStop(0.85, '#334155');
      bodyGrad.addColorStop(1, '#1e293b');
    }
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.roundRect(-18, -29 + bob, 36, 26, [11, 10, 6, 6]);
    ctx.fill();
    ctx.strokeStyle = flash ? '#ffffff' : '#0f172a';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Riveted shoulder & brow armor plates
    ctx.fillStyle = flash ? '#f8fafc' : '#334155';
    ctx.beginPath();
    ctx.roundRect(-15.5, -24 + bob, 15.5, 16, 4);
    ctx.roundRect(2.5, -26.5 + bob, 15, 11.5, 3.5);
    ctx.fill();

    ctx.strokeStyle = flash ? '#ffffff' : '#94a3b8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-14, -22.5 + bob);
    ctx.lineTo(-1.5, -22.5 + bob);
    ctx.moveTo(4, -25 + bob);
    ctx.lineTo(16, -25 + bob);
    ctx.stroke();

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.roundRect(-15.5, -24 + bob, 15.5, 16, 4);
    ctx.roundRect(2.5, -26.5 + bob, 15, 11.5, 3.5);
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
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(rx, ry, 1.05, 0, Math.PI * 2);
      ctx.fill();
    }

    // Curved sweeping ivory horn with shading & growth ridges
    const hornGrad = ctx.createLinearGradient(13, -13 + bob, 27, -26 + bob);
    hornGrad.addColorStop(0, '#d6d3d1');
    hornGrad.addColorStop(0.45, '#f5f5f4');
    hornGrad.addColorStop(1, '#ffffff');
    ctx.fillStyle = hornGrad;
    ctx.beginPath();
    ctx.moveTo(13, -17.5 + bob);
    ctx.quadraticCurveTo(22.5, -19.5 + bob, 27, -26.5 + bob);
    ctx.quadraticCurveTo(24.5, -14 + bob, 14.5, -10.5 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#44403c';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Growth ridge lines on horn
    ctx.strokeStyle = 'rgba(120, 113, 108, 0.55)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(17, -17 + bob);
    ctx.lineTo(18.2, -13.2 + bob);
    ctx.moveTo(20.8, -19 + bob);
    ctx.lineTo(22, -15.8 + bob);
    ctx.stroke();

    // Glowing ember eye
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(5.2, -21.2 + bob, 9, 5.2, 1.5);
    ctx.fill();
    ctx.fillStyle = activeCharge ? '#fef08a' : '#ef4444';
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
        ctx.fillStyle = `rgba(255, 237, 213, ${(1 - pt) * 0.85})`;
        ctx.beginPath();
        ctx.arc(px, py, 2 + pt * 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Fiery aerodynamic flare streaks during charge
    if (charging) {
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.82)';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-29, -20 + bob);
      ctx.lineTo(-16, -20 + bob);
      ctx.moveTo(-33, -10 + bob);
      ctx.lineTo(-19, -10 + bob);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(249, 115, 22, 0.72)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(27, -26.5 + bob);
      ctx.lineTo(13, -33 + bob);
      ctx.moveTo(24, -18 + bob);
      ctx.lineTo(10, -25 + bob);
      ctx.stroke();
    }

    ctx.restore();
  }

  private renderBoss(ctx: CanvasRenderingContext2D, flash: boolean): void {
    const enraged = this.hp <= this.maxHp * 0.5;
    const windup = this.actionState === 'windup';
    const bob = Math.sin(this.animTime * (enraged ? 7.5 : 4.2)) * (enraged ? 3.2 : 2.2);

    // Enraged crackling crimson/magenta aura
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

      // Deterministic crackling energy arcs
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
    capeGrad.addColorStop(0, enraged ? '#881337' : '#3b0764');
    capeGrad.addColorStop(0.7, enraged ? '#be123c' : '#581c87');
    capeGrad.addColorStop(1, enraged ? '#4c0519' : '#1e0536');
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

    // Gold/crimson frayed trim on mantle edge
    ctx.strokeStyle = enraged ? '#fda4af' : '#facc15';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-22, -52 + bob);
    ctx.quadraticCurveTo(-40, -32 + bob + capeWave * 0.5, -45, -10 + capeWave);
    ctx.stroke();

    // Imposing dark-amethyst slime monarch body with dripping bottom tendrils
    const drip1 = Math.sin(this.animTime * 4.1) * 1.8;
    const drip2 = Math.sin(this.animTime * 4.8 + 1.5) * 2.1;
    const drip3 = Math.sin(this.animTime * 5.2 + 3.2) * 1.7;
    const bodyGrad = ctx.createLinearGradient(-18, -64 + bob, 18, 0);
    if (flash) {
      bodyGrad.addColorStop(0, '#ffffff');
      bodyGrad.addColorStop(1, '#f3e8ff');
    } else if (enraged) {
      bodyGrad.addColorStop(0, '#e11d48');
      bodyGrad.addColorStop(0.45, '#881337');
      bodyGrad.addColorStop(1, '#2e0526');
    } else {
      bodyGrad.addColorStop(0, '#7e22ce');
      bodyGrad.addColorStop(0.45, '#581c87');
      bodyGrad.addColorStop(1, '#1e0536');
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

    ctx.strokeStyle = flash ? '#ffffff' : enraged ? '#4c0519' : '#1e0536';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Glossy slime brow highlights
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.beginPath();
    ctx.ellipse(-15, -52 + bob, 10, 4.2, -0.45, 0, Math.PI * 2);
    ctx.fill();

    // Glowing arcane runic markings on chest and flanks
    const runeColor = enraged || windup ? '#fde047' : '#c084fc';
    const runeGlowAlpha = windup ? 0.95 : 0.65 + Math.sin(this.animTime * 6) * 0.25;
    ctx.save();
    ctx.globalAlpha = Math.max(0.3, Math.min(1, runeGlowAlpha));
    ctx.strokeStyle = runeColor;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Central diamond rune
    ctx.beginPath();
    ctx.moveTo(0, -14 + bob);
    ctx.lineTo(-5, -8 + bob);
    ctx.lineTo(0, -2.5 + bob);
    ctx.lineTo(5, -8 + bob);
    ctx.closePath();
    ctx.stroke();
    // Flanking arc runes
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
      { x: 0, y: -63.3 + bob, r: 3.1, color: enraged ? '#ef4444' : '#38bdf8' },
      { x: -12, y: -63.3 + bob, r: 2.2, color: enraged ? '#fbbf24' : '#f43f5e' },
      { x: 12, y: -63.3 + bob, r: 2.2, color: enraged ? '#fbbf24' : '#f43f5e' },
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
    const eyeColor = enraged ? '#fef08a' : '#38bdf8';
    const eyeGlow = ctx.createRadialGradient(13, -41 + bob, 2, 13, -41 + bob, 16);
    eyeGlow.addColorStop(0, enraged ? 'rgba(254, 240, 138, 0.5)' : 'rgba(56, 189, 248, 0.45)');
    eyeGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = eyeGlow;
    ctx.beginPath();
    ctx.arc(13, -41 + bob, 16, 0, Math.PI * 2);
    ctx.fill();

    // Left eye
    ctx.fillStyle = eyeColor;
    ctx.beginPath();
    ctx.moveTo(1, -46 + bob);
    ctx.lineTo(13, -41.5 + bob);
    ctx.lineTo(12, -37 + bob);
    ctx.lineTo(2, -38.5 + bob);
    ctx.closePath();
    ctx.fill();
    // Right eye
    ctx.beginPath();
    ctx.moveTo(27, -45.5 + bob);
    ctx.lineTo(17, -41.5 + bob);
    ctx.lineTo(18, -37 + bob);
    ctx.lineTo(26.5, -38.8 + bob);
    ctx.closePath();
    ctx.fill();

    // Bright eye cores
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

    // Subtle glowing throat core inside grin
    ctx.fillStyle = enraged ? 'rgba(244, 63, 94, 0.55)' : 'rgba(168, 85, 247, 0.45)';
    ctx.beginPath();
    ctx.ellipse(8, -24 + bob, 9, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Irregular interlocking ivory fangs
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
  }
}
