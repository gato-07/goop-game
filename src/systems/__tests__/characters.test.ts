import { describe, expect, it } from 'vitest';
import {
  CHARACTER_CATALOG,
  CHARACTER_ORDER,
  DEFAULT_CHARACTER_ID,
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
    });
  });
});
