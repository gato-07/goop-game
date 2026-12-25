import {
  BRANCH_CATALOG,
  BRANCH_ORDER,
  ELEMENT_CATALOG,
  ELEMENT_ORDER,
  RARITY_CATALOG,
  RARITY_DISPLAY_ORDER,
  RELIC_CATALOG,
  RELIC_ORDER,
  STAT_CAPS,
  WEAPON_CATALOG,
  WEAPON_ORDER,
  PlayerBuild,
} from '../systems/stats';
import type {
  BranchId,
  ComputedStats,
  ElementType,
  RelicId,
  WeaponSlot,
} from '../systems/stats';
import { drawFestiveLightsGarland, drawGildedFrame, drawSnowCapStrip } from './christmasTheme';
import {
  drawElementIcon,
  drawOrbCoinIcon,
  drawStatIcon,
  drawWeaponIcon,
} from './rpgIcons';
import type { RpgStatIconKind } from './rpgIcons';

export type BuildMenuTab = 'branches' | 'weapons' | 'relics' | 'elements';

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
  | { kind: 'relic_page'; delta: -1 | 1; x: number; y: number; w: number; h: number }
  | { kind: 'item'; index: number; x: number; y: number; w: number; h: number };

type StatusTone = 'neutral' | 'ok' | 'error';

const RELICS_PER_PAGE = 6;

const TAB_ORDER: readonly BuildMenuTab[] = ['branches', 'weapons', 'relics', 'elements'];

const TAB_LABELS: Record<BuildMenuTab, string> = {
  branches: 'Ramas A',
  weapons: 'Armas',
  relics: 'Reliquias',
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
  public relicPage = 0;
  public statusMessage = '';

  private statusTone: StatusTone = 'neutral';
  private hitRects: HitRect[] = [];

  public reset(): void {
    this.activeTab = 'branches';
    this.selectedIndex = 0;
    this.selectedWeapon = 'blade';
    this.relicPage = 0;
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
          const unlocked = build.getUnlockedWeapons();
          if (unlocked.length > 0) {
            const curIdx = unlocked.indexOf(this.selectedWeapon);
            this.selectedWeapon = unlocked[(curIdx + 1) % unlocked.length] ?? 'blade';
          } else {
            this.selectedWeapon = 'blade';
          }
          this.setStatus(
            `Arma seleccionada: ${WEAPON_CATALOG[this.selectedWeapon].name}`,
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
            this.relicPage = 0;
            this.setStatus('', 'neutral');
            return { changed: true, close: false, hpDelta: 0, sound: 'switch' };
          }
          return { changed: false, close: false, hpDelta: 0 };

        case 'relic_page': {
          const totalPages = Math.max(1, Math.ceil(RELIC_ORDER.length / RELICS_PER_PAGE));
          const nextPage = Math.max(0, Math.min(totalPages - 1, this.relicPage + rect.delta));
          if (nextPage !== this.relicPage) {
            this.relicPage = nextPage;
            this.selectedIndex = nextPage * RELICS_PER_PAGE;
            return { changed: true, close: false, hpDelta: 0, sound: 'switch' };
          }
          return { changed: false, close: false, hpDelta: 0 };
        }

        case 'weapon':
          if (build.isWeaponUnlocked(rect.weapon) && this.selectedWeapon !== rect.weapon) {
            this.selectedWeapon = rect.weapon;
            this.setStatus(
              `Arma seleccionada: ${WEAPON_CATALOG[rect.weapon].name}`,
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
      'rgba(10, 20, 32, 0.96)',
      'rgba(248, 113, 113, 0.44)',
      1.5,
    );

    drawGildedFrame(ctx, panelX, panelY, panelW, panelH, 'ingame');

    drawSnowCapStrip(ctx, panelX + 12, panelY, panelW - 24, 5, 5);
    drawFestiveLightsGarland(
      ctx,
      panelX + 28,
      panelY + 3,
      panelX + panelW - 28,
      panelY + 3,
      Math.max(10, Math.floor(panelW / 62)),
      0,
      { sag: 2, bulbRadius: 2.2, drawCord: false },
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
    const orbsText = `ORBES: ${build.orbs}`;
    const orbsW = Math.max(126, orbsText.length * 8.4 + 34);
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
    drawOrbCoinIcon(ctx, orbsX + 16, orbsY + orbsH / 2, 14);
    ctx.textAlign = 'left';
    ctx.font = `700 12px ${FONT_FAMILY}`;
    ctx.fillStyle = '#fde68a';
    ctx.fillText(orbsText, orbsX + 28, orbsY + orbsH / 2);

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

    if (comboCount >= 4 && stats.hasPactoCarmesi) {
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
    drawStatIcon(ctx, innerX + 10, curY + 9, 11, 'hp');
    ctx.textAlign = 'center';
    ctx.font = `700 10.5px ${FONT_FAMILY}`;
    ctx.fillStyle = '#fff1f2';
    ctx.fillText(`HP: ${clampedHp} / ${stats.maxHp}`, innerX + innerW / 2 + 4, curY + 9.5);
    curY += 28;

    // Stat rows (8 live rows covering all required metrics)
    const rows: Array<{
      icon: RpgStatIconKind;
      label: string;
      value: string;
      maxed?: boolean;
      color?: string;
    }> = [
      {
        icon: 'pwr',
        label: 'ATQ Melee',
        value: `${formatPercentDelta(stats.meleeDamageMult)} (${stats.meleeDamageMult.toFixed(2)}×)`,
        color: '#fbbf24',
      },
      {
        icon: 'pwr',
        label: 'ATQ Disparo/Elem',
        value: `${formatPercentDelta(stats.rangedDamageMult)} (${stats.rangedDamageMult.toFixed(2)}×)`,
        color: '#38bdf8',
      },
      {
        icon: 'crit',
        label: 'Prob. Crítica',
        value: formatPct(stats.critChance),
        maxed: stats.critChance >= STAT_CAPS.critChanceMax,
        color: '#f43f5e',
      },
      {
        icon: 'crit',
        label: 'Daño Crítico',
        value: `${stats.critMult.toFixed(2)}×`,
        maxed: stats.critMult >= STAT_CAPS.critMultMax,
        color: '#fb923c',
      },
      {
        icon: 'hp',
        label: 'HP Máx',
        value: `${stats.maxHp}`,
        color: '#fb7185',
      },
      {
        icon: 'energy',
        label: 'Energía',
        value: `${stats.maxEnergy} (+${stats.energyRegen}/s)`,
        color: '#38bdf8',
      },
      {
        icon: 'mov',
        label: 'Velocidad',
        value: `${Math.round(stats.moveSpeed)}`,
        maxed: stats.moveSpeed >= STAT_CAPS.moveSpeedMax,
        color: '#a3e635',
      },
      {
        icon: 'cd',
        label: 'Dash CD',
        value: `${stats.dashCooldown.toFixed(2)}s`,
        maxed: stats.dashCooldown <= STAT_CAPS.dashCooldownMin,
        color: '#cbd5e1',
      },
    ];

    const rowH = 23;
    for (let i = 0; i < rows.length; i += 1) {
      const row = rows[i];
      if (i % 2 === 0) {
        fillRoundedRect(ctx, innerX - 4, curY - 2, innerW + 8, rowH - 2, 5, 'rgba(30, 41, 59, 0.36)');
      }

      drawStatIcon(ctx, innerX + 6, curY + 9, 12, row.icon);

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `500 10.5px ${FONT_FAMILY}`;
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(row.label, innerX + 17, curY + 9);

      ctx.textAlign = 'right';
      ctx.font = `700 10.5px ${FONT_FAMILY}`;
      const valueText = row.maxed ? `${row.value} (MAX)` : row.value;
      ctx.fillStyle = row.maxed ? '#fde047' : row.color ?? '#f8fafc';
      ctx.fillText(valueText, innerX + innerW - 2, curY + 9);

      curY += rowH;
    }

    // Active elemental infusions section
    curY += 4;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(innerX, curY);
    ctx.lineTo(innerX + innerW, curY);
    ctx.stroke();
    curY += 10;

    ctx.textAlign = 'left';
    ctx.font = `700 10px ${FONT_FAMILY}`;
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('INFUSIONES ACTIVAS', innerX, curY);
    curY += 15;

    const unlockedWeapons = build.getUnlockedWeapons();
    const weaponRowStep = unlockedWeapons.length > 2 ? 16 : 20;
    for (let i = 0; i < unlockedWeapons.length; i += 1) {
      const wId = unlockedWeapons[i];
      const elem = build.getWeaponElement(wId);
      const elemMeta = ELEMENT_CATALOG[elem];
      this.renderWeaponDotRow(
        ctx,
        innerX,
        curY,
        innerW,
        WEAPON_CATALOG[wId].shortName,
        elem,
        elemMeta.name,
        elemMeta.color,
      );
      curY += weaponRowStep;
    }
    curY += 4;

    // Relic slots summary
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.beginPath();
    ctx.moveTo(innerX, curY);
    ctx.lineTo(innerX + innerW, curY);
    ctx.stroke();
    curY += 15;

    ctx.textAlign = 'left';
    ctx.font = `700 10.5px ${FONT_FAMILY}`;
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(`Reliquias: ${build.equippedRelics.length}/${RELIC_ORDER.length}`, innerX, curY);

    // 5 rarity color pips with collected counts in RARITY_DISPLAY_ORDER
    const pipSize = 8;
    const countGap = 2;
    const groupGap = 5;
    const groupW = 20;
    const totalPipW =
      RARITY_DISPLAY_ORDER.length * groupW + (RARITY_DISPLAY_ORDER.length - 1) * groupGap;
    const pipStartX = innerX + innerW - totalPipW;
    for (let i = 0; i < RARITY_DISPLAY_ORDER.length; i += 1) {
      const rarity = RARITY_DISPLAY_ORDER[i];
      const rarityMeta = RARITY_CATALOG[rarity];
      let rarityCount = 0;
      for (const id of build.equippedRelics) {
        if (RELIC_CATALOG[id].rarity === rarity) {
          rarityCount += 1;
        }
      }
      const gx = pipStartX + i * (groupW + groupGap);
      const pipY = curY - pipSize / 2;
      ctx.save();
      ctx.globalAlpha = rarityCount > 0 ? 1 : 0.35;
      fillRoundedRect(
        ctx,
        gx,
        pipY,
        pipSize,
        pipSize,
        2,
        rarityMeta.color,
        rarityCount > 0 ? 'rgba(255, 255, 255, 0.45)' : rarityMeta.color,
      );
      ctx.restore();

      ctx.textAlign = 'left';
      ctx.font = `700 9.5px ${FONT_FAMILY}`;
      ctx.fillStyle = rarityCount > 0 ? rarityMeta.color : '#64748b';
      ctx.fillText(`${rarityCount}`, gx + pipSize + countGap, curY + 0.5);
    }

    // Brief equipped relic names
    if (build.equippedRelics.length > 0 && curY + 16 < y + h - 8) {
      curY += 16;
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
    element: ElementType,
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
    drawElementIcon(ctx, x + w - textW - 10, y, 12, element);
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
        isActive ? 'rgba(22, 163, 74, 0.24)' : 'rgba(15, 23, 42, 0.72)',
        isActive ? 'rgba(250, 204, 21, 0.78)' : 'rgba(148, 163, 184, 0.20)',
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
      case 'weapons':
        this.renderWeaponsTab(ctx, x, contentY, w, contentH, build);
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

  private renderWeaponsTab(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    build: PlayerBuild,
  ): void {
    const gap = 8;
    const cardH = Math.min(82, Math.floor((h - gap * (WEAPON_ORDER.length - 1)) / WEAPON_ORDER.length));

    for (let i = 0; i < WEAPON_ORDER.length; i += 1) {
      const weaponId = WEAPON_ORDER[i];
      const meta = WEAPON_CATALOG[weaponId];
      const unlocked = build.isWeaponUnlocked(weaponId);
      const canAfford = !unlocked && build.orbs >= meta.cost;
      const isSelected = this.selectedIndex === i;

      const cy = y + i * (cardH + gap);
      fillRoundedRect(
        ctx,
        x,
        cy,
        w,
        cardH,
        10,
        isSelected
          ? 'rgba(30, 41, 59, 0.96)'
          : unlocked
            ? 'rgba(22, 34, 52, 0.88)'
            : 'rgba(15, 23, 42, 0.80)',
        isSelected
          ? meta.color
          : unlocked
            ? 'rgba(74, 222, 128, 0.45)'
            : 'rgba(148, 163, 184, 0.22)',
        isSelected ? 1.8 : 1,
      );

      // Left accent stripe
      fillRoundedRect(ctx, x + 1, cy + 1, 6, cardH - 2, 4, meta.color);

      // Weapon icon medallion
      const iconCx = x + 36;
      const iconCy = cy + cardH / 2;
      ctx.beginPath();
      ctx.arc(iconCx, iconCy, 19, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(10, 15, 28, 0.92)';
      ctx.fill();
      ctx.strokeStyle = isSelected || unlocked ? meta.color : 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      drawWeaponIcon(ctx, iconCx, iconCy, 24, weaponId);

      // Weapon name
      const textX = x + 66;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `700 14px ${FONT_FAMILY}`;
      ctx.fillStyle = meta.color;
      ctx.fillText(meta.name, textX, cy + 20);

      // Primary attack summary
      ctx.font = `500 11px ${FONT_FAMILY}`;
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(meta.summary, textX, cy + 41);

      // Charged attack summary
      ctx.font = `600 10.5px ${FONT_FAMILY}`;
      ctx.fillStyle = '#fde68a';
      ctx.fillText(meta.chargedSummary, textX, cy + 60);

      // Cost / ADQUIRIDA pill
      const pillW = 108;
      const pillH = 28;
      const pillX = x + w - 14 - pillW;
      const pillY = cy + Math.floor((cardH - pillH) / 2);

      const pillLabel = unlocked ? 'ADQUIRIDA' : `✦ ${meta.cost} orbes`;
      const pillFill = unlocked
        ? 'rgba(34, 197, 94, 0.24)'
        : canAfford
          ? 'rgba(34, 197, 94, 0.18)'
          : 'rgba(244, 63, 94, 0.14)';
      const pillStroke = unlocked
        ? 'rgba(74, 222, 128, 0.78)'
        : canAfford
          ? 'rgba(74, 222, 128, 0.65)'
          : 'rgba(251, 113, 133, 0.45)';
      const pillText = unlocked ? '#bbf7d0' : canAfford ? '#86efac' : '#fda4af';

      fillRoundedRect(ctx, pillX, pillY, pillW, pillH, 7, pillFill, pillStroke);
      ctx.textAlign = 'center';
      ctx.font = `700 11px ${FONT_FAMILY}`;
      ctx.fillStyle = pillText;
      ctx.fillText(pillLabel, pillX + pillW / 2, pillY + pillH / 2);

      this.hitRects.push({ kind: 'item', index: i, x, y: cy, w, h: cardH });
    }
  }

  private getSortedRelics(build: PlayerBuild): RelicId[] {
    return [...RELIC_ORDER].sort((a, b) => {
      const aUnlocked = build.unlockedRelics.has(a) ? 0 : 1;
      const bUnlocked = build.unlockedRelics.has(b) ? 0 : 1;
      if (aUnlocked !== bUnlocked) {
        return aUnlocked - bUnlocked;
      }
      const aRank = RARITY_DISPLAY_ORDER.indexOf(RELIC_CATALOG[a].rarity);
      const bRank = RARITY_DISPLAY_ORDER.indexOf(RELIC_CATALOG[b].rarity);
      if (aRank !== bRank) {
        return aRank - bRank;
      }
      return RELIC_ORDER.indexOf(a) - RELIC_ORDER.indexOf(b);
    });
  }

  private renderRelicsTab(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    build: PlayerBuild,
  ): void {
    const sorted = this.getSortedRelics(build);
    const totalPages = Math.max(1, Math.ceil(sorted.length / RELICS_PER_PAGE));
    this.relicPage = Math.max(0, Math.min(totalPages - 1, this.relicPage));

    const headerStripH = 26;
    const stripGap = 6;
    fillRoundedRect(
      ctx,
      x,
      y,
      w,
      headerStripH,
      7,
      'rgba(15, 23, 42, 0.78)',
      'rgba(148, 163, 184, 0.20)',
    );

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `700 10.5px ${FONT_FAMILY}`;
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(
      `Colección: ${build.unlockedRelics.size}/${RELIC_ORDER.length} (todas pasivas activas)`,
      x + 10,
      y + headerStripH / 2,
    );

    // Pagination controls on right
    const btnW = 24;
    const btnH = 20;
    const btnY = y + Math.floor((headerStripH - btnH) / 2);
    const nextX = x + w - 6 - btnW;
    const pageLabelW = 62;
    const pageLabelX = nextX - pageLabelW;
    const prevX = pageLabelX - btnW;
    const canPrev = this.relicPage > 0;
    const canNext = this.relicPage < totalPages - 1;

    fillRoundedRect(
      ctx,
      prevX,
      btnY,
      btnW,
      btnH,
      5,
      canPrev ? 'rgba(56, 189, 248, 0.18)' : 'rgba(30, 41, 59, 0.55)',
      canPrev ? 'rgba(56, 189, 248, 0.58)' : 'rgba(100, 116, 139, 0.28)',
    );
    ctx.textAlign = 'center';
    ctx.font = `700 10px ${FONT_FAMILY}`;
    ctx.fillStyle = canPrev ? '#bae6fd' : '#64748b';
    ctx.fillText('◀', prevX + btnW / 2, btnY + btnH / 2);
    this.hitRects.push({ kind: 'relic_page', delta: -1, x: prevX, y: btnY, w: btnW, h: btnH });

    ctx.textAlign = 'center';
    ctx.font = `700 10px ${FONT_FAMILY}`;
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(`Pág. ${this.relicPage + 1}/${totalPages}`, pageLabelX + pageLabelW / 2, y + headerStripH / 2);

    fillRoundedRect(
      ctx,
      nextX,
      btnY,
      btnW,
      btnH,
      5,
      canNext ? 'rgba(56, 189, 248, 0.18)' : 'rgba(30, 41, 59, 0.55)',
      canNext ? 'rgba(56, 189, 248, 0.58)' : 'rgba(100, 116, 139, 0.28)',
    );
    ctx.textAlign = 'center';
    ctx.font = `700 10px ${FONT_FAMILY}`;
    ctx.fillStyle = canNext ? '#bae6fd' : '#64748b';
    ctx.fillText('▶', nextX + btnW / 2, btnY + btnH / 2);
    this.hitRects.push({ kind: 'relic_page', delta: 1, x: nextX, y: btnY, w: btnW, h: btnH });

    const listY = y + headerStripH + stripGap;
    const listH = Math.max(60, h - headerStripH - stripGap);
    const gap = 5;
    const cardH = Math.min(48, Math.floor((listH - gap * (RELICS_PER_PAGE - 1)) / RELICS_PER_PAGE));
    const pageStart = this.relicPage * RELICS_PER_PAGE;
    const pageEnd = Math.min(sorted.length, pageStart + RELICS_PER_PAGE);

    for (let globalIdx = pageStart; globalIdx < pageEnd; globalIdx += 1) {
      const slot = globalIdx - pageStart;
      const id = sorted[globalIdx];
      const meta = RELIC_CATALOG[id];
      const rarityMeta = RARITY_CATALOG[meta.rarity];
      const unlocked = build.unlockedRelics.has(id);
      const isSelected = this.selectedIndex === globalIdx;

      const cy = listY + slot * (cardH + gap);
      fillRoundedRect(
        ctx,
        x,
        cy,
        w,
        cardH,
        8,
        isSelected
          ? unlocked
            ? 'rgba(30, 41, 59, 0.96)'
            : 'rgba(22, 30, 44, 0.90)'
          : unlocked
            ? rarityMeta.bg
            : 'rgba(12, 18, 32, 0.62)',
        isSelected
          ? rarityMeta.color
          : unlocked
            ? rarityMeta.border
            : 'rgba(148, 163, 184, 0.14)',
        isSelected ? 1.6 : 1,
      );

      // Left rarity accent bar (dimmed when locked)
      ctx.save();
      ctx.globalAlpha = unlocked ? 1 : 0.35;
      fillRoundedRect(ctx, x + 1, cy + 1, 5, cardH - 2, 3, rarityMeta.color);
      ctx.restore();

      // Right status badge geometry
      const pillW = 74;
      const pillH = 22;
      const pillX = x + w - 10 - pillW;
      const pillY = cy + Math.floor((cardH - pillH) / 2);

      // Top line: Name + compact rarity pill + [TAG]
      const topY = cy + Math.round(cardH * 0.33);
      const bottomY = cy + Math.round(cardH * 0.72);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `700 11.5px ${FONT_FAMILY}`;
      ctx.fillStyle = unlocked ? '#f8fafc' : '#94a3b8';
      ctx.fillText(meta.name, x + 14, topY);

      const nameW = ctx.measureText(meta.name).width;
      const rarityLabel = rarityMeta.label.toUpperCase();
      ctx.font = `700 8px ${FONT_FAMILY}`;
      const rarityPillW = Math.ceil(ctx.measureText(rarityLabel).width + 10);
      const rarityPillH = 14;
      const rarityPillX = x + 22 + nameW;
      const rarityPillY = topY - rarityPillH / 2;

      if (rarityPillX + rarityPillW <= pillX - 6) {
        ctx.save();
        ctx.globalAlpha = unlocked ? 1 : 0.55;
        fillRoundedRect(
          ctx,
          rarityPillX,
          rarityPillY,
          rarityPillW,
          rarityPillH,
          4,
          rarityMeta.bg,
          rarityMeta.color,
        );
        ctx.textAlign = 'center';
        ctx.fillStyle = rarityMeta.color;
        ctx.fillText(rarityLabel, rarityPillX + rarityPillW / 2, topY + 0.5);
        ctx.restore();
      }

      const tagX = rarityPillX + rarityPillW + 7;
      const tagText = `[${meta.tag}]`;
      ctx.textAlign = 'left';
      ctx.font = `700 8.5px ${FONT_FAMILY}`;
      const tagW = ctx.measureText(tagText).width;
      if (tagX + tagW <= pillX - 6) {
        ctx.fillStyle = unlocked ? rarityMeta.color : 'rgba(148, 163, 184, 0.72)';
        ctx.fillText(tagText, tagX, topY);
      }

      // Bottom line: clean summary
      ctx.font = `500 9.5px ${FONT_FAMILY}`;
      ctx.fillStyle = unlocked ? '#cbd5e1' : '#64748b';
      ctx.fillText(meta.summary, x + 14, bottomY);

      // Right badge: ACTIVA (unlocked) / COFRE (locked)
      const label = unlocked ? 'ACTIVA' : 'COFRE';
      const fill = unlocked ? 'rgba(34, 197, 94, 0.22)' : 'rgba(30, 41, 59, 0.72)';
      const stroke = unlocked ? rarityMeta.color : 'rgba(100, 116, 139, 0.45)';
      const textColor = unlocked ? '#bbf7d0' : '#94a3b8';

      fillRoundedRect(ctx, pillX, pillY, pillW, pillH, 6, fill, stroke);
      ctx.textAlign = 'center';
      ctx.font = `700 10px ${FONT_FAMILY}`;
      ctx.fillStyle = textColor;
      ctx.fillText(label, pillX + pillW / 2, pillY + pillH / 2);

      this.hitRects.push({ kind: 'item', index: globalIdx, x, y: cy, w, h: cardH });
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
    const unlockedWeapons = build.getUnlockedWeapons();
    if (!build.isWeaponUnlocked(this.selectedWeapon)) {
      this.selectedWeapon = unlockedWeapons[0] ?? 'blade';
    }

    // Weapon selector header (compact pills for up to 4 unlocked weapons)
    const barH = 32;
    const hintReserveW = unlockedWeapons.length >= 4 ? 42 : 96;
    const pillGap = 6;
    const availableW = Math.max(120, w - hintReserveW);
    const pillCount = Math.max(1, unlockedWeapons.length);
    const pillW = Math.min(
      148,
      Math.floor((availableW - pillGap * (pillCount - 1)) / pillCount),
    );

    for (let i = 0; i < unlockedWeapons.length; i += 1) {
      const wId = unlockedWeapons[i];
      const wMeta = WEAPON_CATALOG[wId];
      const wElem = build.getWeaponElement(wId);
      const isSelected = this.selectedWeapon === wId;
      const px = x + i * (pillW + pillGap);

      fillRoundedRect(
        ctx,
        px,
        y,
        pillW,
        barH,
        7,
        isSelected ? 'rgba(56, 189, 248, 0.20)' : 'rgba(15, 23, 42, 0.76)',
        isSelected ? wMeta.color : 'rgba(148, 163, 184, 0.22)',
        isSelected ? 1.5 : 1,
      );

      drawWeaponIcon(ctx, px + 14, y + barH / 2, 15, wId);

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `700 ${pillW < 112 ? 10 : 11}px ${FONT_FAMILY}`;
      ctx.fillStyle = isSelected ? '#f8fafc' : '#94a3b8';
      const pillText =
        pillW >= 132
          ? `${wMeta.shortName} · ${ELEMENT_CATALOG[wElem].name}`
          : wMeta.shortName;
      ctx.fillText(pillText, px + 26, y + barH / 2);

      if (pillW < 132) {
        drawElementIcon(ctx, px + pillW - 12, y + barH / 2, 12, wElem);
      }

      this.hitRects.push({ kind: 'weapon', weapon: wId, x: px, y, w: pillW, h: barH });
    }

    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.font = `500 10.5px ${FONT_FAMILY}`;
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(unlockedWeapons.length >= 4 ? '[Q]' : '[Q] Arma', x + w - 2, y + barH / 2);

    // 5 element cards
    const listY = y + barH + 10;
    const listH = h - barH - 10;
    const gap = 6;
    const cardH = Math.min(54, Math.floor((listH - gap * (ELEMENT_ORDER.length - 1)) / ELEMENT_ORDER.length));

    const activeElement = build.getWeaponElement(this.selectedWeapon);

    for (let i = 0; i < ELEMENT_ORDER.length; i += 1) {
      const id = ELEMENT_ORDER[i];
      const meta = ELEMENT_CATALOG[id];
      const unlocked = build.unlockedElements.has(id);
      const isEquipped = activeElement === id;
      const otherWeapons =
        id === 'none'
          ? []
          : unlockedWeapons.filter(
              (wId) => wId !== this.selectedWeapon && build.getWeaponElement(wId) === id,
            );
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

      // Element RPG medallion + crisp icon
      ctx.beginPath();
      ctx.arc(x + 24, cy + cardH / 2, 13, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(10, 15, 28, 0.92)';
      ctx.fill();
      ctx.strokeStyle = isEquipped || isSelected ? meta.color : 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1.25;
      ctx.stroke();
      drawElementIcon(ctx, x + 24, cy + cardH / 2, 18, id);

      // Title
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `700 13.5px ${FONT_FAMILY}`;
      ctx.fillStyle = meta.color;
      ctx.fillText(meta.name, x + 44, cy + 19);

      if (otherWeapons.length > 0) {
        const nameW = ctx.measureText(meta.name).width;
        ctx.font = `600 10px ${FONT_FAMILY}`;
        ctx.fillStyle = '#94a3b8';
        const labels = otherWeapons.map((wId) => WEAPON_CATALOG[wId].shortName).join(', ');
        ctx.fillText(`(En ${labels})`, x + 52 + nameW, cy + 19);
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
      case 'weapons':
        return WEAPON_ORDER.length;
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
    this.relicPage = 0;
    this.setStatus('', 'neutral');
  }

  private moveSelection(dir: -1 | 1): void {
    const count = this.getItemCount();
    this.selectedIndex = (this.selectedIndex + dir + count) % count;
    if (this.activeTab === 'relics') {
      this.relicPage = Math.floor(this.selectedIndex / RELICS_PER_PAGE);
    }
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

      case 'weapons': {
        const weaponId: WeaponSlot = WEAPON_ORDER[this.selectedIndex] ?? WEAPON_ORDER[0];
        const meta = WEAPON_CATALOG[weaponId];
        if (build.isWeaponUnlocked(weaponId)) {
          this.setStatus(`${meta.name} ya está adquirida`, 'neutral');
          return { changed: false, close: false, hpDelta: 0, sound: 'switch' };
        }
        const result = build.buyWeapon(weaponId);
        if (!result.ok) {
          this.setStatus(result.reason ?? 'Orbes insuficientes', 'error');
          return { changed: false, close: false, hpDelta: 0, sound: 'error' };
        }
        this.setStatus(`${meta.name} adquirida`, 'ok');
        return { changed: true, close: false, hpDelta: 0, sound: 'upgrade' };
      }

      case 'relics': {
        const sorted = this.getSortedRelics(build);
        const relicId: RelicId = sorted[this.selectedIndex] ?? sorted[0];
        const result = build.toggleRelic(relicId);
        if (build.unlockedRelics.has(relicId)) {
          this.setStatus('Reliquia activa permanentemente', 'neutral');
          return { changed: false, close: false, hpDelta: 0, sound: 'switch' };
        }
        this.setStatus(
          result.reason ?? 'Se obtiene en Cofres de Reliquia al despejar arenas',
          'error',
        );
        return { changed: false, close: false, hpDelta: 0, sound: 'error' };
      }

      case 'elements': {
        if (!build.isWeaponUnlocked(this.selectedWeapon)) {
          this.selectedWeapon = 'blade';
        }
        const element: ElementType = ELEMENT_ORDER[this.selectedIndex] ?? ELEMENT_ORDER[0];
        const result = build.selectWeaponElement(this.selectedWeapon, element);
        const meta = ELEMENT_CATALOG[element];
        const weaponName = WEAPON_CATALOG[this.selectedWeapon].name;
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
