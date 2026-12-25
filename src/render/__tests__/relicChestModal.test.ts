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
    'filo_universal',
    'prisma_elemental',
    'corazon_vampirico',
  ];

  it('handles open, close, and inactive inputs safely', () => {
    const modal = new RelicChestModal();
    expect(modal.isOpen).toBe(false);
    expect(modal.handleKey('Enter')).toEqual({ action: 'none' });
    expect(modal.handleClick(480, 270)).toEqual({ action: 'none' });
    expect(modal.updateHover(480, 270)).toBe(false);

    const source = [...sampleChoices];
    modal.open(source);
    source.push('ritmo_frenetico');

    expect(modal.isOpen).toBe(true);
    expect(modal.fallbackMode).toBe(false);
    expect(modal.selectedIndex).toBe(0);
    expect(modal.choices).toEqual(sampleChoices);

    modal.close();
    expect(modal.isOpen).toBe(false);
    expect(modal.fallbackMode).toBe(false);
    expect(modal.choices).toEqual([]);
    expect(modal.selectedIndex).toBe(0);
  });

  it('wraps keyboard navigation with ArrowLeft/ArrowRight and KeyA/KeyD', () => {
    const modal = new RelicChestModal();
    modal.open(sampleChoices);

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
    modal.open(sampleChoices);

    expect(modal.handleKey('Digit3')).toEqual({
      action: 'pick_relic',
      relicId: 'corazon_vampirico',
    });
    expect(modal.selectedIndex).toBe(2);

    expect(modal.handleKey('Digit1')).toEqual({
      action: 'pick_relic',
      relicId: 'filo_universal',
    });
    expect(modal.selectedIndex).toBe(0);

    expect(modal.handleKey('Digit2')).toEqual({
      action: 'pick_relic',
      relicId: 'prisma_elemental',
    });
    expect(modal.selectedIndex).toBe(1);

    expect(modal.handleKey('Enter')).toEqual({
      action: 'pick_relic',
      relicId: 'prisma_elemental',
    });

    modal.handleKey('ArrowRight');
    expect(modal.handleKey('Space')).toEqual({
      action: 'pick_relic',
      relicId: 'corazon_vampirico',
    });

    // Out-of-range digit on shorter list does nothing
    modal.open(['nucleo_cargado']);
    expect(modal.handleKey('Digit2')).toEqual({ action: 'none' });
    expect(modal.handleKey('Digit3')).toEqual({ action: 'none' });
    expect(modal.handleKey('Digit1')).toEqual({
      action: 'pick_relic',
      relicId: 'nucleo_cargado',
    });
  });

  it('supports fallbackMode when opened with an empty choices array', () => {
    const modal = new RelicChestModal();
    const build = new PlayerBuild();
    const { ctx, texts } = createMinimalCanvasMock();

    modal.open([]);
    expect(modal.isOpen).toBe(true);
    expect(modal.fallbackMode).toBe(true);

    expect(modal.handleKey('ArrowLeft')).toEqual({ action: 'none' });
    expect(modal.handleKey('ArrowRight')).toEqual({ action: 'none' });
    expect(modal.handleKey('Enter')).toEqual({ action: 'claim_fallback' });
    expect(modal.handleKey('Space')).toEqual({ action: 'claim_fallback' });
    expect(modal.handleKey('Digit1')).toEqual({ action: 'claim_fallback' });
    expect(modal.handleKey('Digit2')).toEqual({ action: 'none' });

    expect(() => modal.render(ctx, 960, 540, build, 1.5)).not.toThrow();
    expect(
      texts.some((t) => t.includes(`+${BOSS_CHEST_FALLBACK_ORBS} Orbes`)),
    ).toBe(true);
    expect(modal.updateHover(480, 290)).toBe(true);
    expect(modal.handleClick(480, 290)).toEqual({ action: 'claim_fallback' });
    expect(modal.updateHover(5, 5)).toBe(false);
    expect(modal.handleClick(5, 5)).toEqual({ action: 'none' });
  });

  it('handles hover and click on rendered cards on desktop and narrow mobile viewports', () => {
    const modal = new RelicChestModal();
    const build = new PlayerBuild();
    modal.open(sampleChoices);

    const { ctx, texts } = createMinimalCanvasMock();
    expect(() => modal.render(ctx, 960, 540, build, 2.25)).not.toThrow();
    expect(texts).toContain('COFRE DE JEFE · ELIGE 1 RELIQUIA');
    expect(texts).toContain('ELEGIR RELIQUIA');

    // Hover & click middle card and right card
    expect(modal.updateHover(480, 300)).toBe(true);
    expect(modal.selectedIndex).toBe(1);
    expect(modal.handleClick(480, 300)).toEqual({
      action: 'pick_relic',
      relicId: 'prisma_elemental',
    });

    expect(modal.updateHover(720, 300)).toBe(true);
    expect(modal.selectedIndex).toBe(2);
    expect(modal.handleClick(720, 300)).toEqual({
      action: 'pick_relic',
      relicId: 'corazon_vampirico',
    });

    // Outside panel returns false / none
    expect(modal.updateHover(10, 10)).toBe(false);
    expect(modal.handleClick(10, 10)).toEqual({ action: 'none' });

    // Full slots (3/3) shows GUARDAR label
    build.unlockRelic('nucleo_cargado');
    build.unlockRelic('catalizador_caustico');
    build.unlockRelic('impulso_sismico');
    const fullMock = createMinimalCanvasMock();
    expect(() => modal.render(fullMock.ctx, 960, 540, build, 3.0)).not.toThrow();
    expect(fullMock.texts).toContain('GUARDAR (3/3 LLENO)');

    // Narrow mobile viewport (480x320) without arc/arcTo/measureText
    const mobileMock = createNoArcMinimalMock();
    expect(() => modal.render(mobileMock.ctx, 480, 320, build, 4.1)).not.toThrow();
    expect(mobileMock.texts).toContain('COFRE DE JEFE · ELIGE 1 RELIQUIA');
    expect(modal.handleClick(240, 180)).toEqual({
      action: 'pick_relic',
      relicId: 'prisma_elemental',
    });
  });

  it('draws closed, nearPrompt, and opened boss chests safely on minimal mocks', () => {
    const closed = createMinimalCanvasMock();
    expect(() => drawBossChest(closed.ctx, 400, 300, 1.2, false, false)).not.toThrow();
    expect(closed.texts).toContain('✦ COFRE DE RELIQUIA ✦');
    expect(closed.texts).toContain('Acércate para abrir');

    const prompt = createMinimalCanvasMock();
    expect(() => drawBossChest(prompt.ctx, 400, 300, 2.4, false, true)).not.toThrow();
    expect(prompt.texts).toContain('✦ COFRE DE RELIQUIA ✦');
    expect(prompt.texts).toContain('¡ABRIR [E]!');

    const opened = createNoArcMinimalMock();
    expect(() => drawBossChest(opened.ctx, 400, 300, 3.6, true, false)).not.toThrow();
    expect(opened.texts).toHaveLength(0);
  });

  it('draws all 8 relic emblems safely on minimal mocks', () => {
    expect(RELIC_ORDER).toHaveLength(8);
    for (const relicId of RELIC_ORDER) {
      const { ctx } = createMinimalCanvasMock();
      expect(() => drawRelicEmblem(ctx, 120, 120, 44, relicId)).not.toThrow();

      const bare = createNoArcMinimalMock();
      expect(() => drawRelicEmblem(bare.ctx, 120, 120, 32, relicId)).not.toThrow();
    }
  });
});
