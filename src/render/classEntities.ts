import type { CharacterId } from '../systems/characters';

export interface TurretRenderState {
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  aimAngle: number;
  life: number;
  maxLife: number;
  hurtFlashTimer?: number;
  muzzleFlashTimer?: number;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function traceCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  segments = 16,
): void {
  const r = Math.max(0.5, radius);
  ctx.beginPath();
  if (typeof ctx.arc === 'function') {
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
  } else {
    for (let i = 0; i < segments; i += 1) {
      const a = (i * Math.PI * 2) / segments;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) {
        ctx.moveTo(px, py);
      } else {
        ctx.lineTo(px, py);
      }
    }
  }
  ctx.closePath();
}

function fillCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  segments = 16,
): void {
  traceCircle(ctx, cx, cy, radius, segments);
  ctx.fill();
}

function strokeCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  segments = 16,
): void {
  traceCircle(ctx, cx, cy, radius, segments);
  ctx.stroke();
}

function strokeEllipticalArc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  startAngle: number,
  endAngle: number,
  steps = 8,
): void {
  const count = Math.max(2, steps);
  ctx.beginPath();
  for (let i = 0; i <= count; i += 1) {
    const t = i / count;
    const a = startAngle + (endAngle - startAngle) * t;
    const px = cx + Math.cos(a) * rx;
    const py = cy + Math.sin(a) * ry;
    if (i === 0) {
      ctx.moveTo(px, py);
    } else {
      ctx.lineTo(px, py);
    }
  }
  ctx.stroke();
}

function fillPolygon(
  ctx: CanvasRenderingContext2D,
  points: ReadonlyArray<readonly [number, number]>,
): void {
  if (points.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) {
    ctx.lineTo(points[i][0], points[i][1]);
  }
  ctx.closePath();
  ctx.fill();
}

function strokePolygon(
  ctx: CanvasRenderingContext2D,
  points: ReadonlyArray<readonly [number, number]>,
): void {
  if (points.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) {
    ctx.lineTo(points[i][0], points[i][1]);
  }
  ctx.closePath();
  ctx.stroke();
}

function traceChamferRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  cut: number,
): void {
  const c = Math.max(0, Math.min(cut, w * 0.4, h * 0.4));
  ctx.beginPath();
  ctx.moveTo(x + c, y);
  ctx.lineTo(x + w - c, y);
  ctx.lineTo(x + w, y + c);
  ctx.lineTo(x + w, y + h - c);
  ctx.lineTo(x + w - c, y + h);
  ctx.lineTo(x + c, y + h);
  ctx.lineTo(x, y + h - c);
  ctx.lineTo(x, y + c);
  ctx.closePath();
}

function drawFourPointSpark(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  angleOffset = 0,
): void {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < 8; i += 1) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = angleOffset + (i * Math.PI) / 4;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  fillPolygon(ctx, pts);
}

function drawNinjaEmblem(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  // Subtle crimson headband ribbon sweeping behind the shuriken
  ctx.fillStyle = '#f43f5e';
  fillPolygon(ctx, [
    [cx - r * 0.95, cy + r * 0.1],
    [cx - r * 0.25, cy - r * 0.15],
    [cx + r * 0.2, cy + r * 0.05],
    [cx - r * 0.58, cy + r * 0.46],
  ]);

  // 4-point indigo shuriken silhouette
  const pts: Array<[number, number]> = [];
  const rot = -0.3;
  for (let i = 0; i < 8; i += 1) {
    const rad = i % 2 === 0 ? r * 0.96 : r * 0.34;
    const a = rot + (i * Math.PI) / 4;
    pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]);
  }
  ctx.fillStyle = '#6366f1';
  fillPolygon(ctx, pts);
  ctx.strokeStyle = '#e0e7ff';
  ctx.lineWidth = Math.max(1, r * 0.1);
  strokePolygon(ctx, pts);

  // Silver blade highlight bevels on top/right fins
  ctx.fillStyle = '#c7d2fe';
  fillPolygon(ctx, [
    [cx, cy],
    [cx + Math.cos(rot) * r * 0.92, cy + Math.sin(rot) * r * 0.92],
    [cx + Math.cos(rot + Math.PI / 4) * r * 0.32, cy + Math.sin(rot + Math.PI / 4) * r * 0.32],
  ]);
  fillPolygon(ctx, [
    [cx, cy],
    [cx + Math.cos(rot + Math.PI * 0.5) * r * 0.92, cy + Math.sin(rot + Math.PI * 0.5) * r * 0.92],
    [cx + Math.cos(rot + Math.PI * 0.75) * r * 0.32, cy + Math.sin(rot + Math.PI * 0.75) * r * 0.32],
  ]);

  // Center cutout & crimson spark
  ctx.fillStyle = '#0f172a';
  fillCircle(ctx, cx, cy, r * 0.24, 10);
  ctx.fillStyle = '#f43f5e';
  fillCircle(ctx, cx, cy, r * 0.13, 8);
  ctx.fillStyle = '#fef08a';
  drawFourPointSpark(ctx, cx + r * 0.62, cy - r * 0.55, r * 0.26, r * 0.09, 0.2);
}

function drawMageEmblem(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  // Outer arcane violet vortex ring
  ctx.strokeStyle = '#a855f7';
  ctx.lineWidth = Math.max(1.5, r * 0.18);
  strokeEllipticalArc(ctx, cx, cy, r * 0.92, r * 0.52, -0.4, Math.PI * 1.35, 12);

  // Inner cyan crescent
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = Math.max(1.3, r * 0.15);
  strokeEllipticalArc(ctx, cx, cy, r * 0.74, r * 0.74, Math.PI * 0.2, Math.PI * 1.55, 12);

  // Glowing magenta rim & pure black event horizon core
  ctx.fillStyle = '#c084fc';
  fillCircle(ctx, cx, cy, r * 0.48, 14);
  ctx.fillStyle = '#03000a';
  fillCircle(ctx, cx, cy, r * 0.34, 14);
  ctx.strokeStyle = '#e9d5ff';
  ctx.lineWidth = Math.max(0.9, r * 0.09);
  strokeCircle(ctx, cx, cy, r * 0.38, 14);

  // Orbiting arcane star sparkles
  ctx.fillStyle = '#38bdf8';
  drawFourPointSpark(ctx, cx + r * 0.68, cy - r * 0.58, r * 0.28, r * 0.1, 0);
  ctx.fillStyle = '#f0abfc';
  drawFourPointSpark(ctx, cx - r * 0.7, cy + r * 0.52, r * 0.22, r * 0.08, 0.4);
}

function drawOrcEmblem(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  // Emerald shock burst backing
  ctx.strokeStyle = '#22c55e';
  ctx.lineWidth = Math.max(1.4, r * 0.16);
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.92, cy - r * 0.15);
  ctx.lineTo(cx - r * 0.62, cy - r * 0.42);
  ctx.moveTo(cx + r * 0.92, cy - r * 0.15);
  ctx.lineTo(cx + r * 0.62, cy - r * 0.42);
  ctx.moveTo(cx - r * 0.8, cy + r * 0.46);
  ctx.lineTo(cx - r * 0.54, cy + r * 0.22);
  ctx.moveTo(cx + r * 0.8, cy + r * 0.46);
  ctx.lineTo(cx + r * 0.54, cy + r * 0.22);
  ctx.stroke();

  // Jagged warcry lightning bolt
  ctx.fillStyle = '#fb923c';
  fillPolygon(ctx, [
    [cx + r * 0.1, cy - r * 0.94],
    [cx - r * 0.44, cy - r * 0.04],
    [cx - r * 0.02, cy - r * 0.04],
    [cx - r * 0.16, cy + r * 0.86],
    [cx + r * 0.46, cy - r * 0.18],
    [cx + r * 0.04, cy - r * 0.18],
  ]);
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = Math.max(0.8, r * 0.08);
  strokePolygon(ctx, [
    [cx + r * 0.1, cy - r * 0.94],
    [cx - r * 0.44, cy - r * 0.04],
    [cx - r * 0.02, cy - r * 0.04],
    [cx - r * 0.16, cy + r * 0.86],
    [cx + r * 0.46, cy - r * 0.18],
    [cx + r * 0.04, cy - r * 0.18],
  ]);

  // Twin ivory tusks framing bottom jaw
  ctx.fillStyle = '#fef9c3';
  ctx.strokeStyle = '#14532d';
  ctx.lineWidth = Math.max(0.8, r * 0.07);
  const leftTusk: Array<[number, number]> = [
    [cx - r * 0.68, cy + r * 0.58],
    [cx - r * 0.4, cy + r * 0.16],
    [cx - r * 0.26, cy + r * 0.62],
  ];
  const rightTusk: Array<[number, number]> = [
    [cx + r * 0.68, cy + r * 0.58],
    [cx + r * 0.4, cy + r * 0.16],
    [cx + r * 0.26, cy + r * 0.62],
  ];
  fillPolygon(ctx, leftTusk);
  strokePolygon(ctx, leftTusk);
  fillPolygon(ctx, rightTusk);
  strokePolygon(ctx, rightTusk);
}

function drawEngineerEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
): void {
  // 8-tooth brass gear polygon
  const teeth = 8;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < teeth * 2; i += 1) {
    const a = (i * Math.PI) / teeth - Math.PI * 0.5;
    const isOuter = i % 2 === 0;
    const rad = isOuter ? r * 0.94 : r * 0.68;
    const spread = isOuter ? 0.13 : -0.02;
    pts.push([cx + Math.cos(a - spread) * rad, cy + Math.sin(a - spread) * rad]);
    pts.push([cx + Math.cos(a + spread) * rad, cy + Math.sin(a + spread) * rad]);
  }
  ctx.fillStyle = '#f59e0b';
  fillPolygon(ctx, pts);
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = Math.max(0.9, r * 0.08);
  strokePolygon(ctx, pts);

  // Dark inner housing recess
  ctx.fillStyle = '#1e293b';
  fillCircle(ctx, cx, cy, r * 0.48, 12);

  // Turret barrel pointing upper-right
  const bx = cx + r * 0.72;
  const by = cy - r * 0.24;
  ctx.fillStyle = '#cbd5e1';
  fillPolygon(ctx, [
    [cx - r * 0.06, cy - r * 0.18],
    [bx, by - r * 0.1],
    [bx + r * 0.06, by + r * 0.12],
    [cx + r * 0.06, cy + r * 0.12],
  ]);

  // Glowing cyan tech core center
  ctx.fillStyle = '#38bdf8';
  fillCircle(ctx, cx, cy, r * 0.23, 10);
  ctx.fillStyle = '#e0f2fe';
  fillCircle(ctx, cx - r * 0.06, cy - r * 0.06, r * 0.09, 8);
}

export function drawClassEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  characterId: CharacterId,
): void {
  if (!Number.isFinite(cx) || !Number.isFinite(cy) || !Number.isFinite(size) || size <= 0) {
    return;
  }
  const r = size * 0.5;
  ctx.save();
  if (characterId === 'ninja') {
    drawNinjaEmblem(ctx, cx, cy, r);
  } else if (characterId === 'mage') {
    drawMageEmblem(ctx, cx, cy, r);
  } else if (characterId === 'orc') {
    drawOrcEmblem(ctx, cx, cy, r);
  } else {
    drawEngineerEmblem(ctx, cx, cy, r);
  }
  ctx.restore();
}

export function drawBlackHole(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  pullRadius: number,
  worldTime: number,
  lifeRatio: number,
): void {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;
  const coreR = Math.max(4, radius);
  const outerR = Math.max(coreR + 8, pullRadius);
  const life = clamp01(lifeRatio);
  const fade = Math.max(0.28, Math.min(1, life * 1.4));
  const pulse = 0.5 + 0.5 * Math.sin(worldTime * 7.5);

  ctx.save();

  // Faint segmented outer pull ring (violet pulsing)
  const outerSegs = 16;
  const outerSpin = worldTime * 0.45;
  ctx.strokeStyle = '#a855f7';
  ctx.lineWidth = 2;
  ctx.globalAlpha = (0.24 + pulse * 0.18) * fade;
  for (let i = 0; i < outerSegs; i += 1) {
    const a0 = outerSpin + (i * Math.PI * 2) / outerSegs;
    const a1 = a0 + (Math.PI * 2) / outerSegs * 0.52;
    strokeEllipticalArc(ctx, x, y, outerR, outerR, a0, a1, 4);
  }

  // Mid gravity pull ring (subtle cyan counter-rotation)
  const midR = coreR + (outerR - coreR) * 0.46;
  const midSegs = 10;
  const midSpin = -worldTime * 0.9;
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.6;
  ctx.globalAlpha = (0.2 + pulse * 0.16) * fade;
  for (let i = 0; i < midSegs; i += 1) {
    const a0 = midSpin + (i * Math.PI * 2) / midSegs;
    const a1 = a0 + (Math.PI * 2) / midSegs * 0.42;
    strokeEllipticalArc(ctx, x, y, midR, midR, a0, a1, 4);
  }

  // Translucent dark-violet gravity well haze
  ctx.globalAlpha = 0.24 * fade;
  ctx.fillStyle = '#581c87';
  fillCircle(ctx, x, y, coreR * 2.15 + pulse * 3, 20);

  // Rotating concentric accretion spiral arms
  const spiralColors = ['#a855f7', '#38bdf8', '#f0abfc'];
  const armCount = 3;
  const steps = 16;
  for (let arm = 0; arm < armCount; arm += 1) {
    const baseAngle = worldTime * (2.6 + arm * 0.25) + (arm * Math.PI * 2) / armCount;
    ctx.strokeStyle = spiralColors[arm % spiralColors.length];
    ctx.lineWidth = Math.max(1.8, 3.6 - arm * 0.55);
    ctx.globalAlpha = (0.72 - arm * 0.08) * fade;
    ctx.beginPath();
    for (let s = 0; s <= steps; s += 1) {
      const t = s / steps;
      const dist = coreR * (2.25 - t * 1.28) + Math.sin(worldTime * 6 + arm + t * 4) * 1.5;
      const ang = baseAngle + t * 2.35;
      const px = x + Math.cos(ang) * dist;
      const py = y + Math.sin(ang) * dist * 0.88;
      if (s === 0) {
        ctx.moveTo(px, py);
      } else {
        ctx.lineTo(px, py);
      }
    }
    ctx.stroke();
  }

  // Inward drifting energy spark dots
  for (let i = 0; i < 6; i += 1) {
    const t = ((worldTime * 1.45 + i * 0.17) % 1);
    const dist = outerR * 0.82 * (1 - t) + coreR * 1.05 * t;
    const ang = -worldTime * 2.2 + i * ((Math.PI * 2) / 6) + t * 1.8;
    const sx = x + Math.cos(ang) * dist;
    const sy = y + Math.sin(ang) * dist;
    ctx.globalAlpha = Math.sin(t * Math.PI) * 0.85 * fade;
    ctx.fillStyle = i % 2 === 0 ? '#f0abfc' : '#38bdf8';
    fillCircle(ctx, sx, sy, 2.2 - t * 0.9, 6);
  }

  // Dense pure-black event horizon core
  ctx.globalAlpha = Math.min(1, fade + 0.15);
  ctx.fillStyle = '#03000a';
  fillCircle(ctx, x, y, coreR, 20);

  // Razor-bright glowing cyan-violet double rim
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3.2;
  ctx.globalAlpha = (0.62 + pulse * 0.25) * fade;
  strokeCircle(ctx, x, y, coreR + 1.8, 20);

  ctx.strokeStyle = '#e9d5ff';
  ctx.lineWidth = 1.6;
  ctx.globalAlpha = 0.95 * fade;
  strokeCircle(ctx, x, y, coreR + 0.2, 20);

  ctx.restore();
}

export function drawEngineerTurret(
  ctx: CanvasRenderingContext2D,
  turret: TurretRenderState,
  worldTime: number,
): void {
  const cx = turret.x + turret.w * 0.5;
  const bottomY = turret.y + turret.h;
  const hubY = turret.y + turret.h * 0.62;
  const pivotY = turret.y + turret.h * 0.36;
  const hurt = (turret.hurtFlashTimer ?? 0) > 0;
  const muzzle = (turret.muzzleFlashTimer ?? 0) > 0;
  const halfW = Math.max(10, turret.w * 0.5);
  const pulse = 0.5 + 0.5 * Math.sin(worldTime * 6.5);

  ctx.save();

  // Contact shadow under tripod
  ctx.fillStyle = 'rgba(2, 6, 23, 0.34)';
  fillPolygon(ctx, [
    [cx - halfW * 1.15, bottomY + 1],
    [cx, bottomY - 3],
    [cx + halfW * 1.15, bottomY + 1],
    [cx, bottomY + 4],
  ]);

  // Tripod legs (dark slate steel)
  ctx.strokeStyle = hurt ? '#fef3c7' : '#1e293b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - halfW * 0.3, hubY);
  ctx.lineTo(cx - halfW * 0.88, bottomY - 1);
  ctx.moveTo(cx + halfW * 0.3, hubY);
  ctx.lineTo(cx + halfW * 0.88, bottomY - 1);
  ctx.moveTo(cx, hubY + 2);
  ctx.lineTo(cx, bottomY + 1);
  ctx.stroke();

  ctx.strokeStyle = hurt ? '#ffffff' : '#475569';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - halfW * 0.3, hubY);
  ctx.lineTo(cx - halfW * 0.88, bottomY - 1);
  ctx.moveTo(cx + halfW * 0.3, hubY);
  ctx.lineTo(cx + halfW * 0.88, bottomY - 1);
  ctx.stroke();

  // Footpads
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(cx - halfW * 0.96, bottomY - 2.5, 6, 3.5);
  ctx.fillRect(cx + halfW * 0.96 - 6, bottomY - 2.5, 6, 3.5);
  ctx.fillRect(cx - 3, bottomY - 1.5, 6, 3);

  // Lower copper pedestal housing
  const baseW = halfW * 1.15;
  const baseH = Math.max(7, turret.h * 0.25);
  traceChamferRect(ctx, cx - baseW * 0.5, hubY - baseH * 0.5, baseW, baseH, 3);
  ctx.fillStyle = hurt ? '#ffffff' : '#b45309';
  ctx.fill();
  ctx.strokeStyle = hurt ? '#fde047' : '#451a03';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Rotated barrel computed via polygon math (no translate/rotate)
  const cos = Math.cos(turret.aimAngle);
  const sin = Math.sin(turret.aimAngle);
  const perpX = -sin;
  const perpY = cos;
  const barrelLen = Math.max(17, turret.w * 0.72);
  const bHalfH = 4.2;
  const muzzleLen = barrelLen - 4;
  const recoil = muzzle ? 2.5 : 0;
  const startD = 3 - recoil;
  const endD = barrelLen - recoil;

  const p0: [number, number] = [cx + cos * startD + perpX * bHalfH, pivotY + sin * startD + perpY * bHalfH];
  const p1: [number, number] = [cx + cos * endD + perpX * (bHalfH - 0.8), pivotY + sin * endD + perpY * (bHalfH - 0.8)];
  const p2: [number, number] = [cx + cos * endD - perpX * (bHalfH - 0.8), pivotY + sin * endD - perpY * (bHalfH - 0.8)];
  const p3: [number, number] = [cx + cos * startD - perpX * bHalfH, pivotY + sin * startD - perpY * bHalfH];
  ctx.fillStyle = hurt ? '#ffffff' : '#334155';
  fillPolygon(ctx, [p0, p1, p2, p3]);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.2;
  strokePolygon(ctx, [p0, p1, p2, p3]);

  // Brass upper barrel band
  const band0: [number, number] = [cx + cos * (muzzleLen - 6 - recoil) + perpX * (bHalfH + 1), pivotY + sin * (muzzleLen - 6 - recoil) + perpY * (bHalfH + 1)];
  const band1: [number, number] = [cx + cos * (muzzleLen - 2 - recoil) + perpX * (bHalfH + 1), pivotY + sin * (muzzleLen - 2 - recoil) + perpY * (bHalfH + 1)];
  const band2: [number, number] = [cx + cos * (muzzleLen - 2 - recoil) - perpX * (bHalfH + 1), pivotY + sin * (muzzleLen - 2 - recoil) - perpY * (bHalfH + 1)];
  const band3: [number, number] = [cx + cos * (muzzleLen - 6 - recoil) - perpX * (bHalfH + 1), pivotY + sin * (muzzleLen - 6 - recoil) - perpY * (bHalfH + 1)];
  ctx.fillStyle = hurt ? '#fef08a' : '#f59e0b';
  fillPolygon(ctx, [band0, band1, band2, band3]);

  // Copper/amber armored dome body
  const domeW = halfW * 1.48;
  const domeH = Math.max(12, turret.h * 0.42);
  const domeX = cx - domeW * 0.5;
  const domeY = pivotY - domeH * 0.52;
  traceChamferRect(ctx, domeX, domeY, domeW, domeH, 4.5);
  ctx.fillStyle = hurt ? '#ffffff' : '#f59e0b';
  ctx.fill();
  ctx.strokeStyle = hurt ? '#facc15' : '#78350f';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Lower copper armor strip
  if (!hurt) {
    ctx.fillStyle = '#b45309';
    ctx.fillRect(domeX + 3, domeY + domeH * 0.58, domeW - 6, domeH * 0.34);
    // Upper metallic glint
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(domeX + 5, domeY + 2, domeW - 12, 2.5);
  }

  // Cyan tech core lens on turret chest
  ctx.fillStyle = '#0f172a';
  fillCircle(ctx, cx, pivotY + 0.5, 4.8, 12);
  ctx.fillStyle = '#38bdf8';
  fillCircle(ctx, cx, pivotY + 0.5, 3.0 + pulse * 0.5, 10);
  ctx.fillStyle = '#e0f2fe';
  fillCircle(ctx, cx - 1, pivotY - 0.6, 1.1, 8);

  // Tiny festive mini holly + red-white cap accent perched on top-left corner
  const hatX = cx - domeW * 0.24;
  const hatY = domeY + 1;
  ctx.fillStyle = '#dc2626';
  fillPolygon(ctx, [
    [hatX - 5.5, hatY],
    [hatX + 4.5, hatY],
    [hatX - 4.5, hatY - 7.5],
  ]);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(hatX - 6.2, hatY - 1.8, 11.4, 2.8);
  fillCircle(ctx, hatX - 5.2, hatY - 7.5, 2, 8);
  // Holly leaves + berry
  ctx.fillStyle = '#16a34a';
  fillPolygon(ctx, [
    [cx + domeW * 0.26, domeY + 1],
    [cx + domeW * 0.42, domeY - 2.5],
    [cx + domeW * 0.36, domeY + 2.5],
  ]);
  ctx.fillStyle = '#ef4444';
  fillCircle(ctx, cx + domeW * 0.24, domeY + 1.2, 1.6, 6);

  // Bright muzzle flash star at barrel tip
  if (muzzle) {
    const tipX = cx + cos * (endD + 3);
    const tipY = pivotY + sin * (endD + 3);
    ctx.fillStyle = '#facc15';
    drawFourPointSpark(ctx, tipX, tipY, 10.5, 3.6, turret.aimAngle);
    ctx.fillStyle = '#ffffff';
    drawFourPointSpark(ctx, tipX, tipY, 5.5, 2.0, turret.aimAngle + Math.PI * 0.25);
  }

  // Compact dual bar directly above turret: HP (emerald/amber/red) + slim cyan life bar
  const barW = Math.max(28, turret.w * 1.15);
  const barX = cx - barW * 0.5;
  const hpBarY = turret.y - 16;
  const hpRatio = clamp01(turret.maxHp > 0 ? turret.hp / turret.maxHp : 0);
  const lifeRatio = clamp01(turret.maxLife > 0 ? turret.life / turret.maxLife : 0);

  // Background plate
  ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
  ctx.fillRect(barX - 1, hpBarY - 1, barW + 2, 9.5);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1;
  ctx.strokeRect(barX - 1, hpBarY - 1, barW + 2, 9.5);

  // HP bar
  ctx.fillStyle = hpRatio > 0.45 ? '#22c55e' : hpRatio > 0.2 ? '#f59e0b' : '#ef4444';
  if (hpRatio > 0) {
    ctx.fillRect(barX, hpBarY, barW * hpRatio, 4.2);
  }

  // Slim cyan remaining duration bar
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(barX, hpBarY + 5, barW, 2.6);
  ctx.fillStyle = '#38bdf8';
  if (lifeRatio > 0) {
    ctx.fillRect(barX, hpBarY + 5, barW * lifeRatio, 2.6);
  }

  ctx.restore();
}
