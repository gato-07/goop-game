import { describe, expect, it, vi } from 'vitest';
import { PlayerBuild, RELIC_ORDER } from '../../systems/stats';
import type { RelicId } from '../../systems/stats';
import {
  BOSS_CHEST_FALLBACK_ORBS,
  RelicChestModal,
  drawBossChest,
  drawRelicEmblem,
} from '../relicChestModal';

function createMinimalCanvasMock() {
  const texts: string[] = [];
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    save: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    fillText: vi.fn((text: string) => {
      texts.push(text);
    }),
  } as unknown as CanvasRenderingContext2D;
  return { ctx, texts };
}

function createNoArcMinimalMock() {
  const texts: string[] = [];
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    save: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    fillText: vi.fn((text: string) => {
      texts.push(text);
    }),
  } as unknown as CanvasRenderingContext2D;
  return { ctx, texts };
}

describe('RelicChestModal', () => {
  const sampleChoices: RelicId[] = [
    'gafas_criticas',
    'prisma_arcano',
    'trebol_57',
  ];

  it('uses 75 fallback orbs for completed relic collections', () => {
    expect(BOSS_CHEST_FALLBACK_ORBS).toBe(75);
  });

  it('handles open with tiers, close reset, and inactive inputs safely', () => {
    const modal = new RelicChestModal();
    expect(modal.isOpen).toBe(false);
    expect(modal.chestTier).toBe('normal');
    expect(modal.handleKey('Enter')).toEqual({ action: 'none' });
    expect(modal.handleClick(480, 270)).toEqual({ action: 'none' });
    expect(modal.updateHover(480, 270)).toBe(false);

    const source = [...sampleChoices];
    modal.open(source, 'challenge');
    source.push('furia_zeus');

    expect(modal.isOpen).toBe(true);
    expect(modal.chestTier).toBe('challenge');
    expect(modal.fallbackMode).toBe(false);
    expect(modal.selectedIndex).toBe(0);
    expect(modal.choices).toEqual(sampleChoices);

    modal.open(sampleChoices);
    expect(modal.chestTier).toBe('normal');

    modal.open(sampleChoices, 'boss');
    expect(modal.chestTier).toBe('boss');

    modal.close();
    expect(modal.isOpen).toBe(false);
    expect(modal.chestTier).toBe('normal');
    expect(modal.fallbackMode).toBe(false);
    expect(modal.choices).toEqual([]);
    expect(modal.selectedIndex).toBe(0);
  });

  it('wraps keyboard navigation with ArrowLeft/ArrowRight and KeyA/KeyD', () => {
    const modal = new RelicChestModal();
    modal.open(sampleChoices, 'boss');

    expect(modal.handleKey('ArrowLeft')).toEqual({ action: 'navigate' });
    expect(modal.selectedIndex).toBe(2);

    expect(modal.handleKey('ArrowRight')).toEqual({ action: 'navigate' });
    expect(modal.selectedIndex).toBe(0);

    expect(modal.handleKey('KeyA')).toEqual({ action: 'navigate' });
    expect(modal.selectedIndex).toBe(2);

    expect(modal.handleKey('KeyD')).toEqual({ action: 'navigate' });
    expect(modal.selectedIndex).toBe(0);

    expect(modal.handleKey('KeyD')).toEqual({ action: 'navigate' });
    expect(modal.selectedIndex).toBe(1);

    expect(modal.handleKey('KeyX')).toEqual({ action: 'none' });
    expect(modal.selectedIndex).toBe(1);
  });

  it('supports instant Digit1/2/3 selection and Enter/Space confirmation', () => {
    const modal = new RelicChestModal();
    modal.open(sampleChoices, 'normal');

    expect(modal.handleKey('Digit3')).toEqual({
      action: 'pick_relic',
      relicId: 'trebol_57',
    });
    expect(modal.selectedIndex).toBe(2);

    expect(modal.handleKey('Digit1')).toEqual({
      action: 'pick_relic',
      relicId: 'gafas_criticas',
    });
    expect(modal.selectedIndex).toBe(0);

    expect(modal.handleKey('Digit2')).toEqual({
      action: 'pick_relic',
      relicId: 'prisma_arcano',
    });
    expect(modal.selectedIndex).toBe(1);

    expect(modal.handleKey('Enter')).toEqual({
      action: 'pick_relic',
      relicId: 'prisma_arcano',
    });

    modal.handleKey('ArrowRight');
    expect(modal.handleKey('Space')).toEqual({
      action: 'pick_relic',
      relicId: 'trebol_57',
    });

    // Out-of-range digit on shorter list does nothing
    modal.open(['bateria_carga'], 'normal');
    expect(modal.handleKey('Digit2')).toEqual({ action: 'none' });
    expect(modal.handleKey('Digit3')).toEqual({ action: 'none' });
    expect(modal.handleKey('Digit1')).toEqual({
      action: 'pick_relic',
      relicId: 'bateria_carga',
    });
  });

  it('renders tier-specific headers and all 5 rarity pills with TOMAR RELIQUIA CTA', () => {
    const modal = new RelicChestModal();
    const build = new PlayerBuild();

    // Normal tier: COMÚN, RARA, ÉPICA
    modal.open(['gafas_criticas', 'pluma_hermes', 'ukelele_voltaico'], 'normal');
    const normalMock = createMinimalCanvasMock();
    expect(() => modal.render(normalMock.ctx, 960, 540, build, 1.0)).not.toThrow();
    expect(normalMock.texts).toContain('COFRE DE RELIQUIA · ELIGE 1');
    expect(normalMock.texts).toContain('COMÚN');
    expect(normalMock.texts).toContain('RARA');
    expect(normalMock.texts).toContain('ÉPICA');
    expect(normalMock.texts).toContain('TOMAR RELIQUIA');
    expect(normalMock.texts).not.toContain('GUARDAR (3/3 LLENO)');

    // Boss tier: LEGENDARIA, DIVINA
    modal.open(['ojo_ciclope', 'corona_olimpica', 'furia_zeus'], 'boss');
    const bossMock = createMinimalCanvasMock();
    expect(() => modal.render(bossMock.ctx, 960, 540, build, 1.8)).not.toThrow();
    expect(bossMock.texts).toContain('COFRE DE JEFE · ELIGE 1 RELIQUIA');
    expect(bossMock.texts).toContain('LEGENDARIA');
    expect(bossMock.texts).toContain('DIVINA');
    expect(bossMock.texts).toContain('TOMAR RELIQUIA');

    // Challenge tier with 3+ relics already owned still shows TOMAR RELIQUIA (never slot-capped)
    build.unlockRelic('pezuna_cabra');
    build.unlockRelic('jeringa_goop');
    build.unlockRelic('corazon_gelatina');
    modal.open(['fuego_fatuo', 'daga_ceremonial', 'reloj_cronos'], 'challenge');
    const challengeMock = createMinimalCanvasMock();
    expect(() => modal.render(challengeMock.ctx, 960, 540, build, 2.6)).not.toThrow();
    expect(challengeMock.texts).toContain('COFRE DE DESAFÍO · ELIGE 1 (ÉPICA+)');
    expect(challengeMock.texts).toContain('ÉPICA');
    expect(challengeMock.texts).toContain('LEGENDARIA');
    expect(challengeMock.texts).toContain('DIVINA');
    expect(challengeMock.texts).toContain('TOMAR RELIQUIA');
    expect(challengeMock.texts.some((t) => t.includes('LLENO'))).toBe(false);
  });

  it('shows a tier-safe fallback message and +75 Orbes when no relics are eligible', () => {
    const modal = new RelicChestModal();
    const build = new PlayerBuild();
    const { ctx, texts } = createMinimalCanvasMock();

    modal.open([], 'boss');
    expect(modal.isOpen).toBe(true);
    expect(modal.fallbackMode).toBe(true);

    expect(modal.handleKey('ArrowLeft')).toEqual({ action: 'none' });
    expect(modal.handleKey('ArrowRight')).toEqual({ action: 'none' });
    expect(modal.handleKey('Enter')).toEqual({ action: 'claim_fallback' });
    expect(modal.handleKey('Space')).toEqual({ action: 'claim_fallback' });
    expect(modal.handleKey('Digit1')).toEqual({ action: 'claim_fallback' });
    expect(modal.handleKey('Digit2')).toEqual({ action: 'none' });

    expect(() => modal.render(ctx, 960, 540, build, 1.5)).not.toThrow();
    expect(texts).toContain('+75 Orbes + Curación Completa');
    expect(texts).toContain('¡Sin reliquias elegibles! · Recibe recompensa extra');
    expect(modal.updateHover(480, 290)).toBe(true);
    expect(modal.handleClick(480, 290)).toEqual({ action: 'claim_fallback' });
    expect(modal.updateHover(5, 5)).toBe(false);
    expect(modal.handleClick(5, 5)).toEqual({ action: 'none' });
  });

  it('labels the fallback as a full collection only when all 20 relics are owned', () => {
    const modal = new RelicChestModal();
    const build = new PlayerBuild();
    for (const relicId of RELIC_ORDER) build.unlockRelic(relicId);
    const { ctx, texts } = createMinimalCanvasMock();

    modal.open([], 'normal');
    expect(() => modal.render(ctx, 960, 540, build, 1.5)).not.toThrow();
    expect(texts).toContain('¡Colección completa (20/20)! · Recibe recompensa extra');
  });

  it('handles hover and click on rendered cards on desktop and narrow 480x320 mobile viewports', () => {
    const modal = new RelicChestModal();
    const build = new PlayerBuild();
    modal.open(sampleChoices, 'boss');

    const { ctx, texts } = createMinimalCanvasMock();
    expect(() => modal.render(ctx, 960, 540, build, 2.25)).not.toThrow();
    expect(texts).toContain('COFRE DE JEFE · ELIGE 1 RELIQUIA');
    expect(texts).toContain('TOMAR RELIQUIA');

    // Hover & click middle card and right card
    expect(modal.updateHover(480, 300)).toBe(true);
    expect(modal.selectedIndex).toBe(1);
    expect(modal.handleClick(480, 300)).toEqual({
      action: 'pick_relic',
      relicId: 'prisma_arcano',
    });

    expect(modal.updateHover(720, 300)).toBe(true);
    expect(modal.selectedIndex).toBe(2);
    expect(modal.handleClick(720, 300)).toEqual({
      action: 'pick_relic',
      relicId: 'trebol_57',
    });

    // Outside panel returns false / none
    expect(modal.updateHover(10, 10)).toBe(false);
    expect(modal.handleClick(10, 10)).toEqual({ action: 'none' });

    // Narrow mobile viewport (480x320) without arc/arcTo/measureText
    const mobileMock = createNoArcMinimalMock();
    expect(() => modal.render(mobileMock.ctx, 480, 320, build, 4.1)).not.toThrow();
    expect(mobileMock.texts).toContain('COFRE DE JEFE · ELIGE 1 RELIQUIA');
    expect(mobileMock.texts).toContain('COMÚN');
    expect(mobileMock.texts).toContain('ÉPICA');
    expect(mobileMock.texts).toContain('DIVINA');
    expect(mobileMock.texts).toContain('TOMAR RELIQUIA');
    expect(modal.handleClick(240, 180)).toEqual({
      action: 'pick_relic',
      relicId: 'prisma_arcano',
    });
  });

  it('draws normal, boss, and challenge chests (closed, nearPrompt, opened) safely on minimal mocks', () => {
    const cases = [
      { tier: 'normal' as const, label: '✦ COFRE DE RELIQUIA ✦' },
      { tier: 'boss' as const, label: '✦ COFRE DE JEFE ✦' },
      { tier: 'challenge' as const, label: '✦ COFRE DE DESAFÍO ✦' },
    ];

    // Default tier is normal
    const defaultClosed = createMinimalCanvasMock();
    expect(() => drawBossChest(defaultClosed.ctx, 400, 300, 1.0, false, false)).not.toThrow();
    expect(defaultClosed.texts).toContain('✦ COFRE DE RELIQUIA ✦');
    expect(defaultClosed.texts).toContain('Acércate para abrir');

    for (const { tier, label } of cases) {
      const closed = createMinimalCanvasMock();
      expect(() => drawBossChest(closed.ctx, 400, 300, 1.2, false, false, tier)).not.toThrow();
      expect(closed.texts).toContain(label);
      expect(closed.texts).toContain('Acércate para abrir');

      const prompt = createMinimalCanvasMock();
      expect(() => drawBossChest(prompt.ctx, 400, 300, 2.4, false, true, tier)).not.toThrow();
      expect(prompt.texts).toContain(label);
      expect(prompt.texts).toContain('¡ABRIR [E]!');

      const opened = createNoArcMinimalMock();
      expect(() => drawBossChest(opened.ctx, 400, 300, 3.6, true, false, tier)).not.toThrow();
      expect(opened.texts).toHaveLength(0);
    }
  });

  it('draws all 20 relic emblems safely on minimal mocks', () => {
    expect(RELIC_ORDER).toHaveLength(20);
    for (const relicId of RELIC_ORDER) {
      const { ctx } = createMinimalCanvasMock();
      expect(() => drawRelicEmblem(ctx, 120, 120, 44, relicId)).not.toThrow();

      const bare = createNoArcMinimalMock();
      expect(() => drawRelicEmblem(bare.ctx, 120, 120, 32, relicId)).not.toThrow();
    }
  });
});
