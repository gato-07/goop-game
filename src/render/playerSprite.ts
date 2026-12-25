import type { CoopPlayerPalette, ElementType, Facing } from '../engine/types';
import { drawSantaHat } from './christmasTheme';

export type WeaponKind = 'blade' | 'whip' | 'hammer' | 'boomerang';

export const COOP_PLAYER_PALETTES: readonly CoopPlayerPalette[] = [
  {
    slotIndex: 0,
    label: 'P1',
    nameColor: '#4ade80',
    ringColor: '#4ade80',
    badgeBg: 'rgba(6, 28, 18, 0.84)',
  },
  {
    slotIndex: 1,
    label: 'P2',
    nameColor: '#38bdf8',
    ringColor: '#38bdf8',
    badgeBg: 'rgba(7, 25, 38, 0.84)',
  },
  {
    slotIndex: 2,
    label: 'P3',
    nameColor: '#f472b6',
    ringColor: '#f472b6',
    badgeBg: 'rgba(40, 10, 28, 0.84)',
  },
  {
    slotIndex: 3,
    label: 'P4',
    nameColor: '#facc15',
    ringColor: '#facc15',
    badgeBg: 'rgba(38, 28, 6, 0.84)',
  },
] as const;

export function getCoopPlayerPalette(slotIndex: number): CoopPlayerPalette {
  const safe = Number.isFinite(slotIndex) ? Math.floor(slotIndex) : 0;
  const idx = ((safe % COOP_PLAYER_PALETTES.length) + COOP_PLAYER_PALETTES.length) % COOP_PLAYER_PALETTES.length;
  return COOP_PLAYER_PALETTES[idx];
}

export interface PlayerRenderState {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: Facing;
  grounded: boolean;
  animTime: number;
  scaleX: number;
  scaleY: number;
  invulnTimer: number;
  dashTimer: number;
  hurtStunTimer: number;
  attackVisualTimer: number;
  activeWeapon: WeaponKind;
  comboStep: 0 | 1 | 2 | 3;
  aimAngle?: number;
  activeElement?: ElementType;
  displayName?: string;
  nameColor?: string;
  slotIndex?: number;
  downed?: boolean;
  reviveProgress?: number;
  weaponChargeRatio?: number;
}

const ELEMENT_COLORS: Record<Exclude<ElementType, 'none'>, { core: string; bright: string; aura: string; edge: string }> = {
  acid: {
    core: '#4ade80',
    bright: '#dcfce7',
    aura: 'rgba(74, 222, 128, 0.48)',
    edge: '#15803d',
  },
  magma: {
    core: '#fb923c',
    bright: '#ffedd5',
    aura: 'rgba(251, 146, 60, 0.5)',
    edge: '#c2410c',
  },
  cryo: {
    core: '#38bdf8',
    bright: '#e0f2fe',
    aura: 'rgba(56, 189, 248, 0.48)',
    edge: '#0369a1',
  },
  voltaic: {
    core: '#c084fc',
    bright: '#f3e8ff',
    aura: 'rgba(192, 132, 252, 0.5)',
    edge: '#7e22ce',
  },
};

interface ComboPalette {
  core: string;
  bright: string;
  aura: string;
  edge: string;
}

function getComboPalette(comboStep: 0 | 1 | 2 | 3, activeElement?: ElementType): ComboPalette {
  if (activeElement && activeElement !== 'none') {
    return ELEMENT_COLORS[activeElement];
  }
  if (comboStep === 2) {
    return {
      core: '#38bdf8',
      bright: '#e0f2fe',
      aura: 'rgba(56, 189, 248, 0.45)',
      edge: '#0284c7',
    };
  }
  if (comboStep === 3) {
    return {
      core: '#f97316',
      bright: '#ffedd5',
      aura: 'rgba(249, 115, 22, 0.52)',
      edge: '#c2410c',
    };
  }
  return {
    core: '#facc15',
    bright: '#fef9c3',
    aura: 'rgba(250, 204, 21, 0.42)',
    edge: '#d97706',
  };
}

function drawAimIndicator(
  ctx: CanvasRenderingContext2D,
  p: PlayerRenderState,
  cx: number,
  bottomY: number,
): void {
  if (p.aimAngle === undefined) return;
  const color =
    p.activeElement && p.activeElement !== 'none'
      ? ELEMENT_COLORS[p.activeElement].core
      : '#fde047';
  const rx = 20;
  const ry = 13;
  const ringY = bottomY - 4;
  const ax = cx + Math.cos(p.aimAngle) * 26;
  const ay = ringY + Math.sin(p.aimAngle) * 18;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.24;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(cx, ringY, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.translate(ax, ay);
  ctx.rotate(p.aimAngle);
  ctx.globalAlpha = 0.88;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(6.5, 0);
  ctx.lineTo(-3.5, -4.2);
  ctx.lineTo(-1.2, 0);
  ctx.lineTo(-3.5, 4.2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawContactShadow(ctx: CanvasRenderingContext2D, p: PlayerRenderState, cx: number, bottomY: number): void {
  ctx.save();
  if (p.grounded) {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.22)';
    ctx.beginPath();
    ctx.ellipse(cx, bottomY, p.w * 0.55, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(2, 6, 23, 0.34)';
    ctx.beginPath();
    ctx.ellipse(cx, bottomY - 0.5, p.w * 0.39, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const airFactor = Math.max(0.35, 1 - Math.min(Math.abs(p.vy), 520) / 760);
    ctx.fillStyle = `rgba(2, 6, 23, ${(0.15 * airFactor).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(cx, bottomY + 1.5, p.w * 0.36 * airFactor, 2.5 * airFactor, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawDashAura(ctx: CanvasRenderingContext2D, runBob: number): void {
  ctx.save();
  const glow = ctx.createRadialGradient(-2, -16 + runBob, 2, -2, -16 + runBob, 25);
  glow.addColorStop(0, 'rgba(255, 251, 235, 0.58)');
  glow.addColorStop(0.55, 'rgba(254, 240, 138, 0.28)');
  glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(-2, -16 + runBob, 25, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(254, 240, 138, 0.62)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-26, -24 + runBob);
  ctx.lineTo(-13, -24 + runBob);
  ctx.moveTo(-23, -10 + runBob);
  ctx.lineTo(-11, -10 + runBob);
  ctx.stroke();
  ctx.restore();
}

function drawScarf(
  ctx: CanvasRenderingContext2D,
  p: PlayerRenderState,
  runBob: number,
  speedRatio: number,
  dashing: boolean,
): void {
  const airLift = !p.grounded ? Math.max(-5, Math.min(6, p.vy * 0.014)) : 0;
  const flutterFreq = dashing ? 26 : 10 + speedRatio * 7;
  const wave1 = Math.sin(p.animTime * flutterFreq) * (2.2 + speedRatio * 1.6);
  const wave2 = Math.cos(p.animTime * (flutterFreq * 0.85) + 0.9) * (2.4 + speedRatio * 2);
  const trailLen = dashing ? 29 : 19 + speedRatio * 6;

  ctx.save();

  // Rear dark pine-crimson shadow layer
  const backGrad = ctx.createLinearGradient(-8, -24 + runBob, -trailLen - 4, -6 + airLift);
  backGrad.addColorStop(0, '#7f1d1d');
  backGrad.addColorStop(1, '#991b1b');
  ctx.fillStyle = backGrad;
  ctx.beginPath();
  ctx.moveTo(-8, -23 + runBob);
  ctx.quadraticCurveTo(-trailLen * 0.65, -20 + runBob + wave2 * 0.6, -trailLen - 2, -10 + runBob + wave2 + airLift);
  ctx.quadraticCurveTo(-trailLen * 0.6, -3 + runBob + wave1 * 0.4, -5, -7 + runBob * 0.4);
  ctx.closePath();
  ctx.fill();

  // Main layered festive crimson Christmas scarf
  const frontGrad = ctx.createLinearGradient(-6, -24 + runBob, -trailLen, -4 + airLift);
  frontGrad.addColorStop(0, '#b91c1c');
  frontGrad.addColorStop(0.55, '#dc2626');
  frontGrad.addColorStop(1, '#ef4444');
  ctx.fillStyle = frontGrad;
  ctx.beginPath();
  ctx.moveTo(-7, -24 + runBob);
  ctx.bezierCurveTo(
    -13 - speedRatio * 3,
    -21 + runBob + wave1 * 0.4,
    -trailLen + 3,
    -16 + runBob + wave1 * 0.9 + airLift * 0.6,
    -trailLen + 1,
    -4 + runBob + wave1 + airLift,
  );
  ctx.quadraticCurveTo(-trailLen * 0.55, -2 + runBob + wave2 * 0.45, -3.5, -5.5 + runBob * 0.35);
  ctx.closePath();
  ctx.fill();

  // Snowy white winter trim stripe along upper/outer scarf edge
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.92)';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-8, -23.5 + runBob);
  ctx.bezierCurveTo(
    -13.5 - speedRatio * 3,
    -20.5 + runBob + wave1 * 0.4,
    -trailLen + 3,
    -15.5 + runBob + wave1 * 0.9 + airLift * 0.6,
    -trailLen + 1.5,
    -4.5 + runBob + wave1 + airLift,
  );
  ctx.stroke();

  // Tiny emerald-pine festive edge stitch near scarf tip
  ctx.strokeStyle = 'rgba(34, 197, 94, 0.88)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(-trailLen * 0.72, -11.5 + runBob + wave1 * 0.6 + airLift * 0.45);
  ctx.lineTo(-trailLen + 1.2, -7.2 + runBob + wave1 + airLift);
  ctx.stroke();

  ctx.restore();
}

function buildSlimeBodyPath(ctx: CanvasRenderingContext2D, runBob: number, animTime: number): void {
  const topY = -32 + runBob;
  const drip1 = Math.sin(animTime * 4.4) * 0.9;
  const drip2 = Math.sin(animTime * 5.2 + 1.8) * 1.1;
  const drip3 = Math.sin(animTime * 4.7 + 3.4) * 0.85;
  const drip4 = Math.sin(animTime * 5.6 + 4.9) * 0.75;

  ctx.beginPath();
  ctx.moveTo(-12.6, -15 + runBob * 0.6);
  // Dome crown
  ctx.bezierCurveTo(-13.1, -27.2 + runBob, -7.8, topY, 0, topY);
  ctx.bezierCurveTo(7.8, topY, 13.1, -27.2 + runBob, 12.6, -15 + runBob * 0.6);
  // Right flank descending to rim
  ctx.bezierCurveTo(13, -7.5 + runBob * 0.2, 12.8, -2.8, 10.6, -1.6 + drip4 * 0.4);
  // 4 subtle dripping ooze lobes along bottom rim
  ctx.quadraticCurveTo(8.5, 0.5 + drip4, 6.2, -1.3 + drip3 * 0.3);
  ctx.quadraticCurveTo(3.2, 0.9 + drip3, 0.5, -1.5 + drip2 * 0.2);
  ctx.quadraticCurveTo(-2.7, 0.7 + drip2, -5.8, -1.3 + drip1 * 0.3);
  ctx.quadraticCurveTo(-8.8, 0.4 + drip1, -11.1, -1.8 + drip1 * 0.3);
  // Left flank returning to crown
  ctx.bezierCurveTo(-12.9, -3.5, -13, -7.5 + runBob * 0.2, -12.6, -15 + runBob * 0.6);
  ctx.closePath();
}

function drawSlimeBody(
  ctx: CanvasRenderingContext2D,
  p: PlayerRenderState,
  runBob: number,
  dashing: boolean,
): void {
  const topY = -32 + runBob;

  ctx.save();
  buildSlimeBodyPath(ctx, runBob, p.animTime);

  const bodyGrad = ctx.createLinearGradient(-4, topY, 5, 0);
  if (dashing) {
    bodyGrad.addColorStop(0, '#fefce8');
    bodyGrad.addColorStop(0.42, '#fef08a');
    bodyGrad.addColorStop(0.82, '#fbbf24');
    bodyGrad.addColorStop(1, '#f59e0b');
  } else {
    bodyGrad.addColorStop(0, 'rgba(253, 230, 138, 0.96)');
    bodyGrad.addColorStop(0.28, 'rgba(251, 191, 36, 0.93)');
    bodyGrad.addColorStop(0.66, 'rgba(245, 158, 11, 0.91)');
    bodyGrad.addColorStop(0.9, 'rgba(217, 119, 6, 0.94)');
    bodyGrad.addColorStop(1, 'rgba(180, 83, 9, 0.96)');
  }
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Clipped internal translucent layers
  ctx.save();
  ctx.clip();

  // Soft translucent inner core glow
  const coreGlow = ctx.createRadialGradient(-2, -19 + runBob, 1, -2, -19 + runBob, 14);
  coreGlow.addColorStop(0, dashing ? 'rgba(255, 255, 255, 0.72)' : 'rgba(254, 249, 195, 0.5)');
  coreGlow.addColorStop(0.6, 'rgba(251, 191, 36, 0.14)');
  coreGlow.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = coreGlow;
  ctx.fillRect(-15, topY - 2, 30, 38);

  // Subtle lower-right depth shade
  ctx.fillStyle = dashing ? 'rgba(217, 119, 6, 0.14)' : 'rgba(146, 64, 14, 0.28)';
  ctx.beginPath();
  ctx.ellipse(6.5, -5.5 + runBob * 0.2, 11, 9, -0.3, 0, Math.PI * 2);
  ctx.fill();

  // Warm bounce highlight along bottom ooze rim
  ctx.fillStyle = 'rgba(254, 240, 138, 0.34)';
  ctx.beginPath();
  ctx.ellipse(-2, -1.6, 8.5, 2.3, 0, 0, Math.PI * 2);
  ctx.fill();

  // 4 animated rising internal air bubbles
  const bubbles = [
    { baseX: -7.2, drift: 1.4, speed: 0.42, phase: 0.12, r: 1.75 },
    { baseX: -2.1, drift: 1.6, speed: 0.34, phase: 0.58, r: 1.25 },
    { baseX: 3.4, drift: 1.2, speed: 0.48, phase: 0.33, r: 1.95 },
    { baseX: -4.8, drift: 1.1, speed: 0.56, phase: 0.81, r: 1.15 },
  ];
  for (const b of bubbles) {
    const t = (p.animTime * b.speed + b.phase) % 1;
    const by = -3 - t * 24 + runBob * t;
    const bx = b.baseX + Math.sin(t * Math.PI * 2 + b.phase * 6) * b.drift;
    const alpha = Math.sin(t * Math.PI) * (dashing ? 0.82 : 0.6);
    ctx.fillStyle = `rgba(254, 249, 195, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(bx, by, b.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = `rgba(255, 255, 255, ${(alpha * 0.95).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(bx - b.r * 0.32, by - b.r * 0.32, Math.max(0.45, b.r * 0.3), 0, Math.PI * 2);
    ctx.fill();
  }

  // Diagonal golden-white sheen band during dash
  if (dashing) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
    ctx.beginPath();
    ctx.moveTo(-14, -8 + runBob);
    ctx.lineTo(2, -33 + runBob);
    ctx.lineTo(9, -33 + runBob);
    ctx.lineTo(-7, -8 + runBob);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();

  // Gooey outer contour
  buildSlimeBodyPath(ctx, runBob, p.animTime);
  ctx.strokeStyle = dashing ? '#fef08a' : 'rgba(120, 53, 15, 0.85)';
  ctx.lineWidth = 1.35;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Crisp curved upper-left specular jelly highlight
  ctx.fillStyle = dashing ? 'rgba(255, 255, 255, 0.78)' : 'rgba(255, 255, 255, 0.62)';
  ctx.beginPath();
  ctx.ellipse(-6.1, -24.8 + runBob, 4.3, 2.2, -0.58, 0, Math.PI * 2);
  ctx.fill();

  // Secondary pinpoint shine dot
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.beginPath();
  ctx.arc(-9.3, -20 + runBob, 1.05, 0, Math.PI * 2);
  ctx.fill();

  // Thin forward rim highlight
  ctx.strokeStyle = 'rgba(255, 251, 235, 0.45)';
  ctx.lineWidth = 1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(1.5, -18.5 + runBob, 10.2, -0.95, -0.18);
  ctx.stroke();

  ctx.restore();
}

function drawHeadband(
  ctx: CanvasRenderingContext2D,
  p: PlayerRenderState,
  runBob: number,
  speedRatio: number,
  dashing: boolean,
): void {
  const bandY = -27.5 + runBob;
  const freq = dashing ? 28 : 12 + speedRatio * 8;
  const tailLen = dashing ? 14 : 9 + speedRatio * 4;
  const w1 = Math.sin(p.animTime * freq) * 2.2;
  const w2 = Math.sin(p.animTime * (freq * 0.92) + 1.5) * 2.6;

  ctx.save();

  // Twin fluttering knot tails behind the head
  ctx.fillStyle = '#b91c1c';
  ctx.beginPath();
  ctx.moveTo(-12.2, bandY + 2);
  ctx.quadraticCurveTo(-12.2 - tailLen * 0.55, bandY + 1 + w2 * 0.6, -12.2 - tailLen, bandY + 6 + w2);
  ctx.quadraticCurveTo(-12.2 - tailLen * 0.5, bandY + 5.5 + w2 * 0.4, -12.2, bandY + 3.8);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.moveTo(-12.4, bandY + 1.3);
  ctx.quadraticCurveTo(-12.4 - tailLen * 0.55, bandY - 1.5 + w1 * 0.7, -12.4 - tailLen - 2, bandY + 2.5 + w1);
  ctx.quadraticCurveTo(-12.4 - tailLen * 0.5, bandY + 3 + w1 * 0.4, -12.4, bandY + 3.4);
  ctx.closePath();
  ctx.fill();

  // Curved crimson headband across forehead
  const bandGrad = ctx.createLinearGradient(0, bandY - 1, 0, bandY + 4);
  bandGrad.addColorStop(0, '#f87171');
  bandGrad.addColorStop(0.42, '#ef4444');
  bandGrad.addColorStop(1, '#b91c1c');
  ctx.fillStyle = bandGrad;
  ctx.beginPath();
  ctx.moveTo(-12.7, bandY + 0.3);
  ctx.quadraticCurveTo(0, bandY - 1.2, 12.6, bandY + 0.3);
  ctx.lineTo(12.8, bandY + 4);
  ctx.quadraticCurveTo(0, bandY + 2.7, -12.8, bandY + 4);
  ctx.closePath();
  ctx.fill();

  // Dark underside seam
  ctx.strokeStyle = '#7f1d1d';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-12.7, bandY + 4);
  ctx.quadraticCurveTo(0, bandY + 2.7, 12.7, bandY + 4);
  ctx.stroke();

  // Subtle top highlight trim
  ctx.strokeStyle = 'rgba(254, 202, 202, 0.65)';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(-11.2, bandY + 0.6);
  ctx.quadraticCurveTo(0, bandY - 0.7, 11.2, bandY + 0.6);
  ctx.stroke();

  // Tied knot on the rear edge
  ctx.fillStyle = '#dc2626';
  ctx.strokeStyle = '#7f1d1d';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.arc(-12.4, bandY + 2.2, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawVisorAndEyes(ctx: CanvasRenderingContext2D, p: PlayerRenderState, runBob: number): void {
  const vx = -2.5;
  const vy = -23.5 + runBob;
  const vw = 14.5;
  const vh = 9.4;

  ctx.save();

  // Visor background gradient
  const visorGrad = ctx.createLinearGradient(vx, vy, vx + vw, vy + vh);
  visorGrad.addColorStop(0, '#0f172a');
  visorGrad.addColorStop(0.58, '#1e1b4b');
  visorGrad.addColorStop(1, '#111827');
  ctx.fillStyle = visorGrad;
  ctx.beginPath();
  ctx.roundRect(vx, vy, vw, vh, 4.2);
  ctx.fill();

  // Subtle diagonal glass sheen
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(vx, vy, vw, vh, 4.2);
  ctx.clip();
  ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.beginPath();
  ctx.moveTo(vx + 1, vy + vh);
  ctx.lineTo(vx + 5.2, vy);
  ctx.lineTo(vx + 7.8, vy);
  ctx.lineTo(vx + 3.6, vy + vh);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Metallic bezel stroke
  ctx.strokeStyle = '#312e81';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.roundRect(vx, vy, vw, vh, 4.2);
  ctx.stroke();

  // Expressive state-reactive eyes
  const leftX = 2.6;
  const rightX = 8.8;
  const eyeY = -18.8 + runBob;

  if (p.hurtStunTimer > 0) {
    // Winced > < hurt eyes
    ctx.strokeStyle = '#fecdd3';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(leftX - 1.7, eyeY - 1.8);
    ctx.lineTo(leftX + 1.3, eyeY);
    ctx.lineTo(leftX - 1.7, eyeY + 1.8);
    ctx.moveTo(rightX + 1.7, eyeY - 1.8);
    ctx.lineTo(rightX - 1.3, eyeY);
    ctx.lineTo(rightX + 1.7, eyeY + 1.8);
    ctx.stroke();
  } else if (p.dashTimer > 0) {
    // Wide bright energized eyes with golden halo
    for (const ex of [leftX, rightX]) {
      const halo = ctx.createRadialGradient(ex, eyeY, 0.5, ex, eyeY, 4.4);
      halo.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      halo.addColorStop(0.5, 'rgba(254, 240, 138, 0.55)');
      halo.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(ex, eyeY, 4.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, 2.2, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(254, 249, 195, 0.85)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(leftX - 3.2, eyeY);
    ctx.lineTo(rightX + 2.8, eyeY);
    ctx.stroke();
  } else if (p.attackVisualTimer > 0) {
    // Fierce squinted angled eyes
    ctx.fillStyle = p.comboStep === 3 ? '#fed7aa' : '#fef08a';
    ctx.beginPath();
    ctx.moveTo(leftX - 1.9, eyeY - 2.1);
    ctx.lineTo(leftX + 2.1, eyeY - 0.5);
    ctx.lineTo(leftX + 1.7, eyeY + 1.7);
    ctx.lineTo(leftX - 1.9, eyeY + 1.3);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(rightX + 1.9, eyeY - 2.1);
    ctx.lineTo(rightX - 1.8, eyeY - 0.5);
    ctx.lineTo(rightX - 1.4, eyeY + 1.7);
    ctx.lineTo(rightX + 1.8, eyeY + 1.2);
    ctx.closePath();
    ctx.fill();
  } else if (p.animTime % 3.6 > 3.46) {
    // Quick blink slits
    ctx.strokeStyle = '#fef9c3';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(leftX - 1.6, eyeY + 0.3);
    ctx.lineTo(leftX + 1.6, eyeY + 0.3);
    ctx.moveTo(rightX - 1.5, eyeY + 0.3);
    ctx.lineTo(rightX + 1.5, eyeY + 0.3);
    ctx.stroke();
  } else {
    // Warm glowing idle/run eyes
    for (const ex of [leftX, rightX]) {
      const glow = ctx.createRadialGradient(ex, eyeY, 0.5, ex, eyeY, 3.6);
      glow.addColorStop(0, 'rgba(253, 224, 71, 0.42)');
      glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(ex, eyeY, 3.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.roundRect(ex - 1.65, eyeY - 2.1, 3.3, 4.2, 1.3);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 0.55, eyeY - 0.9, 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawBlade(
  ctx: CanvasRenderingContext2D,
  p: PlayerRenderState,
  handX: number,
  handY: number,
  attacking: boolean,
  swingT: number,
  combo: ComboPalette,
): void {
  let angle = -0.35;
  let reachX = 0;
  let reachY = 0;

  if (attacking) {
    if (p.comboStep === 2) {
      angle = 1.05 - swingT * 2.25;
      reachX = 5 + Math.sin(swingT * Math.PI) * 5;
      reachY = -2;
    } else if (p.comboStep === 3) {
      angle = -1.25 + swingT * 2.55;
      reachX = 7 + Math.sin(swingT * Math.PI) * 7;
      reachY = -1;
    } else {
      angle = -1.1 + swingT * 2.15;
      reachX = 4 + Math.sin(swingT * Math.PI) * 4.5;
      reachY = -1;
    }

    // Glowing crescent swing aura arc
    ctx.save();
    ctx.globalAlpha = (1 - swingT * 0.72) * 0.95;
    const arcRadius = p.comboStep === 3 ? 27 : 22;
    ctx.strokeStyle = combo.aura;
    ctx.lineWidth = p.comboStep === 3 ? 11 : 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (p.comboStep === 2) {
      ctx.arc(handX + 2, handY, arcRadius, 0.9, -1.05, true);
    } else {
      ctx.arc(handX + 2, handY, arcRadius, -1.1, 0.95);
    }
    ctx.stroke();

    ctx.strokeStyle = combo.bright;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    if (p.comboStep === 2) {
      ctx.arc(handX + 2, handY, arcRadius + 1.5, 0.75, -0.95, true);
    } else {
      ctx.arc(handX + 2, handY, arcRadius + 1.5, -0.95, 0.85);
    }
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(handX + reachX, handY + reachY);
  ctx.rotate(angle);

  // Subtle aura behind blade during attack
  if (attacking) {
    ctx.strokeStyle = combo.core;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(4, 0);
    ctx.lineTo(20, 0);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Bronze pommel
  ctx.fillStyle = '#92400e';
  ctx.beginPath();
  ctx.arc(-5, 0, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(-5.5, -0.6, 0.95, 0, Math.PI * 2);
  ctx.fill();

  // Wrapped grip
  ctx.fillStyle = '#451a03';
  ctx.fillRect(-3.6, -1.6, 6.2, 3.2);
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.moveTo(-1.8, -1.6);
  ctx.lineTo(-1.8, 1.6);
  ctx.moveTo(0.4, -1.6);
  ctx.lineTo(0.4, 1.6);
  ctx.stroke();

  // Sculpted crossguard
  ctx.fillStyle = '#d97706';
  ctx.beginPath();
  ctx.moveTo(2.4, -5.2);
  ctx.lineTo(5.2, -3.5);
  ctx.lineTo(5.2, 3.5);
  ctx.lineTo(2.4, 5.2);
  ctx.lineTo(1.7, 2.2);
  ctx.lineTo(1.7, -2.2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(2.6, -4.4);
  ctx.lineTo(4.7, -3.1);
  ctx.stroke();

  const bladeLen = p.comboStep === 3 && attacking ? 22 : 18;
  // Upper bright crystal bevel
  ctx.fillStyle = attacking ? combo.bright : '#f0f9ff';
  ctx.beginPath();
  ctx.moveTo(5, -3.1);
  ctx.lineTo(5 + bladeLen * 0.72, -2.7);
  ctx.lineTo(5 + bladeLen, 0);
  ctx.lineTo(5, 0);
  ctx.closePath();
  ctx.fill();

  // Lower shaded crystal bevel
  ctx.fillStyle = attacking ? combo.core : '#38bdf8';
  ctx.beginPath();
  ctx.moveTo(5, 0);
  ctx.lineTo(5 + bladeLen, 0);
  ctx.lineTo(5 + bladeLen * 0.72, 2.7);
  ctx.lineTo(5, 3.1);
  ctx.closePath();
  ctx.fill();

  // Inner glowing vein
  ctx.strokeStyle = attacking ? '#ffffff' : '#bae6fd';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(6.2, 0);
  ctx.lineTo(5 + bladeLen * 0.82, 0);
  ctx.stroke();

  // Crisp blade outline
  ctx.strokeStyle = attacking ? combo.edge : '#0369a1';
  ctx.lineWidth = 0.9;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(5, -3.1);
  ctx.lineTo(5 + bladeLen * 0.72, -2.7);
  ctx.lineTo(5 + bladeLen, 0);
  ctx.lineTo(5 + bladeLen * 0.72, 2.7);
  ctx.lineTo(5, 3.1);
  ctx.closePath();
  ctx.stroke();

  ctx.restore();
}

function drawWhip(
  ctx: CanvasRenderingContext2D,
  p: PlayerRenderState,
  handX: number,
  handY: number,
  attacking: boolean,
  swingT: number,
  combo: ComboPalette,
): void {
  ctx.save();
  ctx.translate(handX, handY);

  // Ornate whip handle
  ctx.fillStyle = '#78350f';
  ctx.beginPath();
  ctx.roundRect(-3.8, -2, 8.6, 4, 1.8);
  ctx.fill();
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(-4.6, -2.5, 2.4, 5);
  ctx.fillRect(3.4, -2.6, 2.2, 5.2);
  // Glowing teal socket
  ctx.fillStyle = attacking ? combo.bright : '#5eead4';
  ctx.beginPath();
  ctx.arc(6.1, 0, 1.8, 0, Math.PI * 2);
  ctx.fill();

  if (attacking) {
    const maxReach = p.comboStep === 3 ? 44 : 34;
    const ext = Math.sin(swingT * Math.PI);
    const reach = 12 + maxReach * (0.28 + 0.72 * ext);
    const waveAmp = (p.comboStep === 2 ? -1 : 1) * (10 - swingT * 12);
    const tipY = (p.comboStep === 2 ? -4 : 2) * (1 - ext) + Math.sin(swingT * Math.PI * 2) * 3;

    const cp1x = 6 + reach * 0.34;
    const cp1y = waveAmp;
    const cp2x = 6 + reach * 0.7;
    const cp2y = -waveAmp * 0.85;
    const tipX = 6 + reach;

    // Outer glow pass
    ctx.strokeStyle = combo.aura;
    ctx.lineWidth = p.comboStep === 3 ? 8.5 : 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, tipX, tipY);
    ctx.stroke();

    // Translucent slime tendril
    ctx.strokeStyle = combo.core;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, tipX, tipY);
    ctx.stroke();

    // Bright inner filament
    ctx.strokeStyle = combo.bright;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, tipX, tipY);
    ctx.stroke();

    // Glowing lash tip flare
    const flareR = p.comboStep === 3 ? 7.5 : 5.5;
    const flare = ctx.createRadialGradient(tipX, tipY, 0.5, tipX, tipY, flareR);
    flare.addColorStop(0, '#ffffff');
    flare.addColorStop(0.45, combo.bright);
    flare.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = flare;
    ctx.beginPath();
    ctx.arc(tipX, tipY, flareR, 0, Math.PI * 2);
    ctx.fill();

    // Tiny sparks at tip
    ctx.fillStyle = combo.bright;
    for (let i = 0; i < 3; i++) {
      const a = swingT * 6 + i * 2.1;
      const sx = tipX + Math.cos(a) * (4.5 + i * 1.4);
      const sy = tipY + Math.sin(a) * (4 + i * 1.2);
      ctx.beginPath();
      ctx.arc(sx, sy, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Coiled glowing slime-tendril loops at side
    const sway = Math.sin(p.animTime * 4.5) * 1.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Outer translucent glow
    ctx.strokeStyle = 'rgba(45, 212, 191, 0.36)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(6.2, 0.5);
    ctx.bezierCurveTo(10.5, 4 + sway, 3, 11 + sway, 0, 7 + sway * 0.5);
    ctx.bezierCurveTo(-2.5, 3.5, 7, 1.5, 9, 5.5 + sway * 0.8);
    ctx.stroke();

    // Core slime tendril
    ctx.strokeStyle = '#2dd4bf';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(6.2, 0.5);
    ctx.bezierCurveTo(10.5, 4 + sway, 3, 11 + sway, 0, 7 + sway * 0.5);
    ctx.bezierCurveTo(-2.5, 3.5, 7, 1.5, 9, 5.5 + sway * 0.8);
    ctx.stroke();

    // Inner bright highlight
    ctx.strokeStyle = '#ccfbf1';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(6.2, 0.2);
    ctx.bezierCurveTo(10, 3.6 + sway, 3.3, 10.2 + sway, 0.4, 6.8 + sway * 0.5);
    ctx.stroke();

    // Luminous coiled tip
    ctx.fillStyle = '#99f6e4';
    ctx.beginPath();
    ctx.arc(9.2, 5.6 + sway * 0.8, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawHammer(
  ctx: CanvasRenderingContext2D,
  p: PlayerRenderState,
  handX: number,
  handY: number,
  attacking: boolean,
  swingT: number,
  combo: ComboPalette,
): void {
  let angle = -0.68;
  let reachX = -1;
  let reachY = -1;

  if (attacking) {
    const slam = Math.min(1, Math.pow(swingT, 0.72));
    if (p.comboStep === 2) {
      angle = 1.25 - slam * 2.55;
      reachX = 4 + Math.sin(swingT * Math.PI) * 5;
      reachY = -2;
    } else if (p.comboStep === 3) {
      angle = -1.95 + slam * 3.15;
      reachX = 6 + Math.sin(swingT * Math.PI) * 7;
      reachY = -2;
    } else {
      angle = -1.7 + slam * 2.85;
      reachX = 4 + Math.sin(swingT * Math.PI) * 5.5;
      reachY = -1.5;
    }

    // Heavy slam arc trail
    ctx.save();
    ctx.globalAlpha = (1 - swingT * 0.75) * 0.92;
    const arcRadius = p.comboStep === 3 ? 29 : 24;
    ctx.strokeStyle = combo.aura;
    ctx.lineWidth = p.comboStep === 3 ? 13 : 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (p.comboStep === 2) {
      ctx.arc(handX + 2, handY, arcRadius, 1.1, -1.15, true);
    } else {
      ctx.arc(handX + 2, handY, arcRadius, -1.45, 1.05);
    }
    ctx.stroke();

    ctx.strokeStyle = combo.bright;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    if (p.comboStep === 2) {
      ctx.arc(handX + 2, handY, arcRadius + 1.8, 0.95, -1.0, true);
    } else {
      ctx.arc(handX + 2, handY, arcRadius + 1.8, -1.3, 0.95);
    }
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(handX + reachX, handY + reachY);
  ctx.rotate(angle);

  // Heavy wooden/iron haft
  ctx.fillStyle = '#78350f';
  ctx.fillRect(-6, -1.8, 19, 3.6);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 0.85;
  ctx.strokeRect(-6, -1.8, 19, 3.6);

  // Iron grip ring & pommel
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(3.5, -2.2, 2.4, 4.4);
  ctx.fillStyle = '#d97706';
  ctx.beginPath();
  ctx.arc(-6.4, 0, 2.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  const headX = 12;
  const headW = p.comboStep === 3 && attacking ? 10.5 : 9;
  const headH = p.comboStep === 3 && attacking ? 18 : 15.5;
  const halfH = headH * 0.5;

  // Heavy beveled warhammer head
  ctx.beginPath();
  ctx.moveTo(headX, -halfH + 1.8);
  ctx.lineTo(headX + 2, -halfH);
  ctx.lineTo(headX + headW - 2, -halfH);
  ctx.lineTo(headX + headW, -halfH + 2);
  ctx.lineTo(headX + headW, halfH - 2);
  ctx.lineTo(headX + headW - 2, halfH);
  ctx.lineTo(headX + 2, halfH);
  ctx.lineTo(headX, halfH - 1.8);
  ctx.closePath();
  ctx.fillStyle = '#475569';
  ctx.fill();

  // Bright upper steel bevel
  ctx.beginPath();
  ctx.moveTo(headX + 0.6, -halfH + 2);
  ctx.lineTo(headX + 2.2, -halfH + 0.6);
  ctx.lineTo(headX + headW - 2.2, -halfH + 0.6);
  ctx.lineTo(headX + headW - 0.6, -halfH + 2.2);
  ctx.lineTo(headX + headW - 0.6, -2.2);
  ctx.lineTo(headX + 0.6, -2.2);
  ctx.closePath();
  ctx.fillStyle = attacking ? combo.bright : '#cbd5e1';
  ctx.fill();

  // Amber / elemental power core band
  ctx.fillStyle = attacking ? combo.core : '#f59e0b';
  ctx.fillRect(headX + 0.5, -2.2, headW - 1, 4.4);
  ctx.fillStyle = attacking ? '#ffffff' : '#fde047';
  ctx.fillRect(headX + 1.2, -1.4, headW - 2.4, 1.5);

  // Crown spike
  ctx.beginPath();
  ctx.moveTo(headX + headW, -2.1);
  ctx.lineTo(headX + headW + 2.6, 0);
  ctx.lineTo(headX + headW, 2.1);
  ctx.closePath();
  ctx.fillStyle = attacking ? combo.bright : '#fbbf24';
  ctx.fill();

  // Crisp dark outline
  ctx.beginPath();
  ctx.moveTo(headX, -halfH + 1.8);
  ctx.lineTo(headX + 2, -halfH);
  ctx.lineTo(headX + headW - 2, -halfH);
  ctx.lineTo(headX + headW, -halfH + 2);
  ctx.lineTo(headX + headW, halfH - 2);
  ctx.lineTo(headX + headW - 2, halfH);
  ctx.lineTo(headX + 2, halfH);
  ctx.lineTo(headX, halfH - 1.8);
  ctx.closePath();
  ctx.strokeStyle = attacking ? combo.edge : '#0f172a';
  ctx.lineWidth = 1.05;
  ctx.lineJoin = 'round';
  ctx.stroke();

  ctx.restore();
}

function drawBoomerang(
  ctx: CanvasRenderingContext2D,
  p: PlayerRenderState,
  handX: number,
  handY: number,
  attacking: boolean,
  swingT: number,
  combo: ComboPalette,
): void {
  if (attacking) {
    // Snappy throwing wind arc as the boomerang leaves Goop's hand
    ctx.save();
    ctx.globalAlpha = (1 - swingT * 0.78) * 0.85;
    ctx.strokeStyle =
      p.activeElement && p.activeElement !== 'none' ? combo.aura : 'rgba(52, 211, 153, 0.45)';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(handX + 4, handY - 1, 18, -0.95, 0.75);
    ctx.stroke();

    ctx.strokeStyle =
      p.activeElement && p.activeElement !== 'none' ? combo.bright : '#a7f3d0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(handX + 4, handY - 1, 19.5, -0.8, 0.6);
    ctx.stroke();
    ctx.restore();

    // Briefly hidden once launched past the initial throw snap
    if (swingT > 0.36) {
      return;
    }
  }

  const idleBob = Math.sin(p.animTime * 4.2) * 0.06;
  const angle = attacking ? -0.9 + swingT * 3.8 : -0.22 + idleBob;
  const throwOffset = attacking ? swingT * 10 : 0;
  const alpha = attacking ? Math.max(0, 1 - swingT * 2.6) : 1;

  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(handX + 2 + throwOffset, handY - 1);
  ctx.rotate(angle);

  // Curved V-shaped emerald/gold boomerang silhouette
  ctx.beginPath();
  ctx.moveTo(-4, -10.5);
  ctx.quadraticCurveTo(11, -11.5, 11.5, -3);
  ctx.quadraticCurveTo(11, 6, 1.5, 11.5);
  ctx.quadraticCurveTo(-1, 12, -2, 9.5);
  ctx.quadraticCurveTo(5.5, 4.5, 5.2, -2);
  ctx.quadraticCurveTo(5, -6.5, -4.5, -7);
  ctx.quadraticCurveTo(-6.2, -8.5, -4, -10.5);
  ctx.closePath();
  ctx.fillStyle = '#10b981';
  ctx.fill();

  // Leading-edge bright highlight
  ctx.strokeStyle =
    p.activeElement && p.activeElement !== 'none' ? combo.bright : '#6ee7b7';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-3.2, -9.8);
  ctx.quadraticCurveTo(10, -10.4, 10.4, -2.8);
  ctx.quadraticCurveTo(9.8, 5.2, 1.4, 10.2);
  ctx.stroke();

  // Gold elbow chevron & tip studs
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.moveTo(5.8, -5.8);
  ctx.lineTo(10.2, -5.2);
  ctx.lineTo(9.8, -0.4);
  ctx.lineTo(5.4, -1.6);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(-2.6, -8.6, 1.4, 0, Math.PI * 2);
  ctx.arc(0.4, 9.8, 1.4, 0, Math.PI * 2);
  ctx.fill();

  // Crisp dark outline
  ctx.beginPath();
  ctx.moveTo(-4, -10.5);
  ctx.quadraticCurveTo(11, -11.5, 11.5, -3);
  ctx.quadraticCurveTo(11, 6, 1.5, 11.5);
  ctx.quadraticCurveTo(-1, 12, -2, 9.5);
  ctx.quadraticCurveTo(5.5, 4.5, 5.2, -2);
  ctx.quadraticCurveTo(5, -6.5, -4.5, -7);
  ctx.quadraticCurveTo(-6.2, -8.5, -4, -10.5);
  ctx.closePath();
  ctx.strokeStyle = '#064e3b';
  ctx.lineWidth = 1;
  ctx.lineJoin = 'round';
  ctx.stroke();

  ctx.restore();
}

function drawWeapon(ctx: CanvasRenderingContext2D, p: PlayerRenderState, runBob: number): void {
  const attacking = p.attackVisualTimer > 0;
  const swingT = attacking ? Math.max(0, Math.min(1, 1 - p.attackVisualTimer / 0.18)) : 0;
  const combo = getComboPalette(p.comboStep, p.activeElement);
  const handX = 9.5 + (attacking ? 2 : 0);
  const handY = -12 + runBob * 0.7;

  // Subtle resting elemental aura around active weapon
  if (p.activeElement && p.activeElement !== 'none') {
    ctx.save();
    const elemGlow = ctx.createRadialGradient(handX + 8, handY, 2, handX + 8, handY, attacking ? 20 : 14);
    elemGlow.addColorStop(0, combo.aura);
    elemGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = elemGlow;
    ctx.beginPath();
    ctx.arc(handX + 8, handY, attacking ? 20 : 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Draw active weapon first or under hand nub for clean grip layering
  if (p.activeWeapon === 'whip') {
    drawWhip(ctx, p, handX, handY, attacking, swingT, combo);
  } else if (p.activeWeapon === 'hammer') {
    drawHammer(ctx, p, handX, handY, attacking, swingT, combo);
  } else if (p.activeWeapon === 'boomerang') {
    drawBoomerang(ctx, p, handX, handY, attacking, swingT, combo);
  } else {
    drawBlade(ctx, p, handX, handY, attacking, swingT, combo);
  }

  // Small amber slime hand nub gripping handle
  ctx.save();
  ctx.fillStyle = p.dashTimer > 0 ? '#fef08a' : '#f59e0b';
  ctx.strokeStyle = p.dashTimer > 0 ? '#fbbf24' : '#78350f';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(handX - 0.5, handY, 3.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.beginPath();
  ctx.arc(handX - 1.4, handY - 1, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPillPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): void {
  const r = Math.max(0, Math.min(radius, w * 0.5, h * 0.5));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawCoopGroundRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  bottomY: number,
  ringColor: string,
): void {
  ctx.save();
  ctx.fillStyle = ringColor;
  ctx.globalAlpha = 0.18;
  ctx.beginPath();
  ctx.ellipse(cx, bottomY - 3, 18.5, 10.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = ringColor;
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(cx, bottomY - 3, 18.5, 10.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawWeaponChargeAura(
  ctx: CanvasRenderingContext2D,
  p: PlayerRenderState,
  cx: number,
  bottomY: number,
): void {
  const ratio = Math.max(0, Math.min(1, p.weaponChargeRatio ?? 0));
  if (ratio <= 0.05 || p.downed) return;

  const palette =
    p.activeElement && p.activeElement !== 'none'
      ? ELEMENT_COLORS[p.activeElement]
      : { core: '#fde047', bright: '#fef9c3', aura: 'rgba(253, 224, 71, 0.45)', edge: '#d97706' };

  const arcY = bottomY - 12;
  const radius = 22;
  const nearFull = ratio >= 0.92;
  const pulse = nearFull ? 0.5 + 0.5 * Math.sin(p.animTime * 18) : 0;
  const startAngle = -Math.PI * 0.5;
  const endAngle = startAngle + Math.PI * 2 * ratio;

  ctx.save();

  // Subtle dark base track
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.52)';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.arc(cx, arcY, radius, 0, Math.PI * 2);
  ctx.stroke();

  // Outer glowing charge aura
  ctx.strokeStyle = palette.core;
  ctx.globalAlpha = nearFull ? 0.42 + pulse * 0.36 : 0.32 + ratio * 0.25;
  ctx.lineWidth = nearFull ? 7.5 + pulse * 2.5 : 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, arcY, radius, startAngle, endAngle);
  ctx.stroke();

  // Crisp main charge arc
  ctx.strokeStyle = nearFull ? palette.bright : palette.core;
  ctx.globalAlpha = 0.96;
  ctx.lineWidth = nearFull ? 3.2 : 2.6;
  ctx.beginPath();
  ctx.arc(cx, arcY, radius, startAngle, endAngle);
  ctx.stroke();

  // Bright leading tip spark
  const tipX = cx + Math.cos(endAngle) * radius;
  const tipY = arcY + Math.sin(endAngle) * radius;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(tipX, tipY, nearFull ? 2.8 + pulse * 0.9 : 2.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawDownedOverlay(
  ctx: CanvasRenderingContext2D,
  cx: number,
  centerY: number,
  bottomY: number,
  animTime: number,
  reviveProgress: number,
): void {
  const clampedProgress = Math.max(0, Math.min(1, reviveProgress));
  const isReviving = clampedProgress > 0;
  const ringColor = isReviving ? '#4ade80' : '#fb7185';
  const pulse = 0.5 + 0.5 * Math.sin(animTime * 6);
  const auraRadius = 25 + pulse * 2.2;

  ctx.save();

  // Pulsing downed aura fill
  ctx.fillStyle = ringColor;
  ctx.globalAlpha = 0.1 + pulse * 0.08;
  ctx.beginPath();
  ctx.arc(cx, centerY, auraRadius, 0, Math.PI * 2);
  ctx.fill();

  // Pulsing outer ring
  ctx.strokeStyle = ringColor;
  ctx.globalAlpha = 0.55 + pulse * 0.3;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, centerY, auraRadius, 0, Math.PI * 2);
  ctx.stroke();

  // Circular revive progress arc
  if (isReviving) {
    ctx.strokeStyle = '#4ade80';
    ctx.globalAlpha = 0.96;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, centerY, 26, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * clampedProgress);
    ctx.stroke();
  }

  // Crisp micro-label below the player
  if (typeof ctx.fillText === 'function') {
    const label = isReviving ? 'REVIVIR' : 'ABATIDO';
    ctx.font = '700 9.5px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const textW = typeof ctx.measureText === 'function' ? ctx.measureText(label).width : label.length * 5.8;
    const pillW = textW + 10;
    const pillH = 14;
    const pillX = cx - pillW * 0.5;
    const pillY = bottomY + 7;

    ctx.globalAlpha = 1;
    drawPillPath(ctx, pillX, pillY, pillW, pillH, 7);
    ctx.fillStyle = 'rgba(9, 13, 24, 0.86)';
    ctx.fill();
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = ringColor;
    ctx.fillText(label, cx, pillY + pillH * 0.5 + 0.5);
  }

  ctx.restore();
}

function drawPlayerNameTag(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  displayName: string,
  nameColor: string,
): void {
  if (typeof ctx.fillText !== 'function') return;
  const trimmed = displayName.trim();
  if (trimmed.length === 0) return;

  ctx.save();
  ctx.font = '700 11px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const textW =
    typeof ctx.measureText === 'function' ? ctx.measureText(trimmed).width : trimmed.length * 6.5;
  const padX = 7;
  const pillW = textW + padX * 2;
  const pillH = 16;
  const pillX = cx - pillW * 0.5;
  const pillY = topY - pillH - 22;

  drawPillPath(ctx, pillX, pillY, pillW, pillH, 8);
  ctx.fillStyle = 'rgba(9, 13, 24, 0.82)';
  ctx.fill();
  ctx.strokeStyle = nameColor;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = nameColor;
  ctx.fillText(trimmed, cx, pillY + pillH * 0.5 + 0.5);
  ctx.restore();
}

export function renderPlayerSprite(ctx: CanvasRenderingContext2D, p: PlayerRenderState): void {
  // Preserve invulnerability blink cadence when alive
  if (!p.downed && p.invulnTimer > 0 && Math.floor(p.invulnTimer * 18) % 2 === 0) {
    return;
  }

  const cx = p.x + p.w * 0.5;
  const bottomY = p.y + p.h;
  const centerY = p.y + p.h * 0.5;
  const speed = Math.hypot(p.vx, p.vy);
  const speedRatio = Math.min(1, speed / 240);
  const runBob =
    p.grounded && speed > 20 ? Math.sin(p.animTime * 16) * 2.1 : Math.sin(p.animTime * 3.5) * 0.65;
  const dashing = p.dashTimer > 0;
  const lean = dashing ? 0.13 : Math.max(-0.05, Math.min(0.07, (p.vx * p.facing) / 3400));

  const palette = p.slotIndex !== undefined ? getCoopPlayerPalette(p.slotIndex) : null;
  const ringColor = p.nameColor ?? palette?.ringColor;
  const resolvedNameColor = p.nameColor ?? palette?.nameColor ?? '#f8fafc';

  if (ringColor) {
    drawCoopGroundRing(ctx, cx, bottomY, ringColor);
  }

  drawAimIndicator(ctx, p, cx, bottomY);
  drawContactShadow(ctx, p, cx, bottomY);
  if ((p.weaponChargeRatio ?? 0) > 0.05 && !p.downed) {
    drawWeaponChargeAura(ctx, p, cx, bottomY);
  }

  ctx.save();
  if (p.downed) {
    ctx.globalAlpha = 0.42;
  }
  ctx.translate(cx, bottomY);
  ctx.scale(p.facing * p.scaleX, p.scaleY);
  ctx.transform(1, 0, -lean, 1, 0, 0);

  if (dashing) {
    drawDashAura(ctx, runBob);
  }

  drawScarf(ctx, p, runBob, speedRatio, dashing);
  drawSlimeBody(ctx, p, runBob, dashing);
  drawHeadband(ctx, p, runBob, speedRatio, dashing);
  drawVisorAndEyes(ctx, p, runBob);
  drawSantaHat(ctx, {
    x: -0.5,
    y: -27.2 + runBob,
    width: 27,
    height: 20,
    tilt: -0.1,
    droop:
      Math.sin(p.animTime * (dashing ? 22 : 9)) * (2.2 + speedRatio * 2.4) + (dashing ? 3.5 : 0),
    withHolly: true,
  });
  drawWeapon(ctx, p, runBob);

  ctx.restore();

  if (p.downed) {
    drawDownedOverlay(ctx, cx, centerY, bottomY, p.animTime, p.reviveProgress ?? 0);
  }

  if (p.displayName && p.displayName.trim().length > 0) {
    drawPlayerNameTag(ctx, cx, p.y, p.displayName, resolvedNameColor);
  }
}
