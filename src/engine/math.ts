import type { Rect, Vec2 } from './types';

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function approach(current: number, target: number, delta: number): number {
  if (current < target) return Math.min(current + delta, target);
  if (current > target) return Math.max(current - delta, target);
  return target;
}

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function circleIntersectsRect(cx: number, cy: number, r: number, rect: Rect): boolean {
  const closestX = clamp(cx, rect.x, rect.x + rect.w);
  const closestY = clamp(cy, rect.y, rect.y + rect.h);
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy <= r * r;
}

export function randRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

export function normalize(x: number, y: number): Vec2 {
  const len = Math.hypot(x, y);
  if (len === 0) return { x: 0, y: 0 };
  return { x: x / len, y: y / len };
}

export function angleBetween(x1: number, y1: number, x2: number, y2: number): number {
  return Math.atan2(y2 - y1, x2 - x1);
}

export function normalizeAngle(a: number): number {
  const twoPi = Math.PI * 2;
  const wrapped = ((((a + Math.PI) % twoPi) + twoPi) % twoPi) - Math.PI;
  if (wrapped === -Math.PI && a > 0) return Math.PI;
  return wrapped;
}

export function circleIntersectsArc(
  cx: number,
  cy: number,
  r: number,
  originX: number,
  originY: number,
  range: number,
  aimAngle: number,
  halfArcRad: number,
): boolean {
  const dx = cx - originX;
  const dy = cy - originY;
  const dist = Math.hypot(dx, dy);
  if (dist > range + r) return false;
  if (dist <= r) return true;
  if (halfArcRad >= Math.PI) return true;
  const angleToCenter = Math.atan2(dy, dx);
  const diff = Math.abs(normalizeAngle(angleToCenter - aimAngle));
  const allowance = Math.asin(clamp(r / dist, 0, 1));
  return diff <= halfArcRad + allowance;
}

export function segmentIntersectsCircle(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  cx: number,
  cy: number,
  r: number,
): boolean {
  const sx = x2 - x1;
  const sy = y2 - y1;
  const lenSq = sx * sx + sy * sy;
  if (lenSq === 0) {
    const dx = cx - x1;
    const dy = cy - y1;
    return dx * dx + dy * dy <= r * r;
  }
  const t = clamp(((cx - x1) * sx + (cy - y1) * sy) / lenSq, 0, 1);
  const closestX = x1 + t * sx;
  const closestY = y1 + t * sy;
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy <= r * r;
}
