import { describe, expect, it } from 'vitest';
import {
  BRANCH_CATALOG,
  ELEMENT_CATALOG,
  MAX_BRANCH_RANK,
  RELIC_CATALOG,
  RELIC_ORDER,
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
    expect(stats.chargeDurationMult).toBe(1);
    expect(stats.specialCooldownMult).toBe(1);
    expect(stats.specialEnergyCostMult).toBe(1);
    expect(stats.magicCooldownMult).toBe(1);
    expect(stats.attackCooldownMult).toBe(1);
    expect(stats.weaponReachMult).toBe(1);
    expect(stats.knockbackMult).toBe(1);
    expect(stats.controlDurationMult).toBe(1);
    expect(stats.elementalReactionRadiusMult).toBe(1);
    expect(stats.statusBonusDamageMult).toBe(0);
    expect(stats.elementalTriggerEnergyGain).toBe(0);
    expect(stats.hasPrismaElemental).toBe(false);
    expect(stats.hasCatalizadorCaustico).toBe(false);
    expect(stats.hasImpulsoSismico).toBe(false);
    expect(stats.hasEmbestidaElemental).toBe(false);
    expect(stats.hasRitmoFrenetico).toBe(false);
    expect(stats.hasCorazonVampirico).toBe(false);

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
    build.unlockRelic('corazon_vampirico');
    build.unlockRelic('ritmo_frenetico');
    build.selectWeaponElement('blade', 'cryo');
    build.selectWeaponElement('whip', 'voltaic');
    build.buyWeapon('whip');
    build.buyWeapon('hammer');
    build.selectWeaponElement('hammer', 'magma');
    build.triggerParry();
    build.triggerKill();

    expect(build.parryGuaranteedCrit).toBe(true);
    expect(build.killSprintTimer).toBe(2.0);
    expect(build.siphonKillCounter).toBe(1);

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
    expect(build.siphonKillCounter).toBe(0);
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
    build.unlockRelic('filo_universal');
    build.unlockRelic('embestida_elemental');
    build.unlockRelic('ritmo_frenetico');
    build.triggerKill();

    const stats = build.getStats(6);
    // Raw critMult: 1.5 + 0.8 + 0.20 = 2.50 (<= 2.75 cap)
    expect(stats.critMult).toBeLessThanOrEqual(2.75);
    expect(stats.critMult).toBe(2.5);
    // Raw dashCooldown: 0.55 * (1 - 0.40) * 0.85 = 0.2805 -> clamped to 0.32
    expect(stats.dashCooldown).toBeGreaterThanOrEqual(0.32);
    expect(stats.dashCooldown).toBe(0.32);
    // Raw moveSpeed: 240 * (1 + 0.25 + 0.15) = 336 -> clamped to 320
    expect(stats.moveSpeed).toBe(320);

    // Explicitly verify critMult cap defensively
    build.branches.ambar = 20;
    expect(build.getStats().critMult).toBe(2.75);
  });

  it('enforces critChance <= 0.55 (including combo finisher bonus), moveSpeed >= 180 and maxHp >= 100', () => {
    const build = new PlayerBuild();
    build.unlockRelic('filo_universal');
    build.unlockRelic('ritmo_frenetico');

    expect(STAT_CAPS.critChanceMax).toBe(0.55);
    // Raw critChance at combo 4+: 0.05 + 0.12 + 0.15 = 0.32
    expect(build.getStats(4).critChance).toBe(0.32);

    // With combo finisher +0.15 -> 0.47 (within 0.55 cap)
    const missAboveFinisher = build.rollDamage({
      baseDamage: 10,
      kind: 'melee',
      comboCount: 4,
      isComboFinisher: true,
      rng: () => 0.48,
    });
    expect(missAboveFinisher.isCrit).toBe(false);

    const hitUnderCap = build.rollDamage({
      baseDamage: 10,
      kind: 'melee',
      comboCount: 4,
      isComboFinisher: true,
      rng: () => 0.46,
    });
    expect(hitUnderCap.isCrit).toBe(true);

    // Verify moveSpeed >= 180 and maxHp >= 100 floors defensively
    build.branches.medula = -10;
    const lowStats = build.getStats();
    expect(lowStats.moveSpeed).toBe(180);
    expect(lowStats.maxHp).toBe(100);
  });
});

describe('PlayerBuild — universal boss-chest relics', () => {
  it('defines all 8 universal relics with cost 0 and source boss_chest', () => {
    expect(RELIC_ORDER).toEqual([
      'filo_universal',
      'nucleo_cargado',
      'prisma_elemental',
      'catalizador_caustico',
      'impulso_sismico',
      'embestida_elemental',
      'ritmo_frenetico',
      'corazon_vampirico',
    ]);
    for (const id of RELIC_ORDER) {
      expect(RELIC_CATALOG[id].cost).toBe(0);
      expect(RELIC_CATALOG[id].source).toBe('boss_chest');
    }
  });

  it('unlockRelic never spends orbs, auto-equips up to 3/3, stores 4th, and rejects duplicates', () => {
    const build = new PlayerBuild();
    build.addOrbs(125);

    const r1 = build.unlockRelic('filo_universal');
    expect(r1).toEqual({ ok: true, action: 'unlocked_equipped', hpDelta: 0 });
    const r2 = build.unlockRelic('nucleo_cargado');
    expect(r2).toEqual({ ok: true, action: 'unlocked_equipped', hpDelta: 0 });
    const r3 = build.unlockRelic('corazon_vampirico');
    expect(r3).toEqual({ ok: true, action: 'unlocked_equipped', hpDelta: 100 });
    expect(build.orbs).toBe(125);
    expect(build.equippedRelics).toEqual([
      'filo_universal',
      'nucleo_cargado',
      'corazon_vampirico',
    ]);

    // 4th unlock stored without equipping and hpDelta 0
    const r4 = build.unlockRelic('embestida_elemental');
    expect(r4.ok).toBe(true);
    expect(r4.action).toBe('unlocked');
    expect(r4.hpDelta).toBe(0);
    expect(build.orbs).toBe(125);
    expect(build.unlockedRelics.has('embestida_elemental')).toBe(true);
    expect(build.hasRelic('embestida_elemental')).toBe(false);
    expect(build.getStats().dashDamage).toBe(0);

    // Duplicate unlock rejected
    const dup = build.unlockRelic('filo_universal');
    expect(dup.ok).toBe(false);
    expect(dup.action).toBe('failed');
    expect(dup.hpDelta).toBe(0);
  });

  it('toggleRelic rejects unowned relics, toggles freely with hpDelta, and enforces 3/3 cap', () => {
    const build = new PlayerBuild();
    build.addOrbs(50);

    const lockedRes = build.toggleRelic('prisma_elemental');
    expect(lockedRes.ok).toBe(false);
    expect(lockedRes.action).toBe('failed');
    expect(lockedRes.hpDelta).toBe(0);
    expect(lockedRes.reason).toContain('Cofre de Jefe');

    build.unlockRelic('filo_universal');
    build.unlockRelic('nucleo_cargado');
    build.unlockRelic('corazon_vampirico');
    build.unlockRelic('embestida_elemental');

    // Slot cap enforced
    const capFail = build.toggleRelic('embestida_elemental');
    expect(capFail.ok).toBe(false);
    expect(capFail.action).toBe('failed');
    expect(capFail.hpDelta).toBe(0);

    // Free unequip with exact hpDelta
    const unequipHeart = build.toggleRelic('corazon_vampirico');
    expect(unequipHeart).toEqual({ ok: true, action: 'unequipped', hpDelta: -100 });
    expect(build.getStats().maxHp).toBe(300);
    expect(build.orbs).toBe(50);

    // Free equip of 4th relic
    const equipDash = build.toggleRelic('embestida_elemental');
    expect(equipDash).toEqual({ ok: true, action: 'equipped', hpDelta: 0 });
    expect(build.getStats().dashDamage).toBe(90);
    expect(build.orbs).toBe(50);

    // Swap back to verify +100 hpDelta on re-equip
    build.toggleRelic('embestida_elemental');
    const reequipHeart = build.toggleRelic('corazon_vampirico');
    expect(reequipHeart).toEqual({ ok: true, action: 'equipped', hpDelta: 100 });
    expect(build.getStats().maxHp).toBe(400);
    expect(build.orbs).toBe(50);
  });

  it('rollChestRelicChoices returns up to 3 unique unowned IDs, fewer near completion, and [] when all owned', () => {
    const build = new PlayerBuild();
    const first = build.rollChestRelicChoices(3, () => 0.42);
    expect(first).toHaveLength(3);
    expect(new Set(first).size).toBe(3);
    for (const id of first) {
      expect(RELIC_ORDER).toContain(id);
    }

    // Leave 2 unowned
    for (const id of RELIC_ORDER.slice(0, 6)) {
      build.unlockRelic(id);
    }
    const twoLeft = build.rollChestRelicChoices(3, () => 0.25);
    expect(twoLeft).toHaveLength(2);
    expect(new Set(twoLeft).size).toBe(2);
    expect(twoLeft.sort()).toEqual([...RELIC_ORDER.slice(6)].sort());

    // Leave 1 unowned
    build.unlockRelic(RELIC_ORDER[6]);
    expect(build.rollChestRelicChoices(3)).toEqual([RELIC_ORDER[7]]);

    // All 8 owned
    build.unlockRelic(RELIC_ORDER[7]);
    expect(build.rollChestRelicChoices(3)).toEqual([]);
  });

  it('applies exact ComputedStats deltas for all 8 relics', () => {
    // 1. filo_universal
    const filo = new PlayerBuild();
    filo.unlockRelic('filo_universal');
    expect(filo.getStats().meleeDamageMult).toBe(1.18);
    expect(filo.getStats().rangedDamageMult).toBe(1.12);
    expect(filo.getStats().critChance).toBe(0.17);
    expect(filo.getStats().critMult).toBe(1.7);
    expect(filo.getStats().whipSweetspotRatio).toBe(0.52);

    // 2. nucleo_cargado
    const nucleo = new PlayerBuild();
    nucleo.unlockRelic('nucleo_cargado');
    expect(nucleo.getStats().chargeDurationMult).toBe(0.65);
    expect(nucleo.getStats().specialCooldownMult).toBe(0.75);
    expect(nucleo.getStats().specialEnergyCostMult).toBe(0.8);

    // 3. prisma_elemental
    const prisma = new PlayerBuild();
    prisma.unlockRelic('prisma_elemental');
    expect(prisma.getStats().elementalDamageMult).toBe(1.35);
    expect(prisma.getStats().magicCooldownMult).toBe(0.8);
    expect(prisma.getStats().elementalReactionRadiusMult).toBe(1.25);
    expect(prisma.getStats().hasPrismaElemental).toBe(true);

    // 4. catalizador_caustico
    const cata = new PlayerBuild();
    cata.unlockRelic('catalizador_caustico');
    expect(cata.getStats().statusBonusDamageMult).toBe(0.15);
    expect(cata.getStats().elementalTriggerEnergyGain).toBe(10);
    expect(cata.getStats().hasCatalizadorCaustico).toBe(true);

    // 5. impulso_sismico
    const impulso = new PlayerBuild();
    impulso.unlockRelic('impulso_sismico');
    expect(impulso.getStats().weaponReachMult).toBe(1.2);
    expect(impulso.getStats().knockbackMult).toBe(1.25);
    expect(impulso.getStats().controlDurationMult).toBe(1.35);
    expect(impulso.getStats().hasImpulsoSismico).toBe(true);

    // 6. embestida_elemental
    const embestida = new PlayerBuild();
    embestida.unlockRelic('embestida_elemental');
    expect(embestida.getStats().dashDamage).toBe(90);
    expect(embestida.getStats().dashCooldown).toBe(0.4675);
    expect(embestida.getStats().hasEmbestidaElemental).toBe(true);
    embestida.branches.medula = 10;
    expect(embestida.getStats().dashCooldown).toBe(0.32);

    // 7. ritmo_frenetico
    const ritmo = new PlayerBuild();
    ritmo.unlockRelic('ritmo_frenetico');
    expect(ritmo.getStats().hasRitmoFrenetico).toBe(true);
    expect(ritmo.getStats(3).critChance).toBe(0.05);
    expect(ritmo.getStats(3).attackCooldownMult).toBe(1);
    expect(ritmo.getStats(4).critChance).toBe(0.2);
    expect(ritmo.getStats(4).attackCooldownMult).toBe(0.82);

    // 8. corazon_vampirico
    const corazon = new PlayerBuild();
    corazon.unlockRelic('corazon_vampirico');
    expect(corazon.getStats().maxHp).toBe(400);
    expect(corazon.getStats().invulnDuration).toBe(1.35);
    expect(corazon.getStats().hasCorazonVampirico).toBe(true);
  });
});

describe('PlayerBuild — conditional crits, triggers & damage rolls', () => {
  it('corazon_vampirico grants +25 energy on parry, one guaranteed crit, and heals 8 every 4th kill', () => {
    const build = new PlayerBuild();
    expect(build.triggerParry()).toBe(0);
    expect(build.parryGuaranteedCrit).toBe(false);
    expect(build.triggerKill()).toEqual({ dashCooldownReduction: 0, healAmount: 0 });

    build.unlockRelic('corazon_vampirico');
    expect(build.triggerParry()).toBe(25);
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

    // Siphon heals 8 on every 4th kill and resets counter
    expect(build.triggerKill()).toEqual({ dashCooldownReduction: 0, healAmount: 0 });
    expect(build.triggerKill()).toEqual({ dashCooldownReduction: 0, healAmount: 0 });
    expect(build.triggerKill()).toEqual({ dashCooldownReduction: 0, healAmount: 0 });
    expect(build.siphonKillCounter).toBe(3);
    expect(build.triggerKill()).toEqual({ dashCooldownReduction: 0, healAmount: 8 });
    expect(build.siphonKillCounter).toBe(0);
    expect(build.triggerKill()).toEqual({ dashCooldownReduction: 0, healAmount: 0 });
    expect(build.siphonKillCounter).toBe(1);
  });

  it('whip sweetspot guarantees crit and applies filo_universal damage/crit bonuses', () => {
    const build = new PlayerBuild();
    build.unlockRelic('filo_universal');
    build.selectWeaponElement('whip', 'magma');

    const roll = build.rollDamage({
      baseDamage: 20,
      kind: 'melee',
      weapon: 'whip',
      isWhipSweetspot: true,
      rng: () => 0.99,
    });
    // 20 * 1.18 * 1.70 = 40.12 -> 40
    expect(roll).toEqual({
      damage: 40,
      isCrit: true,
      element: 'magma',
      consumedParryCrit: false,
    });
  });

  it('catalizador_caustico adds +15% damage on elemental status and stacks with targetCorroded', () => {
    const build = new PlayerBuild();
    build.unlockRelic('catalizador_caustico');

    const statusOnly = build.rollDamage({
      baseDamage: 100,
      kind: 'ranged',
      targetHasElementalStatus: true,
      rng: () => 0.99,
    });
    expect(statusOnly.damage).toBe(115);

    const stacked = build.rollDamage({
      baseDamage: 100,
      kind: 'ranged',
      targetCorroded: true,
      targetHasElementalStatus: true,
      rng: () => 0.99,
    });
    // 100 * 1.25 * 1.15 = 143.75 -> 144
    expect(stacked.damage).toBe(144);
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

  it('ritmo_frenetico reduces dash CD by 0.25s and activates 2.0s +15% sprint that decays', () => {
    const build = new PlayerBuild();
    expect(build.triggerKill()).toEqual({ dashCooldownReduction: 0, healAmount: 0 });
    expect(build.killSprintTimer).toBe(0);

    build.unlockRelic('ritmo_frenetico');

    expect(build.triggerKill()).toEqual({ dashCooldownReduction: 0.25, healAmount: 0 });
    expect(build.killSprintTimer).toBe(2.0);
    expect(build.getStats().moveSpeed).toBe(276);

    build.updateTimers(1.25);
    expect(build.killSprintTimer).toBe(0.75);
    expect(build.getStats().moveSpeed).toBe(276);

    build.updateTimers(0.8);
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

  it('renders Reliquias tab with COFRE JEFE / EQUIPAR / EQUIPADA / LLENO 3/3 badges and free toggling', () => {
    const build = new PlayerBuild();
    build.unlockRelic('filo_universal');
    build.unlockRelic('ritmo_frenetico');
    const menu = new BuildMenuController();
    menu.activeTab = 'relics';

    const texts: string[] = [];
    const ctx = createMockCanvasContext(texts);
    menu.render(ctx, 960, 540, build, 300, 4);

    expect(texts).toContain('Reliquias');
    expect(texts).not.toContain('Reliquias B');
    expect(texts).toContain('COFRE JEFE');
    expect(texts).toContain('EQUIPADA');
    expect(texts).toContain('COMBO x4!');
    expect(texts.some((t) => t.startsWith('✦ '))).toBe(false);

    // Toggle off equipped relic at index 0 (filo_universal) for free
    const offRes = menu.handleKey('Enter', build);
    expect(offRes).toEqual({ changed: true, close: false, hpDelta: 0, sound: 'switch' });
    expect(build.hasRelic('filo_universal')).toBe(false);

    // Verify EQUIPAR badge for unlocked unequipped relic
    const textsAfterUnequip: string[] = [];
    menu.render(createMockCanvasContext(textsAfterUnequip), 960, 540, build, 300, 0);
    expect(textsAfterUnequip).toContain('EQUIPAR');

    // Toggle back on for free
    const onRes = menu.handleKey('Enter', build);
    expect(onRes).toEqual({ changed: true, close: false, hpDelta: 0, sound: 'switch' });
    expect(build.hasRelic('filo_universal')).toBe(true);

    // Pressing Enter on locked relic (index 2: prisma_elemental) fails cleanly
    menu.selectedIndex = 2;
    const lockedRes = menu.handleKey('Enter', build);
    expect(lockedRes).toEqual({ changed: false, close: false, hpDelta: 0, sound: 'error' });

    // Fill 3rd slot and unlock 4th to confirm LLENO 3/3 badge
    build.unlockRelic('nucleo_cargado');
    build.unlockRelic('impulso_sismico');
    const textsFull: string[] = [];
    menu.render(createMockCanvasContext(textsFull), 960, 540, build, 300, 0);
    expect(textsFull).toContain('LLENO 3/3');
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
