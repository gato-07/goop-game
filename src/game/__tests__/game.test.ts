import { describe, expect, it } from 'vitest';
import { InputManager } from '../../engine/input';
import { circleIntersectsArc, normalize, segmentIntersectsCircle } from '../../engine/math';
import { moveAndCollideTopDown, resolveSoftSeparation } from '../../engine/physics';
import { Enemy } from '../../entities/enemy';
import { Player } from '../../entities/player';
import { LEVELS, parseLevel } from '../../levels/levels';
import { generateEndlessWaves, isBossArena } from '../../levels/endlessWaves';
import {
  createSeededRng,
  deriveArenaSeed,
  generateProceduralLevel,
} from '../../levels/proceduralMap';
import { getArenaEnemyLevelRange, rollEnemyLevelForArena } from '../../systems/scaling';
import { PlayerBuild } from '../../systems/stats';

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
  it('syncs branch upgrades, boss-chest relics, and universal relic combat hooks', () => {
    const level = parseLevel(LEVELS[0]);
    const build = new PlayerBuild();
    build.addOrbs(1000);
    const player = new Player(level.playerSpawn.x, level.playerSpawn.y);

    // Upgrade Médula (+50 maxHp) & syncStats
    const medRes = build.upgradeBranch('medula');
    expect(medRes.hpDelta).toBe(50);
    player.syncStats(build.getStats(), medRes.hpDelta);
    expect(player.maxHp).toBe(350);
    expect(player.hp).toBe(350);

    // Boss arena check + rollChestRelicChoices returns 3 unique relics
    expect(isBossArena(3)).toBe(true);
    const chestChoices = build.rollChestRelicChoices(3, () => 0.42);
    expect(chestChoices).toHaveLength(3);
    expect(new Set(chestChoices).size).toBe(3);

    // Equip corazon_vampirico (+100 HP delta, parry +25 energy/crit, 4-kill heal)
    const vampUnlock = build.unlockRelic('corazon_vampirico');
    expect(vampUnlock.ok).toBe(true);
    expect(vampUnlock.action).toBe('unlocked_equipped');
    expect(vampUnlock.hpDelta).toBe(100);
    player.syncStats(build.getStats(), vampUnlock.hpDelta);
    expect(player.maxHp).toBe(450);
    expect(player.hp).toBe(450);

    player.energy = 20;
    const parryEnergy = build.triggerParry();
    expect(parryEnergy).toBe(25);
    player.gainEnergy(parryEnergy);
    expect(player.energy).toBeGreaterThanOrEqual(45);
    const critRoll = build.rollDamage({ baseDamage: 10, kind: 'melee', rng: () => 0.99 });
    expect(critRoll.isCrit).toBe(true);
    expect(critRoll.consumedParryCrit).toBe(true);

    expect(build.triggerKill().healAmount).toBe(0);
    expect(build.triggerKill().healAmount).toBe(0);
    expect(build.triggerKill().healAmount).toBe(0);
    const fourthKill = build.triggerKill();
    expect(fourthKill.healAmount).toBe(8);
    player.hp = 400;
    player.heal(fourthKill.healAmount);
    expect(player.hp).toBe(408);

    // Equip nucleo_cargado (faster charge ratio, lower special energy cost, shorter special cooldown)
    const baseBladeCost = player.getSpecialEnergyCost('blade');
    expect(build.unlockRelic('nucleo_cargado').action).toBe('unlocked_equipped');
    player.syncStats(build.getStats());
    expect(player.getSpecialEnergyCost('blade')).toBe(Math.round(baseBladeCost * 0.8));

    // Charging for 0.28s exceeds 0.42 * 0.65 = 0.273s -> triggers blade_fan with reduced cooldown
    player.energy = player.maxEnergy;
    player.update(0.14, createMockInput([], ['melee']), level, build.getStats());
    const midChargeRatio = player.getWeaponChargeRatio();
    expect(midChargeRatio).toBeGreaterThan(0.14 / 0.42);
    const fanOut = player.update(0.14, createMockInput([], ['melee']), level, build.getStats());
    expect(fanOut.special?.kind).toBe('blade_fan');
    expect(player.bladeSpecialCooldown).toBeCloseTo(4.5 * 0.75, 4);

    // Equip impulso_sismico (wider whip/blade reach & longer hammer slam stagger duration)
    expect(build.unlockRelic('impulso_sismico').action).toBe('unlocked_equipped');
    expect(build.equippedRelics).toHaveLength(3);
    player.syncStats(build.getStats());
    for (let i = 0; i < 30; i++) player.update(0.016, createMockInput(), level, build.getStats());
    const bladeReachOut = player.update(0.016, createMockInput(['melee']), level, build.getStats());
    expect(bladeReachOut.attack?.range).toBeCloseTo(76 * 1.2, 4);

    player.update(0.016, createMockInput(['weaponWhip']), level, build.getStats());
    for (let i = 0; i < 30; i++) player.update(0.016, createMockInput(), level, build.getStats());
    const whipReachOut = player.update(0.016, createMockInput(['melee']), level, build.getStats());
    expect(whipReachOut.attack?.range).toBeCloseTo(138 * 1.2, 4);

    player.update(0.016, createMockInput(['weaponHammer']), level, build.getStats());
    player.energy = player.maxEnergy;
    player.hammerSpecialCooldown = 0;
    player.update(0.14, createMockInput([], ['melee']), level, build.getStats());
    const slamOut = player.update(0.15, createMockInput([], ['melee']), level, build.getStats());
    expect(slamOut.special?.kind).toBe('hammer_slam');
    if (slamOut.special?.kind === 'hammer_slam') {
      expect(slamOut.special.staggerDuration).toBeCloseTo(1.45 * 1.35, 4);
      expect(slamOut.special.radius).toBeCloseTo(155 * 1.2, 4);
    }

    // Slot cap enforcement: unlocking 4th relic stores it unequipped, toggleRelic swaps cleanly
    const prismaUnlock = build.unlockRelic('prisma_elemental');
    expect(prismaUnlock.action).toBe('unlocked');
    expect(build.hasRelic('prisma_elemental')).toBe(false);
    expect(build.toggleRelic('impulso_sismico').action).toBe('unequipped');
    expect(build.toggleRelic('prisma_elemental').action).toBe('equipped');

    // prisma_elemental (shorter magic cooldown)
    player.magicCooldown = 0;
    player.energy = player.maxEnergy;
    const magicOut = player.update(
      0.016,
      createMockInput(['special']),
      level,
      build.getStats(),
      0,
      0,
      'acid',
    );
    expect(magicOut.magic?.element).toBe('acid');
    expect(player.magicCooldown).toBeCloseTo(4.5 * 0.8, 4);

    // embestida_elemental (dashDamage = 90)
    expect(build.toggleRelic('nucleo_cargado').action).toBe('unequipped');
    expect(build.unlockRelic('embestida_elemental').action).toBe('unlocked_equipped');
    expect(build.getStats().dashDamage).toBe(90);
    player.update(0.016, createMockInput(['dash'], ['right']), level, build.getStats());
    expect(player.dashHitIds.size).toBe(0);
    const enemy = new Enemy(1, 'crawler', player.centerX + 20, player.centerY);
    player.dashHitIds.add(enemy.id);
    expect(player.dashHitIds.has(enemy.id)).toBe(true);

    // ritmo_frenetico (triggerKill() reduces dash cooldown universally)
    const vampUnequip = build.toggleRelic('corazon_vampirico');
    expect(vampUnequip.action).toBe('unequipped');
    expect(vampUnequip.hpDelta).toBe(-100);
    player.syncStats(build.getStats(), vampUnequip.hpDelta);
    expect(player.maxHp).toBe(350);

    expect(build.unlockRelic('ritmo_frenetico').action).toBe('unlocked_equipped');
    const cdBefore = player.getDashCooldown();
    expect(cdBefore).toBeGreaterThan(0);
    const { dashCooldownReduction } = build.triggerKill();
    expect(dashCooldownReduction).toBe(0.25);
    player.reduceDashCooldown(dashCooldownReduction);
    expect(player.getDashCooldown()).toBeCloseTo(Math.max(0, cdBefore - 0.25), 4);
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
        const finalWave = level.waves[level.waves.length - 1];
        expect(finalWave.spawns.some((s) => s.kind === 'grinch_boss')).toBe(true);
        const bossLvl = rollEnemyLevelForArena(arena, 'grinch_boss');
        expect(bossLvl).toBe(range.max + 1);
      }
    }
  });
});
