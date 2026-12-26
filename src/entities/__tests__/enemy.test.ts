import { afterEach, describe, expect, it, vi } from 'vitest';
import type { EnemyKind, LevelDefinition, ParsedLevel, Rect } from '../../engine/types';
import { LEVELS, parseLevel } from '../../levels/levels';
import { ENEMY_BIOME_THEMES, getEnemyBiomeTheme } from '../../render/enemyPalettes';
import { ENEMY_BASE_STATS, computeEnemyScaledStats } from '../../systems/scaling';
import { Enemy } from '../enemy';

interface SpyCanvasRecorder {
  ctx: CanvasRenderingContext2D;
  colors: Set<string>;
}

function createSpyCanvasContext(): SpyCanvasRecorder {
  const colors = new Set<string>();
  const recordColor = (val: unknown): void => {
    if (typeof val === 'string' && val.length > 0) {
      colors.add(val.toLowerCase());
    }
  };

  const makeGradient = (): CanvasGradient => ({
    addColorStop: (_offset: number, color: string) => {
      recordColor(color);
    },
  });

  let fillStyle: string | CanvasGradient | CanvasPattern = '#000000';
  let strokeStyle: string | CanvasGradient | CanvasPattern = '#000000';

  const noop = (): void => {};

  // Intentionally omits ctx.roundRect to ensure renderers stay safe on minimal mocks.
  const ctxObj: Record<string, unknown> = {
    save: noop,
    restore: noop,
    translate: noop,
    scale: noop,
    rotate: noop,
    beginPath: noop,
    closePath: noop,
    clip: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    arc: noop,
    ellipse: noop,
    fill: noop,
    stroke: noop,
    fillRect: noop,
    setLineDash: noop,
    createLinearGradient: makeGradient,
    createRadialGradient: makeGradient,
    globalAlpha: 1,
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
  };

  Object.defineProperty(ctxObj, 'fillStyle', {
    get: () => fillStyle,
    set: (val: string | CanvasGradient | CanvasPattern) => {
      fillStyle = val;
      recordColor(val);
    },
  });

  Object.defineProperty(ctxObj, 'strokeStyle', {
    get: () => strokeStyle,
    set: (val: string | CanvasGradient | CanvasPattern) => {
      strokeStyle = val;
      recordColor(val);
    },
  });

  return {
    ctx: ctxObj as unknown as CanvasRenderingContext2D,
    colors,
  };
}

function makeOpenArena(levelId = 1, width = 20, height = 16): ParsedLevel {
  const rows: string[] = [];
  for (let r = 0; r < height; r++) {
    if (r === 0 || r === height - 1) {
      rows.push('#'.repeat(width));
    } else if (r === 10) {
      rows.push(`#${'.'.repeat(8)}P${'.'.repeat(width - 11)}#`);
    } else {
      rows.push(`#${'.'.repeat(width - 2)}#`);
    }
  }
  const def: LevelDefinition = {
    id: levelId,
    name: 'Test Arena',
    subtitle: 'Open test room',
    palette: LEVELS[0].palette,
    grid: rows,
    waves: [],
  };
  return parseLevel(def);
}

const ALL_KINDS: EnemyKind[] = [
  'crawler',
  'jumper',
  'spitter',
  'charger',
  'boss',
  'grinch_boss',
  'mech_boss',
  'frost_boss',
  'magma_boss',
  'void_boss',
  'orbiter',
  'bulwark',
  'bomber',
  'phantom',
];

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Enemy Biome Palettes', () => {
  it('returns distinct biome themes for levels 1, 2, 3 and falls back to level 1', () => {
    const t1 = getEnemyBiomeTheme(1);
    const t2 = getEnemyBiomeTheme(2);
    const t3 = getEnemyBiomeTheme(3);

    expect(Object.keys(ENEMY_BIOME_THEMES)).toEqual(['1', '2', '3']);
    expect(t1.name).toBe('Bosque Ámbar');
    expect(t2.name).toBe('Ruinas de Cobalto');
    expect(t3.name).toBe('Trono del Gloom');

    expect(t1.primary.mid).not.toBe(t2.primary.mid);
    expect(t2.primary.mid).not.toBe(t3.primary.mid);
    expect(t1.primary.mid).not.toBe(t3.primary.mid);

    expect(t1.projectile).not.toBe(t2.projectile);
    expect(t2.projectile).not.toBe(t3.projectile);
    expect(t1.projectile).not.toBe(t3.projectile);

    expect(t1.telegraphRgb).not.toEqual(t2.telegraphRgb);
    expect(t2.telegraphRgb).not.toEqual(t3.telegraphRgb);
    expect(t1.telegraphRgb).not.toEqual(t3.telegraphRgb);

    expect(getEnemyBiomeTheme(0)).toBe(t1);
    expect(getEnemyBiomeTheme(-5)).toBe(t1);
    expect(getEnemyBiomeTheme(99)).toBe(t1);
  });

  it('renders enemies with distinct biome colors per level on a minimal Canvas2D spy', () => {
    for (const kind of ALL_KINDS) {
      const palettesByLevel: Set<string>[] = [];
      for (const levelId of [1, 2, 3]) {
        const enemy = new Enemy(levelId, kind, 300, 300, levelId);
        const recorder = createSpyCanvasContext();
        expect(() => enemy.render(recorder.ctx)).not.toThrow();
        expect(recorder.colors.size).toBeGreaterThan(0);
        palettesByLevel.push(recorder.colors);
      }

      const [c1, c2, c3] = palettesByLevel;
      const diff12 = [...c1].some((col) => !c2.has(col));
      const diff23 = [...c2].some((col) => !c3.has(col));
      const diff13 = [...c1].some((col) => !c3.has(col));
      expect(diff12).toBe(true);
      expect(diff23).toBe(true);
      expect(diff13).toBe(true);
    }
  });
});

describe('New Enemy Types', () => {
  it('constructs all 4 new enemies with expected stats and backward-compatible levelId default', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);

    const defaultCrawler = new Enemy(1, 'crawler', 200, 200);
    expect(defaultCrawler.levelId).toBe(1);
    expect(defaultCrawler.enemyLevel).toBe(1);
    expect(defaultCrawler.hp).toBe(ENEMY_BASE_STATS.crawler.hp);
    expect(defaultCrawler.maxHp).toBe(ENEMY_BASE_STATS.crawler.hp);
    expect(defaultCrawler.contactDamage).toBe(ENEMY_BASE_STATS.crawler.contactDamage);
    expect(defaultCrawler.projectileDamage).toBe(0);
    expect(defaultCrawler.scoreValue).toBe(ENEMY_BASE_STATS.crawler.scoreValue);
    expect(defaultCrawler.getBiomeTheme()).toBe(getEnemyBiomeTheme(1));

    const orbiter = new Enemy(2, 'orbiter', 200, 200, 2);
    expect(orbiter.w).toBe(28);
    expect(orbiter.h).toBe(28);
    expect(orbiter.hp).toBe(ENEMY_BASE_STATS.orbiter.hp);
    expect(orbiter.maxHp).toBe(ENEMY_BASE_STATS.orbiter.hp);
    expect(orbiter.contactDamage).toBe(ENEMY_BASE_STATS.orbiter.contactDamage);
    expect(orbiter.projectileDamage).toBe(ENEMY_BASE_STATS.orbiter.projectileDamage);
    expect(orbiter.scoreValue).toBe(ENEMY_BASE_STATS.orbiter.scoreValue);
    expect(orbiter.stompImmune).toBe(false);
    expect(orbiter.levelId).toBe(2);

    const bulwark = new Enemy(3, 'bulwark', 200, 200, 3);
    expect(bulwark.w).toBe(40);
    expect(bulwark.h).toBe(38);
    expect(bulwark.hp).toBe(ENEMY_BASE_STATS.bulwark.hp);
    expect(bulwark.maxHp).toBe(ENEMY_BASE_STATS.bulwark.hp);
    expect(bulwark.contactDamage).toBe(ENEMY_BASE_STATS.bulwark.contactDamage);
    expect(bulwark.projectileDamage).toBe(ENEMY_BASE_STATS.bulwark.projectileDamage);
    expect(bulwark.scoreValue).toBe(ENEMY_BASE_STATS.bulwark.scoreValue);
    expect(bulwark.stompImmune).toBe(true);
    expect(bulwark.levelId).toBe(3);

    const bomber = new Enemy(4, 'bomber', 200, 200, 1);
    expect(bomber.w).toBe(30);
    expect(bomber.h).toBe(30);
    expect(bomber.hp).toBe(ENEMY_BASE_STATS.bomber.hp);
    expect(bomber.maxHp).toBe(ENEMY_BASE_STATS.bomber.hp);
    expect(bomber.contactDamage).toBe(ENEMY_BASE_STATS.bomber.contactDamage);
    expect(bomber.projectileDamage).toBe(ENEMY_BASE_STATS.bomber.projectileDamage);
    expect(bomber.scoreValue).toBe(ENEMY_BASE_STATS.bomber.scoreValue);
    expect(bomber.stompImmune).toBe(false);

    const phantom = new Enemy(5, 'phantom', 200, 200, 2);
    expect(phantom.w).toBe(28);
    expect(phantom.h).toBe(34);
    expect(phantom.hp).toBe(ENEMY_BASE_STATS.phantom.hp);
    expect(phantom.maxHp).toBe(ENEMY_BASE_STATS.phantom.hp);
    expect(phantom.contactDamage).toBe(ENEMY_BASE_STATS.phantom.contactDamage);
    expect(phantom.projectileDamage).toBe(0);
    expect(phantom.scoreValue).toBe(ENEMY_BASE_STATS.phantom.scoreValue);
    expect(phantom.stompImmune).toBe(false);
  });

  it('orbiter floats, orbits without NaNs, and fires biome-colored 2-shot aimed spreads', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const level = makeOpenArena(2);
    const playerRect: Rect = { x: 300, y: 260, w: 24, h: 24 };
    const orbiter = new Enemy(10, 'orbiter', 480, 272, 2);

    let fired: ReturnType<Enemy['update']>['projectiles'] = [];
    for (let i = 0; i < 40; i++) {
      const out = orbiter.update(0.05, playerRect, level);
      expect(Number.isFinite(orbiter.x)).toBe(true);
      expect(Number.isFinite(orbiter.y)).toBe(true);
      expect(Number.isFinite(orbiter.jumpZ)).toBe(true);
      expect(orbiter.jumpZ).toBeGreaterThanOrEqual(3.9);
      if (out.projectiles.length > 0) {
        fired = out.projectiles;
        break;
      }
    }

    expect(fired).toHaveLength(2);
    for (const p of fired) {
      expect(Math.hypot(p.vx, p.vy)).toBeCloseTo(275, 2);
      expect(p.radius).toBe(5.5);
      expect(p.damage).toBe(ENEMY_BASE_STATS.orbiter.projectileDamage);
      expect(p.color).toBe(getEnemyBiomeTheme(2).projectile);
    }

    // Verify rendering works safely across all 3 levels
    for (const levelId of [1, 2, 3]) {
      const e = new Enemy(11, 'orbiter', 400, 300, levelId);
      const spy = createSpyCanvasContext();
      expect(() => e.render(spy.ctx)).not.toThrow();
    }
  });

  it('bulwark resists knockback, telegraphs windup, and slams alternating 4-orb shockwaves', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const level = makeOpenArena(3);
    const playerRect: Rect = { x: 300, y: 260, w: 24, h: 24 };
    const bulwark = new Enemy(20, 'bulwark', 430, 272, 3);

    // Check 0.2 knockback resistance
    bulwark.takeDamage(5, 100, -50);
    expect(bulwark.vx).toBeCloseTo(20, 4);
    expect(bulwark.vy).toBeCloseTo(-10, 4);

    // Advance past hurt flash and wait for first slam
    const slams: { projectiles: ReturnType<Enemy['update']>['projectiles']; shock: boolean }[] = [];
    let windupRendered = false;
    for (let i = 0; i < 120 && slams.length < 2; i++) {
      const out = bulwark.update(0.05, playerRect, level);
      expect(Number.isFinite(bulwark.x)).toBe(true);
      expect(Number.isFinite(bulwark.y)).toBe(true);
      if (!windupRendered && bulwark.vx === 0 && bulwark.vy === 0 && i > 10) {
        const spy = createSpyCanvasContext();
        expect(() => bulwark.render(spy.ctx)).not.toThrow();
        windupRendered = true;
      }
      if (out.landedShockwave) {
        slams.push({ projectiles: out.projectiles, shock: out.landedShockwave });
      }
    }

    expect(windupRendered).toBe(true);
    expect(slams).toHaveLength(2);
    expect(slams[0].projectiles).toHaveLength(4);
    expect(slams[1].projectiles).toHaveLength(4);

    // First slam is cardinal cross (0, pi/2, ...), second is diagonal cross (pi/4, ...)
    const angle0 = Math.abs(Math.atan2(slams[0].projectiles[0].vy, slams[0].projectiles[0].vx));
    const angle1 = Math.abs(Math.atan2(slams[1].projectiles[0].vy, slams[1].projectiles[0].vx));
    expect(angle0).toBeCloseTo(0, 3);
    expect(angle1).toBeCloseTo(Math.PI * 0.25, 3);

    for (const p of slams[0].projectiles) {
      expect(Math.hypot(p.vx, p.vy)).toBeCloseTo(200, 2);
      expect(p.radius).toBe(7);
      expect(p.damage).toBe(ENEMY_BASE_STATS.bulwark.projectileDamage);
      expect(p.color).toBe(getEnemyBiomeTheme(3).projectileAlt);
    }
  });

  it('bomber arms within 92px, renders danger ring, and detonates into 6 radial orbs', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const level = makeOpenArena(1);
    const playerRect: Rect = { x: 300, y: 260, w: 24, h: 24 };
    const bomber = new Enemy(30, 'bomber', 360, 272, 1);

    // First tick within 92px enters armed windup and stops
    const first = bomber.update(0.05, playerRect, level);
    expect(first.landedShockwave).toBe(false);
    expect(bomber.vx).toBe(0);
    expect(bomber.vy).toBe(0);

    const spy = createSpyCanvasContext();
    expect(() => bomber.render(spy.ctx)).not.toThrow();
    const [tr, tg, tb] = getEnemyBiomeTheme(1).telegraphRgb;
    expect([...spy.colors].some((c) => c.includes(`rgba(${tr}, ${tg}, ${tb}`))).toBe(true);

    let detonation: ReturnType<Enemy['update']> | null = null;
    for (let i = 0; i < 20; i++) {
      const out = bomber.update(0.05, playerRect, level);
      if (out.landedShockwave) {
        detonation = out;
        break;
      }
    }

    expect(detonation).not.toBeNull();
    expect(bomber.dead).toBe(true);
    expect(detonation!.projectiles).toHaveLength(6);
    for (const p of detonation!.projectiles) {
      expect(Math.hypot(p.vx, p.vy)).toBeCloseTo(235, 2);
      expect(p.radius).toBe(6.5);
      expect(p.damage).toBe(ENEMY_BASE_STATS.bomber.projectileDamage);
      expect(p.color).toBe(getEnemyBiomeTheme(1).projectile);
    }

    // Dead bomber should safely skip render
    const afterDeathSpy = createSpyCanvasContext();
    bomber.render(afterDeathSpy.ctx);
    expect(afterDeathSpy.colors.size).toBe(0);
  });

  it('phantom blinks onto walkable tiles around the player, telegraphs, and lunges at 310 px/s', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const level = makeOpenArena(2);
    const playerRect: Rect = { x: 300, y: 260, w: 24, h: 24 };
    const playerCx = playerRect.x + playerRect.w * 0.5;
    const playerCy = playerRect.y + playerRect.h * 0.5;
    const phantom = new Enemy(40, 'phantom', 580, 420, 2);

    // Advance until aiTimer triggers blink (0.6s with mocked Math.random = 0)
    let blinked = false;
    let maxLungeSpeed = 0;
    let windupRendered = false;

    for (let i = 0; i < 40; i++) {
      const prevX = phantom.centerX;
      const prevY = phantom.centerY;
      phantom.update(0.05, playerRect, level);
      expect(Number.isFinite(phantom.x)).toBe(true);
      expect(Number.isFinite(phantom.y)).toBe(true);

      const jumpDist = Math.hypot(phantom.centerX - prevX, phantom.centerY - prevY);
      if (jumpDist > 40 && !blinked) {
        blinked = true;
        const distFromPlayer = Math.hypot(phantom.centerX - playerCx, phantom.centerY - playerCy);
        expect(distFromPlayer).toBeGreaterThanOrEqual(70);
        expect(distFromPlayer).toBeLessThanOrEqual(190);
        const col = Math.floor(phantom.centerX / level.tileSize);
        const row = Math.floor(phantom.centerY / level.tileSize);
        expect(level.tiles[row][col]).not.toBe('wall');

        const spy = createSpyCanvasContext();
        expect(() => phantom.render(spy.ctx)).not.toThrow();
        windupRendered = true;
      }

      const speed = Math.hypot(phantom.vx, phantom.vy);
      if (speed > maxLungeSpeed) {
        maxLungeSpeed = speed;
      }
    }

    expect(blinked).toBe(true);
    expect(windupRendered).toBe(true);
    expect(maxLungeSpeed).toBeCloseTo(310, 1);
  });

  it('applies elemental statuses cleanly to new enemies', () => {
    const level = makeOpenArena(1);
    const playerRect: Rect = { x: 300, y: 260, w: 24, h: 24 };
    const bulwark = new Enemy(50, 'bulwark', 400, 272, 1);

    bulwark.applyElement('acid', 1);
    const acidTicks = bulwark.updateStatuses(0.55);
    expect(acidTicks).toHaveLength(1);
    expect(acidTicks[0].damage).toBe(25);
    expect(bulwark.hp).toBe(ENEMY_BASE_STATS.bulwark.hp - 25);

    bulwark.applyElement('magma', 1);
    const mixedTicks = bulwark.updateStatuses(0.55);
    expect(mixedTicks).toHaveLength(2);
    expect(mixedTicks[0].damage).toBe(25);
    expect(mixedTicks[1].damage).toBe(30);
    expect(bulwark.hp).toBe(ENEMY_BASE_STATS.bulwark.hp - 80);

    bulwark.applyElement('cryo');
    bulwark.applyElement('cryo');
    const freezeRes = bulwark.applyElement('cryo');
    expect(freezeRes.frozenNow).toBe(true);
    expect(bulwark.frozen).toBe(true);

    const fx = bulwark.x;
    const fy = bulwark.y;
    bulwark.update(0.2, playerRect, level);
    expect(bulwark.x).toBe(fx);
    expect(bulwark.y).toBe(fy);

    expect(bulwark.applyElement('magma').reaction).toBe('vapor');
    expect(bulwark.frozen).toBe(false);
  });

  it('scales enemy HP, contact/projectile damage, and score by enemyLevel', () => {
    const lv1 = new Enemy(60, 'spitter', 300, 300, 1, 1);
    const lv5 = new Enemy(61, 'spitter', 300, 300, 2, 5);
    const lv10 = new Enemy(62, 'spitter', 300, 300, 3, 10);

    for (const [enemy, expectedLevel] of [
      [lv1, 1],
      [lv5, 5],
      [lv10, 10],
    ] as const) {
      const scaled = computeEnemyScaledStats('spitter', expectedLevel);
      expect(enemy.enemyLevel).toBe(expectedLevel);
      expect(enemy.hp).toBe(scaled.maxHp);
      expect(enemy.maxHp).toBe(scaled.maxHp);
      expect(enemy.contactDamage).toBe(scaled.contactDamage);
      expect(enemy.projectileDamage).toBe(scaled.projectileDamage);
      expect(enemy.scoreValue).toBe(scaled.scoreValue);
    }

    expect(lv5.maxHp).toBeGreaterThan(lv1.maxHp);
    expect(lv10.maxHp).toBeGreaterThan(lv5.maxHp);
    expect(lv10.projectileDamage).toBeGreaterThan(lv5.projectileDamage);

    // Clamps levels below 1 to 1
    const clamped = new Enemy(63, 'crawler', 300, 300, 1, 0);
    expect(clamped.enemyLevel).toBe(1);
    expect(clamped.maxHp).toBe(ENEMY_BASE_STATS.crawler.hp);
  });

  it('renders Nv.X level badge safely when fillText is present (with or without measureText) and omits it for boss', () => {
    const calls: { text: string; x: number; y: number }[] = [];
    const makeTextCtx = (withMeasureText: boolean): CanvasRenderingContext2D => {
      const recorder = createSpyCanvasContext();
      const raw = recorder.ctx as unknown as Record<string, unknown>;
      raw.fillText = (text: string, x: number, y: number): void => {
        calls.push({ text, x, y });
      };
      if (withMeasureText) {
        raw.measureText = (text: string) => ({ width: text.length * 6 });
      }
      return recorder.ctx;
    };

    const undamaged = new Enemy(70, 'crawler', 300, 300, 1, 3);
    expect(() => undamaged.render(makeTextCtx(true))).not.toThrow();
    expect(calls).toHaveLength(1);
    expect(calls[0].text).toBe('Nv.3');
    const undamagedY = calls[0].y;

    // Damaged enemy shifts badge upward above the health bar
    undamaged.takeDamage(20, 0, 0);
    expect(() => undamaged.render(makeTextCtx(false))).not.toThrow();
    expect(calls).toHaveLength(2);
    expect(calls[1].text).toBe('Nv.3');
    expect(calls[1].y).toBeLessThan(undamagedY);

    // Boss skips the small overhead badge
    const boss = new Enemy(71, 'boss', 300, 300, 3, 8);
    expect(() => boss.render(makeTextCtx(true))).not.toThrow();
    expect(calls).toHaveLength(2);
  });
});

describe('Level Markers & Wave Integration', () => {
  it('parses markers 5, 6, 7, 8 as orbiter, bulwark, bomber, phantom', () => {
    const def: LevelDefinition = {
      id: 1,
      name: 'Marker Test',
      subtitle: 'All new markers',
      palette: LEVELS[0].palette,
      grid: [
        '########',
        '#P5678.#',
        '#......#',
        '########',
      ],
      waves: [],
    };
    const parsed = parseLevel(def);
    expect(parsed.enemies.map((e) => e.kind)).toEqual([
      'orbiter',
      'bulwark',
      'bomber',
      'phantom',
    ]);
  });

  it('integrates new enemy kinds across arena waves while preserving arena 3 boss wave', () => {
    const waveKinds = (levelIndex: number): Set<EnemyKind> => {
      const kinds = new Set<EnemyKind>();
      for (const wave of LEVELS[levelIndex].waves) {
        for (const s of wave.spawns) kinds.add(s.kind);
      }
      return kinds;
    };

    const a1 = waveKinds(0);
    expect(a1.has('orbiter')).toBe(true);
    expect(a1.has('bomber')).toBe(true);

    const a2 = waveKinds(1);
    expect(a2.has('orbiter')).toBe(true);
    expect(a2.has('bulwark')).toBe(true);
    expect(a2.has('phantom')).toBe(true);

    const a3 = waveKinds(2);
    expect(a3.has('orbiter')).toBe(true);
    expect(a3.has('bulwark')).toBe(true);
    expect(a3.has('bomber')).toBe(true);
    expect(a3.has('phantom')).toBe(true);

    const bossWave = LEVELS[2].waves[3];
    expect(bossWave.spawns.some((s) => s.kind === 'boss' && s.count === 1)).toBe(true);
  });
});

describe('Co-op Multi-Target AI & Player Count', () => {
  it('selects the nearest player target when passed a Rect[] array', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const level = makeOpenArena(1);
    const enemy = new Enemy(100, 'crawler', 320, 260, 1);

    const farRight: Rect = { x: 600, y: 248, w: 26, h: 28 };
    const closeLeft: Rect = { x: 200, y: 248, w: 26, h: 28 };

    enemy.update(0.05, [farRight, closeLeft], level);
    expect(enemy.vx).toBeLessThan(0);
    expect(enemy.facing).toBe(-1);

    const closeRight: Rect = { x: 380, y: 248, w: 26, h: 28 };
    const farLeft: Rect = { x: 80, y: 248, w: 26, h: 28 };

    enemy.update(0.05, [farLeft, closeRight], level);
    expect(enemy.vx).toBeGreaterThan(0);
    expect(enemy.facing).toBe(1);
  });

  it('handles an empty target array [] safely without throwing or producing NaN', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const level = makeOpenArena(1);

    for (const kind of ALL_KINDS) {
      const enemy = new Enemy(200, kind, 320, 260, 1);
      for (let i = 0; i < 15; i++) {
        expect(() => enemy.update(0.05, [], level)).not.toThrow();
        expect(Number.isFinite(enemy.x)).toBe(true);
        expect(Number.isFinite(enemy.y)).toBe(true);
        expect(Number.isFinite(enemy.vx)).toBe(true);
        expect(Number.isFinite(enemy.vy)).toBe(true);
      }
    }
  });

  it('stores playerCount with default 1 and custom values cleanly', () => {
    const soloEnemy = new Enemy(301, 'crawler', 300, 300);
    expect(soloEnemy.playerCount).toBe(1);

    const quadEnemy = new Enemy(302, 'bulwark', 300, 300, 2, 3, 4);
    expect(quadEnemy.playerCount).toBe(4);

    const clampedEnemy = new Enemy(303, 'spitter', 300, 300, 1, 1, 0);
    expect(clampedEnemy.playerCount).toBe(1);
  });
});

describe('Grinch Boss', () => {
  it('uses boss dimensions, base stats, knockback resistance, halved stagger, and omits overhead Nv.X badge and HP bar', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const grinch = new Enemy(400, 'grinch_boss', 320, 320, 3, 5);

    expect(grinch.w).toBe(64);
    expect(grinch.h).toBe(68);
    expect(grinch.stompImmune).toBe(false);

    const scaled = computeEnemyScaledStats('grinch_boss', 5);
    expect(grinch.maxHp).toBe(scaled.maxHp);
    expect(grinch.contactDamage).toBe(scaled.contactDamage);
    expect(grinch.projectileDamage).toBe(scaled.projectileDamage);
    expect(grinch.scoreValue).toBe(scaled.scoreValue);

    const lv1 = new Enemy(401, 'grinch_boss', 320, 320, 1, 1);
    expect(lv1.maxHp).toBe(ENEMY_BASE_STATS.grinch_boss.hp);
    expect(lv1.contactDamage).toBe(ENEMY_BASE_STATS.grinch_boss.contactDamage);
    expect(lv1.projectileDamage).toBe(ENEMY_BASE_STATS.grinch_boss.projectileDamage);
    expect(lv1.scoreValue).toBe(ENEMY_BASE_STATS.grinch_boss.scoreValue);

    // 0.25x knockback resistance
    grinch.takeDamage(50, 200, -120);
    expect(grinch.vx).toBeCloseTo(50, 4);
    expect(grinch.vy).toBeCloseTo(-30, 4);

    // 0.5x stagger duration
    grinch.applyStagger(1.2);
    expect(grinch.staggerTimer).toBeCloseTo(0.6, 4);

    // Omits overhead Nv.X badge and small world-space HP bar even when damaged
    const textCalls: string[] = [];
    const worldFillRectCalls: number[][] = [];
    let transformDepth = 0;
    const recorder = createSpyCanvasContext();
    const raw = recorder.ctx as unknown as Record<string, unknown>;
    raw.save = (): void => {
      transformDepth += 1;
    };
    raw.restore = (): void => {
      transformDepth -= 1;
    };
    raw.fillText = (text: string): void => {
      textCalls.push(text);
    };
    raw.measureText = (text: string) => ({ width: text.length * 6 });
    raw.fillRect = (x: number, y: number, w: number, h: number): void => {
      if (transformDepth === 0) {
        worldFillRectCalls.push([x, y, w, h]);
      }
    };

    expect(() => grinch.render(recorder.ctx)).not.toThrow();
    expect(textCalls).toHaveLength(0);
    expect(worldFillRectCalls).toHaveLength(0);
  });

  it('cycles normal and enraged spread, leap shockwave, and spiral ring patterns with finite coordinates', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const level = makeOpenArena(3, 28, 22);
    const playerRect: Rect = { x: 260, y: 260, w: 24, h: 24 };

    const collectCycle = (enraged: boolean) => {
      const grinch = new Enemy(enraged ? 411 : 410, 'grinch_boss', 520, 340, 3);
      if (enraged) {
        grinch.hp = Math.floor(grinch.maxHp * 0.5);
      }

      const events: ReturnType<Enemy['update']>[] = [];
      let renderedWindup = false;
      let renderedLeap = false;
      for (let i = 0; i < 240 && events.length < 3; i++) {
        const out = grinch.update(0.05, playerRect, level);
        expect(Number.isFinite(grinch.x)).toBe(true);
        expect(Number.isFinite(grinch.y)).toBe(true);
        expect(Number.isFinite(grinch.vx)).toBe(true);
        expect(Number.isFinite(grinch.vy)).toBe(true);
        expect(Number.isFinite(grinch.jumpZ)).toBe(true);

        if (!renderedWindup && grinch.vx === 0 && grinch.vy === 0 && i > 10) {
          const spy = createSpyCanvasContext();
          expect(() => grinch.render(spy.ctx)).not.toThrow();
          renderedWindup = true;
        }
        if (!renderedLeap && grinch.jumpZ > 10) {
          const spy = createSpyCanvasContext();
          expect(() => grinch.render(spy.ctx)).not.toThrow();
          renderedLeap = true;
        }

        if (out.projectiles.length > 0 || out.landedShockwave) {
          for (const p of out.projectiles) {
            expect(Number.isFinite(p.x)).toBe(true);
            expect(Number.isFinite(p.y)).toBe(true);
            expect(Number.isFinite(p.vx)).toBe(true);
            expect(Number.isFinite(p.vy)).toBe(true);
          }
          events.push(out);
        }
      }

      expect(renderedWindup).toBe(true);
      expect(renderedLeap).toBe(true);
      expect(events).toHaveLength(3);
      return events;
    };

    const normal = collectCycle(false);
    // Pattern 0: normal gift_bomb spread (3)
    expect(normal[0].landedShockwave).toBe(false);
    expect(normal[0].projectiles).toHaveLength(3);
    expect(normal[0].projectiles.every((p) => p.shape === 'gift_bomb' && p.radius === 9)).toBe(true);
    expect(normal[0].projectiles[1].color).toBe(getEnemyBiomeTheme(3).projectile);
    for (const p of normal[0].projectiles) {
      expect(Math.hypot(p.vx, p.vy)).toBeCloseTo(265, 2);
    }

    // Pattern 1: normal leap shockwave burst (6)
    expect(normal[1].landedShockwave).toBe(true);
    expect(normal[1].projectiles).toHaveLength(6);
    for (const p of normal[1].projectiles) {
      expect(p.radius).toBe(7.5);
      expect(p.shape).toBe('orb');
      expect(Math.hypot(p.vx, p.vy)).toBeCloseTo(215, 2);
    }

    // Pattern 2: normal spiral ring (8 alternating gift_bomb & orb)
    expect(normal[2].landedShockwave).toBe(false);
    expect(normal[2].projectiles).toHaveLength(8);
    normal[2].projectiles.forEach((p, idx) => {
      expect(p.shape).toBe(idx % 2 === 0 ? 'gift_bomb' : 'orb');
      expect(p.radius).toBe(8);
      expect(Math.hypot(p.vx, p.vy)).toBeCloseTo(235, 2);
    });

    const enraged = collectCycle(true);
    // Pattern 0: enraged gift_bomb spread (5)
    expect(enraged[0].landedShockwave).toBe(false);
    expect(enraged[0].projectiles).toHaveLength(5);
    expect(enraged[0].projectiles.every((p) => p.shape === 'gift_bomb' && p.radius === 9)).toBe(true);
    expect(enraged[0].projectiles[2].color).toBe(getEnemyBiomeTheme(3).projectile);
    for (const p of enraged[0].projectiles) {
      expect(Math.hypot(p.vx, p.vy)).toBeCloseTo(310, 2);
    }

    // Pattern 1: enraged leap shockwave burst (10)
    expect(enraged[1].landedShockwave).toBe(true);
    expect(enraged[1].projectiles).toHaveLength(10);
    for (const p of enraged[1].projectiles) {
      expect(p.radius).toBe(7.5);
      expect(p.shape).toBe('orb');
      expect(Math.hypot(p.vx, p.vy)).toBeCloseTo(260, 2);
    }

    // Pattern 2: enraged spiral ring (12 alternating gift_bomb & orb)
    expect(enraged[2].landedShockwave).toBe(false);
    expect(enraged[2].projectiles).toHaveLength(12);
    enraged[2].projectiles.forEach((p, idx) => {
      expect(p.shape).toBe(idx % 2 === 0 ? 'gift_bomb' : 'orb');
      expect(p.radius).toBe(8);
      expect(p.color).toBe(idx % 2 === 0 ? '#ef4444' : '#22c55e');
      expect(Math.hypot(p.vx, p.vy)).toBeCloseTo(280, 2);
    });

    // Also render enraged + hurt flash on minimal Canvas2D spy
    const flashGrinch = new Enemy(412, 'grinch_boss', 320, 320, 2);
    flashGrinch.hp = Math.floor(flashGrinch.maxHp * 0.4);
    flashGrinch.takeDamage(1, 0, 0);
    const spy = createSpyCanvasContext();
    expect(() => flashGrinch.render(spy.ctx)).not.toThrow();
  });
});

describe('Wave 2 Unique Bosses', () => {
  it('constructs mech, frost, magma, and void bosses with expected dimensions, stomp immunity, knockback resist, stagger, and no Nv.X badge', () => {
    const specs: Array<{
      kind: EnemyKind;
      w: number;
      h: number;
      stompImmune: boolean;
    }> = [
      { kind: 'mech_boss', w: 68, h: 68, stompImmune: true },
      { kind: 'frost_boss', w: 64, h: 66, stompImmune: false },
      { kind: 'magma_boss', w: 70, h: 68, stompImmune: true },
      { kind: 'void_boss', w: 66, h: 66, stompImmune: false },
    ];

    specs.forEach((spec, idx) => {
      const boss = new Enemy(500 + idx, spec.kind, 320, 320, 3, 4);
      expect(boss.w).toBe(spec.w);
      expect(boss.h).toBe(spec.h);
      expect(boss.stompImmune).toBe(spec.stompImmune);

      const scaled = computeEnemyScaledStats(spec.kind, 4);
      expect(boss.maxHp).toBe(scaled.maxHp);
      expect(boss.contactDamage).toBe(scaled.contactDamage);
      expect(boss.projectileDamage).toBe(scaled.projectileDamage);
      expect(boss.scoreValue).toBe(scaled.scoreValue);

      // 0.25x knockback resist
      boss.takeDamage(40, 200, -100);
      expect(boss.vx).toBeCloseTo(50, 4);
      expect(boss.vy).toBeCloseTo(-25, 4);

      // 0.5x stagger duration
      boss.applyStagger(1.0);
      expect(boss.staggerTimer).toBeCloseTo(0.5, 4);

      // Omit overhead Nv.X badge & small world-space HP bar
      const textCalls: string[] = [];
      const worldFillRectCalls: number[][] = [];
      let transformDepth = 0;
      const recorder = createSpyCanvasContext();
      const raw = recorder.ctx as unknown as Record<string, unknown>;
      raw.save = (): void => {
        transformDepth += 1;
      };
      raw.restore = (): void => {
        transformDepth -= 1;
      };
      raw.fillText = (text: string): void => {
        textCalls.push(text);
      };
      raw.measureText = (text: string) => ({ width: text.length * 6 });
      raw.fillRect = (x: number, y: number, w: number, h: number): void => {
        if (transformDepth === 0) {
          worldFillRectCalls.push([x, y, w, h]);
        }
      };

      expect(() => boss.render(recorder.ctx)).not.toThrow();
      expect(textCalls).toHaveLength(0);
      expect(worldFillRectCalls).toHaveLength(0);

      // Enraged + hurt flash render safely across biomes
      boss.hp = Math.floor(boss.maxHp * 0.4);
      boss.takeDamage(1, 0, 0);
      expect(() => boss.render(createSpyCanvasContext().ctx)).not.toThrow();
    });
  });

  it('mech_boss cycles twin mech_missile pods, jetpack slam shockwave, and radial plasma spiral (normal & enraged)', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const level = makeOpenArena(2, 28, 22);
    const playerRect: Rect = { x: 260, y: 260, w: 24, h: 24 };

    const runCycle = (enraged: boolean) => {
      const boss = new Enemy(enraged ? 521 : 520, 'mech_boss', 520, 340, 2);
      if (enraged) boss.hp = Math.floor(boss.maxHp * 0.4);
      const events: ReturnType<Enemy['update']>[] = [];
      let renderedLeap = false;
      for (let i = 0; i < 240 && events.length < 3; i++) {
        const out = boss.update(0.05, playerRect, level);
        expect(Number.isFinite(boss.x)).toBe(true);
        expect(Number.isFinite(boss.y)).toBe(true);
        if (!renderedLeap && boss.jumpZ > 15) {
          expect(() => boss.render(createSpyCanvasContext().ctx)).not.toThrow();
          renderedLeap = true;
        }
        if (out.projectiles.length > 0 || out.landedShockwave) {
          events.push(out);
        }
      }
      expect(renderedLeap).toBe(true);
      expect(events).toHaveLength(3);
      return events;
    };

    const normal = runCycle(false);
    expect(normal[0].projectiles).toHaveLength(6);
    expect(normal[0].projectiles.every((p) => p.shape === 'mech_missile')).toBe(true);
    expect(normal[0].projectiles.every((p) => p.color === '#f97316' || p.color === '#38bdf8')).toBe(true);
    expect(normal[1].landedShockwave).toBe(true);
    expect(normal[1].projectiles).toHaveLength(6);
    expect(normal[2].projectiles).toHaveLength(8);
    expect(normal[2].projectiles.every((p) => p.color === getEnemyBiomeTheme(2).projectile)).toBe(true);

    const enraged = runCycle(true);
    expect(enraged[0].projectiles).toHaveLength(8);
    expect(enraged[0].projectiles.every((p) => p.shape === 'mech_missile')).toBe(true);
    expect(enraged[1].landedShockwave).toBe(true);
    expect(enraged[1].projectiles).toHaveLength(8);
    expect(enraged[2].projectiles).toHaveLength(10);
    expect(enraged[2].projectiles.every((p) => p.color === getEnemyBiomeTheme(2).projectile)).toBe(true);
  });

  it('frost_boss cycles cryo_shard fan, counter-rotating twin rings, and icy glide charge (normal & enraged)', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const level = makeOpenArena(2, 28, 22);
    const playerRect: Rect = { x: 260, y: 260, w: 24, h: 24 };

    const runCycle = (enraged: boolean) => {
      const boss = new Enemy(enraged ? 531 : 530, 'frost_boss', 520, 340, 2);
      if (enraged) boss.hp = Math.floor(boss.maxHp * 0.4);
      const events: ReturnType<Enemy['update']>[] = [];
      let maxSpeed = 0;
      let renderedChargeWindup = false;
      for (let i = 0; i < 240; i++) {
        const out = boss.update(0.05, playerRect, level);
        const speed = Math.hypot(boss.vx, boss.vy);
        if (speed > maxSpeed) maxSpeed = speed;
        if (events.length === 2 && !renderedChargeWindup && boss.vx === 0 && boss.vy === 0 && i > 40) {
          expect(() => boss.render(createSpyCanvasContext().ctx)).not.toThrow();
          renderedChargeWindup = true;
        }
        if (out.projectiles.length > 0 || out.landedShockwave) {
          events.push(out);
          if (events.length === 3) break;
        }
      }
      return { events, maxSpeed, renderedChargeWindup };
    };

    const normal = runCycle(false);
    expect(normal.events[0].projectiles).toHaveLength(5);
    expect(normal.events[0].projectiles.every((p) => p.shape === 'cryo_shard')).toBe(true);
    expect(normal.events[0].projectiles.every((p) => p.color === '#38bdf8' || p.color === '#bae6fd')).toBe(true);
    expect(normal.events[1].projectiles).toHaveLength(16);
    expect(normal.events[1].projectiles.filter((p) => p.shape === 'cryo_shard')).toHaveLength(8);
    expect(normal.events[1].projectiles.filter((p) => p.shape === 'orb')).toHaveLength(8);
    expect(normal.renderedChargeWindup).toBe(true);
    expect(normal.maxSpeed).toBeCloseTo(300, 1);

    const enraged = runCycle(true);
    expect(enraged.events[0].projectiles).toHaveLength(7);
    expect(enraged.events[0].projectiles.every((p) => p.shape === 'cryo_shard')).toBe(true);
    expect(enraged.events[1].projectiles).toHaveLength(16);
    expect(enraged.maxSpeed).toBeCloseTo(360, 1);
  });

  it('magma_boss cycles heavy fireballs, bull-charge shockwave (end & wall hit), and lava ring (normal & enraged)', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const level = makeOpenArena(3, 32, 26);
    const playerRect: Rect = { x: 260, y: 260, w: 24, h: 24 };

    const runCycle = (enraged: boolean) => {
      const boss = new Enemy(enraged ? 541 : 540, 'magma_boss', 640, 420, 3);
      if (enraged) boss.hp = Math.floor(boss.maxHp * 0.4);
      const events: ReturnType<Enemy['update']>[] = [];
      let maxSpeed = 0;
      let renderedChargeWindup = false;
      for (let i = 0; i < 240 && events.length < 3; i++) {
        const out = boss.update(0.05, playerRect, level);
        const speed = Math.hypot(boss.vx, boss.vy);
        if (speed > maxSpeed) maxSpeed = speed;
        if (events.length === 1 && !renderedChargeWindup && boss.vx === 0 && boss.vy === 0) {
          expect(() => boss.render(createSpyCanvasContext().ctx)).not.toThrow();
          renderedChargeWindup = true;
        }
        if (out.projectiles.length > 0 || out.landedShockwave) {
          events.push(out);
        }
      }
      expect(events).toHaveLength(3);
      return { events, maxSpeed, renderedChargeWindup };
    };

    const normal = runCycle(false);
    expect(normal.events[0].projectiles).toHaveLength(3);
    expect(normal.events[0].projectiles.every((p) => p.color === '#f97316' && p.radius === 9)).toBe(true);
    expect(normal.renderedChargeWindup).toBe(true);
    expect(normal.maxSpeed).toBeCloseTo(295, 1);
    expect(normal.events[1].landedShockwave).toBe(true);
    expect(normal.events[2].projectiles).toHaveLength(8);
    expect(
      normal.events[2].projectiles.every(
        (p) => p.color === '#fb923c' || p.color === getEnemyBiomeTheme(3).projectile,
      ),
    ).toBe(true);

    const enraged = runCycle(true);
    expect(enraged.events[0].projectiles).toHaveLength(5);
    expect(enraged.events[0].projectiles.every((p) => p.color === '#f97316' && p.radius === 10)).toBe(true);
    expect(enraged.maxSpeed).toBeCloseTo(355, 1);
    expect(enraged.events[1].landedShockwave).toBe(true);
    expect(enraged.events[2].projectiles).toHaveLength(12);

    // Wall-hit bull-charge shockwave in tight arena
    const tightLevel = makeOpenArena(3, 12, 10);
    const wallBoss = new Enemy(542, 'magma_boss', 180, 180, 3);
    const nearWallPlayer: Rect = { x: 80, y: 168, w: 24, h: 24 };
    const wallEvents: ReturnType<Enemy['update']>[] = [];
    for (let i = 0; i < 160 && wallEvents.length < 2; i++) {
      const out = wallBoss.update(0.05, nearWallPlayer, tightLevel);
      if (out.projectiles.length > 0 || out.landedShockwave) {
        wallEvents.push(out);
      }
    }
    expect(wallEvents).toHaveLength(2);
    expect(wallEvents[1].landedShockwave).toBe(true);
    expect(wallBoss.vx).toBe(0);
    expect(wallBoss.vy).toBe(0);
  });

  it('void_boss blinks to walkable tile with arrival ring, fires cosmic spiral, and singularity cross-barrage (normal & enraged)', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const level = makeOpenArena(3, 28, 22);
    const playerRect: Rect = { x: 280, y: 280, w: 24, h: 24 };
    const playerCx = playerRect.x + playerRect.w * 0.5;
    const playerCy = playerRect.y + playerRect.h * 0.5;

    const runCycle = (enraged: boolean) => {
      const boss = new Enemy(enraged ? 551 : 550, 'void_boss', 760, 560, 3);
      if (enraged) boss.hp = Math.floor(boss.maxHp * 0.4);
      const events: ReturnType<Enemy['update']>[] = [];
      let blinkedValid = false;
      for (let i = 0; i < 240 && events.length < 3; i++) {
        const prevX = boss.centerX;
        const prevY = boss.centerY;
        const out = boss.update(0.05, playerRect, level);
        const jumpDist = Math.hypot(boss.centerX - prevX, boss.centerY - prevY);
        if (jumpDist > 80 && !blinkedValid) {
          const distFromPlayer = Math.hypot(boss.centerX - playerCx, boss.centerY - playerCy);
          expect(distFromPlayer).toBeGreaterThanOrEqual(80);
          expect(distFromPlayer).toBeLessThanOrEqual(240);
          const col = Math.floor(boss.centerX / level.tileSize);
          const row = Math.floor(boss.centerY / level.tileSize);
          expect(level.tiles[row][col]).not.toBe('wall');
          blinkedValid = true;
        }
        if (out.projectiles.length > 0 || out.landedShockwave) {
          events.push(out);
        }
      }
      expect(blinkedValid).toBe(true);
      expect(events).toHaveLength(3);
      return events;
    };

    const normal = runCycle(false);
    expect(normal[0].projectiles).toHaveLength(6);
    expect(
      normal[0].projectiles.every(
        (p) => p.color === '#c084fc' || p.color === getEnemyBiomeTheme(3).projectile,
      ),
    ).toBe(true);
    expect(normal[1].projectiles).toHaveLength(8);
    expect(normal[2].projectiles).toHaveLength(8);

    const enraged = runCycle(true);
    expect(enraged[0].projectiles).toHaveLength(8);
    expect(enraged[1].projectiles).toHaveLength(10);
    expect(enraged[2].projectiles).toHaveLength(16);
  });
});
