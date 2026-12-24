import { describe, expect, it } from 'vitest';
import { InputManager } from '../../engine/input';
import { normalize } from '../../engine/math';
import type { ParsedLevel } from '../../engine/types';
import { Player, createDefaultStats, type WhipFlurryStrikeEvent } from '../../entities/player';
import { BLADE_SPECIAL, WHIP_SPECIAL, getWeaponSpecialConfig } from '../specials';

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

describe('Weapon Specials', () => {
  it('returns the matching special configuration for each weapon with x5 RPG damages', () => {
    expect(getWeaponSpecialConfig('blade')).toBe(BLADE_SPECIAL);
    expect(getWeaponSpecialConfig('whip')).toBe(WHIP_SPECIAL);
    expect(BLADE_SPECIAL.waveBaseDamage).toBe(135);
    expect(WHIP_SPECIAL.strikeBaseDamage).toBe(55);
    expect(WHIP_SPECIAL.strikeSweetspotDamage).toBe(80);
    expect(WHIP_SPECIAL.finisherBaseDamage).toBe(125);
    expect(WHIP_SPECIAL.finisherSweetspotDamage).toBe(175);

    const player = new Player(256, 256);
    const defaultStats = createDefaultStats();
    expect(player.maxHp).toBe(defaultStats.maxHp);
    expect(player.hp).toBe(player.maxHp);
  });

  it('triggers Blade Corte Abanico, consumes energy, applies cooldown, refuses re-trigger, and recovers', () => {
    const level = createOpenTestLevel();
    const stats = { ...createDefaultStats(), energyRegen: 0 };
    const player = new Player(256, 256);
    player.activeWeapon = 'blade';
    player.energy = 100;
    player.aimAngle = 0;

    expect(player.isSpecialReady('blade')).toBe(true);
    expect(player.getSpecialMaxCooldown('blade')).toBe(BLADE_SPECIAL.cooldown);
    expect(player.getSpecialEnergyCost('blade')).toBe(BLADE_SPECIAL.energyCost);

    const out = player.update(0.016, createMockInput(['special']), level, stats);
    expect(out.special).not.toBeNull();
    expect(out.special?.kind).toBe('blade_fan');
    if (out.special?.kind !== 'blade_fan') return;

    expect(out.special.weapon).toBe('blade');
    expect(out.special.originX).toBeCloseTo(player.centerX - player.vx * 0.016, 0);
    expect(out.special.angle).toBeCloseTo(0);
    expect(out.special.meleeRange).toBe(BLADE_SPECIAL.meleeArcRange);
    expect(out.special.meleeHalfArc).toBe(BLADE_SPECIAL.meleeHalfArc);
    expect(out.special.waveAngles).toHaveLength(BLADE_SPECIAL.waveCount);
    expect(out.special.waveAngles[0]).toBeCloseTo(-BLADE_SPECIAL.fanSpreadRad);
    expect(out.special.waveAngles[1]).toBeCloseTo(0);
    expect(out.special.waveAngles[2]).toBeCloseTo(BLADE_SPECIAL.fanSpreadRad);
    expect(out.special.waveSpeed).toBe(BLADE_SPECIAL.waveSpeed);
    expect(out.special.waveLife).toBe(BLADE_SPECIAL.waveLife);
    expect(out.special.waveRadius).toBe(BLADE_SPECIAL.waveRadius);
    expect(out.special.baseDamage).toBe(BLADE_SPECIAL.waveBaseDamage);
    expect(out.special.knockback).toBe(BLADE_SPECIAL.knockback);

    expect(player.energy).toBe(100 - BLADE_SPECIAL.energyCost);
    expect(player.bladeSpecialCooldown).toBeCloseTo(BLADE_SPECIAL.cooldown);
    expect(player.comboStep).toBe(3);
    expect(player.vx).toBeGreaterThan(0);
    expect(player.isSpecialReady('blade')).toBe(false);

    // Refuses re-trigger during cooldown
    const duringCd = player.update(0.016, createMockInput(['special']), level, stats);
    expect(duringCd.special).toBeNull();
    expect(player.energy).toBe(75);

    // Tick down remaining cooldown
    const remaining = player.bladeSpecialCooldown;
    player.update(remaining + 0.01, createMockInput(), level, stats);
    expect(player.bladeSpecialCooldown).toBe(0);
    expect(player.isSpecialReady('blade')).toBe(true);

    // Refuses trigger when energy is insufficient
    player.energy = BLADE_SPECIAL.energyCost - 1;
    expect(player.isSpecialReady('blade')).toBe(false);
    const lowEnergy = player.update(0.016, createMockInput(['special']), level, stats);
    expect(lowEnergy.special).toBeNull();
    expect(player.bladeSpecialCooldown).toBe(0);
    expect(player.energy).toBe(BLADE_SPECIAL.energyCost - 1);
  });

  it('triggers Whip Tormenta de Latigazos with 6 sequential strikes, finisher, slow movement, and suppression', () => {
    const level = createOpenTestLevel();
    const stats = { ...createDefaultStats(), energyRegen: 0 };
    const player = new Player(256, 256);
    player.activeWeapon = 'whip';
    player.energy = 100;
    player.aimAngle = 0;

    const strikes: WhipFlurryStrikeEvent[] = [];

    // Trigger frame: emits strike 1 immediately and suppresses normal actions
    const startOut = player.update(
      0.016,
      createMockInput(['special', 'melee', 'shoot']),
      level,
      stats,
    );
    expect(startOut.special?.kind).toBe('whip_flurry_strike');
    expect(startOut.attack).toBeNull();
    expect(startOut.shoot).toBeNull();
    expect(player.energy).toBe(100 - WHIP_SPECIAL.energyCost);
    expect(player.whipSpecialCooldown).toBeCloseTo(WHIP_SPECIAL.cooldown);
    expect(player.isWhipFlurryActive()).toBe(true);
    if (startOut.special?.kind === 'whip_flurry_strike') strikes.push(startOut.special);

    // Verify movement slowdown, weapon switch, melee, and shoot suppression while channeling
    for (let i = 0; i < 60 && player.isWhipFlurryActive(); i += 1) {
      const tick = player.update(
        0.02,
        createMockInput(['melee', 'shoot', 'switchWeapon', 'weaponBlade', 'special'], ['right']),
        level,
        stats,
      );
      expect(tick.attack).toBeNull();
      expect(tick.shoot).toBeNull();
      expect(tick.switchedWeapon).toBeNull();
      expect(player.activeWeapon).toBe('whip');
      expect(player.vx).toBeLessThanOrEqual(stats.moveSpeed * WHIP_SPECIAL.moveSpeedMult + 1e-6);
      if (tick.special?.kind === 'whip_flurry_strike') {
        strikes.push(tick.special);
      }
    }

    expect(player.isWhipFlurryActive()).toBe(false);
    expect(strikes).toHaveLength(WHIP_SPECIAL.totalStrikes);

    // Movement returns to normal speed once flurry ends
    player.update(0.1, createMockInput([], ['right']), level, stats);
    expect(player.vx).toBeGreaterThan(stats.moveSpeed * WHIP_SPECIAL.moveSpeedMult);

    for (let idx = 0; idx < strikes.length; idx += 1) {
      const strike = strikes[idx];
      const expectedIndex = idx + 1;
      const isLast = expectedIndex === WHIP_SPECIAL.totalStrikes;
      const expectedOffset = isLast
        ? 0
        : (expectedIndex % 2 === 0 ? 1 : -1) * WHIP_SPECIAL.angleJitterRad;

      expect(strike.strikeIndex).toBe(expectedIndex);
      expect(strike.totalStrikes).toBe(WHIP_SPECIAL.totalStrikes);
      expect(strike.isFinisher).toBe(isLast);
      expect(strike.angle).toBeCloseTo(expectedOffset);
      expect(strike.sweetspotStartRatio).toBeCloseTo(1 - stats.whipSweetspotRatio);

      if (isLast) {
        expect(strike.range).toBe(WHIP_SPECIAL.finisherRange);
        expect(strike.baseDamage).toBe(WHIP_SPECIAL.finisherBaseDamage);
        expect(strike.sweetspotBaseDamage).toBe(WHIP_SPECIAL.finisherSweetspotDamage);
        expect(strike.knockback).toBe(WHIP_SPECIAL.finisherKnockback);
      } else {
        expect(strike.range).toBe(WHIP_SPECIAL.strikeRange);
        expect(strike.baseDamage).toBe(WHIP_SPECIAL.strikeBaseDamage);
        expect(strike.sweetspotBaseDamage).toBe(WHIP_SPECIAL.strikeSweetspotDamage);
        expect(strike.knockback).toBe(WHIP_SPECIAL.strikeKnockback);
      }
    }

    // Confirm cooldown blocks re-trigger and insufficient energy blocks trigger
    const blockedByCd = player.update(0.016, createMockInput(['special']), level, stats);
    expect(blockedByCd.special).toBeNull();

    player.update(player.whipSpecialCooldown + 0.01, createMockInput(), level, stats);
    expect(player.whipSpecialCooldown).toBe(0);
    player.energy = WHIP_SPECIAL.energyCost - 1;
    expect(player.isSpecialReady('whip')).toBe(false);
    const blockedByEnergy = player.update(0.016, createMockInput(['special']), level, stats);
    expect(blockedByEnergy.special).toBeNull();
  });

  it('cancels active Whip flurry cleanly on dash and hurt-stun', () => {
    const level = createOpenTestLevel();
    const stats = { ...createDefaultStats(), energyRegen: 0 };

    // Cancel via dash
    const dashPlayer = new Player(256, 256);
    dashPlayer.activeWeapon = 'whip';
    dashPlayer.energy = 100;
    const startDash = dashPlayer.update(0.016, createMockInput(['special']), level, stats);
    expect(startDash.special?.kind).toBe('whip_flurry_strike');
    expect(dashPlayer.isWhipFlurryActive()).toBe(true);

    const dashCancel = dashPlayer.update(
      WHIP_SPECIAL.strikeInterval,
      createMockInput(['dash'], ['left']),
      level,
      stats,
    );
    expect(dashCancel.dashed).toBe(true);
    expect(dashCancel.special).toBeNull();
    expect(dashPlayer.isWhipFlurryActive()).toBe(false);

    // No further strikes after dash cancel
    const afterDash = dashPlayer.update(WHIP_SPECIAL.strikeInterval * 2, createMockInput(), level, stats);
    expect(afterDash.special).toBeNull();

    // Cancel via hurt-stun
    const stunPlayer = new Player(256, 256);
    stunPlayer.activeWeapon = 'whip';
    stunPlayer.energy = 100;
    const startStun = stunPlayer.update(0.016, createMockInput(['special']), level, stats);
    expect(startStun.special?.kind).toBe('whip_flurry_strike');
    expect(stunPlayer.isWhipFlurryActive()).toBe(true);

    expect(stunPlayer.takeDamage(5, 300, 270)).toBe(true);
    const stunCancel = stunPlayer.update(WHIP_SPECIAL.strikeInterval, createMockInput(), level, stats);
    expect(stunCancel.special).toBeNull();
    expect(stunPlayer.isWhipFlurryActive()).toBe(false);

    const afterStun = stunPlayer.update(WHIP_SPECIAL.strikeInterval * 2, createMockInput(), level, stats);
    expect(afterStun.special).toBeNull();
  });

  it('tracks Blade and Whip special cooldowns independently and resets them on resetAt', () => {
    const level = createOpenTestLevel();
    const stats = { ...createDefaultStats(), energyRegen: 0 };
    const player = new Player(256, 256);
    player.activeWeapon = 'blade';
    player.energy = 100;

    // Trigger Blade special
    const bladeOut = player.update(0.016, createMockInput(['special']), level, stats);
    expect(bladeOut.special?.kind).toBe('blade_fan');
    expect(player.getSpecialCooldown('blade')).toBeCloseTo(BLADE_SPECIAL.cooldown);
    expect(player.getSpecialCooldown('whip')).toBe(0);
    expect(player.isSpecialReady('blade')).toBe(false);
    expect(player.isSpecialReady('whip')).toBe(true);

    // Switch to Whip and trigger Whip special immediately
    const switchOut = player.update(0.016, createMockInput(['weaponWhip']), level, stats);
    expect(switchOut.switchedWeapon).toBe('whip');
    const whipOut = player.update(0.016, createMockInput(['special']), level, stats);
    expect(whipOut.special?.kind).toBe('whip_flurry_strike');
    expect(player.getSpecialCooldown('whip')).toBeCloseTo(WHIP_SPECIAL.cooldown);
    expect(player.getSpecialCooldown('blade')).toBeCloseTo(BLADE_SPECIAL.cooldown - 0.032, 3);

    // Reset clears both cooldowns and active flurry
    player.resetAt(256, 256, true);
    expect(player.getSpecialCooldown('blade')).toBe(0);
    expect(player.getSpecialCooldown('whip')).toBe(0);
    expect(player.isWhipFlurryActive()).toBe(false);
    expect(player.isSpecialReady('blade')).toBe(true);
    expect(player.isSpecialReady('whip')).toBe(true);
  });
});
