import { describe, expect, it } from 'vitest';
import { InputManager } from '../../engine/input';
import { normalize } from '../../engine/math';
import type { MagicElement, ParsedLevel } from '../../engine/types';
import { Player, createDefaultStats } from '../../entities/player';
import {
  ACID_MAGIC,
  CRYO_MAGIC,
  ELEMENTAL_MAGIC_CATALOG,
  MAGIC_CHARGE_DURATION,
  MAGMA_MAGIC,
  VOLTAIC_MAGIC,
  getElementalMagicConfig,
  resolveActiveMagicElement,
} from '../magic';
import { CHARACTER_CATALOG, CHARACTER_ORDER } from '../characters';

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

  it('fires Goop Bolt on quick shoot tap and casts all 4 elemental magics when holding shoot', () => {
    expect(MAGIC_CHARGE_DURATION).toBe(0.45);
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

      // Quick tap fires normal Goop Bolt and does not cast magic yet
      const tapOut = player.update(
        0.016,
        createMockInput(['shoot'], ['shoot']),
        level,
        stats,
        0,
        0,
        element,
      );
      expect(tapOut.shoot).not.toBeNull();
      expect(tapOut.magic).toBeNull();
      expect(player.getMagicChargeRatio(stats)).toBeGreaterThan(0);

      // Releasing shoot cancels charge
      player.update(0.016, createMockInput(), level, stats, 0, 0, element);
      expect(player.getMagicChargeRatio(stats)).toBe(0);

      // Reset energy and hold shoot until MAGIC_CHARGE_DURATION
      player.energy = 100;
      const chargeStep1 = player.update(
        0.25,
        createMockInput([], ['shoot']),
        level,
        stats,
        0,
        0,
        element,
      );
      expect(chargeStep1.magic).toBeNull();
      expect(player.getMagicChargeRatio(stats)).toBeCloseTo(0.25 / MAGIC_CHARGE_DURATION, 4);

      const castOut = player.update(
        0.21,
        createMockInput([], ['shoot']),
        level,
        stats,
        0,
        0,
        element,
      );
      expect(castOut.special).toBeNull();
      expect(castOut.classAbility).toBeNull();
      expect(castOut.magic).not.toBeNull();
      expect(castOut.magic?.element).toBe(element);
      expect(castOut.magic?.angle).toBeCloseTo(0.75);
      expect(castOut.magic?.originX).toBeCloseTo(player.centerX);
      expect(castOut.magic?.originY).toBeCloseTo(player.centerY);

      expect(player.getMagicChargeRatio(stats)).toBe(0);
      expect(player.energy).toBe(100 - cfg.energyCost);
      expect(player.getMagicCooldown()).toBeCloseTo(cfg.cooldown);
      expect(player.isMagicReady(element)).toBe(false);

      // Refuses re-cast during cooldown even when holding shoot
      const duringCd = player.update(
        0.6,
        createMockInput([], ['shoot']),
        level,
        stats,
        0,
        0,
        element,
      );
      expect(duringCd.magic).toBeNull();
      expect(player.getMagicChargeRatio(stats)).toBe(0);
      expect(player.energy).toBe(100 - cfg.energyCost);

      // Recovers after cooldown ticks down
      player.update(player.getMagicCooldown() + 0.01, createMockInput(), level, stats, 0, 0, element);
      expect(player.getMagicCooldown()).toBe(0);
      expect(player.isMagicReady(element)).toBe(true);

      // Rejects charge/cast when energy is insufficient
      player.energy = cfg.energyCost - 1;
      expect(player.isMagicReady(element)).toBe(false);
      const lowEnergyOut = player.update(
        0.6,
        createMockInput([], ['shoot']),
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

  it('triggers all 4 character class abilities on special press, enforces cooldown/energy, and applies Orc Roar buff', () => {
    const level = createOpenTestLevel();
    const stats = { ...createDefaultStats(), energyRegen: 0 };

    for (const characterId of CHARACTER_ORDER) {
      const meta = CHARACTER_CATALOG[characterId];
      const player = new Player(256, 256);
      player.characterId = characterId;
      player.energy = 100;
      player.aimAngle = -0.5;

      expect(player.isClassAbilityReady(stats)).toBe(true);
      expect(player.getClassAbilityCooldown()).toBe(0);
      expect(player.getClassAbilityMaxCooldown(stats)).toBeCloseTo(meta.ability.cooldown, 4);

      const out = player.update(0.016, createMockInput(['special']), level, stats, 0, 0, 'acid');
      expect(out.magic).toBeNull();
      expect(out.classAbility).not.toBeNull();
      expect(out.classAbility?.characterId).toBe(characterId);
      expect(out.classAbility?.abilityId).toBe(meta.ability.id);
      expect(out.classAbility?.angle).toBeCloseTo(-0.5);
      expect(player.energy).toBe(100 - meta.ability.energyCost);
      expect(player.getClassAbilityCooldown()).toBeCloseTo(meta.ability.cooldown, 4);
      expect(player.isClassAbilityReady(stats)).toBe(false);

      // Refuses during cooldown
      const cdOut = player.update(0.016, createMockInput(['special']), level, stats, 0, 0, 'acid');
      expect(cdOut.classAbility).toBeNull();

      // Recovers after cooldown expires, rejects if energy too low
      player.update(player.getClassAbilityCooldown() + 0.05, createMockInput(), level, stats, 0, 0, 'acid');
      expect(player.getClassAbilityCooldown()).toBe(0);
      player.energy = meta.ability.energyCost - 1;
      expect(player.isClassAbilityReady(stats)).toBe(false);
      const lowOut = player.update(0.016, createMockInput(['special']), level, stats, 0, 0, 'acid');
      expect(lowOut.classAbility).toBeNull();
    }

    // Orc Roar speed & attack cooldown multipliers
    const normalPlayer = new Player(256, 256);
    const orcPlayer = new Player(256, 256);
    orcPlayer.characterId = 'orc';
    orcPlayer.energy = 100;
    const roarOut = orcPlayer.update(0.016, createMockInput(['special']), level, stats, 0, 0, 'acid');
    expect(roarOut.classAbility?.abilityId).toBe('orc_roar');
    expect(orcPlayer.isOrcRoarActive()).toBe(true);

    // Move right for several ticks to reach steady speed
    for (let i = 0; i < 15; i++) {
      normalPlayer.update(0.016, createMockInput([], ['right']), level, stats, 0, 0, 'acid');
      orcPlayer.update(0.016, createMockInput([], ['right']), level, stats, 0, 0, 'acid');
    }
    expect(orcPlayer.vx).toBeCloseTo(
      normalPlayer.vx * CHARACTER_CATALOG.orc.ability.moveSpeedMult,
      1,
    );

    // Normal melee cooldown is multiplied by 0.70 while Orc Roar is active
    normalPlayer.update(0.016, createMockInput(['melee']), level, stats, 0, 0, 'acid');
    orcPlayer.update(0.016, createMockInput(['melee']), level, stats, 0, 0, 'acid');
    // At 0.14s: orc (0.2 * 0.7 = 0.14s) can attack again, normal (0.2s) cannot
    const normalEarly = normalPlayer.update(0.145, createMockInput(['melee']), level, stats, 0, 0, 'acid');
    const orcEarly = orcPlayer.update(0.145, createMockInput(['melee']), level, stats, 0, 0, 'acid');
    expect(normalEarly.attack).toBeNull();
    expect(orcEarly.attack).not.toBeNull();

    // Goop Bolt shoot cooldown is also multiplied by 0.70
    normalPlayer.energy = 100;
    orcPlayer.energy = 100;
    normalPlayer.update(0.016, createMockInput(['shoot']), level, stats, 0, 0, 'acid');
    orcPlayer.update(0.016, createMockInput(['shoot']), level, stats, 0, 0, 'acid');
    // At 0.20s: orc (0.28 * 0.7 = 0.196s) can shoot again, normal (0.28s) cannot
    const normalShootEarly = normalPlayer.update(0.20, createMockInput(['shoot']), level, stats, 0, 0, 'acid');
    const orcShootEarly = orcPlayer.update(0.20, createMockInput(['shoot']), level, stats, 0, 0, 'acid');
    expect(normalShootEarly.shoot).toBeNull();
    expect(orcShootEarly.shoot).not.toBeNull();
  });
});
