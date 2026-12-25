import { describe, expect, it } from 'vitest';
import {
  BRANCH_CATALOG,
  ELEMENT_CATALOG,
  MAX_BRANCH_RANK,
  RELIC_CATALOG,
  STAT_CAPS,
  WEAPON_CATALOG,
  WEAPON_ORDER,
  PlayerBuild,
} from '../stats';
import {
  BASE_ORB_PICKUP_VALUE,
  BETWEEN_ARENA_HEAL_RATIO,
  DETONATION_BASE_DAMAGE,
  ENERGY_PICKUP_AMOUNT,
  HEART_HEAL_AMOUNT,
  MAX_ORB_PICKUP_VALUE,
  PARRY_BASE_DAMAGE,
  VAPOR_BASE_DAMAGE,
  getArenaClearOrbBonus,
  getArenaClearScoreBonus,
  getHazardDamage,
  getOrbPickupValue,
  rollEnemyOrbDropCount,
} from '../economy';
import { BuildMenuController } from '../../render/buildMenu';

function createMockCanvasContext(capturedTexts: string[] = []): CanvasRenderingContext2D {
  const noop = () => {};
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    save: noop,
    restore: noop,
    fillRect: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    arcTo: noop,
    arc: noop,
    fill: noop,
    stroke: noop,
    fillText: (text: string) => {
      capturedTexts.push(text);
    },
    measureText: (text: string) => ({ width: text.length * 6.5 }),
  };
  return ctx as unknown as CanvasRenderingContext2D;
}

describe('PlayerBuild — base stats & reset', () => {
  it('starts with exact x5 RPG base stats and default unlocked elements', () => {
    const build = new PlayerBuild();
    const stats = build.getStats();

    expect(stats.maxHp).toBe(300);
    expect(stats.meleeDamageMult).toBe(1.0);
    expect(stats.rangedDamageMult).toBe(1.0);
    expect(stats.elementalDamageMult).toBe(1.0);
    expect(stats.critChance).toBe(0.05);
    expect(stats.critMult).toBe(1.5);
    expect(stats.whipSweetspotRatio).toBe(0.42);
    expect(stats.whipCritBonus).toBe(0);
    expect(stats.maxEnergy).toBe(100);
    expect(stats.energyRegen).toBe(12);
    expect(stats.moveSpeed).toBe(240);
    expect(stats.dashCooldown).toBe(0.55);
    expect(stats.invulnDuration).toBe(1.0);
    expect(stats.parryDamageMult).toBe(1.0);
    expect(stats.dashDamage).toBe(0);
    expect(stats.hasReflejoViscoso).toBe(false);
    expect(stats.hasInerciaElastica).toBe(false);
    expect(stats.hasFrenesiAmbar).toBe(false);
    expect(stats.hasDashOfensivo).toBe(false);

    expect(build.orbs).toBe(0);
    expect(build.maxRelicSlots).toBe(3);
    expect([...build.unlockedElements].sort()).toEqual(['acid', 'magma', 'none']);
    expect(build.getUnlockedWeapons()).toEqual(['blade']);
    expect(build.isWeaponUnlocked('blade')).toBe(true);
    expect(build.isWeaponUnlocked('whip')).toBe(false);
    expect(build.isWeaponUnlocked('hammer')).toBe(false);
    expect(build.isWeaponUnlocked('boomerang')).toBe(false);
    expect(build.bladeElement).toBe('none');
    expect(build.whipElement).toBe('none');
    expect(build.weaponElements).toEqual({
      blade: 'none',
      whip: 'none',
      hammer: 'none',
      boomerang: 'none',
    });
  });

  it('reset() restores all fields to initial state', () => {
    const build = new PlayerBuild();
    build.addOrbs(1000);
    build.upgradeBranch('medula');
    build.buyOrToggleRelic('reflejo_viscoso');
    build.selectWeaponElement('blade', 'cryo');
    build.selectWeaponElement('whip', 'voltaic');
    build.buyWeapon('whip');
    build.buyWeapon('hammer');
    build.selectWeaponElement('hammer', 'magma');
    build.triggerParry();
    build.killSprintTimer = 1.5;

    build.reset();

    expect(build.orbs).toBe(0);
    expect(build.branches).toEqual({ ambar: 0, cobalto: 0, medula: 0 });
    expect(build.unlockedRelics.size).toBe(0);
    expect(build.equippedRelics).toEqual([]);
    expect([...build.unlockedElements].sort()).toEqual(['acid', 'magma', 'none']);
    expect(build.getUnlockedWeapons()).toEqual(['blade']);
    expect(build.bladeElement).toBe('none');
    expect(build.whipElement).toBe('none');
    expect(build.weaponElements).toEqual({
      blade: 'none',
      whip: 'none',
      hammer: 'none',
      boomerang: 'none',
    });
    expect(build.parryGuaranteedCrit).toBe(false);
    expect(build.killSprintTimer).toBe(0);
    expect(build.getStats().maxHp).toBe(300);
  });
});

describe('PlayerBuild — Proposal A branches', () => {
  it('exposes Spanish metadata for all 3 branches', () => {
    expect(BRANCH_CATALOG.ambar.name).toBe('Ámbar (Brutalidad)');
    expect(BRANCH_CATALOG.cobalto.name).toBe('Cobalto (Fluido)');
    expect(BRANCH_CATALOG.medula.name).toBe('Médula (Supervivencia)');
  });

  it('rejects upgrade when orbs are insufficient and ignores non-positive addOrbs', () => {
    const build = new PlayerBuild();
    build.addOrbs(-50);
    build.addOrbs(0);
    build.addOrbs(NaN);
    build.addOrbs(39.9);
    expect(build.orbs).toBe(39);
    expect(build.getBranchCost('ambar')).toBe(40);

    const res = build.upgradeBranch('ambar');
    expect(res).toEqual({ ok: false, hpDelta: 0, reason: 'Orbes insuficientes' });
    expect(build.branches.ambar).toBe(0);
    expect(build.orbs).toBe(39);
  });

  it('applies escalating cost formula 40 + rank * 30 and enforces max rank 10', () => {
    const build = new PlayerBuild();
    const expectedCosts = [40, 70, 100, 130, 160, 190, 220, 250, 280, 310];
    expect(MAX_BRANCH_RANK).toBe(10);
    build.addOrbs(2000);

    for (let rank = 0; rank < 10; rank += 1) {
      expect(build.getBranchCost('ambar')).toBe(expectedCosts[rank]);
      const res = build.upgradeBranch('ambar');
      expect(res).toEqual({ ok: true, hpDelta: 0 });
    }

    expect(build.branches.ambar).toBe(10);
    expect(build.orbs).toBe(2000 - expectedCosts.reduce((a, b) => a + b, 0));

    const overCap = build.upgradeBranch('ambar');
    expect(overCap.ok).toBe(false);
    expect(overCap.hpDelta).toBe(0);
    expect(build.branches.ambar).toBe(10);
  });

  it('scales ambar, cobalto and medula accurately with exact hpDelta', () => {
    const build = new PlayerBuild();
    build.addOrbs(5000);

    for (let i = 0; i < 3; i += 1) {
      expect(build.upgradeBranch('ambar').hpDelta).toBe(0);
      expect(build.upgradeBranch('cobalto').hpDelta).toBe(0);
      expect(build.upgradeBranch('medula')).toEqual({ ok: true, hpDelta: 50 });
    }

    const stats = build.getStats();
    expect(stats.meleeDamageMult).toBe(1.36);
    expect(stats.critMult).toBe(1.74);
    expect(stats.rangedDamageMult).toBe(1.42);
    expect(stats.elementalDamageMult).toBe(1.42);
    expect(stats.maxEnergy).toBe(136);
    expect(stats.energyRegen).toBe(18);
    expect(stats.maxHp).toBe(450);
    expect(stats.moveSpeed).toBe(258);
    expect(stats.dashCooldown).toBe(0.484);
    expect(stats.parryDamageMult).toBe(1.36);
  });
});

describe('PlayerBuild — soft caps', () => {
  it('enforces critMult <= 2.75, dashCooldown >= 0.32, moveSpeed <= 320', () => {
    const build = new PlayerBuild();
    build.addOrbs(10000);

    for (let i = 0; i < 10; i += 1) {
      build.upgradeBranch('ambar');
      build.upgradeBranch('medula');
    }
    build.buyOrToggleRelic('espina');
    build.buyOrToggleRelic('inercia_elastica');
    build.buyOrToggleRelic('frenesi_ambar');
    build.triggerWhipKill();

    const stats = build.getStats(6);
    // Raw critMult: 1.5 + 0.8 + 0.25 = 2.55 (<= 2.75 cap)
    expect(stats.critMult).toBeLessThanOrEqual(2.75);
    expect(stats.critMult).toBe(2.55);
    // Raw dashCooldown: 0.55 * (1 - 0.40) = 0.33 (>= 0.32 floor)
    expect(stats.dashCooldown).toBeGreaterThanOrEqual(0.32);
    expect(stats.dashCooldown).toBe(0.33);
    // Raw moveSpeed: 240 * (1 + 0.25 + 0.15 + 0.10) = 360 -> clamped to 320
    expect(stats.moveSpeed).toBe(320);

    // Explicitly verify critMult cap and dashCooldown floor defensively
    build.branches.ambar = 20;
    build.branches.medula = 15;
    expect(build.getStats().critMult).toBe(2.75);
    expect(build.getStats().dashCooldown).toBe(0.32);
  });

  it('enforces critChance <= 0.55 (including combo finisher bonus), moveSpeed >= 180 and maxHp >= 100', () => {
    const build = new PlayerBuild();
    build.addOrbs(1000);
    build.buyOrToggleRelic('espina');
    build.buyOrToggleRelic('frenesi_ambar');

    expect(STAT_CAPS.critChanceMax).toBe(0.55);
    // Raw critChance at combo 4+: 0.05 + 0.16 + 0.15 = 0.36
    expect(build.getStats(4).critChance).toBe(0.36);

    // With combo finisher +0.15 -> 0.51 (within 0.55 cap)
    const missAboveFinisher = build.rollDamage({
      baseDamage: 10,
      kind: 'melee',
      comboCount: 4,
      isComboFinisher: true,
      rng: () => 0.52,
    });
    expect(missAboveFinisher.isCrit).toBe(false);

    const hitUnderCap = build.rollDamage({
      baseDamage: 10,
      kind: 'melee',
      comboCount: 4,
      isComboFinisher: true,
      rng: () => 0.5,
    });
    expect(hitUnderCap.isCrit).toBe(true);

    // Verify moveSpeed >= 180 and maxHp >= 100 floors defensively
    build.branches.medula = -10;
    const lowStats = build.getStats();
    expect(lowStats.moveSpeed).toBe(180);
    expect(lowStats.maxHp).toBe(100);
  });
});

describe('PlayerBuild — Proposal B relics', () => {
  it('handles purchase, auto-equip, 3-slot limit, unequip, and re-equip without repaying', () => {
    const build = new PlayerBuild();
    expect(build.buyOrToggleRelic('espina')).toEqual({
      ok: false,
      action: 'failed',
      hpDelta: 0,
      reason: 'Orbes insuficientes',
    });

    build.addOrbs(500);

    // 1. Espina: -50 HP delta, +0.16 critChance, +0.25 critMult
    const r1 = build.buyOrToggleRelic('espina');
    expect(r1).toEqual({ ok: true, action: 'bought_equipped', hpDelta: -50 });
    expect(build.getStats().maxHp).toBe(250);
    expect(build.getStats().critChance).toBe(0.21);
    expect(build.getStats().critMult).toBe(1.75);

    // 2. Corazón Espeso: +100 HP delta, -8% speed, +0.35s invuln
    const r2 = build.buyOrToggleRelic('corazon_espeso');
    expect(r2).toEqual({ ok: true, action: 'bought_equipped', hpDelta: 100 });
    expect(build.getStats().maxHp).toBe(350);
    expect(build.getStats().moveSpeed).toBe(220.8);
    expect(build.getStats().invulnDuration).toBe(1.35);

    // 3. Punta Resonante: sweetspot 0.56, whipCritBonus 0.20
    const r3 = build.buyOrToggleRelic('punta_resonante');
    expect(r3).toEqual({ ok: true, action: 'bought_equipped', hpDelta: 0 });
    expect(build.getStats().whipSweetspotRatio).toBe(0.56);
    expect(build.getStats().whipCritBonus).toBe(0.2);
    expect(build.equippedRelics.length).toBe(3);

    // 4. Buying 4th relic when 3/3 full unlocks it without equipping
    const orbsBefore = build.orbs;
    const r4 = build.buyOrToggleRelic('dash_ofensivo');
    expect(r4.ok).toBe(true);
    expect(r4.action).toBe('bought');
    expect(r4.hpDelta).toBe(0);
    expect(build.orbs).toBe(orbsBefore - RELIC_CATALOG.dash_ofensivo.cost);
    expect(build.unlockedRelics.has('dash_ofensivo')).toBe(true);
    expect(build.hasRelic('dash_ofensivo')).toBe(false);
    expect(build.getStats().dashDamage).toBe(0);

    // Trying to equip 4th unlocked relic while full fails
    const equipFail = build.buyOrToggleRelic('dash_ofensivo');
    expect(equipFail.ok).toBe(false);
    expect(equipFail.action).toBe('failed');

    // Unequip espina -> +50 HP delta, frees a slot
    const unequip = build.buyOrToggleRelic('espina');
    expect(unequip).toEqual({ ok: true, action: 'unequipped', hpDelta: 50 });
    expect(build.equippedRelics.length).toBe(2);

    // Equip dash_ofensivo without repaying orbs
    const orbsAfterUnequip = build.orbs;
    const equipOk = build.buyOrToggleRelic('dash_ofensivo');
    expect(equipOk).toEqual({ ok: true, action: 'equipped', hpDelta: 0 });
    expect(build.orbs).toBe(orbsAfterUnequip);
    expect(build.getStats().dashDamage).toBe(75);
    expect(build.getStats().hasDashOfensivo).toBe(true);
  });
});

describe('PlayerBuild — conditional crits, triggers & damage rolls', () => {
  it('reflejo_viscoso grants +30 energy on parry and a single guaranteed crit', () => {
    const build = new PlayerBuild();
    expect(build.triggerParry()).toBe(0);
    expect(build.parryGuaranteedCrit).toBe(false);

    build.addOrbs(100);
    build.buyOrToggleRelic('reflejo_viscoso');
    expect(build.triggerParry()).toBe(30);
    expect(build.parryGuaranteedCrit).toBe(true);

    const firstHit = build.rollDamage({
      baseDamage: 10,
      kind: 'melee',
      weapon: 'blade',
      rng: () => 0.99,
    });
    expect(firstHit).toEqual({
      damage: 15,
      isCrit: true,
      element: 'none',
      consumedParryCrit: true,
    });
    expect(build.parryGuaranteedCrit).toBe(false);

    const secondHit = build.rollDamage({
      baseDamage: 10,
      kind: 'melee',
      weapon: 'blade',
      rng: () => 0.99,
    });
    expect(secondHit).toEqual({
      damage: 10,
      isCrit: false,
      element: 'none',
      consumedParryCrit: false,
    });
  });

  it('whip sweetspot guarantees crit and applies whipCritBonus from punta_resonante', () => {
    const build = new PlayerBuild();
    build.addOrbs(100);
    build.buyOrToggleRelic('punta_resonante');
    build.selectWeaponElement('whip', 'magma');

    const roll = build.rollDamage({
      baseDamage: 20,
      kind: 'melee',
      weapon: 'whip',
      isWhipSweetspot: true,
      rng: () => 0.99,
    });
    // 20 * (1.5 + 0.20) = 34
    expect(roll).toEqual({
      damage: 34,
      isCrit: true,
      element: 'magma',
      consumedParryCrit: false,
    });
  });

  it('frenesi_ambar activates only at comboCount >= 4', () => {
    const build = new PlayerBuild();
    build.addOrbs(100);
    build.buyOrToggleRelic('frenesi_ambar');

    expect(build.getStats(3).critChance).toBe(0.05);
    expect(build.getStats(3).moveSpeed).toBe(240);

    expect(build.getStats(4).critChance).toBe(0.2);
    expect(build.getStats(4).moveSpeed).toBe(264);
  });

  it('applies Acid corrosion (1.25x) and minimum integer damage of 1', () => {
    const build = new PlayerBuild();
    const corroded = build.rollDamage({
      baseDamage: 20,
      kind: 'ranged',
      targetCorroded: true,
      rng: () => 0.99,
    });
    expect(corroded.damage).toBe(25);
    expect(corroded.isCrit).toBe(false);

    const zeroBase = build.rollDamage({
      baseDamage: 0,
      kind: 'dash',
      rng: () => 0.99,
    });
    expect(zeroBase.damage).toBe(1);
  });

  it('inercia_elastica reduces dash CD by 0.25s and activates 1.5s sprint that decays', () => {
    const build = new PlayerBuild();
    expect(build.triggerWhipKill()).toEqual({ dashCooldownReduction: 0 });
    expect(build.killSprintTimer).toBe(0);

    build.addOrbs(100);
    build.buyOrToggleRelic('inercia_elastica');

    expect(build.triggerWhipKill()).toEqual({ dashCooldownReduction: 0.25 });
    expect(build.killSprintTimer).toBe(1.5);
    expect(build.getStats().moveSpeed).toBe(276);

    build.updateTimers(1.0);
    expect(build.killSprintTimer).toBe(0.5);
    expect(build.getStats().moveSpeed).toBe(276);

    build.updateTimers(0.6);
    expect(build.killSprintTimer).toBe(0);
    expect(build.getStats().moveSpeed).toBe(240);
  });

  it('applies kind multipliers accurately for melee, ranged, parry and dash', () => {
    const build = new PlayerBuild();
    build.addOrbs(500);
    build.upgradeBranch('ambar'); // +12% melee, +0.08 critMult
    build.upgradeBranch('cobalto'); // +14% ranged/elem
    build.upgradeBranch('medula'); // +12% parry

    expect(build.rollDamage({ baseDamage: 100, kind: 'melee', rng: () => 0.99 }).damage).toBe(112);
    expect(build.rollDamage({ baseDamage: 100, kind: 'ranged', rng: () => 0.99 }).damage).toBe(114);
    expect(build.rollDamage({ baseDamage: 100, kind: 'parry', rng: () => 0.99 }).damage).toBe(112);
    expect(build.rollDamage({ baseDamage: 75, kind: 'dash', rng: () => 0.99 }).damage).toBe(75);
  });
});

describe('PlayerBuild — independent elemental infusions', () => {
  it('supports default free elements and unlocks cryo/voltaic for 45 orbs independently per weapon', () => {
    const build = new PlayerBuild();
    expect(ELEMENT_CATALOG.cryo.cost).toBe(45);
    expect(ELEMENT_CATALOG.voltaic.cost).toBe(45);

    expect(build.selectWeaponElement('blade', 'acid')).toEqual({ ok: true });
    expect(build.selectWeaponElement('whip', 'magma')).toEqual({ ok: true });
    expect(build.bladeElement).toBe('acid');
    expect(build.whipElement).toBe('magma');

    // Locked without enough orbs
    build.addOrbs(40);
    expect(build.selectWeaponElement('blade', 'cryo')).toEqual({
      ok: false,
      reason: 'Orbes insuficientes',
    });
    expect(build.bladeElement).toBe('acid');

    // Unlock cryo on blade (leaves whip as magma)
    build.addOrbs(50); // total 90
    expect(build.selectWeaponElement('blade', 'cryo')).toEqual({
      ok: true,
      unlockedNow: true,
    });
    expect(build.orbs).toBe(45);
    expect(build.bladeElement).toBe('cryo');
    expect(build.whipElement).toBe('magma');

    // Unlock voltaic on whip (leaves blade as cryo)
    expect(build.selectWeaponElement('whip', 'voltaic')).toEqual({
      ok: true,
      unlockedNow: true,
    });
    expect(build.orbs).toBe(0);
    expect(build.bladeElement).toBe('cryo');
    expect(build.whipElement).toBe('voltaic');

    // Re-selecting already unlocked cryo on whip costs 0
    expect(build.selectWeaponElement('whip', 'cryo')).toEqual({ ok: true });
    expect(build.whipElement).toBe('cryo');

    // Also works independently on hammer and boomerang
    expect(build.selectWeaponElement('hammer', 'magma')).toEqual({ ok: true });
    expect(build.selectWeaponElement('boomerang', 'voltaic')).toEqual({ ok: true });
    expect(build.getWeaponElement('blade')).toBe('cryo');
    expect(build.getWeaponElement('whip')).toBe('cryo');
    expect(build.getWeaponElement('hammer')).toBe('magma');
    expect(build.getWeaponElement('boomerang')).toBe('voltaic');
  });
});

describe('PlayerBuild — 4-weapon unlock catalog & purchase', () => {
  it('starts with only blade unlocked and unlocks whip, hammer, boomerang via buyWeapon', () => {
    const build = new PlayerBuild();
    expect(WEAPON_ORDER).toEqual(['blade', 'whip', 'hammer', 'boomerang']);
    expect(WEAPON_CATALOG.blade.cost).toBe(0);
    expect(WEAPON_CATALOG.whip.cost).toBe(45);
    expect(WEAPON_CATALOG.hammer.cost).toBe(65);
    expect(WEAPON_CATALOG.boomerang.cost).toBe(60);

    // Already owns blade
    expect(build.buyWeapon('blade')).toEqual({ ok: false, reason: 'Ya desbloqueada' });

    // Insufficient orbs for whip
    build.addOrbs(40);
    expect(build.buyWeapon('whip')).toEqual({ ok: false, reason: 'Orbes insuficientes' });
    expect(build.isWeaponUnlocked('whip')).toBe(false);

    // Buy boomerang, then whip, then hammer; getUnlockedWeapons preserves WEAPON_ORDER
    build.addOrbs(150); // total 190
    expect(build.buyWeapon('boomerang')).toEqual({ ok: true });
    expect(build.orbs).toBe(130);
    expect(build.getUnlockedWeapons()).toEqual(['blade', 'boomerang']);

    expect(build.buyWeapon('whip')).toEqual({ ok: true });
    expect(build.orbs).toBe(85);
    expect(build.getUnlockedWeapons()).toEqual(['blade', 'whip', 'boomerang']);

    expect(build.buyWeapon('hammer')).toEqual({ ok: true });
    expect(build.orbs).toBe(20);
    expect(build.getUnlockedWeapons()).toEqual(['blade', 'whip', 'hammer', 'boomerang']);

    // Duplicate purchase rejected
    expect(build.buyWeapon('hammer')).toEqual({ ok: false, reason: 'Ya desbloqueada' });
    expect(build.orbs).toBe(20);
  });
});

describe('BuildMenuController', () => {
  it('navigates tabs, selections, weapon toggle, purchases and closes via keyboard', () => {
    const build = new PlayerBuild();
    build.addOrbs(200);
    const menu = new BuildMenuController();

    expect(menu.activeTab).toBe('branches');
    expect(menu.selectedIndex).toBe(0);

    // Move down to cobalto and wrap back to ambar
    menu.handleKey('ArrowDown', build);
    expect(menu.selectedIndex).toBe(1);
    menu.handleKey('KeyS', build);
    expect(menu.selectedIndex).toBe(2);
    menu.handleKey('ArrowDown', build);
    expect(menu.selectedIndex).toBe(0);
    menu.handleKey('ArrowUp', build);
    expect(menu.selectedIndex).toBe(2); // medula

    // Purchase medula via Enter
    const buyMedula = menu.handleKey('Enter', build);
    expect(buyMedula.changed).toBe(true);
    expect(buyMedula.close).toBe(false);
    expect(buyMedula.hpDelta).toBe(50);
    expect(buyMedula.sound).toBe('upgrade');
    expect(build.branches.medula).toBe(1);

    // Switch tabs: branches -> weapons -> relics -> elements -> branches
    menu.handleKey('Tab', build);
    expect(menu.activeTab).toBe('weapons');
    expect(menu.selectedIndex).toBe(0);

    // Unlock whip from weapons tab (index 1)
    menu.handleKey('KeyS', build);
    const buyWhip = menu.handleKey('Enter', build);
    expect(buyWhip.changed).toBe(true);
    expect(build.isWeaponUnlocked('whip')).toBe(true);

    menu.handleKey('ArrowRight', build);
    expect(menu.activeTab).toBe('relics');
    expect(menu.selectedIndex).toBe(0);

    menu.handleKey('ArrowRight', build);
    expect(menu.activeTab).toBe('elements');
    expect(menu.selectedWeapon).toBe('blade');

    menu.handleKey('KeyQ', build);
    expect(menu.selectedWeapon).toBe('whip');

    // Move to acid (index 1) and infuse on whip via Space
    menu.handleKey('KeyS', build);
    const infuse = menu.handleKey('Space', build);
    expect(infuse.changed).toBe(true);
    expect(build.whipElement).toBe('acid');
    expect(build.bladeElement).toBe('none');

    // Left wraps back: elements -> relics -> weapons -> branches
    menu.handleKey('KeyA', build);
    expect(menu.activeTab).toBe('relics');
    menu.handleKey('ArrowLeft', build);
    expect(menu.activeTab).toBe('weapons');
    menu.handleKey('ArrowLeft', build);
    expect(menu.activeTab).toBe('branches');

    // Close keys
    for (const key of ['Escape', 'KeyI', 'KeyE', 'KeyP']) {
      expect(menu.handleKey(key, build).close).toBe(true);
    }
  });

  it('renders cleanly and supports mouse clicks on tabs and close button', () => {
    const build = new PlayerBuild();
    build.addOrbs(120);
    const menu = new BuildMenuController();
    const defaultTexts: string[] = [];
    const ctx = createMockCanvasContext(defaultTexts);

    // Render at 960x540 to populate hit rects across all 3 tabs
    expect(() => menu.render(ctx, 960, 540, build, 300, 0)).not.toThrow();
    expect(defaultTexts).toContain('ALTAR DE EVOLUCIÓN');
    expect(defaultTexts).toContain('[I / E / ESC] Cerrar');
    expect(defaultTexts).toContain('Rango 0/10');

    // Click Close button inside header top-right (modal spans x=40..920, y=28..512)
    const closeClick = menu.handleClick(850, 52, build);
    expect(closeClick.close).toBe(true);

    // Click Armas tab (2nd tab in right pane)
    const weaponsClick = menu.handleClick(550, 104, build);
    expect(weaponsClick.changed).toBe(true);
    expect(menu.activeTab).toBe('weapons');
    expect(() => menu.render(ctx, 960, 540, build, 300, 4)).not.toThrow();

    // Click Reliquias tab (3rd tab in right pane)
    const tabClick = menu.handleClick(690, 104, build);
    expect(tabClick.changed).toBe(true);
    expect(menu.activeTab).toBe('relics');
    expect(() => menu.render(ctx, 960, 540, build, 300, 4)).not.toThrow();

    // Click Elementos tab (4th tab in right pane)
    const elemClick = menu.handleClick(830, 104, build);
    expect(elemClick.changed).toBe(true);
    expect(menu.activeTab).toBe('elements');
    expect(() => menu.render(ctx, 960, 540, build, 300, 4)).not.toThrow();

    menu.reset();
    expect(menu.activeTab).toBe('branches');
    expect(menu.selectedIndex).toBe(0);
    expect(menu.selectedWeapon).toBe('blade');
    expect(menu.statusMessage).toBe('');
  });

  it('renders post-arena shop header, continue button and footer hint with shopContext', () => {
    const build = new PlayerBuild();
    build.addOrbs(150);
    const menu = new BuildMenuController();
    const texts: string[] = [];
    const ctx = createMockCanvasContext(texts);

    menu.render(ctx, 960, 540, build, 250, 0, {
      clearedArena: 1,
      nextArena: 2,
      isBetweenArenas: true,
    });

    expect(texts).toContain('TIENDA · ARENA 1 DESPEJADA');
    expect(texts).toContain('Continuar → Arena 2 [ESC]');
    expect(texts).toContain('Mejora tu Goop antes de entrar a la Arena 2.');
    expect(texts).not.toContain('ALTAR DE EVOLUCIÓN');

    // Click the wider amber-gold continue button (x=680..904, y=38..66)
    expect(menu.handleClick(720, 52, build).close).toBe(true);
  });
});

describe('economy helpers', () => {
  it('exports the x5 RPG endless economy constants', () => {
    expect(BASE_ORB_PICKUP_VALUE).toBe(4);
    expect(MAX_ORB_PICKUP_VALUE).toBe(10);
    expect(HEART_HEAL_AMOUNT).toBe(100);
    expect(ENERGY_PICKUP_AMOUNT).toBe(45);
    expect(BETWEEN_ARENA_HEAL_RATIO).toBe(0.25);
    expect(PARRY_BASE_DAMAGE).toBe(150);
    expect(VAPOR_BASE_DAMAGE).toBe(125);
    expect(DETONATION_BASE_DAMAGE).toBe(115);
  });

  it('scales orb pickup value from 4 up to cap 10 every 3 arenas', () => {
    expect(getOrbPickupValue(0)).toBe(4);
    expect(getOrbPickupValue(1)).toBe(4);
    expect(getOrbPickupValue(3)).toBe(4);
    expect(getOrbPickupValue(4)).toBe(5);
    expect(getOrbPickupValue(7)).toBe(6);
    expect(getOrbPickupValue(19)).toBe(10);
    expect(getOrbPickupValue(50)).toBe(10);
  });

  it('computes arena clear orb and score bonuses', () => {
    expect(getArenaClearOrbBonus(0)).toBe(20);
    expect(getArenaClearOrbBonus(1)).toBe(20);
    expect(getArenaClearOrbBonus(2)).toBe(25);
    expect(getArenaClearOrbBonus(5)).toBe(40);

    expect(getArenaClearScoreBonus(1, 300)).toBe(950);
    expect(getArenaClearScoreBonus(2, -10)).toBe(800);
    expect(getArenaClearScoreBonus(3, 142.6)).toBe(1093);
  });

  it('rolls enemy orb drop counts by enemy kind and rng', () => {
    expect(rollEnemyOrbDropCount('boss', () => 0.99)).toBe(6);
    expect(rollEnemyOrbDropCount('grinch_boss', () => 0.99)).toBe(6);
    expect(rollEnemyOrbDropCount('charger', () => 0.99)).toBe(2);
    expect(rollEnemyOrbDropCount('bulwark', () => 0.99)).toBe(2);
    expect(rollEnemyOrbDropCount('crawler', () => 0.54)).toBe(1);
    expect(rollEnemyOrbDropCount('crawler', () => 0.55)).toBe(0);
    expect(rollEnemyOrbDropCount('spitter', () => 0.1)).toBe(1);
  });

  it('scales hazard damage with arena number', () => {
    expect(getHazardDamage(0)).toBe(38);
    expect(getHazardDamage(1)).toBe(38);
    expect(getHazardDamage(2)).toBe(45);
    expect(getHazardDamage(5)).toBe(66);
  });
});
