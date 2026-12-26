import { describe, expect, it } from 'vitest';
import {
  CHARACTER_CATALOG,
  CHARACTER_ORDER,
  DEFAULT_CHARACTER_ID,
  ULTIMATE_CHARGE_RULES,
  ULTIMATE_MAX_CHARGE,
  getCharacterMeta,
  isCharacterId,
  type CharacterId,
} from '../characters';

describe('characters catalog', () => {
  it('defines the expected default character and order', () => {
    expect(DEFAULT_CHARACTER_ID).toBe('ninja');
    expect(CHARACTER_ORDER).toEqual(['ninja', 'mage', 'orc', 'engineer']);
    expect(Object.keys(CHARACTER_CATALOG).sort()).toEqual([...CHARACTER_ORDER].sort());
  });

  it('validates character ids accurately with isCharacterId', () => {
    expect(isCharacterId('ninja')).toBe(true);
    expect(isCharacterId('mage')).toBe(true);
    expect(isCharacterId('orc')).toBe(true);
    expect(isCharacterId('engineer')).toBe(true);

    expect(isCharacterId('warrior')).toBe(false);
    expect(isCharacterId('')).toBe(false);
    expect(isCharacterId(null)).toBe(false);
    expect(isCharacterId(undefined)).toBe(false);
    expect(isCharacterId(42)).toBe(false);
    expect(isCharacterId({})).toBe(false);
  });

  it('returns catalog metadata and falls back to DEFAULT_CHARACTER_ID for invalid ids', () => {
    for (const id of CHARACTER_ORDER) {
      expect(getCharacterMeta(id)).toBe(CHARACTER_CATALOG[id]);
    }
    expect(getCharacterMeta('unknown' as CharacterId)).toBe(
      CHARACTER_CATALOG[DEFAULT_CHARACTER_ID],
    );
  });

  it('matches ninja metadata and shadow_clone balance config', () => {
    const ninja = CHARACTER_CATALOG.ninja;
    expect(ninja).toEqual({
      id: 'ninja',
      name: 'Ninja',
      role: 'Asesino Ágil',
      color: '#6366f1',
      accent: '#f43f5e',
      glyph: '影',
      description:
        'Crea un clon espejo que se mueve contigo y replica todos tus ataques y magias (60% daño) por 8s.',
      ability: {
        id: 'shadow_clone',
        name: 'Clon de Sombra',
        cooldown: 13.5,
        energyCost: 30,
        duration: 8.0,
        damageScale: 0.60,
        mirrorDistance: 56,
      },
      ultimate: {
        id: 'ninja_ult',
        name: 'Danza Umbría',
        glyph: '刃',
        description:
          'Invoca 2 clones espejo (7s), otorga invisibilidad breve y lanza 12 ondas espectrales en 360°.',
        cloneCount: 2,
        cloneDuration: 7.0,
        invulnDuration: 1.2,
        waveCount: 12,
        waveBaseDamage: 140,
      },
    });
  });

  it('matches mage metadata and black_hole balance config', () => {
    const mage = CHARACTER_CATALOG.mage;
    expect(mage).toEqual({
      id: 'mage',
      name: 'Mago',
      role: 'Arcanista de Área',
      color: '#a855f7',
      accent: '#38bdf8',
      glyph: '✦',
      description:
        'Invoca un agujero negro que atrae enemigos al centro, inflige daño de área continuo y colapsa.',
      ability: {
        id: 'black_hole',
        name: 'Black Hole',
        cooldown: 11.5,
        energyCost: 35,
        duration: 4.2,
        castRange: 135,
        pullRadius: 195,
        pullStrength: 230,
        bossPullMult: 0.38,
        damageRadius: 95,
        tickInterval: 0.35,
        tickDamage: 42,
        collapseDamage: 110,
      },
      ultimate: {
        id: 'mage_ult',
        name: 'Supernova Astral',
        glyph: '✸',
        description:
          'Detonación cósmica que aplica los 4 elementos y genera un Mega Black Hole (5s).',
        blastRadius: 290,
        blastDamage: 240,
        staggerDuration: 1.5,
        megaPullRadius: 260,
        megaDamageRadius: 125,
        megaDuration: 5.0,
        megaTickDamage: 62,
        megaCollapseDamage: 180,
      },
    });
  });

  it('matches orc metadata and orc_roar balance config', () => {
    const orc = CHARACTER_CATALOG.orc;
    expect(orc).toEqual({
      id: 'orc',
      name: 'Orko',
      role: 'Berserker de Choque',
      color: '#22c55e',
      accent: '#fb923c',
      glyph: '⚡',
      description:
        'Aturde enemigos en área y otorga +28% velocidad de movimiento y +30% vel. de ataque por 5.5s.',
      ability: {
        id: 'orc_roar',
        name: 'Grito Orko',
        cooldown: 10.5,
        energyCost: 28,
        buffDuration: 5.5,
        radius: 190,
        staggerDuration: 2.1,
        shockDamage: 55,
        knockback: 260,
        moveSpeedMult: 1.28,
        attackCooldownMult: 0.70,
      },
      ultimate: {
        id: 'orc_ult',
        name: 'Furia Titánica',
        glyph: 'Ω',
        description:
          '3 ondas sísmicas, cura +35% HP, invulnerabilidad breve y modo Coloso por 8s.',
        waveCount: 3,
        radius: 260,
        shockDamage: 200,
        staggerDuration: 2.8,
        knockback: 360,
        healRatio: 0.35,
        invulnDuration: 1.5,
        buffDuration: 8.0,
        moveSpeedMult: 1.40,
        attackCooldownMult: 0.60,
        meleeDamageMultBonus: 0.35,
      },
    });
  });

  it('matches engineer metadata and deploy_turret balance config', () => {
    const engineer = CHARACTER_CATALOG.engineer;
    expect(engineer).toEqual({
      id: 'engineer',
      name: 'Ingeniero',
      role: 'Táctico de Torretas',
      color: '#f59e0b',
      accent: '#38bdf8',
      glyph: '⚙',
      description:
        'Despliega hasta 2 torretas (16s) con vida propia que atraen enemigos y escalan con tu daño, vel. ataque y crítico.',
      ability: {
        id: 'deploy_turret',
        name: 'Torreta Automática',
        cooldown: 8.0,
        energyCost: 28,
        duration: 16.0,
        maxActive: 2,
        hpRatio: 0.45,
        minHp: 90,
        range: 330,
        fireInterval: 0.68,
        baseDamage: 62,
        projectileSpeed: 500,
      },
      ultimate: {
        id: 'engineer_ult',
        name: 'Fortaleza Orbital',
        glyph: '◈',
        description:
          'Despliega 2 mega-torretas sobrecargadas (20s) y dispara un bombardeo EMP orbital a 6 enemigos.',
        turretCount: 2,
        maxTotalTurrets: 3,
        turretHpMult: 1.6,
        turretDuration: 20.0,
        turretFireInterval: 0.42,
        beamTargets: 6,
        beamDamage: 185,
        beamStaggerDuration: 1.6,
      },
    });
  });

  it('defines ultimate max charge and charge rules constants', () => {
    expect(ULTIMATE_MAX_CHARGE).toBe(100);
    expect(ULTIMATE_CHARGE_RULES).toEqual({
      hitBase: 1.2,
      hitPerDamageDiv: 75,
      hitMin: 1.2,
      hitMax: 5.5,
      critBonus: 1.5,
      killNormal: 6,
      killBoss: 25,
      hurt: 14,
      shieldBlock: 10,
      parry: 12,
    });
  });
});
