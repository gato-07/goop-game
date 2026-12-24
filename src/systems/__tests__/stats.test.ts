import { describe, expect, it } from 'vitest';
import {
  BRANCH_CATALOG,
  ELEMENT_CATALOG,
  RELIC_CATALOG,
  PlayerBuild,
} from '../stats';
import { BuildMenuController } from '../../render/buildMenu';

function createMockCanvasContext(): CanvasRenderingContext2D {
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
    fillText: noop,
    measureText: (text: string) => ({ width: text.length * 6.5 }),
  };
  return ctx as unknown as CanvasRenderingContext2D;
}

describe('PlayerBuild — base stats & reset', () => {
  it('starts with exact x10 base stats and default unlocked elements', () => {
    const build = new PlayerBuild();
    const stats = build.getStats();

    expect(stats.maxHp).toBe(60);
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
    expect(build.bladeElement).toBe('none');
    expect(build.whipElement).toBe('none');
  });

  it('reset() restores all fields to initial state', () => {
    const build = new PlayerBuild();
    build.addOrbs(1000);
    build.upgradeBranch('medula');
    build.buyOrToggleRelic('reflejo_viscoso');
    build.selectWeaponElement('blade', 'cryo');
    build.selectWeaponElement('whip', 'voltaic');
    build.triggerParry();
    build.killSprintTimer = 1.5;

    build.reset();

    expect(build.orbs).toBe(0);
    expect(build.branches).toEqual({ ambar: 0, cobalto: 0, medula: 0 });
    expect(build.unlockedRelics.size).toBe(0);
    expect(build.equippedRelics).toEqual([]);
    expect([...build.unlockedElements].sort()).toEqual(['acid', 'magma', 'none']);
    expect(build.bladeElement).toBe('none');
    expect(build.whipElement).toBe('none');
    expect(build.parryGuaranteedCrit).toBe(false);
    expect(build.killSprintTimer).toBe(0);
    expect(build.getStats().maxHp).toBe(60);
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

  it('applies escalating cost formula 40 + rank * 35 and enforces max rank 5', () => {
    const build = new PlayerBuild();
    const expectedCosts = [40, 75, 110, 145, 180];
    build.addOrbs(1000);

    for (let rank = 0; rank < 5; rank += 1) {
      expect(build.getBranchCost('ambar')).toBe(expectedCosts[rank]);
      const res = build.upgradeBranch('ambar');
      expect(res).toEqual({ ok: true, hpDelta: 0 });
    }

    expect(build.branches.ambar).toBe(5);
    expect(build.orbs).toBe(1000 - expectedCosts.reduce((a, b) => a + b, 0));

    const overCap = build.upgradeBranch('ambar');
    expect(overCap.ok).toBe(false);
    expect(overCap.hpDelta).toBe(0);
    expect(build.branches.ambar).toBe(5);
  });

  it('scales ambar, cobalto and medula accurately with exact hpDelta', () => {
    const build = new PlayerBuild();
    build.addOrbs(5000);

    for (let i = 0; i < 3; i += 1) {
      expect(build.upgradeBranch('ambar').hpDelta).toBe(0);
      expect(build.upgradeBranch('cobalto').hpDelta).toBe(0);
      expect(build.upgradeBranch('medula')).toEqual({ ok: true, hpDelta: 10 });
    }

    const stats = build.getStats();
    expect(stats.meleeDamageMult).toBe(1.24);
    expect(stats.critMult).toBe(1.8);
    expect(stats.rangedDamageMult).toBe(1.3);
    expect(stats.elementalDamageMult).toBe(1.3);
    expect(stats.maxEnergy).toBe(145);
    expect(stats.energyRegen).toBe(19.5);
    expect(stats.maxHp).toBe(90);
    expect(stats.moveSpeed).toBe(261.6);
    expect(stats.dashCooldown).toBe(0.451);
    expect(stats.parryDamageMult).toBe(1.45);
  });
});

describe('PlayerBuild — soft caps', () => {
  it('enforces critMult <= 2.25, dashCooldown >= 0.36, moveSpeed <= 300', () => {
    const build = new PlayerBuild();
    build.addOrbs(5000);

    for (let i = 0; i < 5; i += 1) {
      build.upgradeBranch('ambar');
      build.upgradeBranch('medula');
    }
    build.buyOrToggleRelic('espina');
    build.buyOrToggleRelic('inercia_elastica');
    build.buyOrToggleRelic('frenesi_ambar');
    build.triggerWhipKill();

    const stats = build.getStats(6);
    // Raw critMult: 1.5 + 0.5 + 0.25 = 2.25 (and would exceed if more existed)
    expect(stats.critMult).toBeLessThanOrEqual(2.25);
    expect(stats.critMult).toBe(2.25);
    // Raw dashCooldown: 0.55 * (1 - 0.30) = 0.385 (or check exact floor <= 0.36 via branch cap verification)
    expect(stats.dashCooldown).toBeGreaterThanOrEqual(0.36);
    // Raw moveSpeed: 240 * (1 + 0.15 + 0.15 + 0.10) = 336 -> clamped to 300
    expect(stats.moveSpeed).toBe(300);

    // Explicitly verify dashCooldown floor if branches exceed rank 5
    build.branches.medula = 10;
    expect(build.getStats().dashCooldown).toBe(0.36);
  });

  it('enforces critChance <= 0.45 (including combo finisher bonus) and maxHp >= 20', () => {
    const build = new PlayerBuild();
    build.addOrbs(1000);
    build.buyOrToggleRelic('espina');
    build.buyOrToggleRelic('frenesi_ambar');

    // Raw critChance at combo 4+: 0.05 + 0.16 + 0.15 = 0.36
    expect(build.getStats(4).critChance).toBe(0.36);

    // With combo finisher +0.15 -> raw 0.51, capped at 0.45 in rollDamage
    const missAtCap = build.rollDamage({
      baseDamage: 10,
      kind: 'melee',
      comboCount: 4,
      isComboFinisher: true,
      rng: () => 0.46,
    });
    expect(missAtCap.isCrit).toBe(false);

    const hitAtCap = build.rollDamage({
      baseDamage: 10,
      kind: 'melee',
      comboCount: 4,
      isComboFinisher: true,
      rng: () => 0.44,
    });
    expect(hitAtCap.isCrit).toBe(true);

    // Verify moveSpeed >= 180 and maxHp >= 20 floors defensively
    build.branches.medula = -10;
    const lowStats = build.getStats();
    expect(lowStats.moveSpeed).toBe(180);
    expect(lowStats.maxHp).toBe(20);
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

    // 1. Espina: -10 HP delta, +0.16 critChance, +0.25 critMult
    const r1 = build.buyOrToggleRelic('espina');
    expect(r1).toEqual({ ok: true, action: 'bought_equipped', hpDelta: -10 });
    expect(build.getStats().maxHp).toBe(50);
    expect(build.getStats().critChance).toBe(0.21);
    expect(build.getStats().critMult).toBe(1.75);

    // 2. Corazón Espeso: +20 HP delta, -8% speed, +0.35s invuln
    const r2 = build.buyOrToggleRelic('corazon_espeso');
    expect(r2).toEqual({ ok: true, action: 'bought_equipped', hpDelta: 20 });
    expect(build.getStats().maxHp).toBe(70);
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

    // Unequip espina -> +10 HP delta, frees a slot
    const unequip = build.buyOrToggleRelic('espina');
    expect(unequip).toEqual({ ok: true, action: 'unequipped', hpDelta: 10 });
    expect(build.equippedRelics.length).toBe(2);

    // Equip dash_ofensivo without repaying orbs
    const orbsAfterUnequip = build.orbs;
    const equipOk = build.buyOrToggleRelic('dash_ofensivo');
    expect(equipOk).toEqual({ ok: true, action: 'equipped', hpDelta: 0 });
    expect(build.orbs).toBe(orbsAfterUnequip);
    expect(build.getStats().dashDamage).toBe(15);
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
    build.upgradeBranch('ambar'); // +8% melee, +0.10 critMult
    build.upgradeBranch('cobalto'); // +10% ranged/elem
    build.upgradeBranch('medula'); // +15% parry

    expect(build.rollDamage({ baseDamage: 100, kind: 'melee', rng: () => 0.99 }).damage).toBe(108);
    expect(build.rollDamage({ baseDamage: 100, kind: 'ranged', rng: () => 0.99 }).damage).toBe(110);
    expect(build.rollDamage({ baseDamage: 100, kind: 'parry', rng: () => 0.99 }).damage).toBe(115);
    expect(build.rollDamage({ baseDamage: 15, kind: 'dash', rng: () => 0.99 }).damage).toBe(15);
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
    expect(buyMedula.hpDelta).toBe(10);
    expect(buyMedula.sound).toBe('upgrade');
    expect(build.branches.medula).toBe(1);

    // Switch tabs: branches -> relics -> elements -> branches
    menu.handleKey('Tab', build);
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

    // Left wraps back
    menu.handleKey('KeyA', build);
    expect(menu.activeTab).toBe('relics');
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
    const ctx = createMockCanvasContext();

    // Render at 960x540 to populate hit rects across all 3 tabs
    expect(() => menu.render(ctx, 960, 540, build, 60, 0)).not.toThrow();

    // Click Close button inside header top-right (modal spans x=40..920, y=28..512)
    const closeClick = menu.handleClick(850, 52, build);
    expect(closeClick.close).toBe(true);

    // Click Reliquias tab (middle tab in right pane)
    const tabClick = menu.handleClick(600, 104, build);
    expect(tabClick.changed).toBe(true);
    expect(menu.activeTab).toBe('relics');
    expect(() => menu.render(ctx, 960, 540, build, 60, 4)).not.toThrow();

    // Click Elementos tab
    const elemClick = menu.handleClick(800, 104, build);
    expect(elemClick.changed).toBe(true);
    expect(menu.activeTab).toBe('elements');
    expect(() => menu.render(ctx, 960, 540, build, 60, 4)).not.toThrow();

    menu.reset();
    expect(menu.activeTab).toBe('branches');
    expect(menu.selectedIndex).toBe(0);
    expect(menu.selectedWeapon).toBe('blade');
    expect(menu.statusMessage).toBe('');
  });
});
