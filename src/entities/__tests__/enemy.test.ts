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
