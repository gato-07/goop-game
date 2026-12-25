import type { PickupKind, Rect, Vec2 } from '../engine/types';
import { drawHollySprig, drawSnowflakeGlyph } from '../render/christmasTheme';

export class Pickup {
  public readonly kind: PickupKind;
  public x: number;
  public y: number;
  public readonly size = 18;
  public collected = false;
  private animTime = Math.random() * Math.PI * 2;

  constructor(kind: PickupKind, x: number, y: number) {
    this.kind = kind;
    this.x = x;
    this.y = y;
  }

  getRect(): Rect {
    return {
      x: this.x - this.size * 0.5,
      y: this.y - this.size * 0.5,
      w: this.size,
      h: this.size,
    };
  }

  update(dt: number, magnetXOrTargets?: number | readonly Vec2[], magnetY?: number): void {
    this.animTime += dt * 4;
    if (this.collected || magnetXOrTargets === undefined) return;

    const magnetRange = 115;
    let targetX: number | null = null;
    let targetY: number | null = null;

    if (Array.isArray(magnetXOrTargets)) {
      let bestDistSq = magnetRange * magnetRange;
      for (let i = 0; i < magnetXOrTargets.length; i++) {
        const candidate = magnetXOrTargets[i];
        const ddx = candidate.x - this.x;
        const ddy = candidate.y - this.y;
        const distSq = ddx * ddx + ddy * ddy;
        if (distSq < bestDistSq) {
          bestDistSq = distSq;
          targetX = candidate.x;
          targetY = candidate.y;
        }
      }
    } else if (typeof magnetXOrTargets === 'number' && typeof magnetY === 'number') {
      targetX = magnetXOrTargets;
      targetY = magnetY;
    }

    if (targetX === null || targetY === null) return;

    const dx = targetX - this.x;
    const dy = targetY - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.5 && dist < magnetRange) {
      const pull = 1 - dist / magnetRange;
      const speed = 150 + pull * 340;
      const step = Math.min(dist, speed * dt);
      this.x += (dx / dist) * step;
      this.y += (dy / dist) * step;
    }
  }

  render(ctx: CanvasRenderingContext2D): void {
    if (this.collected) return;
    const floatY = this.y + Math.sin(this.animTime) * 4;

    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.28)';
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + 8, 6.5, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(this.x, floatY);

    if (this.kind === 'orb') {
      this.renderOrb(ctx);
    } else if (this.kind === 'heart') {
      this.renderHeart(ctx);
    } else if (this.kind === 'energy') {
      this.renderEnergy(ctx);
    }

    ctx.restore();
  }

  private renderOrb(ctx: CanvasRenderingContext2D): void {
    const pulse = 1 + Math.sin(this.animTime * 1.4) * 0.1;

    // Warm radial golden halo
    const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 14 * pulse);
    halo.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
    halo.addColorStop(0.5, 'rgba(250, 204, 21, 0.25)');
    halo.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 14 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Rotating outer golden energy ring
    ctx.save();
    ctx.rotate(this.animTime * 0.7);
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.65)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 6.4, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Main golden orb sphere
    const orbGrad = ctx.createRadialGradient(-2.4, -2.5, 0.8, 0, 0, 7.6);
    orbGrad.addColorStop(0, '#fefce8');
    orbGrad.addColorStop(0.32, '#fde047');
    orbGrad.addColorStop(0.75, '#facc15');
    orbGrad.addColorStop(1, '#b45309');
    ctx.fillStyle = orbGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 7.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 0.9;
    ctx.stroke();

    // Festive crimson equatorial band on golden Christmas ornament bauble
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.82)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 7.1, 0.15, Math.PI - 0.15);
    ctx.stroke();

    // Metallic ornament crown cap & hanging ring on top
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-2.4, -9.6, 4.8, 2.8);
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, -11, 1.8, 0, Math.PI * 2);
    ctx.stroke();

    // Inner swirl / facet gleam
    ctx.save();
    ctx.rotate(-this.animTime * 0.9);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, 0, 4.1, 0.3, Math.PI * 1.15);
    ctx.stroke();
    ctx.restore();

    // Specular dot
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-2.4, -2.5, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Rotating 4-point sparkle glint cross
    ctx.save();
    ctx.rotate(this.animTime * 0.45);
    const sparkle = 3.2 + Math.sin(this.animTime * 2.2) * 1.2;
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.moveTo(0, -sparkle - 2.6);
    ctx.lineTo(1.1, -1.1);
    ctx.lineTo(sparkle + 2.6, 0);
    ctx.lineTo(1.1, 1.1);
    ctx.lineTo(0, sparkle + 2.6);
    ctx.lineTo(-1.1, 1.1);
    ctx.lineTo(-sparkle - 2.6, 0);
    ctx.lineTo(-1.1, -1.1);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private renderHeart(ctx: CanvasRenderingContext2D): void {
    const beat = 1 + Math.max(0, Math.sin(this.animTime * 1.8)) * 0.12;

    // Soft pulsing ruby halo
    const halo = ctx.createRadialGradient(0, -1, 2, 0, -1, 14.5 * beat);
    halo.addColorStop(0, 'rgba(251, 113, 133, 0.55)');
    halo.addColorStop(0.55, 'rgba(225, 29, 72, 0.22)');
    halo.addColorStop(1, 'rgba(225, 29, 72, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, -1, 14.5 * beat, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.scale(beat, beat);

    // Glossy ruby heart path
    const heartGrad = ctx.createRadialGradient(-2.8, -4.5, 1, 0, -1, 10.5);
    heartGrad.addColorStop(0, '#fda4af');
    heartGrad.addColorStop(0.32, '#fb7185');
    heartGrad.addColorStop(0.7, '#e11d48');
    heartGrad.addColorStop(1, '#9f1239');

    ctx.fillStyle = heartGrad;
    ctx.beginPath();
    ctx.moveTo(0, 8.2);
    ctx.bezierCurveTo(-11.2, 0.8, -10.5, -9.2, -4.4, -9.2);
    ctx.bezierCurveTo(-1.3, -9.2, 0, -6.2, 0, -4.8);
    ctx.bezierCurveTo(0, -6.2, 1.3, -9.2, 4.4, -9.2);
    ctx.bezierCurveTo(10.5, -9.2, 11.2, 0.8, 0, 8.2);
    ctx.closePath();
    ctx.fill();

    // Layered lower-right shadow crescent inside heart
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(136, 19, 55, 0.35)';
    ctx.beginPath();
    ctx.arc(4.5, 2.5, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Crisp dark-ruby outline
    ctx.strokeStyle = '#881337';
    ctx.lineWidth = 1.25;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 8.2);
    ctx.bezierCurveTo(-11.2, 0.8, -10.5, -9.2, -4.4, -9.2);
    ctx.bezierCurveTo(-1.3, -9.2, 0, -6.2, 0, -4.8);
    ctx.bezierCurveTo(0, -6.2, 1.3, -9.2, 4.4, -9.2);
    ctx.bezierCurveTo(10.5, -9.2, 11.2, 0.8, 0, 8.2);
    ctx.closePath();
    ctx.stroke();

    // Crisp curved white specular highlight on left lobe
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.lineWidth = 1.75;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-4.2, -4.5, 2.6, Math.PI * 0.95, Math.PI * 1.55);
    ctx.stroke();

    // Small shine dot on right lobe
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.arc(4.1, -5.6, 1.05, 0, Math.PI * 2);
    ctx.fill();

    // Tiny green holly leaf & crimson berries at top heart cleft
    drawHollySprig(ctx, 0, -7.5, 0.55);

    ctx.restore();
  }

  private renderEnergy(ctx: CanvasRenderingContext2D): void {
    const pulse = 0.92 + Math.sin(this.animTime * 1.8) * 0.12;

    // Soft pulsing cyan radial halo
    const halo = ctx.createRadialGradient(0, 0, 1.5, 0, 0, 15 * pulse);
    halo.addColorStop(0, 'rgba(224, 242, 254, 0.65)');
    halo.addColorStop(0.45, 'rgba(56, 189, 248, 0.34)');
    halo.addColorStop(1, 'rgba(2, 132, 199, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 15 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Orbiting tiny energy motes (behind half when sin < 0)
    const moteCount = 3;
    for (let i = 0; i < moteCount; i++) {
      const a = this.animTime * 1.35 + (i * Math.PI * 2) / moteCount;
      if (Math.sin(a) >= 0) continue;
      const mx = Math.cos(a) * 11;
      const my = Math.sin(a) * 4.2 + Math.cos(a + i) * 2;
      ctx.fillStyle = '#7dd3fc';
      ctx.beginPath();
      ctx.arc(mx, my, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Faceted cyan hexagonal/diamond goop-crystal
    const top = { x: 0, y: -10.5 };
    const upperL = { x: -6.5, y: -3.2 };
    const upperR = { x: 6.5, y: -3.2 };
    const lowerL = { x: -5.8, y: 3.6 };
    const lowerR = { x: 5.8, y: 3.6 };
    const bottom = { x: 0, y: 10.5 };

    // Top-left bright facet
    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(upperL.x, upperL.y);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();

    // Top-right cyan facet
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(upperR.x, upperR.y);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();

    // Middle-left facet
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(upperL.x, upperL.y);
    ctx.lineTo(lowerL.x, lowerL.y);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();

    // Middle-right shaded facet
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.moveTo(upperR.x, upperR.y);
    ctx.lineTo(lowerR.x, lowerR.y);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();

    // Bottom-left facet
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.moveTo(lowerL.x, lowerL.y);
    ctx.lineTo(bottom.x, bottom.y);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();

    // Bottom-right deep facet
    ctx.fillStyle = '#0369a1';
    ctx.beginPath();
    ctx.moveTo(lowerR.x, lowerR.y);
    ctx.lineTo(bottom.x, bottom.y);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();

    // Glowing pulsing inner core diamond
    const coreScale = 0.9 + Math.sin(this.animTime * 2.5) * 0.15;
    const coreGrad = ctx.createRadialGradient(0, 0, 0.5, 0, 0, 4.8 * coreScale);
    coreGrad.addColorStop(0, '#ffffff');
    coreGrad.addColorStop(0.55, '#e0f2fe');
    coreGrad.addColorStop(1, '#7dd3fc');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.moveTo(0, -4.8 * coreScale);
    ctx.lineTo(3.1 * coreScale, 0);
    ctx.lineTo(0, 4.8 * coreScale);
    ctx.lineTo(-3.1 * coreScale, 0);
    ctx.closePath();
    ctx.fill();

    // Crisp facet bevel lines
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.8)';
    ctx.lineWidth = 0.95;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(upperR.x, upperR.y);
    ctx.lineTo(lowerR.x, lowerR.y);
    ctx.lineTo(bottom.x, bottom.y);
    ctx.lineTo(lowerL.x, lowerL.y);
    ctx.lineTo(upperL.x, upperL.y);
    ctx.closePath();
    ctx.moveTo(upperL.x, upperL.y);
    ctx.lineTo(upperR.x, upperR.y);
    ctx.moveTo(lowerL.x, lowerL.y);
    ctx.lineTo(lowerR.x, lowerR.y);
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(bottom.x, bottom.y);
    ctx.stroke();

    // Orbiting tiny energy motes (front half when sin >= 0)
    for (let i = 0; i < moteCount; i++) {
      const a = this.animTime * 1.35 + (i * Math.PI * 2) / moteCount;
      if (Math.sin(a) < 0) continue;
      const mx = Math.cos(a) * 11;
      const my = Math.sin(a) * 4.2 + Math.cos(a + i) * 2;
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(mx, my, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(mx - 0.3, my - 0.3, 0.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp icy frost-star glints framing the energy crystal
    const frostAlpha = 0.55 + Math.sin(this.animTime * 2.4) * 0.35;
    drawSnowflakeGlyph(ctx, -9, -7, 4.2, frostAlpha, '#e0f2fe');
    drawSnowflakeGlyph(ctx, 9, 6, 3.6, frostAlpha * 0.85, '#bae6fd');
  }
}
