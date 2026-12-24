import { describe, expect, it } from 'vitest';
import { InputManager } from '../../engine/input';
import { normalize } from '../../engine/math';
import type { MagicElement, ParsedLevel } from '../../engine/types';
import { Player, createDefaultStats } from '../../entities/player';
import {
  ACID_MAGIC,
  CRYO_MAGIC,
  ELEMENTAL_MAGIC_CATALOG,
  MAGMA_MAGIC,
  VOLTAIC_MAGIC,
  getElementalMagicConfig,
  resolveActiveMagicElement,
} from '../magic';

function createOpenTestLevel(): ParsedLevel {
  const width = 20;
  const height = 20;
  const tiles = Array.from({ length: height }, () => Array.from({ length: width }, () => 'floor' as const));
  const decor = Array.from({ length: height }, () => Array.from({ length: width }, () => 'none' as const));
  return {
    id: 0,
    name: 'Test Arena',
    subtitle: 'Open',
    palette: {
      floorBase: '#000000',
      floorAlt: '#000000',
      floorDetail: '#000000',
      wallTop: '#000000',
      wallFront: '#000000',
      wallAccent: '#000000',
      hazardBase: '#000000',
      hazardGlow: '#000000',
      accentColor: '#000000',
    },
    width,
    height,
    tileSize: 32,
    tiles,
    decor,
    props: [],
    playerSpawn: { x: 256, y: 256 },
    enemies: [],
    pickups: [],
    altarPoints: [],
    portalRect: null,
    waves: [],
  };
}

function createMockInput(pressed: string[] = [], down: string[] = []): InputManager {
  const input = new InputManager();
  const pressedSet = new Set(pressed);
  const downSet = new Set(down);
  input.isPressed = (action) => pressedSet.has(action);
  input.isDown = (action) => downSet.has(action);
  input.isReleased = () => false;
  input.getAxisX = () => (downSet.has('right') ? 1 : 0) - (downSet.has('left') ? 1 : 0);
  input.getAxisY = () => (downSet.has('down') ? 1 : 0) - (downSet.has('up') ? 1 : 0);
  input.getMoveVector = () => normalize(input.getAxisX(), input.getAxisY());
  return input;
}

describe('Elemental Magic System', () => {
  it('defines all 4 elemental magics in ELEMENTAL_MAGIC_CATALOG with expected tuning', () => {
    expect(Object.keys(ELEMENTAL_MAGIC_CATALOG).sort()).toEqual([
      'acid',
      'cryo',
      'magma',
      'voltaic',
    ]);

    expect(getElementalMagicConfig('acid')).toBe(ACID_MAGIC);
    expect(ACID_MAGIC.name).toBe('Orbe Tóxico');
    expect(ACID_MAGIC.shortName).toBe('ÁCIDO');
    expect(ACID_MAGIC.color).toBe('#4ade80');
    expect(ACID_MAGIC.cooldown).toBe(4.5);
    expect(ACID_MAGIC.energyCost).toBe(26);
    expect(ACID_MAGIC.speed).toBe(370);
    expect(ACID_MAGIC.poolRadius).toBe(68);

    expect(getElementalMagicConfig('magma')).toBe(MAGMA_MAGIC);
    expect(MAGMA_MAGIC.name).toBe('Llamarada');
    expect(MAGMA_MAGIC.shortName).toBe('MAGMA');
    expect(MAGMA_MAGIC.color).toBe('#fb923c');
    expect(MAGMA_MAGIC.cooldown).toBe(4.2);
    expect(MAGMA_MAGIC.energyCost).toBe(28);
    expect(MAGMA_MAGIC.range).toBe(175);
    expect(MAGMA_MAGIC.duration).toBe(1.35);
    expect(MAGMA_MAGIC.tickInterval).toBe(0.15);
    expect(MAGMA_MAGIC.tickDamage).toBe(30);

    expect(getElementalMagicConfig('cryo')).toBe(CRYO_MAGIC);
    expect(CRYO_MAGIC.name).toBe('Abanico Glacial');
    expect(CRYO_MAGIC.shortName).toBe('CRIO');
    expect(CRYO_MAGIC.color).toBe('#38bdf8');
    expect(CRYO_MAGIC.cooldown).toBe(4.2);
    expect(CRYO_MAGIC.energyCost).toBe(26);
    expect(CRYO_MAGIC.shardCount).toBe(5);
    expect(CRYO_MAGIC.pierce).toBe(2);

    expect(getElementalMagicConfig('voltaic')).toBe(VOLTAIC_MAGIC);
    expect(VOLTAIC_MAGIC.name).toBe('Arco Relámpago');
    expect(VOLTAIC_MAGIC.shortName).toBe('RAYO');
    expect(VOLTAIC_MAGIC.color).toBe('#c084fc');
    expect(VOLTAIC_MAGIC.cooldown).toBe(4.8);
    expect(VOLTAIC_MAGIC.energyCost).toBe(30);
    expect(VOLTAIC_MAGIC.range).toBe(265);
    expect(VOLTAIC_MAGIC.chainRange).toBe(160);
  });

  it('resolves active magic element with fallback order: active -> secondary -> acid', () => {
    expect(resolveActiveMagicElement('magma', 'cryo')).toBe('magma');
    expect(resolveActiveMagicElement('voltaic', 'none')).toBe('voltaic');
    expect(resolveActiveMagicElement('none', 'cryo')).toBe('cryo');
    expect(resolveActiveMagicElement('none', 'voltaic')).toBe('voltaic');
    expect(resolveActiveMagicElement('none', 'none')).toBe('acid');
  });

  it('casts all 4 elemental magics on special press, deducts energy, enforces cooldown, and rejects low energy', () => {
    const level = createOpenTestLevel();
    const stats = { ...createDefaultStats(), energyRegen: 0 };
    const elements: MagicElement[] = ['acid', 'magma', 'cryo', 'voltaic'];

    for (const element of elements) {
      const cfg = getElementalMagicConfig(element);
      const player = new Player(256, 256);
      player.energy = 100;
      player.aimAngle = 0.75;

      expect(player.isMagicReady(element)).toBe(true);
      expect(player.getMagicCooldown()).toBe(0);
      expect(player.getMagicMaxCooldown(element)).toBe(cfg.cooldown);

      const out = player.update(0.016, createMockInput(['special']), level, stats, 0, 0, element);
      expect(out.special).toBeNull();
      expect(out.magic).not.toBeNull();
      expect(out.magic?.element).toBe(element);
      expect(out.magic?.angle).toBeCloseTo(0.75);
      expect(out.magic?.originX).toBeCloseTo(player.centerX);
      expect(out.magic?.originY).toBeCloseTo(player.centerY);

      expect(player.energy).toBe(100 - cfg.energyCost);
      expect(player.getMagicCooldown()).toBeCloseTo(cfg.cooldown);
      expect(player.isMagicReady(element)).toBe(false);

      // Refuses re-cast during cooldown
      const duringCd = player.update(0.016, createMockInput(['special']), level, stats, 0, 0, element);
      expect(duringCd.magic).toBeNull();
      expect(player.energy).toBe(100 - cfg.energyCost);

      // Recovers after cooldown ticks down
      player.update(player.getMagicCooldown() + 0.01, createMockInput(), level, stats, 0, 0, element);
      expect(player.getMagicCooldown()).toBe(0);
      expect(player.isMagicReady(element)).toBe(true);

      // Rejects cast when energy is insufficient
      player.energy = cfg.energyCost - 1;
      expect(player.isMagicReady(element)).toBe(false);
      const lowEnergyOut = player.update(
        0.016,
        createMockInput(['special']),
        level,
        stats,
        0,
        0,
        element,
      );
      expect(lowEnergyOut.magic).toBeNull();
      expect(player.getMagicCooldown()).toBe(0);
      expect(player.energy).toBe(cfg.energyCost - 1);
    }
  });
});
