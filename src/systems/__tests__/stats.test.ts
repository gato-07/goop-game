import { describe, expect, it } from 'vitest';
import {
  BRANCH_CATALOG,
  ELEMENT_CATALOG,
  MAX_BRANCH_RANK,
  MAX_RELIC_SLOTS,
  RARITY_CATALOG,
  RARITY_DISPLAY_ORDER,
  RARITY_ORDER,
  RELIC_CATALOG,
  RELIC_ORDER,
  STAT_CAPS,
  WEAPON_CATALOG,
  WEAPON_ORDER,
  PlayerBuild,
  getRarityWeights,
  getRelicIdsByRarity,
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
    globalAlpha: 1,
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
    expect(stats.orbValueMult).toBe(1);
    expect(stats.crowbarBonusMult).toBe(0);
    expect(stats.bossCritBonusMult).toBe(0);
    expect(stats.executeThreshold).toBe(0);
    expect(stats.ukeleleProcChance).toBe(0);
    expect(stats.ukeleleTargets).toBe(0);
    expect(stats.ukeleleDamageRatio).toBe(0);
    expect(stats.deathNovaDamage).toBe(0);
    expect(stats.deathNovaRadius).toBe(0);
    expect(stats.ceremonialDaggerCount).toBe(0);
    expect(stats.ceremonialDaggerDamage).toBe(0);
    expect(stats.luckRerolls).toBe(0);
    expect(stats.divineSplashRatio).toBe(0);
    expect(stats.divineStrikeDamage).toBe(0);
    expect(stats.divineStrikeEvery).toBe(0);
    expect(stats.hasEmbestidaElemental).toBe(false);
    expect(stats.hasEscudoAtenea).toBe(false);
    expect(stats.hasPactoCarmesi).toBe(false);
    expect(stats.hasColmilloSanguino).toBe(false);
    expect(stats.hasPrismaArcano).toBe(false);
    expect(stats.hasFuriaZeus).toBe(false);

    expect(build.orbs).toBe(0);
    expect(build.maxRelicSlots).toBe(20);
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

  it('reset() restores all fields including shield and proc counters to initial state', () => {
    const build = new PlayerBuild();
    build.addOrbs(1000);
    build.upgradeBranch('medula');
    build.unlockRelic('escudo_atenea');
    build.unlockRelic('pacto_carmesi');
    build.unlockRelic('colmillo_sanguino');
    build.unlockRelic('furia_zeus');
    build.selectWeaponElement('blade', 'cryo');
    build.selectWeaponElement('whip', 'voltaic');
    build.buyWeapon('whip');
    build.buyWeapon('hammer');
    build.selectWeaponElement('hammer', 'magma');
    build.triggerParry();
    build.triggerKill();
    build.triggerCrit();
    build.triggerHit();

    expect(build.parryGuaranteedCrit).toBe(true);
    expect(build.killSprintTimer).toBe(2.5);
    expect(build.siphonKillCounter).toBe(1);
    expect(build.critHealCounter).toBe(1);
    expect(build.divineStrikeCounter).toBe(1);
    expect(build.holyShieldReady).toBe(true);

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
    expect(build.critHealCounter).toBe(0);
    expect(build.divineStrikeCounter).toBe(0);
    expect(build.holyShieldReady).toBe(false);
    expect(build.holyShieldCooldown).toBe(0);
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
  it('enforces maxHp <= 1450 (960 with max medula + all HP relics), critMult <= 3.25, dashCooldown >= 0.24, moveSpeed <= 360', () => {
    const build = new PlayerBuild();
    build.addOrbs(20000);
    for (let i = 0; i < 10; i += 1) {
      build.upgradeBranch('ambar');
      build.upgradeBranch('medula');
    }
    for (const id of RELIC_ORDER) {
      build.unlockRelic(id);
    }
    build.triggerKill();

    const stats = build.getStats(6);
    // 300 base + 10*50 medula + 60 corazon_gelatina + 100 corona_olimpica = 960 <= 1450
    expect(stats.maxHp).toBe(960);
    expect(stats.maxHp).toBeLessThanOrEqual(STAT_CAPS.maxHpMax);
    expect(STAT_CAPS.maxHpMax).toBe(1450);
    expect(stats.critChance).toBe(0.71);
    expect(stats.critChance).toBeLessThanOrEqual(STAT_CAPS.critChanceMax);
    expect(stats.critMult).toBe(2.8);
    expect(stats.critMult).toBeLessThanOrEqual(STAT_CAPS.critMultMax);
    expect(stats.dashCooldown).toBe(0.24);
    expect(stats.moveSpeed).toBe(360);
    expect(stats.chargeDurationMult).toBe(0.42);
    expect(stats.specialCooldownMult).toBe(0.48);
    expect(stats.magicCooldownMult).toBe(0.468);
    expect(stats.attackCooldownMult).toBe(0.688);

    // Explicitly verify upper caps defensively
    build.branches.ambar = 30;
    build.branches.medula = 30;
    expect(build.getStats(6).critMult).toBe(3.25);
    expect(build.getStats(6).maxHp).toBe(1450);
  });

  it('enforces critChance <= 0.75 (including combo finisher bonus), moveSpeed >= 180 and maxHp >= 100', () => {
    const build = new PlayerBuild();
    build.unlockRelic('gafas_criticas');
    build.unlockRelic('colmillo_sanguino');
    build.unlockRelic('marca_cazador');
    build.unlockRelic('trebol_57');
    build.unlockRelic('pacto_carmesi');

    expect(STAT_CAPS.critChanceMax).toBe(0.75);
    // Base 0.05 + 0.10 + 0.08 + 0.16 + 0.12 + 0.20 = 0.71 at combo >= 4
    expect(build.getStats(4).critChance).toBe(0.71);

    // Finisher (+0.15) would be 0.86, clamped to 0.75; rng 0.76 misses twice even with trebol_57
    const missAboveCap = build.rollDamage({
      baseDamage: 10,
      kind: 'melee',
      comboCount: 4,
      isComboFinisher: true,
      rng: () => 0.76,
    });
    expect(missAboveCap.isCrit).toBe(false);

    const hitUnderCap = build.rollDamage({
      baseDamage: 10,
      kind: 'melee',
      comboCount: 4,
      isComboFinisher: true,
      rng: () => 0.74,
    });
    expect(hitUnderCap.isCrit).toBe(true);

    build.branches.medula = -10;
    const lowStats = build.getStats();
    expect(lowStats.moveSpeed).toBe(180);
    expect(lowStats.maxHp).toBe(100);
  });
});

describe('5-rarity, 20-relic passive catalog & weights', () => {
  it('defines exact RARITY_ORDER, RARITY_DISPLAY_ORDER, and RARITY_CATALOG colors', () => {
    expect(RARITY_ORDER).toEqual(['common', 'rare', 'epic', 'legendary', 'divine']);
    expect(RARITY_DISPLAY_ORDER).toEqual(['divine', 'legendary', 'epic', 'rare', 'common']);
    expect(RARITY_CATALOG.common.color).toBe('#94a3b8');
    expect(RARITY_CATALOG.rare.color).toBe('#38bdf8');
    expect(RARITY_CATALOG.epic.color).toBe('#c084fc');
    expect(RARITY_CATALOG.legendary.color).toBe('#f43f5e');
    expect(RARITY_CATALOG.divine.color).toBe('#facc15');
  });

  it('defines 20 unique relic IDs (4 per rarity) with cost 0, source arena_chest, and MAX_RELIC_SLOTS 20', () => {
    expect(MAX_RELIC_SLOTS).toBe(20);
    expect(RELIC_ORDER).toHaveLength(20);
    expect(new Set(RELIC_ORDER).size).toBe(20);

    for (const rarity of RARITY_ORDER) {
      expect(getRelicIdsByRarity(rarity)).toHaveLength(4);
    }

    for (const id of RELIC_ORDER) {
      const meta = RELIC_CATALOG[id];
      expect(meta.cost).toBe(0);
      expect(meta.source).toBe('arena_chest');
      expect(meta.color).toBe(RARITY_CATALOG[meta.rarity].color);
    }
  });

  it('computes exact rarity weights for normal, boss, and challenge tiers', () => {
    expect(getRarityWeights(1, 'normal')).toEqual({
      common: 50,
      rare: 32,
      epic: 13,
      legendary: 4,
      divine: 1,
    });
    expect(getRarityWeights(2, 'normal')).toEqual({
      common: 50,
      rare: 32,
      epic: 13,
      legendary: 4,
      divine: 1,
    });
    expect(getRarityWeights(3, 'normal')).toEqual({
      common: 36,
      rare: 34,
      epic: 19,
      legendary: 8,
      divine: 3,
    });
    expect(getRarityWeights(5, 'normal')).toEqual({
      common: 36,
      rare: 34,
      epic: 19,
      legendary: 8,
      divine: 3,
    });
    expect(getRarityWeights(6, 'normal')).toEqual({
      common: 24,
      rare: 32,
      epic: 25,
      legendary: 13,
      divine: 6,
    });
    expect(getRarityWeights(8, 'normal')).toEqual({
      common: 24,
      rare: 32,
      epic: 25,
      legendary: 13,
      divine: 6,
    });
    expect(getRarityWeights(9, 'normal')).toEqual({
      common: 15,
      rare: 27,
      epic: 29,
      legendary: 19,
      divine: 10,
    });

    expect(getRarityWeights(5, 'boss')).toEqual({
      common: 0,
      rare: 24,
      epic: 38,
      legendary: 25,
      divine: 13,
    });
    expect(getRarityWeights(6, 'boss')).toEqual({
      common: 0,
      rare: 14,
      epic: 36,
      legendary: 31,
      divine: 19,
    });
    expect(getRarityWeights(1, 'challenge')).toEqual({
      common: 0,
      rare: 0,
      epic: 34,
      legendary: 36,
      divine: 22,
    });
  });

  it('rollChestRelicChoices supports legacy rng, options, and tier-safe exhausted pools', () => {
    const build = new PlayerBuild();

    // Legacy rng callback
    const legacy = build.rollChestRelicChoices(3, () => 0.42);
    expect(legacy).toHaveLength(3);
    expect(new Set(legacy).size).toBe(3);

    // Options object: high roll on challenge tier picks divine
    const challengeRoll = build.rollChestRelicChoices(3, {
      arenaNumber: 4,
      tier: 'challenge',
      rng: () => 0.99,
    });
    expect(challengeRoll).toHaveLength(3);
    expect(new Set(challengeRoll).size).toBe(3);
    expect(RELIC_CATALOG[challengeRoll[0]].rarity).toBe('divine');

    // Boss chests never fall back to common relics when the eligible pool is exhausted.
    const fallbackBuild = new PlayerBuild();
    for (const id of RELIC_ORDER) {
      if (RELIC_CATALOG[id].rarity !== 'common') {
        fallbackBuild.unlockRelic(id);
      }
    }
    const fallbackChoices = fallbackBuild.rollChestRelicChoices(3, {
      arenaNumber: 3,
      tier: 'boss',
      rng: () => 0.1,
    });
    expect(fallbackChoices).toEqual([]);

    // Challenge chests require Epic+; remaining Rare/Common items are not eligible.
    const challengeFallbackBuild = new PlayerBuild();
    for (const id of RELIC_ORDER) {
      if (['epic', 'legendary', 'divine'].includes(RELIC_CATALOG[id].rarity)) {
        challengeFallbackBuild.unlockRelic(id);
      }
    }
    expect(
      challengeFallbackBuild.rollChestRelicChoices(3, { tier: 'challenge', rng: () => 0.1 }),
    ).toEqual([]);

    // All 20 owned returns []
    for (const id of RELIC_ORDER) {
      fallbackBuild.unlockRelic(id);
    }
    expect(fallbackBuild.rollChestRelicChoices(3, { tier: 'challenge' })).toEqual([]);
  });

  it('unlockRelic always activates immediately, never spends orbs, readies escudo_atenea, and rejects duplicates', () => {
    const build = new PlayerBuild();
    build.addOrbs(250);

    const r1 = build.unlockRelic('corazon_gelatina');
    expect(r1).toEqual({ ok: true, action: 'unlocked_equipped', hpDelta: 60 });
    expect(build.orbs).toBe(250);
    expect(build.hasRelic('corazon_gelatina')).toBe(true);

    const r2 = build.unlockRelic('escudo_atenea');
    expect(r2).toEqual({ ok: true, action: 'unlocked_equipped', hpDelta: 0 });
    expect(build.holyShieldReady).toBe(true);
    expect(build.holyShieldCooldown).toBe(0);

    const dup = build.unlockRelic('escudo_atenea');
    expect(dup).toEqual({
      ok: false,
      action: 'failed',
      hpDelta: 0,
      reason: 'Ya desbloqueada',
    });

    // Unlocking all 20 leaves all 20 permanently equipped
    for (const id of RELIC_ORDER) {
      build.unlockRelic(id);
    }
    expect(build.unlockedRelics.size).toBe(20);
    expect(build.equippedRelics).toHaveLength(20);
    expect(build.orbs).toBe(250);
  });

  it('toggleRelic rejects locked and owned relics with clean Spanish reasons', () => {
    const build = new PlayerBuild();
    expect(build.toggleRelic('gafas_criticas')).toEqual({
      ok: false,
      action: 'failed',
      hpDelta: 0,
      reason: 'Se obtiene en Cofres de Reliquia al despejar arenas',
    });

    build.unlockRelic('gafas_criticas');
    expect(build.toggleRelic('gafas_criticas')).toEqual({
      ok: false,
      action: 'failed',
      hpDelta: 0,
      reason: 'Las reliquias recolectadas permanecen siempre activas',
    });
    expect(build.hasRelic('gafas_criticas')).toBe(true);
  });
});

describe('PlayerBuild — stat math & mechanics across all 20 relics', () => {
  it('applies Common relics: gafas_criticas, pezuna_cabra, jeringa_goop, corazon_gelatina', () => {
    const gafas = new PlayerBuild();
    gafas.unlockRelic('gafas_criticas');
    expect(gafas.getStats().critChance).toBe(0.15);
    expect(gafas.getStats().critMult).toBe(1.65);

    const pezuna = new PlayerBuild();
    pezuna.unlockRelic('pezuna_cabra');
    expect(pezuna.getStats().moveSpeed).toBe(268.8);
    expect(pezuna.getStats().dashCooldown).toBe(0.495);

    const jeringa = new PlayerBuild();
    jeringa.unlockRelic('jeringa_goop');
    expect(jeringa.getStats().attackCooldownMult).toBe(0.86);
    expect(jeringa.getStats().meleeDamageMult).toBe(1.1);

    const corazon = new PlayerBuild();
    corazon.unlockRelic('corazon_gelatina');
    expect(corazon.getStats().maxHp).toBe(360);
    expect(corazon.getStats().maxEnergy).toBe(115);
    expect(corazon.getStats().energyRegen).toBe(14.5);
  });

  it('applies Rare relics: pluma_hermes, bateria_carga, colmillo_sanguino, guantelete_titan', () => {
    const pluma = new PlayerBuild();
    pluma.unlockRelic('pluma_hermes');
    expect(pluma.getStats().dashDamage).toBe(85);
    expect(pluma.getStats().dashCooldown).toBe(0.4675);
    expect(pluma.getStats().hasEmbestidaElemental).toBe(true);

    const bateria = new PlayerBuild();
    bateria.unlockRelic('bateria_carga');
    expect(bateria.getStats().chargeDurationMult).toBe(0.7);
    expect(bateria.getStats().specialCooldownMult).toBe(0.8);
    expect(bateria.getStats().specialEnergyCostMult).toBe(0.8);

    const colmillo = new PlayerBuild();
    colmillo.unlockRelic('colmillo_sanguino');
    expect(colmillo.getStats().critChance).toBe(0.13);
    expect(colmillo.getStats().hasColmilloSanguino).toBe(true);
    // 3-crit heal (+6 HP)
    expect(colmillo.triggerCrit()).toEqual({ healAmount: 0 });
    expect(colmillo.triggerCrit()).toEqual({ healAmount: 0 });
    expect(colmillo.triggerCrit()).toEqual({ healAmount: 6 });
    expect(colmillo.critHealCounter).toBe(0);
    // 5-kill heal (+6 HP)
    for (let i = 0; i < 4; i += 1) {
      expect(colmillo.triggerKill()).toEqual({ dashCooldownReduction: 0, healAmount: 0 });
    }
    expect(colmillo.triggerKill()).toEqual({ dashCooldownReduction: 0, healAmount: 6 });
    expect(colmillo.siphonKillCounter).toBe(0);

    const guantelete = new PlayerBuild();
    guantelete.unlockRelic('guantelete_titan');
    expect(guantelete.getStats().weaponReachMult).toBe(1.18);
    expect(guantelete.getStats().knockbackMult).toBe(1.25);
    expect(guantelete.getStats().controlDurationMult).toBe(1.3);
    expect(guantelete.getStats().whipSweetspotRatio).toBe(0.5);
  });

  it('applies Epic relics: ukelele_voltaico, fuego_fatuo, prisma_arcano, escudo_atenea', () => {
    const ukelele = new PlayerBuild();
    ukelele.unlockRelic('ukelele_voltaico');
    expect(ukelele.getStats().ukeleleProcChance).toBe(0.28);
    expect(ukelele.getStats().ukeleleTargets).toBe(2);
    expect(ukelele.getStats().ukeleleDamageRatio).toBe(0.55);

    const fuego = new PlayerBuild();
    fuego.unlockRelic('fuego_fatuo');
    expect(fuego.getStats().deathNovaDamage).toBe(95);
    expect(fuego.getStats().deathNovaRadius).toBe(130);

    const prisma = new PlayerBuild();
    prisma.unlockRelic('prisma_arcano');
    expect(prisma.getStats().elementalDamageMult).toBe(1.32);
    expect(prisma.getStats().statusBonusDamageMult).toBe(0.22);
    expect(prisma.getStats().elementalReactionRadiusMult).toBe(1.25);
    expect(prisma.getStats().elementalTriggerEnergyGain).toBe(12);
    expect(prisma.getStats().magicCooldownMult).toBe(0.78);
    expect(prisma.getStats().hasPrismaArcano).toBe(true);

    const escudo = new PlayerBuild();
    escudo.unlockRelic('escudo_atenea');
    expect(escudo.getStats().hasEscudoAtenea).toBe(true);
    expect(escudo.tryAbsorbHitWithShield()).toBe(true);
    expect(escudo.holyShieldReady).toBe(false);
    expect(escudo.holyShieldCooldown).toBe(22);
    expect(escudo.tryAbsorbHitWithShield()).toBe(false);
    escudo.updateTimers(10);
    expect(escudo.holyShieldReady).toBe(false);
    expect(escudo.holyShieldCooldown).toBe(12);
    escudo.updateTimers(12);
    expect(escudo.holyShieldReady).toBe(true);
    expect(escudo.holyShieldCooldown).toBe(0);

    // Parry gives +30 energy and 1 guaranteed crit
    expect(escudo.triggerParry()).toBe(30);
    expect(escudo.parryGuaranteedCrit).toBe(true);
    const critRoll = escudo.rollDamage({
      baseDamage: 10,
      kind: 'melee',
      rng: () => 0.99,
    });
    expect(critRoll).toEqual({
      damage: 15,
      isCrit: true,
      element: 'none',
      consumedParryCrit: true,
    });
    expect(escudo.parryGuaranteedCrit).toBe(false);

    // resetArenaTransientState re-readies shield
    escudo.tryAbsorbHitWithShield();
    expect(escudo.holyShieldReady).toBe(false);
    escudo.resetArenaTransientState();
    expect(escudo.holyShieldReady).toBe(true);
    expect(escudo.holyShieldCooldown).toBe(0);
  });

  it('applies Legendary relics: ojo_ciclope, daga_ceremonial, pacto_carmesi, marca_cazador', () => {
    const ojo = new PlayerBuild();
    ojo.unlockRelic('ojo_ciclope');
    expect(ojo.getStats().meleeDamageMult).toBe(1.35);
    expect(ojo.getStats().rangedDamageMult).toBe(1.3);
    expect(ojo.getStats().critMult).toBe(1.85);
    expect(ojo.getStats().crowbarBonusMult).toBe(0.45);
    // Crowbar triggers at >= 0.8 HP ratio
    expect(
      ojo.rollDamage({ baseDamage: 100, kind: 'melee', targetHpRatio: 0.8, rng: () => 0.99 }).damage,
    ).toBe(Math.round(100 * 1.35 * 1.45));
    expect(
      ojo.rollDamage({ baseDamage: 100, kind: 'melee', targetHpRatio: 0.79, rng: () => 0.99 }).damage,
    ).toBe(135);

    const daga = new PlayerBuild();
    daga.unlockRelic('daga_ceremonial');
    expect(daga.getStats().ceremonialDaggerCount).toBe(2);
    expect(daga.getStats().ceremonialDaggerDamage).toBe(80);

    const pacto = new PlayerBuild();
    pacto.unlockRelic('pacto_carmesi');
    expect(pacto.getStats().hasPactoCarmesi).toBe(true);
    expect(pacto.getStats(3).critChance).toBe(0.05);
    expect(pacto.getStats(4).critChance).toBe(0.25);
    expect(pacto.getStats(4).attackCooldownMult).toBe(0.8);
    expect(pacto.getStats(4).meleeDamageMult).toBe(1.25);
    expect(pacto.getStats(4).rangedDamageMult).toBe(1.25);
    expect(pacto.triggerKill()).toEqual({ dashCooldownReduction: 0.3, healAmount: 0 });
    expect(pacto.killSprintTimer).toBe(2.5);
    expect(pacto.getStats().moveSpeed).toBe(283.2);
    pacto.updateTimers(2.5);
    expect(pacto.killSprintTimer).toBe(0);
    expect(pacto.getStats().moveSpeed).toBe(240);

    const marca = new PlayerBuild();
    marca.unlockRelic('marca_cazador');
    expect(marca.getStats().critChance).toBe(0.21);
    expect(marca.getStats().bossCritBonusMult).toBe(0.25);
    expect(marca.getStats().executeThreshold).toBe(0.18);
    const bossCrit = marca.rollDamage({
      baseDamage: 100,
      kind: 'melee',
      targetIsBoss: true,
      isWhipSweetspot: true,
      rng: () => 0.99,
    });
    // 100 * 1.5 * 1.25 = 187.5 -> 188
    expect(bossCrit.damage).toBe(188);
    expect(bossCrit.isCrit).toBe(true);
  });

  it('applies Divine relics: trebol_57, corona_olimpica, reloj_cronos, furia_zeus', () => {
    const trebol = new PlayerBuild();
    trebol.unlockRelic('trebol_57');
    expect(trebol.getStats().critChance).toBe(0.17);
    expect(trebol.getStats().luckRerolls).toBe(1);
    expect(trebol.getStats().orbValueMult).toBe(1.35);
    // Reroll succeeds when second attempt rolls under chance
    let calls = 0;
    const seqRng = () => {
      calls += 1;
      return calls === 1 ? 0.9 : 0.1;
    };
    expect(trebol.rollChanceWithLuck(0.2, seqRng)).toBe(true);
    expect(calls).toBe(2);

    const corona = new PlayerBuild();
    corona.unlockRelic('corona_olimpica');
    expect(corona.getStats().meleeDamageMult).toBe(1.4);
    expect(corona.getStats().rangedDamageMult).toBe(1.4);
    expect(corona.getStats().elementalDamageMult).toBe(1.4);
    expect(corona.getStats().maxHp).toBe(400);
    expect(corona.getStats().invulnDuration).toBe(1.35);
    expect(corona.getStats().weaponReachMult).toBe(1.2);

    const reloj = new PlayerBuild();
    reloj.unlockRelic('reloj_cronos');
    expect(reloj.getStats().magicCooldownMult).toBe(0.6);
    expect(reloj.getStats().specialCooldownMult).toBe(0.6);
    expect(reloj.getStats().chargeDurationMult).toBe(0.6);
    expect(reloj.getStats().dashCooldown).toBe(0.33);
    expect(reloj.getStats().energyRegen).toBe(24);

    const furia = new PlayerBuild();
    furia.unlockRelic('furia_zeus');
    expect(furia.getStats().hasFuriaZeus).toBe(true);
    expect(furia.getStats().divineSplashRatio).toBe(0.35);
    expect(furia.getStats().divineStrikeDamage).toBe(160);
    expect(furia.getStats().divineStrikeEvery).toBe(4);
    // 4th-hit trigger
    expect(furia.triggerHit()).toEqual({ divineStrike: false });
    expect(furia.triggerHit()).toEqual({ divineStrike: false });
    expect(furia.triggerHit()).toEqual({ divineStrike: false });
    expect(furia.triggerHit()).toEqual({ divineStrike: true });
    expect(furia.divineStrikeCounter).toBe(0);
  });

  it('stacks prisma_arcano status bonus with acid corrosion and enforces minimum damage 1', () => {
    const build = new PlayerBuild();
    build.unlockRelic('prisma_arcano');

    const statusOnly = build.rollDamage({
      baseDamage: 100,
      kind: 'ranged',
      targetHasElementalStatus: true,
      rng: () => 0.99,
    });
    expect(statusOnly.damage).toBe(122);

    const stacked = build.rollDamage({
      baseDamage: 100,
      kind: 'ranged',
      targetCorroded: true,
      targetHasElementalStatus: true,
      rng: () => 0.99,
    });
    // 100 * 1.25 * 1.22 = 152.5 -> 153
    expect(stacked.damage).toBe(153);

    const zeroBase = build.rollDamage({
      baseDamage: 0,
      kind: 'dash',
      rng: () => 0.99,
    });
    expect(zeroBase.damage).toBe(1);
  });

  it('applies kind multipliers accurately for melee, ranged, parry and dash', () => {
    const build = new PlayerBuild();
    build.addOrbs(500);
    build.upgradeBranch('ambar');
    build.upgradeBranch('cobalto');
    build.upgradeBranch('medula');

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

    build.addOrbs(40);
    expect(build.selectWeaponElement('blade', 'cryo')).toEqual({
      ok: false,
      reason: 'Orbes insuficientes',
    });
    expect(build.bladeElement).toBe('acid');

    build.addOrbs(50);
    expect(build.selectWeaponElement('blade', 'cryo')).toEqual({
      ok: true,
      unlockedNow: true,
    });
    expect(build.orbs).toBe(45);
    expect(build.bladeElement).toBe('cryo');
    expect(build.whipElement).toBe('magma');

    expect(build.selectWeaponElement('whip', 'voltaic')).toEqual({
      ok: true,
      unlockedNow: true,
    });
    expect(build.orbs).toBe(0);
    expect(build.bladeElement).toBe('cryo');
    expect(build.whipElement).toBe('voltaic');

    expect(build.selectWeaponElement('whip', 'cryo')).toEqual({ ok: true });
    expect(build.whipElement).toBe('cryo');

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

    expect(build.buyWeapon('blade')).toEqual({ ok: false, reason: 'Ya desbloqueada' });

    build.addOrbs(40);
    expect(build.buyWeapon('whip')).toEqual({ ok: false, reason: 'Orbes insuficientes' });
    expect(build.isWeaponUnlocked('whip')).toBe(false);

    build.addOrbs(150);
    expect(build.buyWeapon('boomerang')).toEqual({ ok: true });
    expect(build.orbs).toBe(130);
    expect(build.getUnlockedWeapons()).toEqual(['blade', 'boomerang']);

    expect(build.buyWeapon('whip')).toEqual({ ok: true });
    expect(build.orbs).toBe(85);
    expect(build.getUnlockedWeapons()).toEqual(['blade', 'whip', 'boomerang']);

    expect(build.buyWeapon('hammer')).toEqual({ ok: true });
    expect(build.orbs).toBe(20);
    expect(build.getUnlockedWeapons()).toEqual(['blade', 'whip', 'hammer', 'boomerang']);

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

    menu.handleKey('ArrowDown', build);
    expect(menu.selectedIndex).toBe(1);
    menu.handleKey('KeyS', build);
    expect(menu.selectedIndex).toBe(2);
    menu.handleKey('ArrowDown', build);
    expect(menu.selectedIndex).toBe(0);
    menu.handleKey('ArrowUp', build);
    expect(menu.selectedIndex).toBe(2);

    const buyMedula = menu.handleKey('Enter', build);
    expect(buyMedula.changed).toBe(true);
    expect(buyMedula.close).toBe(false);
    expect(buyMedula.hpDelta).toBe(50);
    expect(buyMedula.sound).toBe('upgrade');
    expect(build.branches.medula).toBe(1);

    menu.handleKey('Tab', build);
    expect(menu.activeTab).toBe('weapons');
    expect(menu.selectedIndex).toBe(0);

    menu.handleKey('KeyS', build);
    const buyWhip = menu.handleKey('Enter', build);
    expect(buyWhip.changed).toBe(true);
    expect(build.isWeaponUnlocked('whip')).toBe(true);

    menu.handleKey('ArrowRight', build);
    expect(menu.activeTab).toBe('relics');
    expect(menu.selectedIndex).toBe(0);
    expect(menu.relicPage).toBe(0);

    menu.handleKey('ArrowRight', build);
    expect(menu.activeTab).toBe('elements');
    expect(menu.selectedWeapon).toBe('blade');

    menu.handleKey('KeyQ', build);
    expect(menu.selectedWeapon).toBe('whip');

    menu.handleKey('KeyS', build);
    const infuse = menu.handleKey('Space', build);
    expect(infuse.changed).toBe(true);
    expect(build.whipElement).toBe('acid');
    expect(build.bladeElement).toBe('none');

    menu.handleKey('KeyA', build);
    expect(menu.activeTab).toBe('relics');
    menu.handleKey('ArrowLeft', build);
    expect(menu.activeTab).toBe('weapons');
    menu.handleKey('ArrowLeft', build);
    expect(menu.activeTab).toBe('branches');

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

    expect(() => menu.render(ctx, 960, 540, build, 300, 0)).not.toThrow();
    expect(defaultTexts).toContain('ALTAR DE EVOLUCIÓN');
    expect(defaultTexts).toContain('[I / E / ESC] Cerrar');
    expect(defaultTexts).toContain('Rango 0/10');
    expect(defaultTexts).toContain('Reliquias: 0/20');

    expect(menu.handleClick(850, 52, build).close).toBe(true);

    const weaponsClick = menu.handleClick(550, 104, build);
    expect(weaponsClick.changed).toBe(true);
    expect(menu.activeTab).toBe('weapons');
    expect(() => menu.render(ctx, 960, 540, build, 300, 4)).not.toThrow();

    const tabClick = menu.handleClick(690, 104, build);
    expect(tabClick.changed).toBe(true);
    expect(menu.activeTab).toBe('relics');
    expect(menu.relicPage).toBe(0);
    expect(() => menu.render(ctx, 960, 540, build, 300, 4)).not.toThrow();

    const elemClick = menu.handleClick(830, 104, build);
    expect(elemClick.changed).toBe(true);
    expect(menu.activeTab).toBe('elements');
    expect(() => menu.render(ctx, 960, 540, build, 300, 4)).not.toThrow();

    menu.reset();
    expect(menu.activeTab).toBe('branches');
    expect(menu.selectedIndex).toBe(0);
    expect(menu.selectedWeapon).toBe('blade');
    expect(menu.relicPage).toBe(0);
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
    expect(menu.handleClick(720, 52, build).close).toBe(true);
  });

  it('paginates 20 relics across 4 pages (6/6/6/2), sorts unlocked first by rarity Divina -> Común, and uses pacto_carmesi for COMBO x4!', () => {
    const build = new PlayerBuild();
    build.unlockRelic('gafas_criticas'); // common
    build.unlockRelic('pacto_carmesi'); // legendary
    build.unlockRelic('furia_zeus'); // divine

    const menu = new BuildMenuController();
    menu.activeTab = 'relics';

    // Page 1/4: unlocked first (divine -> legendary -> common), then locked starting with divine
    const p1Texts: string[] = [];
    menu.render(createMockCanvasContext(p1Texts), 960, 540, build, 300, 4);
    expect(p1Texts).toContain('Reliquias: 3/20');
    expect(p1Texts).toContain('Colección: 3/20 (todas pasivas activas)');
    expect(p1Texts).toContain('Pág. 1/4');
    expect(p1Texts).toContain('COMBO x4!');
    expect(p1Texts).toContain('ACTIVA');
    expect(p1Texts).toContain('COFRE');
    expect(p1Texts).toContain('DIVINA');
    expect(p1Texts).toContain('LEGENDARIA');
    expect(p1Texts).toContain('COMÚN');
    expect(p1Texts.filter((t) => t === 'ACTIVA')).toHaveLength(3);
    expect(p1Texts.filter((t) => t === 'COFRE')).toHaveLength(3);
    expect(p1Texts.indexOf('Rayo del Olimpo')).toBeLessThan(p1Texts.indexOf('Pacto de Sangre'));
    expect(p1Texts.indexOf('Pacto de Sangre')).toBeLessThan(p1Texts.indexOf('Lentes del Buscador'));

    // Enter on unlocked relic (index 0: Rayo del Olimpo) stays permanently active
    const activeRes = menu.handleKey('Enter', build);
    expect(activeRes).toEqual({ changed: false, close: false, hpDelta: 0, sound: 'switch' });
    expect(menu.statusMessage).toBe('Reliquia activa permanentemente');

    // Enter on locked relic (index 3) gives error and Spanish hint
    menu.selectedIndex = 3;
    const lockedRes = menu.handleKey('Enter', build);
    expect(lockedRes).toEqual({ changed: false, close: false, hpDelta: 0, sound: 'error' });
    expect(menu.statusMessage).toBe('Se obtiene en Cofres de Reliquia al despejar arenas');

    // Click '▶' arrow to advance to page 2/4 (nextX=874..898, btnY=133..153)
    expect(menu.handleClick(886, 143, build)).toEqual({
      changed: true,
      close: false,
      hpDelta: 0,
      sound: 'switch',
    });
    expect(menu.relicPage).toBe(1);
    const p2Texts: string[] = [];
    menu.render(createMockCanvasContext(p2Texts), 960, 540, build, 300, 0);
    expect(p2Texts).toContain('Pág. 2/4');
    expect(p2Texts.filter((t) => t === 'COFRE')).toHaveLength(6);
    expect(p2Texts).not.toContain('COMBO x4!');

    // Advance to page 3/4 (6 cards)
    expect(menu.handleClick(886, 143, build).changed).toBe(true);
    expect(menu.relicPage).toBe(2);
    const p3Texts: string[] = [];
    menu.render(createMockCanvasContext(p3Texts), 960, 540, build, 300, 0);
    expect(p3Texts).toContain('Pág. 3/4');
    expect(p3Texts.filter((t) => t === 'COFRE')).toHaveLength(6);

    // Advance to page 4/4 (2 remaining cards)
    expect(menu.handleClick(886, 143, build).changed).toBe(true);
    expect(menu.relicPage).toBe(3);
    const p4Texts: string[] = [];
    menu.render(createMockCanvasContext(p4Texts), 960, 540, build, 300, 0);
    expect(p4Texts).toContain('Pág. 4/4');
    expect(p4Texts.filter((t) => t === 'COFRE')).toHaveLength(2);
    expect(p4Texts).toContain('COMÚN');

    // Clicking '▶' at page 4/4 does nothing
    expect(menu.handleClick(886, 143, build).changed).toBe(false);
    expect(menu.relicPage).toBe(3);

    // Click '◀' arrow to go back to page 3/4 (prevX=788..812, btnY=133..153)
    expect(menu.handleClick(800, 143, build).changed).toBe(true);
    expect(menu.relicPage).toBe(2);

    // Moving selection via keyboard syncs relicPage
    menu.selectedIndex = 5;
    menu.handleKey('ArrowDown', build);
    expect(menu.selectedIndex).toBe(6);
    expect(menu.relicPage).toBe(1);
    menu.selectedIndex = 0;
    menu.handleKey('ArrowUp', build);
    expect(menu.selectedIndex).toBe(19);
    expect(menu.relicPage).toBe(3);

    // Switching tab resets relicPage to 0
    menu.handleKey('Tab', build);
    expect(menu.activeTab).toBe('elements');
    expect(menu.relicPage).toBe(0);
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
