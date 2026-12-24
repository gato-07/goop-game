export type TitleScreenView = 'main' | 'settings';
export type TitleMenuAction = 'none' | 'start' | 'open_settings' | 'back';

export interface TitleMenuActionResult {
  action: TitleMenuAction;
  sound?: 'confirm' | 'switch';
}

export type TitleButtonId = 'start' | 'settings' | 'back';

export interface TitleHitRect {
  id: TitleButtonId;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface SettingsPanelLayout {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface DecorativeParticle {
  baseX: number;
  baseY: number;
  radius: number;
  speedY: number;
  driftAmp: number;
  driftFreq: number;
  phase: number;
  color: string;
  alpha: number;
}

const DEFAULT_VIEW_W = 960;
const DEFAULT_VIEW_H = 540;
const FONT_FAMILY = '"Inter", "Segoe UI", system-ui, sans-serif';

const PARTICLES: readonly DecorativeParticle[] = Array.from({ length: 22 }, (_, i) => {
  const s = (i * 0.61803398875) % 1;
  const t = ((i + 5) * 0.38196601125) % 1;
  const warm = i % 3 !== 0;
  return {
    baseX: 0.05 + s * 0.9,
    baseY: t,
    radius: 1.5 + (i % 4) * 0.95,
    speedY: 0.012 + (i % 5) * 0.0045,
    driftAmp: 10 + (i % 4) * 7,
    driftFreq: 0.45 + (i % 3) * 0.25,
    phase: i * 1.17,
    color: warm ? '#fbbf24' : '#38bdf8',
    alpha: 0.16 + (i % 4) * 0.07,
  };
});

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

function containsPoint(rect: TitleHitRect, x: number, y: number): boolean {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

function getSettingsPanelLayout(viewW: number, viewH: number): SettingsPanelLayout {
  const w = Math.min(460, Math.max(260, viewW - 40));
  const h = Math.min(288, Math.max(210, viewH - 120));
  const x = Math.floor((viewW - w) / 2);
  const y = Math.floor(Math.max(24, Math.min((viewH - h) / 2 + 18, viewH - h - 24)));
  return { x, y, w, h };
}

export function getTitleHitRects(
  view: TitleScreenView,
  viewW: number,
  viewH: number,
): TitleHitRect[] {
  if (view === 'settings') {
    const panel = getSettingsPanelLayout(viewW, viewH);
    const btnW = Math.min(240, Math.max(160, panel.w - 56));
    const btnH = viewH < 400 ? 42 : 48;
    const btnX = Math.floor((viewW - btnW) / 2);
    const btnY = Math.floor(panel.y + panel.h - btnH - 40);
    return [{ id: 'back', x: btnX, y: btnY, w: btnW, h: btnH }];
  }

  const btnW = Math.min(320, Math.max(200, viewW - 48));
  const btnH = viewH < 400 ? 48 : 56;
  const gap = viewH < 400 ? 12 : 16;
  const groupH = btnH * 2 + gap;
  const btnX = Math.floor((viewW - btnW) / 2);
  const startY = Math.round(
    Math.max(viewH * 0.42, Math.min(viewH * 0.49, viewH - groupH - 76)),
  );
  const settingsY = startY + btnH + gap;

  return [
    { id: 'start', x: btnX, y: startY, w: btnW, h: btnH },
    { id: 'settings', x: btnX, y: settingsY, w: btnW, h: btnH },
  ];
}

export class TitleMenuController {
  public view: TitleScreenView = 'main';
  public selectedIndex = 0;
  public hoveredButtonId: TitleButtonId | null = null;

  private lastViewW = DEFAULT_VIEW_W;
  private lastViewH = DEFAULT_VIEW_H;

  public reset(): void {
    this.view = 'main';
    this.selectedIndex = 0;
    this.hoveredButtonId = null;
  }

  public updateHover(x: number, y: number, viewW?: number, viewH?: number): boolean {
    const w = viewW ?? this.lastViewW;
    const h = viewH ?? this.lastViewH;
    const rects = getTitleHitRects(this.view, w, h);

    for (let i = 0; i < rects.length; i += 1) {
      const rect = rects[i];
      if (containsPoint(rect, x, y)) {
        this.hoveredButtonId = rect.id;
        if (this.view === 'main') {
          if (rect.id === 'start') {
            this.selectedIndex = 0;
          } else if (rect.id === 'settings') {
            this.selectedIndex = 1;
          }
        }
        return true;
      }
    }

    this.hoveredButtonId = null;
    return false;
  }

  public handleClick(
    x: number,
    y: number,
    viewW?: number,
    viewH?: number,
  ): TitleMenuActionResult {
    const w = viewW ?? this.lastViewW;
    const h = viewH ?? this.lastViewH;
    const rects = getTitleHitRects(this.view, w, h);

    for (let i = 0; i < rects.length; i += 1) {
      const rect = rects[i];
      if (!containsPoint(rect, x, y)) {
        continue;
      }

      if (this.view === 'main') {
        if (rect.id === 'start') {
          this.selectedIndex = 0;
          return { action: 'start', sound: 'confirm' };
        }
        if (rect.id === 'settings') {
          this.view = 'settings';
          this.hoveredButtonId = null;
          return { action: 'open_settings', sound: 'switch' };
        }
      } else if (rect.id === 'back') {
        this.view = 'main';
        this.selectedIndex = 1;
        this.hoveredButtonId = null;
        return { action: 'back', sound: 'switch' };
      }
    }

    return { action: 'none' };
  }

  public handleKey(code: string): TitleMenuActionResult {
    if (this.view === 'main') {
      switch (code) {
        case 'ArrowUp':
        case 'KeyW':
        case 'ArrowDown':
        case 'KeyS':
        case 'Tab':
          this.selectedIndex = this.selectedIndex === 0 ? 1 : 0;
          return { action: 'none', sound: 'switch' };

        case 'Enter':
        case 'Space':
          if (this.selectedIndex === 0) {
            return { action: 'start', sound: 'confirm' };
          }
          this.view = 'settings';
          this.hoveredButtonId = null;
          return { action: 'open_settings', sound: 'switch' };

        default:
          return { action: 'none' };
      }
    }

    switch (code) {
      case 'Escape':
      case 'Backspace':
      case 'Enter':
      case 'Space':
        this.view = 'main';
        this.selectedIndex = 1;
        this.hoveredButtonId = null;
        return { action: 'back', sound: 'switch' };

      default:
        return { action: 'none' };
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    worldTime: number,
  ): void {
    this.lastViewW = viewW;
    this.lastViewH = viewH;

    const rects = getTitleHitRects(this.view, viewW, viewH);

    ctx.save();
    this.renderAtmosphere(ctx, viewW, viewH, worldTime);

    if (this.view === 'main') {
      this.renderMainView(ctx, viewW, viewH, worldTime, rects);
    } else {
      this.renderSettingsView(ctx, viewW, viewH, worldTime, rects);
    }

    ctx.restore();
  }

  private renderAtmosphere(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    worldTime: number,
  ): void {
    // Translucent dark slate veil over the live animated arena
    const bgGrad = ctx.createLinearGradient(0, 0, 0, viewH);
    bgGrad.addColorStop(0, 'rgba(6, 10, 22, 0.78)');
    bgGrad.addColorStop(0.48, 'rgba(9, 14, 28, 0.62)');
    bgGrad.addColorStop(1, 'rgba(5, 8, 18, 0.86)');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, viewW, viewH);

    // Subtle warm amber radial glow behind the logo/center
    const pulse = 0.92 + Math.sin(worldTime * 1.4) * 0.08;
    const glowRadius = Math.max(viewW, viewH) * 0.44 * pulse;
    const centerGlow = ctx.createRadialGradient(
      viewW * 0.5,
      viewH * 0.34,
      0,
      viewW * 0.5,
      viewH * 0.34,
      glowRadius,
    );
    centerGlow.addColorStop(0, 'rgba(245, 158, 11, 0.22)');
    centerGlow.addColorStop(0.45, 'rgba(217, 119, 6, 0.09)');
    centerGlow.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = centerGlow;
    ctx.fillRect(0, 0, viewW, viewH);

    // Faint drifting amber and cyan particles
    for (let i = 0; i < PARTICLES.length; i += 1) {
      const p = PARTICLES[i];
      const yNorm = (p.baseY - worldTime * p.speedY) % 1;
      const wrappedY = yNorm < 0 ? yNorm + 1 : yNorm;
      const px = p.baseX * viewW + Math.sin(worldTime * p.driftFreq + p.phase) * p.driftAmp;
      const py = wrappedY * viewH;
      const twinkle = 0.65 + 0.35 * Math.sin(worldTime * 2.1 + p.phase * 1.7);

      ctx.save();
      ctx.globalAlpha = p.alpha * twinkle;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(px, py, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private renderLogo(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    logoY: number,
    fontSize: number,
    worldTime: number,
    showSubtitle: boolean,
  ): void {
    const floatOffset = Math.sin(worldTime * 1.8) * 3;
    const centerX = viewW / 2;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Warm outer halo behind GOOP wordmark
    ctx.font = `900 ${fontSize}px ${FONT_FAMILY}`;
    ctx.shadowColor = 'rgba(245, 158, 11, 0.52)';
    ctx.shadowBlur = 26;

    const logoGrad = ctx.createLinearGradient(0, logoY - fontSize * 0.5, 0, logoY + fontSize * 0.5);
    logoGrad.addColorStop(0, '#fef3c7');
    logoGrad.addColorStop(0.55, '#fbbf24');
    logoGrad.addColorStop(1, '#d97706');
    ctx.fillStyle = logoGrad;
    ctx.fillText('GOOP', centerX, logoY + floatOffset);

    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';

    if (showSubtitle) {
      const ruleHalfW = Math.min(130, viewW * 0.22);
      const ruleY = logoY + fontSize * 0.56 + floatOffset * 0.4;
      const ruleGrad = ctx.createLinearGradient(centerX - ruleHalfW, ruleY, centerX + ruleHalfW, ruleY);
      ruleGrad.addColorStop(0, 'rgba(251, 191, 36, 0)');
      ruleGrad.addColorStop(0.5, 'rgba(251, 191, 36, 0.65)');
      ruleGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = ruleGrad;
      ctx.fillRect(centerX - ruleHalfW, ruleY, ruleHalfW * 2, 1.5);

      ctx.font = `500 ${viewW < 520 ? 12 : 14}px ${FONT_FAMILY}`;
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(
        'Acción Cenital · Sobrevive a las oleadas del Gloom',
        centerX,
        ruleY + 20,
      );
    }

    ctx.restore();
  }

  private renderMainView(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    worldTime: number,
    rects: TitleHitRect[],
  ): void {
    const startRect = rects[0];
    const settingsRect = rects[1];
    const logoSize = viewH < 420 ? 52 : Math.min(78, Math.max(56, Math.round(viewH * 0.145)));
    const logoY = Math.max(54, startRect.y - (viewH < 420 ? 64 : 112));

    this.renderLogo(ctx, viewW, logoY, logoSize, worldTime, true);

    const isStartFocused = this.selectedIndex === 0 || this.hoveredButtonId === 'start';
    const isSettingsFocused = this.selectedIndex === 1 || this.hoveredButtonId === 'settings';

    this.renderPrimaryButton(ctx, startRect, 'Comenzar partida', isStartFocused, worldTime);
    this.renderSecondaryButton(ctx, settingsRect, 'Configuraciones', isSettingsFocused);

    // Controls reference strip
    const controlsText =
      'WASD Mover · Click/J Atacar · Click Der/K Látigo · Espacio Dash · I/E Altar · P Pausa';
    const stripW = Math.min(viewW - 32, Math.max(300, controlsText.length * 6.5 + 36));
    const stripH = 28;
    const stripX = Math.floor((viewW - stripW) / 2);
    const stripY = viewH - 64;

    if (stripY > settingsRect.y + settingsRect.h + 10) {
      fillRoundedRect(
        ctx,
        stripX,
        stripY,
        stripW,
        stripH,
        14,
        'rgba(15, 23, 42, 0.72)',
        'rgba(148, 163, 184, 0.22)',
        1,
      );
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `500 ${viewW < 640 ? 9.5 : 11}px ${FONT_FAMILY}`;
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(controlsText, viewW / 2, stripY + stripH / 2);
    }

    // Bottom navigation hint
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `500 11px ${FONT_FAMILY}`;
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(
      '[↑/↓ o W/S] Seleccionar · [Enter / Espacio] Confirmar',
      viewW / 2,
      viewH - 22,
    );
  }

  private renderSettingsView(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    worldTime: number,
    rects: TitleHitRect[],
  ): void {
    const panel = getSettingsPanelLayout(viewW, viewH);
    const backRect = rects[0];

    if (panel.y >= 92) {
      this.renderLogo(ctx, viewW, Math.max(46, panel.y * 0.5), 42, worldTime, false);
    }

    // Panel glow & frame
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 28;
    fillRoundedRect(
      ctx,
      panel.x,
      panel.y,
      panel.w,
      panel.h,
      16,
      'rgba(12, 18, 34, 0.94)',
      'rgba(148, 163, 184, 0.34)',
      1.5,
    );
    ctx.restore();

    const centerX = viewW / 2;
    const headerY = panel.y + 34;

    // Panel title
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 22px ${FONT_FAMILY}`;
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('Configuraciones', centerX, headerY);

    // Subtle divider under title
    const divPad = 28;
    const divY = panel.y + 58;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(panel.x + divPad, divY);
    ctx.lineTo(panel.x + panel.w - divPad, divY);
    ctx.stroke();

    // Centered "Próximamente" badge
    const badgeW = Math.min(220, panel.w - 48);
    const badgeH = 42;
    const badgeX = Math.floor(centerX - badgeW / 2);
    const spaceTop = divY + 14;
    const spaceBottom = backRect.y - 14;
    const availableH = Math.max(76, spaceBottom - spaceTop);
    const badgeY = Math.floor(spaceTop + availableH * 0.14);

    fillRoundedRect(
      ctx,
      badgeX,
      badgeY,
      badgeW,
      badgeH,
      21,
      'rgba(251, 191, 36, 0.14)',
      'rgba(251, 191, 36, 0.58)',
      1.5,
    );
    ctx.font = `700 17px ${FONT_FAMILY}`;
    ctx.fillStyle = '#fde68a';
    ctx.fillText('Próximamente', centerX, badgeY + badgeH / 2);

    // Brief neutral note
    ctx.font = `500 ${panel.w < 340 ? 11.5 : 13}px ${FONT_FAMILY}`;
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(
      'Esta sección estará disponible en una futura actualización.',
      centerX,
      Math.min(spaceBottom - 10, badgeY + badgeH + 26),
    );

    // "Volver" button
    const isBackFocused = this.hoveredButtonId === 'back';
    this.renderSecondaryButton(ctx, backRect, 'Volver', isBackFocused);

    // Footer hint
    ctx.font = `500 11px ${FONT_FAMILY}`;
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('[ESC / Enter] Volver', centerX, panel.y + panel.h - 18);
  }

  private renderPrimaryButton(
    ctx: CanvasRenderingContext2D,
    rect: TitleHitRect,
    label: string,
    focused: boolean,
    worldTime: number,
  ): void {
    ctx.save();

    if (focused) {
      const pulse = 0.8 + 0.2 * Math.sin(worldTime * 4.5);
      ctx.shadowColor = `rgba(251, 191, 36, ${(0.55 * pulse).toFixed(2)})`;
      ctx.shadowBlur = 22;
    } else {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
      ctx.shadowBlur = 10;
    }

    const grad = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
    if (focused) {
      grad.addColorStop(0, '#fcd34d');
      grad.addColorStop(0.5, '#f59e0b');
      grad.addColorStop(1, '#d97706');
    } else {
      grad.addColorStop(0, '#eab308');
      grad.addColorStop(1, '#b45309');
    }

    fillRoundedRect(
      ctx,
      rect.x,
      rect.y,
      rect.w,
      rect.h,
      12,
      grad,
      focused ? '#fef3c7' : 'rgba(254, 243, 199, 0.45)',
      focused ? 2 : 1.2,
    );

    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';

    const midY = rect.y + rect.h / 2;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';

    // Play glyph slightly left of label
    ctx.font = `700 16px ${FONT_FAMILY}`;
    ctx.fillStyle = '#0f172a';
    ctx.fillText('▶', rect.x + 34, midY + 0.5);

    ctx.font = `800 18px ${FONT_FAMILY}`;
    ctx.fillStyle = '#0b1120';
    ctx.fillText(label, rect.x + rect.w / 2 + 8, midY);

    ctx.restore();
  }

  private renderSecondaryButton(
    ctx: CanvasRenderingContext2D,
    rect: TitleHitRect,
    label: string,
    focused: boolean,
  ): void {
    ctx.save();

    if (focused) {
      ctx.shadowColor = 'rgba(56, 189, 248, 0.35)';
      ctx.shadowBlur = 16;
    } else {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
      ctx.shadowBlur = 8;
    }

    const fill = focused ? 'rgba(30, 48, 78, 0.94)' : 'rgba(15, 23, 42, 0.88)';
    const stroke = focused ? 'rgba(125, 211, 252, 0.9)' : 'rgba(148, 163, 184, 0.34)';

    fillRoundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 12, fill, stroke, focused ? 2 : 1.2);

    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';

    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.font = `700 17px ${FONT_FAMILY}`;
    ctx.fillStyle = focused ? '#f0f9ff' : '#e2e8f0';
    ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2);

    ctx.restore();
  }
}
