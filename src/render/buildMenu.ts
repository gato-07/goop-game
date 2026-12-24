import {
  BRANCH_CATALOG,
  BRANCH_ORDER,
  ELEMENT_CATALOG,
  ELEMENT_ORDER,
  RELIC_CATALOG,
  RELIC_ORDER,
  STAT_CAPS,
  PlayerBuild,
} from '../systems/stats';
import type {
  BranchId,
  ComputedStats,
  ElementType,
  RelicId,
  WeaponSlot,
} from '../systems/stats';

export type BuildMenuTab = 'branches' | 'relics' | 'elements';

export interface BuildMenuShopContext {
  clearedArena: number;
  nextArena: number;
  isBetweenArenas: boolean;
  isCoop?: boolean;
  readyCount?: number;
  totalPlayers?: number;
  localReady?: boolean;
  readyTimerSec?: number;
}

export interface BuildMenuActionResult {
  changed: boolean;
  close: boolean;
  hpDelta: number;
  sound?: 'upgrade' | 'switch' | 'error';
}

type HitRect =
  | { kind: 'close'; x: number; y: number; w: number; h: number }
  | { kind: 'tab'; tab: BuildMenuTab; x: number; y: number; w: number; h: number }
  | { kind: 'weapon'; weapon: WeaponSlot; x: number; y: number; w: number; h: number }
  | { kind: 'item'; index: number; x: number; y: number; w: number; h: number };

type StatusTone = 'neutral' | 'ok' | 'error';

const TAB_ORDER: readonly BuildMenuTab[] = ['branches', 'relics', 'elements'];

const TAB_LABELS: Record<BuildMenuTab, string> = {
  branches: 'Ramas A',
  relics: 'Reliquias B',
  elements: 'Elementos',
};

const FONT_FAMILY = '"Inter", "Segoe UI", system-ui, sans-serif';

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): void {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

function fillRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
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

function formatPercentDelta(mult: number): string {
  const pct = Math.round((mult - 1) * 100);
  return `${pct >= 0 ? '+' : ''}${pct}%`;
}

function formatPct(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function containsPoint(rect: HitRect, x: number, y: number): boolean {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

export class BuildMenuController {
  public activeTab: BuildMenuTab = 'branches';
  public selectedIndex = 0;
  public selectedWeapon: WeaponSlot = 'blade';
  public statusMessage = '';

  private statusTone: StatusTone = 'neutral';
  private hitRects: HitRect[] = [];

  public reset(): void {
    this.activeTab = 'branches';
    this.selectedIndex = 0;
    this.selectedWeapon = 'blade';
    this.statusMessage = '';
    this.statusTone = 'neutral';
    this.hitRects = [];
  }

  public handleKey(code: string, build: PlayerBuild): BuildMenuActionResult {
    switch (code) {
      case 'Escape':
      case 'KeyI':
      case 'KeyE':
      case 'KeyP':
        return { changed: false, close: true, hpDelta: 0, sound: 'switch' };

      case 'ArrowLeft':
      case 'KeyA':
        this.cycleTab(-1);
        return { changed: true, close: false, hpDelta: 0, sound: 'switch' };

      case 'ArrowRight':
      case 'KeyD':
      case 'Tab':
        this.cycleTab(1);
        return { changed: true, close: false, hpDelta: 0, sound: 'switch' };

      case 'ArrowUp':
      case 'KeyW':
        this.moveSelection(-1);
        return { changed: true, close: false, hpDelta: 0, sound: 'switch' };

      case 'ArrowDown':
      case 'KeyS':
        this.moveSelection(1);
        return { changed: true, close: false, hpDelta: 0, sound: 'switch' };

      case 'KeyQ':
        if (this.activeTab === 'elements') {
          this.selectedWeapon = this.selectedWeapon === 'blade' ? 'whip' : 'blade';
          this.setStatus(
            `Arma seleccionada: ${this.selectedWeapon === 'blade' ? 'Filo' : 'Látigo'}`,
            'neutral',
          );
          return { changed: true, close: false, hpDelta: 0, sound: 'switch' };
        }
        return { changed: false, close: false, hpDelta: 0 };

      case 'Enter':
      case 'Space':
        return this.activateSelected(build);

      default:
        return { changed: false, close: false, hpDelta: 0 };
    }
  }

  public handleClick(x: number, y: number, build: PlayerBuild): BuildMenuActionResult {
    for (let i = this.hitRects.length - 1; i >= 0; i -= 1) {
      const rect = this.hitRects[i];
      if (!containsPoint(rect, x, y)) {
        continue;
      }

      switch (rect.kind) {
        case 'close':
          return { changed: false, close: true, hpDelta: 0, sound: 'switch' };

        case 'tab':
          if (this.activeTab !== rect.tab) {
            this.activeTab = rect.tab;
            this.selectedIndex = 0;
            this.setStatus('', 'neutral');
            return { changed: true, close: false, hpDelta: 0, sound: 'switch' };
          }
          return { changed: false, close: false, hpDelta: 0 };

        case 'weapon':
          if (this.selectedWeapon !== rect.weapon) {
            this.selectedWeapon = rect.weapon;
            this.setStatus(
              `Arma seleccionada: ${rect.weapon === 'blade' ? 'Filo' : 'Látigo'}`,
              'neutral',
            );
            return { changed: true, close: false, hpDelta: 0, sound: 'switch' };
          }
          return { changed: false, close: false, hpDelta: 0 };

        case 'item':
          this.selectedIndex = rect.index;
          return this.activateSelected(build);
      }
    }

    return { changed: false, close: false, hpDelta: 0 };
  }

  public render(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    build: PlayerBuild,
    currentHp: number,
    comboCount = 0,
    shopContext?: BuildMenuShopContext,
  ): void {
    this.hitRects = [];

    const stats = build.getStats(comboCount);
    const isBetweenArenas = Boolean(shopContext?.isBetweenArenas);

    ctx.save();

    // Backdrop
    ctx.fillStyle = 'rgba(6, 10, 20, 0.80)';
    ctx.fillRect(0, 0, viewW, viewH);

    // Modal bounds (designed around 960x540, gracefully clamps smaller viewports)
    const panelW = Math.min(880, Math.max(320, viewW - 24));
    const panelH = Math.min(484, Math.max(280, viewH - 24));
    const panelX = Math.floor((viewW - panelW) / 2);
    const panelY = Math.floor((viewH - panelH) / 2);

    fillRoundedRect(
      ctx,
      panelX,
      panelY,
      panelW,
      panelH,
      14,
      'rgba(12, 18, 34, 0.96)',
      'rgba(148, 163, 184, 0.28)',
      1.5,
    );

    const padX = 16;
    const headerH = 48;
    const footerH = 34;

    // Header divider
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(panelX + padX, panelY + headerH);
    ctx.lineTo(panelX + panelW - padX, panelY + headerH);
    ctx.stroke();

    // Title
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = `700 17px ${FONT_FAMILY}`;
    ctx.fillStyle = isBetweenArenas ? '#fde68a' : '#f8fafc';
    ctx.fillText(
      isBetweenArenas && shopContext
        ? `TIENDA · ARENA ${shopContext.clearedArena} DESPEJADA`
        : 'ALTAR DE EVOLUCIÓN',
      panelX + padX,
      panelY + headerH / 2,
    );

    // Close / Ready action button
    const isCoopShop = Boolean(shopContext?.isCoop);
    let closeLabel: string;
    let closeFill: string;
    let closeStroke: string;
    let closeStrokeWidth: number;
    let closeTextColor: string;
    let closeFontWeight: number;

    if (isCoopShop && shopContext) {
      const readyCount = shopContext.readyCount ?? 0;
      const totalPlayers = shopContext.totalPlayers ?? 1;
      const timerSuffix =
        shopContext.readyTimerSec !== undefined && shopContext.readyTimerSec > 0
          ? ` · ${Math.ceil(shopContext.readyTimerSec)}s`
          : '';
      if (shopContext.localReady) {
        closeLabel = `✓ Listo (${readyCount}/${totalPlayers}) · Cancelar [ESC]`;
        closeFill = 'rgba(22, 163, 74, 0.28)';
        closeStroke = 'rgba(74, 222, 128, 0.88)';
        closeStrokeWidth = 1.5;
        closeTextColor = '#bbf7d0';
        closeFontWeight = 700;
      } else {
        closeLabel = `Marcar Listo (${readyCount}/${totalPlayers}) [ESC]${timerSuffix}`;
        closeFill = 'rgba(217, 119, 6, 0.28)';
        closeStroke = 'rgba(251, 191, 36, 0.85)';
        closeStrokeWidth = 1.5;
        closeTextColor = '#fde68a';
        closeFontWeight = 700;
      }
    } else {
      closeLabel =
        isBetweenArenas && shopContext
          ? `Continuar → Arena ${shopContext.nextArena} [ESC]`
          : '[I / E / ESC] Cerrar';
      closeFill = isBetweenArenas ? 'rgba(217, 119, 6, 0.28)' : 'rgba(30, 41, 59, 0.92)';
      closeStroke = isBetweenArenas ? 'rgba(251, 191, 36, 0.85)' : 'rgba(148, 163, 184, 0.30)';
      closeStrokeWidth = isBetweenArenas ? 1.5 : 1;
      closeTextColor = isBetweenArenas ? '#fde68a' : '#cbd5e1';
      closeFontWeight = isBetweenArenas ? 700 : 600;
    }

    const closeW = isCoopShop
      ? Math.max(244, Math.min(308, Math.ceil(closeLabel.length * 6.5 + 24)))
      : isBetweenArenas
        ? 224
        : 132;
    const closeH = 28;
    const closeX = panelX + panelW - padX - closeW;
    const closeY = panelY + (headerH - closeH) / 2;
    fillRoundedRect(
      ctx,
      closeX,
      closeY,
      closeW,
      closeH,
      7,
      closeFill,
      closeStroke,
      closeStrokeWidth,
    );
    ctx.textAlign = 'center';
    ctx.font = `${closeFontWeight} 11px ${FONT_FAMILY}`;
    ctx.fillStyle = closeTextColor;
    ctx.fillText(closeLabel, closeX + closeW / 2, closeY + closeH / 2);
    this.hitRects.push({ kind: 'close', x: closeX, y: closeY, w: closeW, h: closeH });

    // Orbs badge
    const orbsLabel = `✦ ORBES: ${build.orbs}`;
    const orbsW = Math.max(122, orbsLabel.length * 8.4 + 24);
    const orbsH = 28;
    const orbsX = closeX - 10 - orbsW;
    const orbsY = closeY;
    fillRoundedRect(
      ctx,
      orbsX,
      orbsY,
      orbsW,
      orbsH,
      14,
      'rgba(251, 191, 36, 0.14)',
      'rgba(251, 191, 36, 0.55)',
    );
    ctx.textAlign = 'center';
    ctx.font = `700 12px ${FONT_FAMILY}`;
    ctx.fillStyle = '#fde68a';
    ctx.fillText(orbsLabel, orbsX + orbsW / 2, orbsY + orbsH / 2);

    // Body layout
    const bodyY = panelY + headerH + 12;
    const bodyH = panelH - headerH - footerH - 22;
    const gap = 14;
    const sidebarW = Math.min(248, Math.floor((panelW - padX * 2 - gap) * 0.3));
    const sidebarX = panelX + padX;
    const mainX = sidebarX + sidebarW + gap;
    const mainW = panelW - padX * 2 - sidebarW - gap;

    this.renderSidebar(ctx, sidebarX, bodyY, sidebarW, bodyH, build, stats, currentHp, comboCount);
    this.renderMainPane(ctx, mainX, bodyY, mainW, bodyH, build);

    // Footer bar
    const footerY = panelY + panelH - footerH;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(panelX + padX, footerY);
    ctx.lineTo(panelX + panelW - padX, footerY);
    ctx.stroke();

    const midFooterY = footerY + footerH / 2;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    if (this.statusMessage) {
      ctx.font = `600 11.5px ${FONT_FAMILY}`;
      ctx.fillStyle =
        this.statusTone === 'error'
          ? '#fda4af'
          : this.statusTone === 'ok'
            ? '#86efac'
            : '#cbd5e1';
      ctx.fillText(this.statusMessage, panelX + padX, midFooterY);
    } else {
      ctx.font = `500 11px ${FONT_FAMILY}`;
      ctx.fillStyle = '#64748b';
      ctx.fillText(
        isBetweenArenas && shopContext
          ? `Mejora tu Goop antes de entrar a la Arena ${shopContext.nextArena}.`
          : 'Selecciona una mejora para evolucionar tu goop.',
        panelX + padX,
        midFooterY,
      );
    }

    ctx.textAlign = 'right';
    ctx.font = `500 10.5px ${FONT_FAMILY}`;
    ctx.fillStyle = '#94a3b8';
    const controlsText =
      this.activeTab === 'elements'
        ? '[A/D/Tab] Pestañas · [W/S] Mover · [Q] Arma · [Enter] Aplicar'
        : '[A/D/Tab] Pestañas · [W/S] Mover · [Enter] Comprar/Alternar';
    ctx.fillText(controlsText, panelX + panelW - padX, midFooterY);

    ctx.restore();
  }

  private renderSidebar(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    build: PlayerBuild,
    stats: ComputedStats,
    currentHp: number,
    comboCount: number,
  ): void {
    fillRoundedRect(
      ctx,
      x,
      y,
      w,
      h,
      10,
      'rgba(15, 23, 42, 0.84)',
      'rgba(148, 163, 184, 0.18)',
    );

    const innerX = x + 12;
    const innerW = w - 24;
    let curY = y + 14;

    // Header
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `700 11px ${FONT_FAMILY}`;
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('ESTADÍSTICAS VIVAS', innerX, curY);

    if (comboCount >= 4 && stats.hasFrenesiAmbar) {
      ctx.textAlign = 'right';
      ctx.font = `700 10px ${FONT_FAMILY}`;
      ctx.fillStyle = '#fbbf24';
      ctx.fillText(`COMBO x${comboCount}!`, innerX + innerW, curY);
    }

    curY += 16;

    // HP Bar
    const clampedHp = Math.max(0, Math.min(stats.maxHp, Math.round(currentHp)));
    const hpRatio = stats.maxHp > 0 ? clampedHp / stats.maxHp : 0;
    fillRoundedRect(ctx, innerX, curY, innerW, 18, 6, 'rgba(30, 41, 59, 0.9)', 'rgba(251, 113, 133, 0.3)');
    if (hpRatio > 0) {
      fillRoundedRect(
        ctx,
        innerX + 1,
        curY + 1,
        Math.max(4, (innerW - 2) * hpRatio),
        16,
        5,
        '#fb7185',
      );
    }
    ctx.textAlign = 'center';
    ctx.font = `700 10.5px ${FONT_FAMILY}`;
    ctx.fillStyle = '#fff1f2';
    ctx.fillText(`HP: ${clampedHp} / ${stats.maxHp}`, innerX + innerW / 2, curY + 9.5);
    curY += 28;

    // Stat rows (8 live rows covering all required metrics)
    const rows: Array<{ label: string; value: string; maxed?: boolean; color?: string }> = [
      {
        label: 'ATQ Melee',
        value: `${formatPercentDelta(stats.meleeDamageMult)} (${stats.meleeDamageMult.toFixed(2)}×)`,
        color: '#fbbf24',
      },
      {
        label: 'ATQ Disparo/Elem',
        value: `${formatPercentDelta(stats.rangedDamageMult)} (${stats.rangedDamageMult.toFixed(2)}×)`,
        color: '#38bdf8',
      },
      {
        label: 'Prob. Crítica',
        value: formatPct(stats.critChance),
        maxed: stats.critChance >= STAT_CAPS.critChanceMax,
        color: '#f43f5e',
      },
      {
        label: 'Daño Crítico',
        value: `${stats.critMult.toFixed(2)}×`,
        maxed: stats.critMult >= STAT_CAPS.critMultMax,
        color: '#fb923c',
      },
      {
        label: 'HP Máx',
        value: `${stats.maxHp}`,
        color: '#fb7185',
      },
      {
        label: 'Energía',
        value: `${stats.maxEnergy} (+${stats.energyRegen}/s)`,
        color: '#38bdf8',
      },
      {
        label: 'Velocidad',
        value: `${Math.round(stats.moveSpeed)}`,
        maxed: stats.moveSpeed >= STAT_CAPS.moveSpeedMax,
        color: '#a3e635',
      },
      {
        label: 'Dash CD',
        value: `${stats.dashCooldown.toFixed(2)}s`,
        maxed: stats.dashCooldown <= STAT_CAPS.dashCooldownMin,
        color: '#cbd5e1',
      },
    ];

    const rowH = 26;
    for (let i = 0; i < rows.length; i += 1) {
      const row = rows[i];
      if (i % 2 === 0) {
        fillRoundedRect(ctx, innerX - 4, curY - 2, innerW + 8, rowH - 2, 5, 'rgba(30, 41, 59, 0.36)');
      }

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `500 11px ${FONT_FAMILY}`;
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(row.label, innerX + 2, curY + 10);

      ctx.textAlign = 'right';
      ctx.font = `700 11px ${FONT_FAMILY}`;
      const valueText = row.maxed ? `${row.value} (MAX)` : row.value;
      ctx.fillStyle = row.maxed ? '#fde047' : row.color ?? '#f8fafc';
      ctx.fillText(valueText, innerX + innerW - 2, curY + 10);

      curY += rowH;
    }

    // Active elemental infusions section
    curY += 6;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(innerX, curY);
    ctx.lineTo(innerX + innerW, curY);
    ctx.stroke();
    curY += 12;

    ctx.textAlign = 'left';
    ctx.font = `700 10px ${FONT_FAMILY}`;
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('INFUSIONES ACTIVAS', innerX, curY);
    curY += 18;

    const bladeMeta = ELEMENT_CATALOG[build.bladeElement];
    const whipMeta = ELEMENT_CATALOG[build.whipElement];
    this.renderWeaponDotRow(ctx, innerX, curY, innerW, 'Filo', bladeMeta.name, bladeMeta.color);
    curY += 22;
    this.renderWeaponDotRow(ctx, innerX, curY, innerW, 'Látigo', whipMeta.name, whipMeta.color);
    curY += 26;

    // Relic slots summary
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.beginPath();
    ctx.moveTo(innerX, curY);
    ctx.lineTo(innerX + innerW, curY);
    ctx.stroke();
    curY += 15;

    ctx.textAlign = 'left';
    ctx.font = `700 11px ${FONT_FAMILY}`;
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(`Reliquias: ${build.equippedRelics.length}/${build.maxRelicSlots}`, innerX, curY);

    // 3 visual pips aligned right
    const pipSize = 10;
    const pipGap = 6;
    const totalPipW = build.maxRelicSlots * pipSize + (build.maxRelicSlots - 1) * pipGap;
    const pipStartX = innerX + innerW - totalPipW;
    for (let i = 0; i < build.maxRelicSlots; i += 1) {
      const equippedId = build.equippedRelics[i];
      const pipX = pipStartX + i * (pipSize + pipGap);
      const pipY = curY - pipSize / 2;
      fillRoundedRect(
        ctx,
        pipX,
        pipY,
        pipSize,
        pipSize,
        3,
        equippedId ? RELIC_CATALOG[equippedId].color : 'rgba(30, 41, 59, 0.9)',
        equippedId ? 'rgba(255, 255, 255, 0.5)' : 'rgba(148, 163, 184, 0.3)',
      );
    }

    // Brief equipped relic names
    if (build.equippedRelics.length > 0 && curY + 18 < y + h - 8) {
      curY += 18;
      ctx.textAlign = 'left';
      ctx.font = `500 10px ${FONT_FAMILY}`;
      ctx.fillStyle = '#94a3b8';
      const summary = build.equippedRelics.map((id) => RELIC_CATALOG[id].name).join(' · ');
      ctx.fillText(summary.slice(0, 38), innerX, curY);
    }
  }

  private renderWeaponDotRow(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    weaponLabel: string,
    elementName: string,
    color: string,
  ): void {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `600 11px ${FONT_FAMILY}`;
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(weaponLabel, x, y);

    ctx.textAlign = 'right';
    ctx.font = `700 11px ${FONT_FAMILY}`;
    ctx.fillStyle = color;
    ctx.fillText(elementName, x + w, y);

    const textW = ctx.measureText(elementName).width;
    ctx.beginPath();
    ctx.arc(x + w - textW - 9, y, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }

  private renderMainPane(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    build: PlayerBuild,
  ): void {
    const tabH = 32;
    const tabGap = 8;
    const tabW = Math.floor((w - tabGap * (TAB_ORDER.length - 1)) / TAB_ORDER.length);

    for (let i = 0; i < TAB_ORDER.length; i += 1) {
      const tab = TAB_ORDER[i];
      const tx = x + i * (tabW + tabGap);
      const isActive = this.activeTab === tab;
      fillRoundedRect(
        ctx,
        tx,
        y,
        tabW,
        tabH,
        8,
        isActive ? 'rgba(56, 189, 248, 0.18)' : 'rgba(15, 23, 42, 0.72)',
        isActive ? 'rgba(56, 189, 248, 0.72)' : 'rgba(148, 163, 184, 0.20)',
        isActive ? 1.5 : 1,
      );
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `${isActive ? 700 : 600} 12px ${FONT_FAMILY}`;
      ctx.fillStyle = isActive ? '#e0f2fe' : '#94a3b8';
      ctx.fillText(TAB_LABELS[tab], tx + tabW / 2, y + tabH / 2);
      this.hitRects.push({ kind: 'tab', tab, x: tx, y, w: tabW, h: tabH });
    }

    const contentY = y + tabH + 10;
    const contentH = h - tabH - 10;

    switch (this.activeTab) {
      case 'branches':
        this.renderBranchesTab(ctx, x, contentY, w, contentH, build);
        break;
      case 'relics':
        this.renderRelicsTab(ctx, x, contentY, w, contentH, build);
        break;
      case 'elements':
        this.renderElementsTab(ctx, x, contentY, w, contentH, build);
        break;
    }
  }

  private renderBranchesTab(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    build: PlayerBuild,
  ): void {
    const gap = 10;
    const cardH = Math.min(104, Math.floor((h - gap * (BRANCH_ORDER.length - 1)) / BRANCH_ORDER.length));

    for (let i = 0; i < BRANCH_ORDER.length; i += 1) {
      const id = BRANCH_ORDER[i];
      const meta = BRANCH_CATALOG[id];
      const rank = build.branches[id];
      const isMax = rank >= meta.maxRank;
      const cost = build.getBranchCost(id);
      const canAfford = !isMax && build.orbs >= cost;
      const isSelected = this.selectedIndex === i;

      const cy = y + i * (cardH + gap);
      fillRoundedRect(
        ctx,
        x,
        cy,
        w,
        cardH,
        10,
        isSelected ? 'rgba(30, 41, 59, 0.94)' : 'rgba(15, 23, 42, 0.80)',
        isSelected ? meta.color : 'rgba(148, 163, 184, 0.22)',
        isSelected ? 1.8 : 1,
      );

      // Left accent stripe
      fillRoundedRect(ctx, x + 1, cy + 1, 6, cardH - 2, 4, meta.color);

      // Title
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `700 15px ${FONT_FAMILY}`;
      ctx.fillStyle = meta.color;
      ctx.fillText(meta.name, x + 20, cy + 24);

      // Summary
      ctx.font = `500 11.5px ${FONT_FAMILY}`;
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(meta.summary, x + 20, cy + 48);

      // Rank segmented bar
      const segW = meta.maxRank > 6 ? 14 : 28;
      const segH = 8;
      const segGap = meta.maxRank > 6 ? 4 : 6;
      const segY = cy + cardH - 24;
      for (let s = 0; s < meta.maxRank; s += 1) {
        const sx = x + 20 + s * (segW + segGap);
        fillRoundedRect(
          ctx,
          sx,
          segY,
          segW,
          segH,
          4,
          s < rank ? meta.color : 'rgba(51, 65, 85, 0.85)',
        );
      }

      ctx.textAlign = 'left';
      ctx.font = `600 11px ${FONT_FAMILY}`;
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(`Rango ${rank}/${meta.maxRank}`, x + 20 + meta.maxRank * (segW + segGap) + 8, segY + 4);

      // Cost / MAX pill
      const pillW = 112;
      const pillH = 30;
      const pillX = x + w - 16 - pillW;
      const pillY = cy + Math.floor((cardH - pillH) / 2);

      const pillLabel = isMax ? 'MAX' : `✦ ${cost} orbes`;
      const pillFill = isMax
        ? 'rgba(250, 204, 21, 0.16)'
        : canAfford
          ? 'rgba(34, 197, 94, 0.18)'
          : 'rgba(244, 63, 94, 0.14)';
      const pillStroke = isMax
        ? 'rgba(250, 204, 21, 0.55)'
        : canAfford
          ? 'rgba(74, 222, 128, 0.65)'
          : 'rgba(251, 113, 133, 0.45)';
      const pillText = isMax ? '#fde047' : canAfford ? '#86efac' : '#fda4af';

      fillRoundedRect(ctx, pillX, pillY, pillW, pillH, 7, pillFill, pillStroke);
      ctx.textAlign = 'center';
      ctx.font = `700 11.5px ${FONT_FAMILY}`;
      ctx.fillStyle = pillText;
      ctx.fillText(pillLabel, pillX + pillW / 2, pillY + pillH / 2);

      this.hitRects.push({ kind: 'item', index: i, x, y: cy, w, h: cardH });
    }
  }

  private renderRelicsTab(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    build: PlayerBuild,
  ): void {
    const gap = 5;
    const cardH = Math.min(44, Math.floor((h - gap * (RELIC_ORDER.length - 1)) / RELIC_ORDER.length));

    for (let i = 0; i < RELIC_ORDER.length; i += 1) {
      const id = RELIC_ORDER[i];
      const meta = RELIC_CATALOG[id];
      const unlocked = build.unlockedRelics.has(id);
      const equipped = build.hasRelic(id);
      const canAfford = build.orbs >= meta.cost;
      const isSelected = this.selectedIndex === i;

      const cy = y + i * (cardH + gap);
      fillRoundedRect(
        ctx,
        x,
        cy,
        w,
        cardH,
        8,
        isSelected
          ? 'rgba(30, 41, 59, 0.96)'
          : equipped
            ? 'rgba(22, 34, 52, 0.90)'
            : 'rgba(15, 23, 42, 0.78)',
        isSelected
          ? meta.color
          : equipped
            ? 'rgba(74, 222, 128, 0.45)'
            : 'rgba(148, 163, 184, 0.20)',
        isSelected ? 1.6 : 1,
      );

      // Left color stripe
      fillRoundedRect(ctx, x + 1, cy + 1, 5, cardH - 2, 3, meta.color);

      // Top line: Name + Tag
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `700 12px ${FONT_FAMILY}`;
      ctx.fillStyle = equipped ? '#f8fafc' : '#e2e8f0';
      ctx.fillText(meta.name, x + 14, cy + 14);

      const nameW = ctx.measureText(meta.name).width;
      const tagX = x + 22 + nameW;
      ctx.font = `700 9px ${FONT_FAMILY}`;
      ctx.fillStyle = meta.color;
      ctx.fillText(`[${meta.tag}]`, tagX, cy + 14);

      // Bottom line: effect + optional tradeoff
      ctx.font = `500 10.5px ${FONT_FAMILY}`;
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(meta.summary, x + 14, cy + 31);

      if (meta.tradeoff) {
        const effW = ctx.measureText(meta.summary).width;
        ctx.font = `600 10.5px ${FONT_FAMILY}`;
        ctx.fillStyle = '#fda4af';
        ctx.fillText(`  ·  ${meta.tradeoff}`, x + 14 + effW, cy + 31);
      }

      // Action badge
      const pillW = 92;
      const pillH = 24;
      const pillX = x + w - 12 - pillW;
      const pillY = cy + Math.floor((cardH - pillH) / 2);

      let label = `✦ ${meta.cost}`;
      let fill = canAfford ? 'rgba(34, 197, 94, 0.16)' : 'rgba(244, 63, 94, 0.14)';
      let stroke = canAfford ? 'rgba(74, 222, 128, 0.55)' : 'rgba(251, 113, 133, 0.45)';
      let textColor = canAfford ? '#86efac' : '#fda4af';

      if (equipped) {
        label = 'EQUIPADA';
        fill = 'rgba(34, 197, 94, 0.24)';
        stroke = 'rgba(74, 222, 128, 0.78)';
        textColor = '#bbf7d0';
      } else if (unlocked) {
        const slotsFull = build.equippedRelics.length >= build.maxRelicSlots;
        label = slotsFull ? 'LLENO 3/3' : 'EQUIPAR';
        fill = slotsFull ? 'rgba(100, 116, 139, 0.20)' : 'rgba(56, 189, 248, 0.18)';
        stroke = slotsFull ? 'rgba(148, 163, 184, 0.42)' : 'rgba(56, 189, 248, 0.65)';
        textColor = slotsFull ? '#cbd5e1' : '#bae6fd';
      }

      fillRoundedRect(ctx, pillX, pillY, pillW, pillH, 6, fill, stroke);
      ctx.textAlign = 'center';
      ctx.font = `700 10.5px ${FONT_FAMILY}`;
      ctx.fillStyle = textColor;
      ctx.fillText(label, pillX + pillW / 2, pillY + pillH / 2);

      this.hitRects.push({ kind: 'item', index: i, x, y: cy, w, h: cardH });
    }
  }

  private renderElementsTab(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    build: PlayerBuild,
  ): void {
    // Weapon selector header
    const barH = 32;
    const toggleW = 148;
    const bladeActive = this.selectedWeapon === 'blade';

    fillRoundedRect(
      ctx,
      x,
      y,
      toggleW,
      barH,
      7,
      bladeActive ? 'rgba(251, 191, 36, 0.20)' : 'rgba(15, 23, 42, 0.76)',
      bladeActive ? '#fbbf24' : 'rgba(148, 163, 184, 0.22)',
      bladeActive ? 1.5 : 1,
    );
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 11.5px ${FONT_FAMILY}`;
    ctx.fillStyle = bladeActive ? '#fde68a' : '#94a3b8';
    ctx.fillText(`FILO · ${ELEMENT_CATALOG[build.bladeElement].name}`, x + toggleW / 2, y + barH / 2);
    this.hitRects.push({ kind: 'weapon', weapon: 'blade', x, y, w: toggleW, h: barH });

    const whipX = x + toggleW + 8;
    const whipActive = this.selectedWeapon === 'whip';
    fillRoundedRect(
      ctx,
      whipX,
      y,
      toggleW,
      barH,
      7,
      whipActive ? 'rgba(56, 189, 248, 0.20)' : 'rgba(15, 23, 42, 0.76)',
      whipActive ? '#38bdf8' : 'rgba(148, 163, 184, 0.22)',
      whipActive ? 1.5 : 1,
    );
    ctx.fillStyle = whipActive ? '#bae6fd' : '#94a3b8';
    ctx.fillText(
      `LÁTIGO · ${ELEMENT_CATALOG[build.whipElement].name}`,
      whipX + toggleW / 2,
      y + barH / 2,
    );
    this.hitRects.push({ kind: 'weapon', weapon: 'whip', x: whipX, y, w: toggleW, h: barH });

    ctx.textAlign = 'right';
    ctx.font = `500 11px ${FONT_FAMILY}`;
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('[Q] Cambiar arma', x + w - 2, y + barH / 2);

    // 5 element cards
    const listY = y + barH + 10;
    const listH = h - barH - 10;
    const gap = 6;
    const cardH = Math.min(54, Math.floor((listH - gap * (ELEMENT_ORDER.length - 1)) / ELEMENT_ORDER.length));

    const activeElement = build.getWeaponElement(this.selectedWeapon);
    const otherWeapon: WeaponSlot = this.selectedWeapon === 'blade' ? 'whip' : 'blade';
    const otherElement = build.getWeaponElement(otherWeapon);

    for (let i = 0; i < ELEMENT_ORDER.length; i += 1) {
      const id = ELEMENT_ORDER[i];
      const meta = ELEMENT_CATALOG[id];
      const unlocked = build.unlockedElements.has(id);
      const isEquipped = activeElement === id;
      const isOnOther = otherElement === id && id !== 'none';
      const canAfford = build.orbs >= meta.cost;
      const isSelected = this.selectedIndex === i;

      const cy = listY + i * (cardH + gap);
      fillRoundedRect(
        ctx,
        x,
        cy,
        w,
        cardH,
        9,
        isSelected ? 'rgba(30, 41, 59, 0.96)' : 'rgba(15, 23, 42, 0.80)',
        isSelected
          ? meta.color
          : isEquipped
            ? `${meta.color}`
            : 'rgba(148, 163, 184, 0.20)',
        isSelected || isEquipped ? 1.6 : 1,
      );

      // Element color orb
      ctx.beginPath();
      ctx.arc(x + 24, cy + cardH / 2, 9.5, 0, Math.PI * 2);
      ctx.fillStyle = meta.color;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Title
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `700 13.5px ${FONT_FAMILY}`;
      ctx.fillStyle = meta.color;
      ctx.fillText(meta.name, x + 44, cy + 19);

      if (isOnOther) {
        const nameW = ctx.measureText(meta.name).width;
        ctx.font = `600 10px ${FONT_FAMILY}`;
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(
          `(${otherWeapon === 'blade' ? 'En Filo' : 'En Látigo'})`,
          x + 52 + nameW,
          cy + 19,
        );
      }

      // Description
      ctx.font = `500 11px ${FONT_FAMILY}`;
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(meta.summary, x + 44, cy + 38);

      // Action pill
      const pillW = 98;
      const pillH = 26;
      const pillX = x + w - 12 - pillW;
      const pillY = cy + Math.floor((cardH - pillH) / 2);

      let label = `✦ ${meta.cost}`;
      let fill = canAfford ? 'rgba(34, 197, 94, 0.16)' : 'rgba(244, 63, 94, 0.14)';
      let stroke = canAfford ? 'rgba(74, 222, 128, 0.58)' : 'rgba(251, 113, 133, 0.45)';
      let textColor = canAfford ? '#86efac' : '#fda4af';

      if (isEquipped) {
        label = 'ACTIVO';
        fill = 'rgba(34, 197, 94, 0.24)';
        stroke = 'rgba(74, 222, 128, 0.78)';
        textColor = '#bbf7d0';
      } else if (unlocked) {
        label = 'INFUNDIR';
        fill = 'rgba(56, 189, 248, 0.16)';
        stroke = 'rgba(56, 189, 248, 0.62)';
        textColor = '#bae6fd';
      }

      fillRoundedRect(ctx, pillX, pillY, pillW, pillH, 6, fill, stroke);
      ctx.textAlign = 'center';
      ctx.font = `700 10.5px ${FONT_FAMILY}`;
      ctx.fillStyle = textColor;
      ctx.fillText(label, pillX + pillW / 2, pillY + pillH / 2);

      this.hitRects.push({ kind: 'item', index: i, x, y: cy, w, h: cardH });
    }
  }

  private getItemCount(): number {
    switch (this.activeTab) {
      case 'branches':
        return BRANCH_ORDER.length;
      case 'relics':
        return RELIC_ORDER.length;
      case 'elements':
        return ELEMENT_ORDER.length;
    }
  }

  private cycleTab(dir: -1 | 1): void {
    const idx = TAB_ORDER.indexOf(this.activeTab);
    const nextIdx = (idx + dir + TAB_ORDER.length) % TAB_ORDER.length;
    this.activeTab = TAB_ORDER[nextIdx];
    this.selectedIndex = 0;
    this.setStatus('', 'neutral');
  }

  private moveSelection(dir: -1 | 1): void {
    const count = this.getItemCount();
    this.selectedIndex = (this.selectedIndex + dir + count) % count;
  }

  private activateSelected(build: PlayerBuild): BuildMenuActionResult {
    switch (this.activeTab) {
      case 'branches': {
        const branchId: BranchId = BRANCH_ORDER[this.selectedIndex] ?? BRANCH_ORDER[0];
        const result = build.upgradeBranch(branchId);
        if (!result.ok) {
          this.setStatus(result.reason ?? 'No se pudo mejorar', 'error');
          return { changed: false, close: false, hpDelta: 0, sound: 'error' };
        }
        const meta = BRANCH_CATALOG[branchId];
        this.setStatus(
          `${meta.shortName} mejorada a rango ${build.branches[branchId]}/${meta.maxRank}`,
          'ok',
        );
        return { changed: true, close: false, hpDelta: result.hpDelta, sound: 'upgrade' };
      }

      case 'relics': {
        const relicId: RelicId = RELIC_ORDER[this.selectedIndex] ?? RELIC_ORDER[0];
        const result = build.buyOrToggleRelic(relicId);
        const meta = RELIC_CATALOG[relicId];
        if (!result.ok) {
          this.setStatus(result.reason ?? 'No se pudo equipar', 'error');
          return { changed: false, close: false, hpDelta: 0, sound: 'error' };
        }
        if (result.action === 'bought_equipped') {
          this.setStatus(`${meta.name} comprada y equipada`, 'ok');
          return { changed: true, close: false, hpDelta: result.hpDelta, sound: 'upgrade' };
        }
        if (result.action === 'bought') {
          this.setStatus(result.reason ?? `${meta.name} desbloqueada`, 'ok');
          return { changed: true, close: false, hpDelta: result.hpDelta, sound: 'upgrade' };
        }
        if (result.action === 'equipped') {
          this.setStatus(`${meta.name} equipada`, 'ok');
          return { changed: true, close: false, hpDelta: result.hpDelta, sound: 'switch' };
        }
        this.setStatus(`${meta.name} retirada`, 'neutral');
        return { changed: true, close: false, hpDelta: result.hpDelta, sound: 'switch' };
      }

      case 'elements': {
        const element: ElementType = ELEMENT_ORDER[this.selectedIndex] ?? ELEMENT_ORDER[0];
        const result = build.selectWeaponElement(this.selectedWeapon, element);
        const meta = ELEMENT_CATALOG[element];
        const weaponName = this.selectedWeapon === 'blade' ? 'Filo' : 'Látigo';
        if (!result.ok) {
          this.setStatus(result.reason ?? 'No se pudo infundir', 'error');
          return { changed: false, close: false, hpDelta: 0, sound: 'error' };
        }
        this.setStatus(
          result.unlockedNow
            ? `${meta.name} desbloqueado e infundido en ${weaponName}`
            : `${weaponName} infundido con ${meta.name}`,
          'ok',
        );
        return {
          changed: true,
          close: false,
          hpDelta: 0,
          sound: result.unlockedNow ? 'upgrade' : 'switch',
        };
      }
    }
  }

  private setStatus(message: string, tone: StatusTone): void {
    this.statusMessage = message;
    this.statusTone = tone;
  }
}
