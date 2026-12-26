import {
  CHARACTER_ORDER,
  DEFAULT_CHARACTER_ID,
  getCharacterMeta,
  isCharacterId,
  type CharacterId,
} from '../systems/characters';
import {
  drawFestiveLightsGarland,
  drawFestiveSnowfall,
  drawGildedFrame,
  drawSnowCapStrip,
} from './christmasTheme';
import { drawClassEmblem } from './classEntities';

export type CharacterSelectAction =
  | { action: 'none' }
  | { action: 'select'; characterId: CharacterId }
  | { action: 'start'; characterId: CharacterId }
  | { action: 'back' };

const ULTIMATE_BADGES: Record<CharacterId, string> = {
  ninja: '[R] Danza Umbría',
  mage: '[R] Supernova Astral',
  orc: '[R] Furia Titánica',
  engineer: '[R] Fortaleza Orbital',
};

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface CardRect extends Rect {
  characterId: CharacterId;
  index: number;
}

interface CharacterSelectLayout {
  compact: boolean;
  panel: Rect;
  cards: CardRect[];
  backBtn: Rect;
  startBtn: Rect;
}

function pointInRect(x: number, y: number, rect: Rect): boolean {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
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

function fillCircle(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number): void {
  traceCircle(ctx, cx, cy, radius);
  ctx.fill();
}

function strokeCircle(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number): void {
  traceCircle(ctx, cx, cy, radius);
  ctx.stroke();
}

function measureTextWidth(ctx: CanvasRenderingContext2D, text: string, fontSize: number): number {
  if (typeof ctx.measureText === 'function') {
    const measured = ctx.measureText(text).width;
    if (Number.isFinite(measured) && measured > 0) {
      return measured;
    }
  }
  return text.length * fontSize * 0.56;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  fontSize: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (measureTextWidth(ctx, candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      if (lines.length >= maxLines - 1) {
        const rest = words.slice(i).join(' ');
        let last = rest;
        while (last.length > 3 && measureTextWidth(ctx, `${last}…`, fontSize) > maxWidth) {
          last = last.slice(0, -1).trimEnd();
        }
        lines.push(last.length < rest.length ? `${last}…` : last);
        return lines;
      }
      current = words[i];
    }
  }
  lines.push(current);
  return lines.slice(0, maxLines);
}

function safeFillText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
): void {
  if (typeof ctx.fillText === 'function') {
    ctx.fillText(text, x, y);
  }
}

function computeLayout(viewW: number, viewH: number): CharacterSelectLayout {
  const safeW = Math.max(240, viewW);
  const safeH = Math.max(200, viewH);
  const compact = safeW < 620;

  const panelW = compact ? Math.max(220, safeW - 20) : Math.min(safeW - 48, 900);
  const panelH = compact ? Math.max(180, safeH - 20) : Math.min(safeH - 40, 490);
  const panelX = (safeW - panelW) * 0.5;
  const panelY = (safeH - panelH) * 0.5;
  const panel: Rect = { x: panelX, y: panelY, w: panelW, h: panelH };

  const innerPadX = compact ? 10 : 24;
  const headerH = compact ? 46 : 84;
  const footerH = compact ? 36 : 62;
  const gridX = panelX + innerPadX;
  const gridY = panelY + headerH;
  const gridW = panelW - innerPadX * 2;
  const gridH = Math.max(80, panelH - headerH - footerH);

  const cols = compact ? 2 : 4;
  const rows = compact ? 2 : 1;
  const gapX = compact ? 8 : 14;
  const gapY = compact ? 8 : 0;
  const cardW = (gridW - gapX * (cols - 1)) / cols;
  const cardH = (gridH - gapY * (rows - 1)) / rows;

  const cards: CardRect[] = CHARACTER_ORDER.map((characterId, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    return {
      characterId,
      index,
      x: gridX + col * (cardW + gapX),
      y: gridY + row * (cardH + gapY),
      w: cardW,
      h: cardH,
    };
  });

  const btnH = compact ? 26 : 42;
  const btnY = panelY + panelH - btnH - (compact ? 6 : 12);
  const backW = compact ? Math.min(108, gridW * 0.34) : 164;
  const startW = compact ? Math.min(184, gridW - backW - 10) : 254;
  const backBtn: Rect = { x: gridX, y: btnY, w: backW, h: btnH };
  const startBtn: Rect = { x: gridX + gridW - startW, y: btnY, w: startW, h: btnH };

  return { compact, panel, cards, backBtn, startBtn };
}

export class CharacterSelectController {
  public selectedCharacter: CharacterId = DEFAULT_CHARACTER_ID;
  private hoveredCharacter: CharacterId | null = null;
  private hoveredButton: 'back' | 'start' | null = null;

  public reset(initial?: CharacterId): void {
    this.selectedCharacter =
      initial !== undefined && isCharacterId(initial) ? initial : DEFAULT_CHARACTER_ID;
    this.hoveredCharacter = null;
    this.hoveredButton = null;
  }

  public updateHover(x: number, y: number, viewW: number, viewH: number): boolean {
    const layout = computeLayout(viewW, viewH);
    let nextChar: CharacterId | null = null;
    let nextBtn: 'back' | 'start' | null = null;

    if (pointInRect(x, y, layout.backBtn)) {
      nextBtn = 'back';
    } else if (pointInRect(x, y, layout.startBtn)) {
      nextBtn = 'start';
    } else {
      for (const card of layout.cards) {
        if (pointInRect(x, y, card)) {
          nextChar = card.characterId;
          break;
        }
      }
    }

    const changed = nextChar !== this.hoveredCharacter || nextBtn !== this.hoveredButton;
    this.hoveredCharacter = nextChar;
    this.hoveredButton = nextBtn;
    return changed;
  }

  public handleKey(code: string): CharacterSelectAction {
    const idx = Math.max(0, CHARACTER_ORDER.indexOf(this.selectedCharacter));
    const count = CHARACTER_ORDER.length;

    if (code === 'ArrowLeft' || code === 'KeyA') {
      const next = CHARACTER_ORDER[(idx - 1 + count) % count];
      this.selectedCharacter = next;
      return { action: 'select', characterId: next };
    }
    if (code === 'ArrowRight' || code === 'KeyD') {
      const next = CHARACTER_ORDER[(idx + 1) % count];
      this.selectedCharacter = next;
      return { action: 'select', characterId: next };
    }
    if (code === 'ArrowUp' || code === 'KeyW') {
      const next = CHARACTER_ORDER[(idx - 2 + count) % count];
      this.selectedCharacter = next;
      return { action: 'select', characterId: next };
    }
    if (code === 'ArrowDown' || code === 'KeyS') {
      const next = CHARACTER_ORDER[(idx + 2) % count];
      this.selectedCharacter = next;
      return { action: 'select', characterId: next };
    }
    if (code === 'Digit1' || code === 'Digit2' || code === 'Digit3' || code === 'Digit4') {
      const digitIdx = Number(code.slice(5)) - 1;
      const next = CHARACTER_ORDER[digitIdx];
      if (next) {
        this.selectedCharacter = next;
        return { action: 'select', characterId: next };
      }
    }
    if (code === 'Enter' || code === 'Space') {
      return { action: 'start', characterId: this.selectedCharacter };
    }
    if (code === 'Escape') {
      return { action: 'back' };
    }
    return { action: 'none' };
  }

  public handleClick(x: number, y: number, viewW: number, viewH: number): CharacterSelectAction {
    const layout = computeLayout(viewW, viewH);

    if (pointInRect(x, y, layout.backBtn)) {
      return { action: 'back' };
    }
    if (pointInRect(x, y, layout.startBtn)) {
      return { action: 'start', characterId: this.selectedCharacter };
    }
    for (const card of layout.cards) {
      if (pointInRect(x, y, card)) {
        this.selectedCharacter = card.characterId;
        return { action: 'select', characterId: card.characterId };
      }
    }
    return { action: 'none' };
  }

  public render(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    worldTime: number,
  ): void {
    const layout = computeLayout(viewW, viewH);
    const { compact, panel } = layout;
    const selectedMeta = getCharacterMeta(this.selectedCharacter);
    const pulse = 0.5 + 0.5 * Math.sin(worldTime * 4.5);

    ctx.save();

    // Deep festive night backdrop
    ctx.fillStyle = '#07131d';
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.fillStyle = 'rgba(20, 83, 45, 0.22)';
    ctx.fillRect(0, 0, viewW, viewH * 0.48);

    // Gentle animated snowfall behind the container
    drawFestiveSnowfall(ctx, viewW, viewH, worldTime, compact ? 24 : 44, 0, 0, 0.72);

    // Main festive gilded container
    ctx.fillStyle = 'rgba(11, 22, 34, 0.94)';
    ctx.fillRect(panel.x, panel.y, panel.w, panel.h);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.fillRect(panel.x + 4, panel.y + 4, panel.w - 8, panel.h - 8);
    drawGildedFrame(ctx, panel.x, panel.y, panel.w, panel.h, 'menu');
    drawSnowCapStrip(ctx, panel.x + 4, panel.y - 2, panel.w - 8, compact ? 5 : 7, 4);
    drawFestiveLightsGarland(
      ctx,
      panel.x + 18,
      panel.y + (compact ? 6 : 8),
      panel.x + panel.w - 18,
      panel.y + (compact ? 6 : 8),
      compact ? 9 : 15,
      worldTime,
      { sag: compact ? 4 : 7, bulbRadius: compact ? 2.1 : 3.0, allowArc: false },
    );

    // Title & subtitle
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const titleY = panel.y + (compact ? 21 : 38);
    const titleSize = compact ? 16 : 26;
    ctx.font = `900 ${titleSize}px system-ui, -apple-system, sans-serif`;
    ctx.fillStyle = '#020617';
    safeFillText(ctx, 'ELIGE TU PERSONAJE', viewW * 0.5 + 1.5, titleY + 1.5);
    ctx.fillStyle = '#fef3c7';
    safeFillText(ctx, 'ELIGE TU PERSONAJE', viewW * 0.5, titleY);

    const subY = panel.y + (compact ? 36 : 64);
    const subSize = compact ? 9.5 : 13;
    ctx.font = `600 ${subSize}px system-ui, -apple-system, sans-serif`;
    ctx.fillStyle = '#bae6fd';
    safeFillText(ctx, 'Selecciona tu clase antes de entrar a la arena', viewW * 0.5, subY);

    // Character class cards
    for (const card of layout.cards) {
      this.renderCard(ctx, card, compact, pulse);
    }

    // Bottom action buttons
    this.renderButton(
      ctx,
      layout.backBtn,
      'VOLVER',
      this.hoveredButton === 'back',
      false,
      '#334155',
      '#e2e8f0',
      compact,
    );
    this.renderButton(
      ctx,
      layout.startBtn,
      'EMPEZAR PARTIDA',
      this.hoveredButton === 'start',
      true,
      selectedMeta.color,
      '#ffffff',
      compact,
    );

    ctx.restore();
  }

  private renderCard(
    ctx: CanvasRenderingContext2D,
    card: CardRect,
    compact: boolean,
    pulse: number,
  ): void {
    const meta = getCharacterMeta(card.characterId);
    const selected = card.characterId === this.selectedCharacter;
    const hovered = card.characterId === this.hoveredCharacter;

    // Base fill
    ctx.fillStyle = selected ? 'rgba(30, 41, 59, 0.96)' : hovered ? 'rgba(20, 32, 48, 0.94)' : 'rgba(13, 21, 33, 0.9)';
    ctx.fillRect(card.x, card.y, card.w, card.h);

    // Top accent tint wash
    ctx.globalAlpha = selected ? 0.24 : hovered ? 0.14 : 0.08;
    ctx.fillStyle = meta.color;
    ctx.fillRect(card.x, card.y, card.w, compact ? 36 : 96);
    ctx.globalAlpha = 1;

    // Highlight border / glow on selected or hovered card
    if (selected) {
      ctx.strokeStyle = meta.color;
      ctx.lineWidth = compact ? 2.5 : 3.2;
      ctx.strokeRect(card.x - 1, card.y - 1, card.w + 2, card.h + 2);
      ctx.strokeStyle = meta.accent;
      ctx.globalAlpha = 0.5 + pulse * 0.4;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(card.x + 2, card.y + 2, card.w - 4, card.h - 4);
      ctx.globalAlpha = 1;
    } else if (hovered) {
      ctx.strokeStyle = meta.color;
      ctx.lineWidth = 1.8;
      ctx.strokeRect(card.x, card.y, card.w, card.h);
    } else {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(card.x, card.y, card.w, card.h);
    }

    // [1]..[4] hotkey badge top-right
    const badgeW = compact ? 20 : 26;
    const badgeH = compact ? 14 : 18;
    const badgeX = card.x + card.w - badgeW - (compact ? 4 : 8);
    const badgeY = card.y + (compact ? 4 : 8);
    ctx.fillStyle = selected ? meta.color : 'rgba(15, 23, 42, 0.9)';
    ctx.fillRect(badgeX, badgeY, badgeW, badgeH);
    ctx.strokeStyle = selected ? '#fef9c3' : 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(badgeX, badgeY, badgeW, badgeH);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${compact ? 8.5 : 10}px system-ui, -apple-system, sans-serif`;
    ctx.fillStyle = selected ? '#0f172a' : '#e2e8f0';
    safeFillText(ctx, `[${card.index + 1}]`, badgeX + badgeW * 0.5, badgeY + badgeH * 0.5 + 0.5);

    const cdLabel = `CD: ${meta.ability.cooldown.toFixed(1)}s`;
    const costLabel = `${meta.ability.energyCost} Goop`;
    const ultLabel = ULTIMATE_BADGES[card.characterId];

    if (compact) {
      // 2x2 compact card layout (480x320 safe)
      const medR = Math.min(13, card.h * 0.14);
      const medCx = card.x + 8 + medR;
      const medCy = card.y + 8 + medR;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
      fillCircle(ctx, medCx, medCy, medR);
      ctx.strokeStyle = meta.color;
      ctx.lineWidth = 1.6;
      strokeCircle(ctx, medCx, medCy, medR);
      drawClassEmblem(ctx, medCx, medCy, medR * 1.45, card.characterId);

      // Name & role beside medallion
      const textX = medCx + medR + 7;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = '800 12px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = '#f8fafc';
      safeFillText(ctx, meta.name, textX, card.y + 15);
      ctx.font = '600 8.5px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = meta.accent;
      safeFillText(ctx, meta.role, textX, card.y + 27);

      // Ability name
      ctx.font = '700 9px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = meta.color;
      safeFillText(ctx, meta.ability.name, card.x + 8, card.y + 39);

      // Compact wrapped description (2 lines)
      const descSize = 7.5;
      ctx.font = `500 ${descSize}px system-ui, -apple-system, sans-serif`;
      ctx.fillStyle = '#cbd5e1';
      const lines = wrapTextLines(ctx, meta.description, card.w - 16, descSize, 2);
      for (let i = 0; i < lines.length; i += 1) {
        safeFillText(ctx, lines[i], card.x + 8, card.y + 49 + i * 8.5);
      }

      // Golden [R] Ultimate pill badge
      const statY = card.y + card.h - 17;
      const statH = 13;
      const ultH = 14;
      const ultY = statY - ultH - 4;
      const ultX = card.x + 8;
      const ultW = card.w - 16;
      ctx.fillStyle = 'rgba(42, 26, 4, 0.94)';
      ctx.fillRect(ultX, ultY, ultW, ultH);
      ctx.strokeStyle = selected ? '#fde047' : 'rgba(250, 204, 21, 0.72)';
      ctx.lineWidth = selected ? 1.3 : 1;
      ctx.strokeRect(ultX, ultY, ultW, ultH);
      ctx.fillStyle = 'rgba(254, 240, 138, 0.25)';
      ctx.fillRect(ultX + 1, ultY + 1, ultW - 2, 1.5);
      ctx.textAlign = 'center';
      ctx.font = '800 8px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = '#fef08a';
      safeFillText(ctx, ultLabel, ultX + ultW * 0.5, ultY + ultH * 0.5 + 0.5);

      // Bottom stats strip
      const halfW = (card.w - 20) * 0.5;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
      ctx.fillRect(card.x + 8, statY, halfW, statH);
      ctx.fillRect(card.x + 12 + halfW, statY, halfW, statH);
      ctx.textAlign = 'center';
      ctx.font = '700 8px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = '#fde68a';
      safeFillText(ctx, cdLabel, card.x + 8 + halfW * 0.5, statY + statH * 0.5 + 0.5);
      ctx.fillStyle = '#38bdf8';
      safeFillText(ctx, costLabel, card.x + 12 + halfW * 1.5, statY + statH * 0.5 + 0.5);
      return;
    }

    // Standard 4-column card layout (960x540+)
    const cx = card.x + card.w * 0.5;
    const medR = Math.min(34, card.w * 0.17);
    const medCy = card.y + 62;

    // Medallion glow ring
    ctx.globalAlpha = selected ? 0.34 : 0.18;
    ctx.fillStyle = meta.color;
    fillCircle(ctx, cx, medCy, medR + 7);
    ctx.globalAlpha = 1;

    ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
    fillCircle(ctx, cx, medCy, medR);
    ctx.strokeStyle = selected ? meta.accent : meta.color;
    ctx.lineWidth = selected ? 2.6 : 1.8;
    strokeCircle(ctx, cx, medCy, medR);
    drawClassEmblem(ctx, cx, medCy, medR * 1.5, card.characterId);

    // Name & role
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 18px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#f8fafc';
    safeFillText(ctx, meta.name, cx, card.y + 114);

    ctx.font = '700 11px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = meta.accent;
    safeFillText(ctx, meta.role, cx, card.y + 134);

    // Divider line
    ctx.strokeStyle = selected ? meta.color : 'rgba(148, 163, 184, 0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(card.x + 16, card.y + 148);
    ctx.lineTo(card.x + card.w - 16, card.y + 148);
    ctx.stroke();

    // Ability name
    ctx.font = '800 13px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = meta.color;
    safeFillText(ctx, meta.ability.name, cx, card.y + 166);

    // Wrapped description
    const descSize = 10.5;
    ctx.font = `500 ${descSize}px system-ui, -apple-system, sans-serif`;
    ctx.fillStyle = '#cbd5e1';
    const lines = wrapTextLines(ctx, meta.description, card.w - 22, descSize, 4);
    for (let i = 0; i < lines.length; i += 1) {
      safeFillText(ctx, lines[i], cx, card.y + 190 + i * 14.5);
    }

    // Golden [R] Ultimate pill badge
    const pillH = 24;
    const pillY = card.y + card.h - pillH - 12;
    const ultH = 22;
    const ultY = pillY - ultH - 8;
    const ultX = card.x + 10;
    const ultW = card.w - 20;
    ctx.fillStyle = selected ? 'rgba(69, 36, 4, 0.96)' : 'rgba(34, 21, 5, 0.92)';
    ctx.fillRect(ultX, ultY, ultW, ultH);
    ctx.strokeStyle = selected ? '#fde047' : 'rgba(250, 204, 21, 0.72)';
    ctx.lineWidth = selected ? 1.6 : 1.2;
    ctx.strokeRect(ultX, ultY, ultW, ultH);
    ctx.fillStyle = 'rgba(254, 240, 138, 0.28)';
    ctx.fillRect(ultX + 2, ultY + 1.5, ultW - 4, 2);
    ctx.font = '800 10px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#fef08a';
    safeFillText(ctx, ultLabel, cx, ultY + ultH * 0.5 + 0.5);

    // Bottom stat pills
    const pillW = (card.w - 28) * 0.5;

    ctx.fillStyle = 'rgba(2, 6, 23, 0.9)';
    ctx.fillRect(card.x + 10, pillY, pillW, pillH);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(card.x + 10, pillY, pillW, pillH);

    ctx.fillStyle = 'rgba(2, 6, 23, 0.9)';
    ctx.fillRect(card.x + 18 + pillW, pillY, pillW, pillH);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(card.x + 18 + pillW, pillY, pillW, pillH);

    ctx.font = '700 10.5px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#fde68a';
    safeFillText(ctx, cdLabel, card.x + 10 + pillW * 0.5, pillY + pillH * 0.5 + 0.5);
    ctx.fillStyle = '#38bdf8';
    safeFillText(ctx, costLabel, card.x + 18 + pillW * 1.5, pillY + pillH * 0.5 + 0.5);
  }

  private renderButton(
    ctx: CanvasRenderingContext2D,
    rect: Rect,
    label: string,
    hovered: boolean,
    primary: boolean,
    accentColor: string,
    textColor: string,
    compact: boolean,
  ): void {
    ctx.fillStyle = primary
      ? hovered
        ? '#facc15'
        : accentColor
      : hovered
        ? '#334155'
        : 'rgba(15, 23, 42, 0.92)';
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

    if (primary) {
      drawGildedFrame(ctx, rect.x, rect.y, rect.w, rect.h, 'button', hovered ? '#fef9c3' : '#fde047');
    } else {
      ctx.strokeStyle = hovered ? '#e2e8f0' : '#64748b';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${compact ? 11 : 14}px system-ui, -apple-system, sans-serif`;
    ctx.fillStyle = primary && hovered ? '#0f172a' : textColor;
    safeFillText(ctx, label, rect.x + rect.w * 0.5, rect.y + rect.h * 0.5 + 0.5);
  }
}
