import { describe, expect, it } from 'vitest';
import { InputManager } from '../../engine/input';
import { normalize } from '../../engine/math';
import type { ParsedLevel } from '../../engine/types';
import { Enemy } from '../../entities/enemy';
import { Player, createDefaultStats, type WhipFlurryStrikeEvent } from '../../entities/player';
import {
  BLADE_SPECIAL,
  BOOMERANG_SPECIAL,
  HAMMER_SPECIAL,
  WEAPON_CHARGE_DURATION,
  WHIP_SPECIAL,
  getWeaponSpecialConfig,
} from '../specials';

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

function chargeWeaponSpecial(
  player: Player,
  level: ParsedLevel,
  stats: ReturnType<typeof createDefaultStats>,
  extraPressedOnTrigger: string[] = [],
) {
  // Hold melee in small steps until charge reaches WEAPON_CHARGE_DURATION
  const stepDt = 0.05;
  let elapsed = 0;
  while (elapsed + stepDt < WEAPON_CHARGE_DURATION) {
    const mid = player.update(stepDt, createMockInput([], ['melee']), level, stats);
    expect(mid.special).toBeNull();
    elapsed += stepDt;
  }
  const remaining = WEAPON_CHARGE_DURATION - elapsed + 0.005;
  return player.update(remaining, createMockInput(extraPressedOnTrigger, ['melee']), level, stats);
}

describe('Weapon Specials (Hold-to-Charge)', () => {
  it('returns the matching special configuration for each weapon with x5 RPG damages', () => {
    expect(WEAPON_CHARGE_DURATION).toBe(0.42);
    expect(getWeaponSpecialConfig('blade')).toBe(BLADE_SPECIAL);
    expect(getWeaponSpecialConfig('whip')).toBe(WHIP_SPECIAL);
    expect(getWeaponSpecialConfig('hammer')).toBe(HAMMER_SPECIAL);
    expect(getWeaponSpecialConfig('boomerang')).toBe(BOOMERANG_SPECIAL);
    expect(BLADE_SPECIAL.waveBaseDamage).toBe(135);
    expect(WHIP_SPECIAL.strikeBaseDamage).toBe(55);
    expect(WHIP_SPECIAL.strikeSweetspotDamage).toBe(80);
    expect(WHIP_SPECIAL.finisherBaseDamage).toBe(125);
    expect(WHIP_SPECIAL.finisherSweetspotDamage).toBe(175);
    expect(HAMMER_SPECIAL.baseDamage).toBe(225);
    expect(HAMMER_SPECIAL.staggerDuration).toBe(1.45);
    expect(BOOMERANG_SPECIAL.baseDamage).toBe(95);
    expect(BOOMERANG_SPECIAL.count).toBe(3);

    const player = new Player(256, 256);
    const defaultStats = createDefaultStats();
    expect(player.maxHp).toBe(defaultStats.maxHp);
    expect(player.hp).toBe(player.maxHp);
  });

  it('does NOT trigger weapon special on pressing special; normal melee tap still swings immediately', () => {
    const level = createOpenTestLevel();
    const stats = { ...createDefaultStats(), energyRegen: 0 };
    const player = new Player(256, 256);
    player.activeWeapon = 'blade';
    player.energy = 100;

    // Pressing 'special' triggers class ability, NOT weapon special or elemental magic
    const specialPressOut = player.update(0.016, createMockInput(['special']), level, stats);
    expect(specialPressOut.special).toBeNull();
    expect(specialPressOut.magic).toBeNull();
    expect(specialPressOut.classAbility).not.toBeNull();
    expect(player.bladeSpecialCooldown).toBe(0);

    // Normal tap of 'melee' swings immediately and does not trigger special
    const tapOut = player.update(0.016, createMockInput(['melee'], ['melee']), level, stats);
    expect(tapOut.attack).not.toBeNull();
    expect(tapOut.special).toBeNull();
    expect(player.getWeaponChargeRatio()).toBeGreaterThan(0);

    // Releasing melee resets charge ratio to 0
    player.update(0.016, createMockInput([], []), level, stats);
    expect(player.getWeaponChargeRatio()).toBe(0);
  });

  it('triggers Blade Corte Abanico via hold-to-charge, consumes energy, applies cooldown, refuses re-trigger, and recovers', () => {
    const level = createOpenTestLevel();
    const stats = { ...createDefaultStats(), energyRegen: 0 };
    const player = new Player(256, 256);
    player.activeWeapon = 'blade';
    player.energy = 100;
    player.aimAngle = 0;

    expect(player.isSpecialReady('blade')).toBe(true);
    expect(player.getSpecialMaxCooldown('blade')).toBe(BLADE_SPECIAL.cooldown);
    expect(player.getSpecialEnergyCost('blade')).toBe(BLADE_SPECIAL.energyCost);

    const out = chargeWeaponSpecial(player, level, stats);
    expect(out.special).not.toBeNull();
    expect(out.special?.kind).toBe('blade_fan');
    if (out.special?.kind !== 'blade_fan') return;

    expect(out.special.weapon).toBe('blade');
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
    expect(player.weaponChargeTimer).toBe(0);
    expect(player.comboStep).toBe(3);
    expect(player.vx).toBeGreaterThan(0);
    expect(player.isSpecialReady('blade')).toBe(false);

    // Refuses charge/re-trigger during cooldown
    const duringCd = player.update(WEAPON_CHARGE_DURATION + 0.05, createMockInput([], ['melee']), level, stats);
    expect(duringCd.special).toBeNull();
    expect(player.weaponChargeTimer).toBe(0);
    expect(player.energy).toBe(75);

    // Tick down remaining cooldown
    const remaining = player.bladeSpecialCooldown;
    player.update(remaining + 0.01, createMockInput(), level, stats);
    expect(player.bladeSpecialCooldown).toBe(0);
    expect(player.isSpecialReady('blade')).toBe(true);

    // Refuses trigger when energy is insufficient
    player.energy = BLADE_SPECIAL.energyCost - 1;
    expect(player.isSpecialReady('blade')).toBe(false);
    const lowEnergy = player.update(WEAPON_CHARGE_DURATION + 0.05, createMockInput([], ['melee']), level, stats);
    expect(lowEnergy.special).toBeNull();
    expect(player.bladeSpecialCooldown).toBe(0);
    expect(player.energy).toBe(BLADE_SPECIAL.energyCost - 1);
  });

  it('triggers Whip Tormenta de Latigazos via hold-to-charge with 6 sequential strikes, finisher, slow movement, and suppression', () => {
    const level = createOpenTestLevel();
    const stats = { ...createDefaultStats(), energyRegen: 0 };
    const player = new Player(256, 256);
    player.activeWeapon = 'whip';
    player.energy = 100;
    player.aimAngle = 0;

    const strikes: WhipFlurryStrikeEvent[] = [];

    // Charge to trigger frame: emits strike 1 immediately and suppresses normal actions
    const startOut = chargeWeaponSpecial(player, level, stats, ['melee', 'shoot']);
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
        createMockInput(['melee', 'shoot', 'switchWeapon', 'weaponBlade', 'special'], ['right', 'melee']),
        level,
        stats,
      );
      expect(tick.attack).toBeNull();
      expect(tick.shoot).toBeNull();
      expect(tick.magic).toBeNull();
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
    const blockedByCd = player.update(
      WEAPON_CHARGE_DURATION + 0.05,
      createMockInput([], ['melee']),
      level,
      stats,
    );
    expect(blockedByCd.special).toBeNull();

    player.update(player.whipSpecialCooldown + 0.01, createMockInput(), level, stats);
    expect(player.whipSpecialCooldown).toBe(0);
    player.energy = WHIP_SPECIAL.energyCost - 1;
    expect(player.isSpecialReady('whip')).toBe(false);
    const blockedByEnergy = player.update(
      WEAPON_CHARGE_DURATION + 0.05,
      createMockInput([], ['melee']),
      level,
      stats,
    );
    expect(blockedByEnergy.special).toBeNull();
  });

  it('cancels active Whip flurry cleanly on dash and hurt-stun', () => {
    const level = createOpenTestLevel();
    const stats = { ...createDefaultStats(), energyRegen: 0 };

    // Cancel via dash
    const dashPlayer = new Player(256, 256);
    dashPlayer.activeWeapon = 'whip';
    dashPlayer.energy = 100;
    const startDash = chargeWeaponSpecial(dashPlayer, level, stats);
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
    const startStun = chargeWeaponSpecial(stunPlayer, level, stats);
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

    // Trigger Blade special via hold-to-charge
    const bladeOut = chargeWeaponSpecial(player, level, stats);
    expect(bladeOut.special?.kind).toBe('blade_fan');
    expect(player.getSpecialCooldown('blade')).toBeCloseTo(BLADE_SPECIAL.cooldown);
    expect(player.getSpecialCooldown('whip')).toBe(0);
    expect(player.isSpecialReady('blade')).toBe(false);
    expect(player.isSpecialReady('whip')).toBe(true);

    // Switch to Whip and trigger Whip special via hold-to-charge
    const switchOut = player.update(0.016, createMockInput(['weaponWhip']), level, stats);
    expect(switchOut.switchedWeapon).toBe('whip');
    const whipOut = chargeWeaponSpecial(player, level, stats);
    expect(whipOut.special?.kind).toBe('whip_flurry_strike');
    expect(player.getSpecialCooldown('whip')).toBeCloseTo(WHIP_SPECIAL.cooldown);
    expect(player.getSpecialCooldown('blade')).toBeLessThan(BLADE_SPECIAL.cooldown);

    // Reset clears both cooldowns, charge timer, and active flurry
    player.weaponChargeTimer = 0.2;
    player.magicCooldown = 2.0;
    player.resetAt(256, 256, true);
    expect(player.getSpecialCooldown('blade')).toBe(0);
    expect(player.getSpecialCooldown('whip')).toBe(0);
    expect(player.weaponChargeTimer).toBe(0);
    expect(player.magicCooldown).toBe(0);
    expect(player.isWhipFlurryActive()).toBe(false);
    expect(player.isSpecialReady('blade')).toBe(true);
    expect(player.isSpecialReady('whip')).toBe(true);
  });

  it('triggers Hammer normal heavy swing and Impacto Sísmico (hammer_slam) via hold-to-charge', () => {
    const level = createOpenTestLevel();
    const stats = { ...createDefaultStats(), energyRegen: 0 };
    const player = new Player(256, 256);
    player.activeWeapon = 'hammer';
    player.energy = 100;
    player.aimAngle = 0;

    // Normal melee press
    const normalOut = player.update(0.016, createMockInput(['melee'], []), level, stats);
    expect(normalOut.attack).not.toBeNull();
    expect(normalOut.attack?.kind).toBe('hammer');
    expect(normalOut.attack?.weapon).toBe('hammer');
    expect(normalOut.attack?.range).toBe(82);
    expect(normalOut.attack?.halfArc).toBe(1.25);
    expect(normalOut.attack?.baseDamage).toBe(165);
    expect(normalOut.attack?.knockback).toBe(340);

    // Charged Hammer Slam
    const slamOut = chargeWeaponSpecial(player, level, stats);
    expect(slamOut.special).not.toBeNull();
    expect(slamOut.special?.kind).toBe('hammer_slam');
    if (slamOut.special?.kind !== 'hammer_slam') return;

    expect(slamOut.special.weapon).toBe('hammer');
    expect(slamOut.special.radius).toBe(HAMMER_SPECIAL.slamRadius);
    expect(slamOut.special.baseDamage).toBe(HAMMER_SPECIAL.baseDamage);
    expect(slamOut.special.knockback).toBe(HAMMER_SPECIAL.knockback);
    expect(slamOut.special.staggerDuration).toBe(HAMMER_SPECIAL.staggerDuration);
    expect(player.energy).toBe(100 - HAMMER_SPECIAL.energyCost);
    expect(player.hammerSpecialCooldown).toBeCloseTo(HAMMER_SPECIAL.cooldown);
    expect(player.getSpecialCooldown('hammer')).toBeCloseTo(HAMMER_SPECIAL.cooldown);
    expect(player.isSpecialReady('hammer')).toBe(false);

    // Reset clears hammerSpecialCooldown
    player.resetAt(256, 256, true);
    expect(player.hammerSpecialCooldown).toBe(0);
    expect(player.isSpecialReady('hammer')).toBe(true);
  });

  it('triggers Boomerang normal throw and Trío Brillante (boomerang_cone) via hold-to-charge', () => {
    const level = createOpenTestLevel();
    const stats = { ...createDefaultStats(), energyRegen: 0 };
    const player = new Player(256, 256);
    player.activeWeapon = 'boomerang';
    player.energy = 100;
    player.aimAngle = 0.5;

    // Normal throw
    const normalOut = player.update(0.016, createMockInput(['melee'], []), level, stats);
    expect(normalOut.attack).not.toBeNull();
    expect(normalOut.attack?.kind).toBe('boomerang');
    expect(normalOut.attack?.weapon).toBe('boomerang');
    expect(normalOut.attack?.baseDamage).toBe(85);
    expect(normalOut.attack?.knockback).toBe(130);
    expect(normalOut.attack?.boomerangSpeed).toBe(490);
    expect(normalOut.attack?.boomerangMaxDist).toBe(250);
    expect(normalOut.attack?.boomerangRadius).toBe(13);

    // Charged 3-cone Boomerang special
    const coneOut = chargeWeaponSpecial(player, level, stats);
    expect(coneOut.special).not.toBeNull();
    expect(coneOut.special?.kind).toBe('boomerang_cone');
    if (coneOut.special?.kind !== 'boomerang_cone') return;

    expect(coneOut.special.weapon).toBe('boomerang');
    expect(coneOut.special.angles).toHaveLength(3);
    expect(coneOut.special.angles[0]).toBeCloseTo(0.5 - BOOMERANG_SPECIAL.spreadRad);
    expect(coneOut.special.angles[1]).toBeCloseTo(0.5);
    expect(coneOut.special.angles[2]).toBeCloseTo(0.5 + BOOMERANG_SPECIAL.spreadRad);
    expect(coneOut.special.speed).toBe(BOOMERANG_SPECIAL.speed);
    expect(coneOut.special.maxDist).toBe(BOOMERANG_SPECIAL.maxDist);
    expect(coneOut.special.radius).toBe(BOOMERANG_SPECIAL.radius);
    expect(coneOut.special.baseDamage).toBe(BOOMERANG_SPECIAL.baseDamage);
    expect(player.energy).toBe(100 - BOOMERANG_SPECIAL.energyCost);
    expect(player.boomerangSpecialCooldown).toBeCloseTo(BOOMERANG_SPECIAL.cooldown);
    expect(player.getSpecialCooldown('boomerang')).toBeCloseTo(BOOMERANG_SPECIAL.cooldown);
    expect(player.isSpecialReady('boomerang')).toBe(false);

    player.resetAt(256, 256, true);
    expect(player.boomerangSpecialCooldown).toBe(0);
    expect(player.isSpecialReady('boomerang')).toBe(true);
  });

  it('restricts weapon switching to unlockedWeapons and cycles unlocked weapons on switchWeapon', () => {
    const level = createOpenTestLevel();
    const stats = createDefaultStats();
    const player = new Player(256, 256);
    player.activeWeapon = 'blade';

    // Only blade unlocked: cannot switch to whip/hammer/boomerang or cycle
    expect(
      player.update(0.016, createMockInput(['weaponWhip']), level, stats, 0, 0, 'acid', ['blade'])
        .switchedWeapon,
    ).toBeNull();
    expect(
      player.update(0.016, createMockInput(['weaponHammer']), level, stats, 0, 0, 'acid', ['blade'])
        .switchedWeapon,
    ).toBeNull();
    expect(
      player.update(0.016, createMockInput(['weaponBoomerang']), level, stats, 0, 0, 'acid', ['blade'])
        .switchedWeapon,
    ).toBeNull();
    expect(
      player.update(0.016, createMockInput(['switchWeapon']), level, stats, 0, 0, 'acid', ['blade'])
        .switchedWeapon,
    ).toBeNull();
    expect(player.activeWeapon).toBe('blade');

    // Unlock hammer & boomerang (whip still locked)
    const unlocked = ['blade', 'hammer', 'boomerang'] as const;
    expect(
      player.update(0.016, createMockInput(['weaponWhip']), level, stats, 0, 0, 'acid', unlocked)
        .switchedWeapon,
    ).toBeNull();
    expect(
      player.update(0.016, createMockInput(['switchWeapon']), level, stats, 0, 0, 'acid', unlocked)
        .switchedWeapon,
    ).toBe('hammer');
    expect(
      player.update(0.016, createMockInput(['switchWeapon']), level, stats, 0, 0, 'acid', unlocked)
        .switchedWeapon,
    ).toBe('boomerang');
    expect(
      player.update(0.016, createMockInput(['switchWeapon']), level, stats, 0, 0, 'acid', unlocked)
        .switchedWeapon,
    ).toBe('blade');
    expect(
      player.update(0.016, createMockInput(['weaponBoomerang']), level, stats, 0, 0, 'acid', unlocked)
        .switchedWeapon,
    ).toBe('boomerang');
    expect(player.activeWeapon).toBe('boomerang');
  });

  it('applies stagger to enemies (halved on bosses) and halts AI attacks while staggered', () => {
    const level = createOpenTestLevel();
    const targetRect = { x: 240, y: 240, w: 26, h: 28 };

    const spitter = new Enemy(1, 'spitter', 320, 256, 1, 1, 1);
    expect(spitter.staggered).toBe(false);
    spitter.applyStagger(1.45);
    expect(spitter.staggered).toBe(true);
    expect(spitter.staggerTimer).toBeCloseTo(1.45);
    spitter.vx = 200;
    const out = spitter.update(0.2, targetRect, level);
    expect(out.projectiles).toHaveLength(0);
    expect(spitter.staggerTimer).toBeCloseTo(1.25);
    expect(spitter.vx).toBeLessThan(200);

    // Boss receives 50% stagger duration
    const boss = new Enemy(2, 'boss', 360, 256, 1, 1, 1);
    boss.applyStagger(1.4);
    expect(boss.staggered).toBe(true);
    expect(boss.staggerTimer).toBeCloseTo(0.7);
  });

  it('uses expanded Sword (Blade) 3-hit combo melee ranges (76, 84, 96) and BLADE_SPECIAL.meleeArcRange (98)', () => {
    const level = createOpenTestLevel();
    const stats = { ...createDefaultStats(), energyRegen: 0 };
    const player = new Player(256, 256);
    player.activeWeapon = 'blade';
    player.energy = 100;
    player.aimAngle = 0;

    expect(BLADE_SPECIAL.meleeArcRange).toBe(98);

    // Step 1
    const step1 = player.update(0.016, createMockInput(['melee'], []), level, stats);
    expect(step1.attack).not.toBeNull();
    expect(step1.attack?.weapon).toBe('blade');
    expect(step1.attack?.comboStep).toBe(1);
    expect(step1.attack?.range).toBe(76);
    expect(step1.attack?.halfArc).toBe(0.9);
    expect(step1.attack?.baseDamage).toBe(55);
    expect(step1.attack?.knockback).toBe(210);

    // Advance past meleeCooldown (0.2s) within comboResetTimer (0.56s)
    player.update(0.22, createMockInput([], []), level, stats);

    // Step 2
    const step2 = player.update(0.016, createMockInput(['melee'], []), level, stats);
    expect(step2.attack).not.toBeNull();
    expect(step2.attack?.weapon).toBe('blade');
    expect(step2.attack?.comboStep).toBe(2);
    expect(step2.attack?.range).toBe(84);
    expect(step2.attack?.halfArc).toBe(1.0);
    expect(step2.attack?.baseDamage).toBe(95);
    expect(step2.attack?.knockback).toBe(210);

    // Advance past meleeCooldown (0.2s) within comboResetTimer (0.56s)
    player.update(0.22, createMockInput([], []), level, stats);

    // Step 3 (finisher)
    const step3 = player.update(0.016, createMockInput(['melee'], []), level, stats);
    expect(step3.attack).not.toBeNull();
    expect(step3.attack?.weapon).toBe('blade');
    expect(step3.attack?.comboStep).toBe(3);
    expect(step3.attack?.isComboFinisher).toBe(true);
    expect(step3.attack?.range).toBe(96);
    expect(step3.attack?.halfArc).toBe(1.15);
    expect(step3.attack?.baseDamage).toBe(150);
    expect(step3.attack?.knockback).toBe(320);

    // Charged Blade Fan uses expanded meleeArcRange (98)
    const fanOut = chargeWeaponSpecial(player, level, stats);
    expect(fanOut.special?.kind).toBe('blade_fan');
    if (fanOut.special?.kind === 'blade_fan') {
      expect(fanOut.special.meleeRange).toBe(98);
    }
  });
});
