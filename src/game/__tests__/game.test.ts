import { describe, expect, it } from 'vitest';
import { InputManager } from '../../engine/input';
import { circleIntersectsArc, normalize, segmentIntersectsCircle } from '../../engine/math';
import { moveAndCollideTopDown, resolveSoftSeparation } from '../../engine/physics';
import { Enemy } from '../../entities/enemy';
import { Player } from '../../entities/player';
import { Game } from '../game';
import { LEVELS, parseLevel } from '../../levels/levels';
import {
  BOSS_ROTATION,
  RED_BOSS_ORB_CHANCE_BOSS_ARENA,
  RED_BOSS_ORB_CHANCE_NORMAL,
  generateEndlessWaves,
  getBossKindForArena,
  isBossArena,
  pickRedOrbBossKind,
  rollRedBossOrbSpawn,
} from '../../levels/endlessWaves';
import {
  createSeededRng,
  deriveArenaSeed,
  generateProceduralLevel,
} from '../../levels/proceduralMap';
import { getArenaEnemyLevelRange, rollEnemyLevelForArena } from '../../systems/scaling';
import { createDefaultStats } from '../../entities/player';
import { PlayerBuild, RELIC_CATALOG, RELIC_ORDER } from '../../systems/stats';
import {
  CHARACTER_CATALOG,
  CHARACTER_ORDER,
  ULTIMATE_MAX_CHARGE,
} from '../../systems/characters';
import { MAGIC_CHARGE_DURATION } from '../../systems/magic';

function createMockInput(
  pressed: string[] = [],
  down: string[] = [],
  mouse?: { x: number; y: number },
): InputManager {
  const input = new InputManager();
  const pressedSet = new Set(pressed);
  const downSet = new Set(down);
  input.isPressed = (action) => pressedSet.has(action);
  input.isDown = (action) => downSet.has(action);
  input.isReleased = () => false;
  input.getAxisX = () => (downSet.has('right') ? 1 : 0) - (downSet.has('left') ? 1 : 0);
  input.getAxisY = () => (downSet.has('down') ? 1 : 0) - (downSet.has('up') ? 1 : 0);
  input.getMoveVector = () => normalize(input.getAxisX(), input.getAxisY());
  if (mouse) {
    input.mouseX = mouse.x;
    input.mouseY = mouse.y;
    input.hasMouseMoved = true;
  }
  return input;
}

describe('Top-down Arenas', () => {
  it('parses all 3 arenas (52x36) with full perimeter, decor, props, reachable spawns, altars, portals, waves, and boss wave', () => {
    expect(LEVELS).toHaveLength(3);
    for (const def of LEVELS) {
      expect(def.grid).toHaveLength(36);
      for (const row of def.grid) {
        expect(row).toHaveLength(52);
      }

      const parsed = parseLevel(def);
      expect(parsed.width).toBe(52);
      expect(parsed.height).toBe(36);
      expect(parsed.tiles[0].every((t) => t === 'wall')).toBe(true);
      expect(parsed.tiles[parsed.height - 1].every((t) => t === 'wall')).toBe(true);
      expect(parsed.tiles.every((row) => row[0] === 'wall' && row[parsed.width - 1] === 'wall')).toBe(
        true,
      );
      expect(parsed.props.length).toBeGreaterThan(0);
      expect(parsed.decor.some((row) => row.some((d) => d !== 'none'))).toBe(true);
      expect(parsed.playerSpawn.x).toBeGreaterThan(0);
      expect(parsed.playerSpawn.y).toBeGreaterThan(0);
      expect(parsed.altarPoints.length).toBeGreaterThanOrEqual(1);
      expect(parsed.portalRect).not.toBeNull();
      expect(parsed.waves.length).toBeGreaterThanOrEqual(3);

      // BFS walkability reachability avoiding walls and hazards
      const ts = parsed.tileSize;
      const toCell = (x: number, y: number): { r: number; c: number } => ({
        r: Math.floor(y / ts),
        c: Math.floor(x / ts),
      });
      const isWalkable = (r: number, c: number): boolean => {
        if (r < 0 || c < 0 || r >= parsed.height || c >= parsed.width) return false;
        const tile = parsed.tiles[r][c];
        return tile !== 'wall' && tile !== 'hazard';
      };

      const start = toCell(parsed.playerSpawn.x + 12, parsed.playerSpawn.y + 12);
      expect(isWalkable(start.r, start.c)).toBe(true);

      const visited = new Set<string>();
      const queue: { r: number; c: number }[] = [start];
      const key = (r: number, c: number): string => `${r},${c}`;
      visited.add(key(start.r, start.c));

      const dirs = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];
      while (queue.length > 0) {
        const cur = queue.shift()!;
        for (const [dr, dc] of dirs) {
          const nr = cur.r + dr;
          const nc = cur.c + dc;
          const nk = key(nr, nc);
          if (!visited.has(nk) && isWalkable(nr, nc)) {
            visited.add(nk);
            queue.push({ r: nr, c: nc });
          }
        }
      }

      const altarCell = toCell(parsed.altarPoints[0].x, parsed.altarPoints[0].y);
      expect(isWalkable(altarCell.r, altarCell.c)).toBe(true);
      expect(visited.has(key(altarCell.r, altarCell.c))).toBe(true);

      const portalCell = toCell(
        parsed.portalRect!.x + parsed.portalRect!.w * 0.5,
        parsed.portalRect!.y + parsed.portalRect!.h * 0.5,
      );
      expect(isWalkable(portalCell.r, portalCell.c)).toBe(true);
      expect(visited.has(key(portalCell.r, portalCell.c))).toBe(true);

      for (const enemy of parsed.enemies) {
        const ec = toCell(enemy.x, enemy.y);
        expect(isWalkable(ec.r, ec.c)).toBe(true);
        expect(visited.has(key(ec.r, ec.c))).toBe(true);
      }

      for (const pickup of parsed.pickups) {
        const pc = toCell(pickup.x, pickup.y);
        expect(isWalkable(pc.r, pc.c)).toBe(true);
        expect(visited.has(key(pc.r, pc.c))).toBe(true);
      }
    }

    const arena3 = parseLevel(LEVELS[2]);
    expect(arena3.waves[3].spawns.some((s) => s.kind === 'boss')).toBe(true);
  });
});

describe('Top-down Movement & Physics', () => {
  it('normalizes 8-way diagonal input and slides along walls without NaNs or tunneling', () => {
    const level = parseLevel(LEVELS[0]);
    const input = createMockInput([], ['right', 'down']);
    const vec = input.getMoveVector();
    expect(Math.hypot(vec.x, vec.y)).toBeCloseTo(1, 5);
    expect(vec.x).toBeCloseTo(Math.SQRT1_2, 5);
    expect(vec.y).toBeCloseTo(Math.SQRT1_2, 5);

    // Zero gravity check: idle player stays at spawn Y
    const player = new Player(level.playerSpawn.x, level.playerSpawn.y);
    const startY = player.y;
    for (let i = 0; i < 20; i++) {
      player.update(0.016, createMockInput(), level);
    }
    expect(player.y).toBe(startY);
    expect(player.vy).toBe(0);

    // Axis-separated wall sliding along top wall
    const ts = level.tileSize;
    const body = { x: ts * 4, y: ts + 2, w: 26, h: 28, vx: 300, vy: -400 };
    const res = moveAndCollideTopDown(body, level, 0.05);
    expect(res.hitY).toBe(true);
    expect(body.vy).toBe(0);
    expect(body.y).toBeGreaterThanOrEqual(ts);
    expect(body.x).toBeGreaterThan(ts * 4);
    expect(Number.isFinite(body.x)).toBe(true);
    expect(Number.isFinite(body.y)).toBe(true);
  });

  it('pushes overlapping enemies apart with resolveSoftSeparation', () => {
    const e1 = new Enemy(1, 'crawler', 300, 300);
    const e2 = new Enemy(2, 'crawler', 300, 300);
    const initialDist = Math.hypot(e2.centerX - e1.centerX, e2.centerY - e1.centerY);
    expect(initialDist).toBe(0);

    resolveSoftSeparation([e1, e2], 0.85, 0.5);
    const afterDist = Math.hypot(e2.centerX - e1.centerX, e2.centerY - e1.centerY);
    expect(afterDist).toBeGreaterThan(0);
  });
});

describe('360° Combat Mechanics', () => {
  it('detects 360° Hoja Goop arcs and Látigo Goop segments + sweetspots across angles', () => {
    const angles = [0, Math.PI / 2, Math.PI, -Math.PI / 4];
    for (const angle of angles) {
      const tx = 200 + Math.cos(angle) * 48;
      const ty = 200 + Math.sin(angle) * 48;
      expect(circleIntersectsArc(tx, ty, 12, 200, 200, 62, angle, 1.0)).toBe(true);
      expect(
        circleIntersectsArc(
          200 - Math.cos(angle) * 48,
          200 - Math.sin(angle) * 48,
          10,
          200,
          200,
          62,
          angle,
          0.9,
        ),
      ).toBe(false);

      const tipX = 200 + Math.cos(angle) * 138;
      const tipY = 200 + Math.sin(angle) * 138;
      expect(segmentIntersectsCircle(200, 200, tipX, tipY, tx, ty, 12)).toBe(true);
      expect(
        segmentIntersectsCircle(
          200,
          200,
          tipX,
          tipY,
          200 + Math.cos(angle + Math.PI / 2) * 80,
          200 + Math.sin(angle + Math.PI / 2) * 80,
          10,
        ),
      ).toBe(false);
    }

    // 3-hit blade combo scaling (55 / 95 / 150) & whip (90 / 145)
    const level = parseLevel(LEVELS[0]);
    const player = new Player(level.playerSpawn.x, level.playerSpawn.y);
    const enemy = new Enemy(1, 'crawler', player.centerX + 40, player.centerY);

    let out = player.update(0.016, createMockInput(['melee']), level);
    expect(out.attack?.kind).toBe('arc');
    expect(out.attack?.comboStep).toBe(1);
    expect(out.attack?.baseDamage).toBe(55);

    for (let i = 0; i < 15; i++) player.update(0.016, createMockInput(), level);
    out = player.update(0.016, createMockInput(['melee']), level);
    expect(out.attack?.comboStep).toBe(2);
    expect(out.attack?.baseDamage).toBe(95);

    for (let i = 0; i < 15; i++) player.update(0.016, createMockInput(), level);
    out = player.update(0.016, createMockInput(['melee']), level);
    expect(out.attack?.comboStep).toBe(3);
    expect(out.attack?.baseDamage).toBe(150);
    expect(out.attack?.isComboFinisher).toBe(true);

    // Finisher kills 130 HP Lv.1 crawler
    expect(enemy.takeDamage(out.attack!.baseDamage, 200, 0)).toBe(true);

    // Switch to whip and confirm 360° segment attack properties
    player.update(0.016, createMockInput(['weaponWhip']), level);
    for (let i = 0; i < 25; i++) player.update(0.016, createMockInput(), level);
    out = player.update(
      0.016,
      createMockInput(['melee'], [], { x: player.centerX, y: player.centerY + 100 }),
      level,
    );
    expect(out.attack?.kind).toBe('whip');
    expect(out.attack?.baseDamage).toBe(90);
    expect(out.attack?.sweetspotBaseDamage).toBe(145);
    expect(out.attack?.tipY).toBeGreaterThan(out.attack!.originY);
    expect(out.attack?.sweetspotStartRatio).toBeCloseTo(1 - 0.42, 4);
  });

  it('switches weapons resetting combo, grants dash invulnerability, and fires 360° Goop Bolts', () => {
    const level = parseLevel(LEVELS[0]);
    const player = new Player(level.playerSpawn.x, level.playerSpawn.y);

    // Start combo then switch
    player.update(0.016, createMockInput(['melee']), level);
    expect(player.comboStep).toBe(1);
    let out = player.update(0.016, createMockInput(['switchWeapon']), level);
    expect(out.switchedWeapon).toBe('whip');
    expect(player.comboStep).toBe(0);
    out = player.update(0.016, createMockInput(['weaponBlade']), level);
    expect(out.switchedWeapon).toBe('blade');
    out = player.update(0.016, createMockInput(['weaponWhip']), level);
    expect(out.switchedWeapon).toBe('whip');

    // Dash invulnerability
    out = player.update(0.016, createMockInput(['dash'], ['left']), level);
    expect(out.dashed).toBe(true);
    expect(player.isDashing()).toBe(true);
    expect(player.takeDamage(28, player.centerX + 40, player.centerY)).toBe(false);
    expect(player.hp).toBe(300);

    // 360° Goop Bolt trajectory matches aimAngle
    const startEnergy = player.energy;
    const shootOut = player.update(
      0.016,
      createMockInput(['shoot'], [], { x: player.centerX, y: player.centerY - 120 }),
      level,
    );
    expect(shootOut.shoot).not.toBeNull();
    expect(shootOut.shoot!.vx).toBeCloseTo(0, 1);
    expect(shootOut.shoot!.vy).toBeCloseTo(-540, 1);
    expect(player.energy).toBeLessThan(startEnergy);
  });
});

describe('Elemental Statuses & Reactions', () => {
  it('applies Acid DoT/corrosion, Cryo 3-stack freeze halting motion, and Magma Vapor reaction', () => {
    const level = parseLevel(LEVELS[0]);
    const player = new Player(level.playerSpawn.x, level.playerSpawn.y);
    const enemy = new Enemy(1, 'charger', 500, 500);

    // Acid corrosion & DoT tick
    enemy.applyElement('acid', 1.0);
    expect(enemy.corroded).toBe(true);
    const hpBefore = enemy.hp;
    const ticks = enemy.updateStatuses(0.55);
    expect(ticks.length).toBe(1);
    expect(ticks[0].damage).toBe(25);
    expect(enemy.hp).toBe(hpBefore - 25);

    // Cryo 3 stacks freeze enemy and halt movement
    expect(enemy.applyElement('cryo').frozenNow).toBeUndefined();
    expect(enemy.chilled).toBe(true);
    expect(enemy.applyElement('cryo').frozenNow).toBeUndefined();
    expect(enemy.applyElement('cryo').frozenNow).toBe(true);
    expect(enemy.frozen).toBe(true);

    const frozenX = enemy.x;
    const frozenY = enemy.y;
    enemy.update(0.2, player.getRect(), level);
    expect(enemy.x).toBe(frozenX);
    expect(enemy.y).toBe(frozenY);

    // Magma hitting frozen enemy triggers Vapor reaction and clears freeze
    const reaction = enemy.applyElement('magma', 1.0);
    expect(reaction.reaction).toBe('vapor');
    expect(enemy.frozen).toBe(false);
    expect(enemy.chilled).toBe(false);

    // Magma burn + consumeBurn for crit detonation
    enemy.applyElement('magma', 1.0);
    expect(enemy.burning).toBe(true);
    expect(enemy.consumeBurn()).toBe(true);
    expect(enemy.burning).toBe(false);
    expect(enemy.consumeBurn()).toBe(false);
  });
});

describe('PlayerBuild + Player + Enemy Integration', () => {
  it('syncs branch upgrades, 20 always-active relics across 5 rarities, and universal combat hooks', () => {
    const level = parseLevel(LEVELS[0]);
    const build = new PlayerBuild();
    build.addOrbs(1000);
    const player = new Player(level.playerSpawn.x, level.playerSpawn.y);

    // Default stats shape stays synchronized with PlayerBuild.getStats()
    expect(Object.keys(createDefaultStats()).sort()).toEqual(
      Object.keys(build.getStats()).sort(),
    );
    expect(RELIC_ORDER).toHaveLength(20);

    // Upgrade Médula (+50 maxHp) & syncStats
    const medRes = build.upgradeBranch('medula');
    expect(medRes.hpDelta).toBe(50);
    player.syncStats(build.getStats(), medRes.hpDelta);
    expect(player.maxHp).toBe(350);
    expect(player.hp).toBe(350);

    // escudo_atenea: absorbs hit + 22s recharge + arena reset + parry +30 energy/guaranteed crit
    const aegisUnlock = build.unlockRelic('escudo_atenea');
    expect(aegisUnlock.ok).toBe(true);
    expect(aegisUnlock.action).toBe('unlocked_equipped');
    expect(build.holyShieldReady).toBe(true);
    expect(build.tryAbsorbHitWithShield()).toBe(true);
    expect(build.holyShieldReady).toBe(false);
    expect(build.tryAbsorbHitWithShield()).toBe(false);
    build.updateTimers(21.9);
    expect(build.holyShieldReady).toBe(false);
    build.updateTimers(0.2);
    expect(build.holyShieldReady).toBe(true);
    expect(build.tryAbsorbHitWithShield()).toBe(true);
    expect(build.holyShieldReady).toBe(false);
    build.resetArenaTransientState();
    expect(build.holyShieldReady).toBe(true);

    player.energy = 20;
    const parryEnergy = build.triggerParry();
    expect(parryEnergy).toBe(30);
    player.gainEnergy(parryEnergy);
    expect(player.energy).toBeGreaterThanOrEqual(50);
    const parryCritRoll = build.rollDamage({ baseDamage: 10, kind: 'melee', rng: () => 0.99 });
    expect(parryCritRoll.isCrit).toBe(true);
    expect(parryCritRoll.consumedParryCrit).toBe(true);

    // Always-active collection: toggleRelic cannot unequip collected relics
    expect(build.toggleRelic('escudo_atenea').ok).toBe(false);
    expect(build.hasRelic('escudo_atenea')).toBe(true);

    // corazon_gelatina (+60 HP) & corona_olimpica (+100 HP, +20% reach)
    const heartUnlock = build.unlockRelic('corazon_gelatina');
    expect(heartUnlock.hpDelta).toBe(60);
    player.syncStats(build.getStats(), heartUnlock.hpDelta);
    expect(player.maxHp).toBe(410);
    expect(player.hp).toBe(410);

    const crownUnlock = build.unlockRelic('corona_olimpica');
    expect(crownUnlock.hpDelta).toBe(100);
    player.syncStats(build.getStats(), crownUnlock.hpDelta);
    expect(player.maxHp).toBe(510);
    expect(player.hp).toBe(510);

    // bateria_carga: faster charge, shorter special cooldown, lower energy cost
    const baseBladeCost = player.getSpecialEnergyCost('blade');
    expect(build.unlockRelic('bateria_carga').action).toBe('unlocked_equipped');
    player.syncStats(build.getStats());
    expect(player.getSpecialEnergyCost('blade')).toBe(Math.round(baseBladeCost * 0.8));

    player.energy = player.maxEnergy;
    player.update(0.15, createMockInput([], ['melee']), level, build.getStats());
    expect(player.getWeaponChargeRatio()).toBeGreaterThan(0.15 / 0.42);
    const fanOut = player.update(0.16, createMockInput([], ['melee']), level, build.getStats());
    expect(fanOut.special?.kind).toBe('blade_fan');
    expect(player.bladeSpecialCooldown).toBeCloseTo(4.5 * 0.8, 4);

    // reloj_cronos: further reduces charge, special, magic, and dash cooldowns (respecting caps)
    expect(build.unlockRelic('reloj_cronos').action).toBe('unlocked_equipped');
    player.syncStats(build.getStats());
    expect(build.getStats().chargeDurationMult).toBeCloseTo(0.42, 4);
    expect(build.getStats().specialCooldownMult).toBeCloseTo(0.48, 4);
    expect(build.getStats().magicCooldownMult).toBeCloseTo(0.6, 4);
    player.magicCooldown = 0;
    player.energy = player.maxEnergy;
    const magicChargeOut = player.update(
      0.1,
      createMockInput([], ['shoot']),
      level,
      build.getStats(),
      0,
      0,
      'acid',
    );
    expect(magicChargeOut.magic).toBeNull();
    const magicOut = player.update(
      0.1,
      createMockInput([], ['shoot']),
      level,
      build.getStats(),
      0,
      0,
      'acid',
    );
    expect(magicOut.magic?.element).toBe('acid');
    expect(player.magicCooldown).toBeCloseTo(4.5 * 0.6, 4);

    // guantelete_titan + corona_olimpica: wider reach (1 + 0.18 + 0.20 = 1.38x) & longer stagger (1.30x)
    expect(build.unlockRelic('guantelete_titan').action).toBe('unlocked_equipped');
    player.syncStats(build.getStats());
    expect(build.getStats().weaponReachMult).toBeCloseTo(1.38, 4);
    for (let i = 0; i < 30; i++) player.update(0.016, createMockInput(), level, build.getStats());
    const bladeReachOut = player.update(0.016, createMockInput(['melee']), level, build.getStats());
    expect(bladeReachOut.attack?.range).toBeCloseTo(76 * 1.38, 4);

    player.update(0.016, createMockInput(['weaponWhip']), level, build.getStats());
    for (let i = 0; i < 30; i++) player.update(0.016, createMockInput(), level, build.getStats());
    const whipReachOut = player.update(0.016, createMockInput(['melee']), level, build.getStats());
    expect(whipReachOut.attack?.range).toBeCloseTo(138 * 1.38, 4);

    player.update(0.016, createMockInput(['weaponHammer']), level, build.getStats());
    player.energy = player.maxEnergy;
    player.hammerSpecialCooldown = 0;
    player.update(0.1, createMockInput([], ['melee']), level, build.getStats());
    const slamOut = player.update(0.1, createMockInput([], ['melee']), level, build.getStats());
    expect(slamOut.special?.kind).toBe('hammer_slam');
    if (slamOut.special?.kind === 'hammer_slam') {
      expect(slamOut.special.staggerDuration).toBeCloseTo(1.45 * 1.3, 4);
      expect(slamOut.special.radius).toBeCloseTo(155 * 1.38, 4);
    }

    // pluma_hermes: dashDamage = 85 & elemental dash flag
    expect(build.unlockRelic('pluma_hermes').action).toBe('unlocked_equipped');
    expect(build.getStats().dashDamage).toBe(85);
    expect(build.getStats().hasEmbestidaElemental).toBe(true);
    player.update(0.016, createMockInput(['dash'], ['right']), level, build.getStats());
    expect(player.dashHitIds.size).toBe(0);
    const enemy = new Enemy(1, 'crawler', player.centerX + 20, player.centerY);
    player.dashHitIds.add(enemy.id);
    expect(player.dashHitIds.has(enemy.id)).toBe(true);

    // pacto_carmesi: kill sprint & 0.30s dash CD reduction + combo >= 4 bonuses
    expect(build.unlockRelic('pacto_carmesi').action).toBe('unlocked_equipped');
    const baseSpeedBeforeKill = build.getStats(0).moveSpeed;
    const cdBefore = player.getDashCooldown();
    expect(cdBefore).toBeGreaterThan(0);
    const killRes = build.triggerKill();
    expect(killRes.dashCooldownReduction).toBeCloseTo(0.3, 4);
    player.reduceDashCooldown(killRes.dashCooldownReduction);
    expect(player.getDashCooldown()).toBeCloseTo(Math.max(0, cdBefore - 0.3), 4);
    expect(build.getStats(0).moveSpeed).toBeGreaterThan(baseSpeedBeforeKill);
    expect(build.getStats(4).meleeDamageMult).toBeGreaterThan(build.getStats(0).meleeDamageMult);

    // colmillo_sanguino: heals +6 every 3 crits or 5 kills
    expect(build.unlockRelic('colmillo_sanguino').action).toBe('unlocked_equipped');
    expect(build.triggerCrit().healAmount).toBe(0);
    expect(build.triggerCrit().healAmount).toBe(0);
    expect(build.triggerCrit().healAmount).toBe(6);
    for (let i = 0; i < 4; i++) {
      expect(build.triggerKill().healAmount).toBe(0);
    }
    expect(build.triggerKill().healAmount).toBe(6);

    // furia_zeus: splash ratio & 4th-hit divine strike trigger
    expect(build.unlockRelic('furia_zeus').action).toBe('unlocked_equipped');
    expect(build.getStats().divineSplashRatio).toBeCloseTo(0.35, 4);
    expect(build.triggerHit().divineStrike).toBe(false);
    expect(build.triggerHit().divineStrike).toBe(false);
    expect(build.triggerHit().divineStrike).toBe(false);
    expect(build.triggerHit().divineStrike).toBe(true);

    // Dedicated damage-multiplier relics: ojo_ciclope (>=0.8 HP), marca_cazador (boss crit & execute), trebol_57 (luck & orbs)
    const freshBuild = new PlayerBuild();
    freshBuild.unlockRelic('ojo_ciclope');
    const lowHpRoll = freshBuild.rollDamage({
      baseDamage: 100,
      kind: 'melee',
      targetHpRatio: 0.5,
      rng: () => 0.99,
    });
    const highHpRoll = freshBuild.rollDamage({
      baseDamage: 100,
      kind: 'melee',
      targetHpRatio: 0.9,
      rng: () => 0.99,
    });
    expect(highHpRoll.damage).toBe(Math.round(lowHpRoll.damage * 1.45));

    freshBuild.unlockRelic('marca_cazador');
    expect(freshBuild.getStats().executeThreshold).toBeCloseTo(0.18, 4);
    const normalCrit = freshBuild.rollDamage({
      baseDamage: 100,
      kind: 'melee',
      targetHpRatio: 0.5,
      targetIsBoss: false,
      rng: () => 0.0,
    });
    const bossCrit = freshBuild.rollDamage({
      baseDamage: 100,
      kind: 'melee',
      targetHpRatio: 0.5,
      targetIsBoss: true,
      rng: () => 0.0,
    });
    expect(normalCrit.isCrit).toBe(true);
    expect(bossCrit.isCrit).toBe(true);
    expect(bossCrit.damage).toBeGreaterThan(normalCrit.damage);

    freshBuild.unlockRelic('trebol_57');
    expect(freshBuild.getStats().luckRerolls).toBe(1);
    expect(freshBuild.getStats().orbValueMult).toBeCloseTo(1.35, 4);
    let luckCalls = 0;
    const luckRng = (): number => {
      luckCalls += 1;
      return luckCalls === 1 ? 0.95 : 0.05;
    };
    expect(freshBuild.rollChanceWithLuck(0.28, luckRng)).toBe(true);
    expect(luckCalls).toBe(2);
  });

  it('rolls weighted relic chests per tier without commons on boss or challenge chests', () => {
    const build = new PlayerBuild();

    // Normal chest can roll 3 unique valid relics
    const normalChoices = build.rollChestRelicChoices(3, {
      arenaNumber: 1,
      tier: 'normal',
      rng: createSeededRng(1234),
    });
    expect(normalChoices).toHaveLength(3);
    expect(new Set(normalChoices).size).toBe(3);

    // Boss chests are Rare+; challenge chests are Epic+.
    for (const tier of ['boss', 'challenge'] as const) {
      for (let seed = 1; seed <= 40; seed++) {
        const choices = build.rollChestRelicChoices(3, {
          arenaNumber: tier === 'boss' ? 3 : 4,
          tier,
          rng: createSeededRng(seed * 7919),
        });
        expect(choices).toHaveLength(3);
        expect(new Set(choices).size).toBe(3);
        for (const id of choices) {
          const rarity = RELIC_CATALOG[id].rarity;
          expect(rarity).not.toBe('common');
          if (tier === 'challenge') {
            expect(['epic', 'legendary', 'divine']).toContain(rarity);
          }
        }
      }
    }
  });

  it('exposes deterministic Red Boss Orb spawn chances and alternating boss kinds', () => {
    expect(isBossArena(3)).toBe(true);
    expect(isBossArena(2)).toBe(false);

    // Normal arena orb chance boundary
    expect(rollRedBossOrbSpawn(1, () => RED_BOSS_ORB_CHANCE_NORMAL - 0.01)).toBe(true);
    expect(rollRedBossOrbSpawn(1, () => RED_BOSS_ORB_CHANCE_NORMAL + 0.01)).toBe(false);

    // Boss arena orb chance boundary
    expect(rollRedBossOrbSpawn(3, () => RED_BOSS_ORB_CHANCE_BOSS_ARENA - 0.01)).toBe(true);
    expect(rollRedBossOrbSpawn(3, () => RED_BOSS_ORB_CHANCE_BOSS_ARENA + 0.01)).toBe(false);

    // Boss kind selection (Red Orb rotation)
    expect(pickRedOrbBossKind(1)).toBe('mech_boss');
    expect(pickRedOrbBossKind(2)).toBe('frost_boss');
    expect(pickRedOrbBossKind(3)).toBe('magma_boss');
    expect(pickRedOrbBossKind(4)).toBe('void_boss');
    expect(pickRedOrbBossKind(5)).toBe('boss');
    expect(pickRedOrbBossKind(6)).toBe('grinch_boss');
  });

  it('rotates all 6 bosses across arenas 3, 6, 9, 12, 15, and 18', () => {
    const arenas = [3, 6, 9, 12, 15, 18];
    const expected: readonly string[] = [
      'grinch_boss',
      'mech_boss',
      'frost_boss',
      'magma_boss',
      'void_boss',
      'boss',
    ];
    expect(BOSS_ROTATION).toEqual(expected);

    for (let i = 0; i < arenas.length; i++) {
      const arena = arenas[i];
      const expectedBoss = expected[i];
      expect(getBossKindForArena(arena)).toBe(expectedBoss);
      const waves = generateEndlessWaves(arena, createSeededRng(1000 + arena));
      const finalWave = waves[waves.length - 1];
      expect(finalWave.spawns.some((s) => s.kind === expectedBoss)).toBe(true);
    }
  });

  it('integrates procedural infinite arenas, endless waves, and relative enemy level scaling', () => {
    for (const arena of [1, 3, 6]) {
      const seed = deriveArenaSeed(123456, arena);
      const waves = generateEndlessWaves(arena, createSeededRng((seed ^ 0x9e3779b9) >>> 0));
      const level = generateProceduralLevel(arena, seed, waves);
      const range = getArenaEnemyLevelRange(arena);

      expect(level.width).toBe(52);
      expect(level.height).toBe(36);
      expect(level.biomeId).toBe(arena === 1 ? 1 : 3);
      expect(level.portalRect).not.toBeNull();
      expect(level.altarPoints).toHaveLength(0);

      for (const e of level.enemies) {
        const lvl = rollEnemyLevelForArena(arena, e.kind, () => 0.5);
        expect(lvl).toBeGreaterThanOrEqual(range.min);
        expect(lvl).toBeLessThanOrEqual(range.max);
        const enemy = new Enemy(1, e.kind, e.x, e.y, level.biomeId, lvl);
        expect(enemy.enemyLevel).toBe(lvl);
        expect(enemy.maxHp).toBeGreaterThan(0);
      }

      if (arena % 3 === 0) {
        const expectedBoss = getBossKindForArena(arena);
        const finalWave = level.waves[level.waves.length - 1];
        expect(finalWave.spawns.some((s) => s.kind === expectedBoss)).toBe(true);
        const bossLvl = rollEnemyLevelForArena(arena, expectedBoss);
        expect(bossLvl).toBe(range.max + 1);
      }
    }
  });
});

describe('Hold-Shoot Magic & Character Class Abilities', () => {
  it('emits classAbility with expected cooldown and energy cost for all 4 character classes on special press', () => {
    const level = parseLevel(LEVELS[0]);
    const stats = { ...createDefaultStats(), energyRegen: 0 };

    for (const characterId of CHARACTER_ORDER) {
      const meta = CHARACTER_CATALOG[characterId];
      const player = new Player(level.playerSpawn.x, level.playerSpawn.y);
      player.characterId = characterId;
      player.energy = 100;

      const out = player.update(0.016, createMockInput(['special']), level, stats);
      expect(out.classAbility).not.toBeNull();
      expect(out.classAbility?.characterId).toBe(characterId);
      expect(out.classAbility?.abilityId).toBe(meta.ability.id);
      expect(out.magic).toBeNull();
      expect(player.energy).toBe(100 - meta.ability.energyCost);
      expect(player.getClassAbilityCooldown()).toBeCloseTo(meta.ability.cooldown, 4);
      expect(player.isClassAbilityReady(stats)).toBe(false);

      // Enforces cooldown
      const blocked = player.update(0.016, createMockInput(['special']), level, stats);
      expect(blocked.classAbility).toBeNull();
    }
  });

  it('fires Goop Bolt on quick shoot tap and casts Elemental Magic after holding >= MAGIC_CHARGE_DURATION', () => {
    const level = parseLevel(LEVELS[0]);
    const stats = { ...createDefaultStats(), energyRegen: 0 };
    const player = new Player(level.playerSpawn.x, level.playerSpawn.y);
    player.energy = 100;

    // Quick tap fires bolt, not magic
    const tapOut = player.update(0.016, createMockInput(['shoot'], ['shoot']), level, stats, 0, 0, 'magma');
    expect(tapOut.shoot).not.toBeNull();
    expect(tapOut.magic).toBeNull();

    // Release resets charge
    player.update(0.016, createMockInput(), level, stats, 0, 0, 'magma');
    expect(player.getMagicChargeRatio(stats)).toBe(0);

    // Hold >= MAGIC_CHARGE_DURATION casts Elemental Magic
    player.energy = 100;
    const partial = player.update(
      MAGIC_CHARGE_DURATION * 0.5,
      createMockInput([], ['shoot']),
      level,
      stats,
      0,
      0,
      'magma',
    );
    expect(partial.magic).toBeNull();
    const castOut = player.update(
      MAGIC_CHARGE_DURATION * 0.52,
      createMockInput([], ['shoot']),
      level,
      stats,
      0,
      0,
      'magma',
    );
    expect(castOut.magic?.element).toBe('magma');
    expect(player.getMagicCooldown()).toBeGreaterThan(0);
  });

  it('boosts Orc movement speed by 1.28x and lowers attack cooldowns by 0.70x during Orc Roar', () => {
    const level = parseLevel(LEVELS[0]);
    const stats = { ...createDefaultStats(), energyRegen: 0 };
    const baseline = new Player(level.playerSpawn.x, level.playerSpawn.y);
    const orc = new Player(level.playerSpawn.x, level.playerSpawn.y);
    orc.characterId = 'orc';
    orc.energy = 100;

    const roarOut = orc.update(0.016, createMockInput(['special']), level, stats);
    expect(roarOut.classAbility?.abilityId).toBe('orc_roar');
    expect(orc.isOrcRoarActive()).toBe(true);

    for (let i = 0; i < 16; i++) {
      baseline.update(0.016, createMockInput([], ['right']), level, stats);
      orc.update(0.016, createMockInput([], ['right']), level, stats);
    }
    expect(orc.vx).toBeCloseTo(baseline.vx * 1.28, 1);

    // Normal melee cooldown: 0.20s vs 0.14s (0.20 * 0.70)
    baseline.update(0.016, createMockInput(['melee']), level, stats);
    orc.update(0.016, createMockInput(['melee']), level, stats);
    expect(baseline.update(0.145, createMockInput(['melee']), level, stats).attack).toBeNull();
    expect(orc.update(0.145, createMockInput(['melee']), level, stats).attack).not.toBeNull();

    // Goop Bolt cooldown: 0.28s vs 0.196s (0.28 * 0.70)
    baseline.energy = 100;
    orc.energy = 100;
    baseline.update(0.016, createMockInput(['shoot']), level, stats);
    orc.update(0.016, createMockInput(['shoot']), level, stats);
    expect(baseline.update(0.20, createMockInput(['shoot']), level, stats).shoot).toBeNull();
    expect(orc.update(0.20, createMockInput(['shoot']), level, stats).shoot).not.toBeNull();
  });
});

describe('Class Ultimates ([R])', () => {
  it('charges ultimate cleanly, caps at ULTIMATE_MAX_CHARGE, returns true only on ready transition, and resets state', () => {
    const player = new Player(100, 100);
    expect(player.ultimateCharge).toBe(0);
    expect(player.getUltimateChargeRatio()).toBe(0);
    expect(player.isUltimateReady()).toBe(false);

    // Invalid / non-positive amounts ignored
    expect(player.addUltimateCharge(0)).toBe(false);
    expect(player.addUltimateCharge(-20)).toBe(false);
    expect(player.addUltimateCharge(Number.NaN)).toBe(false);
    expect(player.ultimateCharge).toBe(0);

    // Partial charge
    expect(player.addUltimateCharge(60)).toBe(false);
    expect(player.ultimateCharge).toBe(60);
    expect(player.getUltimateChargeRatio()).toBeCloseTo(0.6, 5);
    expect(player.isUltimateReady()).toBe(false);

    // Transition to ready (capped at 100)
    expect(player.addUltimateCharge(80)).toBe(true);
    expect(player.ultimateCharge).toBe(ULTIMATE_MAX_CHARGE);
    expect(player.getUltimateChargeRatio()).toBe(1);
    expect(player.isUltimateReady()).toBe(true);

    // Already ready -> returns false
    expect(player.addUltimateCharge(25)).toBe(false);
    expect(player.ultimateCharge).toBe(ULTIMATE_MAX_CHARGE);

    // Reset clears charge and orc ult timer
    player.orcUltBuffTimer = 5;
    player.resetUltimateState();
    expect(player.ultimateCharge).toBe(0);
    expect(player.isUltimateReady()).toBe(false);
    expect(player.isOrcUltActive()).toBe(false);
  });

  it('emits ultimate for all 4 classes on ultimate press, resets charge to 0, and applies Ninja/Orc buffs', () => {
    const level = parseLevel(LEVELS[0]);
    const stats = { ...createDefaultStats(), energyRegen: 0 };

    for (const characterId of CHARACTER_ORDER) {
      const meta = CHARACTER_CATALOG[characterId];
      const player = new Player(level.playerSpawn.x, level.playerSpawn.y);
      player.characterId = characterId;

      // Blocked before full charge
      player.addUltimateCharge(ULTIMATE_MAX_CHARGE - 1);
      const blocked = player.update(0.016, createMockInput(['ultimate']), level, stats);
      expect(blocked.ultimate).toBeNull();
      expect(player.ultimateCharge).toBe(ULTIMATE_MAX_CHARGE - 1);

      // Fires at full charge
      player.addUltimateCharge(1);
      const out = player.update(0.016, createMockInput(['ultimate']), level, stats);
      expect(out.ultimate).not.toBeNull();
      expect(out.ultimate?.characterId).toBe(characterId);
      expect(out.ultimate?.ultimateId).toBe(meta.ultimate.id);
      expect(player.ultimateCharge).toBe(0);
      expect(player.isUltimateReady()).toBe(false);

      if (characterId === 'ninja') {
        expect(player.invulnTimer).toBeGreaterThanOrEqual(
          CHARACTER_CATALOG.ninja.ultimate.invulnDuration - 0.02,
        );
      } else if (characterId === 'orc') {
        expect(player.isOrcUltActive()).toBe(true);
        expect(player.orcUltBuffTimer).toBeGreaterThan(7.9);
        expect(player.invulnTimer).toBeGreaterThanOrEqual(
          CHARACTER_CATALOG.orc.ultimate.invulnDuration - 0.02,
        );
      }

      // Cannot re-trigger after charge reset
      const second = player.update(0.016, createMockInput(['ultimate']), level, stats);
      expect(second.ultimate).toBeNull();
    }
  });

  it('uses stronger Orc Coloso speed/cooldown buff without stacking multiplicatively with Orc Roar', () => {
    const level = parseLevel(LEVELS[0]);
    const stats = { ...createDefaultStats(), energyRegen: 0 };
    const baseline = new Player(level.playerSpawn.x, level.playerSpawn.y);
    const orc = new Player(level.playerSpawn.x, level.playerSpawn.y);
    orc.characterId = 'orc';
    orc.energy = 100;
    orc.addUltimateCharge(ULTIMATE_MAX_CHARGE);

    // Activate both Orc Roar and Orc Ult together
    const out = orc.update(0.016, createMockInput(['special', 'ultimate']), level, stats);
    expect(out.classAbility?.abilityId).toBe('orc_roar');
    expect(out.ultimate?.ultimateId).toBe('orc_ult');
    expect(orc.isOrcRoarActive()).toBe(true);
    expect(orc.isOrcUltActive()).toBe(true);

    for (let i = 0; i < 16; i++) {
      baseline.update(0.016, createMockInput([], ['right']), level, stats);
      orc.update(0.016, createMockInput([], ['right']), level, stats);
    }
    // Should be 1.40x, NOT 1.40 * 1.28 = 1.792x
    expect(orc.vx).toBeCloseTo(
      baseline.vx * CHARACTER_CATALOG.orc.ultimate.moveSpeedMult,
      1,
    );

    // Melee cooldown should be 0.20 * 0.60 = 0.12s (ready after 0.125s)
    baseline.update(0.016, createMockInput(['melee']), level, stats);
    orc.update(0.016, createMockInput(['melee']), level, stats);
    expect(baseline.update(0.125, createMockInput(['melee']), level, stats).attack).toBeNull();
    expect(orc.update(0.125, createMockInput(['melee']), level, stats).attack).not.toBeNull();
  });

  it('executes all 4 ultimates in Game, preserves charge across arenas, syncs music themes, and renders safely on minimal mocks', () => {
    const noop = (): void => {};
    const grad = { addColorStop: noop };
    const ctx = {
      save: noop,
      restore: noop,
      beginPath: noop,
      closePath: noop,
      moveTo: noop,
      lineTo: noop,
      arc: noop,
      arcTo: noop,
      rect: noop,
      fillRect: noop,
      strokeRect: noop,
      clearRect: noop,
      fill: noop,
      stroke: noop,
      fillText: noop,
      strokeText: noop,
      measureText: (t: string) => ({ width: t.length * 7 }),
      roundRect: noop,
      ellipse: noop,
      clip: noop,
      quadraticCurveTo: noop,
      bezierCurveTo: noop,
      setLineDash: noop,
      translate: noop,
      rotate: noop,
      scale: noop,
      transform: noop,
      createRadialGradient: () => grad,
      createLinearGradient: () => grad,
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      font: '',
      textAlign: 'left',
      textBaseline: 'alphabetic',
      globalAlpha: 1,
      shadowColor: '',
      shadowBlur: 0,
      lineCap: 'butt',
      lineJoin: 'miter',
    };
    const canvas = {
      width: 1280,
      height: 720,
      style: { cursor: 'default' },
      getContext: () => ctx,
    } as unknown as HTMLCanvasElement;

    const game = new Game(canvas) as unknown as {
      mode: string;
      player: Player;
      build: PlayerBuild;
      enemies: Enemy[];
      projectiles: Array<{ shape?: string; pierce: number; vx: number; vy: number; radius: number; damage: number; fromPlayer: boolean; life: number; maxLife: number; color: string; gravity: number; hitIds: Set<number>; id: number; x: number; y: number }>;
      shadowClones: Array<{ ownerId: string; mirrorSide?: -1 | 1 }>;
      blackHoles: Array<{ pullRadius: number; life: number }>;
      turrets: Array<{ overcharged?: boolean; maxHp: number; fireInterval: number }>;
      lightningBeams: Array<{ x1: number; y1: number; x2: number; y2: number }>;
      hurtVignetteTimer: number;
      music: { getTheme: () => string };
      syncMusicTheme: () => void;
      loadArena: (n: number, resetRun?: boolean) => void;
      executeUltimate: (
        ev: { characterId: string; ultimateId: string; originX: number; originY: number; angle: number },
        actor: Player,
        actorBuild: PlayerBuild,
        stats: ReturnType<typeof createDefaultStats>,
      ) => void;
      render: () => void;
    };

    const stats = createDefaultStats();

    // Music theme sync across modes
    game.mode = 'title';
    game.syncMusicTheme();
    expect(game.music.getTheme()).toBe('menu');

    game.mode = 'upgrade';
    game.syncMusicTheme();
    expect(game.music.getTheme()).toBe('shop');

    game.mode = 'gameover';
    game.syncMusicTheme();
    expect(game.music.getTheme()).toBe('gameover');

    game.mode = 'playing';
    game.enemies = [new Enemy(101, 'crawler', 400, 400)];
    game.syncMusicTheme();
    expect(game.music.getTheme()).toBe('combat');

    game.enemies = [new Enemy(102, 'mech_boss', 450, 400)];
    game.syncMusicTheme();
    expect(game.music.getTheme()).toBe('boss');

    // Charge preservation across arenas vs resetRun
    game.player.addUltimateCharge(65);
    game.loadArena(2, false);
    expect(game.player.ultimateCharge).toBe(65);
    game.loadArena(1, true);
    expect(game.player.ultimateCharge).toBe(0);

    // 1. Ninja Ult -> 2 mirror shadow clones + 12 piercing slash_wave projectiles
    game.projectiles = [];
    game.shadowClones = [];
    game.player.characterId = 'ninja';
    game.executeUltimate(
      { characterId: 'ninja', ultimateId: 'ninja_ult', originX: game.player.centerX, originY: game.player.centerY, angle: 0 },
      game.player,
      game.build,
      stats,
    );
    expect(game.shadowClones).toHaveLength(2);
    expect(game.shadowClones.map((c) => c.mirrorSide).sort()).toEqual([-1, 1]);
    expect(game.projectiles.filter((p) => p.shape === 'slash_wave')).toHaveLength(12);

    // 2. Mage Ult -> Mega Black Hole + all 4 elemental statuses on enemy inside blast
    game.blackHoles = [];
    const mageTarget = new Enemy(201, 'bulwark', game.player.centerX + 80, game.player.centerY);
    mageTarget.maxHp = 5000;
    mageTarget.hp = 5000;
    game.enemies = [mageTarget];
    game.player.characterId = 'mage';
    game.executeUltimate(
      { characterId: 'mage', ultimateId: 'mage_ult', originX: game.player.centerX, originY: game.player.centerY, angle: 0 },
      game.player,
      game.build,
      stats,
    );
    expect(game.blackHoles).toHaveLength(1);
    expect(game.blackHoles[0].pullRadius).toBe(CHARACTER_CATALOG.mage.ultimate.megaPullRadius);
    expect(game.blackHoles[0].life).toBe(CHARACTER_CATALOG.mage.ultimate.megaDuration);
    expect(mageTarget.corroded).toBe(true);
    expect(mageTarget.burning).toBe(true);
    expect(mageTarget.chilled || mageTarget.frozen).toBe(true);

    // 3. Orc Ult -> heals +35% HP & staggers nearby enemy
    game.player.characterId = 'orc';
    game.player.hp = Math.round(game.player.maxHp * 0.4);
    const prevHp = game.player.hp;
    const orcTarget = new Enemy(301, 'bulwark', game.player.centerX + 90, game.player.centerY);
    orcTarget.maxHp = 5000;
    orcTarget.hp = 5000;
    game.enemies = [orcTarget];
    game.executeUltimate(
      { characterId: 'orc', ultimateId: 'orc_ult', originX: game.player.centerX, originY: game.player.centerY, angle: 0 },
      game.player,
      game.build,
      stats,
    );
    expect(game.player.hp).toBe(prevHp + Math.round(game.player.maxHp * 0.35));
    expect(orcTarget.hp).toBeLessThan(5000);

    // 4. Engineer Ult -> 2 overcharged mega-turrets (allowed up to 3 total) + orbital EMP beams
    game.turrets = [];
    game.lightningBeams = [];
    game.player.characterId = 'engineer';
    game.enemies = [
      new Enemy(401, 'bulwark', game.player.centerX + 100, game.player.centerY),
      new Enemy(402, 'bulwark', game.player.centerX - 100, game.player.centerY),
    ];
    game.executeUltimate(
      { characterId: 'engineer', ultimateId: 'engineer_ult', originX: game.player.centerX, originY: game.player.centerY, angle: 0 },
      game.player,
      game.build,
      stats,
    );
    expect(game.turrets).toHaveLength(2);
    expect(game.turrets.every((t) => t.overcharged)).toBe(true);
    expect(game.turrets[0].fireInterval).toBe(CHARACTER_CATALOG.engineer.ultimate.turretFireInterval);
    expect(game.lightningBeams.length).toBeGreaterThanOrEqual(4);

    // Render safely with mech_missile, overcharged turrets, hurt vignette, and all 6 bosses
    game.hurtVignetteTimer = 0.3;
    game.projectiles.push({
      id: 999,
      x: game.player.centerX + 40,
      y: game.player.centerY,
      vx: 260,
      vy: 0,
      radius: 9,
      damage: 20,
      fromPlayer: false,
      life: 2,
      maxLife: 2,
      color: '#ef4444',
      gravity: 0,
      pierce: 0,
      shape: 'mech_missile',
      hitIds: new Set(),
    });
    for (const bossKind of BOSS_ROTATION) {
      game.enemies = [new Enemy(500, bossKind, game.player.centerX + 120, game.player.centerY)];
      expect(() => game.render()).not.toThrow();
    }
  });
});
