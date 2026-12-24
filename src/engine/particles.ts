import { randRange } from './math';
import type { FloatingText, LightningArc, RingEffect, SlashEffect, WhipEffect } from './types';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
  shrink: boolean;
}

export class ParticleSystem {
  public particles: Particle[] = [];
  public texts: FloatingText[] = [];
  public slashes: SlashEffect[] = [];
  public whips: WhipEffect[] = [];
  public lightningArcs: LightningArc[] = [];
  public rings: RingEffect[] = [];

  clear(): void {
    this.particles = [];
    this.texts = [];
    this.slashes = [];
    this.whips = [];
    this.lightningArcs = [];
    this.rings = [];
  }

  burst(
    x: number,
    y: number,
    count: number,
    color: string,
    speedMin = 40,
    speedMax = 210,
    sizeMin = 2.5,
    sizeMax = 5.5,
    gravity = 0,
    lifeMin = 0.18,
    lifeMax = 0.45,
  ): void {
    for (let i = 0; i < count; i++) {
      const angle = randRange(0, Math.PI * 2);
      const speed = randRange(speedMin, speedMax);
      const life = randRange(lifeMin, lifeMax);
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (gravity > 0 ? randRange(10, 60) : 0),
        size: randRange(sizeMin, sizeMax),
        color,
        life,
        maxLife: life,
        gravity,
        shrink: true,
      });
    }
  }

  dust(x: number, y: number, color = '#cbd5e1', count = 6): void {
    for (let i = 0; i < count; i++) {
      const life = randRange(0.16, 0.32);
      this.particles.push({
        x: x + randRange(-8, 8),
        y: y + randRange(-8, 8),
        vx: randRange(-55, 55),
        vy: randRange(-55, 55),
        size: randRange(2.5, 5),
        color,
        life,
        maxLife: life,
        gravity: 0,
        shrink: true,
      });
    }
  }

  trail(x: number, y: number, color: string, size = 6): void {
    this.particles.push({
      x,
      y,
      vx: randRange(-15, 15),
      vy: randRange(-15, 15),
      size,
      color,
      life: 0.16,
      maxLife: 0.16,
      gravity: 0,
      shrink: true,
    });
  }

  addText(x: number, y: number, text: string, color = '#fef08a', scale = 1): void {
    this.texts.push({
      x,
      y,
      vy: -55,
      text,
      color,
      life: 0.65,
      maxLife: 0.65,
      scale,
    });
  }

  addSlash(slash: SlashEffect): void {
    this.slashes.push(slash);
  }

  addWhip(whip: WhipEffect): void {
    this.whips.push(whip);
  }

  addLightningArc(arc: LightningArc): void {
    this.lightningArcs.push(arc);
  }

  addRing(ring: RingEffect): void {
    this.rings.push(ring);
  }

  update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      if (p.gravity === 0) {
        const drag = Math.exp(-4.5 * dt);
        p.vx *= drag;
        p.vy *= drag;
      } else {
        p.vy += p.gravity * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.texts.splice(i, 1);
        continue;
      }
      t.y += t.vy * dt;
      t.vy *= 0.94;
    }

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.slashes.splice(i, 1);
      }
    }

    for (let i = this.whips.length - 1; i >= 0; i--) {
      const w = this.whips[i];
      w.life -= dt;
      if (w.life <= 0) {
        this.whips.splice(i, 1);
      }
    }

    for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
      const arc = this.lightningArcs[i];
      arc.life -= dt;
      if (arc.life <= 0) {
        this.lightningArcs.splice(i, 1);
      }
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.rings.splice(i, 1);
      }
    }
  }

  render(ctx: CanvasRenderingContext2D): void {
    // Expanding shockwave rings
    for (const r of this.rings) {
      const ratio = Math.max(0, r.life / r.maxLife);
      const progress = 1 - ratio;
      const radius = Math.max(1, r.maxRadius * progress);
      ctx.save();
      ctx.fillStyle = r.color;
      ctx.globalAlpha = ratio * 0.16;
      ctx.beginPath();
      ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = r.color;
      ctx.globalAlpha = Math.min(1, ratio * 1.25);
      ctx.lineWidth = Math.max(1.5, 5.5 * ratio + 1);
      ctx.beginPath();
      ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 360° directional crescent slashes
    for (const s of this.slashes) {
      const t = Math.max(0, s.life / s.maxLife);
      const halfArc = s.arc * 0.5;
      const color =
        s.color ?? (s.comboStep === 3 ? '#f97316' : s.comboStep === 2 ? '#38bdf8' : '#fde047');

      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      ctx.lineCap = 'round';

      // Subtle translucent crescent fill
      ctx.globalAlpha = Math.min(0.28, t * 0.36);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, 0, s.radius, -halfArc, halfArc);
      ctx.arc(-s.radius * 0.14, 0, s.radius * 0.78, halfArc, -halfArc, true);
      ctx.closePath();
      ctx.fill();

      // Glowing outer crescent arc
      ctx.globalAlpha = Math.min(1, t * 1.4);
      ctx.strokeStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 10 * t + 3;
      ctx.lineWidth = (s.comboStep === 3 ? 11 : 7.5) * t + 2;
      ctx.beginPath();
      ctx.arc(0, 0, s.radius, -halfArc, halfArc);
      ctx.stroke();

      // Crisp bright white inner edge
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.8, (s.comboStep === 3 ? 4 : 2.6) * t);
      ctx.beginPath();
      ctx.arc(0, 0, s.radius * 0.9, -halfArc * 0.9, halfArc * 0.9);
      ctx.stroke();
      ctx.restore();
    }

    // Elastic whip lash (optional element/custom color tinting)
    for (const w of this.whips) {
      const t = Math.max(0, w.life / w.maxLife);
      const progress = 1 - t;
      const ext =
        progress < 0.18
          ? 0.55 + (progress / 0.18) * 0.45
          : t < 0.25
            ? 0.72 + (t / 0.25) * 0.28
            : 1;
      const dx = (w.tipX - w.originX) * ext;
      const dy = (w.tipY - w.originY) * ext;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const segments = 18;
      const amp = 11 * Math.sin(progress * Math.PI * 1.15 + 0.35) * t;
      const points: { x: number; y: number }[] = [];

      const outerColor = w.color ?? '#f59e0b';
      const midColor = w.color ?? '#fde047';

      for (let i = 0; i <= segments; i++) {
        const u = i / segments;
        const env = Math.sin(u * Math.PI) * (0.35 + 0.65 * u);
        const wave = Math.sin(u * Math.PI * 3 - progress * 14 * w.facing) * amp * env;
        points.push({
          x: w.originX + dx * u + nx * wave,
          y: w.originY + dy * u + ny * wave,
        });
      }

      const traceCurve = (): void => {
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) {
          ctx.lineTo(points[i].x, points[i].y);
        }
        ctx.stroke();
      };

      ctx.save();
      ctx.globalAlpha = Math.min(1, t * 1.45);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Outer glowing slime lash
      ctx.strokeStyle = outerColor;
      ctx.shadowColor = outerColor;
      ctx.shadowBlur = 12 * t + 4;
      ctx.lineWidth = 8.5 * t + 2.5;
      traceCurve();

      // Mid bright slime body
      ctx.shadowBlur = 0;
      ctx.strokeStyle = midColor;
      ctx.lineWidth = 4.5 * t + 1.2;
      traceCurve();

      // Inner bright highlight core
      ctx.strokeStyle = '#fffbeb';
      ctx.lineWidth = Math.max(1.2, 2.2 * t);
      traceCurve();

      // Slime droplets along curve
      const dropletIndices = [4, 8, 12, 15];
      for (const idx of dropletIndices) {
        const pt = points[idx];
        const side = idx % 2 === 0 ? 1 : -1;
        const offset = (6 + progress * 10) * side;
        const rx = pt.x + nx * offset;
        const ry = pt.y + ny * offset;
        ctx.fillStyle = idx % 4 === 0 ? midColor : outerColor;
        ctx.beginPath();
        ctx.arc(rx, ry, Math.max(1.2, 3.2 * t), 0, Math.PI * 2);
        ctx.fill();
      }

      // Glowing crack star/flash at tip during early frames
      if (t > 0.45) {
        const tip = points[points.length - 1];
        const flash = (t - 0.45) / 0.55;
        ctx.save();
        ctx.translate(tip.x, tip.y);
        ctx.fillStyle = outerColor;
        ctx.globalAlpha = 0.55 * Math.min(1, t * 1.45);
        ctx.beginPath();
        ctx.arc(0, 0, 14 * flash + 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = Math.min(1, t * 1.45);
        const outerR = 16 * flash + 5;
        const innerR = 4.2 * flash + 1.5;
        ctx.fillStyle = midColor;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const angle = (k * Math.PI) / 4;
          const r = k % 2 === 0 ? outerR : innerR;
          if (k === 0) {
            ctx.moveTo(Math.cos(angle) * r, Math.sin(angle) * r);
          } else {
            ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
          }
        }
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 3.5 * flash + 1.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
    }

    // Jagged glowing lightning arcs
    for (const arc of this.lightningArcs) {
      const ratio = Math.max(0, arc.life / arc.maxLife);
      const dx = arc.x2 - arc.x1;
      const dy = arc.y2 - arc.y1;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const segments = Math.max(4, Math.min(12, Math.round(len / 24)));
      const points: { x: number; y: number }[] = [{ x: arc.x1, y: arc.y1 }];

      for (let i = 1; i < segments; i++) {
        const u = i / segments;
        const jitter = randRange(-12, 12) * Math.sin(u * Math.PI);
        points.push({
          x: arc.x1 + dx * u + nx * jitter,
          y: arc.y1 + dy * u + ny * jitter,
        });
      }
      points.push({ x: arc.x2, y: arc.y2 });

      const traceBolt = (): void => {
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) {
          ctx.lineTo(points[i].x, points[i].y);
        }
        ctx.stroke();
      };

      ctx.save();
      ctx.globalAlpha = Math.min(1, ratio * 1.4);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      ctx.strokeStyle = arc.color;
      ctx.shadowColor = arc.color;
      ctx.shadowBlur = 12 * ratio + 4;
      ctx.lineWidth = Math.max(2, 6 * ratio + 1.5);
      traceBolt();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1, 2.4 * ratio);
      traceBolt();
      ctx.restore();
    }

    for (const p of this.particles) {
      const ratio = Math.max(0, p.life / p.maxLife);
      const size = p.shrink ? p.size * ratio : p.size;
      ctx.save();
      ctx.globalAlpha = Math.min(1, ratio * 1.2);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.8, size), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const t of this.texts) {
      const ratio = Math.max(0, t.life / t.maxLife);
      ctx.save();
      ctx.globalAlpha = Math.min(1, ratio * 1.5);
      ctx.font = `800 ${Math.round(14 * t.scale)}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(10, 14, 24, 0.85)';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    }
  }
}
