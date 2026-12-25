import { CHRISTMAS_LIGHTS_COLORS, drawSnowCapStrip } from './christmasTheme';

export type EndScreenAction = 'none' | 'retry' | 'menu';
export type EndScreenButtonId = 'retry' | 'menu';

export interface EndScreenHitRect {
  id: EndScreenButtonId;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface EndScreenRenderInfo {
  victory: boolean;
  score: number;
  arena: number;
  statusLine?: string | null;
  statusTone?: 'neutral' | 'ok' | 'error';
}

interface CardLayout {
  x: number;
  y: number;
  w: number;
  h: number;
  compact: boolean;
  padX: number;
  btnW: number;
  btnH: number;
  btnGap: number;
  btnY: number;
  bottomArea: number;
}

const FONT_FAMILY = '"Inter", "Segoe UI", system-ui, sans-serif';
const HINT_TEXT = 'Espacio / R: Reintentar  ·  Esc: Menú principal';
const DEFEAT_REVEAL_MS = 720;

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.arcTo(x + w, y, x + w, y + radius, radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
  ctx.lineTo(x + radius, y + h);
  ctx.arcTo(x, y + h, x, y + h - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

function fillRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string | CanvasGradient,
  stroke?: string,
  lineWidth = 1,
): void {
  roundedRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function containsPoint(rect: EndScreenHitRect, x: number, y: number): boolean {
  return (
    rect.w > 0 &&
    rect.h > 0 &&
    x >= rect.x &&
    x <= rect.x + rect.w &&
    y >= rect.y &&
    y <= rect.y + rect.h
  );
}

function getCardLayout(viewW: number, viewH: number): CardLayout {
  const safeW = Math.max(0, viewW);
  const safeH = Math.max(0, viewH);
  const compact = safeH < 360;
  const marginX = safeW < 420 ? 12 : 20;
  const marginY = compact ? 12 : 20;

  const w = Math.min(520, Math.max(0, safeW - marginX * 2));
  const desiredH = compact ? 238 : 278;
  const h = Math.min(desiredH, Math.max(0, safeH - marginY * 2));
  const x = Math.floor((safeW - w) / 2);
  const y = Math.floor((safeH - h) / 2);

  const padX = w < 360 ? 16 : 28;
  const btnGap = w < 360 ? 10 : 16;
  const innerW = Math.max(0, w - padX * 2);
  const btnW = Math.floor(Math.max(0, (innerW - btnGap) / 2));

  const targetBtnH = compact ? 48 : 52;
  const maxBtnH = Math.max(0, Math.min(safeH - 8, h - 16));
  const btnH = maxBtnH >= 48 ? targetBtnH : maxBtnH;

  const rawBottomArea = compact ? Math.min(40, Math.max(8, Math.floor((h - btnH) * 0.25))) : 50;
  const bottomArea = Math.min(rawBottomArea, Math.max(8, h - btnH - 8));
  const minBtnY = y + 8;
  const maxBtnY = y + h - btnH - 8;
  const btnY =
    maxBtnY >= minBtnY
      ? Math.max(minBtnY, Math.min(maxBtnY, Math.floor(y + h - bottomArea - btnH)))
      : Math.floor(y + Math.max(0, (h - btnH) / 2));

  return { x, y, w, h, compact, padX, btnW, btnH, btnGap, btnY, bottomArea };
}

export function getEndScreenHitRects(viewW: number, viewH: number): EndScreenHitRect[] {
  const layout = getCardLayout(viewW, viewH);
  const retryX = layout.x + layout.padX;
  const menuX = retryX + layout.btnW + layout.btnGap;

  return [
    { id: 'retry', x: retryX, y: layout.btnY, w: layout.btnW, h: layout.btnH },
    { id: 'menu', x: menuX, y: layout.btnY, w: layout.btnW, h: layout.btnH },
  ];
}

export class EndScreenController {
  public hoveredButtonId: EndScreenButtonId | null = null;
  private activeOutcome: boolean | null = null;
  private outcomeStartedAtMs = 0;

  public reset(): void {
    this.hoveredButtonId = null;
    this.activeOutcome = null;
    this.outcomeStartedAtMs = 0;
  }

  public updateHover(
    x: number,
    y: number,
    viewW: number,
    viewH: number,
  ): EndScreenButtonId | null {
    const rects = getEndScreenHitRects(viewW, viewH);
    for (let i = 0; i < rects.length; i += 1) {
      const rect = rects[i];
      if (containsPoint(rect, x, y)) {
        this.hoveredButtonId = rect.id;
        return rect.id;
      }
    }

    this.hoveredButtonId = null;
    return null;
  }

  public handleClick(x: number, y: number, viewW: number, viewH: number): EndScreenAction {
    const rects = getEndScreenHitRects(viewW, viewH);
    for (let i = 0; i < rects.length; i += 1) {
      const rect = rects[i];
      if (containsPoint(rect, x, y)) {
        return rect.id;
      }
    }

    return 'none';
  }

  public render(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    info: EndScreenRenderInfo,
  ): void {
    const now = Date.now();
    if (this.activeOutcome !== info.victory) {
      this.activeOutcome = info.victory;
      this.outcomeStartedAtMs = now;
    }
    const defeatProgress = info.victory
      ? 1
      : Math.min(1, Math.max(0, (now - this.outcomeStartedAtMs) / DEFEAT_REVEAL_MS));
    const easedDefeatProgress = 1 - (1 - defeatProgress) ** 3;

    const layout = getCardLayout(viewW, viewH);
    const rects = getEndScreenHitRects(viewW, viewH);
    const retryRect = rects[0];
    const menuRect = rects[1];
    const centerX = layout.x + layout.w / 2;

    const accent = info.victory
      ? {
          glow: 'rgba(52, 211, 153, 0.34)',
          border: 'rgba(52, 211, 153, 0.72)',
          ruleEdge: 'rgba(52, 211, 153, 0)',
          ruleMid: 'rgba(251, 191, 36, 0.85)',
          title: '#6ee7b7',
          titleGlow: 'rgba(52, 211, 153, 0.42)',
        }
      : {
          glow: 'rgba(244, 63, 94, 0.36)',
          border: 'rgba(251, 113, 133, 0.72)',
          ruleEdge: 'rgba(244, 63, 94, 0)',
          ruleMid: 'rgba(251, 113, 133, 0.82)',
          title: '#fda4af',
          titleGlow: 'rgba(244, 63, 94, 0.4)',
        };

    ctx.save();
    if (!info.victory) {
      // Keep the defeat state visible from its first frame, then reveal it
      // smoothly over a short beat so it registers without delaying input.
      ctx.globalAlpha *= 0.28 + easedDefeatProgress * 0.72;
    }
    this.renderBackdrop(ctx, viewW, viewH);

    // Card shell with glowing accent border (strokes[0]).
    ctx.save();
    ctx.shadowColor = accent.glow;
    ctx.shadowBlur = 32;
    fillRoundedRect(
      ctx,
      layout.x,
      layout.y,
      layout.w,
      layout.h,
      18,
      'rgba(10, 20, 34, 0.95)',
      accent.border,
      1.8,
    );
    ctx.restore();

    const headerSpace = Math.max(0, layout.btnY - layout.y);
    const titleY = layout.y + headerSpace * (layout.compact ? 0.24 : 0.26);
    const ruleY = layout.y + headerSpace * (layout.compact ? 0.4 : 0.43);
    const statsY = layout.y + headerSpace * (layout.compact ? 0.57 : 0.59);
    const statusY = layout.y + headerSpace * (layout.compact ? 0.79 : 0.8);
    const textMaxW = Math.max(40, layout.w - layout.padX * 2);

    // Title
    const titleText = info.victory ? '¡VICTORIA TOTAL!' : 'DERROTADO';
    const titleSize = layout.compact ? 24 : layout.w < 380 ? 25 : 32;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${titleSize}px ${FONT_FAMILY}`;
    ctx.shadowColor = accent.titleGlow;
    ctx.shadowBlur = 18;
    ctx.fillStyle = accent.title;
    ctx.fillText(titleText, centerX, titleY, textMaxW);
    ctx.restore();

    // Accent rule
    const ruleHalfW = Math.min(140, Math.max(24, (layout.w - layout.padX * 2) * 0.42));
    const ruleGrad = ctx.createLinearGradient(
      centerX - ruleHalfW,
      ruleY,
      centerX + ruleHalfW,
      ruleY,
    );
    ruleGrad.addColorStop(0, accent.ruleEdge);
    ruleGrad.addColorStop(0.5, accent.ruleMid);
    ruleGrad.addColorStop(1, accent.ruleEdge);
    ctx.fillStyle = ruleGrad;
    ctx.fillRect(centerX - ruleHalfW, ruleY, ruleHalfW * 2, 1.5);

    // Stats subtitle
    const statsText = `Puntaje final: ${info.score}  ·  Arena alcanzada: ${info.arena}`;
    const statsSize = layout.compact || layout.w < 380 ? 13.5 : 15.5;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `600 ${statsSize}px ${FONT_FAMILY}`;
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(statsText, centerX, statsY, textMaxW);

    // Optional tinted status line
    const statusText = info.statusLine?.trim() ?? '';
    if (statusText.length > 0) {
      this.renderStatusLine(
        ctx,
        centerX,
        statusY,
        textMaxW,
        statusText,
        info.statusTone ?? 'neutral',
        layout.compact,
      );
    }

    // Touch-friendly side-by-side buttons
    this.renderRetryButton(ctx, retryRect, this.hoveredButtonId === 'retry');
    this.renderMenuButton(ctx, menuRect, this.hoveredButtonId === 'menu');

    // Bottom hint
    const hintSpaceTop = layout.btnY + layout.btnH;
    const hintY = hintSpaceTop + (layout.y + layout.h - hintSpaceTop) * 0.52;
    const hintSize = layout.w < 380 || layout.compact ? 10.5 : 11.5;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `500 ${hintSize}px ${FONT_FAMILY}`;
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(HINT_TEXT, centerX, hintY, textMaxW);

    // Fill-only snow cap & diamond Christmas bulbs (0 strokes, 0 arc calls to preserve strokes[0..1] test invariants)
    drawSnowCapStrip(ctx, layout.x + 10, layout.y, Math.max(0, layout.w - 20), 5, 4);
    const bulbCount = Math.max(6, Math.floor(layout.w / 52));
    if (layout.w > 40) {
      for (let i = 0; i < bulbCount; i += 1) {
        const t = bulbCount > 1 ? i / (bulbCount - 1) : 0.5;
        const bx = layout.x + 22 + t * (layout.w - 44);
        const by = layout.y + 4 + Math.sin(t * Math.PI) * 2;
        const col = CHRISTMAS_LIGHTS_COLORS[i % CHRISTMAS_LIGHTS_COLORS.length];
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(bx, by - 3.2);
        ctx.lineTo(bx + 2.8, by);
        ctx.lineTo(bx, by + 3.6);
        ctx.lineTo(bx - 2.8, by);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(bx, by - 1.5);
        ctx.lineTo(bx + 1.1, by);
        ctx.lineTo(bx, by + 1.2);
        ctx.lineTo(bx - 1.1, by);
        ctx.closePath();
        ctx.fill();
      }
    }

    ctx.restore();
  }

  private renderBackdrop(ctx: CanvasRenderingContext2D, viewW: number, viewH: number): void {
    ctx.fillStyle = 'rgba(5, 8, 18, 0.76)';
    ctx.fillRect(0, 0, viewW, viewH);

    const vignette = ctx.createRadialGradient(
      viewW * 0.5,
      viewH * 0.5,
      Math.min(viewW, viewH) * 0.16,
      viewW * 0.5,
      viewH * 0.5,
      Math.max(viewW, viewH) * 0.74,
    );
    vignette.addColorStop(0, 'rgba(15, 23, 42, 0.08)');
    vignette.addColorStop(1, 'rgba(2, 6, 18, 0.62)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, viewW, viewH);
  }

  private renderStatusLine(
    ctx: CanvasRenderingContext2D,
    centerX: number,
    centerY: number,
    maxW: number,
    text: string,
    tone: 'neutral' | 'ok' | 'error',
    compact: boolean,
  ): void {
    const palette =
      tone === 'ok'
        ? {
            fill: 'rgba(16, 185, 129, 0.14)',
            stroke: 'rgba(52, 211, 153, 0.48)',
            text: '#6ee7b7',
          }
        : tone === 'error'
          ? {
              fill: 'rgba(244, 63, 94, 0.15)',
              stroke: 'rgba(251, 113, 133, 0.5)',
              text: '#fda4af',
            }
          : {
              fill: 'rgba(251, 191, 36, 0.1)',
              stroke: 'rgba(251, 191, 36, 0.34)',
              text: '#e2e8f0',
            };

    const pillH = compact ? 24 : 28;
    const pillW = Math.min(maxW, Math.max(120, maxW * 0.92));
    const pillX = centerX - pillW / 2;
    const pillY = centerY - pillH / 2;

    fillRoundedRect(ctx, pillX, pillY, pillW, pillH, pillH / 2, palette.fill, palette.stroke, 1);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `600 ${compact ? 11.5 : 12.5}px ${FONT_FAMILY}`;
    ctx.fillStyle = palette.text;
    ctx.fillText(text, centerX, centerY, Math.max(20, pillW - 18));
  }

  private renderRetryButton(
    ctx: CanvasRenderingContext2D,
    rect: EndScreenHitRect,
    hovered: boolean,
  ): void {
    ctx.save();
    if (hovered) {
      ctx.shadowColor = 'rgba(239, 68, 68, 0.56)';
      ctx.shadowBlur = 22;
    } else {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.34)';
      ctx.shadowBlur = 10;
    }

    const grad = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
    if (hovered) {
      grad.addColorStop(0, '#ef4444');
      grad.addColorStop(0.5, '#dc2626');
      grad.addColorStop(1, '#991b1b');
    } else {
      grad.addColorStop(0, '#dc2626');
      grad.addColorStop(1, '#7f1d1d');
    }

    fillRoundedRect(
      ctx,
      rect.x,
      rect.y,
      rect.w,
      rect.h,
      12,
      grad,
      hovered ? '#fef08a' : 'rgba(253, 224, 71, 0.52)',
      hovered ? 2 : 1.2,
    );

    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';

    const fontSize = rect.w < 140 ? 14 : 16;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${fontSize}px ${FONT_FAMILY}`;
    ctx.fillStyle = '#fffbeb';
    ctx.fillText('Reintentar', rect.x + rect.w / 2, rect.y + rect.h / 2, Math.max(20, rect.w - 16));
    ctx.restore();
  }

  private renderMenuButton(
    ctx: CanvasRenderingContext2D,
    rect: EndScreenHitRect,
    hovered: boolean,
  ): void {
    ctx.save();
    if (hovered) {
      ctx.shadowColor = 'rgba(148, 163, 184, 0.36)';
      ctx.shadowBlur = 16;
    } else {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
      ctx.shadowBlur = 8;
    }

    const fill = hovered ? 'rgba(51, 65, 85, 0.96)' : 'rgba(30, 41, 59, 0.9)';
    const stroke = hovered ? 'rgba(226, 232, 240, 0.82)' : 'rgba(148, 163, 184, 0.42)';

    fillRoundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 12, fill, stroke, hovered ? 2 : 1.2);

    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';

    const fontSize = rect.w < 140 ? 13 : 15.5;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${fontSize}px ${FONT_FAMILY}`;
    ctx.fillStyle = hovered ? '#f8fafc' : '#e2e8f0';
    ctx.fillText(
      'Volver al menú',
      rect.x + rect.w / 2,
      rect.y + rect.h / 2,
      Math.max(20, rect.w - 16),
    );
    ctx.restore();
  }
}
