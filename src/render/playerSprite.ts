import type { CoopPlayerPalette, ElementType, Facing } from '../engine/types';
import type { CharacterId } from '../systems/characters';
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
  characterId?: CharacterId;
  isShadowClone?: boolean;
  orcRoarActive?: boolean;
  ultimateReady?: boolean;
  orcUltActive?: boolean;
}

interface ClassVisualStyle {
  bodyStops: [string, string, string, string, string];
  dashBodyStops: [string, string, string, string];
  outerContour: string;
  dashContour: string;
  coreGlowInner: string;
  coreGlowOuter: string;
  depthShade: string;
  bounceRim: string;
  bubbleTint: string;
  scarfBack: [string, string];
  scarfFront: [string, string, string];
  scarfTrim: string;
  scarfStitch: string;
  bandStops: [string, string, string];
  bandTailBack: string;
  bandTailFront: string;
  bandSeam: string;
  bandHighlight: string;
  bandKnot: string;
  visorBezel: string;
  eyeIdle: string;
  eyeGlow: string;
  handFill: string;
  handStroke: string;
  handDashFill: string;
  handDashStroke: string;
}

const DEFAULT_CLASS_STYLE: ClassVisualStyle = {
  bodyStops: [
    'rgba(253, 230, 138, 0.96)',
    'rgba(251, 191, 36, 0.93)',
    'rgba(245, 158, 11, 0.91)',
    'rgba(217, 119, 6, 0.94)',
    'rgba(180, 83, 9, 0.96)',
  ],
  dashBodyStops: ['#fefce8', '#fef08a', '#fbbf24', '#f59e0b'],
  outerContour: 'rgba(120, 53, 15, 0.85)',
  dashContour: '#fef08a',
  coreGlowInner: 'rgba(254, 249, 195, 0.5)',
  coreGlowOuter: 'rgba(251, 191, 36, 0.14)',
  depthShade: 'rgba(146, 64, 14, 0.28)',
  bounceRim: 'rgba(254, 240, 138, 0.34)',
  bubbleTint: '254, 249, 195',
  scarfBack: ['#7f1d1d', '#991b1b'],
  scarfFront: ['#b91c1c', '#dc2626', '#ef4444'],
  scarfTrim: 'rgba(248, 250, 252, 0.92)',
  scarfStitch: 'rgba(34, 197, 94, 0.88)',
  bandStops: ['#f87171', '#ef4444', '#b91c1c'],
  bandTailBack: '#b91c1c',
  bandTailFront: '#ef4444',
  bandSeam: '#7f1d1d',
  bandHighlight: 'rgba(254, 202, 202, 0.65)',
  bandKnot: '#dc2626',
  visorBezel: '#312e81',
  eyeIdle: '#fef9c3',
  eyeGlow: 'rgba(253, 224, 71, 0.42)',
  handFill: '#f59e0b',
  handStroke: '#78350f',
  handDashFill: '#fef08a',
  handDashStroke: '#fbbf24',
};

const CLASS_VISUAL_STYLES: Record<CharacterId, ClassVisualStyle> = {
  ninja: {
    bodyStops: [
      'rgba(165, 180, 252, 0.96)',
      'rgba(99, 102, 241, 0.94)',
      'rgba(67, 56, 202, 0.93)',
      'rgba(49, 46, 129, 0.95)',
      'rgba(30, 27, 75, 0.97)',
    ],
    dashBodyStops: ['#e0e7ff', '#a5b4fc', '#6366f1', '#f43f5e'],
    outerContour: 'rgba(15, 23, 42, 0.92)',
    dashContour: '#c7d2fe',
    coreGlowInner: 'rgba(253, 224, 71, 0.46)',
    coreGlowOuter: 'rgba(99, 102, 241, 0.2)',
    depthShade: 'rgba(15, 23, 42, 0.36)',
    bounceRim: 'rgba(251, 191, 36, 0.26)',
    bubbleTint: '224, 231, 255',
    scarfBack: ['#1e1b4b', '#312e81'],
    scarfFront: ['#9f1239', '#e11d48', '#f43f5e'],
    scarfTrim: 'rgba(248, 250, 252, 0.92)',
    scarfStitch: 'rgba(99, 102, 241, 0.92)',
    bandStops: ['#fb7185', '#f43f5e', '#be123c'],
    bandTailBack: '#9f1239',
    bandTailFront: '#f43f5e',
    bandSeam: '#4c0519',
    bandHighlight: 'rgba(255, 228, 230, 0.72)',
    bandKnot: '#e11d48',
    visorBezel: '#4338ca',
    eyeIdle: '#fef08a',
    eyeGlow: 'rgba(253, 224, 71, 0.48)',
    handFill: '#4f46e5',
    handStroke: '#1e1b4b',
    handDashFill: '#c7d2fe',
    handDashStroke: '#6366f1',
  },
  mage: {
    bodyStops: [
      'rgba(233, 213, 255, 0.96)',
      'rgba(192, 132, 252, 0.94)',
      'rgba(168, 85, 247, 0.92)',
      'rgba(126, 34, 206, 0.94)',
      'rgba(88, 28, 135, 0.96)',
    ],
    dashBodyStops: ['#f5f3ff', '#bae6fd', '#c084fc', '#7e22ce'],
    outerContour: 'rgba(59, 7, 100, 0.9)',
    dashContour: '#38bdf8',
    coreGlowInner: 'rgba(56, 189, 248, 0.56)',
    coreGlowOuter: 'rgba(168, 85, 247, 0.22)',
    depthShade: 'rgba(59, 7, 100, 0.34)',
    bounceRim: 'rgba(56, 189, 248, 0.38)',
    bubbleTint: '186, 230, 253',
    scarfBack: ['#4c1d95', '#581c87'],
    scarfFront: ['#6d28d9', '#7c3aed', '#a855f7'],
    scarfTrim: 'rgba(224, 242, 254, 0.92)',
    scarfStitch: 'rgba(56, 189, 248, 0.92)',
    bandStops: ['#d8b4fe', '#a855f7', '#6b21a8'],
    bandTailBack: '#581c87',
    bandTailFront: '#c084fc',
    bandSeam: '#3b0764',
    bandHighlight: 'rgba(224, 242, 254, 0.72)',
    bandKnot: '#7e22ce',
    visorBezel: '#38bdf8',
    eyeIdle: '#bae6fd',
    eyeGlow: 'rgba(56, 189, 248, 0.55)',
    handFill: '#9333ea',
    handStroke: '#3b0764',
    handDashFill: '#bae6fd',
    handDashStroke: '#38bdf8',
  },
  orc: {
    bodyStops: [
      'rgba(187, 247, 208, 0.96)',
      'rgba(74, 222, 128, 0.94)',
      'rgba(34, 197, 94, 0.92)',
      'rgba(21, 128, 61, 0.95)',
      'rgba(20, 83, 45, 0.97)',
    ],
    dashBodyStops: ['#dcfce7', '#86efac', '#22c55e', '#ea580c'],
    outerContour: 'rgba(5, 46, 22, 0.92)',
    dashContour: '#fb923c',
    coreGlowInner: 'rgba(254, 240, 138, 0.36)',
    coreGlowOuter: 'rgba(34, 197, 94, 0.2)',
    depthShade: 'rgba(5, 46, 22, 0.34)',
    bounceRim: 'rgba(134, 239, 172, 0.32)',
    bubbleTint: '220, 252, 231',
    scarfBack: ['#7c2d12', '#9a3412'],
    scarfFront: ['#b45309', '#ea580c', '#fb923c'],
    scarfTrim: 'rgba(254, 243, 199, 0.92)',
    scarfStitch: 'rgba(220, 38, 38, 0.9)',
    bandStops: ['#fb923c', '#dc2626', '#991b1b'],
    bandTailBack: '#7f1d1d',
    bandTailFront: '#ea580c',
    bandSeam: '#450a0a',
    bandHighlight: 'rgba(254, 215, 170, 0.72)',
    bandKnot: '#b45309',
    visorBezel: '#7c2d12',
    eyeIdle: '#fed7aa',
    eyeGlow: 'rgba(251, 146, 60, 0.5)',
    handFill: '#16a34a',
    handStroke: '#14532d',
    handDashFill: '#86efac',
    handDashStroke: '#fb923c',
  },
  engineer: {
    bodyStops: [
      'rgba(254, 240, 138, 0.96)',
      'rgba(251, 191, 36, 0.94)',
      'rgba(245, 158, 11, 0.92)',
      'rgba(194, 65, 12, 0.94)',
      'rgba(124, 45, 18, 0.96)',
    ],
    dashBodyStops: ['#fef9c3', '#fde68a', '#f59e0b', '#38bdf8'],
    outerContour: 'rgba(69, 26, 3, 0.9)',
    dashContour: '#38bdf8',
    coreGlowInner: 'rgba(254, 249, 195, 0.5)',
    coreGlowOuter: 'rgba(245, 158, 11, 0.16)',
    depthShade: 'rgba(124, 45, 18, 0.32)',
    bounceRim: 'rgba(56, 189, 248, 0.3)',
    bubbleTint: '254, 243, 199',
    scarfBack: ['#1e293b', '#334155'],
    scarfFront: ['#0369a1', '#0284c7', '#38bdf8'],
    scarfTrim: 'rgba(248, 250, 252, 0.92)',
    scarfStitch: 'rgba(251, 191, 36, 0.92)',
    bandStops: ['#fbbf24', '#b45309', '#78350f'],
    bandTailBack: '#451a03',
    bandTailFront: '#d97706',
    bandSeam: '#451a03',
    bandHighlight: 'rgba(254, 243, 199, 0.72)',
    bandKnot: '#92400e',
    visorBezel: '#d97706',
    eyeIdle: '#e0f2fe',
    eyeGlow: 'rgba(56, 189, 248, 0.52)',
    handFill: '#d97706',
    handStroke: '#451a03',
    handDashFill: '#fef08a',
    handDashStroke: '#38bdf8',
  },
};

function getClassVisualStyle(characterId?: CharacterId): ClassVisualStyle {
  if (characterId && characterId in CLASS_VISUAL_STYLES) {
    return CLASS_VISUAL_STYLES[characterId];
  }
  return DEFAULT_CLASS_STYLE;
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
  style: ClassVisualStyle,
): void {
  const airLift = !p.grounded ? Math.max(-5, Math.min(6, p.vy * 0.014)) : 0;
  const flutterFreq = dashing ? 26 : 10 + speedRatio * 7;
  const wave1 = Math.sin(p.animTime * flutterFreq) * (2.2 + speedRatio * 1.6);
  const wave2 = Math.cos(p.animTime * (flutterFreq * 0.85) + 0.9) * (2.4 + speedRatio * 2);
  const trailLen = dashing ? 29 : 19 + speedRatio * 6;

  ctx.save();

  // Rear dark shadow layer
  const backGrad = ctx.createLinearGradient(-8, -24 + runBob, -trailLen - 4, -6 + airLift);
  backGrad.addColorStop(0, style.scarfBack[0]);
  backGrad.addColorStop(1, style.scarfBack[1]);
  ctx.fillStyle = backGrad;
  ctx.beginPath();
  ctx.moveTo(-8, -23 + runBob);
  ctx.quadraticCurveTo(-trailLen * 0.65, -20 + runBob + wave2 * 0.6, -trailLen - 2, -10 + runBob + wave2 + airLift);
  ctx.quadraticCurveTo(-trailLen * 0.6, -3 + runBob + wave1 * 0.4, -5, -7 + runBob * 0.4);
  ctx.closePath();
  ctx.fill();

  // Main layered festive scarf
  const frontGrad = ctx.createLinearGradient(-6, -24 + runBob, -trailLen, -4 + airLift);
  frontGrad.addColorStop(0, style.scarfFront[0]);
  frontGrad.addColorStop(0.55, style.scarfFront[1]);
  frontGrad.addColorStop(1, style.scarfFront[2]);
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
  ctx.strokeStyle = style.scarfTrim;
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

  // Class accent festive edge stitch near scarf tip
  ctx.strokeStyle = style.scarfStitch;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(-trailLen * 0.72, -11.5 + runBob + wave1 * 0.6 + airLift * 0.45);
  ctx.lineTo(-trailLen + 1.2, -7.2 + runBob + wave1 + airLift);
  ctx.stroke();

  ctx.restore();
}

function buildSlimeBodyPath(
  ctx: CanvasRenderingContext2D,
  runBob: number,
  animTime: number,
  characterId?: CharacterId,
): void {
  const topY = -32 + runBob;
  const drip1 = Math.sin(animTime * 4.4) * 0.9;
  const drip2 = Math.sin(animTime * 5.2 + 1.8) * 1.1;
  const drip3 = Math.sin(animTime * 4.7 + 3.4) * 0.85;
  const drip4 = Math.sin(animTime * 5.6 + 4.9) * 0.75;

  if (characterId === 'orc') {
    // Broader, brawnier war-slime silhouette with muscular shoulders
    const orcTopY = -32.6 + runBob;
    ctx.beginPath();
    ctx.moveTo(-15.2, -15.5 + runBob * 0.6);
    ctx.bezierCurveTo(-16.1, -26.8 + runBob, -10.8, orcTopY, 0, orcTopY);
    ctx.bezierCurveTo(10.8, orcTopY, 16.1, -26.8 + runBob, 15.2, -15.5 + runBob * 0.6);
    ctx.bezierCurveTo(16.0, -7.2 + runBob * 0.2, 15.4, -2.5, 12.8, -1.5 + drip4 * 0.4);
    ctx.quadraticCurveTo(9.8, 0.7 + drip4, 6.8, -1.3 + drip3 * 0.3);
    ctx.quadraticCurveTo(3.4, 0.9 + drip3, 0.2, -1.4 + drip2 * 0.2);
    ctx.quadraticCurveTo(-3.4, 0.8 + drip2, -6.9, -1.3 + drip1 * 0.3);
    ctx.quadraticCurveTo(-10.4, 0.6 + drip1, -13.2, -1.7 + drip1 * 0.3);
    ctx.bezierCurveTo(-15.5, -3.2, -16.0, -7.4 + runBob * 0.2, -15.2, -15.5 + runBob * 0.6);
    ctx.closePath();
    return;
  }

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
  style: ClassVisualStyle,
): void {
  const topY = -32 + runBob;
  const isOrc = p.characterId === 'orc';

  ctx.save();
  buildSlimeBodyPath(ctx, runBob, p.animTime, p.characterId);

  const bodyGrad = ctx.createLinearGradient(isOrc ? -5 : -4, topY, isOrc ? 6 : 5, 0);
  if (dashing) {
    bodyGrad.addColorStop(0, style.dashBodyStops[0]);
    bodyGrad.addColorStop(0.42, style.dashBodyStops[1]);
    bodyGrad.addColorStop(0.82, style.dashBodyStops[2]);
    bodyGrad.addColorStop(1, style.dashBodyStops[3]);
  } else {
    bodyGrad.addColorStop(0, style.bodyStops[0]);
    bodyGrad.addColorStop(0.28, style.bodyStops[1]);
    bodyGrad.addColorStop(0.66, style.bodyStops[2]);
    bodyGrad.addColorStop(0.9, style.bodyStops[3]);
    bodyGrad.addColorStop(1, style.bodyStops[4]);
  }
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Clipped internal translucent layers
  ctx.save();
  ctx.clip();

  // Soft translucent inner core glow
  const coreGlow = ctx.createRadialGradient(-2, -19 + runBob, 1, -2, -19 + runBob, isOrc ? 17 : 14);
  coreGlow.addColorStop(0, dashing ? 'rgba(255, 255, 255, 0.72)' : style.coreGlowInner);
  coreGlow.addColorStop(0.6, style.coreGlowOuter);
  coreGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = coreGlow;
  ctx.fillRect(isOrc ? -18 : -15, topY - 2, isOrc ? 36 : 30, 38);

  // Subtle lower-right depth shade
  ctx.fillStyle = dashing ? 'rgba(15, 23, 42, 0.14)' : style.depthShade;
  ctx.beginPath();
  ctx.ellipse(isOrc ? 8 : 6.5, -5.5 + runBob * 0.2, isOrc ? 13 : 11, 9, -0.3, 0, Math.PI * 2);
  ctx.fill();

  // Warm bounce highlight along bottom ooze rim
  ctx.fillStyle = style.bounceRim;
  ctx.beginPath();
  ctx.ellipse(-2, -1.6, isOrc ? 10.5 : 8.5, 2.3, 0, 0, Math.PI * 2);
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
    ctx.fillStyle = `rgba(${style.bubbleTint}, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(bx, by, b.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = `rgba(255, 255, 255, ${(alpha * 0.95).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(bx - b.r * 0.32, by - b.r * 0.32, Math.max(0.45, b.r * 0.3), 0, Math.PI * 2);
    ctx.fill();
  }

  // Diagonal sheen band during dash
  if (dashing) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
    ctx.beginPath();
    ctx.moveTo(-16, -8 + runBob);
    ctx.lineTo(2, -33 + runBob);
    ctx.lineTo(9, -33 + runBob);
    ctx.lineTo(-9, -8 + runBob);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();

  // Gooey outer contour
  buildSlimeBodyPath(ctx, runBob, p.animTime, p.characterId);
  ctx.strokeStyle = dashing ? style.dashContour : style.outerContour;
  ctx.lineWidth = isOrc ? 1.65 : 1.35;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Shadow clone indigo spectral tint overlay
  if (p.isShadowClone) {
    buildSlimeBodyPath(ctx, runBob, p.animTime, p.characterId);
    ctx.fillStyle = 'rgba(49, 46, 129, 0.5)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(129, 140, 248, 0.9)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Crisp curved upper-left specular jelly highlight
  ctx.fillStyle = dashing ? 'rgba(255, 255, 255, 0.78)' : 'rgba(255, 255, 255, 0.62)';
  ctx.beginPath();
  ctx.ellipse(isOrc ? -7.4 : -6.1, -24.8 + runBob, isOrc ? 4.8 : 4.3, 2.2, -0.58, 0, Math.PI * 2);
  ctx.fill();

  // Secondary pinpoint shine dot
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.beginPath();
  ctx.arc(isOrc ? -10.8 : -9.3, -20 + runBob, 1.05, 0, Math.PI * 2);
  ctx.fill();

  // Thin forward rim highlight
  ctx.strokeStyle = 'rgba(255, 251, 235, 0.45)';
  ctx.lineWidth = 1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(isOrc ? 3.2 : 1.5, -18.5 + runBob, isOrc ? 11.2 : 10.2, -0.95, -0.18);
  ctx.stroke();

  ctx.restore();
}

function drawHeadband(
  ctx: CanvasRenderingContext2D,
  p: PlayerRenderState,
  runBob: number,
  speedRatio: number,
  dashing: boolean,
  style: ClassVisualStyle,
): void {
  const isNinja = p.characterId === 'ninja';
  const isOrc = p.characterId === 'orc';
  const bandY = (isOrc ? -26.8 : -27.5) + runBob;
  const halfW = isOrc ? 13.4 : 12.7;
  const freq = dashing ? 28 : 12 + speedRatio * 8;
  const tailLen = isNinja
    ? dashing
      ? 26
      : 19 + speedRatio * 6
    : dashing
      ? 14
      : 9 + speedRatio * 4;
  const w1 = Math.sin(p.animTime * freq) * (isNinja ? 3.2 : 2.2);
  const w2 = Math.sin(p.animTime * (freq * 0.92) + 1.5) * (isNinja ? 3.6 : 2.6);

  ctx.save();

  // Twin fluttering knot tails behind the head
  ctx.fillStyle = style.bandTailBack;
  ctx.beginPath();
  ctx.moveTo(-halfW + 0.5, bandY + 2);
  ctx.quadraticCurveTo(
    -halfW - tailLen * 0.55,
    bandY + 1 + w2 * 0.65,
    -halfW - tailLen,
    bandY + (isNinja ? 9.5 : 6) + w2,
  );
  ctx.quadraticCurveTo(-halfW - tailLen * 0.5, bandY + (isNinja ? 7.2 : 5.5) + w2 * 0.4, -halfW + 0.5, bandY + 3.8);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = style.bandTailFront;
  ctx.beginPath();
  ctx.moveTo(-halfW + 0.3, bandY + 1.3);
  ctx.quadraticCurveTo(
    -halfW - tailLen * 0.55,
    bandY - (isNinja ? 2.4 : 1.5) + w1 * 0.75,
    -halfW - tailLen - (isNinja ? 4.5 : 2),
    bandY + (isNinja ? 3.4 : 2.5) + w1,
  );
  ctx.quadraticCurveTo(-halfW - tailLen * 0.5, bandY + (isNinja ? 4.6 : 3) + w1 * 0.4, -halfW + 0.3, bandY + 3.4);
  ctx.closePath();
  ctx.fill();

  // Curved headband across forehead
  const bandGrad = ctx.createLinearGradient(0, bandY - 1, 0, bandY + 4);
  bandGrad.addColorStop(0, style.bandStops[0]);
  bandGrad.addColorStop(0.42, style.bandStops[1]);
  bandGrad.addColorStop(1, style.bandStops[2]);
  ctx.fillStyle = bandGrad;
  ctx.beginPath();
  ctx.moveTo(-halfW, bandY + 0.3);
  ctx.quadraticCurveTo(0, bandY - 1.2, halfW - 0.1, bandY + 0.3);
  ctx.lineTo(halfW + 0.1, bandY + 4);
  ctx.quadraticCurveTo(0, bandY + 2.7, -halfW - 0.1, bandY + 4);
  ctx.closePath();
  ctx.fill();

  // Dark underside seam
  ctx.strokeStyle = style.bandSeam;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-halfW, bandY + 4);
  ctx.quadraticCurveTo(0, bandY + 2.7, halfW, bandY + 4);
  ctx.stroke();

  // Subtle top highlight trim
  ctx.strokeStyle = style.bandHighlight;
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(-halfW + 1.5, bandY + 0.6);
  ctx.quadraticCurveTo(0, bandY - 0.7, halfW - 1.5, bandY + 0.6);
  ctx.stroke();

  // Tied knot on the rear edge
  ctx.fillStyle = style.bandKnot;
  ctx.strokeStyle = style.bandSeam;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.arc(-halfW + 0.3, bandY + 2.2, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Engineer: brass steampunk helmet rivets on headband rim
  if (p.characterId === 'engineer') {
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 0.55;
    for (const rx of [-8.5, -2.8, 3.2, 8.8]) {
      ctx.beginPath();
      ctx.arc(rx, bandY + 2.0, 1.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawVisorAndEyes(
  ctx: CanvasRenderingContext2D,
  p: PlayerRenderState,
  runBob: number,
  style: ClassVisualStyle,
): void {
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
  ctx.strokeStyle = style.visorBezel;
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
    // Class-distinct expressive eyes when idle/running
    if (p.characterId === 'ninja') {
      // Sharp glowing cyan-crimson shinobi eyes
      for (const [idx, ex] of [leftX, rightX].entries()) {
        const outerGlow = idx === 0 ? 'rgba(34, 211, 238, 0.56)' : 'rgba(251, 113, 133, 0.56)';
        const eyeCore = idx === 0 ? '#67e8f9' : '#fda4af';
        const eyeMid = idx === 0 ? '#06b6d4' : '#f43f5e';
        const glow = ctx.createRadialGradient(ex, eyeY, 0.4, ex, eyeY, 4.2);
        glow.addColorStop(0, outerGlow);
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(ex, eyeY, 4.2, 0, Math.PI * 2);
        ctx.fill();

        const slope = idx === 0 ? 1 : -1;
        ctx.fillStyle = eyeMid;
        ctx.beginPath();
        ctx.moveTo(ex - 2.3, eyeY - 1.5 * slope);
        ctx.lineTo(ex + 2.3, eyeY + 0.2 * slope);
        ctx.lineTo(ex + 1.8, eyeY + 1.8);
        ctx.lineTo(ex - 2.1, eyeY + 1.3);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = eyeCore;
        ctx.beginPath();
        ctx.arc(ex, eyeY + 0.1, 1.0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (p.characterId === 'mage') {
      // Glowing cyan mystic almond/diamond eyes
      for (const ex of [leftX, rightX]) {
        const glow = ctx.createRadialGradient(ex, eyeY, 0.4, ex, eyeY, 4.5);
        glow.addColorStop(0, 'rgba(56, 189, 248, 0.66)');
        glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(ex, eyeY, 4.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(ex, eyeY - 2.8);
        ctx.lineTo(ex + 2.0, eyeY);
        ctx.lineTo(ex, eyeY + 2.6);
        ctx.lineTo(ex - 2.0, eyeY);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#f0f9ff';
        ctx.beginPath();
        ctx.arc(ex, eyeY - 0.3, 0.95, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (p.characterId === 'orc') {
      // Fierce furrowed war-brow amber eyes
      for (const [idx, ex] of [leftX, rightX].entries()) {
        const glow = ctx.createRadialGradient(ex, eyeY, 0.4, ex, eyeY, 4.0);
        glow.addColorStop(0, 'rgba(251, 146, 60, 0.62)');
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(ex, eyeY, 4.0, 0, Math.PI * 2);
        ctx.fill();

        const dir = idx === 0 ? 1 : -1;
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.moveTo(ex - 2.1 * dir, eyeY - 1.9);
        ctx.lineTo(ex + 2.1 * dir, eyeY - 0.2);
        ctx.lineTo(ex + 1.8 * dir, eyeY + 2.0);
        ctx.lineTo(ex - 1.8 * dir, eyeY + 1.6);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(ex, eyeY + 0.3, 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
      // Heavy furrowed brow lines pressing down above eyes
      ctx.strokeStyle = '#052e16';
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(leftX - 2.5, eyeY - 2.9);
      ctx.lineTo(leftX + 2.4, eyeY - 0.9);
      ctx.moveTo(rightX + 2.5, eyeY - 2.9);
      ctx.lineTo(rightX - 2.4, eyeY - 0.9);
      ctx.stroke();
    } else if (p.characterId === 'engineer') {
      // Glowing cyan goggle lenses inside brass rims
      for (const ex of [leftX, rightX]) {
        const lensGrad = ctx.createRadialGradient(ex - 0.8, eyeY - 0.9, 0.3, ex, eyeY, 3.8);
        lensGrad.addColorStop(0, '#f0f9ff');
        lensGrad.addColorStop(0.55, '#38bdf8');
        lensGrad.addColorStop(1, '#0284c7');
        ctx.fillStyle = lensGrad;
        ctx.beginPath();
        ctx.arc(ex, eyeY, 3.55, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.beginPath();
        ctx.arc(ex - 1.15, eyeY - 1.15, 1.0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Default warm glowing idle/run eyes (100% backward-compatible)
      for (const ex of [leftX, rightX]) {
        const glow = ctx.createRadialGradient(ex, eyeY, 0.5, ex, eyeY, 3.6);
        glow.addColorStop(0, style.eyeGlow);
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(ex, eyeY, 3.6, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = style.eyeIdle;
        ctx.beginPath();
        ctx.roundRect(ex - 1.65, eyeY - 2.1, 3.3, 4.2, 1.3);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex - 0.55, eyeY - 0.9, 0.65, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Class-specific face/visor accents
  if (p.characterId === 'orc') {
    // Crimson war-paint streaks on cheeks beside visor
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.92)';
    ctx.lineWidth = 1.65;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6.8, eyeY + 1.4);
    ctx.lineTo(-4.0, eyeY + 4.8);
    ctx.moveTo(-9.4, eyeY + 3.2);
    ctx.lineTo(-6.8, eyeY + 6.4);
    ctx.moveTo(11.6, eyeY + 1.8);
    ctx.lineTo(13.8, eyeY + 4.4);
    ctx.stroke();

    // Prominent curved ivory bottom tusks curving boldly upward
    ctx.fillStyle = '#fefce8';
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 0.85;
    ctx.lineJoin = 'round';
    // Left tusk
    ctx.beginPath();
    ctx.moveTo(-0.5, vy + vh + 0.8);
    ctx.quadraticCurveTo(-2.6, vy + vh - 0.8, -1.6, vy + vh - 4.8);
    ctx.quadraticCurveTo(0.8, vy + vh - 1.6, 2.5, vy + vh + 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Right tusk
    ctx.beginPath();
    ctx.moveTo(9.0, vy + vh + 0.8);
    ctx.quadraticCurveTo(11.8, vy + vh - 0.6, 12.2, vy + vh - 5.2);
    ctx.quadraticCurveTo(13.6, vy + vh - 1.4, 11.4, vy + vh + 1.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (p.characterId === 'engineer') {
    // Brass goggle strap wrapping around rear head
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-12.8, eyeY);
    ctx.lineTo(leftX - 4.0, eyeY);
    ctx.stroke();

    // Heavy twin brass steampunk goggle bezels encircling glowing cyan lenses
    for (const ex of [leftX, rightX]) {
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(ex, eyeY, 4.1, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(ex, eyeY, 4.05, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(ex, eyeY - 4.05, 0.7, 0, Math.PI * 2);
      ctx.arc(ex, eyeY + 4.05, 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    // Copper nose bridge rivet between goggle rims
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(leftX + 3.9, eyeY);
    ctx.lineTo(rightX - 3.9, eyeY);
    ctx.stroke();
  }

  ctx.restore();
}

function drawMageRuneCircle(
  ctx: CanvasRenderingContext2D,
  p: PlayerRenderState,
  cx: number,
  bottomY: number,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(p.animTime * 3.8);
  const rx = 21 + pulse * 1.5;
  const ry = 8.2 + pulse * 0.6;
  const cy = bottomY - 1.5;

  ctx.save();
  ctx.strokeStyle = '#a855f7';
  ctx.globalAlpha = 0.34 + pulse * 0.16;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  if (typeof ctx.ellipse === 'function') {
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  } else {
    ctx.arc(cx, cy, ry, 0, Math.PI * 2);
  }
  ctx.stroke();

  ctx.strokeStyle = '#38bdf8';
  ctx.globalAlpha = 0.42 + pulse * 0.18;
  ctx.lineWidth = 1;
  ctx.beginPath();
  if (typeof ctx.ellipse === 'function') {
    ctx.ellipse(cx, cy, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2);
  } else {
    ctx.arc(cx, cy, ry * 0.72, 0, Math.PI * 2);
  }
  ctx.stroke();

  // Slowly orbiting arcane glyph dots along circle rim
  ctx.fillStyle = '#e0f2fe';
  for (let i = 0; i < 6; i += 1) {
    const a = p.animTime * 1.6 + (i * Math.PI) / 3;
    const gx = cx + Math.cos(a) * rx * 0.86;
    const gy = cy + Math.sin(a) * ry * 0.86;
    ctx.globalAlpha = 0.5 + 0.4 * Math.sin(p.animTime * 5 + i);
    ctx.beginPath();
    ctx.arc(gx, gy, 1.35, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawClassBackAccents(
  ctx: CanvasRenderingContext2D,
  p: PlayerRenderState,
  runBob: number,
  speedRatio: number,
  dashing: boolean,
): void {
  if (p.characterId === 'ninja') {
    ctx.save();
    // Subtle swirling dark-indigo shadow wisps trailing behind shinobi
    const wispWave = Math.sin(p.animTime * 6.4);
    for (let i = 0; i < 3; i += 1) {
      const t = (p.animTime * 1.6 + i * 0.34) % 1;
      const wx = -12 - t * (16 + speedRatio * 10);
      const wy = -8 - i * 7.5 + runBob * 0.4 + Math.sin(t * Math.PI * 2 + i) * 3.5;
      ctx.globalAlpha = Math.sin(t * Math.PI) * 0.42;
      ctx.fillStyle = i % 2 === 0 ? '#1e1b4b' : '#4338ca';
      ctx.beginPath();
      ctx.arc(wx, wy, 4.2 - t * 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = '#6366f1';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-11, -14 + runBob);
    ctx.quadraticCurveTo(-22, -20 + wispWave * 4, -27, -11 - wispWave * 3);
    ctx.stroke();

    // Crossed mini katana / kunai hilt strapped diagonally behind shoulder
    ctx.globalAlpha = 1;
    // Primary katana sheath peeking upward behind left shoulder
    ctx.save();
    ctx.translate(-9.5, -24.5 + runBob * 0.7);
    ctx.rotate(-0.68);
    // Scabbard
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 0.7;
    ctx.fillRect(-1.5, -2, 3.0, 26);
    // Gold tsuba guard
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-3.8, -3.5, 7.6, 2.0);
    // Wrapped crimson hilt
    ctx.fillStyle = '#e11d48';
    ctx.fillRect(-1.7, -12.5, 3.4, 9.2);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-1.7, -10.5);
    ctx.lineTo(1.7, -8.5);
    ctx.moveTo(-1.7, -7.5);
    ctx.lineTo(1.7, -5.5);
    ctx.stroke();
    // Gold pommel cap
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-2.0, -13.6, 4.0, 1.5);
    ctx.restore();

    // Secondary mini kunai crossing opposite shoulder
    ctx.save();
    ctx.translate(6.5, -24.5 + runBob * 0.7);
    ctx.rotate(0.72);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-1.1, -1.5, 2.2, 12);
    ctx.fillStyle = '#475569';
    ctx.fillRect(-1.2, -7.5, 2.4, 6.2);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.arc(0, -9.2, 1.9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  } else if (p.characterId === 'mage') {
    // Flowing royal-violet arcane cape billowing behind
    const airLift = !p.grounded ? Math.max(-5, Math.min(6, p.vy * 0.014)) : 0;
    const freq = dashing ? 20 : 8 + speedRatio * 5;
    const w1 = Math.sin(p.animTime * freq) * (2.6 + speedRatio * 2.0);
    const w2 = Math.cos(p.animTime * freq * 0.85 + 0.8) * (2.4 + speedRatio * 1.8);
    const tailLen = dashing ? 32 : 24 + speedRatio * 6;

    ctx.save();
    const capeGrad = ctx.createLinearGradient(-4, -22 + runBob, -tailLen, 0 + airLift);
    capeGrad.addColorStop(0, '#4c1d95');
    capeGrad.addColorStop(0.55, '#6d28d9');
    capeGrad.addColorStop(1, '#312e81');
    ctx.fillStyle = capeGrad;
    ctx.beginPath();
    ctx.moveTo(-6, -23 + runBob);
    ctx.bezierCurveTo(
      -15,
      -20 + runBob + w1 * 0.4,
      -tailLen + 2,
      -12 + runBob + w2 * 0.7,
      -tailLen,
      -1 + airLift + w1,
    );
    ctx.quadraticCurveTo(-tailLen * 0.62, 2 + w2 * 0.5, -13, -1 + runBob * 0.2);
    ctx.lineTo(-5, -2.5);
    ctx.closePath();
    ctx.fill();

    // Inner starry cyan lining glimpse along lower hem
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-tailLen + 1.5, -1.5 + airLift + w1);
    ctx.quadraticCurveTo(-tailLen * 0.62, 1.4 + w2 * 0.5, -13, -1.5 + runBob * 0.2);
    ctx.stroke();

    // Gold embroidered stars along cape back
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(-16.5, -9.5 + runBob * 0.5 + w1 * 0.35, 1.1, 0, Math.PI * 2);
    ctx.arc(-21.5, -4.5 + airLift * 0.5 + w2 * 0.5, 0.9, 0, Math.PI * 2);
    ctx.fill();

    // Festive snowy white fur cape collar edge
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.94)';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-11.5, -20.5 + runBob);
    ctx.quadraticCurveTo(-5, -18 + runBob, 2, -20 + runBob);
    ctx.stroke();
    ctx.restore();
  } else if (p.characterId === 'engineer') {
    // Rotating brass cogwheel backpack with rising tiny steam puffs
    const packX = -15.8;
    const packY = -19.5 + runBob * 0.7;
    const pulse = 0.65 + 0.35 * Math.sin(p.animTime * 6.5);
    const spin = p.animTime * (dashing ? 8.5 : 2.6 + speedRatio * 2.2);

    ctx.save();
    // Rising animated steam puffs above exhaust pipe
    for (let i = 0; i < 3; i += 1) {
      const t = (p.animTime * 1.45 + i * 0.33) % 1;
      const sx = packX + 2.4 - t * 5.2 + Math.sin(t * 7 + i) * 1.2;
      const sy = packY - 4.5 - t * 13.5;
      const sr = 1.5 + t * 2.4;
      ctx.globalAlpha = (1 - t) * 0.62;
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Miniature brass exhaust pipe
    ctx.fillStyle = '#b45309';
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 0.8;
    ctx.fillRect(packX + 0.9, packY - 5.2, 3.2, 5.5);
    ctx.strokeRect(packX + 0.9, packY - 5.2, 3.2, 5.5);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(packX + 0.4, packY - 5.8, 4.2, 1.4);

    // Steel/copper tech housing
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 0.9;
    ctx.fillRect(packX, packY, 6.2, 12.2);
    ctx.strokeRect(packX, packY, 6.2, 12.2);

    // Glowing cyan boiler core slit
    ctx.fillStyle = `rgba(56, 189, 248, ${pulse.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(packX + 3.1, packY + 7.6, 1.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(packX + 2.7, packY + 7.2, 0.7, 0, Math.PI * 2);
    ctx.fill();

    // Visible rotating 8-tooth brass cogwheel on side of backpack
    const gx = packX + 0.4;
    const gy = packY + 4.4;
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(spin);
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 0.75;
    for (let i = 0; i < 8; i += 1) {
      const a = (i * Math.PI) / 4;
      const tx = Math.cos(a) * 5.8;
      const ty = Math.sin(a) * 5.8;
      ctx.fillRect(tx - 1.2, ty - 1.2, 2.4, 2.4);
    }
    ctx.beginPath();
    ctx.arc(0, 0, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(-1.2, -1.2, 0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }
}

function drawWizardHat(
  ctx: CanvasRenderingContext2D,
  p: PlayerRenderState,
  runBob: number,
  speedRatio: number,
  dashing: boolean,
): void {
  const sway =
    Math.sin(p.animTime * (dashing ? 18 : 6.5)) * (2.1 + speedRatio * 2.1) + (dashing ? 3.5 : 0);
  const baseY = -27.2 + runBob;

  ctx.save();
  ctx.translate(-0.6, baseY);
  ctx.rotate(-0.08);

  // Curved wide royal-violet wizard brim
  ctx.fillStyle = '#4c1d95';
  ctx.strokeStyle = '#1e1b4b';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.ellipse(0, 0.2, 16.8, 4.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Tall pointed crooked wizard cone sweeping gracefully back
  const tipX = -10.5 - sway;
  const tipY = -24.5;
  const coneGrad = ctx.createLinearGradient(0, 0, tipX, tipY);
  coneGrad.addColorStop(0, '#6d28d9');
  coneGrad.addColorStop(0.58, '#581c87');
  coneGrad.addColorStop(1, '#312e81');
  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.moveTo(-10.2, -0.5);
  ctx.quadraticCurveTo(-5.8, -14.5, tipX, tipY);
  ctx.quadraticCurveTo(3.2, -15.5, 9.8, -0.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#2e1065';
  ctx.lineWidth = 1.05;
  ctx.stroke();

  // Subtle gold arcane stars stamped on the wizard hat cone
  const drawMiniStar = (sx: number, sy: number, r: number): void => {
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(sx, sy - r);
    ctx.lineTo(sx + r * 0.34, sy - r * 0.34);
    ctx.lineTo(sx + r, sy);
    ctx.lineTo(sx + r * 0.34, sy + r * 0.34);
    ctx.lineTo(sx, sy + r);
    ctx.lineTo(sx - r * 0.34, sy + r * 0.34);
    ctx.lineTo(sx - r, sy);
    ctx.lineTo(sx - r * 0.34, sy - r * 0.34);
    ctx.closePath();
    ctx.fill();
  };
  drawMiniStar(2.2, -8.5, 2.3);
  drawMiniStar(-4.0, -14.2, 1.7);
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(-1.8, -5.8, 0.95, 0, Math.PI * 2);
  ctx.fill();

  // Gold ribbon band right above winter fur rim
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(-9.9, -2.5);
  ctx.quadraticCurveTo(0, -4.1, 9.6, -2.5);
  ctx.stroke();

  // Festive winter white fur rim along hat base
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 0.7;
  for (let i = -3; i <= 3; i += 1) {
    const fx = i * 3.1;
    const fy = -0.3 + Math.abs(i) * 0.28;
    ctx.beginPath();
    ctx.arc(fx, fy, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Glowing gold pom-pom dangling from pointed tip
  const pomHalo = ctx.createRadialGradient(tipX, tipY + 0.8, 0.6, tipX, tipY + 0.8, 5.8);
  pomHalo.addColorStop(0, 'rgba(254, 240, 138, 0.9)');
  pomHalo.addColorStop(0.5, 'rgba(250, 204, 21, 0.42)');
  pomHalo.addColorStop(1, 'rgba(250, 204, 21, 0)');
  ctx.fillStyle = pomHalo;
  ctx.beginPath();
  ctx.arc(tipX, tipY + 0.8, 5.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.arc(tipX, tipY + 0.8, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fefce8';
  ctx.beginPath();
  ctx.arc(tipX - 0.8, tipY, 0.95, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawClassBodyAccents(
  ctx: CanvasRenderingContext2D,
  p: PlayerRenderState,
  runBob: number,
): void {
  if (p.characterId === 'ninja') {
    // Dark shinobi face mask wrapping snug across the lower face
    const my = -14.2 + runBob;
    ctx.save();
    const maskGrad = ctx.createLinearGradient(-12, my, 12, -2);
    maskGrad.addColorStop(0, '#0f172a');
    maskGrad.addColorStop(0.55, '#1e293b');
    maskGrad.addColorStop(1, '#090d16');
    ctx.fillStyle = maskGrad;
    ctx.beginPath();
    ctx.moveTo(-12.5, my - 1.2);
    ctx.quadraticCurveTo(0, my + 2.6, 12.6, my - 1.2);
    ctx.bezierCurveTo(12.8, -7.8 + runBob * 0.2, 11.4, -3.4, 8.8, -2.8);
    ctx.quadraticCurveTo(0, -1.6, -9.2, -3.0);
    ctx.bezierCurveTo(-11.8, -3.8, -12.7, -8.2 + runBob * 0.2, -12.5, my - 1.2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // Subtle cloth folds and crimson shinobi trim accent
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(-7.5, my + 3.2);
    ctx.quadraticCurveTo(1, my + 5.1, 8.5, my + 2.8);
    ctx.stroke();

    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(-10.5, my + 0.1);
    ctx.quadraticCurveTo(0, my + 3.4, 10.6, my + 0.1);
    ctx.stroke();
    ctx.restore();
  } else if (p.characterId === 'mage') {
    // Gold star clasp on chest robe collar
    ctx.save();
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.arc(2.5, -10.5 + runBob * 0.4, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Orbiting glowing sapphire arcane crystal beside the mage
    const orbitAngle = p.animTime * 2.8;
    const crysX = Math.cos(orbitAngle) * 18.5;
    const crysY = -22 + runBob + Math.sin(orbitAngle * 1.5) * 4.5;
    const halo = ctx.createRadialGradient(crysX, crysY, 0.5, crysX, crysY, 6.8);
    halo.addColorStop(0, 'rgba(56, 189, 248, 0.82)');
    halo.addColorStop(0.55, 'rgba(59, 130, 246, 0.32)');
    halo.addColorStop(1, 'rgba(59, 130, 246, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(crysX, crysY, 6.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2563eb';
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(crysX, crysY - 5.2);
    ctx.lineTo(crysX + 2.9, crysY);
    ctx.lineTo(crysX, crysY + 5.2);
    ctx.lineTo(crysX - 2.9, crysY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.moveTo(crysX, crysY - 3.6);
    ctx.lineTo(crysX + 1.4, crysY - 0.3);
    ctx.lineTo(crysX, crysY + 1.8);
    ctx.lineTo(crysX - 1.4, crysY - 0.3);
    ctx.closePath();
    ctx.fill();

    // Floating companion rune sparkle
    const s2x = 13.5 + Math.sin(p.animTime * 3.8 + 1.4) * 1.2;
    const s2y = -27 + runBob + Math.cos(p.animTime * 5.2) * 1.8;
    ctx.fillStyle = '#c084fc';
    ctx.beginPath();
    ctx.arc(s2x, s2y, 1.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (p.characterId === 'orc') {
    ctx.save();
    // Heavy brass studded belt across broader orc waist
    const beltY = -9.6 + runBob * 0.25;
    ctx.fillStyle = '#451a03';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-14.6, beltY);
    ctx.quadraticCurveTo(0, beltY + 2.1, 14.6, beltY);
    ctx.lineTo(14.3, beltY + 4.8);
    ctx.quadraticCurveTo(0, beltY + 6.9, -14.3, beltY + 4.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Brass studs along belt
    ctx.fillStyle = '#f59e0b';
    for (const sx of [-10.5, -5.8, 8.8, 12.2]) {
      ctx.beginPath();
      ctx.arc(sx, beltY + 2.8, 1.05, 0, Math.PI * 2);
      ctx.fill();
    }
    // Chunky central brass buckle
    ctx.fillStyle = '#d97706';
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 0.8;
    ctx.fillRect(-1.5, beltY + 0.8, 7.6, 5.2);
    ctx.strokeRect(-1.5, beltY + 0.8, 7.6, 5.2);

    // Spiked dark-iron shoulder pauldrons on both flanks
    const drawPauldron = (px: number, dir: number): void => {
      const py = -16.5 + runBob * 0.45;
      // Steel spikes jutting outward/upward
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(px + dir * 1.2, py - 2.6);
      ctx.lineTo(px + dir * 4.8, py - 7.4);
      ctx.lineTo(px + dir * 4.6, py - 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(px + dir * 2.4, py + 0.2);
      ctx.lineTo(px + dir * 7.2, py - 1.8);
      ctx.lineTo(px + dir * 3.8, py + 3.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Dark-iron curved guard plate
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.arc(px, py + 0.8, 4.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Brass rivet rim detail
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(px + dir * 1.2, py + 0.8, 1.15, 0, Math.PI * 2);
      ctx.fill();
    };
    drawPauldron(-13.8, -1);
    drawPauldron(12.2, 1);

    ctx.restore();
  } else if (p.characterId === 'engineer') {
    ctx.save();
    // Stitched leather toolbelt around lower waist
    const beltY = -9.4 + runBob * 0.25;
    ctx.fillStyle = '#78350f';
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-12.3, beltY);
    ctx.quadraticCurveTo(0, beltY + 1.8, 12.3, beltY);
    ctx.lineTo(12.0, beltY + 4.2);
    ctx.quadraticCurveTo(0, beltY + 6.0, -12.0, beltY + 4.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Small leather side utility pouch
    ctx.fillStyle = '#92400e';
    ctx.strokeStyle = '#451a03';
    ctx.fillRect(-9.2, beltY + 0.4, 4.8, 5.2);
    ctx.strokeRect(-9.2, beltY + 0.4, 4.8, 5.2);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-7.4, beltY + 1.8, 1.3, 1.3);

    // Glowing cyan wrench-core emblem centered on front chest/belt
    const ecx = 2.6;
    const ecy = beltY + 2.6;
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(ecx, ecy, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Mini silver wrench silhouette crossing emblem
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(ecx - 1.8, ecy + 1.8);
    ctx.lineTo(ecx + 1.8, ecy - 1.8);
    ctx.stroke();

    // Glowing cyan core dot
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(ecx, ecy, 1.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f0f9ff';
    ctx.beginPath();
    ctx.arc(ecx - 0.35, ecy - 0.35, 0.55, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

function drawUltimateReadyAura(
  ctx: CanvasRenderingContext2D,
  p: PlayerRenderState,
  cx: number,
  centerY: number,
  bottomY: number,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(p.animTime * 6.2);
  ctx.save();

  // Gentle golden ground sparkle halo
  ctx.strokeStyle = '#facc15';
  ctx.globalAlpha = 0.32 + pulse * 0.28;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  if (typeof ctx.ellipse === 'function') {
    ctx.ellipse(cx, bottomY - 2, 22 + pulse * 2.5, 9 + pulse * 1.1, 0, 0, Math.PI * 2);
  } else {
    ctx.arc(cx, bottomY - 2, 18 + pulse * 2, 0, Math.PI * 2);
  }
  ctx.stroke();

  // Orbiting 4-point golden stars around player
  const starCount = 4;
  for (let i = 0; i < starCount; i += 1) {
    const a = p.animTime * 2.9 + (i * Math.PI * 2) / starCount;
    const sx = cx + Math.cos(a) * (22 + pulse * 2.2);
    const sy = centerY - 2 + Math.sin(a) * 14.5;
    const r = 3.0 + 0.8 * Math.sin(p.animTime * 8 + i * 1.5);
    const inner = r * 0.32;

    ctx.globalAlpha = 0.72 + pulse * 0.24;
    ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#facc15';
    ctx.beginPath();
    ctx.moveTo(sx, sy - r);
    ctx.lineTo(sx + inner, sy - inner);
    ctx.lineTo(sx + r, sy);
    ctx.lineTo(sx + inner, sy + inner);
    ctx.lineTo(sx, sy + r);
    ctx.lineTo(sx - inner, sy + inner);
    ctx.lineTo(sx - r, sy);
    ctx.lineTo(sx - inner, sy - inner);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawOrcUltAura(
  ctx: CanvasRenderingContext2D,
  p: PlayerRenderState,
  cx: number,
  bottomY: number,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(p.animTime * 16);
  const outerRx = 35 + pulse * 7;
  const outerRy = 16.5 + pulse * 3.5;

  ctx.save();
  // Colossal golden seismic ground ring
  ctx.strokeStyle = '#facc15';
  ctx.globalAlpha = 0.62 + pulse * 0.3;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  if (typeof ctx.ellipse === 'function') {
    ctx.ellipse(cx, bottomY - 2, outerRx, outerRy, 0, 0, Math.PI * 2);
  } else {
    ctx.arc(cx, bottomY - 2, outerRy, 0, Math.PI * 2);
  }
  ctx.stroke();

  // Inner emerald shockwave ring
  ctx.strokeStyle = '#22c55e';
  ctx.globalAlpha = 0.58 + (1 - pulse) * 0.32;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  if (typeof ctx.ellipse === 'function') {
    ctx.ellipse(cx, bottomY - 2, outerRx * 0.78, outerRy * 0.78, 0, 0, Math.PI * 2);
  } else {
    ctx.arc(cx, bottomY - 2, outerRy * 0.78, 0, Math.PI * 2);
  }
  ctx.stroke();

  // Soft translucent golden-emerald base wash
  ctx.fillStyle = '#fde047';
  ctx.globalAlpha = 0.14 + pulse * 0.08;
  ctx.beginPath();
  if (typeof ctx.ellipse === 'function') {
    ctx.ellipse(cx, bottomY - 2, outerRx * 0.9, outerRy * 0.9, 0, 0, Math.PI * 2);
  } else {
    ctx.arc(cx, bottomY - 2, outerRy * 0.9, 0, Math.PI * 2);
  }
  ctx.fill();

  // Fierce rising battle embers (gold, emerald, orange streaks)
  for (let i = 0; i < 8; i += 1) {
    const t = (p.animTime * 2.9 + i * 0.125) % 1;
    const ex = cx + Math.sin(i * 2.4 + p.animTime * 6.5) * (20 + (i % 3) * 5);
    const ey = bottomY - 4 - t * 44;
    ctx.globalAlpha = Math.sin(t * Math.PI) * 0.92;
    ctx.fillStyle = i % 3 === 0 ? '#fde047' : i % 3 === 1 ? '#4ade80' : '#fb923c';
    ctx.fillRect(ex - 1.5, ey - 3.6, 3.0, 7.2);
  }
  ctx.restore();
}

function drawOrcRoarAura(
  ctx: CanvasRenderingContext2D,
  p: PlayerRenderState,
  cx: number,
  bottomY: number,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(p.animTime * 14);
  const rx = 24 + pulse * 5;
  const ry = 12 + pulse * 2.5;

  ctx.save();
  // Pulsing emerald outer shock ring
  ctx.strokeStyle = '#22c55e';
  ctx.globalAlpha = 0.52 + pulse * 0.32;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  if (typeof ctx.ellipse === 'function') {
    ctx.ellipse(cx, bottomY - 2, rx, ry, 0, 0, Math.PI * 2);
  } else {
    ctx.moveTo(cx + rx, bottomY - 2);
    for (let i = 1; i <= 16; i += 1) {
      const a = (i * Math.PI * 2) / 16;
      ctx.lineTo(cx + Math.cos(a) * rx, bottomY - 2 + Math.sin(a) * ry);
    }
  }
  ctx.stroke();

  // Inner amber warcry pulse ring
  const irx = rx * 0.76;
  const iry = ry * 0.76;
  ctx.strokeStyle = '#fb923c';
  ctx.globalAlpha = 0.48 + (1 - pulse) * 0.3;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  if (typeof ctx.ellipse === 'function') {
    ctx.ellipse(cx, bottomY - 2, irx, iry, 0, 0, Math.PI * 2);
  } else {
    ctx.moveTo(cx + irx, bottomY - 2);
    for (let i = 1; i <= 16; i += 1) {
      const a = (i * Math.PI * 2) / 16;
      ctx.lineTo(cx + Math.cos(a) * irx, bottomY - 2 + Math.sin(a) * iry);
    }
  }
  ctx.stroke();

  // Subtle upward battle sparks around body
  for (let i = 0; i < 4; i += 1) {
    const t = (p.animTime * 2.2 + i * 0.25) % 1;
    const sx = cx + Math.sin(i * 1.9 + p.animTime * 5) * 16;
    const sy = bottomY - 4 - t * 30;
    ctx.globalAlpha = Math.sin(t * Math.PI) * 0.85;
    ctx.fillStyle = i % 2 === 0 ? '#4ade80' : '#facc15';
    ctx.fillRect(sx - 1.2, sy - 2.2, 2.4, 4.4);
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

function drawWeapon(
  ctx: CanvasRenderingContext2D,
  p: PlayerRenderState,
  runBob: number,
  style: ClassVisualStyle,
): void {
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

  // Small class-tinted slime hand nub gripping handle
  ctx.save();
  ctx.fillStyle = p.dashTimer > 0 ? style.handDashFill : style.handFill;
  ctx.strokeStyle = p.dashTimer > 0 ? style.handDashStroke : style.handStroke;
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
  if (!p.downed && !p.isShadowClone && p.invulnTimer > 0 && Math.floor(p.invulnTimer * 18) % 2 === 0) {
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

  const style = getClassVisualStyle(p.characterId);
  const palette = p.slotIndex !== undefined ? getCoopPlayerPalette(p.slotIndex) : null;
  const ringColor = p.nameColor ?? palette?.ringColor;
  const resolvedNameColor = p.nameColor ?? palette?.nameColor ?? '#f8fafc';

  if (ringColor && !p.isShadowClone) {
    drawCoopGroundRing(ctx, cx, bottomY, ringColor);
  }

  if (p.characterId === 'mage' && !p.downed && !p.isShadowClone) {
    drawMageRuneCircle(ctx, p, cx, bottomY);
  }

  if (p.orcRoarActive && !p.downed) {
    drawOrcRoarAura(ctx, p, cx, bottomY);
  }

  if (p.orcUltActive && !p.downed) {
    drawOrcUltAura(ctx, p, cx, bottomY);
  }

  if (!p.isShadowClone) {
    drawAimIndicator(ctx, p, cx, bottomY);
  }
  drawContactShadow(ctx, p, cx, bottomY);
  if ((p.weaponChargeRatio ?? 0) > 0.05 && !p.downed && !p.isShadowClone) {
    drawWeaponChargeAura(ctx, p, cx, bottomY);
  }
  if (p.ultimateReady && !p.downed && !p.isShadowClone) {
    drawUltimateReadyAura(ctx, p, cx, centerY, bottomY);
  }

  ctx.save();
  if (p.isShadowClone) {
    ctx.globalAlpha *= 0.58;
  }
  if (p.downed) {
    ctx.globalAlpha = 0.42;
  }
  ctx.translate(cx, bottomY);
  ctx.scale(p.facing * p.scaleX, p.scaleY);
  ctx.transform(1, 0, -lean, 1, 0, 0);

  if (dashing) {
    drawDashAura(ctx, runBob);
  }

  if (p.characterId !== 'mage') {
    drawScarf(ctx, p, runBob, speedRatio, dashing, style);
  }
  drawClassBackAccents(ctx, p, runBob, speedRatio, dashing);
  drawSlimeBody(ctx, p, runBob, dashing, style);
  drawClassBodyAccents(ctx, p, runBob);
  if (p.characterId !== 'mage') {
    drawHeadband(ctx, p, runBob, speedRatio, dashing, style);
  }
  drawVisorAndEyes(ctx, p, runBob, style);
  if (p.characterId === 'mage') {
    drawWizardHat(ctx, p, runBob, speedRatio, dashing);
  } else if (p.characterId === 'orc') {
    drawSantaHat(ctx, {
      x: 1.5,
      y: -27.2 + runBob,
      width: 19,
      height: 14,
      tilt: 0.22,
      droop:
        Math.sin(p.animTime * (dashing ? 22 : 9)) * (1.8 + speedRatio * 1.8) + (dashing ? 2.5 : 0),
      withHolly: true,
      pomScale: 0.85,
    });
  } else if (p.characterId === 'engineer') {
    drawSantaHat(ctx, {
      x: -0.8,
      y: -27.8 + runBob,
      width: 24,
      height: 17,
      tilt: -0.14,
      droop:
        Math.sin(p.animTime * (dashing ? 22 : 9)) * (2.0 + speedRatio * 2.1) + (dashing ? 3.0 : 0),
      withHolly: true,
      pomScale: 0.9,
    });
  } else {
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
  }
  drawWeapon(ctx, p, runBob, style);

  ctx.restore();

  if (p.downed) {
    drawDownedOverlay(ctx, cx, centerY, bottomY, p.animTime, p.reviveProgress ?? 0);
  }

  if (!p.isShadowClone && p.displayName && p.displayName.trim().length > 0) {
    drawPlayerNameTag(ctx, cx, p.y, p.displayName, resolvedNameColor);
  }
}
