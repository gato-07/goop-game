import { SoundEngine } from '../engine/audio';
import { Camera } from '../engine/camera';
import { InputManager } from '../engine/input';
import {
  circleIntersectsArc,
  circleIntersectsRect,
  normalize,
  rectsOverlap,
  segmentIntersectsCircle,
} from '../engine/math';
import { ParticleSystem } from '../engine/particles';
import {
  findWalkableSpawnAround,
  getTileAt,
  isWallTile,
  resolveSoftSeparation,
} from '../engine/physics';
import type {
  ElementType,
  GameMode,
  MeleeWeapon,
  ParsedLevel,
  Projectile,
  Vec2,
} from '../engine/types';
import { Enemy } from '../entities/enemy';
import { Pickup } from '../entities/pickup';
import { Player, type AttackEvent, type SpecialEvent } from '../entities/player';
import { generateEndlessWaves } from '../levels/endlessWaves';
import {
  createSeededRng,
  deriveArenaSeed,
  generateProceduralLevel,
} from '../levels/proceduralMap';
import { BuildMenuController } from '../render/buildMenu';
import { EndScreenController } from '../render/endScreen';
import { renderLevelMap } from '../render/mapRenderer';
import { PauseMenuController } from '../render/pauseMenu';
import {
  TitleMenuController,
  type TitleLeaderboardState,
  type TitleUserStatus,
} from '../render/titleMenu';
import {
  clearCachedProfile,
  fetchLeaderboard,
  fetchSession,
  logoutAccount,
  readCachedProfile,
  submitBestScore,
  writeCachedProfile,
} from '../services/accountApi';
import {
  BETWEEN_ARENA_HEAL_RATIO,
  DETONATION_BASE_DAMAGE,
  ENERGY_PICKUP_AMOUNT,
  HEART_HEAL_AMOUNT,
  PARRY_BASE_DAMAGE,
  VAPOR_BASE_DAMAGE,
  getArenaClearOrbBonus,
  getArenaClearScoreBonus,
  getHazardDamage,
  getOrbPickupValue,
  rollEnemyOrbDropCount,
} from '../systems/economy';
import { getArenaEnemyLevelRange, rollEnemyLevelForArena } from '../systems/scaling';
import { getWeaponSpecialConfig } from '../systems/specials';
import { ELEMENT_CATALOG, PlayerBuild, type ComputedStats } from '../systems/stats';
import type { AuthModalController } from '../ui/authModal';
import type { TouchAction, TouchControlsController } from '../ui/touchControls';

interface HitEnemyOptions {
  baseDamage: number;
  kind: 'melee' | 'ranged' | 'dash' | 'parry';
  weapon?: MeleeWeapon;
  isWhipSweetspot?: boolean;
  isComboFinisher?: boolean;
  knockX: number;
  knockY: number;
  isHeavy?: boolean;
}

export class Game {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly width: number;
  private readonly height: number;
  private readonly input = new InputManager();
  private readonly sound = new SoundEngine();
  private readonly particles = new ParticleSystem();
  private readonly camera: Camera;
  private readonly build = new PlayerBuild();
  private readonly buildMenu = new BuildMenuController();
  private readonly titleMenu = new TitleMenuController();
  private readonly pauseMenu = new PauseMenuController();
  private readonly endScreen = new EndScreenController();
  private readonly authModal: AuthModalController | null;
  private readonly touchControls: TouchControlsController | null;

  private readonly onFirstCanvasTouch = (): void => {
    this.sound.unlock();
  };

  private userStatus: TitleUserStatus = {
    authenticated: false,
    username: null,
    bestScore: 0,
  };
  private leaderboardState: TitleLeaderboardState = {
    status: 'idle',
    entries: [],
  };
  private runScoreStatus:
    | 'idle'
    | 'saving'
    | 'saved_new_record'
    | 'saved_no_record'
    | 'guest'
    | 'error' = 'idle';
  private runScoreRank: number | null = null;
  private runSubmitted = false;

  private mode: GameMode = 'title';
  private arenaNumber = 1;
  private runSeed = 0;
  private level!: ParsedLevel;
  private player!: Player;
  private enemies: Enemy[] = [];
  private pickups: Pickup[] = [];
  private projectiles: Projectile[] = [];
  private parriedProjectileIds = new Set<number>();

  private nextEntityId = 1;
  private score = 0;
  private comboCount = 0;
  private comboTimer = 0;
  private hitstopTimer = 0;
  private worldTime = 0;
  private rafId = 0;
  private lastTimestamp = 0;

  // Wave manager
  private waveIndex = 0;
  private waveTimer = 0;
  private arenaCleared = false;
  private waveBannerText = '';
  private waveBannerTimer = 0;
  private shopHintCooldown = 0;

  // Raw keyboard event queues routed exclusively while mode === 'upgrade', 'title', or 'paused'
  private upgradeKeyQueue: string[] = [];
  private titleKeyQueue: string[] = [];
  private pauseKeyQueue: string[] = [];

  private readonly onUpgradeKeyDown = (e: KeyboardEvent): void => {
    if (this.authModal?.isOpen()) return;
    const active = typeof document !== 'undefined' ? document.activeElement : null;
    if (
      active instanceof HTMLElement &&
      (active.tagName === 'INPUT' ||
        active.tagName === 'TEXTAREA' ||
        active.tagName === 'SELECT' ||
        active.isContentEditable)
    ) {
      return;
    }
    if (this.mode !== 'upgrade' && this.mode !== 'title' && this.mode !== 'paused') return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) {
      e.preventDefault();
    }
    if (this.mode === 'title') {
      if (
        e.repeat &&
        ['Escape', 'Backspace', 'Enter', 'Space', 'ArrowUp', 'ArrowDown', 'KeyW', 'KeyS', 'Tab'].includes(
          e.code,
        )
      ) {
        return;
      }
      this.titleKeyQueue.push(e.code);
      return;
    }
    if (this.mode === 'paused') {
      if (
        e.repeat &&
        [
          'Escape',
          'KeyP',
          'Backspace',
          'Enter',
          'Space',
          'ArrowUp',
          'ArrowDown',
          'KeyW',
          'KeyS',
          'Tab',
        ].includes(e.code)
      ) {
        return;
      }
      this.pauseKeyQueue.push(e.code);
      return;
    }
    if (e.repeat && ['Escape', 'KeyI', 'KeyE', 'KeyP', 'Enter', 'Space', 'KeyQ', 'Tab'].includes(e.code)) {
      return;
    }
    this.upgradeKeyQueue.push(e.code);
  };

  constructor(
    canvas: HTMLCanvasElement,
    authModal?: AuthModalController,
    touchControls?: TouchControlsController,
  ) {
    this.canvas = canvas;
    this.authModal = authModal ?? null;
    this.touchControls = touchControls ?? null;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = ctx;
    this.width = canvas.width;
    this.height = canvas.height;
    this.camera = new Camera(this.width, this.height);

    const cached = readCachedProfile();
    if (cached) {
      this.userStatus = {
        authenticated: false,
        username: cached.username,
        bestScore: cached.bestScore,
      };
    }

    if (this.authModal) {
      this.authModal.setCallbacks({
        onAuthenticated: (user) => {
          this.userStatus = {
            authenticated: true,
            username: user.username,
            bestScore: user.bestScore,
          };
          this.titleKeyQueue = [];
          this.input.consumeClick();
          this.input.consumeQueued();
        },
        onGuestContinue: () => {
          this.titleKeyQueue = [];
          this.input.consumeClick();
          this.input.consumeQueued();
        },
      });
    }

    this.loadArena(1, true);
  }

  start(): void {
    this.input.attach(this.canvas);
    this.canvas.addEventListener('touchstart', this.onFirstCanvasTouch, {
      once: true,
      passive: true,
    });
    this.touchControls?.attach({
      setTouchMode: (enabled) => this.input.setTouchMode(enabled),
      setVirtualMove: (x, y) => this.input.setVirtualMove(x, y),
      pressVirtualAction: (action: TouchAction) => {
        this.input.pressVirtualAction(action === 'swapWeapon' ? 'switchWeapon' : action);
      },
      onFirstGesture: () => this.sound.unlock(),
    });
    window.addEventListener('keydown', this.onUpgradeKeyDown);
    void this.bootstrapSession();
    this.lastTimestamp = performance.now();
    const tick = (now: number): void => {
      const dt = Math.min(0.05, Math.max(0, (now - this.lastTimestamp) / 1000));
      this.lastTimestamp = now;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('keydown', this.onUpgradeKeyDown);
    this.canvas.removeEventListener('touchstart', this.onFirstCanvasTouch);
    this.touchControls?.detach();
    this.canvas.style.cursor = 'default';
    this.input.detach();
  }

  private loadArena(
    arenaNumber: number,
    resetRun = false,
    carryHp?: number,
    carryWeapon?: MeleeWeapon,
  ): void {
    const safeArena = Math.max(1, Math.floor(arenaNumber));
    this.arenaNumber = safeArena;

    if (resetRun || this.runSeed === 0) {
      this.score = 0;
      this.build.reset();
      this.buildMenu.reset();
      this.runScoreStatus = 'idle';
      this.runScoreRank = null;
      this.runSubmitted = false;
      this.runSeed = ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0) || 1;
    }

    const arenaSeed = deriveArenaSeed(this.runSeed, safeArena);
    const waves = generateEndlessWaves(safeArena, createSeededRng((arenaSeed ^ 0x9e3779b9) >>> 0));
    this.level = generateProceduralLevel(safeArena, arenaSeed, waves);
    const range = getArenaEnemyLevelRange(safeArena);
    this.level.enemyLevelRange = range;
    const biomeId = this.level.biomeId ?? 1;

    this.player = new Player(this.level.playerSpawn.x, this.level.playerSpawn.y);
    const stats = this.build.getStats(0);
    this.player.syncStats(stats, 0);
    if (!resetRun && carryHp !== undefined) {
      const healAmount = Math.round(this.player.maxHp * BETWEEN_ARENA_HEAL_RATIO);
      this.player.hp = Math.min(this.player.maxHp, Math.max(1, carryHp) + healAmount);
    } else {
      this.player.hp = this.player.maxHp;
    }
    if (!resetRun && carryWeapon) {
      this.player.activeWeapon = carryWeapon;
    }
    this.player.energy = this.player.maxEnergy;

    this.enemies = this.level.enemies.map(
      (e) =>
        new Enemy(
          this.nextEntityId++,
          e.kind,
          e.x,
          e.y,
          biomeId,
          rollEnemyLevelForArena(safeArena, e.kind),
        ),
    );
    this.pickups = this.level.pickups.map((p) => new Pickup(p.kind, p.x, p.y));
    this.projectiles = [];
    this.parriedProjectileIds.clear();
    this.particles.clear();
    this.upgradeKeyQueue = [];

    this.comboCount = 0;
    this.comboTimer = 0;
    this.hitstopTimer = 0;
    this.shopHintCooldown = 0;

    this.waveIndex = 0;
    this.waveTimer = this.level.waves[0]?.delay ?? 0;
    this.arenaCleared = false;
    this.waveBannerText = `ARENA ${safeArena} · ${this.level.name.toUpperCase()} (NV. ${range.min}–${range.max})`;
    this.waveBannerTimer = 2.6;

    this.camera.snapTo(
      this.player.centerX,
      this.player.centerY,
      this.level.width * this.level.tileSize,
      this.level.height * this.level.tileSize,
    );
  }

  private getElementAccent(element: ElementType): string | undefined {
    if (element === 'none') return undefined;
    return ELEMENT_CATALOG[element].color;
  }

  private spawnNextWave(): void {
    const wave = this.level.waves[this.waveIndex];
    if (!wave) return;

    const biomeId = this.level.biomeId ?? 1;
    let containsBoss = false;
    for (const group of wave.spawns) {
      if (group.kind === 'boss') containsBoss = true;
      for (let i = 0; i < group.count; i++) {
        const pos = findWalkableSpawnAround(
          this.level,
          this.player.centerX,
          this.player.centerY,
          240,
          440,
        );
        const enemyLevel = rollEnemyLevelForArena(this.arenaNumber, group.kind);
        this.enemies.push(
          new Enemy(this.nextEntityId++, group.kind, pos.x, pos.y, biomeId, enemyLevel),
        );
        this.particles.addRing({
          x: pos.x,
          y: pos.y,
          maxRadius: group.kind === 'boss' ? 68 : 30,
          color: group.kind === 'boss' ? '#f43f5e' : '#c084fc',
          life: 0.45,
          maxLife: 0.45,
        });
      }
    }

    this.waveIndex += 1;
    this.waveTimer = this.level.waves[this.waveIndex]?.delay ?? 0;
    this.waveBannerText = containsBoss
      ? '¡REY GLOOM HA APARECIDO!'
      : `OLEADA ${this.waveIndex}/${this.level.waves.length}`;
    this.waveBannerTimer = 2.4;
    if (containsBoss) {
      this.camera.shake(9, 0.28);
    }
  }

  private update(dt: number): void {
    this.updateInternal(dt);
    this.syncTouchControls();
  }

  private syncTouchControls(): void {
    if (!this.touchControls) return;
    const visible = this.mode === 'playing' && !(this.authModal?.isOpen() ?? false);
    this.touchControls.syncHudState({
      visible,
      weapon: this.player.activeWeapon,
      muted: this.sound.muted,
      specialReady: this.player.isSpecialReady(),
      specialCooldownSec: this.player.getSpecialCooldown(),
      dashReady: this.player.getDashCooldown() <= 0,
      canShoot: this.player.energy >= 22,
    });
  }

  private updateTouchAutoAim(): void {
    if (!this.input.touchMode) {
      this.input.setVirtualAim(null);
      return;
    }
    const maxRange =
      this.input.isDown('shoot') ||
      this.input.isPressed('shoot') ||
      this.input.isDown('special') ||
      this.input.isPressed('special')
        ? 420
        : 320;
    let nearest: Enemy | null = null;
    let nearestDist = maxRange;
    for (const enemy of this.enemies) {
      if (enemy.dead) continue;
      const d = Math.hypot(
        enemy.centerX - this.player.centerX,
        enemy.centerY - this.player.centerY,
      );
      if (d <= nearestDist) {
        nearestDist = d;
        nearest = enemy;
      }
    }
    if (nearest) {
      this.input.setVirtualAim(
        Math.atan2(nearest.centerY - this.player.centerY, nearest.centerX - this.player.centerX),
      );
    } else {
      this.input.setVirtualAim(null);
    }
  }

  private updateInternal(dt: number): void {
    this.worldTime += dt;
    this.input.update();

    if (this.input.isPressed('mute')) {
      this.sound.toggleMute();
    }

    if (this.mode === 'title') {
      if (this.authModal?.isOpen()) {
        this.titleKeyQueue = [];
        this.canvas.style.cursor = 'default';
        this.input.consumeQueued();
        this.input.consumeClick();
        return;
      }
      this.updateTitleMenu();
      this.input.consumeQueued();
      return;
    }

    if (this.mode === 'paused') {
      this.updatePausedMenu();
      this.input.consumeQueued();
      return;
    }

    if (this.mode === 'upgrade') {
      this.updateUpgradeMenu();
      this.input.consumeQueued();
      return;
    }

    if (this.mode === 'level_clear') {
      this.particles.update(dt);
      if (this.input.isPressed('confirm')) {
        const prevHp = this.player.hp;
        const prevWeapon = this.player.activeWeapon;
        this.loadArena(this.arenaNumber + 1, false, prevHp, prevWeapon);
        this.mode = 'playing';
      }
      this.input.consumeQueued();
      this.input.consumeClick();
      return;
    }

    if (this.mode === 'gameover' || this.mode === 'victory') {
      this.particles.update(dt);
      if (!this.input.touchMode && this.input.hasMouseMoved) {
        const hovered = this.endScreen.updateHover(
          this.input.mouseX,
          this.input.mouseY,
          this.width,
          this.height,
        );
        this.canvas.style.cursor = hovered ? 'pointer' : 'default';
      } else {
        this.canvas.style.cursor = 'default';
      }
      const click = this.input.consumeClick();
      if (click) {
        const action = this.endScreen.handleClick(click.x, click.y, this.width, this.height);
        if (action === 'retry') {
          this.sound.playCheckpoint();
          this.endScreen.reset();
          this.canvas.style.cursor = 'default';
          this.loadArena(1, true);
          this.mode = 'playing';
          this.input.consumeQueued();
          return;
        }
        if (action === 'menu') {
          this.sound.playCheckpoint();
          this.endScreen.reset();
          this.titleMenu.reset();
          this.titleKeyQueue = [];
          this.canvas.style.cursor = 'default';
          this.mode = 'title';
          this.input.consumeQueued();
          return;
        }
      }
      if (this.input.isPressed('pause')) {
        this.endScreen.reset();
        this.titleMenu.reset();
        this.titleKeyQueue = [];
        this.canvas.style.cursor = 'default';
        this.mode = 'title';
      } else if (this.input.isPressed('confirm') || this.input.isPressed('restart')) {
        this.endScreen.reset();
        this.canvas.style.cursor = 'default';
        this.loadArena(1, true);
        this.mode = 'playing';
      }
      this.input.consumeQueued();
      return;
    }

    // Playing mode controls (shop opens exclusively after clearing an arena)
    if (this.shopHintCooldown > 0) {
      this.shopHintCooldown = Math.max(0, this.shopHintCooldown - dt);
    }
    if (this.input.isPressed('menu')) {
      if (this.shopHintCooldown <= 0) {
        this.particles.addText(
          this.player.centerX,
          this.player.y - 18,
          'Tienda al completar la arena',
          '#94a3b8',
          0.95,
        );
        this.shopHintCooldown = 1.4;
      }
    }
    if (this.input.isPressed('pause')) {
      this.pauseMenu.reset();
      this.pauseKeyQueue = [];
      this.mode = 'paused';
      this.input.consumeQueued();
      this.input.consumeClick();
      return;
    }
    if (this.input.isPressed('restart')) {
      this.loadArena(this.arenaNumber, false);
      this.input.consumeQueued();
      this.input.consumeClick();
      return;
    }

    // Discard clicks when not in upgrade menu (mouse clicks queue melee via InputManager)
    this.input.consumeClick();

    // Hitstop freeze-frame for punchy impacts
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.particles.update(dt * 0.35);
      this.input.consumeQueued();
      return;
    }

    this.build.updateTimers(dt);

    if (this.waveBannerTimer > 0) {
      this.waveBannerTimer = Math.max(0, this.waveBannerTimer - dt);
    }

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }

    const stats = this.build.getStats(this.comboCount);
    this.player.syncStats(stats, 0);
    this.updateTouchAutoAim();

    const playerOut = this.player.update(
      dt,
      this.input,
      this.level,
      stats,
      this.camera.x,
      this.camera.y,
    );

    if (playerOut.switchedWeapon) {
      this.sound.playWeaponSwitch();
      const isWhip = playerOut.switchedWeapon === 'whip';
      const elem = this.build.getWeaponElement(playerOut.switchedWeapon);
      const label = isWhip ? 'LÁTIGO GOOP' : 'HOJA GOOP';
      const color = this.getElementAccent(elem) ?? (isWhip ? '#fde047' : '#38bdf8');
      this.particles.addText(this.player.centerX, this.player.y - 14, label, color, 0.95);
      this.particles.burst(
        this.player.centerX,
        this.player.centerY,
        8,
        color,
        40,
        140,
        2,
        4,
        0,
        0.14,
        0.28,
      );
    }

    if (playerOut.dashed) {
      this.sound.playDash();
      this.camera.shake(3.5, 0.1);
    }
    if (this.player.isDashing()) {
      const dashColor = stats.hasDashOfensivo ? '#fb923c' : '#fbbf24';
      this.particles.trail(this.player.centerX, this.player.centerY, dashColor, 7);

      // Dash offensive relic collision
      if (stats.dashDamage > 0) {
        const pRect = this.player.getRect();
        for (const enemy of this.enemies) {
          if (enemy.dead || this.player.dashHitIds.has(enemy.id)) continue;
          if (rectsOverlap(pRect, enemy.getRect())) {
            this.player.dashHitIds.add(enemy.id);
            this.hitEnemy(enemy, stats, {
              baseDamage: stats.dashDamage,
              kind: 'dash',
              weapon: this.player.activeWeapon,
              knockX: this.player.dashDirX * 260,
              knockY: this.player.dashDirY * 260,
              isHeavy: true,
            });
          }
        }
      }
    }

    if (playerOut.boosted) {
      this.sound.playBounce();
      this.particles.burst(this.player.centerX, this.player.y + this.player.h, 10, '#34d399');
      this.particles.addText(this.player.centerX, this.player.y - 12, 'IMPULSO!', '#34d399', 0.95);
    }

    if (playerOut.touchedHazard) {
      this.damagePlayer(
        getHazardDamage(this.arenaNumber),
        this.player.centerX,
        this.player.centerY,
        stats.invulnDuration,
      );
    }

    // 360° Melee attack
    if (playerOut.attack) {
      this.resolveMeleeAttack(playerOut.attack, stats);
    }

    // Weapon special ability (Blade "Corte Abanico" / Whip "Tormenta de Latigazos")
    if (playerOut.special) {
      this.resolveSpecialEvent(playerOut.special, stats);
    }

    // 360° Goop bolt
    if (playerOut.shoot) {
      const s = playerOut.shoot;
      const elem = this.build.getWeaponElement(this.player.activeWeapon);
      const color = this.getElementAccent(elem) ?? '#38bdf8';
      this.sound.playShoot();
      this.projectiles.push({
        id: this.nextEntityId++,
        x: s.x,
        y: s.y,
        vx: s.vx,
        vy: s.vy,
        radius: 7,
        damage: s.baseDamage,
        fromPlayer: true,
        life: 1.4,
        maxLife: 1.4,
        color,
        gravity: 0,
        pierce: 0,
        element: elem,
        hitIds: new Set(),
      });
      this.particles.burst(s.x, s.y, 5, color, 30, 110, 2, 3.5, 0, 0.1, 0.22);
    }

    // Update enemies, statuses & contact collisions
    const pRect = this.player.getRect();
    for (const enemy of this.enemies) {
      if (enemy.dead) continue;

      const statusTicks = enemy.updateStatuses(dt);
      for (const tick of statusTicks) {
        this.particles.addText(enemy.centerX, enemy.y - enemy.jumpZ - 8, tick.label, tick.color, 0.85);
      }
      if (enemy.dead) {
        this.handleEnemyKilled(enemy, false);
        continue;
      }

      const enemyOut = enemy.update(dt, pRect, this.level);
      if (enemyOut.landedShockwave) {
        this.camera.shake(7, 0.2);
        this.particles.addRing({
          x: enemy.centerX,
          y: enemy.centerY,
          maxRadius: 96,
          color: '#f43f5e',
          life: 0.42,
          maxLife: 0.42,
        });
      }

      for (const ep of enemyOut.projectiles) {
        this.projectiles.push({
          id: this.nextEntityId++,
          x: ep.x,
          y: ep.y,
          vx: ep.vx,
          vy: ep.vy,
          radius: ep.radius,
          damage: ep.damage,
          fromPlayer: false,
          life: 2.8,
          maxLife: 2.8,
          color: ep.color,
          gravity: 0,
          pierce: 0,
          hitIds: new Set(),
        });
      }

      if (rectsOverlap(pRect, enemy.getRect())) {
        this.damagePlayer(enemy.contactDamage, enemy.centerX, enemy.centerY, stats.invulnDuration);
      }
    }

    // Soft separation so enemy hordes spread cleanly
    const ts = this.level.tileSize;
    const livingEnemies = this.enemies.filter((e) => !e.dead);
    resolveSoftSeparation(livingEnemies, 0.82, 0.45);
    const maxWorldX = (this.level.width - 1) * ts;
    const maxWorldY = (this.level.height - 1) * ts;
    for (const enemy of livingEnemies) {
      enemy.x = Math.max(ts + 1, Math.min(maxWorldX - enemy.w - 1, enemy.x));
      enemy.y = Math.max(ts + 1, Math.min(maxWorldY - enemy.h - 1, enemy.y));
    }

    // Update projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      proj.life -= dt;
      proj.vy += proj.gravity * dt;
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;

      if (Math.random() < 0.6) {
        this.particles.trail(proj.x, proj.y, proj.color, proj.radius * 0.55);
      }

      let remove = proj.life <= 0;
      const col = Math.floor(proj.x / ts);
      const row = Math.floor(proj.y / ts);
      if (isWallTile(getTileAt(this.level, col, row))) {
        this.particles.burst(proj.x, proj.y, 7, proj.color, 30, 140, 2, 4, 0, 0.12, 0.25);
        remove = true;
      }

      if (!remove && proj.fromPlayer) {
        if (proj.canParry) {
          for (const other of this.projectiles) {
            if (other.fromPlayer || other.life <= 0) continue;
            const dist = Math.hypot(proj.x - other.x, proj.y - other.y);
            if (dist <= proj.radius + other.radius + 4) {
              const dir = normalize(proj.vx, proj.vy);
              other.fromPlayer = true;
              other.vx = dir.x * 520;
              other.vy = dir.y * 520;
              other.gravity = 0;
              other.color = '#fde047';
              other.damage = PARRY_BASE_DAMAGE;
              other.life = 1.4;
              other.hitIds.clear();
              this.parriedProjectileIds.add(other.id);

              const bonusEnergy = this.build.triggerParry();
              if (bonusEnergy > 0) {
                this.player.gainEnergy(bonusEnergy);
              }
              this.particles.burst(other.x, other.y, 8, '#fde047');
              this.particles.addText(
                other.x,
                other.y - 12,
                stats.hasReflejoViscoso ? 'PARRY +CRIT!' : 'PARRY!',
                '#fde047',
                1.1,
              );
              this.hitstopTimer = 0.04;
            }
          }
        }

        for (const enemy of this.enemies) {
          if (enemy.dead || proj.hitIds.has(enemy.id)) continue;
          if (circleIntersectsRect(proj.x, proj.y, proj.radius, enemy.getRect())) {
            proj.hitIds.add(enemy.id);
            const kbDir = normalize(proj.vx, proj.vy);
            const isParry = this.parriedProjectileIds.has(proj.id);
            const isSlashWave = proj.shape === 'slash_wave';
            this.hitEnemy(enemy, stats, {
              baseDamage: proj.damage,
              kind: isParry ? 'parry' : isSlashWave ? 'melee' : 'ranged',
              weapon: isParry ? undefined : isSlashWave ? 'blade' : this.player.activeWeapon,
              knockX: kbDir.x * 190,
              knockY: kbDir.y * 190,
              isHeavy: isParry || isSlashWave,
            });
            if (proj.pierce <= 0) {
              remove = true;
              break;
            }
            proj.pierce -= 1;
          }
        }
      } else if (!remove && !proj.fromPlayer) {
        if (circleIntersectsRect(proj.x, proj.y, proj.radius, pRect)) {
          this.damagePlayer(proj.damage, proj.x, proj.y, stats.invulnDuration);
          remove = true;
        }
      }

      if (remove) {
        this.parriedProjectileIds.delete(proj.id);
        this.projectiles.splice(i, 1);
      }
    }

    // Prune defeated enemies
    if (this.enemies.some((e) => e.dead)) {
      this.enemies = this.enemies.filter((e) => !e.dead);
    }

    // Update pickups with Vampire Survivors magnet pull
    for (const pickup of this.pickups) {
      if (pickup.collected) continue;
      pickup.update(dt, this.player.centerX, this.player.centerY);
      if (rectsOverlap(pRect, pickup.getRect())) {
        pickup.collected = true;
        this.sound.playPickup(pickup.kind);
        if (pickup.kind === 'orb') {
          const orbVal = getOrbPickupValue(this.arenaNumber);
          this.build.addOrbs(orbVal);
          this.score += 50;
          this.particles.burst(pickup.x, pickup.y, 8, '#facc15', 30, 130);
          this.particles.addText(pickup.x, pickup.y - 8, `+${orbVal} ORB`, '#fde047', 0.9);
        } else if (pickup.kind === 'heart') {
          this.player.heal(HEART_HEAL_AMOUNT);
          this.particles.burst(pickup.x, pickup.y, 10, '#fb7185', 30, 150);
          this.particles.addText(pickup.x, pickup.y - 8, `+${HEART_HEAL_AMOUNT} HP`, '#fb7185', 1);
        } else if (pickup.kind === 'energy') {
          this.player.gainEnergy(ENERGY_PICKUP_AMOUNT);
          this.particles.burst(pickup.x, pickup.y, 10, '#38bdf8', 30, 150);
          this.particles.addText(pickup.x, pickup.y - 8, '+GOOP', '#38bdf8', 1);
        }
      }
    }
    if (this.pickups.some((p) => p.collected)) {
      this.pickups = this.pickups.filter((p) => !p.collected);
    }

    // Wave manager
    if (!this.arenaCleared) {
      const livingCount = this.enemies.length;
      if (this.waveIndex < this.level.waves.length) {
        this.waveTimer -= dt;
        if (livingCount === 0 || (this.waveTimer <= 0 && livingCount <= 2)) {
          this.spawnNextWave();
        }
      } else if (livingCount === 0) {
        this.arenaCleared = true;
        this.waveBannerText = '¡ARENA DESPEJADA! · PORTAL ABIERTO';
        this.waveBannerTimer = 3.2;
        this.sound.playLevelClear();
        const burstCenter: Vec2 = this.level.portalRect
          ? {
              x: this.level.portalRect.x + this.level.portalRect.w * 0.5,
              y: this.level.portalRect.y + this.level.portalRect.h * 0.5,
            }
          : { x: this.player.centerX, y: this.player.centerY };
        this.particles.burst(burstCenter.x, burstCenter.y, 26, '#facc15', 60, 220);
        this.particles.addRing({
          x: burstCenter.x,
          y: burstCenter.y,
          maxRadius: 90,
          color: '#facc15',
          life: 0.6,
          maxLife: 0.6,
        });
        // Bonus golden orbs
        for (let i = 0; i < 2; i++) {
          const angle = i * Math.PI + 0.4;
          this.pickups.push(
            new Pickup(
              'orb',
              burstCenter.x + Math.cos(angle) * 38,
              burstCenter.y + Math.sin(angle) * 38,
            ),
          );
        }
      }
    }

    // Check Exit Portal -> opens Post-Arena Shop before advancing to next infinite arena
    if (this.arenaCleared && this.level.portalRect && rectsOverlap(pRect, this.level.portalRect)) {
      this.score += getArenaClearScoreBonus(this.arenaNumber, this.player.hp);
      const clearOrbs = getArenaClearOrbBonus(this.arenaNumber);
      this.build.addOrbs(clearOrbs);
      this.sound.playLevelClear();
      this.particles.burst(
        this.level.portalRect.x + this.level.portalRect.w * 0.5,
        this.level.portalRect.y + this.level.portalRect.h * 0.5,
        30,
        '#facc15',
      );
      this.mode = 'upgrade';
      this.upgradeKeyQueue = [];
      this.input.consumeClick();
      this.input.consumeQueued();
      return;
    }

    this.particles.update(dt);
    this.camera.update(
      dt,
      this.player.centerX,
      this.player.centerY,
      Math.cos(this.player.aimAngle) * 45,
      Math.sin(this.player.aimAngle) * 35,
      this.level.width * ts,
      this.level.height * ts,
    );

    this.input.consumeQueued();
  }

  private async bootstrapSession(): Promise<void> {
    const cached = readCachedProfile();
    const res = await fetchSession();
    if (res.authenticated && res.user) {
      this.userStatus = {
        authenticated: true,
        username: res.user.username,
        bestScore: res.user.bestScore,
      };
      return;
    }

    this.userStatus = {
      authenticated: false,
      username: cached?.username ?? null,
      bestScore: cached?.bestScore ?? 0,
    };

    if (this.mode === 'title' && this.authModal) {
      this.authModal.open('login', cached?.username);
    }
  }

  private async loadLeaderboard(): Promise<void> {
    this.leaderboardState = {
      status: 'loading',
      entries: this.leaderboardState.entries,
    };
    const res = await fetchLeaderboard(20);
    if (res.ok) {
      this.leaderboardState = {
        status: 'ready',
        entries: res.entries,
      };
    } else {
      this.leaderboardState = {
        status: 'error',
        entries: [],
        errorMessage: res.error ?? 'No se pudo cargar la tabla de puntajes.',
      };
    }
  }

  private enterEndState(outcome: 'gameover' | 'victory'): void {
    this.endScreen.reset();
    this.mode = outcome;
    if (this.runSubmitted) return;
    this.runSubmitted = true;

    if (!this.userStatus.authenticated) {
      this.runScoreStatus = 'guest';
      return;
    }

    this.runScoreStatus = 'saving';
    this.runScoreRank = null;
    const submittedScore = this.score;
    const submittedArena = this.arenaNumber;

    void submitBestScore({
      score: submittedScore,
      arena: submittedArena,
      outcome,
    }).then((res) => {
      if (!res.ok) {
        this.runScoreStatus = 'error';
        return;
      }
      this.runScoreRank = res.rank;
      const currentUsername = this.userStatus.username;
      if (currentUsername) {
        const nextBest = Math.max(this.userStatus.bestScore, res.bestScore);
        this.userStatus = {
          ...this.userStatus,
          bestScore: nextBest,
        };
        writeCachedProfile({ username: currentUsername, bestScore: nextBest });
      }
      this.runScoreStatus = res.updated ? 'saved_new_record' : 'saved_no_record';
    });
  }

  private getEndScoreStatusLine(): string {
    switch (this.runScoreStatus) {
      case 'saving':
        return 'Guardando puntaje en la tabla...';
      case 'saved_new_record':
        return this.runScoreRank !== null
          ? `¡NUEVO RÉCORD PERSONAL! · Puesto #${this.runScoreRank}`
          : '¡NUEVO RÉCORD PERSONAL!';
      case 'saved_no_record':
        return `Tu récord personal: ${this.userStatus.bestScore}`;
      case 'guest':
        return 'Inicia sesión desde el inicio para guardar tu récord';
      case 'error':
        return 'No se pudo guardar el puntaje (sin conexión)';
      default:
        return '';
    }
  }

  private updateTitleMenu(): void {
    if (this.input.hasMouseMoved) {
      const hovering = this.titleMenu.updateHover(
        this.input.mouseX,
        this.input.mouseY,
        this.width,
        this.height,
      );
      this.canvas.style.cursor = hovering ? 'pointer' : 'default';
    }

    const applyTitleResult = (res: ReturnType<TitleMenuController['handleKey']>): void => {
      if (res.sound === 'confirm') {
        this.sound.playCheckpoint();
      } else if (res.sound === 'switch') {
        this.sound.playWeaponSwitch();
      }
      if (res.action === 'start') {
        this.loadArena(1, true);
        this.titleMenu.reset();
        this.titleKeyQueue = [];
        this.canvas.style.cursor = 'default';
        this.mode = 'playing';
      } else if (res.action === 'open_leaderboard' || res.action === 'refresh_leaderboard') {
        void this.loadLeaderboard();
      } else if (res.action === 'open_auth') {
        this.authModal?.open('login', this.userStatus.username ?? undefined);
      } else if (res.action === 'logout') {
        clearCachedProfile();
        this.userStatus = {
          authenticated: false,
          username: null,
          bestScore: 0,
        };
        void logoutAccount();
        this.authModal?.open('login', '');
      }
    };

    while (this.titleKeyQueue.length > 0 && this.mode === 'title') {
      const code = this.titleKeyQueue.shift()!;
      const res = this.titleMenu.handleKey(code);
      applyTitleResult(res);
    }

    const click = this.input.consumeClick();
    if (click && this.mode === 'title') {
      const res = this.titleMenu.handleClick(click.x, click.y, this.width, this.height);
      applyTitleResult(res);
    }
  }

  private updatePausedMenu(): void {
    if (this.input.hasMouseMoved) {
      const hovering = this.pauseMenu.updateHover(
        this.input.mouseX,
        this.input.mouseY,
        this.width,
        this.height,
      );
      this.canvas.style.cursor = hovering ? 'pointer' : 'default';
    }

    const applyPauseResult = (res: ReturnType<PauseMenuController['handleKey']>): void => {
      if (res.sound === 'confirm') {
        this.sound.playCheckpoint();
      } else if (res.sound === 'switch') {
        this.sound.playWeaponSwitch();
      }
      if (res.action === 'resume') {
        this.pauseMenu.reset();
        this.pauseKeyQueue = [];
        this.canvas.style.cursor = 'default';
        this.mode = 'playing';
      } else if (res.action === 'return_to_menu') {
        this.pauseMenu.reset();
        this.pauseKeyQueue = [];
        this.titleMenu.reset();
        this.titleKeyQueue = [];
        this.canvas.style.cursor = 'default';
        this.loadArena(1, true);
        this.mode = 'title';
      }
    };

    while (this.pauseKeyQueue.length > 0 && this.mode === 'paused') {
      const code = this.pauseKeyQueue.shift()!;
      if (code === 'KeyR' && this.pauseMenu.view === 'main') {
        this.pauseMenu.reset();
        this.pauseKeyQueue = [];
        this.canvas.style.cursor = 'default';
        this.loadArena(this.arenaNumber, false);
        this.mode = 'playing';
        break;
      }
      const res = this.pauseMenu.handleKey(code);
      applyPauseResult(res);
    }

    const click = this.input.consumeClick();
    if (click && this.mode === 'paused') {
      const res = this.pauseMenu.handleClick(click.x, click.y, this.width, this.height);
      applyPauseResult(res);
    }
  }

  private resolveSpecialEvent(ev: SpecialEvent, stats: ComputedStats): void {
    if (ev.kind === 'blade_fan') {
      this.sound.playSlash(3);
      this.camera.shake(6, 0.16);
      const elem = this.build.getWeaponElement('blade');
      const elemColor = this.getElementAccent(elem);
      const waveColor = elemColor ?? '#38bdf8';

      this.particles.addSlash({
        x: ev.originX,
        y: ev.originY,
        radius: ev.meleeRange,
        angle: ev.angle,
        arc: ev.meleeHalfArc * 2,
        comboStep: 3,
        color: elemColor,
        life: 0.18,
        maxLife: 0.18,
      });
      this.particles.addText(ev.originX, ev.originY - 18, '¡ABANICO!', waveColor, 1.15);

      const sharedHitIds = new Set<number>();
      const dirX = Math.cos(ev.angle);
      const dirY = Math.sin(ev.angle);
      for (const enemy of this.enemies) {
        if (enemy.dead) continue;
        const radius = (enemy.w + enemy.h) * 0.28;
        if (
          circleIntersectsArc(
            enemy.centerX,
            enemy.centerY,
            radius,
            ev.originX,
            ev.originY,
            ev.meleeRange,
            ev.angle,
            ev.meleeHalfArc,
          )
        ) {
          sharedHitIds.add(enemy.id);
          this.hitEnemy(enemy, stats, {
            baseDamage: ev.baseDamage,
            kind: 'melee',
            weapon: 'blade',
            isComboFinisher: true,
            knockX: dirX * ev.knockback,
            knockY: dirY * ev.knockback,
            isHeavy: true,
          });
        }
      }

      this.deflectProjectiles(
        {
          weapon: 'blade',
          kind: 'arc',
          originX: ev.originX,
          originY: ev.originY,
          angle: ev.angle,
          range: ev.meleeRange,
          halfArc: ev.meleeHalfArc,
          baseDamage: ev.baseDamage,
          knockback: ev.knockback,
          comboStep: 3,
        },
        stats,
      );

      for (const wa of ev.waveAngles) {
        this.projectiles.push({
          id: this.nextEntityId++,
          x: ev.originX + Math.cos(wa) * 20,
          y: ev.originY + Math.sin(wa) * 20,
          vx: Math.cos(wa) * ev.waveSpeed,
          vy: Math.sin(wa) * ev.waveSpeed,
          radius: ev.waveRadius,
          damage: ev.baseDamage,
          fromPlayer: true,
          life: ev.waveLife,
          maxLife: ev.waveLife,
          color: waveColor,
          gravity: 0,
          pierce: 99,
          element: elem,
          hitIds: sharedHitIds,
          shape: 'slash_wave',
          angle: wa,
          arcWidth: 1.05,
          canParry: true,
        });
      }
      return;
    }

    // Whip "Tormenta de Latigazos" strike
    this.sound.playWhip();
    const elem = this.build.getWeaponElement('whip');
    const elemColor = this.getElementAccent(elem);
    const sparkColor = elemColor ?? (ev.isFinisher ? '#f97316' : '#fde047');

    if (ev.strikeIndex === 1) {
      this.particles.addText(ev.originX, ev.originY - 18, '¡RÁFAGA!', elemColor ?? '#fde047', 1.15);
    }

    this.particles.addWhip({
      originX: ev.originX,
      originY: ev.originY,
      tipX: ev.tipX,
      tipY: ev.tipY,
      facing: this.player.facing,
      color: elemColor,
      life: ev.isFinisher ? 0.22 : 0.14,
      maxLife: ev.isFinisher ? 0.22 : 0.14,
    });
    this.particles.burst(
      ev.tipX,
      ev.tipY,
      ev.isFinisher ? 12 : 5,
      sparkColor,
      40,
      ev.isFinisher ? 200 : 140,
      2,
      ev.isFinisher ? 4.8 : 3.6,
      0,
      0.1,
      0.24,
    );

    const sweetX1 = ev.originX + (ev.tipX - ev.originX) * ev.sweetspotStartRatio;
    const sweetY1 = ev.originY + (ev.tipY - ev.originY) * ev.sweetspotStartRatio;
    const dirX = Math.cos(ev.angle);
    const dirY = Math.sin(ev.angle);
    let hitAny = false;

    for (const enemy of this.enemies) {
      if (enemy.dead) continue;
      const radius = (enemy.w + enemy.h) * 0.28;
      if (
        segmentIntersectsCircle(
          ev.originX,
          ev.originY,
          ev.tipX,
          ev.tipY,
          enemy.centerX,
          enemy.centerY,
          radius,
        )
      ) {
        hitAny = true;
        const isSweetspot = segmentIntersectsCircle(
          sweetX1,
          sweetY1,
          ev.tipX,
          ev.tipY,
          enemy.centerX,
          enemy.centerY,
          radius,
        );
        this.hitEnemy(enemy, stats, {
          baseDamage: isSweetspot ? ev.sweetspotBaseDamage : ev.baseDamage,
          kind: 'melee',
          weapon: 'whip',
          isWhipSweetspot: isSweetspot,
          knockX: dirX * ev.knockback,
          knockY: dirY * ev.knockback,
          isHeavy: ev.isFinisher,
        });
      }
    }

    this.deflectProjectiles(
      {
        weapon: 'whip',
        kind: 'whip',
        originX: ev.originX,
        originY: ev.originY,
        angle: ev.angle,
        range: ev.range,
        tipX: ev.tipX,
        tipY: ev.tipY,
        sweetspotStartRatio: ev.sweetspotStartRatio,
        baseDamage: ev.baseDamage,
        sweetspotBaseDamage: ev.sweetspotBaseDamage,
        knockback: ev.knockback,
        comboStep: 1,
      },
      stats,
    );

    if (hitAny) {
      this.player.gainEnergy(ev.isFinisher ? 8 : 3);
      this.camera.shake(ev.isFinisher ? 8 : 2.5, ev.isFinisher ? 0.16 : 0.08);
      this.hitstopTimer = ev.isFinisher ? 0.055 : 0.012;
    }
  }

  private updateUpgradeMenu(): void {
    const applyResult = (res: ReturnType<BuildMenuController['handleKey']>): void => {
      if (res.changed) {
        this.player.syncStats(this.build.getStats(this.comboCount), res.hpDelta);
      }
      if (res.sound === 'upgrade') {
        this.sound.playCheckpoint();
      } else if (res.sound === 'switch') {
        this.sound.playWeaponSwitch();
      }
      if (res.close) {
        const prevHp = this.player.hp;
        const prevWeapon = this.player.activeWeapon;
        this.loadArena(this.arenaNumber + 1, false, prevHp, prevWeapon);
        this.mode = 'playing';
        this.upgradeKeyQueue = [];
        this.input.consumeClick();
        this.input.consumeQueued();
      }
    };

    while (this.upgradeKeyQueue.length > 0 && this.mode === 'upgrade') {
      const code = this.upgradeKeyQueue.shift()!;
      const res = this.buildMenu.handleKey(code, this.build);
      applyResult(res);
    }

    const click = this.input.consumeClick();
    if (click && this.mode === 'upgrade') {
      const res = this.buildMenu.handleClick(click.x, click.y, this.build);
      applyResult(res);
    }
  }

  private resolveMeleeAttack(atk: AttackEvent, stats: ComputedStats): void {
    const elem = this.build.getWeaponElement(atk.weapon);
    const elemColor = this.getElementAccent(elem);

    if (atk.kind === 'whip') {
      this.sound.playWhip();
      const tipX = atk.tipX ?? atk.originX + Math.cos(atk.angle) * atk.range;
      const tipY = atk.tipY ?? atk.originY + Math.sin(atk.angle) * atk.range;
      const startRatio = atk.sweetspotStartRatio ?? 1 - stats.whipSweetspotRatio;
      const sweetX1 = atk.originX + (tipX - atk.originX) * startRatio;
      const sweetY1 = atk.originY + (tipY - atk.originY) * startRatio;

      this.particles.addWhip({
        originX: atk.originX,
        originY: atk.originY,
        tipX,
        tipY,
        facing: this.player.facing,
        color: elemColor,
        life: 0.2,
        maxLife: 0.2,
      });
      this.particles.burst(tipX, tipY, 7, elemColor ?? '#fde047', 40, 150, 2, 4.2, 0, 0.12, 0.26);

      const dirX = Math.cos(atk.angle);
      const dirY = Math.sin(atk.angle);
      let hitAny = false;
      let hitCrit = false;

      for (const enemy of this.enemies) {
        if (enemy.dead) continue;
        const radius = (enemy.w + enemy.h) * 0.28;
        if (segmentIntersectsCircle(atk.originX, atk.originY, tipX, tipY, enemy.centerX, enemy.centerY, radius)) {
          hitAny = true;
          const isSweetspot = segmentIntersectsCircle(
            sweetX1,
            sweetY1,
            tipX,
            tipY,
            enemy.centerX,
            enemy.centerY,
            radius,
          );
          const kb = isSweetspot ? (atk.sweetspotKnockback ?? 310) : atk.knockback;
          const res = this.hitEnemy(enemy, stats, {
            baseDamage: isSweetspot ? (atk.sweetspotBaseDamage ?? 30) : atk.baseDamage,
            kind: 'melee',
            weapon: 'whip',
            isWhipSweetspot: isSweetspot,
            knockX: dirX * kb,
            knockY: dirY * kb,
            isHeavy: isSweetspot,
          });
          if (res.isCrit) {
            hitCrit = true;
          }
        }
      }

      this.deflectProjectiles(atk, stats);

      if (hitAny) {
        this.player.gainEnergy(12);
        this.hitstopTimer = hitCrit ? 0.055 : 0.03;
        this.camera.shake(hitCrit ? 7.5 : 3.5, 0.14);
      }
      return;
    }

    // Hoja Goop 360° crescent arc
    this.sound.playSlash(atk.comboStep);
    const halfArc = atk.halfArc ?? 0.9;
    this.particles.addSlash({
      x: atk.originX,
      y: atk.originY,
      radius: atk.range,
      angle: atk.angle,
      arc: halfArc * 2,
      comboStep: atk.comboStep,
      color: elemColor,
      life: 0.15,
      maxLife: 0.15,
    });

    const dirX = Math.cos(atk.angle);
    const dirY = Math.sin(atk.angle);
    let hitAny = false;
    let hitCrit = false;

    for (const enemy of this.enemies) {
      if (enemy.dead) continue;
      const radius = (enemy.w + enemy.h) * 0.28;
      if (
        circleIntersectsArc(
          enemy.centerX,
          enemy.centerY,
          radius,
          atk.originX,
          atk.originY,
          atk.range,
          atk.angle,
          halfArc,
        )
      ) {
        hitAny = true;
        const res = this.hitEnemy(enemy, stats, {
          baseDamage: atk.baseDamage,
          kind: 'melee',
          weapon: 'blade',
          isComboFinisher: atk.isComboFinisher,
          knockX: dirX * atk.knockback,
          knockY: dirY * atk.knockback,
          isHeavy: atk.isComboFinisher,
        });
        if (res.isCrit) {
          hitCrit = true;
        }
      }
    }

    this.deflectProjectiles(atk, stats);

    if (hitAny) {
      this.player.gainEnergy(14);
      this.hitstopTimer = atk.isComboFinisher || hitCrit ? 0.06 : 0.03;
      this.camera.shake(atk.isComboFinisher || hitCrit ? 7.5 : 4, 0.14);
    }
  }

  private deflectProjectiles(atk: AttackEvent, stats: ComputedStats): void {
    const tipX = atk.tipX ?? atk.originX + Math.cos(atk.angle) * atk.range;
    const tipY = atk.tipY ?? atk.originY + Math.sin(atk.angle) * atk.range;

    for (const proj of this.projectiles) {
      if (proj.fromPlayer) continue;
      const hit =
        atk.kind === 'whip'
          ? segmentIntersectsCircle(atk.originX, atk.originY, tipX, tipY, proj.x, proj.y, proj.radius + 6)
          : circleIntersectsArc(
              proj.x,
              proj.y,
              proj.radius + 6,
              atk.originX,
              atk.originY,
              atk.range,
              atk.angle,
              atk.halfArc ?? 0.9,
            );

      if (!hit) continue;

      proj.fromPlayer = true;
      proj.vx = Math.cos(this.player.aimAngle) * 520;
      proj.vy = Math.sin(this.player.aimAngle) * 520;
      proj.gravity = 0;
      proj.color = '#fde047';
      proj.damage = PARRY_BASE_DAMAGE;
      proj.life = 1.4;
      proj.hitIds.clear();
      this.parriedProjectileIds.add(proj.id);

      const bonusEnergy = this.build.triggerParry();
      if (bonusEnergy > 0) {
        this.player.gainEnergy(bonusEnergy);
      }

      this.particles.burst(proj.x, proj.y, 8, '#fde047');
      this.particles.addText(
        proj.x,
        proj.y - 12,
        stats.hasReflejoViscoso ? 'PARRY +CRIT!' : 'PARRY!',
        '#fde047',
        1.1,
      );
      this.hitstopTimer = 0.04;
    }
  }

  private hitEnemy(
    enemy: Enemy,
    stats: ComputedStats,
    opts: HitEnemyOptions,
  ): { killed: boolean; isCrit: boolean } {
    const roll = this.build.rollDamage({
      baseDamage: opts.baseDamage,
      kind: opts.kind,
      weapon: opts.weapon,
      isWhipSweetspot: opts.isWhipSweetspot,
      isComboFinisher: opts.isComboFinisher,
      targetCorroded: enemy.corroded,
      comboCount: this.comboCount,
    });

    const isHeavy = Boolean(opts.isHeavy || roll.isCrit);
    const killed = enemy.takeDamage(roll.damage, opts.knockX, opts.knockY);
    this.comboCount += 1;
    this.comboTimer = 2.6;

    const hitColor = this.getElementAccent(roll.element) ?? (isHeavy ? '#f97316' : '#fef08a');
    this.particles.burst(
      enemy.centerX,
      enemy.centerY,
      isHeavy ? 15 : 8,
      hitColor,
      50,
      220,
    );
    const label = roll.isCrit ? `${roll.damage}!` : `${roll.damage}`;
    this.particles.addText(
      enemy.centerX,
      enemy.y - enemy.jumpZ - 8,
      label,
      roll.isCrit ? '#facc15' : '#ffffff',
      roll.isCrit ? 1.25 : 1,
    );
    if (roll.isCrit) {
      this.particles.addText(
        enemy.centerX,
        enemy.y - enemy.jumpZ - 26,
        roll.consumedParryCrit ? 'PARRY CRIT!' : 'CRIT!',
        '#facc15',
        1.05,
      );
    }

    // Elemental application & reactions
    if (roll.element !== 'none') {
      const elemRes = enemy.applyElement(roll.element, stats.elementalDamageMult);
      if (elemRes.reaction === 'vapor') {
        const vaporDmg = Math.max(1, Math.round(VAPOR_BASE_DAMAGE * stats.elementalDamageMult));
        this.particles.addRing({
          x: enemy.centerX,
          y: enemy.centerY,
          maxRadius: 75,
          color: '#e0f2fe',
          life: 0.36,
          maxLife: 0.36,
        });
        this.particles.addText(enemy.centerX, enemy.y - enemy.jumpZ - 38, 'VAPOR!', '#bae6fd', 1.2);
        this.applyAoEDamage(enemy.centerX, enemy.centerY, 75, vaporDmg, '#bae6fd', opts.weapon);
      } else if (elemRes.frozenNow) {
        this.particles.burst(enemy.centerX, enemy.centerY, 12, '#38bdf8', 40, 170);
        this.particles.addText(enemy.centerX, enemy.y - enemy.jumpZ - 34, 'CONGELADO!', '#38bdf8', 1.05);
      }

      // Magma crit detonation
      if (roll.isCrit && roll.element === 'magma' && enemy.consumeBurn()) {
        const detDmg = Math.max(1, Math.round(DETONATION_BASE_DAMAGE * stats.elementalDamageMult));
        this.particles.addRing({
          x: enemy.centerX,
          y: enemy.centerY,
          maxRadius: 80,
          color: '#fb923c',
          life: 0.38,
          maxLife: 0.38,
        });
        this.particles.addText(
          enemy.centerX,
          enemy.y - enemy.jumpZ - 38,
          'DETONACIÓN!',
          '#fb923c',
          1.18,
        );
        this.applyAoEDamage(enemy.centerX, enemy.centerY, 80, detDmg, '#fb923c', opts.weapon);
      }

      // Voltaic chain lightning
      if (roll.element === 'voltaic') {
        let nearest: Enemy | null = null;
        let nearestDist = 175;
        for (const other of this.enemies) {
          if (other.dead || other.id === enemy.id) continue;
          const d = Math.hypot(other.centerX - enemy.centerX, other.centerY - enemy.centerY);
          if (d <= nearestDist) {
            nearestDist = d;
            nearest = other;
          }
        }
        if (nearest) {
          const chainDmg = Math.max(1, Math.round(roll.damage * 0.4 * stats.elementalDamageMult));
          this.particles.addLightningArc({
            x1: enemy.centerX,
            y1: enemy.centerY,
            x2: nearest.centerX,
            y2: nearest.centerY,
            color: '#c084fc',
            life: 0.22,
            maxLife: 0.22,
          });
          this.particles.addText(nearest.centerX, nearest.y - 20, 'ZAP!', '#e9d5ff', 0.95);
          this.applyBonusDamage(nearest, chainDmg, '#c084fc', 0, 0, opts.weapon);
        }
      }
    }

    if (killed) {
      this.handleEnemyKilled(enemy, opts.weapon === 'whip');
    } else {
      this.sound.playEnemyHit();
    }

    return { killed, isCrit: roll.isCrit };
  }

  private applyAoEDamage(
    cx: number,
    cy: number,
    radius: number,
    damage: number,
    color: string,
    weapon?: MeleeWeapon,
  ): void {
    for (const target of this.enemies) {
      if (target.dead) continue;
      const dx = target.centerX - cx;
      const dy = target.centerY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist <= radius + (target.w + target.h) * 0.25) {
        const push = normalize(dx, dy);
        this.applyBonusDamage(target, damage, color, push.x * 160, push.y * 160, weapon);
      }
    }
  }

  private applyBonusDamage(
    target: Enemy,
    damage: number,
    color: string,
    knockX: number,
    knockY: number,
    weapon?: MeleeWeapon,
  ): void {
    if (target.dead) return;
    const killed = target.takeDamage(damage, knockX, knockY);
    this.particles.addText(target.centerX, target.y - target.jumpZ - 8, `${damage}`, color, 0.95);
    if (killed) {
      this.handleEnemyKilled(target, weapon === 'whip');
    }
  }

  private handleEnemyKilled(enemy: Enemy, killedByWhip: boolean): void {
    const bonus = Math.min(3, 1 + Math.floor(this.comboCount / 4) * 0.5);
    const pts = Math.round(enemy.scoreValue * bonus);
    this.score += pts;
    this.sound.playEnemyDefeat();
    this.particles.burst(enemy.centerX, enemy.centerY, enemy.kind === 'boss' ? 40 : 18, '#f43f5e');
    this.particles.addText(enemy.centerX, enemy.centerY - 16, `+${pts}`, '#fde047', 1.15);

    if (killedByWhip) {
      const { dashCooldownReduction } = this.build.triggerWhipKill();
      if (dashCooldownReduction > 0) {
        this.player.reduceDashCooldown(dashCooldownReduction);
        this.particles.addText(this.player.centerX, this.player.y - 18, 'INERCIA!', '#a3e635', 0.9);
      }
    }

    if (enemy.kind === 'boss') {
      this.camera.shake(12, 0.35);
    }

    // Collectible orb drops (+ occasional heart / energy)
    const orbCount = rollEnemyOrbDropCount(enemy.kind);
    for (let i = 0; i < orbCount; i++) {
      const a = (i * Math.PI * 2) / Math.max(1, orbCount) + Math.random() * 0.5;
      const dist = orbCount === 1 ? 0 : 18;
      this.pickups.push(
        new Pickup('orb', enemy.centerX + Math.cos(a) * dist, enemy.centerY + Math.sin(a) * dist),
      );
    }

    if (enemy.kind === 'boss') {
      this.pickups.push(new Pickup('heart', enemy.centerX - 24, enemy.centerY));
      this.pickups.push(new Pickup('energy', enemy.centerX + 24, enemy.centerY));
    } else {
      const r = Math.random();
      if (r < 0.12) {
        this.pickups.push(new Pickup('heart', enemy.centerX + 12, enemy.centerY - 8));
      } else if (r < 0.27) {
        this.pickups.push(new Pickup('energy', enemy.centerX - 12, enemy.centerY - 8));
      }
    }
  }

  private damagePlayer(amount: number, fromX: number, fromY: number, invulnDuration: number): void {
    const hurt = this.player.takeDamage(amount, fromX, fromY, invulnDuration);
    if (!hurt) return;
    this.sound.playPlayerHurt();
    this.comboCount = 0;
    this.camera.shake(7.5, 0.18);
    this.particles.burst(this.player.centerX, this.player.centerY, 14, '#fb7185');
    this.particles.addText(this.player.centerX, this.player.y - 10, `-${amount}`, '#fda4af', 1.1);
    if (this.player.hp <= 0) {
      this.enterEndState('gameover');
    }
  }

  private render(): void {
    const ctx = this.ctx;
    const pal = this.level.palette;

    // Arena backdrop
    ctx.fillStyle = pal.wallFront;
    ctx.fillRect(0, 0, this.width, this.height);

    // World space
    ctx.save();
    const camX = Math.round(this.camera.x + this.camera.offsetX);
    const camY = Math.round(this.camera.y + this.camera.offsetY);
    ctx.translate(-camX, -camY);

    renderLevelMap(
      ctx,
      this.level,
      camX,
      camY,
      this.width,
      this.height,
      this.worldTime,
      this.arenaCleared,
    );

    // Y-sorted pass for pickups, enemies, and player
    const drawables: Array<{ sortY: number; draw: () => void }> = [];
    for (const pickup of this.pickups) {
      drawables.push({
        sortY: pickup.y + 8,
        draw: () => pickup.render(ctx),
      });
    }
    for (const enemy of this.enemies) {
      if (enemy.dead) continue;
      drawables.push({
        sortY: enemy.y + enemy.h,
        draw: () => enemy.render(ctx),
      });
    }
    const activeElement = this.build.getWeaponElement(this.player.activeWeapon);
    drawables.push({
      sortY: this.player.y + this.player.h,
      draw: () => this.player.render(ctx, activeElement),
    });

    drawables.sort((a, b) => a.sortY - b.sortY);
    for (const d of drawables) {
      d.draw();
    }

    // Projectiles
    for (const proj of this.projectiles) {
      ctx.save();
      if (proj.shape === 'slash_wave') {
        const angle = proj.angle ?? Math.atan2(proj.vy, proj.vx);
        const halfArc = proj.arcWidth ?? 1.05;
        const lifeRatio = Math.max(0.2, proj.life / Math.max(0.01, proj.maxLife));
        ctx.translate(proj.x, proj.y);
        ctx.rotate(angle);
        ctx.lineCap = 'round';

        ctx.globalAlpha = Math.min(0.32, lifeRatio * 0.42);
        ctx.fillStyle = proj.color;
        ctx.beginPath();
        ctx.arc(0, 0, proj.radius, -halfArc, halfArc);
        ctx.arc(-proj.radius * 0.25, 0, proj.radius * 0.72, halfArc, -halfArc, true);
        ctx.closePath();
        ctx.fill();

        ctx.globalAlpha = Math.min(1, lifeRatio * 1.2);
        ctx.strokeStyle = proj.color;
        ctx.shadowColor = proj.color;
        ctx.shadowBlur = 14;
        ctx.lineWidth = 7 * lifeRatio + 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, proj.radius, -halfArc, halfArc);
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1.8, 3.2 * lifeRatio);
        ctx.beginPath();
        ctx.arc(0, 0, proj.radius * 0.9, -halfArc * 0.88, halfArc * 0.88);
        ctx.stroke();
      } else {
        ctx.fillStyle = proj.color;
        ctx.shadowColor = proj.color;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(proj.x, proj.y, proj.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(proj.x - 1.5, proj.y - 1.5, proj.radius * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    this.particles.render(ctx);
    ctx.restore();

    // Subtle vignette around edges for atmosphere
    const vignette = ctx.createRadialGradient(
      this.width * 0.5,
      this.height * 0.5,
      this.height * 0.36,
      this.width * 0.5,
      this.height * 0.5,
      this.width * 0.65,
    );
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(3, 6, 14, 0.42)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, this.width, this.height);

    // HUD & overlays
    if (this.mode !== 'title') {
      this.renderHUD(ctx);
    }

    if (this.mode === 'upgrade') {
      this.buildMenu.render(
        ctx,
        this.width,
        this.height,
        this.build,
        this.player.hp,
        this.comboCount,
        {
          clearedArena: this.arenaNumber,
          nextArena: this.arenaNumber + 1,
          isBetweenArenas: true,
        },
      );
    } else if (this.mode === 'title') {
      this.titleMenu.render(
        ctx,
        this.width,
        this.height,
        this.worldTime,
        this.userStatus,
        this.leaderboardState,
      );
    } else if (this.mode === 'paused') {
      this.pauseMenu.render(ctx, this.width, this.height, this.worldTime);
    } else if (this.mode === 'level_clear') {
      this.renderCenterBanner(
        ctx,
        `¡${this.level.name.toUpperCase()} DESPEJADO!`,
        `Puntaje: ${this.score}  ·  Orbes: ${this.build.orbs}  ·  Espacio / Enter para continuar`,
      );
    } else if (this.mode === 'gameover' || this.mode === 'victory') {
      const statusLine = this.getEndScoreStatusLine();
      const statusTone =
        this.runScoreStatus === 'saved_new_record'
          ? 'ok'
          : this.runScoreStatus === 'error'
            ? 'error'
            : 'neutral';
      this.endScreen.render(ctx, this.width, this.height, {
        victory: this.mode === 'victory',
        score: this.score,
        arena: this.arenaNumber,
        statusLine: statusLine || null,
        statusTone,
      });
    }
  }

  private renderHUD(ctx: CanvasRenderingContext2D): void {
    // Top-left card: HP, Energy, Orbs, Weapon pills, Relic/Altar badge
    ctx.save();
    ctx.fillStyle = 'rgba(10, 14, 26, 0.76)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(14, 14, 290, 146, 10);
    ctx.fill();
    ctx.stroke();

    // Numeric HP bar
    const hpRatio = this.player.maxHp > 0 ? this.player.hp / this.player.maxHp : 0;
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(24, 24, 178, 18, 6);
    ctx.fill();
    const hpGrad = ctx.createLinearGradient(24, 0, 202, 0);
    hpGrad.addColorStop(0, '#e11d48');
    hpGrad.addColorStop(1, '#fb7185');
    ctx.fillStyle = hpGrad;
    ctx.beginPath();
    ctx.roundRect(24, 24, Math.max(0, 178 * hpRatio), 18, 6);
    ctx.fill();
    ctx.fillStyle = '#fff1f2';
    ctx.font = '800 11px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`HP ${Math.round(this.player.hp)}/${this.player.maxHp}`, 113, 33.5);

    // Orbs badge
    ctx.fillStyle = 'rgba(251, 191, 36, 0.16)';
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
    ctx.beginPath();
    ctx.roundRect(210, 24, 84, 18, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde68a';
    ctx.font = '800 10.5px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText(`✦ ${this.build.orbs} ORB`, 252, 33.5);

    // Energy bar
    const energyRatio = this.player.maxEnergy > 0 ? this.player.energy / this.player.maxEnergy : 0;
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(24, 48, 270, 14, 6);
    ctx.fill();
    const eGrad = ctx.createLinearGradient(24, 0, 294, 0);
    eGrad.addColorStop(0, '#0284c7');
    eGrad.addColorStop(1, '#38bdf8');
    ctx.fillStyle = eGrad;
    ctx.beginPath();
    ctx.roundRect(24, 48, Math.max(0, 270 * energyRatio), 14, 6);
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 9.5px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText(`ENERGÍA ${Math.round(this.player.energy)}/${this.player.maxEnergy} (K / Clic der)`, 32, 55.5);

    // Weapon pills tinted by equipped elemental infusion
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const bladeActive = this.player.activeWeapon === 'blade';
    const whipActive = this.player.activeWeapon === 'whip';
    const bladeColor = this.getElementAccent(this.build.bladeElement) ?? '#38bdf8';
    const whipColor = this.getElementAccent(this.build.whipElement) ?? '#facc15';

    // [1] HOJA
    ctx.fillStyle = bladeActive ? 'rgba(30, 41, 59, 0.96)' : 'rgba(15, 23, 42, 0.72)';
    ctx.strokeStyle = bladeActive ? bladeColor : 'rgba(100, 116, 139, 0.45)';
    ctx.lineWidth = bladeActive ? 2 : 1;
    ctx.beginPath();
    ctx.roundRect(24, 70, 114, 24, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = bladeActive ? bladeColor : '#94a3b8';
    ctx.font = '800 10.5px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText(
      `[1] HOJA${this.build.bladeElement !== 'none' ? ` · ${ELEMENT_CATALOG[this.build.bladeElement].name}` : ''}`,
      81,
      82,
    );

    // [2] LÁTIGO
    ctx.fillStyle = whipActive ? 'rgba(30, 41, 59, 0.96)' : 'rgba(15, 23, 42, 0.72)';
    ctx.strokeStyle = whipActive ? whipColor : 'rgba(100, 116, 139, 0.45)';
    ctx.lineWidth = whipActive ? 2 : 1;
    ctx.beginPath();
    ctx.roundRect(144, 70, 122, 24, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = whipActive ? whipColor : '#94a3b8';
    ctx.fillText(
      `[2] LÁTIGO${this.build.whipElement !== 'none' ? ` · ${ELEMENT_CATALOG[this.build.whipElement].name}` : ''}`,
      205,
      82,
    );

    // Q hint pill
    ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(271, 70, 23, 24, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '800 10px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText('Q', 282.5, 82);

    // Relics / Altar line
    ctx.textAlign = 'left';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 10.5px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText(
      `Reliquias ${this.build.equippedRelics.length}/${this.build.maxRelicSlots}  ·  Tienda al cruzar portal`,
      26,
      111,
    );

    // [F] Weapon Special cooldown & energy row
    const specCfg = getWeaponSpecialConfig(this.player.activeWeapon);
    const specCd = this.player.getSpecialCooldown();
    const specMaxCd = this.player.getSpecialMaxCooldown();
    const specReady = this.player.isSpecialReady();
    const specHasEnergy = this.player.energy >= specCfg.energyCost;
    const specRatio = specMaxCd > 0 ? Math.max(0, Math.min(1, 1 - specCd / specMaxCd)) : 1;
    const specColor = this.player.activeWeapon === 'blade' ? bladeColor : whipColor;

    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = specReady ? specColor : 'rgba(100, 116, 139, 0.45)';
    ctx.lineWidth = specReady ? 1.5 : 1;
    ctx.beginPath();
    ctx.roundRect(24, 122, 270, 24, 6);
    ctx.fill();
    ctx.stroke();

    if (specRatio > 0) {
      ctx.save();
      ctx.globalAlpha = specReady ? 0.38 : 0.22;
      ctx.fillStyle = specHasEnergy ? specColor : '#64748b';
      ctx.beginPath();
      ctx.roundRect(24, 122, Math.max(0, 270 * specRatio), 24, 6);
      ctx.fill();
      ctx.restore();
    }

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = specReady ? '#f8fafc' : '#94a3b8';
    ctx.font = '800 10.5px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText(`[F] ${specCfg.shortName} · ${specCfg.energyCost} EN`, 32, 134);

    ctx.textAlign = 'right';
    ctx.font = '800 10.5px ui-sans-serif, system-ui, sans-serif';
    if (specCd > 0) {
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(`${specCd.toFixed(1)}s`, 286, 134);
    } else if (!specHasEnergy) {
      ctx.fillStyle = '#fda4af';
      ctx.fillText('SIN EN', 286, 134);
    } else {
      ctx.fillStyle = specColor;
      ctx.fillText('LISTA', 286, 134);
    }
    ctx.restore();

    // Top-right card: Arena, Wave, Living Enemies, Score & Combo
    ctx.save();
    ctx.fillStyle = 'rgba(10, 14, 26, 0.76)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(this.width - 274, 14, 260, 82, 10);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'right';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 14px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText(`ARENA ${this.arenaNumber} · ${this.level.name}`, this.width - 26, 35);

    const range = this.level.enemyLevelRange ?? getArenaEnemyLevelRange(this.arenaNumber);
    const waveStatus = this.arenaCleared
      ? 'PORTAL ABIERTO'
      : `OLEADA ${Math.min(this.waveIndex + 1, this.level.waves.length)}/${this.level.waves.length}`;
    ctx.fillStyle = this.arenaCleared ? '#86efac' : '#bae6fd';
    ctx.font = '700 11.5px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText(
      `NV. ${range.min}–${range.max}  ·  ${waveStatus}  ·  ENEMIGOS: ${this.enemies.length}`,
      this.width - 26,
      56,
    );

    ctx.fillStyle = '#facc15';
    ctx.font = '800 13.5px ui-sans-serif, system-ui, sans-serif';
    const comboStr = this.comboCount >= 2 ? `  ·  COMBO x${this.comboCount}` : '';
    ctx.fillText(`SCORE ${this.score}${comboStr}`, this.width - 26, 78);
    ctx.restore();

    // Wave / Arena transient banner
    if (this.mode === 'playing' && this.waveBannerTimer > 0 && this.waveBannerText) {
      const alpha = Math.min(1, this.waveBannerTimer * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(10, 14, 26, 0.78)';
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(this.width * 0.5 - 190, 24, 380, 36, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.font = '900 15px ui-sans-serif, system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.waveBannerText, this.width * 0.5, 42);
      ctx.restore();
    }

    // Boss HP Bar
    const boss = this.enemies.find((e) => !e.dead && e.kind === 'boss');
    if (boss) {
      const barW = 420;
      const bx = (this.width - barW) * 0.5;
      const by = this.height - 50;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(10, 14, 26, 0.82)';
      ctx.beginPath();
      ctx.roundRect(bx - 10, by - 22, barW + 20, 42, 10);
      ctx.fill();

      ctx.fillStyle = '#fda4af';
      ctx.font = '800 12px ui-sans-serif, system-ui, sans-serif';
      ctx.fillText(
        `REY GLOOM NV.${boss.enemyLevel}  (${Math.round(boss.hp)}/${boss.maxHp})`,
        this.width * 0.5,
        by - 7,
      );

      ctx.fillStyle = '#1e293b';
      ctx.fillRect(bx, by, barW, 12);
      ctx.fillStyle = boss.hp <= boss.maxHp * 0.5 ? '#f43f5e' : '#a855f7';
      ctx.fillRect(bx, by, barW * (boss.hp / boss.maxHp), 12);
      ctx.restore();
    }

    // Bottom-left concise controls hint (desktop only)
    if (!this.input.touchMode && !this.touchControls?.isMobileActive()) {
      ctx.save();
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
      ctx.font = '600 10.5px ui-sans-serif, system-ui, sans-serif';
      ctx.fillText(
        `WASD/Flechas · Ratón: Apuntar · J/Clic: Atacar · K/Clic der: Disparo · F: Especial · Shift/Esp: Dash · Q/1/2: Arma · P/Esc: Pausa · M: Audio (${this.sound.muted ? 'OFF' : 'ON'})`,
        14,
        this.height - 10,
      );
      ctx.restore();
    }
  }

  private renderCenterBanner(
    ctx: CanvasRenderingContext2D,
    title: string,
    subtitle: string,
    extraLine?: string,
  ): void {
    ctx.save();
    ctx.fillStyle = 'rgba(9, 13, 24, 0.74)';
    ctx.fillRect(0, 0, this.width, this.height);

    const boxH = extraLine ? 186 : 160;
    const boxY = this.height * 0.5 - boxH * 0.5;
    ctx.fillStyle = 'rgba(20, 28, 46, 0.94)';
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(this.width * 0.5 - 330, boxY, 660, boxH, 16);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#fbbf24';
    ctx.font = '900 34px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText(title, this.width * 0.5, this.height * 0.5 - (extraLine ? 28 : 12));

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 15.5px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText(subtitle, this.width * 0.5, this.height * 0.5 + (extraLine ? 14 : 34));

    if (extraLine) {
      ctx.fillStyle = this.runScoreStatus === 'saved_new_record' ? '#86efac' : this.runScoreStatus === 'error' ? '#fda4af' : '#fde68a';
      ctx.font = '700 14px ui-sans-serif, system-ui, sans-serif';
      ctx.fillText(extraLine, this.width * 0.5, this.height * 0.5 + 52);
    }
    ctx.restore();
  }
}
