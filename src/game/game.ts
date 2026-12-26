import { SoundEngine } from '../engine/audio';
import { Camera } from '../engine/camera';
import { InputManager } from '../engine/input';
import { ProceduralMusicEngine } from '../engine/music';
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
import {
  isBossEnemyKind,
  type CoopRole,
  type ElementType,
  type EnemyKind,
  type FlameStreamEffect,
  type GameMode,
  type GroundHazardZone,
  type LightningBeamEffect,
  type MagicElement,
  type MeleeWeapon,
  type ParsedLevel,
  type Projectile,
  type Vec2,
} from '../engine/types';
import { Enemy } from '../entities/enemy';
import { Pickup } from '../entities/pickup';
import {
  Player,
  type AttackEvent,
  type MagicCastEvent,
  type PlayerUpdateOutput,
  type SpecialEvent,
  type UltimateEvent,
} from '../entities/player';
import {
  generateEndlessWaves,
  isBossArena,
  pickRedOrbBossKind,
  rollRedBossOrbSpawn,
} from '../levels/endlessWaves';
import {
  createSeededRng,
  deriveArenaSeed,
  generateProceduralLevel,
} from '../levels/proceduralMap';
import { BuildMenuController } from '../render/buildMenu';
import {
  drawRedBossOrb,
  drawRedOrbTouchActionButton,
  type RedOrbButtonRect,
} from '../render/redBossOrb';
import {
  BOSS_CHEST_FALLBACK_ORBS,
  RelicChestModal,
  drawBossChest,
} from '../render/relicChestModal';
import {
  drawFestiveLightsGarland,
  drawFestiveSnowfall,
  drawSantaHat,
  drawSnowCapStrip,
  drawSnowflakeGlyph,
} from '../render/christmasTheme';
import { EndScreenController } from '../render/endScreen';
import { renderLevelMap } from '../render/mapRenderer';
import { PauseMenuController } from '../render/pauseMenu';
import type { SettingsChange } from '../render/settingsPanel';
import {
  TitleMenuController,
  type TitleLeaderboardState,
  type TitleUserStatus,
} from '../render/titleMenu';
import {
  checkpointVerifiedArena,
  clearCachedProfile,
  fetchLeaderboard,
  fetchSession,
  logoutAccount,
  readCachedProfile,
  startVerifiedRun,
  submitBestScore,
  writeCachedProfile,
  type RunTelemetryPayload,
} from '../services/accountApi';
import {
  ARENA_AUTO_REVIVE_HP_RATIO,
  BETWEEN_ARENA_HEAL_RATIO,
  DETONATION_BASE_DAMAGE,
  ENERGY_PICKUP_AMOUNT,
  HEART_HEAL_AMOUNT,
  PARRY_BASE_DAMAGE,
  REVIVE_DURATION_SEC,
  REVIVE_HP_RATIO,
  REVIVE_RADIUS_PX,
  VAPOR_BASE_DAMAGE,
  getArenaClearOrbBonus,
  getArenaClearScoreBonus,
  getCoopOrbShareValue,
  getHazardDamage,
  getOrbPickupValue,
  rollEnemyOrbDropCount,
} from '../systems/economy';
import { getArenaEnemyLevelRange, rollEnemyLevelForArena } from '../systems/scaling';
import {
  clampVolume,
  loadGameSettings,
  saveGameSettings,
  type GameSettings,
} from '../systems/settings';
import {
  ACID_MAGIC,
  CRYO_MAGIC,
  MAGMA_MAGIC,
  VOLTAIC_MAGIC,
  getElementalMagicConfig,
  resolveActiveMagicElement,
} from '../systems/magic';
import {
  CHARACTER_CATALOG,
  DEFAULT_CHARACTER_ID,
  ULTIMATE_CHARGE_RULES,
  getCharacterMeta,
  isCharacterId,
  type CharacterId,
} from '../systems/characters';
import {
  ELEMENT_CATALOG,
  PlayerBuild,
  RARITY_CATALOG,
  RELIC_CATALOG,
  RELIC_ORDER,
  type ChestRewardTier,
  type ComputedStats,
  type RelicId,
} from '../systems/stats';
import { SnapshotInterpolator } from '../net/interpolation';
import { CoopPeerTransport } from '../net/peerTransport';
import {
  MAX_COOP_PLAYERS,
  encodeActionMask,
  type LobbyPlayerInfo,
  type NetBlackHoleSnapshot,
  type NetEnemySnapshot,
  type NetEventPayload,
  type NetMessage,
  type NetPickupSnapshot,
  type NetPlayerSnapshot,
  type NetProjectileSnapshot,
  type NetShadowCloneSnapshot,
  type NetTurretSnapshot,
} from '../net/protocol';
import { getCoopPlayerPalette, renderPlayerSprite } from '../render/playerSprite';
import { CharacterSelectController } from '../render/characterSelect';
import {
  drawBlackHole,
  drawClassEmblem,
  drawEngineerTurret,
} from '../render/classEntities';
import {
  drawElementIcon,
  drawGoopPortrait,
  drawHeartIcon,
  drawManaDropIcon,
  drawOrbCoinIcon,
  drawWeaponIcon,
} from '../render/rpgIcons';
import type { AuthModalController } from '../ui/authModal';
import { readRoomCodeFromUrl, type CoopLobbyModalController } from '../ui/coopLobbyModal';
import type { TouchAction, TouchControlsController } from '../ui/touchControls';
import {
  applyBuildSnapshot,
  applyPlayerSnapshotToEntity,
  applyRemoteInputFrame,
  applyShopCommandOnBuild,
  createRemoteInput,
  detectShopCommand,
  getCoopSpawnPositions,
  renderOffscreenAllyArrows,
  renderSquadHud,
  sanitizeDisplayName,
  serializeBuild,
  toLobbyPlayerInfo,
  type AllyPointerTarget,
  type CoopPlayerSlot,
  type SquadHudEntry,
} from './coopHelpers';

interface HitEnemyOptions {
  baseDamage: number;
  kind: 'melee' | 'ranged' | 'dash' | 'parry';
  weapon?: MeleeWeapon;
  isWhipSweetspot?: boolean;
  isComboFinisher?: boolean;
  knockX: number;
  knockY: number;
  isHeavy?: boolean;
  elementOverride?: ElementType;
  actor?: Player;
  actorBuild?: PlayerBuild;
  fromSecondaryProc?: boolean;
}

interface ShadowCloneState {
  ownerId: string;
  x: number;
  y: number;
  w: number;
  h: number;
  facing: 1 | -1;
  aimAngle: number;
  activeWeapon: MeleeWeapon;
  comboStep: 0 | 1 | 2 | 3;
  attackVisualTimer: number;
  life: number;
  maxLife: number;
  damageScale: number;
  mirrorSide?: -1 | 1;
}

interface BlackHoleZone {
  id: number;
  ownerId: string;
  x: number;
  y: number;
  radius: number;
  pullRadius: number;
  damageRadius: number;
  pullStrength: number;
  bossPullMult: number;
  tickTimer: number;
  tickInterval: number;
  tickDamage: number;
  collapseDamage: number;
  life: number;
  maxLife: number;
}

interface EngineerTurret {
  id: number;
  ownerId: string;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  aimAngle: number;
  fireTimer: number;
  fireInterval: number;
  range: number;
  baseDamage: number;
  projectileSpeed: number;
  life: number;
  maxLife: number;
  invulnTimer: number;
  hurtFlashTimer: number;
  muzzleFlashTimer: number;
  overcharged?: boolean;
}

export class Game {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly width: number;
  private readonly height: number;
  private readonly input = new InputManager();
  private readonly sound = new SoundEngine();
  private readonly music = new ProceduralMusicEngine();
  private readonly particles = new ParticleSystem();
  private readonly camera: Camera;
  private readonly build = new PlayerBuild();
  private readonly buildMenu = new BuildMenuController();
  private readonly titleMenu = new TitleMenuController();
  private readonly characterSelect = new CharacterSelectController();
  private readonly pauseMenu = new PauseMenuController();
  private readonly endScreen = new EndScreenController();
  private readonly authModal: AuthModalController | null;
  private readonly touchControls: TouchControlsController | null;
  private readonly coopModal: CoopLobbyModalController | null;
  private readonly coopTransport = new CoopPeerTransport();
  private readonly interpolator = new SnapshotInterpolator();
  private settings: GameSettings = loadGameSettings();

  private coopRole: CoopRole = 'solo';
  private coopRoomCode: string | null = null;
  private coopLocalPlayerId = 'local';
  private coopSlots: CoopPlayerSlot[] = [];
  private coopLobbyPlayers: LobbyPlayerInfo[] = [];
  private coopStarted = false;
  private coopLocalPaused = false;
  private coopPortalCountdown = 0;
  private coopShopTimer = 0;
  private coopSnapshotAccum = 0;
  private coopSnapshotTick = 0;
  private coopInputAccum = 0;
  private coopInputSeq = 0;
  private clientLocalReady = false;
  private clientShopReadyIds: string[] = [];
  private clientPortalCountdown = 0;
  private clientShopTimerSec = 0;
  private clientWaveTotal = 1;
  private clientEnemyCache = new Map<number, Enemy>();
  private clientPlayerCache = new Map<string, Player>();
  private pendingUrlRoomCode: string | null = null;

  private readonly onFirstCanvasTouch = (): void => {
    this.sound.unlock();
    this.music.unlock();
  };

  private readonly onFirstUserGesture = (): void => {
    this.sound.unlock();
    this.music.unlock();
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
  private verifiedRunToken: string | null = null;
  private verifiedRunSessionSeq = 0;
  private verifiedRunPromise: Promise<void> | null = null;
  private verifiedCheckpointPromise: Promise<void> | null = null;
  private arenaEnemiesKilled = 0;
  private arenaBossesKilled = 0;
  private arenaOrbsCollected = 0;
  private arenaMaxCombo = 0;
  private arenaStartedAtMs = Date.now();

  private mode: GameMode = 'title';
  private selectedCharacterId: CharacterId = DEFAULT_CHARACTER_ID;
  private charSelectKeyQueue: string[] = [];
  private arenaNumber = 1;
  private runSeed = 0;
  private level!: ParsedLevel;
  private player!: Player;
  private enemies: Enemy[] = [];
  private pickups: Pickup[] = [];
  private projectiles: Projectile[] = [];
  private groundZones: GroundHazardZone[] = [];
  private lightningBeams: LightningBeamEffect[] = [];
  private flameStreams: FlameStreamEffect[] = [];
  private shadowClones: ShadowCloneState[] = [];
  private blackHoles: BlackHoleZone[] = [];
  private turrets: EngineerTurret[] = [];
  private clientShadowClones: NetShadowCloneSnapshot[] = [];
  private clientBlackHoles: NetBlackHoleSnapshot[] = [];
  private clientTurrets: NetTurretSnapshot[] = [];
  private turretProjectileOwners = new Map<number, string>();
  private acidPoolScaleByProj = new Map<number, number>();
  private parriedProjectileIds = new Set<number>();

  private nextEntityId = 1;
  private score = 0;
  private comboCount = 0;
  private comboTimer = 0;
  private hitstopTimer = 0;
  private hurtVignetteTimer = 0;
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
  private bossChest: {
    x: number;
    y: number;
    opened: boolean;
    claimedIds: Set<string>;
    tier: ChestRewardTier;
  } | null = null;
  private readonly relicChestModal = new RelicChestModal();
  private chestKeyQueue: string[] = [];
  private chestHintCooldown = 0;
  private clientBossChest: {
    x: number;
    y: number;
    claimedIds: string[];
    tier?: ChestRewardTier;
  } | null = null;
  private redBossOrb: { x: number; y: number; activated: boolean } | null = null;
  private redOrbBossTriggered = false;
  private redOrbBossDefeated = false;
  private clientRedBossOrb: { x: number; y: number; activated: boolean } | null = null;
  private redOrbTouchButtonRect: RedOrbButtonRect | null = null;

  // Raw keyboard event queues routed exclusively while mode === 'upgrade', 'title', or 'paused'
  private upgradeKeyQueue: string[] = [];
  private titleKeyQueue: string[] = [];
  private pauseKeyQueue: string[] = [];

  private readonly onUpgradeKeyDown = (e: KeyboardEvent): void => {
    if (this.authModal?.isOpen() || this.coopModal?.isOpen()) return;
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
    this.sound.unlock();
    this.music.unlock();
    if (this.relicChestModal.isOpen) {
      if (
        [
          'ArrowLeft',
          'ArrowRight',
          'KeyA',
          'KeyD',
          'Digit1',
          'Digit2',
          'Digit3',
          'Enter',
          'Space',
          'Tab',
        ].includes(e.code)
      ) {
        e.preventDefault();
      }
      if (!e.repeat) {
        this.chestKeyQueue.push(e.code);
      }
      return;
    }
    if (this.mode === 'character_select') {
      if (
        [
          'ArrowUp',
          'ArrowDown',
          'ArrowLeft',
          'ArrowRight',
          'KeyW',
          'KeyA',
          'KeyS',
          'KeyD',
          'Digit1',
          'Digit2',
          'Digit3',
          'Digit4',
          'Enter',
          'Space',
          'Escape',
        ].includes(e.code)
      ) {
        e.preventDefault();
      }
      if (!e.repeat) {
        this.charSelectKeyQueue.push(e.code);
      }
      return;
    }
    const pauseActive = this.mode === 'paused' || this.coopLocalPaused;
    if (this.mode !== 'upgrade' && this.mode !== 'title' && !pauseActive) return;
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
    if (pauseActive) {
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
    coopModal?: CoopLobbyModalController,
  ) {
    this.canvas = canvas;
    this.authModal = authModal ?? null;
    this.touchControls = touchControls ?? null;
    this.coopModal = coopModal ?? null;
    this.pendingUrlRoomCode = readRoomCodeFromUrl();
    this.sound.setVolume(this.settings.volume);
    this.music.setVolume(this.sound.getVolume());
    this.music.setMuted(this.sound.muted);
    this.touchControls?.setDisplayMode(this.settings.touchControlsMode);
    this.titleMenu.setSettingsState(this.settings);
    this.pauseMenu.setSettingsState(this.settings);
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
          this.maybeOpenPendingRoomFromUrl();
        },
        onGuestContinue: () => {
          this.titleKeyQueue = [];
          this.input.consumeClick();
          this.input.consumeQueued();
          this.maybeOpenPendingRoomFromUrl();
        },
      });
    }

    if (this.coopModal) {
      this.coopModal.setCallbacks({
        onCreateRoom: (nickname) => this.handleCoopCreateRoom(nickname),
        onJoinRoom: (roomCode, nickname) => this.handleCoopJoinRoom(roomCode, nickname),
        onToggleReady: () => this.handleCoopToggleReady(),
        onSelectCharacter: (characterId) => this.handleCoopSelectCharacter(characterId),
        onStartMatch: () => this.handleCoopStartMatch(),
        onLeaveRoom: () => this.leaveCoopRoom(true),
        onClose: () => {
          if (this.coopRole !== 'solo' && !this.coopStarted) {
            this.leaveCoopRoom(false);
          }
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
    window.addEventListener('pointerdown', this.onFirstUserGesture, {
      once: true,
      passive: true,
    });
    this.touchControls?.attach({
      setTouchMode: (enabled) => this.input.setTouchMode(enabled),
      setVirtualMove: (x, y) => this.input.setVirtualMove(x, y),
      pressVirtualAction: (action: TouchAction) => {
        this.input.pressVirtualAction(action === 'swapWeapon' ? 'switchWeapon' : action);
      },
      setVirtualActionHeld: (action: TouchAction, held: boolean) => {
        this.input.setVirtualActionHeld(action === 'swapWeapon' ? 'switchWeapon' : action, held);
      },
      onFirstGesture: () => {
        this.sound.unlock();
        this.music.unlock();
      },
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
    window.removeEventListener('pointerdown', this.onFirstUserGesture);
    this.canvas.removeEventListener('touchstart', this.onFirstCanvasTouch);
    this.music.stop();
    this.touchControls?.detach();
    this.leaveCoopRoom(false);
    this.canvas.style.cursor = 'default';
    this.input.detach();
  }

  private getDefaultCoopName(): string {
    return this.userStatus.username?.trim() || 'Jugador';
  }

  private maybeOpenPendingRoomFromUrl(): void {
    if (!this.pendingUrlRoomCode || !this.coopModal || this.mode !== 'title') return;
    if (this.authModal?.isOpen()) return;
    const code = this.pendingUrlRoomCode;
    this.pendingUrlRoomCode = null;
    this.coopModal.open(this.getDefaultCoopName(), code);
  }

  private getActivePlayerCount(): number {
    if (this.coopRole === 'host') {
      const connected = this.coopSlots.filter((s) => s.connected).length;
      return Math.max(1, Math.min(MAX_COOP_PLAYERS, connected));
    }
    if (this.coopRole === 'client') {
      const connected = this.coopLobbyPlayers.filter((p) => p.connected).length;
      return Math.max(1, Math.min(MAX_COOP_PLAYERS, connected));
    }
    return 1;
  }

  private getLocalDisplayName(): string | undefined {
    if (this.coopRole !== 'solo') {
      const localSlot = this.coopSlots.find((s) => s.id === this.coopLocalPlayerId);
      if (localSlot) return localSlot.name;
      const lobbyInfo = this.coopLobbyPlayers.find((p) => p.id === this.coopLocalPlayerId);
      if (lobbyInfo) return lobbyInfo.name;
    }
    return this.userStatus.username?.trim() || undefined;
  }

  private getLocalSlotIndex(): 0 | 1 | 2 | 3 {
    if (this.coopRole !== 'solo') {
      const localSlot = this.coopSlots.find((s) => s.id === this.coopLocalPlayerId);
      if (localSlot) return localSlot.slotIndex;
      const lobbyInfo = this.coopLobbyPlayers.find((p) => p.id === this.coopLocalPlayerId);
      if (lobbyInfo) return lobbyInfo.slotIndex;
    }
    return 0;
  }

  private broadcastNetEvent(event: NetEventPayload): void {
    if (this.coopRole === 'host') {
      this.coopTransport.broadcast({ type: 'net_event', event });
    }
  }

  private leaveCoopRoom(returnToTitle: boolean): void {
    if (this.coopRole === 'host') {
      this.coopTransport.broadcast({
        type: 'player_left',
        playerId: this.coopLocalPlayerId,
        reason: 'El anfitrión cerró la sala.',
      });
    }
    this.coopTransport.destroy();
    this.interpolator.reset();
    this.coopRole = 'solo';
    this.coopRoomCode = null;
    this.coopLocalPlayerId = 'local';
    this.coopSlots = [];
    this.coopLobbyPlayers = [];
    this.coopStarted = false;
    this.coopLocalPaused = false;
    this.coopPortalCountdown = 0;
    this.coopShopTimer = 0;
    this.coopSnapshotAccum = 0;
    this.coopInputAccum = 0;
    this.clientLocalReady = false;
    this.clientShopReadyIds = [];
    this.clientPortalCountdown = 0;
    this.clientShopTimerSec = 0;
    this.clientEnemyCache.clear();
    this.clientPlayerCache.clear();
    this.shadowClones = [];
    this.blackHoles = [];
    this.turrets = [];
    this.clientShadowClones = [];
    this.clientBlackHoles = [];
    this.clientTurrets = [];
    this.turretProjectileOwners.clear();
    this.acidPoolScaleByProj.clear();
    this.bossChest = null;
    this.relicChestModal.close();
    this.chestKeyQueue = [];
    this.chestHintCooldown = 0;
    this.clientBossChest = null;
    this.redBossOrb = null;
    this.redOrbBossTriggered = false;
    this.redOrbBossDefeated = false;
    this.clientRedBossOrb = null;
    this.redOrbTouchButtonRect = null;
    if (this.coopModal?.isOpen()) {
      this.coopModal.showEntry();
    }
    if (returnToTitle) {
      this.coopModal?.close();
      this.pauseMenu.reset();
      this.pauseKeyQueue = [];
      this.titleMenu.reset();
      this.titleKeyQueue = [];
      this.canvas.style.cursor = 'default';
      this.loadArena(1, true);
      this.mode = 'title';
    }
  }

  private syncCoopLobbyModal(): void {
    if (!this.coopModal || !this.coopRoomCode) return;
    const players =
      this.coopRole === 'host'
        ? this.coopSlots.map(toLobbyPlayerInfo)
        : this.coopLobbyPlayers;
    const connected = players.filter((p) => p.connected);
    const allGuestsReady = connected.every((p) => p.isHost || p.ready);
    const localCharacterId =
      this.coopRole === 'host'
        ? (this.coopSlots[0]?.characterId ?? this.selectedCharacterId)
        : (this.coopLobbyPlayers.find((p) => p.id === this.coopLocalPlayerId)?.characterId ??
            this.selectedCharacterId);
    this.coopModal.showRoom({
      roomCode: this.coopRoomCode,
      isHost: this.coopRole === 'host',
      localPlayerId: this.coopLocalPlayerId,
      localCharacterId,
      players,
      canStart: this.coopRole === 'host' && connected.length >= 1 && allGuestsReady,
    });
  }

  private broadcastLobbyState(): void {
    if (this.coopRole !== 'host' || !this.coopRoomCode) return;
    const players = this.coopSlots.map(toLobbyPlayerInfo);
    this.coopLobbyPlayers = players;
    this.coopTransport.broadcast({
      type: 'lobby_state',
      roomCode: this.coopRoomCode,
      hostId: this.coopLocalPlayerId,
      started: this.coopStarted,
      players,
    });
    this.syncCoopLobbyModal();
  }

  private handleCoopCreateRoom(nickname: string): void {
    this.leaveCoopRoom(false);
    this.coopRole = 'host';
    this.coopModal?.setError('');
    this.coopModal?.setLoading(true, 'Creando sala P2P...');

    this.coopTransport.hostRoom({
      onHostReady: (roomCode, peerId) => {
        this.coopRoomCode = roomCode;
        this.coopLocalPlayerId = peerId;
        const hostPalette = getCoopPlayerPalette(0);
        const hostSlot: CoopPlayerSlot = {
          id: peerId,
          slotIndex: 0,
          name: sanitizeDisplayName(nickname, 0),
          nameColor: hostPalette.nameColor,
          isHost: true,
          connected: true,
          ready: true,
          characterId: this.selectedCharacterId,
          player: this.player,
          build: this.build,
          input: this.input,
          lifeState: 'alive',
          reviveProgress: 0,
          lastInputSeq: 0,
          pendingChestChoices: null,
          chestClaimed: false,
        };
        this.coopSlots = [hostSlot];
        this.coopLobbyPlayers = [toLobbyPlayerInfo(hostSlot)];
        this.coopModal?.setLoading(false, 'Sala creada. Comparte el ID con hasta 3 amigos.');
        this.syncCoopLobbyModal();
      },
      onGuestDisconnected: (peerId) => this.handleHostGuestDisconnected(peerId),
      onMessage: (fromPeerId, msg) => this.handleHostMessage(fromPeerId, msg),
      onError: (message) => {
        this.coopModal?.setLoading(false);
        this.coopModal?.setError(message);
        if (!this.coopStarted) {
          this.leaveCoopRoom(false);
        }
      },
    });
  }

  private handleCoopJoinRoom(roomCode: string, nickname: string): void {
    this.leaveCoopRoom(false);
    this.coopRole = 'client';
    const cleanName = sanitizeDisplayName(nickname, 1);
    this.coopModal?.setError('');
    this.coopModal?.setLoading(true, `Conectando a sala ${roomCode}...`);

    this.coopTransport.joinRoom(roomCode, {
      onConnectedToHost: (_hostPeerId, myPeerId) => {
        this.coopLocalPlayerId = myPeerId;
        this.coopTransport.sendToHost({
          type: 'join_request',
          name: cleanName,
        });
      },
      onMessage: (_fromPeerId, msg) => this.handleClientMessage(msg),
      onDisconnectedFromHost: (reason) => {
        const wasPlaying = this.coopStarted;
        this.leaveCoopRoom(wasPlaying);
        if (wasPlaying) {
          this.coopModal?.open(this.getDefaultCoopName());
        }
        this.coopModal?.setLoading(false);
        this.coopModal?.setError(reason);
      },
      onError: (message) => {
        this.coopModal?.setLoading(false);
        this.coopModal?.setError(message);
        if (!this.coopStarted) {
          this.leaveCoopRoom(false);
        }
      },
    });
  }

  private handleCoopToggleReady(): void {
    if (this.coopRole !== 'client') return;
    const me = this.coopLobbyPlayers.find((p) => p.id === this.coopLocalPlayerId);
    const nextReady = !(me?.ready ?? false);
    this.coopTransport.sendToHost({ type: 'lobby_ready', ready: nextReady });
  }

  private handleCoopSelectCharacter(characterId: CharacterId): void {
    if (!isCharacterId(characterId)) return;
    this.selectedCharacterId = characterId;
    if (this.coopRole === 'host') {
      const hostSlot = this.coopSlots[0];
      if (hostSlot) {
        hostSlot.characterId = characterId;
        hostSlot.player.characterId = characterId;
        this.broadcastLobbyState();
      }
    } else if (this.coopRole === 'client') {
      this.coopTransport.sendToHost({ type: 'lobby_character', characterId });
    }
  }

  private handleCoopStartMatch(): void {
    if (this.coopRole !== 'host' || this.coopSlots.length === 0) return;
    this.coopStarted = true;
    this.coopLocalPaused = false;
    this.coopPortalCountdown = 0;
    this.coopShopTimer = 0;
    this.loadArena(1, true);
    const players = this.coopSlots.map(toLobbyPlayerInfo);
    this.coopLobbyPlayers = players;
    this.coopTransport.broadcast({
      type: 'start_run',
      runSeed: this.runSeed,
      arenaNumber: 1,
      players,
    });
    this.coopModal?.close();
    this.titleMenu.reset();
    this.titleKeyQueue = [];
    this.canvas.style.cursor = 'default';
    this.mode = 'playing';
  }

  private handleHostGuestDisconnected(peerId: string): void {
    if (this.coopRole !== 'host') return;
    const idx = this.coopSlots.findIndex((s) => s.id === peerId);
    if (idx <= 0) return;
    const slot = this.coopSlots[idx];
    if (!this.coopStarted) {
      this.coopSlots.splice(idx, 1);
      // Re-index slots cleanly in lobby
      this.coopSlots.forEach((s, i) => {
        const slotIdx = Math.min(3, i) as 0 | 1 | 2 | 3;
        s.slotIndex = slotIdx;
        s.nameColor = getCoopPlayerPalette(slotIdx).nameColor;
      });
      this.broadcastLobbyState();
      return;
    }

    slot.connected = false;
    slot.ready = true;
    slot.lifeState = 'downed';
    slot.player.hp = 0;
    this.coopTransport.broadcast({
      type: 'player_left',
      playerId: peerId,
      reason: `${slot.name} salió de la partida`,
    });
    this.waveBannerText = `${slot.name} se desconectó`;
    this.waveBannerTimer = 2.2;
    this.broadcastNetEvent({ kind: 'banner', text: this.waveBannerText, duration: 2.2 });

    if (this.mode === 'playing') {
      this.updateBossChestOpenedState();
      const anyAlive = this.coopSlots.some((s) => s.connected && s.lifeState === 'alive');
      if (!anyAlive) {
        this.enterEndState('gameover');
      }
    } else if (this.mode === 'upgrade') {
      this.checkCoopShopAdvance();
    }
  }

  private handleHostMessage(fromPeerId: string, msg: NetMessage): void {
    if (this.coopRole !== 'host') return;

    if (msg.type === 'join_request') {
      if (this.coopStarted) {
        this.coopTransport.sendTo(fromPeerId, {
          type: 'join_rejected',
          reason: 'in_progress',
          message: 'La partida ya está en curso.',
        });
        this.coopTransport.disconnectPeer(fromPeerId);
        return;
      }
      if (this.coopSlots.length >= MAX_COOP_PLAYERS) {
        this.coopTransport.sendTo(fromPeerId, {
          type: 'join_rejected',
          reason: 'room_full',
          message: 'La sala está llena (4/4).',
        });
        this.coopTransport.disconnectPeer(fromPeerId);
        return;
      }
      const existing = this.coopSlots.find((s) => s.id === fromPeerId);
      if (existing) return;

      const slotIndex = Math.min(3, this.coopSlots.length) as 0 | 1 | 2 | 3;
      const palette = getCoopPlayerPalette(slotIndex);
      const guestSlot: CoopPlayerSlot = {
        id: fromPeerId,
        slotIndex,
        name: sanitizeDisplayName(msg.name, slotIndex),
        nameColor: palette.nameColor,
        isHost: false,
        connected: true,
        ready: false,
        characterId: DEFAULT_CHARACTER_ID,
        player: new Player(this.level.playerSpawn.x, this.level.playerSpawn.y),
        build: new PlayerBuild(),
        input: createRemoteInput(),
        lifeState: 'alive',
        reviveProgress: 0,
        lastInputSeq: 0,
        pendingChestChoices: null,
        chestClaimed: false,
      };
      this.coopSlots.push(guestSlot);
      const lobby = this.coopSlots.map(toLobbyPlayerInfo);
      this.coopTransport.sendTo(fromPeerId, {
        type: 'join_accepted',
        playerId: fromPeerId,
        slotIndex,
        roomCode: this.coopRoomCode ?? '',
        lobby,
      });
      this.broadcastLobbyState();
      return;
    }

    const slot = this.coopSlots.find((s) => s.id === fromPeerId && s.connected);
    if (!slot) return;

    if (msg.type === 'lobby_ready' && !this.coopStarted) {
      slot.ready = Boolean(msg.ready);
      this.broadcastLobbyState();
      return;
    }

    if (msg.type === 'lobby_character' && !this.coopStarted) {
      if (isCharacterId(msg.characterId)) {
        slot.characterId = msg.characterId;
        slot.player.characterId = msg.characterId;
        this.broadcastLobbyState();
      }
      return;
    }

    if (msg.type === 'input_frame' && this.coopStarted) {
      if (msg.seq > slot.lastInputSeq) {
        slot.lastInputSeq = msg.seq;
        applyRemoteInputFrame(slot.input, msg.moveX, msg.moveY, msg.aimAngle, msg.actions);
      }
      return;
    }

    if (msg.type === 'shop_command' && this.mode === 'upgrade') {
      if (msg.payload.command === 'set_ready') {
        slot.ready = msg.payload.ready;
        this.checkCoopShopAdvance();
        return;
      }
      const res = applyShopCommandOnBuild(slot.build, msg.payload);
      if (res.changed) {
        slot.player.syncStats(slot.build.getStats(this.comboCount), res.hpDelta);
      }
      this.coopTransport.sendTo(fromPeerId, {
        type: 'shop_state',
        build: serializeBuild(slot.build),
      });
      return;
    }

    if (msg.type === 'chest_claim' && this.mode === 'playing') {
      if (!this.bossChest || !slot.pendingChestChoices || slot.chestClaimed) return;
      const relicId = msg.relicId;
      if (relicId === null) {
        if (slot.pendingChestChoices.length !== 0) return;
      } else if (!slot.pendingChestChoices.includes(relicId as RelicId)) {
        return;
      }
      this.applyLocalRelicClaim(relicId as RelicId | null, slot.player, slot.build);
      slot.chestClaimed = true;
      slot.pendingChestChoices = null;
      this.bossChest.claimedIds.add(slot.id);
      this.updateBossChestOpenedState();
      this.coopTransport.sendTo(fromPeerId, {
        type: 'shop_state',
        build: serializeBuild(slot.build),
      });
      this.broadcastWorldSnapshot();
      return;
    }

    if (msg.type === 'activate_red_orb' && this.mode === 'playing') {
      if (!this.redBossOrb || this.redBossOrb.activated) return;
      if (slot.lifeState !== 'alive') return;
      const dist = Math.hypot(
        slot.player.centerX - this.redBossOrb.x,
        slot.player.centerY - this.redBossOrb.y,
      );
      if (dist <= 110) {
        this.activateRedBossOrb(slot);
      }
    }
  }

  private handleClientMessage(msg: NetMessage): void {
    if (this.coopRole !== 'client') return;

    switch (msg.type) {
      case 'join_accepted':
        this.coopLocalPlayerId = msg.playerId;
        this.coopRoomCode = msg.roomCode;
        this.coopLobbyPlayers = msg.lobby;
        this.coopModal?.setLoading(false, 'Conectado. Marca Listo para comenzar.');
        this.syncCoopLobbyModal();
        break;

      case 'join_rejected':
        this.coopModal?.setLoading(false);
        this.coopModal?.setError(msg.message);
        this.leaveCoopRoom(false);
        break;

      case 'lobby_state':
        this.coopRoomCode = msg.roomCode;
        this.coopLobbyPlayers = msg.players;
        if (!this.coopStarted) {
          this.syncCoopLobbyModal();
        }
        break;

      case 'start_run':
        this.coopStarted = true;
        this.coopLocalPaused = false;
        this.coopLobbyPlayers = msg.players;
        this.runSeed = msg.runSeed;
        this.clientLocalReady = false;
        this.clientShopReadyIds = [];
        this.interpolator.reset();
        this.loadArenaFromSeedForClient(msg.arenaNumber, msg.runSeed, true);
        this.coopModal?.close();
        this.titleMenu.reset();
        this.titleKeyQueue = [];
        this.canvas.style.cursor = 'default';
        this.mode = 'playing';
        break;

      case 'arena_change':
        this.runSeed = msg.runSeed;
        this.clientLocalReady = false;
        this.clientShopReadyIds = [];
        this.interpolator.reset();
        this.loadArenaFromSeedForClient(msg.arenaNumber, msg.runSeed, false);
        this.mode = 'playing';
        break;

      case 'restart_run':
        this.runSeed = msg.runSeed;
        this.clientLocalReady = false;
        this.clientShopReadyIds = [];
        this.interpolator.reset();
        this.loadArenaFromSeedForClient(1, msg.runSeed, true);
        this.mode = 'playing';
        break;

      case 'world_snapshot': {
        const prevMode = this.mode;
        this.interpolator.push(msg);
        this.arenaNumber = msg.arenaNumber;
        this.waveIndex = msg.waveIndex;
        this.clientWaveTotal = msg.waveTotal;
        this.arenaCleared = msg.arenaCleared;
        this.score = msg.score;
        this.clientPortalCountdown = msg.portalCountdown;
        this.clientShopReadyIds = msg.shopReadyIds;
        this.clientShopTimerSec = msg.shopTimerSec;
        this.clientLocalReady = msg.shopReadyIds.includes(this.coopLocalPlayerId);
        this.clientBossChest = msg.bossChest ?? null;
        this.clientRedBossOrb = msg.redBossOrb ?? null;
        this.clientBlackHoles = msg.blackHoles ?? [];
        this.clientTurrets = msg.turrets ?? [];
        this.clientShadowClones = msg.shadowClones ?? [];
        if (msg.mode !== prevMode) {
          if (msg.mode !== 'playing') {
            this.relicChestModal.close();
            this.chestKeyQueue = [];
          }
          if (msg.mode === 'gameover' || msg.mode === 'victory') {
            this.endScreen.reset();
            this.coopLocalPaused = false;
          } else if (msg.mode === 'upgrade') {
            this.coopLocalPaused = false;
            this.upgradeKeyQueue = [];
          }
          this.mode = msg.mode;
        }
        break;
      }

      case 'chest_offer': {
        const validSet = new Set<RelicId>(RELIC_ORDER);
        const validChoices = msg.fallback
          ? []
          : msg.choices.filter((id): id is RelicId => validSet.has(id as RelicId));
        this.openLocalChestModal(validChoices, msg.tier);
        break;
      }

      case 'shop_state':
        applyBuildSnapshot(this.build, msg.build);
        break;

      case 'net_event':
        this.applyClientNetEvent(msg.event);
        break;

      case 'player_left':
        this.waveBannerText = msg.reason;
        this.waveBannerTimer = 2.2;
        break;

      case 'return_to_lobby':
        this.coopStarted = false;
        this.mode = 'title';
        this.syncCoopLobbyModal();
        break;
    }
  }

  private loadArenaFromSeedForClient(
    arenaNumber: number,
    runSeed: number,
    resetBuild: boolean,
  ): void {
    const safeArena = Math.max(1, Math.floor(arenaNumber));
    this.arenaNumber = safeArena;
    this.runSeed = runSeed;
    if (resetBuild) {
      this.build.reset();
      this.buildMenu.reset();
      this.score = 0;
    }
    const playerCount = this.getActivePlayerCount();
    const arenaSeed = deriveArenaSeed(runSeed, safeArena);
    const waves = generateEndlessWaves(
      safeArena,
      createSeededRng((arenaSeed ^ 0x9e3779b9) >>> 0),
      playerCount,
    );
    this.level = generateProceduralLevel(safeArena, arenaSeed, waves);
    const range = getArenaEnemyLevelRange(safeArena, playerCount);
    this.level.enemyLevelRange = range;
    this.clientWaveTotal = waves.length;
    this.clientEnemyCache.clear();
    this.clientPlayerCache.clear();
    this.shadowClones = [];
    this.blackHoles = [];
    this.turrets = [];
    this.clientShadowClones = [];
    this.clientBlackHoles = [];
    this.clientTurrets = [];
    this.turretProjectileOwners.clear();
    this.acidPoolScaleByProj.clear();
    this.bossChest = null;
    this.relicChestModal.close();
    this.chestKeyQueue = [];
    this.chestHintCooldown = 0;
    this.clientBossChest = null;
    this.redBossOrb = null;
    this.redOrbBossTriggered = false;
    this.redOrbBossDefeated = false;
    this.clientRedBossOrb = null;
    this.redOrbTouchButtonRect = null;
    this.groundZones = [];
    this.lightningBeams = [];
    this.flameStreams = [];
    this.particles.clear();
    this.player = new Player(this.level.playerSpawn.x, this.level.playerSpawn.y);
    this.waveBannerText = `ARENA ${safeArena} · ${this.level.name.toUpperCase()} (NV. ${range.min}–${range.max})`;
    this.waveBannerTimer = 2.6;
    this.camera.snapTo(
      this.player.centerX,
      this.player.centerY,
      this.level.width * this.level.tileSize,
      this.level.height * this.level.tileSize,
    );
  }

  private applyClientNetEvent(ev: NetEventPayload): void {
    switch (ev.kind) {
      case 'sfx':
        if (ev.sound === 'slash') this.sound.playSlash(2);
        else if (ev.sound === 'whip') this.sound.playWhip();
        else if (ev.sound === 'shoot') this.sound.playShoot();
        else if (ev.sound === 'dash') this.sound.playDash();
        else if (ev.sound === 'bounce') this.sound.playBounce();
        else if (ev.sound === 'switch') this.sound.playWeaponSwitch();
        else if (ev.sound === 'enemy_hit') this.sound.playEnemyHit();
        else if (ev.sound === 'enemy_defeat') this.sound.playEnemyDefeat();
        else if (ev.sound === 'player_hurt') this.sound.playPlayerHurt();
        else if (ev.sound === 'level_clear') this.sound.playLevelClear();
        else if (ev.sound === 'checkpoint') this.sound.playCheckpoint();
        else if (ev.sound === 'magic_acid') this.sound.playMagicAcid();
        else if (ev.sound === 'magic_magma') this.sound.playMagicMagma();
        else if (ev.sound === 'magic_cryo') this.sound.playMagicCryo();
        else if (ev.sound === 'magic_voltaic') this.sound.playMagicVoltaic();
        else if (ev.sound === 'hammer_hit') this.sound.playHammerHit();
        else if (ev.sound === 'hammer_slam') this.sound.playHammerSlam();
        else if (ev.sound === 'boomerang_throw') this.sound.playBoomerangThrow();
        else if (ev.sound === 'shield_block') this.sound.playShieldBlock();
        else if (ev.sound === 'boss_summon') this.sound.playBossSummon();
        else if (ev.sound === 'shadow_clone') this.sound.playShadowClone();
        else if (ev.sound === 'black_hole') this.sound.playBlackHole();
        else if (ev.sound === 'orc_roar') this.sound.playOrcRoar();
        else if (ev.sound === 'turret_deploy') this.sound.playTurretDeploy();
        else if (ev.sound === 'ultimate_ready') this.sound.playUltimateReady();
        else if (ev.sound === 'ultimate_cast_ninja') this.sound.playUltimateCast('ninja');
        else if (ev.sound === 'ultimate_cast_mage') this.sound.playUltimateCast('mage');
        else if (ev.sound === 'ultimate_cast_orc') this.sound.playUltimateCast('orc');
        else if (ev.sound === 'ultimate_cast_engineer') this.sound.playUltimateCast('engineer');
        else if (ev.sound === 'ultimate_cast') this.sound.playUltimateCast(this.player.characterId);
        else if (ev.sound === 'pickup' && ev.pickupKind) this.sound.playPickup(ev.pickupKind);
        break;
      case 'slash':
        this.particles.addSlash({
          x: ev.x,
          y: ev.y,
          radius: ev.radius,
          angle: ev.angle,
          arc: ev.arc,
          comboStep: ev.comboStep,
          color: ev.color,
          life: 0.16,
          maxLife: 0.16,
        });
        break;
      case 'whip':
        this.particles.addWhip({
          originX: ev.originX,
          originY: ev.originY,
          tipX: ev.tipX,
          tipY: ev.tipY,
          facing: ev.facing,
          color: ev.color,
          life: 0.18,
          maxLife: 0.18,
        });
        break;
      case 'ring':
        this.particles.addRing({
          x: ev.x,
          y: ev.y,
          maxRadius: ev.maxRadius,
          color: ev.color,
          life: ev.life,
          maxLife: ev.life,
        });
        break;
      case 'burst':
        this.particles.burst(ev.x, ev.y, ev.count, ev.color);
        break;
      case 'text':
        this.particles.addText(ev.x, ev.y, ev.text, ev.color, ev.scale ?? 1);
        break;
      case 'lightning':
        this.particles.addLightningArc({
          x1: ev.x1,
          y1: ev.y1,
          x2: ev.x2,
          y2: ev.y2,
          color: ev.color,
          life: 0.22,
          maxLife: 0.22,
        });
        break;
      case 'banner':
        this.waveBannerText = ev.text;
        this.waveBannerTimer = ev.duration;
        break;
      case 'shake':
        this.camera.shake(ev.intensity, ev.duration);
        break;
    }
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
      this.resetVerifiedSoloRun();
      this.runSeed = ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0) || 1;
    } else {
      this.resetArenaTelemetry();
    }

    const playerCount = this.getActivePlayerCount();
    const arenaSeed = deriveArenaSeed(this.runSeed, safeArena);
    const waves = generateEndlessWaves(
      safeArena,
      createSeededRng((arenaSeed ^ 0x9e3779b9) >>> 0),
      playerCount,
    );
    this.level = generateProceduralLevel(safeArena, arenaSeed, waves);
    const range = getArenaEnemyLevelRange(safeArena, playerCount);
    this.level.enemyLevelRange = range;
    const biomeId = this.level.biomeId ?? 1;

    const spawns = getCoopSpawnPositions(this.level.playerSpawn, playerCount);
    const prevUltimateCharge = this.player?.ultimateCharge ?? 0;
    this.player = new Player(spawns[0].x, spawns[0].y);
    this.player.characterId =
      this.coopRole === 'host'
        ? (this.coopSlots[0]?.characterId ?? this.selectedCharacterId)
        : this.selectedCharacterId;
    if (resetRun) {
      this.player.resetUltimateState();
    } else {
      this.player.ultimateCharge = prevUltimateCharge;
    }
    this.build.resetArenaTransientState();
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

    if (this.coopRole === 'host' && this.coopSlots.length > 0) {
      this.coopPortalCountdown = 0;
      this.coopShopTimer = 0;
      let spawnIdx = 0;
      for (const slot of this.coopSlots) {
        const sp = spawns[Math.min(spawns.length - 1, spawnIdx++)];
        if (slot.isHost) {
          slot.player = this.player;
          slot.build = this.build;
          slot.input = this.input;
          if (!resetRun && slot.lifeState === 'downed') {
            slot.player.hp = Math.max(1, Math.round(slot.player.maxHp * ARENA_AUTO_REVIVE_HP_RATIO));
          }
          slot.lifeState = 'alive';
          slot.reviveProgress = 0;
          slot.ready = false;
        } else {
          if (resetRun) {
            slot.build.reset();
          }
          const prevSlotHp = slot.player.hp;
          const prevSlotWeapon = slot.player.activeWeapon;
          const prevSlotUltCharge = slot.player.ultimateCharge;
          const wasDowned = slot.lifeState === 'downed';
          slot.player = new Player(sp.x, sp.y);
          slot.player.characterId = slot.characterId;
          if (resetRun) {
            slot.player.resetUltimateState();
          } else if (slot.connected) {
            slot.player.ultimateCharge = prevSlotUltCharge;
          }
          slot.build.resetArenaTransientState();
          const slotStats = slot.build.getStats(0);
          slot.player.syncStats(slotStats, 0);
          if (!resetRun && slot.connected) {
            if (wasDowned) {
              slot.player.hp = Math.max(
                1,
                Math.round(slot.player.maxHp * ARENA_AUTO_REVIVE_HP_RATIO),
              );
            } else {
              const heal = Math.round(slot.player.maxHp * BETWEEN_ARENA_HEAL_RATIO);
              slot.player.hp = Math.min(slot.player.maxHp, Math.max(1, prevSlotHp) + heal);
            }
            slot.player.activeWeapon = prevSlotWeapon;
          } else {
            slot.player.hp = slot.connected ? slot.player.maxHp : 0;
          }
          slot.player.energy = slot.player.maxEnergy;
          slot.lifeState = slot.connected ? 'alive' : 'downed';
          slot.reviveProgress = 0;
          slot.ready = !slot.connected;
        }
      }
    }

    this.enemies = this.level.enemies.map(
      (e) =>
        new Enemy(
          this.nextEntityId++,
          e.kind,
          e.x,
          e.y,
          biomeId,
          rollEnemyLevelForArena(safeArena, e.kind, Math.random, playerCount),
          playerCount,
        ),
    );
    this.pickups = this.level.pickups.map((p) => new Pickup(p.kind, p.x, p.y));
    this.projectiles = [];
    this.groundZones = [];
    this.lightningBeams = [];
    this.flameStreams = [];
    this.shadowClones = [];
    this.blackHoles = [];
    this.turrets = [];
    this.clientShadowClones = [];
    this.clientBlackHoles = [];
    this.clientTurrets = [];
    this.turretProjectileOwners.clear();
    this.acidPoolScaleByProj.clear();
    this.parriedProjectileIds.clear();
    this.particles.clear();
    this.upgradeKeyQueue = [];

    this.comboCount = 0;
    this.comboTimer = 0;
    this.hitstopTimer = 0;
    this.shopHintCooldown = 0;
    this.bossChest = null;
    this.relicChestModal.close();
    this.chestKeyQueue = [];
    this.chestHintCooldown = 0;
    this.clientBossChest = null;
    this.redBossOrb = null;
    this.redOrbBossTriggered = false;
    this.redOrbBossDefeated = false;
    this.clientRedBossOrb = null;
    this.redOrbTouchButtonRect = null;
    for (const slot of this.coopSlots) {
      slot.pendingChestChoices = null;
      slot.pendingChestTier = undefined;
      slot.chestClaimed = false;
    }

    const orbRng = createSeededRng((arenaSeed ^ 0x517cc1b7) >>> 0);
    if (rollRedBossOrbSpawn(safeArena, orbRng)) {
      const ts = this.level.tileSize;
      const centerX = this.level.width * ts * 0.5;
      const centerY = this.level.height * ts * 0.5;
      const portalCx = this.level.portalRect
        ? this.level.portalRect.x + this.level.portalRect.w * 0.5
        : -9999;
      const portalCy = this.level.portalRect
        ? this.level.portalRect.y + this.level.portalRect.h * 0.5
        : -9999;
      let orbPos = findWalkableSpawnAround(this.level, centerX, centerY, 48, 220);
      for (let attempt = 0; attempt < 16; attempt++) {
        const distPlayer = Math.hypot(
          orbPos.x - this.level.playerSpawn.x,
          orbPos.y - this.level.playerSpawn.y,
        );
        const distPortal = Math.hypot(orbPos.x - portalCx, orbPos.y - portalCy);
        if (distPlayer >= 140 && distPortal >= 120) {
          break;
        }
        orbPos = findWalkableSpawnAround(this.level, centerX, centerY, 48, 220);
      }
      this.redBossOrb = { x: orbPos.x, y: orbPos.y, activated: false };
    }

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

  private getBossMeta(kind: EnemyKind): {
    name: string;
    color: string;
    enragedColor: string;
    labelColor: string;
    enragedLabelColor: string;
    banner: string;
    hasSantaHat?: boolean;
  } {
    switch (kind) {
      case 'grinch_boss':
        return {
          name: 'EL GRINCH',
          color: '#22c55e',
          enragedColor: '#ef4444',
          labelColor: '#bbf7d0',
          enragedLabelColor: '#fca5a5',
          banner: '¡EL GRINCH HA APARECIDO!',
          hasSantaHat: true,
        };
      case 'mech_boss':
        return {
          name: 'G.O.O.P.-X9',
          color: '#38bdf8',
          enragedColor: '#f97316',
          labelColor: '#bae6fd',
          enragedLabelColor: '#fdba74',
          banner: '¡G.O.O.P.-X9 HA APARECIDO!',
        };
      case 'frost_boss':
        return {
          name: 'EMPERATRIZ GLACIAL',
          color: '#7dd3fc',
          enragedColor: '#e0f2fe',
          labelColor: '#bae6fd',
          enragedLabelColor: '#f0f9ff',
          banner: '¡EMPERATRIZ GLACIAL HA APARECIDO!',
        };
      case 'magma_boss':
        return {
          name: 'FORJADOR VOLCÁNICO',
          color: '#fb923c',
          enragedColor: '#ef4444',
          labelColor: '#fed7aa',
          enragedLabelColor: '#fca5a5',
          banner: '¡FORJADOR VOLCÁNICO HA APARECIDO!',
        };
      case 'void_boss':
        return {
          name: 'OJO DEL VACÍO',
          color: '#c084fc',
          enragedColor: '#f43f5e',
          labelColor: '#e9d5ff',
          enragedLabelColor: '#fda4af',
          banner: '¡OJO DEL VACÍO HA APARECIDO!',
        };
      default:
        return {
          name: 'REY GLOOM',
          color: '#a855f7',
          enragedColor: '#f43f5e',
          labelColor: '#fda4af',
          enragedLabelColor: '#fda4af',
          banner: '¡REY GLOOM HA APARECIDO!',
        };
    }
  }

  private spawnNextWave(): void {
    const wave = this.level.waves[this.waveIndex];
    if (!wave) return;

    const biomeId = this.level.biomeId ?? 1;
    const playerCount = this.getActivePlayerCount();
    let spawnedBossKind: EnemyKind | null = null;
    for (const group of wave.spawns) {
      if (isBossEnemyKind(group.kind)) spawnedBossKind = group.kind;
      const ringRadius = isBossEnemyKind(group.kind) ? 68 : 30;
      const ringColor = isBossEnemyKind(group.kind)
        ? this.getBossMeta(group.kind).color
        : '#c084fc';
      for (let i = 0; i < group.count; i++) {
        const pos = findWalkableSpawnAround(
          this.level,
          this.player.centerX,
          this.player.centerY,
          240,
          440,
        );
        const enemyLevel = rollEnemyLevelForArena(this.arenaNumber, group.kind, Math.random, playerCount);
        this.enemies.push(
          new Enemy(this.nextEntityId++, group.kind, pos.x, pos.y, biomeId, enemyLevel, playerCount),
        );
        this.particles.addRing({
          x: pos.x,
          y: pos.y,
          maxRadius: ringRadius,
          color: ringColor,
          life: 0.45,
          maxLife: 0.45,
        });
        this.broadcastNetEvent({
          kind: 'ring',
          x: pos.x,
          y: pos.y,
          maxRadius: ringRadius,
          color: ringColor,
          life: 0.45,
        });
      }
    }

    this.waveIndex += 1;
    this.waveTimer = this.level.waves[this.waveIndex]?.delay ?? 0;
    this.waveBannerText = spawnedBossKind
      ? this.getBossMeta(spawnedBossKind).banner
      : `OLEADA ${this.waveIndex}/${this.level.waves.length}`;
    this.waveBannerTimer = 2.4;
    this.broadcastNetEvent({ kind: 'banner', text: this.waveBannerText, duration: 2.4 });
    if (spawnedBossKind !== null) {
      this.camera.shake(9, 0.28);
      this.broadcastNetEvent({ kind: 'shake', intensity: 9, duration: 0.28 });
    }
  }

  private update(dt: number): void {
    this.updateInternal(dt);
    this.syncMusicTheme();
    this.syncTouchControls();
  }

  private syncMusicTheme(): void {
    if (this.mode === 'title' || this.mode === 'character_select') {
      this.music.setTheme('menu');
      return;
    }
    if (this.mode === 'upgrade' || this.mode === 'level_clear') {
      this.music.setTheme('shop');
      return;
    }
    if (this.mode === 'gameover' || this.mode === 'victory') {
      this.music.setTheme('gameover');
      return;
    }
    const bossList =
      this.coopRole === 'client' ? Array.from(this.clientEnemyCache.values()) : this.enemies;
    const hasBoss = bossList.some((e) => !e.dead && isBossEnemyKind(e.kind));
    this.music.setTheme(hasBoss ? 'boss' : 'combat');
  }

  private getActiveMagicElement(
    actor: Player = this.player,
    actorBuild: PlayerBuild = this.build,
  ): MagicElement {
    const primary = actorBuild.getWeaponElement(actor.activeWeapon);
    if (primary !== 'none') return primary;
    for (const w of actorBuild.getUnlockedWeapons()) {
      const el = actorBuild.getWeaponElement(w);
      if (el !== 'none') {
        return resolveActiveMagicElement(el, 'none');
      }
    }
    return 'acid';
  }

  private syncTouchControls(): void {
    if (!this.touchControls) return;
    const visible =
      this.mode === 'playing' &&
      !this.coopLocalPaused &&
      !this.relicChestModal.isOpen &&
      !(this.authModal?.isOpen() ?? false) &&
      !(this.coopModal?.isOpen() ?? false);
    const magicEl = this.getActiveMagicElement();
    this.touchControls.syncHudState({
      visible,
      weapon: this.player.activeWeapon,
      muted: this.sound.muted,
      specialReady: this.player.isSpecialReady(),
      specialCooldownSec: this.player.getSpecialCooldown(),
      dashReady: this.player.getDashCooldown() <= 0,
      canShoot: this.player.energy >= 22,
      magicElement: magicEl,
      magicReady: this.player.isMagicReady(magicEl),
      magicCooldownSec: this.player.getMagicCooldown(),
      magicChargeRatio: this.player.getMagicChargeRatio(),
      weaponChargeRatio: this.player.getWeaponChargeRatio(),
      unlockedWeaponCount: this.build.getUnlockedWeapons().length,
      characterId: this.player.characterId,
      classAbilityReady: this.player.isClassAbilityReady(),
      classAbilityCooldownSec: this.player.getClassAbilityCooldown(),
      ultimateReady: this.player.isUltimateReady(),
      ultimateChargeRatio: this.player.getUltimateChargeRatio(),
    });
  }

  private updateTouchAutoAim(): void {
    const pcAutoAim = this.settings.pcAutoAim;
    if (!this.input.touchMode && !pcAutoAim) {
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
    let nearestX = 0;
    let nearestY = 0;
    let found = false;
    let nearestDist = maxRange;
    const enemyList =
      this.coopRole === 'client'
        ? Array.from(this.clientEnemyCache.values())
        : this.enemies;
    for (const enemy of enemyList) {
      if (enemy.dead) continue;
      const d = Math.hypot(
        enemy.centerX - this.player.centerX,
        enemy.centerY - this.player.centerY,
      );
      if (d <= nearestDist) {
        nearestDist = d;
        nearestX = enemy.centerX;
        nearestY = enemy.centerY;
        found = true;
      }
    }
    if (found) {
      this.input.setVirtualAim(
        Math.atan2(nearestY - this.player.centerY, nearestX - this.player.centerX),
      );
    } else if (pcAutoAim && !this.input.touchMode) {
      const moveVec = this.input.getMoveVector();
      if (moveVec.x !== 0 || moveVec.y !== 0) {
        this.input.setVirtualAim(Math.atan2(moveVec.y, moveVec.x));
      } else {
        this.input.setVirtualAim(this.player.aimAngle);
      }
    } else {
      this.input.setVirtualAim(null);
    }
  }

  private updateInternal(dt: number): void {
    this.worldTime += dt;
    if (this.hurtVignetteTimer > 0) {
      this.hurtVignetteTimer = Math.max(0, this.hurtVignetteTimer - dt);
    }
    this.input.update();

    if (this.input.isPressed('mute')) {
      this.sound.toggleMute();
      this.music.setVolume(this.sound.getVolume());
      this.music.setMuted(this.sound.muted);
      const effectiveSettings: GameSettings = {
        ...this.settings,
        volume: this.sound.getVolume(),
      };
      this.titleMenu.setSettingsState(effectiveSettings);
      this.pauseMenu.setSettingsState(effectiveSettings);
    }

    if (this.mode === 'title') {
      if (this.authModal?.isOpen() || this.coopModal?.isOpen()) {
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

    if (this.mode === 'character_select') {
      if (this.authModal?.isOpen() || this.coopModal?.isOpen()) {
        this.charSelectKeyQueue = [];
        this.canvas.style.cursor = 'default';
        this.input.consumeQueued();
        this.input.consumeClick();
        return;
      }
      this.updateCharacterSelect();
      this.input.consumeQueued();
      return;
    }

    if (this.coopRole === 'client') {
      this.updateCoopClient(dt);
      return;
    }

    if (this.mode === 'paused') {
      this.updatePausedMenu();
      this.input.consumeQueued();
      return;
    }

    if (this.mode === 'upgrade') {
      this.updateUpgradeMenu();
      if (this.coopRole === 'host') {
        this.coopShopTimer = Math.max(0, this.coopShopTimer - dt);
        if (this.coopShopTimer <= 0) {
          this.advanceCoopArenaFromShop();
        } else {
          this.tickHostSnapshotBroadcast(dt);
        }
      }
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
      if (this.coopRole === 'host') {
        this.tickHostSnapshotBroadcast(dt);
      }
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
          if (this.coopRole === 'host') {
            this.coopTransport.broadcast({ type: 'restart_run', runSeed: this.runSeed });
          } else if (this.coopRole === 'solo') {
            this.beginVerifiedSoloRun();
          }
          this.input.consumeQueued();
          return;
        }
        if (action === 'menu') {
          this.sound.playCheckpoint();
          this.endScreen.reset();
          if (this.coopRole !== 'solo') {
            this.leaveCoopRoom(true);
          } else {
            this.titleMenu.reset();
            this.titleKeyQueue = [];
            this.canvas.style.cursor = 'default';
            this.mode = 'title';
          }
          this.input.consumeQueued();
          return;
        }
      }
      if (this.input.isPressed('pause')) {
        this.endScreen.reset();
        if (this.coopRole !== 'solo') {
          this.leaveCoopRoom(true);
        } else {
          this.titleMenu.reset();
          this.titleKeyQueue = [];
          this.canvas.style.cursor = 'default';
          this.mode = 'title';
        }
      } else if (this.input.isPressed('confirm') || this.input.isPressed('ultimate')) {
        this.endScreen.reset();
        this.canvas.style.cursor = 'default';
        this.loadArena(1, true);
        this.mode = 'playing';
        if (this.coopRole === 'host') {
          this.coopTransport.broadcast({ type: 'restart_run', runSeed: this.runSeed });
        } else if (this.coopRole === 'solo') {
          this.beginVerifiedSoloRun();
        }
      }
      this.input.consumeQueued();
      return;
    }

    // Playing mode controls (shop opens exclusively after clearing an arena)
    if (this.coopRole === 'solo' && this.relicChestModal.isOpen) {
      this.updateRelicChestModal();
      this.particles.update(dt);
      this.input.consumeQueued();
      return;
    }

    if (this.chestHintCooldown > 0) {
      this.chestHintCooldown = Math.max(0, this.chestHintCooldown - dt);
    }

    if (this.coopRole === 'host' && this.coopLocalPaused) {
      this.updatePausedMenu();
    } else if (this.coopRole === 'host' && this.relicChestModal.isOpen) {
      this.updateRelicChestModal();
    } else {
      if (this.shopHintCooldown > 0) {
        this.shopHintCooldown = Math.max(0, this.shopHintCooldown - dt);
      }
      if (this.input.isPressed('menu')) {
        const nearUnactivatedOrb =
          this.redBossOrb !== null &&
          !this.redBossOrb.activated &&
          Math.hypot(
            this.player.centerX - this.redBossOrb.x,
            this.player.centerY - this.redBossOrb.y,
          ) <= 92;
        if (nearUnactivatedOrb) {
          this.activateRedBossOrb();
        } else {
          const hostSlotRef = this.coopRole === 'host' ? this.coopSlots[0] : null;
          const nearUnopenedChest =
            this.bossChest !== null &&
            !(hostSlotRef ? hostSlotRef.chestClaimed : this.bossChest.opened) &&
            Math.hypot(
              this.player.centerX - this.bossChest.x,
              this.player.centerY - this.bossChest.y,
            ) <= 76;
          if (!nearUnopenedChest && this.shopHintCooldown <= 0) {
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
      }
      if (this.input.isPressed('pause')) {
        this.pauseMenu.reset();
        this.pauseKeyQueue = [];
        if (this.coopRole === 'host') {
          this.coopLocalPaused = true;
        } else {
          this.mode = 'paused';
          this.input.consumeQueued();
          this.input.consumeClick();
          return;
        }
      }

      // Discard clicks when not in upgrade menu (mouse clicks queue melee via InputManager)
      const pendingClick = this.input.consumeClick();
      this.tryActivateRedOrbFromTouchClick(pendingClick);
    }

    // Boss chest proximity trigger (auto-open on walk-over or [E] nearby)
    if (this.bossChest) {
      if (this.coopRole === 'host') {
        for (const slot of this.coopSlots) {
          if (!slot.connected || slot.lifeState !== 'alive') continue;
          if (slot.chestClaimed || slot.pendingChestChoices !== null) continue;
          const dist = Math.hypot(
            slot.player.centerX - this.bossChest.x,
            slot.player.centerY - this.bossChest.y,
          );
          const pressedOpen =
            slot.isHost &&
            !this.coopLocalPaused &&
            !this.relicChestModal.isOpen &&
            dist <= 76 &&
            this.input.isPressed('menu');
          if (dist <= 46 || pressedOpen) {
            const choices = slot.build.rollChestRelicChoices(3, {
              arenaNumber: this.arenaNumber,
              tier: this.bossChest.tier,
            });
            slot.pendingChestChoices = choices;
            slot.pendingChestTier = this.bossChest.tier;
            if (slot.isHost) {
              this.openLocalChestModal(choices, this.bossChest.tier);
            } else {
              this.coopTransport.sendTo(slot.id, {
                type: 'chest_offer',
                choices,
                fallback: choices.length === 0,
                tier: this.bossChest.tier,
              });
            }
          }
        }
      } else if (!this.bossChest.opened && !this.relicChestModal.isOpen) {
        const dist = Math.hypot(
          this.player.centerX - this.bossChest.x,
          this.player.centerY - this.bossChest.y,
        );
        if (dist <= 46 || (dist <= 76 && this.input.isPressed('menu'))) {
          const choices = this.build.rollChestRelicChoices(3, {
            arenaNumber: this.arenaNumber,
            tier: this.bossChest.tier,
          });
          this.openLocalChestModal(choices, this.bossChest.tier);
          this.particles.update(dt);
          this.input.consumeQueued();
          return;
        }
      }
    }

    // Hitstop freeze-frame for punchy impacts (solo only so co-op network clock stays smooth)
    if (this.coopRole === 'solo' && this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.particles.update(dt * 0.35);
      this.input.consumeQueued();
      return;
    }
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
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
    const hostSlot = this.coopRole === 'host' ? this.coopSlots[0] : null;
    const localAlive = !hostSlot || hostSlot.lifeState === 'alive';
    const localBlocked = this.coopLocalPaused || (this.coopRole === 'host' && this.relicChestModal.isOpen);

    if (localAlive && !localBlocked) {
      this.updateTouchAutoAim();
      const playerOut = this.player.update(
        dt,
        this.input,
        this.level,
        stats,
        this.camera.x,
        this.camera.y,
        this.getActiveMagicElement(this.player, this.build),
        this.build.getUnlockedWeapons(),
      );
      this.applySlotPlayerOutput(this.player, this.build, stats, playerOut, hostSlot ?? undefined);
    } else if (hostSlot) {
      this.player.animTime += dt;
      this.player.vx = 0;
      this.player.vy = 0;
    }

    // Update remote guest slots on Host
    if (this.coopRole === 'host') {
      for (let i = 1; i < this.coopSlots.length; i++) {
        const slot = this.coopSlots[i];
        if (!slot.connected) continue;
        slot.build.updateTimers(dt);
        const slotStats = slot.build.getStats(this.comboCount);
        slot.player.syncStats(slotStats, 0);
        if (slot.lifeState === 'downed') {
          slot.player.animTime += dt;
          slot.player.vx = 0;
          slot.player.vy = 0;
          slot.input.update();
          slot.input.consumeQueued();
          continue;
        }
        slot.input.update();
        const remoteOut = slot.player.update(
          dt,
          slot.input,
          this.level,
          slotStats,
          0,
          0,
          this.getActiveMagicElement(slot.player, slot.build),
          slot.build.getUnlockedWeapons(),
        );
        slot.input.consumeQueued();
        this.applySlotPlayerOutput(slot.player, slot.build, slotStats, remoteOut, slot);
      }
      this.updateCoopRevives(dt);
    }

    // Update enemies, statuses & contact collisions
    const aliveSlots =
      this.coopRole === 'host'
        ? this.coopSlots.filter((s) => s.connected && s.lifeState === 'alive')
        : [];
    const pRect = this.player.getRect();
    const turretRects = this.turrets
      .filter((t) => t.hp > 0 && t.life > 0)
      .map((t) => ({ x: t.x, y: t.y, w: t.w, h: t.h }));
    const targetRects =
      this.coopRole === 'host'
        ? [...aliveSlots.map((s) => s.player.getRect()), ...turretRects]
        : [pRect, ...turretRects];

    for (const enemy of this.enemies) {
      if (enemy.dead) continue;

      const statusTicks = enemy.updateStatuses(dt);
      for (const tick of statusTicks) {
        this.particles.addText(enemy.centerX, enemy.y - enemy.jumpZ - 8, tick.label, tick.color, 0.85);
        this.broadcastNetEvent({
          kind: 'text',
          x: enemy.centerX,
          y: enemy.y - enemy.jumpZ - 8,
          text: tick.label,
          color: tick.color,
          scale: 0.85,
        });
      }
      if (enemy.dead) {
        this.handleEnemyKilled(enemy);
        continue;
      }

      const enemyOut = enemy.update(
        dt,
        targetRects.length > 1 || this.coopRole === 'host' ? targetRects : pRect,
        this.level,
      );
      if (enemyOut.landedShockwave) {
        const shockColor = isBossEnemyKind(enemy.kind)
          ? this.getBossMeta(enemy.kind).color
          : '#f43f5e';
        this.camera.shake(7, 0.2);
        this.particles.addRing({
          x: enemy.centerX,
          y: enemy.centerY,
          maxRadius: 96,
          color: shockColor,
          life: 0.42,
          maxLife: 0.42,
        });
        this.broadcastNetEvent({
          kind: 'ring',
          x: enemy.centerX,
          y: enemy.centerY,
          maxRadius: 96,
          color: shockColor,
          life: 0.42,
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
          shape: ep.shape ?? 'orb',
          hitIds: new Set(),
        });
      }

      const eRect = enemy.getRect();
      if (this.coopRole === 'host') {
        for (const slot of aliveSlots) {
          if (rectsOverlap(slot.player.getRect(), eRect)) {
            const slotStats = slot.build.getStats(this.comboCount);
            this.damageSlot(slot, enemy.contactDamage, enemy.centerX, enemy.centerY, slotStats.invulnDuration);
          }
        }
      } else if (rectsOverlap(pRect, eRect)) {
        this.damagePlayer(enemy.contactDamage, enemy.centerX, enemy.centerY, stats.invulnDuration);
      }

      for (const turret of this.turrets) {
        if (turret.hp <= 0 || turret.life <= 0) continue;
        if (rectsOverlap({ x: turret.x, y: turret.y, w: turret.w, h: turret.h }, eRect)) {
          this.damageTurret(turret, enemy.contactDamage);
        }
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

      if (proj.boomerang) {
        const bm = proj.boomerang;
        bm.spinAngle += dt * 18;

        // Resolve owner center for return steering
        let ownerX = this.player.centerX;
        let ownerY = this.player.centerY;
        if (bm.ownerId && this.coopRole === 'host') {
          const ownerSlot = this.coopSlots.find((s) => s.id === bm.ownerId);
          if (ownerSlot) {
            ownerX = ownerSlot.player.centerX;
            ownerY = ownerSlot.player.centerY;
          }
        }

        if (!bm.returning) {
          proj.x += proj.vx * dt;
          proj.y += proj.vy * dt;
          const traveled = Math.hypot(proj.x - bm.originX, proj.y - bm.originY);
          const col = Math.floor(proj.x / ts);
          const row = Math.floor(proj.y / ts);
          const hitWall = isWallTile(getTileAt(this.level, col, row));
          if (traveled >= bm.maxDist || hitWall) {
            bm.returning = true;
            proj.hitIds.clear();
            if (hitWall) {
              this.particles.burst(proj.x, proj.y, 6, proj.color, 30, 120);
            }
          }
        } else {
          const toX = ownerX - proj.x;
          const toY = ownerY - proj.y;
          const distToOwner = Math.hypot(toX, toY);
          if (distToOwner <= 24) {
            proj.life = 0;
          } else {
            const retSpeed = bm.speed * 1.15;
            proj.vx = (toX / distToOwner) * retSpeed;
            proj.vy = (toY / distToOwner) * retSpeed;
            proj.x += proj.vx * dt;
            proj.y += proj.vy * dt;
          }
        }

        if (bm.sparkle) {
          if (Math.random() < 0.85) {
            const ox = (Math.random() - 0.5) * 14;
            const oy = (Math.random() - 0.5) * 14;
            const sparkColor = Math.random() < 0.45 ? '#ffffff' : Math.random() < 0.75 ? '#fef08a' : proj.color;
            this.particles.trail(proj.x + ox, proj.y + oy, sparkColor, 2.4 + Math.random() * 2.2);
          }
        } else if (Math.random() < 0.45) {
          this.particles.trail(proj.x, proj.y, proj.color, 2.8);
        }
      } else {
        if (proj.homing && proj.fromPlayer) {
          let nearest: Enemy | null = null;
          let nearestDist = 520;
          for (const candidate of this.enemies) {
            if (candidate.dead || proj.hitIds.has(candidate.id)) continue;
            const d = Math.hypot(candidate.centerX - proj.x, candidate.centerY - proj.y);
            if (d < nearestDist) {
              nearestDist = d;
              nearest = candidate;
            }
          }
          if (nearest) {
            const speed = Math.max(120, Math.hypot(proj.vx, proj.vy) || 380);
            const curAngle = Math.atan2(proj.vy, proj.vx);
            const targetAngle = Math.atan2(nearest.centerY - proj.y, nearest.centerX - proj.x);
            let diff = targetAngle - curAngle;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            const maxTurn = 7.5 * dt;
            const nextAngle = curAngle + Math.max(-maxTurn, Math.min(maxTurn, diff));
            proj.vx = Math.cos(nextAngle) * speed;
            proj.vy = Math.sin(nextAngle) * speed;
            proj.angle = nextAngle;
          } else {
            proj.angle = Math.atan2(proj.vy, proj.vx);
          }
        }
        proj.vy += proj.gravity * dt;
        proj.x += proj.vx * dt;
        proj.y += proj.vy * dt;

        if (Math.random() < 0.6) {
          this.particles.trail(proj.x, proj.y, proj.color, proj.radius * 0.55);
        }
      }

      let remove = proj.life <= 0;
      if (!proj.boomerang) {
        const col = Math.floor(proj.x / ts);
        const row = Math.floor(proj.y / ts);
        if (isWallTile(getTileAt(this.level, col, row))) {
          this.particles.burst(proj.x, proj.y, 7, proj.color, 30, 140, 2, 4, 0, 0.12, 0.25);
          remove = true;
        }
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
              this.grantUltimateCharge(this.player, ULTIMATE_CHARGE_RULES.parry, true);
              this.particles.burst(other.x, other.y, 8, '#fde047');
              this.particles.addText(
                other.x,
                other.y - 12,
                stats.hasEscudoAtenea ? 'PARRY +CRIT!' : 'PARRY!',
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
            const isSpectralDagger = proj.shape === 'spectral_dagger';
            const turretOwnerId = this.turretProjectileOwners.get(proj.id);
            const turretOwner = turretOwnerId ? this.resolveOwnerActor(turretOwnerId) : null;
            this.hitEnemy(enemy, turretOwner ? turretOwner.stats : stats, {
              baseDamage: proj.damage,
              kind: isParry ? 'parry' : isSlashWave ? 'melee' : 'ranged',
              weapon: isParry || isSpectralDagger
                ? undefined
                : isSlashWave
                  ? 'blade'
                  : turretOwner
                    ? turretOwner.actor.activeWeapon
                    : this.player.activeWeapon,
              knockX: kbDir.x * (isSpectralDagger ? 110 : 190),
              knockY: kbDir.y * (isSpectralDagger ? 110 : 190),
              isHeavy: isParry || isSlashWave,
              elementOverride: proj.element,
              actor: turretOwner?.actor,
              actorBuild: turretOwner?.actorBuild,
              fromSecondaryProc: isSpectralDagger,
            });
            if (proj.pierce <= 0) {
              remove = true;
              break;
            }
            proj.pierce -= 1;
          }
        }
      } else if (!remove && !proj.fromPlayer) {
        if (this.coopRole === 'host') {
          for (const slot of aliveSlots) {
            if (circleIntersectsRect(proj.x, proj.y, proj.radius, slot.player.getRect())) {
              const slotStats = slot.build.getStats(this.comboCount);
              this.damageSlot(slot, proj.damage, proj.x, proj.y, slotStats.invulnDuration);
              remove = true;
              break;
            }
          }
        } else if (circleIntersectsRect(proj.x, proj.y, proj.radius, pRect)) {
          this.damagePlayer(proj.damage, proj.x, proj.y, stats.invulnDuration);
          remove = true;
        }
        if (!remove) {
          for (const turret of this.turrets) {
            if (turret.hp <= 0 || turret.life <= 0) continue;
            if (
              circleIntersectsRect(proj.x, proj.y, proj.radius, {
                x: turret.x,
                y: turret.y,
                w: turret.w,
                h: turret.h,
              })
            ) {
              this.damageTurret(turret, proj.damage);
              remove = true;
              break;
            }
          }
        }
      }

      if (remove) {
        if (proj.spawnAcidPool) {
          const poolScale = this.acidPoolScaleByProj.get(proj.id) ?? 1;
          this.spawnAcidPool(proj.x, proj.y, stats, poolScale);
        }
        this.acidPoolScaleByProj.delete(proj.id);
        this.turretProjectileOwners.delete(proj.id);
        this.parriedProjectileIds.delete(proj.id);
        this.projectiles.splice(i, 1);
      }
    }

    this.updateGroundZonesAndBeams(dt, stats);
    this.updateClassEntities(dt);

    // Prune defeated enemies
    if (this.enemies.some((e) => e.dead)) {
      this.enemies = this.enemies.filter((e) => !e.dead);
    }

    // Update pickups with Vampire Survivors magnet pull
    const pickupTargets =
      this.coopRole === 'host'
        ? aliveSlots.map((s) => ({ x: s.player.centerX, y: s.player.centerY }))
        : null;
    const playerCount = this.getActivePlayerCount();

    for (const pickup of this.pickups) {
      if (pickup.collected) continue;
      if (pickupTargets) {
        pickup.update(dt, pickupTargets);
      } else {
        pickup.update(dt, this.player.centerX, this.player.centerY);
      }
      const pkRect = pickup.getRect();
      let collector: Player | null = null;
      if (this.coopRole === 'host') {
        for (const slot of aliveSlots) {
          if (rectsOverlap(slot.player.getRect(), pkRect)) {
            collector = slot.player;
            break;
          }
        }
      } else if (rectsOverlap(pRect, pkRect)) {
        collector = this.player;
      }

      if (collector) {
        pickup.collected = true;
        this.sound.playPickup(pickup.kind);
        this.broadcastNetEvent({ kind: 'sfx', sound: 'pickup', pickupKind: pickup.kind });
        if (pickup.kind === 'orb') {
          if (this.coopRole === 'host') {
            const baseOrbVal = getCoopOrbShareValue(this.arenaNumber, playerCount);
            let displayOrbVal = baseOrbVal;
            for (const slot of this.coopSlots) {
              if (slot.connected) {
                const slotMult = slot.build.getStats(this.comboCount).orbValueMult;
                const slotOrbVal = Math.round(baseOrbVal * slotMult);
                slot.build.addOrbs(slotOrbVal);
                if (slot.isHost) {
                  displayOrbVal = slotOrbVal;
                }
              }
            }
            this.score += 50;
            this.particles.burst(pickup.x, pickup.y, 8, '#facc15', 30, 130);
            this.particles.addText(
              pickup.x,
              pickup.y - 8,
              `+${displayOrbVal} ORB (Equipo)`,
              '#fde047',
              0.9,
            );
            this.broadcastNetEvent({
              kind: 'text',
              x: pickup.x,
              y: pickup.y - 8,
              text: `+${displayOrbVal} ORB`,
              color: '#fde047',
              scale: 0.9,
            });
          } else {
            const orbVal = Math.round(getOrbPickupValue(this.arenaNumber) * stats.orbValueMult);
            this.build.addOrbs(orbVal);
            this.arenaOrbsCollected += 1;
            this.score += 50;
            this.particles.burst(pickup.x, pickup.y, 8, '#facc15', 30, 130);
            this.particles.addText(pickup.x, pickup.y - 8, `+${orbVal} ORB`, '#fde047', 0.9);
          }
        } else if (pickup.kind === 'heart') {
          collector.heal(HEART_HEAL_AMOUNT);
          this.particles.burst(pickup.x, pickup.y, 10, '#fb7185', 30, 150);
          this.particles.addText(pickup.x, pickup.y - 8, `+${HEART_HEAL_AMOUNT} HP`, '#fb7185', 1);
          this.broadcastNetEvent({
            kind: 'text',
            x: pickup.x,
            y: pickup.y - 8,
            text: `+${HEART_HEAL_AMOUNT} HP`,
            color: '#fb7185',
            scale: 1,
          });
        } else if (pickup.kind === 'energy') {
          collector.gainEnergy(ENERGY_PICKUP_AMOUNT);
          this.particles.burst(pickup.x, pickup.y, 10, '#38bdf8', 30, 150);
          this.particles.addText(pickup.x, pickup.y - 8, '+GOOP', '#38bdf8', 1);
          this.broadcastNetEvent({
            kind: 'text',
            x: pickup.x,
            y: pickup.y - 8,
            text: '+GOOP',
            color: '#38bdf8',
            scale: 1,
          });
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
        const burstCenter: Vec2 = this.level.portalRect
          ? {
              x: this.level.portalRect.x + this.level.portalRect.w * 0.5,
              y: this.level.portalRect.y + this.level.portalRect.h * 0.5,
            }
          : { x: this.player.centerX, y: this.player.centerY };
        const chestTier: ChestRewardTier = this.redOrbBossDefeated
          ? 'challenge'
          : isBossArena(this.arenaNumber)
            ? 'boss'
            : 'normal';
        this.spawnArenaChest(chestTier);
        this.waveBannerText =
          chestTier === 'challenge'
            ? '¡DESAFÍO SUPERADO! · ¡COFRE ÉPICO+ JUNTO AL PORTAL!'
            : chestTier === 'boss'
              ? '¡JEFE DERROTADO! · ¡ABRE EL COFRE JUNTO AL PORTAL!'
              : '¡ARENA DESPEJADA! · ¡COFRE DE RELIQUIA JUNTO AL PORTAL!';
        this.waveBannerTimer = chestTier === 'normal' ? 3.4 : 3.8;
        this.sound.playLevelClear();
        this.broadcastNetEvent({ kind: 'sfx', sound: 'level_clear' });
        this.broadcastNetEvent({
          kind: 'banner',
          text: this.waveBannerText,
          duration: this.waveBannerTimer,
        });
        this.particles.burst(burstCenter.x, burstCenter.y, 26, '#facc15', 60, 220);
        this.particles.addRing({
          x: burstCenter.x,
          y: burstCenter.y,
          maxRadius: 90,
          color: '#facc15',
          life: 0.6,
          maxLife: 0.6,
        });
        this.broadcastNetEvent({
          kind: 'ring',
          x: burstCenter.x,
          y: burstCenter.y,
          maxRadius: 90,
          color: '#facc15',
          life: 0.6,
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
    if (this.arenaCleared && this.level.portalRect) {
      if (this.coopRole === 'host') {
        const aliveNow = this.coopSlots.filter((s) => s.connected && s.lifeState === 'alive');
        const inPortal = aliveNow.filter((s) =>
          rectsOverlap(s.player.getRect(), this.level.portalRect!),
        ).length;
        if (aliveNow.length > 0 && inPortal === aliveNow.length) {
          this.enterCoopUpgradeShop();
          return;
        }
        if (inPortal > 0) {
          if (this.coopPortalCountdown <= 0) {
            this.coopPortalCountdown = 5.0;
          } else {
            this.coopPortalCountdown = Math.max(0, this.coopPortalCountdown - dt);
            if (this.coopPortalCountdown <= 0) {
              this.enterCoopUpgradeShop();
              return;
            }
          }
        } else {
          this.coopPortalCountdown = 0;
        }
      } else if (rectsOverlap(pRect, this.level.portalRect)) {
        if (this.bossChest && !this.bossChest.opened) {
          if (this.chestHintCooldown <= 0) {
            this.particles.addText(
              this.player.centerX,
              this.player.y - 20,
              '¡Abre el Cofre de Reliquia junto al portal primero!',
              '#fde047',
              1.05,
            );
            this.chestHintCooldown = 1.6;
          }
        } else {
          const clearedArena = this.arenaNumber;
          const checkpointTelemetry = this.buildArenaTelemetry();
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
          this.queueSoloArenaCheckpoint(clearedArena, checkpointTelemetry);
          this.mode = 'upgrade';
          this.upgradeKeyQueue = [];
          this.input.consumeClick();
          this.input.consumeQueued();
          return;
        }
      }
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

    if (this.coopRole === 'host') {
      this.tickHostSnapshotBroadcast(dt);
    }

    this.input.consumeQueued();
  }

  private applySlotPlayerOutput(
    actor: Player,
    actorBuild: PlayerBuild,
    stats: ComputedStats,
    playerOut: PlayerUpdateOutput,
    slot?: CoopPlayerSlot,
    fromClone = false,
  ): void {
    const ownerId = slot?.id ?? 'local';

    if (playerOut.switchedWeapon) {
      this.sound.playWeaponSwitch();
      this.broadcastNetEvent({ kind: 'sfx', sound: 'switch' });
      const elem = actorBuild.getWeaponElement(playerOut.switchedWeapon);
      const defaultColors: Record<MeleeWeapon, string> = {
        blade: '#38bdf8',
        whip: '#fde047',
        hammer: '#fb923c',
        boomerang: '#34d399',
      };
      const color = this.getElementAccent(elem) ?? defaultColors[playerOut.switchedWeapon];
      this.particles.burst(actor.centerX, actor.centerY, 8, color, 40, 140, 2, 4, 0, 0.14, 0.28);
    }

    if (playerOut.dashed) {
      this.sound.playDash();
      this.broadcastNetEvent({ kind: 'sfx', sound: 'dash' });
      if (!slot || slot.isHost) {
        this.camera.shake(3.5, 0.1);
      }
    }
    if (actor.isDashing()) {
      const dashElement = actorBuild.getWeaponElement(actor.activeWeapon);
      const dashColor = stats.hasEmbestidaElemental
        ? (this.getElementAccent(dashElement) ?? '#f43f5e')
        : '#fbbf24';
      this.particles.trail(actor.centerX, actor.centerY, dashColor, 7);

      if (stats.dashDamage > 0) {
        const aRect = actor.getRect();
        for (const enemy of this.enemies) {
          if (enemy.dead || actor.dashHitIds.has(enemy.id)) continue;
          if (rectsOverlap(aRect, enemy.getRect())) {
            actor.dashHitIds.add(enemy.id);
            this.hitEnemy(enemy, stats, {
              baseDamage: stats.dashDamage,
              kind: 'dash',
              weapon: actor.activeWeapon,
              knockX: actor.dashDirX * 260,
              knockY: actor.dashDirY * 260,
              isHeavy: true,
              elementOverride: stats.hasEmbestidaElemental ? dashElement : undefined,
              actor,
              actorBuild,
            });
          }
        }
      }
    }

    if (playerOut.boosted) {
      this.sound.playBounce();
      this.broadcastNetEvent({ kind: 'sfx', sound: 'bounce' });
      this.particles.burst(actor.centerX, actor.y + actor.h, 10, '#34d399');
      this.particles.addText(actor.centerX, actor.y - 12, 'IMPULSO!', '#34d399', 0.95);
    }

    if (playerOut.touchedHazard) {
      if (slot) {
        this.damageSlot(slot, getHazardDamage(this.arenaNumber), actor.centerX, actor.centerY, stats.invulnDuration);
      } else {
        this.damagePlayer(
          getHazardDamage(this.arenaNumber),
          actor.centerX,
          actor.centerY,
          stats.invulnDuration,
        );
      }
    }

    if (!fromClone && playerOut.classAbility) {
      this.executeClassAbility(playerOut.classAbility, actor, actorBuild, stats, slot);
    }

    if (!fromClone && playerOut.ultimate) {
      this.executeUltimate(playerOut.ultimate, actor, actorBuild, stats, slot);
    }

    if (playerOut.attack) {
      this.resolveMeleeAttack(playerOut.attack, stats, actor, actorBuild);
    }

    if (playerOut.special) {
      this.resolveSpecialEvent(playerOut.special, stats, actor, actorBuild);
    }

    if (playerOut.magic) {
      this.resolveMagicCast(playerOut.magic, stats, actor, actorBuild, 1, fromClone);
    }

    if (playerOut.shoot) {
      const s = playerOut.shoot;
      const elem = actorBuild.getWeaponElement(actor.activeWeapon);
      const color = this.getElementAccent(elem) ?? '#38bdf8';
      this.sound.playShoot();
      this.broadcastNetEvent({ kind: 'sfx', sound: 'shoot' });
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

    // Replicate attack, special, shoot, and magic for active Ninja shadow clones (no recursion)
    if (
      !fromClone &&
      (playerOut.attack || playerOut.special || playerOut.shoot || playerOut.magic)
    ) {
      for (const clone of this.shadowClones) {
        if (clone.ownerId !== ownerId || clone.life <= 0) continue;
        this.replicateActionForClone(clone, playerOut, actor, actorBuild, stats);
      }
    }
  }

  private resolveOwnerActor(ownerId: string): {
    actor: Player;
    actorBuild: PlayerBuild;
    stats: ComputedStats;
    slot?: CoopPlayerSlot;
  } {
    if (this.coopRole === 'host' && ownerId !== 'local') {
      const found = this.coopSlots.find((s) => s.id === ownerId);
      if (found) {
        return {
          actor: found.player,
          actorBuild: found.build,
          stats: found.build.getStats(this.comboCount),
          slot: found,
        };
      }
    }
    return {
      actor: this.player,
      actorBuild: this.build,
      stats: this.build.getStats(this.comboCount),
      slot: this.coopRole === 'host' ? this.coopSlots[0] : undefined,
    };
  }

  private clampWalkableCenter(
    desiredCx: number,
    desiredCy: number,
    fallbackCx: number,
    fallbackCy: number,
    altCx?: number,
    altCy?: number,
  ): Vec2 {
    const ts = this.level.tileSize;
    const minX = ts + 16;
    const minY = ts + 16;
    const maxX = (this.level.width - 1) * ts - 16;
    const maxY = (this.level.height - 1) * ts - 16;

    const tryPos = (cx: number, cy: number): Vec2 | null => {
      const sx = Math.max(minX, Math.min(maxX, cx));
      const sy = Math.max(minY, Math.min(maxY, cy));
      if (!isWallTile(getTileAt(this.level, Math.floor(sx / ts), Math.floor(sy / ts)))) {
        return { x: sx, y: sy };
      }
      return null;
    };

    const primary = tryPos(desiredCx, desiredCy);
    if (primary) return primary;
    if (altCx !== undefined && altCy !== undefined) {
      const alt = tryPos(altCx, altCy);
      if (alt) return alt;
    }
    return (
      tryPos(fallbackCx, fallbackCy) ??
      findWalkableSpawnAround(this.level, fallbackCx, fallbackCy, 0, 64)
    );
  }

  private grantUltimateCharge(actor: Player, amount: number, isLocal = true): void {
    const becameReady = actor.addUltimateCharge(amount);
    if (!becameReady) return;
    if (isLocal) {
      this.sound.playUltimateReady();
      this.particles.addRing({
        x: actor.centerX,
        y: actor.centerY,
        maxRadius: 56,
        color: '#facc15',
        life: 0.45,
        maxLife: 0.45,
      });
      this.particles.burst(actor.centerX, actor.centerY, 18, '#fde047', 45, 190);
      this.particles.addText(
        actor.centerX,
        actor.y - 28,
        '¡DEFINITIVA LISTA [R]!',
        '#fde047',
        1.15,
      );
    } else {
      this.broadcastNetEvent({ kind: 'sfx', sound: 'ultimate_ready' });
      this.broadcastNetEvent({
        kind: 'ring',
        x: actor.centerX,
        y: actor.centerY,
        maxRadius: 56,
        color: '#facc15',
        life: 0.45,
      });
      this.broadcastNetEvent({
        kind: 'burst',
        x: actor.centerX,
        y: actor.centerY,
        count: 18,
        color: '#fde047',
      });
      this.broadcastNetEvent({
        kind: 'text',
        x: actor.centerX,
        y: actor.y - 28,
        text: '¡DEFINITIVA LISTA [R]!',
        color: '#fde047',
        scale: 1.15,
      });
    }
  }

  private executeUltimate(
    ev: UltimateEvent,
    actor: Player,
    actorBuild: PlayerBuild,
    stats: ComputedStats,
    slot?: CoopPlayerSlot,
  ): void {
    const ownerId = slot?.id ?? 'local';
    this.sound.playUltimateCast(ev.characterId);
    this.broadcastNetEvent({ kind: 'sfx', sound: `ultimate_cast_${ev.characterId}` });

    if (ev.ultimateId === 'ninja_ult') {
      const cfg = CHARACTER_CATALOG.ninja.ultimate;
      const cloneCfg = CHARACTER_CATALOG.ninja.ability;
      const perpX = -Math.sin(ev.angle);
      const perpY = Math.cos(ev.angle);

      this.shadowClones = this.shadowClones.filter((c) => c.ownerId !== ownerId);
      const sides: readonly (-1 | 1)[] = [-1, 1];
      for (const side of sides) {
        const pos = this.clampWalkableCenter(
          actor.centerX + perpX * cloneCfg.mirrorDistance * side,
          actor.centerY + perpY * cloneCfg.mirrorDistance * side,
          actor.centerX,
          actor.centerY,
          actor.centerX - perpX * cloneCfg.mirrorDistance * side,
          actor.centerY - perpY * cloneCfg.mirrorDistance * side,
        );
        this.shadowClones.push({
          ownerId,
          x: pos.x - actor.w * 0.5,
          y: pos.y - actor.h * 0.5,
          w: actor.w,
          h: actor.h,
          facing: actor.facing,
          aimAngle: actor.aimAngle,
          activeWeapon: actor.activeWeapon,
          comboStep: actor.comboStep,
          attackVisualTimer: 0.22,
          life: cfg.cloneDuration,
          maxLife: cfg.cloneDuration,
          damageScale: cloneCfg.damageScale,
          mirrorSide: side,
        });
      }

      const activeElem = actorBuild.getWeaponElement(actor.activeWeapon);
      const waveColor = this.getElementAccent(activeElem) ?? '#818cf8';
      for (let i = 0; i < cfg.waveCount; i++) {
        const a = ev.angle + (i * Math.PI * 2) / cfg.waveCount;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const pid = this.nextEntityId++;
        this.turretProjectileOwners.set(pid, ownerId);
        this.projectiles.push({
          id: pid,
          x: ev.originX + ca * 18,
          y: ev.originY + sa * 18,
          vx: ca * 520,
          vy: sa * 520,
          radius: 26,
          damage: cfg.waveBaseDamage,
          fromPlayer: true,
          life: 0.78,
          maxLife: 0.78,
          color: waveColor,
          gravity: 0,
          pierce: 99,
          element: activeElem,
          hitIds: new Set(),
          shape: 'slash_wave',
          angle: a,
          arcWidth: 0.9,
        });
      }

      this.camera.shake(9, 0.28);
      this.broadcastNetEvent({ kind: 'shake', intensity: 9, duration: 0.28 });
      this.particles.addRing({
        x: ev.originX,
        y: ev.originY,
        maxRadius: 150,
        color: '#6366f1',
        life: 0.45,
        maxLife: 0.45,
      });
      this.particles.burst(ev.originX, ev.originY, 28, '#f43f5e', 65, 250);
      this.particles.addText(ev.originX, ev.originY - 30, '¡DANZA UMBRÍA!', '#c7d2fe', 1.28);
      this.broadcastNetEvent({
        kind: 'ring',
        x: ev.originX,
        y: ev.originY,
        maxRadius: 150,
        color: '#6366f1',
        life: 0.45,
      });
      this.broadcastNetEvent({ kind: 'burst', x: ev.originX, y: ev.originY, count: 28, color: '#f43f5e' });
      this.broadcastNetEvent({
        kind: 'text',
        x: ev.originX,
        y: ev.originY - 30,
        text: '¡DANZA UMBRÍA!',
        color: '#c7d2fe',
        scale: 1.28,
      });
      return;
    }

    if (ev.ultimateId === 'mage_ult') {
      const cfg = CHARACTER_CATALOG.mage.ultimate;
      const bhCfg = CHARACTER_CATALOG.mage.ability;
      const blastDmg = Math.max(1, Math.round(cfg.blastDamage * stats.elementalDamageMult));
      const staggerDur = cfg.staggerDuration * stats.controlDurationMult;

      for (const enemy of this.enemies) {
        if (enemy.dead) continue;
        const dist = Math.hypot(enemy.centerX - ev.originX, enemy.centerY - ev.originY);
        if (dist <= cfg.blastRadius + (enemy.w + enemy.h) * 0.25) {
          enemy.applyElement('acid', stats.elementalDamageMult);
          enemy.applyElement('magma', stats.elementalDamageMult);
          enemy.applyElement('cryo', stats.elementalDamageMult);
          enemy.applyElement('voltaic', stats.elementalDamageMult);
          enemy.applyStagger(staggerDur);
        }
      }

      this.applyAoEDamage(
        ev.originX,
        ev.originY,
        cfg.blastRadius,
        blastDmg,
        '#f0abfc',
        actor,
        actorBuild,
      );

      this.blackHoles.push({
        id: this.nextEntityId++,
        ownerId,
        x: ev.originX,
        y: ev.originY,
        radius: 40,
        pullRadius: cfg.megaPullRadius,
        damageRadius: cfg.megaDamageRadius,
        pullStrength: bhCfg.pullStrength * 1.35,
        bossPullMult: bhCfg.bossPullMult * 1.25,
        tickTimer: 0.05,
        tickInterval: bhCfg.tickInterval,
        tickDamage: Math.max(1, Math.round(cfg.megaTickDamage * stats.elementalDamageMult)),
        collapseDamage: Math.max(1, Math.round(cfg.megaCollapseDamage * stats.elementalDamageMult)),
        life: cfg.megaDuration,
        maxLife: cfg.megaDuration,
      });

      this.camera.shake(12, 0.35);
      this.broadcastNetEvent({ kind: 'shake', intensity: 12, duration: 0.35 });
      this.particles.addRing({
        x: ev.originX,
        y: ev.originY,
        maxRadius: cfg.blastRadius,
        color: '#a855f7',
        life: 0.58,
        maxLife: 0.58,
      });
      this.particles.addRing({
        x: ev.originX,
        y: ev.originY,
        maxRadius: cfg.blastRadius * 0.72,
        color: '#38bdf8',
        life: 0.48,
        maxLife: 0.48,
      });
      this.particles.addRing({
        x: ev.originX,
        y: ev.originY,
        maxRadius: cfg.blastRadius * 0.45,
        color: '#facc15',
        life: 0.38,
        maxLife: 0.38,
      });
      this.particles.burst(ev.originX, ev.originY, 34, '#c084fc', 70, 290);
      this.particles.addText(ev.originX, ev.originY - 32, '¡SUPERNOVA ASTRAL!', '#e9d5ff', 1.3);
      this.broadcastNetEvent({
        kind: 'ring',
        x: ev.originX,
        y: ev.originY,
        maxRadius: cfg.blastRadius,
        color: '#a855f7',
        life: 0.58,
      });
      this.broadcastNetEvent({
        kind: 'ring',
        x: ev.originX,
        y: ev.originY,
        maxRadius: cfg.blastRadius * 0.72,
        color: '#38bdf8',
        life: 0.48,
      });
      this.broadcastNetEvent({
        kind: 'text',
        x: ev.originX,
        y: ev.originY - 32,
        text: '¡SUPERNOVA ASTRAL!',
        color: '#e9d5ff',
        scale: 1.3,
      });
      return;
    }

    if (ev.ultimateId === 'orc_ult') {
      const cfg = CHARACTER_CATALOG.orc.ultimate;
      const healAmount = Math.round(actor.maxHp * cfg.healRatio);
      actor.heal(healAmount);
      const radius = cfg.radius * stats.elementalReactionRadiusMult;
      const shockDmg = Math.max(1, Math.round(cfg.shockDamage * stats.meleeDamageMult));
      const staggerDur = cfg.staggerDuration * stats.controlDurationMult;
      const kbMag = cfg.knockback * stats.knockbackMult;

      const ringColors = ['#fbbf24', '#fb923c', '#22c55e'];
      const ringScales = [0.55, 0.8, 1.0];
      for (let i = 0; i < cfg.waveCount; i++) {
        const ringColor = ringColors[i % ringColors.length];
        const ringRadius = radius * ringScales[i % ringScales.length];
        const ringLife = 0.34 + i * 0.14;
        this.particles.addRing({
          x: ev.originX,
          y: ev.originY,
          maxRadius: ringRadius,
          color: ringColor,
          life: ringLife,
          maxLife: ringLife,
        });
        this.broadcastNetEvent({
          kind: 'ring',
          x: ev.originX,
          y: ev.originY,
          maxRadius: ringRadius,
          color: ringColor,
          life: ringLife,
        });
      }

      for (const enemy of this.enemies) {
        if (enemy.dead) continue;
        const dx = enemy.centerX - ev.originX;
        const dy = enemy.centerY - ev.originY;
        const dist = Math.hypot(dx, dy);
        if (dist <= radius + (enemy.w + enemy.h) * 0.25) {
          enemy.applyStagger(staggerDur);
          const push = normalize(dx, dy);
          this.applyBonusDamage(
            enemy,
            shockDmg,
            '#fb923c',
            push.x * kbMag,
            push.y * kbMag,
            actor,
            actorBuild,
          );
        }
      }

      this.camera.shake(12, 0.36);
      this.broadcastNetEvent({ kind: 'shake', intensity: 12, duration: 0.36 });
      this.particles.burst(ev.originX, ev.originY, 32, '#4ade80', 70, 270);
      this.particles.addText(ev.originX, ev.originY - 34, '¡FURIA TITÁNICA!', '#fde047', 1.32);
      this.particles.addText(ev.originX, ev.originY - 52, `+${healAmount} HP`, '#4ade80', 1.05);
      this.broadcastNetEvent({ kind: 'burst', x: ev.originX, y: ev.originY, count: 32, color: '#4ade80' });
      this.broadcastNetEvent({
        kind: 'text',
        x: ev.originX,
        y: ev.originY - 34,
        text: '¡FURIA TITÁNICA!',
        color: '#fde047',
        scale: 1.32,
      });
      this.broadcastNetEvent({
        kind: 'text',
        x: ev.originX,
        y: ev.originY - 52,
        text: `+${healAmount} HP`,
        color: '#4ade80',
        scale: 1.05,
      });
      return;
    }

    // Engineer engineer_ult (Fortaleza Orbital)
    const cfg = CHARACTER_CATALOG.engineer.ultimate;
    const baseCfg = CHARACTER_CATALOG.engineer.ability;
    const owned = this.turrets.filter((t) => t.ownerId === ownerId);
    while (owned.length > cfg.maxTotalTurrets - cfg.turretCount) {
      const oldest = owned.shift()!;
      const idx = this.turrets.indexOf(oldest);
      if (idx >= 0) {
        this.particles.burst(
          oldest.x + oldest.w * 0.5,
          oldest.y + oldest.h * 0.5,
          10,
          '#f59e0b',
          35,
          140,
        );
        this.turrets.splice(idx, 1);
      }
    }

    const turretW = 28;
    const turretH = 28;
    const maxHp = Math.max(
      baseCfg.minHp,
      Math.round(stats.maxHp * baseCfg.hpRatio * cfg.turretHpMult),
    );
    const offsets = [-0.55, 0.55];
    for (let i = 0; i < cfg.turretCount; i++) {
      const angle = ev.angle + offsets[i % offsets.length];
      const pos = this.clampWalkableCenter(
        actor.centerX + Math.cos(angle) * 48,
        actor.centerY + Math.sin(angle) * 48,
        actor.centerX,
        actor.centerY,
      );
      this.turrets.push({
        id: this.nextEntityId++,
        ownerId,
        x: pos.x - turretW * 0.5,
        y: pos.y - turretH * 0.5,
        w: turretW,
        h: turretH,
        hp: maxHp,
        maxHp,
        aimAngle: ev.angle,
        fireTimer: 0.12,
        fireInterval: cfg.turretFireInterval,
        range: baseCfg.range * 1.18,
        baseDamage: Math.round(baseCfg.baseDamage * 1.25),
        projectileSpeed: baseCfg.projectileSpeed * 1.15,
        life: cfg.turretDuration,
        maxLife: cfg.turretDuration,
        invulnTimer: 0.4,
        hurtFlashTimer: 0,
        muzzleFlashTimer: 0,
        overcharged: true,
      });
      this.particles.addRing({
        x: pos.x,
        y: pos.y,
        maxRadius: 56,
        color: '#facc15',
        life: 0.42,
        maxLife: 0.42,
      });
      this.broadcastNetEvent({
        kind: 'ring',
        x: pos.x,
        y: pos.y,
        maxRadius: 56,
        color: '#facc15',
        life: 0.42,
      });
    }

    const targets = this.enemies
      .filter((e) => !e.dead)
      .map((enemy) => ({
        enemy,
        dist: Math.hypot(enemy.centerX - ev.originX, enemy.centerY - ev.originY),
      }))
      .sort((a, b) => a.dist - b.dist)
      .slice(0, cfg.beamTargets);
    const beamDmg = Math.max(1, Math.round(cfg.beamDamage * stats.rangedDamageMult));
    const beamStagger = cfg.beamStaggerDuration * stats.controlDurationMult;
    for (const { enemy: target } of targets) {
      const tx = target.centerX;
      const ty = target.centerY;
      target.applyStagger(beamStagger);
      this.lightningBeams.push({
        x1: tx,
        y1: ty - 260,
        x2: tx,
        y2: ty,
        color: '#facc15',
        life: 0.42,
        maxLife: 0.42,
        width: 24,
      });
      this.lightningBeams.push({
        x1: tx,
        y1: ty - 260,
        x2: tx,
        y2: ty,
        color: '#38bdf8',
        life: 0.34,
        maxLife: 0.34,
        width: 12,
      });
      this.particles.addRing({
        x: tx,
        y: ty,
        maxRadius: 52,
        color: '#38bdf8',
        life: 0.36,
        maxLife: 0.36,
      });
      this.particles.burst(tx, ty, 16, '#fde047', 45, 200);
      this.broadcastNetEvent({
        kind: 'lightning',
        x1: tx,
        y1: ty - 260,
        x2: tx,
        y2: ty,
        color: '#facc15',
      });
      this.broadcastNetEvent({
        kind: 'ring',
        x: tx,
        y: ty,
        maxRadius: 52,
        color: '#38bdf8',
        life: 0.36,
      });
      this.applyBonusDamage(target, beamDmg, '#38bdf8', 0, 0, actor, actorBuild);
    }

    this.camera.shake(10, 0.3);
    this.broadcastNetEvent({ kind: 'shake', intensity: 10, duration: 0.3 });
    this.particles.addText(ev.originX, ev.originY - 32, '¡FORTALEZA ORBITAL!', '#fde047', 1.28);
    this.broadcastNetEvent({
      kind: 'text',
      x: ev.originX,
      y: ev.originY - 32,
      text: '¡FORTALEZA ORBITAL!',
      color: '#fde047',
      scale: 1.28,
    });
  }

  private executeClassAbility(
    ev: NonNullable<PlayerUpdateOutput['classAbility']>,
    actor: Player,
    actorBuild: PlayerBuild,
    stats: ComputedStats,
    slot?: CoopPlayerSlot,
  ): void {
    const ownerId = slot?.id ?? 'local';

    if (ev.abilityId === 'shadow_clone') {
      const cfg = CHARACTER_CATALOG.ninja.ability;
      const perpX = -Math.sin(ev.angle);
      const perpY = Math.cos(ev.angle);
      const desiredCx = actor.centerX + perpX * cfg.mirrorDistance;
      const desiredCy = actor.centerY + perpY * cfg.mirrorDistance;
      const altCx = actor.centerX - perpX * cfg.mirrorDistance;
      const altCy = actor.centerY - perpY * cfg.mirrorDistance;
      const pos = this.clampWalkableCenter(
        desiredCx,
        desiredCy,
        actor.centerX,
        actor.centerY,
        altCx,
        altCy,
      );

      // Replace existing clone for the same owner
      this.shadowClones = this.shadowClones.filter((c) => c.ownerId !== ownerId);
      this.shadowClones.push({
        ownerId,
        x: pos.x - actor.w * 0.5,
        y: pos.y - actor.h * 0.5,
        w: actor.w,
        h: actor.h,
        facing: actor.facing,
        aimAngle: actor.aimAngle,
        activeWeapon: actor.activeWeapon,
        comboStep: actor.comboStep,
        attackVisualTimer: 0,
        life: cfg.duration,
        maxLife: cfg.duration,
        damageScale: cfg.damageScale,
      });

      this.sound.playShadowClone();
      this.broadcastNetEvent({ kind: 'sfx', sound: 'shadow_clone' });
      this.particles.addRing({
        x: pos.x,
        y: pos.y,
        maxRadius: 48,
        color: '#6366f1',
        life: 0.36,
        maxLife: 0.36,
      });
      this.particles.burst(pos.x, pos.y, 16, '#818cf8', 35, 160);
      this.particles.addText(pos.x, pos.y - 22, '¡CLON DE SOMBRA!', '#a5b4fc', 1.08);
      this.broadcastNetEvent({
        kind: 'ring',
        x: pos.x,
        y: pos.y,
        maxRadius: 48,
        color: '#6366f1',
        life: 0.36,
      });
      this.broadcastNetEvent({
        kind: 'burst',
        x: pos.x,
        y: pos.y,
        count: 16,
        color: '#818cf8',
      });
      this.broadcastNetEvent({
        kind: 'text',
        x: pos.x,
        y: pos.y - 22,
        text: '¡CLON DE SOMBRA!',
        color: '#a5b4fc',
        scale: 1.08,
      });
      return;
    }

    if (ev.abilityId === 'black_hole') {
      const cfg = CHARACTER_CATALOG.mage.ability;
      const ts = this.level.tileSize;
      const targetX = actor.centerX + Math.cos(ev.angle) * cfg.castRange;
      const targetY = actor.centerY + Math.sin(ev.angle) * cfg.castRange;
      const cx = Math.max(ts + 24, Math.min((this.level.width - 1) * ts - 24, targetX));
      const cy = Math.max(ts + 24, Math.min((this.level.height - 1) * ts - 24, targetY));

      this.blackHoles.push({
        id: this.nextEntityId++,
        ownerId,
        x: cx,
        y: cy,
        radius: 28,
        pullRadius: cfg.pullRadius,
        damageRadius: cfg.damageRadius,
        pullStrength: cfg.pullStrength,
        bossPullMult: cfg.bossPullMult,
        tickTimer: 0.05,
        tickInterval: cfg.tickInterval,
        tickDamage: Math.max(1, Math.round(cfg.tickDamage * stats.elementalDamageMult)),
        collapseDamage: Math.max(1, Math.round(cfg.collapseDamage * stats.elementalDamageMult)),
        life: cfg.duration,
        maxLife: cfg.duration,
      });

      this.sound.playBlackHole();
      this.broadcastNetEvent({ kind: 'sfx', sound: 'black_hole' });
      this.camera.shake(6, 0.22);
      this.particles.addRing({
        x: cx,
        y: cy,
        maxRadius: cfg.pullRadius,
        color: '#a855f7',
        life: 0.45,
        maxLife: 0.45,
      });
      this.particles.burst(cx, cy, 18, '#c084fc', 45, 190);
      this.particles.addText(cx, cy - 24, '¡BLACK HOLE!', '#e9d5ff', 1.15);
      this.broadcastNetEvent({
        kind: 'ring',
        x: cx,
        y: cy,
        maxRadius: cfg.pullRadius,
        color: '#a855f7',
        life: 0.45,
      });
      this.broadcastNetEvent({
        kind: 'burst',
        x: cx,
        y: cy,
        count: 18,
        color: '#c084fc',
      });
      this.broadcastNetEvent({
        kind: 'text',
        x: cx,
        y: cy - 24,
        text: '¡BLACK HOLE!',
        color: '#e9d5ff',
        scale: 1.15,
      });
      return;
    }

    if (ev.abilityId === 'orc_roar') {
      const cfg = CHARACTER_CATALOG.orc.ability;
      const radius = cfg.radius * stats.elementalReactionRadiusMult;
      const staggerDur = cfg.staggerDuration * stats.controlDurationMult;
      const kbMag = cfg.knockback * stats.knockbackMult;

      this.sound.playOrcRoar();
      this.broadcastNetEvent({ kind: 'sfx', sound: 'orc_roar' });
      this.camera.shake(9, 0.24);
      this.particles.addRing({
        x: ev.originX,
        y: ev.originY,
        maxRadius: radius,
        color: '#22c55e',
        life: 0.45,
        maxLife: 0.45,
      });
      this.particles.addRing({
        x: ev.originX,
        y: ev.originY,
        maxRadius: radius * 0.65,
        color: '#fb923c',
        life: 0.34,
        maxLife: 0.34,
      });
      this.particles.burst(ev.originX, ev.originY, 22, '#4ade80', 60, 240);
      this.particles.addText(ev.originX, ev.originY - 26, '¡GRITO ORKO!', '#4ade80', 1.22);
      this.broadcastNetEvent({
        kind: 'ring',
        x: ev.originX,
        y: ev.originY,
        maxRadius: radius,
        color: '#22c55e',
        life: 0.45,
      });
      this.broadcastNetEvent({
        kind: 'ring',
        x: ev.originX,
        y: ev.originY,
        maxRadius: radius * 0.65,
        color: '#fb923c',
        life: 0.34,
      });
      this.broadcastNetEvent({
        kind: 'text',
        x: ev.originX,
        y: ev.originY - 26,
        text: '¡GRITO ORKO!',
        color: '#4ade80',
        scale: 1.22,
      });

      for (const enemy of this.enemies) {
        if (enemy.dead) continue;
        const dx = enemy.centerX - ev.originX;
        const dy = enemy.centerY - ev.originY;
        const dist = Math.hypot(dx, dy);
        if (dist <= radius + (enemy.w + enemy.h) * 0.25) {
          enemy.applyStagger(staggerDur);
          const push = normalize(dx, dy);
          this.particles.addText(enemy.centerX, enemy.y - 26, '¡ATURDIDO!', '#fde047', 0.92);
          this.applyBonusDamage(
            enemy,
            cfg.shockDamage,
            '#22c55e',
            push.x * kbMag,
            push.y * kbMag,
            actor,
            actorBuild,
          );
        }
      }
      return;
    }

    // Engineer deploy_turret
    const cfg = CHARACTER_CATALOG.engineer.ability;
    const owned = this.turrets.filter((t) => t.ownerId === ownerId);
    while (owned.length >= cfg.maxActive) {
      const oldest = owned.shift()!;
      const idx = this.turrets.indexOf(oldest);
      if (idx >= 0) {
        this.particles.burst(
          oldest.x + oldest.w * 0.5,
          oldest.y + oldest.h * 0.5,
          10,
          '#f59e0b',
          35,
          140,
        );
        this.turrets.splice(idx, 1);
      }
    }

    const deployCx = actor.centerX + Math.cos(ev.angle) * 42;
    const deployCy = actor.centerY + Math.sin(ev.angle) * 42;
    const pos = this.clampWalkableCenter(deployCx, deployCy, actor.centerX, actor.centerY);
    const turretW = 28;
    const turretH = 28;
    const maxHp = Math.max(cfg.minHp, Math.round(stats.maxHp * cfg.hpRatio));

    this.turrets.push({
      id: this.nextEntityId++,
      ownerId,
      x: pos.x - turretW * 0.5,
      y: pos.y - turretH * 0.5,
      w: turretW,
      h: turretH,
      hp: maxHp,
      maxHp,
      aimAngle: ev.angle,
      fireTimer: 0.25,
      fireInterval: cfg.fireInterval,
      range: cfg.range,
      baseDamage: cfg.baseDamage,
      projectileSpeed: cfg.projectileSpeed,
      life: cfg.duration,
      maxLife: cfg.duration,
      invulnTimer: 0,
      hurtFlashTimer: 0,
      muzzleFlashTimer: 0,
    });

    this.sound.playTurretDeploy();
    this.broadcastNetEvent({ kind: 'sfx', sound: 'turret_deploy' });
    this.particles.addRing({
      x: pos.x,
      y: pos.y,
      maxRadius: 44,
      color: '#38bdf8',
      life: 0.36,
      maxLife: 0.36,
    });
    this.particles.burst(pos.x, pos.y, 14, '#f59e0b', 35, 160);
    this.particles.addText(pos.x, pos.y - 22, '¡TORRETA LISTA!', '#fbbf24', 1.05);
    this.broadcastNetEvent({
      kind: 'ring',
      x: pos.x,
      y: pos.y,
      maxRadius: 44,
      color: '#38bdf8',
      life: 0.36,
    });
    this.broadcastNetEvent({
      kind: 'burst',
      x: pos.x,
      y: pos.y,
      count: 14,
      color: '#f59e0b',
    });
    this.broadcastNetEvent({
      kind: 'text',
      x: pos.x,
      y: pos.y - 22,
      text: '¡TORRETA LISTA!',
      color: '#fbbf24',
      scale: 1.05,
    });
  }

  private replicateActionForClone(
    clone: ShadowCloneState,
    playerOut: PlayerUpdateOutput,
    actor: Player,
    actorBuild: PlayerBuild,
    stats: ComputedStats,
  ): void {
    const scale = clone.damageScale;
    const cloneCx = clone.x + clone.w * 0.5;
    const cloneCy = clone.y + clone.h * 0.5;
    const dx = cloneCx - actor.centerX;
    const dy = cloneCy - actor.centerY;

    clone.attackVisualTimer = Math.max(clone.attackVisualTimer, actor.attackVisualTimer, 0.16);
    clone.facing = actor.facing;
    clone.aimAngle = actor.aimAngle;
    clone.activeWeapon = actor.activeWeapon;
    clone.comboStep = actor.comboStep;

    if (playerOut.attack) {
      const atk = playerOut.attack;
      const cloneAtk: AttackEvent = {
        ...atk,
        originX: atk.originX + dx,
        originY: atk.originY + dy,
        tipX: atk.tipX !== undefined ? atk.tipX + dx : undefined,
        tipY: atk.tipY !== undefined ? atk.tipY + dy : undefined,
        baseDamage: Math.max(1, Math.round(atk.baseDamage * scale)),
        sweetspotBaseDamage:
          atk.sweetspotBaseDamage !== undefined
            ? Math.max(1, Math.round(atk.sweetspotBaseDamage * scale))
            : undefined,
      };
      this.resolveMeleeAttack(cloneAtk, stats, actor, actorBuild);
    }

    if (playerOut.special) {
      const sp = playerOut.special;
      const scaledBase = Math.max(1, Math.round(sp.baseDamage * scale));
      const cloneSpecial: SpecialEvent =
        sp.kind === 'whip_flurry_strike'
          ? {
              ...sp,
              originX: sp.originX + dx,
              originY: sp.originY + dy,
              tipX: sp.tipX + dx,
              tipY: sp.tipY + dy,
              baseDamage: scaledBase,
              sweetspotBaseDamage: Math.max(1, Math.round(sp.sweetspotBaseDamage * scale)),
            }
          : {
              ...sp,
              originX: sp.originX + dx,
              originY: sp.originY + dy,
              baseDamage: scaledBase,
            };
      this.resolveSpecialEvent(cloneSpecial, stats, actor, actorBuild);
    }

    if (playerOut.magic) {
      const cloneMagic: MagicCastEvent = {
        ...playerOut.magic,
        originX: playerOut.magic.originX + dx,
        originY: playerOut.magic.originY + dy,
      };
      this.resolveMagicCast(cloneMagic, stats, actor, actorBuild, scale, true);
    }

    if (playerOut.shoot) {
      const s = playerOut.shoot;
      const elem = actorBuild.getWeaponElement(actor.activeWeapon);
      const color = this.getElementAccent(elem) ?? '#818cf8';
      this.projectiles.push({
        id: this.nextEntityId++,
        x: s.x + dx,
        y: s.y + dy,
        vx: s.vx,
        vy: s.vy,
        radius: 6,
        damage: Math.max(1, Math.round(s.baseDamage * scale)),
        fromPlayer: true,
        life: 1.4,
        maxLife: 1.4,
        color,
        gravity: 0,
        pierce: 0,
        element: elem,
        hitIds: new Set(),
      });
      this.particles.burst(s.x + dx, s.y + dy, 4, color, 25, 95, 2, 3, 0, 0.08, 0.2);
    }
  }

  private damageTurret(turret: EngineerTurret, amount: number): void {
    if (turret.hp <= 0 || turret.life <= 0 || turret.invulnTimer > 0) return;
    const cx = turret.x + turret.w * 0.5;
    const cy = turret.y + turret.h * 0.5;
    turret.hp = Math.max(0, turret.hp - amount);
    turret.invulnTimer = 0.35;
    turret.hurtFlashTimer = 0.14;
    this.particles.burst(cx, cy, 6, '#fb923c', 30, 120);
    if (turret.hp <= 0) {
      this.particles.burst(cx, cy, 16, '#f59e0b', 45, 190);
      this.particles.addText(cx, turret.y - 14, '¡TORRETA DESTRUIDA!', '#fb923c', 1.0);
      this.broadcastNetEvent({
        kind: 'burst',
        x: cx,
        y: cy,
        count: 16,
        color: '#f59e0b',
      });
      this.broadcastNetEvent({
        kind: 'text',
        x: cx,
        y: turret.y - 14,
        text: '¡TORRETA DESTRUIDA!',
        color: '#fb923c',
        scale: 1.0,
      });
    }
  }

  private updateClassEntities(dt: number): void {
    // 1. Update Ninja Shadow Clones
    const mirrorDist = CHARACTER_CATALOG.ninja.ability.mirrorDistance;
    for (let i = this.shadowClones.length - 1; i >= 0; i--) {
      const clone = this.shadowClones[i];
      clone.life -= dt;
      if (clone.attackVisualTimer > 0) {
        clone.attackVisualTimer = Math.max(0, clone.attackVisualTimer - dt);
      }
      const owner = this.resolveOwnerActor(clone.ownerId);
      const ownerAlive =
        owner.slot ? owner.slot.connected && owner.slot.lifeState === 'alive' : owner.actor.hp > 0;
      if (clone.life <= 0 || !ownerAlive) {
        this.particles.burst(
          clone.x + clone.w * 0.5,
          clone.y + clone.h * 0.5,
          10,
          '#6366f1',
          25,
          120,
        );
        this.shadowClones.splice(i, 1);
        continue;
      }

      const perpX = -Math.sin(owner.actor.aimAngle);
      const perpY = Math.cos(owner.actor.aimAngle);
      const side = clone.mirrorSide ?? 1;
      const pos = this.clampWalkableCenter(
        owner.actor.centerX + perpX * mirrorDist * side,
        owner.actor.centerY + perpY * mirrorDist * side,
        owner.actor.centerX,
        owner.actor.centerY,
        owner.actor.centerX - perpX * mirrorDist * side,
        owner.actor.centerY - perpY * mirrorDist * side,
      );
      clone.x = pos.x - clone.w * 0.5;
      clone.y = pos.y - clone.h * 0.5;
      clone.facing = owner.actor.facing;
      clone.aimAngle = owner.actor.aimAngle;
      clone.activeWeapon = owner.actor.activeWeapon;
      clone.comboStep = owner.actor.comboStep;
    }

    // 2. Update Mage Black Holes
    const ts = this.level.tileSize;
    const maxWorldX = (this.level.width - 1) * ts;
    const maxWorldY = (this.level.height - 1) * ts;
    for (let i = this.blackHoles.length - 1; i >= 0; i--) {
      const bh = this.blackHoles[i];
      bh.life -= dt;
      const owner = this.resolveOwnerActor(bh.ownerId);

      // Gravity pull on all living enemies inside pullRadius
      for (const enemy of this.enemies) {
        if (enemy.dead) continue;
        const dx = bh.x - enemy.centerX;
        const dy = bh.y - enemy.centerY;
        const dist = Math.hypot(dx, dy);
        if (dist > 6 && dist <= bh.pullRadius) {
          const pullDir = normalize(dx, dy);
          const isBoss = isBossEnemyKind(enemy.kind);
          const freezeFactor = enemy.frozen ? 0.35 : 1.0;
          const strength = bh.pullStrength * (isBoss ? bh.bossPullMult : 1.0) * freezeFactor;
          const step = Math.min(dist - 4, strength * dt);
          enemy.x = Math.max(ts + 1, Math.min(maxWorldX - enemy.w - 1, enemy.x + pullDir.x * step));
          enemy.y = Math.max(ts + 1, Math.min(maxWorldY - enemy.h - 1, enemy.y + pullDir.y * step));
        }
      }

      if (bh.life <= 0) {
        this.particles.addRing({
          x: bh.x,
          y: bh.y,
          maxRadius: bh.damageRadius * 1.25,
          color: '#c084fc',
          life: 0.45,
          maxLife: 0.45,
        });
        this.particles.burst(bh.x, bh.y, 24, '#a855f7', 55, 240);
        this.particles.addText(bh.x, bh.y - 20, '¡COLAPSO!', '#f0abfc', 1.15);
        this.broadcastNetEvent({
          kind: 'ring',
          x: bh.x,
          y: bh.y,
          maxRadius: bh.damageRadius * 1.25,
          color: '#c084fc',
          life: 0.45,
        });
        this.broadcastNetEvent({
          kind: 'burst',
          x: bh.x,
          y: bh.y,
          count: 24,
          color: '#a855f7',
        });
        this.broadcastNetEvent({
          kind: 'text',
          x: bh.x,
          y: bh.y - 20,
          text: '¡COLAPSO!',
          color: '#f0abfc',
          scale: 1.15,
        });
        this.camera.shake(7, 0.2);
        this.applyAoEDamage(
          bh.x,
          bh.y,
          bh.damageRadius,
          bh.collapseDamage,
          '#c084fc',
          owner.actor,
          owner.actorBuild,
        );
        this.blackHoles.splice(i, 1);
        continue;
      }

      bh.tickTimer -= dt;
      if (bh.tickTimer <= 0) {
        bh.tickTimer += bh.tickInterval;
        this.applyAoEDamage(
          bh.x,
          bh.y,
          bh.damageRadius,
          bh.tickDamage,
          '#a855f7',
          owner.actor,
          owner.actorBuild,
        );
      }
    }

    // 3. Update Engineer Turrets
    for (let i = this.turrets.length - 1; i >= 0; i--) {
      const turret = this.turrets[i];
      turret.life -= dt;
      if (turret.invulnTimer > 0) turret.invulnTimer = Math.max(0, turret.invulnTimer - dt);
      if (turret.hurtFlashTimer > 0) {
        turret.hurtFlashTimer = Math.max(0, turret.hurtFlashTimer - dt);
      }
      if (turret.muzzleFlashTimer > 0) {
        turret.muzzleFlashTimer = Math.max(0, turret.muzzleFlashTimer - dt);
      }

      if (turret.hp <= 0 || turret.life <= 0) {
        if (turret.life <= 0 && turret.hp > 0) {
          this.particles.burst(
            turret.x + turret.w * 0.5,
            turret.y + turret.h * 0.5,
            10,
            '#38bdf8',
            30,
            140,
          );
        }
        this.turrets.splice(i, 1);
        continue;
      }

      const tx = turret.x + turret.w * 0.5;
      const ty = turret.y + turret.h * 0.5;
      let nearest: Enemy | null = null;
      let nearestDist = turret.range;
      for (const enemy of this.enemies) {
        if (enemy.dead) continue;
        const d = Math.hypot(enemy.centerX - tx, enemy.centerY - ty);
        if (d <= nearestDist) {
          nearestDist = d;
          nearest = enemy;
        }
      }

      if (nearest) {
        turret.aimAngle = Math.atan2(nearest.centerY - ty, nearest.centerX - tx);
      }

      turret.fireTimer -= dt;
      if (turret.fireTimer <= 0 && nearest) {
        const owner = this.resolveOwnerActor(turret.ownerId);
        const fireInterval = turret.fireInterval * owner.stats.attackCooldownMult;
        turret.fireTimer = Math.max(0.12, fireInterval);
        turret.muzzleFlashTimer = 0.12;

        const elem = owner.actorBuild.getWeaponElement(owner.actor.activeWeapon);
        const color =
          this.getElementAccent(elem) ?? (turret.overcharged ? '#38bdf8' : '#f59e0b');
        const ca = Math.cos(turret.aimAngle);
        const sa = Math.sin(turret.aimAngle);
        const pid = this.nextEntityId++;
        this.turretProjectileOwners.set(pid, turret.ownerId);
        this.projectiles.push({
          id: pid,
          x: tx + ca * 16,
          y: ty + sa * 16,
          vx: ca * turret.projectileSpeed,
          vy: sa * turret.projectileSpeed,
          radius: turret.overcharged ? 7.5 : 6,
          damage: turret.baseDamage,
          fromPlayer: true,
          life: 1.2,
          maxLife: 1.2,
          color,
          gravity: 0,
          pierce: turret.overcharged ? 2 : 0,
          element: elem,
          hitIds: new Set(),
          shape: 'orb',
        });
        this.sound.playShoot();
        this.particles.burst(
          tx + ca * 16,
          ty + sa * 16,
          turret.overcharged ? 6 : 4,
          turret.overcharged ? '#38bdf8' : '#fde047',
          25,
          95,
          1.5,
          3,
          0,
          0.06,
          0.16,
        );
      }
    }
  }

  private updateCoopRevives(dt: number): void {
    const aliveSlots = this.coopSlots.filter((s) => s.connected && s.lifeState === 'alive');
    for (const downed of this.coopSlots) {
      if (!downed.connected || downed.lifeState !== 'downed') continue;
      let rescuerNear = false;
      for (const alive of aliveSlots) {
        const dist = Math.hypot(
          alive.player.centerX - downed.player.centerX,
          alive.player.centerY - downed.player.centerY,
        );
        if (dist <= REVIVE_RADIUS_PX) {
          rescuerNear = true;
          break;
        }
      }
      if (rescuerNear) {
        downed.reviveProgress = Math.min(1, downed.reviveProgress + dt / REVIVE_DURATION_SEC);
        if (downed.reviveProgress >= 1) {
          downed.lifeState = 'alive';
          downed.reviveProgress = 0;
          downed.player.hp = Math.max(1, Math.round(downed.player.maxHp * REVIVE_HP_RATIO));
          downed.player.invulnTimer = 1.6;
          this.sound.playCheckpoint();
          this.broadcastNetEvent({ kind: 'sfx', sound: 'checkpoint' });
          this.particles.addRing({
            x: downed.player.centerX,
            y: downed.player.centerY,
            maxRadius: 60,
            color: '#4ade80',
            life: 0.45,
            maxLife: 0.45,
          });
          this.particles.addText(downed.player.centerX, downed.player.y - 16, '¡REVIVIDO!', '#4ade80', 1.1);
          this.broadcastNetEvent({
            kind: 'ring',
            x: downed.player.centerX,
            y: downed.player.centerY,
            maxRadius: 60,
            color: '#4ade80',
            life: 0.45,
          });
          this.broadcastNetEvent({
            kind: 'text',
            x: downed.player.centerX,
            y: downed.player.y - 16,
            text: '¡REVIVIDO!',
            color: '#4ade80',
            scale: 1.1,
          });
        }
      } else if (downed.reviveProgress > 0) {
        downed.reviveProgress = Math.max(0, downed.reviveProgress - dt * 0.35);
      }
    }
  }

  private damageSlot(
    slot: CoopPlayerSlot,
    amount: number,
    fromX: number,
    fromY: number,
    invulnDuration: number,
  ): void {
    if (!slot.connected || slot.lifeState === 'downed') return;
    if (
      !slot.player.isDashing() &&
      slot.player.invulnTimer <= 0 &&
      slot.build.tryAbsorbHitWithShield()
    ) {
      slot.player.invulnTimer = 0.75;
      this.grantUltimateCharge(slot.player, ULTIMATE_CHARGE_RULES.shieldBlock, slot.isHost);
      this.sound.playShieldBlock();
      this.broadcastNetEvent({ kind: 'sfx', sound: 'shield_block' });
      if (slot.isHost) {
        this.camera.shake(4, 0.12);
      }
      this.particles.addRing({
        x: slot.player.centerX,
        y: slot.player.centerY,
        maxRadius: 48,
        color: '#c084fc',
        life: 0.38,
        maxLife: 0.38,
      });
      this.particles.burst(slot.player.centerX, slot.player.centerY, 14, '#e0f2fe', 45, 160);
      this.particles.addText(slot.player.centerX, slot.player.y - 16, '¡ESCUDO!', '#e0f2fe', 1.15);
      this.broadcastNetEvent({
        kind: 'ring',
        x: slot.player.centerX,
        y: slot.player.centerY,
        maxRadius: 48,
        color: '#c084fc',
        life: 0.38,
      });
      this.broadcastNetEvent({
        kind: 'burst',
        x: slot.player.centerX,
        y: slot.player.centerY,
        count: 14,
        color: '#e0f2fe',
      });
      this.broadcastNetEvent({
        kind: 'text',
        x: slot.player.centerX,
        y: slot.player.y - 16,
        text: '¡ESCUDO!',
        color: '#e0f2fe',
        scale: 1.15,
      });
      return;
    }
    const hurt = slot.player.takeDamage(amount, fromX, fromY, invulnDuration);
    if (!hurt) return;
    this.grantUltimateCharge(slot.player, ULTIMATE_CHARGE_RULES.hurt, slot.isHost);
    this.sound.playPlayerHurt();
    this.broadcastNetEvent({ kind: 'sfx', sound: 'player_hurt' });
    if (slot.isHost) {
      this.comboCount = 0;
      this.hurtVignetteTimer = 0.38;
      this.camera.shake(7.5, 0.18);
    }
    this.particles.burst(slot.player.centerX, slot.player.centerY, 14, '#fb7185');
    this.particles.addText(slot.player.centerX, slot.player.y - 10, `-${amount}`, '#fda4af', 1.1);
    this.broadcastNetEvent({
      kind: 'burst',
      x: slot.player.centerX,
      y: slot.player.centerY,
      count: 14,
      color: '#fb7185',
    });
    this.broadcastNetEvent({
      kind: 'text',
      x: slot.player.centerX,
      y: slot.player.y - 10,
      text: `-${amount}`,
      color: '#fda4af',
      scale: 1.1,
    });
    if (slot.player.hp <= 0) {
      slot.player.hp = 0;
      slot.lifeState = 'downed';
      slot.reviveProgress = 0;
      this.particles.addText(slot.player.centerX, slot.player.y - 24, '¡ABATIDO!', '#fb7185', 1.15);
      this.broadcastNetEvent({
        kind: 'text',
        x: slot.player.centerX,
        y: slot.player.y - 24,
        text: '¡ABATIDO!',
        color: '#fb7185',
        scale: 1.15,
      });
      const anyAlive = this.coopSlots.some((s) => s.connected && s.lifeState === 'alive');
      if (!anyAlive) {
        this.enterEndState('gameover');
        this.broadcastWorldSnapshot();
      }
    }
  }

  private enterCoopUpgradeShop(): void {
    if (this.bossChest) {
      for (const slot of this.coopSlots) {
        if (!slot.connected || slot.chestClaimed) continue;
        const autoChoice =
          slot.build.rollChestRelicChoices(1, {
            arenaNumber: this.arenaNumber,
            tier: this.bossChest.tier,
          })[0] ?? null;
        this.applyLocalRelicClaim(autoChoice, slot.player, slot.build);
        slot.chestClaimed = true;
        slot.pendingChestChoices = null;
        this.bossChest.claimedIds.add(slot.id);
      }
      this.updateBossChestOpenedState();
    }
    this.relicChestModal.close();
    this.chestKeyQueue = [];

    const totalAliveHp = this.coopSlots
      .filter((s) => s.connected && s.lifeState === 'alive')
      .reduce((sum, s) => sum + s.player.hp, 0);
    this.score += getArenaClearScoreBonus(this.arenaNumber, totalAliveHp);
    const clearOrbs = getArenaClearOrbBonus(this.arenaNumber);
    for (const slot of this.coopSlots) {
      if (slot.connected) {
        slot.build.addOrbs(clearOrbs);
        slot.ready = false;
        if (!slot.isHost) {
          this.coopTransport.sendTo(slot.id, {
            type: 'shop_state',
            build: serializeBuild(slot.build),
          });
        }
      } else {
        slot.ready = true;
      }
    }
    this.sound.playLevelClear();
    this.broadcastNetEvent({ kind: 'sfx', sound: 'level_clear' });
    this.coopPortalCountdown = 0;
    this.coopShopTimer = 45;
    this.coopLocalPaused = false;
    this.mode = 'upgrade';
    this.upgradeKeyQueue = [];
    this.input.consumeClick();
    this.input.consumeQueued();
    this.broadcastWorldSnapshot();
  }

  private checkCoopShopAdvance(): void {
    if (this.coopRole !== 'host' || this.mode !== 'upgrade') return;
    const connected = this.coopSlots.filter((s) => s.connected);
    if (connected.length > 0 && connected.every((s) => s.ready)) {
      this.advanceCoopArenaFromShop();
    } else {
      this.broadcastWorldSnapshot();
    }
  }

  private advanceCoopArenaFromShop(): void {
    if (this.coopRole !== 'host') return;
    const prevHp = this.player.hp;
    const prevWeapon = this.player.activeWeapon;
    this.loadArena(this.arenaNumber + 1, false, prevHp, prevWeapon);
    this.mode = 'playing';
    this.upgradeKeyQueue = [];
    this.input.consumeClick();
    this.input.consumeQueued();
    this.coopTransport.broadcast({
      type: 'arena_change',
      arenaNumber: this.arenaNumber,
      runSeed: this.runSeed,
    });
    this.broadcastWorldSnapshot();
  }

  private tickHostSnapshotBroadcast(dt: number): void {
    this.coopSnapshotAccum += dt;
    if (this.coopSnapshotAccum < 0.05) return;
    this.coopSnapshotAccum = 0;
    this.broadcastWorldSnapshot();
  }

  private broadcastWorldSnapshot(): void {
    if (this.coopRole !== 'host') return;
    this.coopSnapshotTick += 1;
    const players: NetPlayerSnapshot[] = this.coopSlots.map((slot) => ({
      id: slot.id,
      slotIndex: slot.slotIndex,
      name: slot.name,
      nameColor: slot.nameColor,
      x: Math.round(slot.player.x * 10) / 10,
      y: Math.round(slot.player.y * 10) / 10,
      vx: Math.round(slot.player.vx),
      vy: Math.round(slot.player.vy),
      hp: Math.round(slot.player.hp),
      maxHp: Math.round(slot.player.maxHp),
      energy: Math.round(slot.player.energy),
      maxEnergy: Math.round(slot.player.maxEnergy),
      aimAngle: Math.round(slot.player.aimAngle * 1000) / 1000,
      facing: slot.player.facing,
      activeWeapon: slot.player.activeWeapon,
      activeElement: slot.build.getWeaponElement(slot.player.activeWeapon),
      comboStep: slot.player.comboStep,
      dashTimer: Math.round(slot.player.dashTimer * 100) / 100,
      invulnTimer: Math.round(slot.player.invulnTimer * 100) / 100,
      hurtStunTimer: Math.round(slot.player.hurtStunTimer * 100) / 100,
      attackVisualTimer: Math.round(slot.player.attackVisualTimer * 100) / 100,
      specialCooldown: Math.round(slot.player.getSpecialCooldown() * 100) / 100,
      dashCooldown: Math.round(slot.player.getDashCooldown() * 100) / 100,
      lifeState: slot.lifeState,
      reviveProgress: Math.round(slot.reviveProgress * 100) / 100,
      connected: slot.connected,
      characterId: slot.characterId,
      classAbilityCooldown: Math.round(slot.player.getClassAbilityCooldown() * 100) / 100,
      orcRoarActive: slot.player.isOrcRoarActive(),
      ultimateCharge: Math.round(slot.player.ultimateCharge * 10) / 10,
      orcUltActive: slot.player.isOrcUltActive(),
    }));

    const enemies: NetEnemySnapshot[] = this.enemies
      .filter((e) => !e.dead)
      .map((e) => ({
        id: e.id,
        kind: e.kind,
        levelId: e.levelId,
        enemyLevel: e.enemyLevel,
        x: Math.round(e.x * 10) / 10,
        y: Math.round(e.y * 10) / 10,
        vx: Math.round(e.vx),
        vy: Math.round(e.vy),
        hp: Math.round(e.hp),
        maxHp: Math.round(e.maxHp),
        facing: e.facing,
        jumpZ: Math.round(e.jumpZ * 10) / 10,
        hurtFlashTimer: Math.round(e.hurtFlashTimer * 100) / 100,
        acidTimer: Math.round(e.acidTimer * 100) / 100,
        burnTimer: Math.round(e.burnTimer * 100) / 100,
        chillTimer: Math.round(e.chillTimer * 100) / 100,
        freezeTimer: Math.round(e.freezeTimer * 100) / 100,
      }));

    const projectiles: NetProjectileSnapshot[] = this.projectiles.map((p) => ({
      id: p.id,
      x: Math.round(p.x * 10) / 10,
      y: Math.round(p.y * 10) / 10,
      vx: Math.round(p.vx),
      vy: Math.round(p.vy),
      radius: p.radius,
      color: p.color,
      fromPlayer: p.fromPlayer,
      shape: p.shape,
      angle: p.angle,
      arcWidth: p.arcWidth,
      life: Math.round(p.life * 100) / 100,
      maxLife: Math.round(p.maxLife * 100) / 100,
    }));

    const pickups: NetPickupSnapshot[] = this.pickups
      .filter((p) => !p.collected)
      .map((p, idx) => ({
        id: idx + 1,
        kind: p.kind,
        x: Math.round(p.x),
        y: Math.round(p.y),
      }));

    const shopReadyIds = this.coopSlots
      .filter((s) => s.connected && s.ready)
      .map((s) => s.id);

    this.coopTransport.broadcast({
      type: 'world_snapshot',
      tick: this.coopSnapshotTick,
      mode: this.mode,
      arenaNumber: this.arenaNumber,
      waveIndex: this.waveIndex,
      waveTotal: this.level.waves.length,
      arenaCleared: this.arenaCleared,
      score: this.score,
      portalCountdown: Math.round(this.coopPortalCountdown * 10) / 10,
      players,
      enemies,
      projectiles,
      pickups,
      shopReadyIds,
      shopTimerSec: Math.round(this.coopShopTimer),
      bossChest: this.bossChest
        ? {
            x: Math.round(this.bossChest.x),
            y: Math.round(this.bossChest.y),
            claimedIds: Array.from(this.bossChest.claimedIds),
            tier: this.bossChest.tier,
          }
        : null,
      redBossOrb: this.redBossOrb
        ? {
            x: Math.round(this.redBossOrb.x),
            y: Math.round(this.redBossOrb.y),
            activated: this.redBossOrb.activated,
          }
        : null,
      blackHoles: this.blackHoles.map((bh) => ({
        id: bh.id,
        x: Math.round(bh.x),
        y: Math.round(bh.y),
        radius: Math.round(bh.radius),
        pullRadius: Math.round(bh.pullRadius),
        life: Math.round(bh.life * 100) / 100,
        maxLife: Math.round(bh.maxLife * 100) / 100,
      })),
      turrets: this.turrets.map((t) => ({
        id: t.id,
        ownerId: t.ownerId,
        x: Math.round(t.x * 10) / 10,
        y: Math.round(t.y * 10) / 10,
        hp: Math.round(t.hp),
        maxHp: Math.round(t.maxHp),
        aimAngle: Math.round(t.aimAngle * 1000) / 1000,
        life: Math.round(t.life * 100) / 100,
        maxLife: Math.round(t.maxLife * 100) / 100,
        hurtFlashTimer: Math.round(t.hurtFlashTimer * 100) / 100,
        muzzleFlashTimer: Math.round(t.muzzleFlashTimer * 100) / 100,
        overcharged: Boolean(t.overcharged),
      })),
      shadowClones: this.shadowClones.map((c) => ({
        ownerId: c.ownerId,
        x: Math.round(c.x * 10) / 10,
        y: Math.round(c.y * 10) / 10,
        facing: c.facing,
        aimAngle: Math.round(c.aimAngle * 1000) / 1000,
        activeWeapon: c.activeWeapon,
        comboStep: c.comboStep,
        activeElement: this.resolveOwnerActor(c.ownerId).actorBuild.getWeaponElement(c.activeWeapon),
        attackVisualTimer: Math.round(c.attackVisualTimer * 100) / 100,
        life: Math.round(c.life * 100) / 100,
        maxLife: Math.round(c.maxLife * 100) / 100,
      })),
    });
  }

  private updateCoopClient(dt: number): void {
    if (this.waveBannerTimer > 0) {
      this.waveBannerTimer = Math.max(0, this.waveBannerTimer - dt);
    }
    this.particles.update(dt);

    const snap = this.interpolator.sample();
    if (snap) {
      const seenEnemyIds = new Set<number>();
      for (const eSnap of snap.enemies) {
        seenEnemyIds.add(eSnap.id);
        let enemy = this.clientEnemyCache.get(eSnap.id);
        if (!enemy) {
          enemy = new Enemy(
            eSnap.id,
            eSnap.kind,
            eSnap.x,
            eSnap.y,
            eSnap.levelId,
            eSnap.enemyLevel,
            this.getActivePlayerCount(),
          );
          this.clientEnemyCache.set(eSnap.id, enemy);
        }
        enemy.x = eSnap.x;
        enemy.y = eSnap.y;
        enemy.vx = eSnap.vx;
        enemy.vy = eSnap.vy;
        enemy.hp = eSnap.hp;
        enemy.maxHp = eSnap.maxHp;
        enemy.facing = eSnap.facing;
        enemy.jumpZ = eSnap.jumpZ;
        enemy.hurtFlashTimer = eSnap.hurtFlashTimer;
        enemy.acidTimer = eSnap.acidTimer;
        enemy.burnTimer = eSnap.burnTimer;
        enemy.chillTimer = eSnap.chillTimer;
        enemy.freezeTimer = eSnap.freezeTimer;
      }
      for (const id of Array.from(this.clientEnemyCache.keys())) {
        if (!seenEnemyIds.has(id)) {
          this.clientEnemyCache.delete(id);
        }
      }

      const localSnap = snap.players.find((p) => p.id === this.coopLocalPlayerId);
      if (localSnap) {
        const prevLocalHp = this.player.hp;
        applyPlayerSnapshotToEntity(this.player, localSnap);
        if (localSnap.hp < prevLocalHp) {
          this.hurtVignetteTimer = 0.38;
        }
        if (localSnap.characterId) {
          this.player.characterId = localSnap.characterId;
        }
        if (localSnap.classAbilityCooldown !== undefined) {
          this.player.classAbilityCooldown = localSnap.classAbilityCooldown;
        }
        if (localSnap.ultimateCharge !== undefined) {
          this.player.ultimateCharge = localSnap.ultimateCharge;
        }
        this.player.orcRoarBuffTimer = localSnap.orcRoarActive ? 0.2 : 0;
        this.player.orcUltBuffTimer = localSnap.orcUltActive ? 0.2 : 0;
        this.player.animTime += dt;
        const ts = this.level.tileSize;
        this.camera.update(
          dt,
          this.player.centerX,
          this.player.centerY,
          Math.cos(this.player.aimAngle) * 45,
          Math.sin(this.player.aimAngle) * 35,
          this.level.width * ts,
          this.level.height * ts,
        );
      }
    }

    if (this.mode === 'upgrade') {
      this.updateUpgradeMenu();
      this.input.consumeQueued();
      return;
    }

    if (this.relicChestModal.isOpen) {
      this.updateRelicChestModal();
      this.input.consumeQueued();
      return;
    }

    if (this.mode === 'gameover' || this.mode === 'victory') {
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
        if (action === 'menu') {
          this.sound.playCheckpoint();
          this.leaveCoopRoom(true);
          this.input.consumeQueued();
          return;
        }
      }
      if (this.input.isPressed('pause')) {
        this.leaveCoopRoom(true);
      }
      this.input.consumeQueued();
      return;
    }

    if (this.coopLocalPaused) {
      this.updatePausedMenu();
      this.input.consumeQueued();
      return;
    }

    if (this.input.isPressed('pause')) {
      this.pauseMenu.reset();
      this.pauseKeyQueue = [];
      this.coopLocalPaused = true;
      this.input.consumeQueued();
      this.input.consumeClick();
      return;
    }

    if (
      this.input.isPressed('menu') &&
      this.clientRedBossOrb &&
      !this.clientRedBossOrb.activated &&
      Math.hypot(
        this.player.centerX - this.clientRedBossOrb.x,
        this.player.centerY - this.clientRedBossOrb.y,
      ) <= 92
    ) {
      this.coopTransport.sendToHost({ type: 'activate_red_orb' });
    }

    const pendingClick = this.input.consumeClick();
    this.tryActivateRedOrbFromTouchClick(pendingClick);
    this.updateTouchAutoAim();

    const moveVec = this.input.getMoveVector();
    let aimAngle = this.player.aimAngle;
    if (this.input.virtualAimAngle !== null) {
      aimAngle = this.input.virtualAimAngle;
    } else if (!this.input.touchMode && this.input.hasMouseMoved) {
      const targetX = this.camera.x + this.input.mouseX;
      const targetY = this.camera.y + this.input.mouseY;
      const dx = targetX - this.player.centerX;
      const dy = targetY - this.player.centerY;
      if (Math.hypot(dx, dy) > 1) {
        aimAngle = Math.atan2(dy, dx);
      }
    } else if (moveVec.x !== 0 || moveVec.y !== 0) {
      aimAngle = Math.atan2(moveVec.y, moveVec.x);
    }

    const meleeHeld = this.input.isDown('melee');
    const shootHeld = this.input.isDown('shoot');
    const actions = encodeActionMask({
      melee: this.input.isPressed('melee'),
      shoot: this.input.isPressed('shoot'),
      dash: this.input.isPressed('dash'),
      special: this.input.isPressed('special'),
      switchWeapon: this.input.isPressed('switchWeapon'),
      weaponBlade: this.input.isPressed('weaponBlade'),
      weaponWhip: this.input.isPressed('weaponWhip'),
      meleeHeld,
      shootHeld,
      weaponHammer: this.input.isPressed('weaponHammer'),
      weaponBoomerang: this.input.isPressed('weaponBoomerang'),
      ultimate: this.input.isPressed('ultimate'),
    });

    this.coopInputAccum += dt;
    if (actions !== 0 || meleeHeld || shootHeld || this.coopInputAccum >= 0.033) {
      this.coopInputAccum = 0;
      this.coopInputSeq += 1;
      this.coopTransport.sendToHost({
        type: 'input_frame',
        seq: this.coopInputSeq,
        moveX: Math.round(moveVec.x * 1000) / 1000,
        moveY: Math.round(moveVec.y * 1000) / 1000,
        aimAngle: Math.round(aimAngle * 1000) / 1000,
        actions,
      });
    }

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
      this.maybeOpenPendingRoomFromUrl();
      return;
    }

    this.userStatus = {
      authenticated: false,
      username: cached?.username ?? null,
      bestScore: cached?.bestScore ?? 0,
    };

    if (this.mode === 'title' && this.authModal) {
      this.authModal.open('login', cached?.username);
    } else {
      this.maybeOpenPendingRoomFromUrl();
    }
  }

  private async loadLeaderboard(): Promise<void> {
    this.leaderboardState = {
      status: 'loading',
      entries: this.leaderboardState.entries,
    };
    const res = await fetchLeaderboard(50);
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

  private resetArenaTelemetry(): void {
    this.arenaEnemiesKilled = 0;
    this.arenaBossesKilled = 0;
    this.arenaOrbsCollected = 0;
    this.arenaMaxCombo = 0;
    this.arenaStartedAtMs = Date.now();
  }

  private resetVerifiedSoloRun(): void {
    this.verifiedRunSessionSeq += 1;
    this.verifiedRunToken = null;
    this.verifiedRunPromise = null;
    this.verifiedCheckpointPromise = null;
    this.resetArenaTelemetry();
  }

  private buildArenaTelemetry(): RunTelemetryPayload {
    return {
      enemiesKilled: Math.max(0, Math.floor(this.arenaEnemiesKilled)),
      bossesKilled: Math.max(0, Math.floor(this.arenaBossesKilled)),
      orbsCollected: Math.max(0, Math.floor(this.arenaOrbsCollected)),
      remainingHp: Math.max(0, Math.round(this.player?.hp ?? 0)),
      maxCombo: Math.max(0, Math.floor(this.arenaMaxCombo)),
      durationMs: Math.max(0, Math.floor(Date.now() - this.arenaStartedAtMs)),
    };
  }

  private beginVerifiedSoloRun(): void {
    this.resetVerifiedSoloRun();
    if (this.coopRole !== 'solo' || !this.userStatus.authenticated) return;
    const seq = this.verifiedRunSessionSeq;
    this.verifiedRunPromise = startVerifiedRun()
      .then((res) => {
        if (seq !== this.verifiedRunSessionSeq) return;
        this.verifiedRunToken = res.ok && res.runToken ? res.runToken : null;
      })
      .catch(() => {
        if (seq !== this.verifiedRunSessionSeq) return;
        this.verifiedRunToken = null;
      });
  }

  private queueSoloArenaCheckpoint(clearedArena: number, telemetry: RunTelemetryPayload): void {
    if (this.coopRole !== 'solo' || !this.userStatus.authenticated) return;
    const seq = this.verifiedRunSessionSeq;
    const prevStart = this.verifiedRunPromise;
    const prevCp = this.verifiedCheckpointPromise;
    this.verifiedCheckpointPromise = (async () => {
      if (prevStart) await prevStart;
      if (prevCp) await prevCp;
      if (seq !== this.verifiedRunSessionSeq || !this.verifiedRunToken) return;
      const res = await checkpointVerifiedArena({
        runToken: this.verifiedRunToken,
        clearedArena,
        telemetry,
      });
      if (seq !== this.verifiedRunSessionSeq) return;
      this.verifiedRunToken = res.ok && res.runToken ? res.runToken : null;
    })();
  }

  private enterEndState(outcome: 'gameover' | 'victory'): void {
    this.endScreen.reset();
    this.relicChestModal.close();
    this.chestKeyQueue = [];
    this.coopLocalPaused = false;
    this.mode = outcome;
    if (this.coopRole !== 'solo') {
      this.runScoreStatus = 'idle';
      return;
    }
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
    const submittedUsername = this.userStatus.username;
    const finalTelemetry = this.buildArenaTelemetry();
    const pendingStart = this.verifiedRunPromise;
    const pendingCheckpoint = this.verifiedCheckpointPromise;
    const seq = this.verifiedRunSessionSeq;

    void (async () => {
      if (pendingStart) await pendingStart;
      if (pendingCheckpoint) await pendingCheckpoint;
      if (seq !== this.verifiedRunSessionSeq) return;

      const runToken = this.verifiedRunToken;
      this.verifiedRunToken = null;
      if (!runToken) {
        this.runScoreStatus = 'error';
        return;
      }

      const res = await submitBestScore({
        score: submittedScore,
        arena: submittedArena,
        outcome,
        runToken,
        telemetry: finalTelemetry,
      });
      if (seq !== this.verifiedRunSessionSeq) return;
      if (!res.ok) {
        this.runScoreStatus = 'error';
        return;
      }
      this.runScoreRank = res.rank;
      if (submittedUsername && this.userStatus.username === submittedUsername) {
        const nextBest = Math.max(this.userStatus.bestScore, res.bestScore);
        this.userStatus = {
          ...this.userStatus,
          bestScore: nextBest,
        };
        writeCachedProfile({ username: submittedUsername, bestScore: nextBest });
      }
      this.runScoreStatus = res.updated ? 'saved_new_record' : 'saved_no_record';
    })();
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
      if (res.settingsChange) {
        this.applySettingsChange(res.settingsChange);
      }
      if (res.sound === 'confirm') {
        this.sound.playCheckpoint();
      } else if (res.sound === 'switch') {
        this.sound.playWeaponSwitch();
      }
      if (res.action === 'start') {
        this.characterSelect.reset(this.selectedCharacterId);
        this.charSelectKeyQueue = [];
        this.input.consumeClick();
        this.input.consumeQueued();
        this.canvas.style.cursor = 'default';
        this.mode = 'character_select';
      } else if (res.action === 'open_coop') {
        this.coopModal?.open(this.getDefaultCoopName());
      } else if (res.action === 'open_leaderboard' || res.action === 'refresh_leaderboard') {
        void this.loadLeaderboard();
      } else if (res.action === 'open_auth') {
        this.authModal?.open('login', this.userStatus.username ?? undefined);
      } else if (res.action === 'logout') {
        this.resetVerifiedSoloRun();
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

  private updateCharacterSelect(): void {
    if (!this.input.touchMode && this.input.hasMouseMoved) {
      this.characterSelect.updateHover(
        this.input.mouseX,
        this.input.mouseY,
        this.width,
        this.height,
      );
    }

    const applyCharResult = (
      res: ReturnType<CharacterSelectController['handleKey']>,
    ): void => {
      if (res.action === 'select') {
        this.selectedCharacterId = res.characterId;
        this.sound.playWeaponSwitch();
      } else if (res.action === 'start') {
        this.selectedCharacterId = res.characterId;
        this.sound.playCheckpoint();
        this.charSelectKeyQueue = [];
        this.canvas.style.cursor = 'default';
        this.loadArena(1, true);
        this.titleMenu.reset();
        this.mode = 'playing';
        this.beginVerifiedSoloRun();
      } else if (res.action === 'back') {
        this.sound.playWeaponSwitch();
        this.charSelectKeyQueue = [];
        this.titleKeyQueue = [];
        this.canvas.style.cursor = 'default';
        this.mode = 'title';
      }
    };

    while (this.charSelectKeyQueue.length > 0 && this.mode === 'character_select') {
      const code = this.charSelectKeyQueue.shift()!;
      const res = this.characterSelect.handleKey(code);
      applyCharResult(res);
    }

    const click = this.input.consumeClick();
    if (click && this.mode === 'character_select') {
      const res = this.characterSelect.handleClick(click.x, click.y, this.width, this.height);
      applyCharResult(res);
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
      if (res.settingsChange) {
        this.applySettingsChange(res.settingsChange);
      }
      if (res.sound === 'confirm') {
        this.sound.playCheckpoint();
      } else if (res.sound === 'switch') {
        this.sound.playWeaponSwitch();
      }
      if (res.action === 'resume') {
        this.pauseMenu.reset();
        this.pauseKeyQueue = [];
        this.canvas.style.cursor = 'default';
        if (this.coopRole !== 'solo') {
          this.coopLocalPaused = false;
        } else {
          this.mode = 'playing';
        }
      } else if (res.action === 'return_to_menu') {
        if (this.coopRole !== 'solo') {
          this.leaveCoopRoom(true);
        } else {
          this.pauseMenu.reset();
          this.pauseKeyQueue = [];
          this.titleMenu.reset();
          this.titleKeyQueue = [];
          this.canvas.style.cursor = 'default';
          this.loadArena(1, true);
          this.mode = 'title';
        }
      }
    };

    const isPauseOpen = (): boolean => this.mode === 'paused' || this.coopLocalPaused;

    while (this.pauseKeyQueue.length > 0 && isPauseOpen()) {
      const code = this.pauseKeyQueue.shift()!;
      if (code === 'KeyR' && this.pauseMenu.view === 'main' && this.coopRole === 'solo') {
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
    if (click && isPauseOpen()) {
      const res = this.pauseMenu.handleClick(click.x, click.y, this.width, this.height);
      applyPauseResult(res);
    }
  }

  private applySettingsChange(change: SettingsChange): void {
    let changed = false;
    if (change.volume !== undefined) {
      const nextVol = clampVolume(change.volume);
      if (nextVol !== this.settings.volume) {
        this.settings = { ...this.settings, volume: nextVol };
        changed = true;
      }
      this.sound.setVolume(nextVol);
      this.music.setVolume(this.sound.getVolume());
      this.music.setMuted(this.sound.muted);
    }
    if (change.touchControlsMode !== undefined) {
      if (change.touchControlsMode !== this.settings.touchControlsMode) {
        this.settings = { ...this.settings, touchControlsMode: change.touchControlsMode };
        changed = true;
      }
      this.touchControls?.setDisplayMode(change.touchControlsMode);
    }
    if (change.pcAutoAim !== undefined) {
      const nextAutoAim = Boolean(change.pcAutoAim);
      if (nextAutoAim !== this.settings.pcAutoAim) {
        this.settings = { ...this.settings, pcAutoAim: nextAutoAim };
        changed = true;
      }
      if (!nextAutoAim && !this.input.touchMode) {
        this.input.setVirtualAim(null);
      }
    }
    if (changed) {
      saveGameSettings(this.settings);
    }
    const effectiveSettings: GameSettings = {
      ...this.settings,
      volume: this.sound.getVolume(),
    };
    this.titleMenu.setSettingsState(effectiveSettings);
    this.pauseMenu.setSettingsState(effectiveSettings);
  }

  private spawnAcidPool(x: number, y: number, stats: ComputedStats, damageScale = 1): void {
    const poolRadius = ACID_MAGIC.poolRadius * stats.elementalReactionRadiusMult;
    const tickDamage = Math.max(
      1,
      Math.round(ACID_MAGIC.poolTickDamage * stats.elementalDamageMult * damageScale),
    );
    this.groundZones.push({
      id: this.nextEntityId++,
      kind: 'acid_pool',
      x,
      y,
      radius: poolRadius,
      life: ACID_MAGIC.poolDuration,
      maxLife: ACID_MAGIC.poolDuration,
      tickTimer: 0.05,
      tickInterval: ACID_MAGIC.poolTickInterval,
      damagePerTick: tickDamage,
      ownerIsPlayer: true,
      color: ACID_MAGIC.color,
    });
    this.particles.addRing({
      x,
      y,
      maxRadius: poolRadius,
      color: ACID_MAGIC.color,
      life: 0.42,
      maxLife: 0.42,
    });
    this.particles.burst(x, y, 14, ACID_MAGIC.color, 35, 160);
    this.broadcastNetEvent({
      kind: 'ring',
      x,
      y,
      maxRadius: poolRadius,
      color: ACID_MAGIC.color,
      life: 0.42,
    });
  }

  private updateGroundZonesAndBeams(dt: number, stats: ComputedStats): void {
    for (let i = this.groundZones.length - 1; i >= 0; i--) {
      const zone = this.groundZones[i];
      zone.life -= dt;
      if (zone.life <= 0) {
        this.groundZones.splice(i, 1);
        continue;
      }

      if (Math.random() < 0.35) {
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * (zone.radius * 0.82);
        this.particles.trail(
          zone.x + Math.cos(a) * r,
          zone.y + Math.sin(a) * r,
          zone.color,
          3.2,
        );
      }

      zone.tickTimer -= dt;
      if (zone.tickTimer <= 0) {
        zone.tickTimer += zone.tickInterval;
        for (const enemy of this.enemies) {
          if (enemy.dead) continue;
          const dist = Math.hypot(enemy.centerX - zone.x, enemy.centerY - zone.y);
          if (dist <= zone.radius + (enemy.w + enemy.h) * 0.24) {
            enemy.applyElement('acid', stats.elementalDamageMult);
            this.applyBonusDamage(enemy, zone.damagePerTick, zone.color, 0, 0);
          }
        }
      }
    }

    for (let i = this.lightningBeams.length - 1; i >= 0; i--) {
      this.lightningBeams[i].life -= dt;
      if (this.lightningBeams[i].life <= 0) {
        this.lightningBeams.splice(i, 1);
      }
    }

    // Continuous Magma Flame Streams
    for (let i = this.flameStreams.length - 1; i >= 0; i--) {
      const stream = this.flameStreams[i];
      stream.life -= dt;
      if (stream.life <= 0 || (stream.followLocalPlayer && this.player.hp <= 0)) {
        this.flameStreams.splice(i, 1);
        continue;
      }

      if (stream.followLocalPlayer) {
        stream.x = this.player.centerX;
        stream.y = this.player.centerY;
        stream.angle = this.player.aimAngle;
      }

      // Continuous roaring flame particles along the cone
      for (let p = 0; p < 2; p++) {
        const dist = 20 + Math.random() * (stream.range - 20);
        const spread = (Math.random() * 2 - 1) * stream.halfArc * 0.92;
        const a = stream.angle + spread;
        const px = stream.x + Math.cos(a) * dist;
        const py = stream.y + Math.sin(a) * dist;
        const emberColor = dist < stream.range * 0.4 ? '#fef08a' : dist < stream.range * 0.75 ? '#fb923c' : '#ef4444';
        this.particles.trail(px, py, emberColor, 3.2 + Math.random() * 3.5);
      }

      stream.tickTimer -= dt;
      if (stream.tickTimer <= 0) {
        stream.tickTimer += stream.tickInterval;
        const dirX = Math.cos(stream.angle);
        const dirY = Math.sin(stream.angle);
        for (const enemy of this.enemies) {
          if (enemy.dead) continue;
          const radius = (enemy.w + enemy.h) * 0.28;
          if (
            circleIntersectsArc(
              enemy.centerX,
              enemy.centerY,
              radius,
              stream.x,
              stream.y,
              stream.range,
              stream.angle,
              stream.halfArc,
            )
          ) {
            this.hitEnemy(enemy, stats, {
              baseDamage: stream.damagePerTick,
              kind: 'ranged',
              knockX: dirX * stream.knockback,
              knockY: dirY * stream.knockback,
              isHeavy: false,
              elementOverride: 'magma',
            });
          }
        }
      }
    }
  }

  private resolveMagicCast(
    ev: MagicCastEvent,
    stats: ComputedStats,
    actor: Player = this.player,
    actorBuild: PlayerBuild = this.build,
    damageScale = 1,
    fromClone = false,
  ): void {
    const dirX = Math.cos(ev.angle);
    const dirY = Math.sin(ev.angle);

    if (ev.element === 'acid') {
      if (!fromClone) {
        this.sound.playMagicAcid();
        this.broadcastNetEvent({ kind: 'sfx', sound: 'magic_acid' });
        this.particles.addText(ev.originX, ev.originY - 22, '¡ORBE TÓXICO!', ACID_MAGIC.color, 1.08);
        this.broadcastNetEvent({
          kind: 'text',
          x: ev.originX,
          y: ev.originY - 22,
          text: '¡ORBE TÓXICO!',
          color: ACID_MAGIC.color,
          scale: 1.08,
        });
      }
      const projId = this.nextEntityId++;
      if (damageScale !== 1) {
        this.acidPoolScaleByProj.set(projId, damageScale);
      }
      this.projectiles.push({
        id: projId,
        x: ev.originX + dirX * 18,
        y: ev.originY + dirY * 18,
        vx: dirX * ACID_MAGIC.speed,
        vy: dirY * ACID_MAGIC.speed,
        radius: ACID_MAGIC.radius,
        damage: Math.max(
          1,
          Math.round(ACID_MAGIC.impactDamage * stats.elementalDamageMult * damageScale),
        ),
        fromPlayer: true,
        life: ACID_MAGIC.life,
        maxLife: ACID_MAGIC.life,
        color: ACID_MAGIC.color,
        gravity: 0,
        pierce: 0,
        element: 'acid',
        hitIds: new Set(),
        shape: 'acid_glob',
        spawnAcidPool: true,
      });
      this.particles.burst(ev.originX + dirX * 14, ev.originY + dirY * 14, 10, ACID_MAGIC.color, 40, 150);
      return;
    }

    if (ev.element === 'magma') {
      if (!fromClone) {
        this.sound.playMagicMagma();
        this.broadcastNetEvent({ kind: 'sfx', sound: 'magic_magma' });
        this.camera.shake(4.5, 0.22);
        this.particles.addText(ev.originX, ev.originY - 22, '¡LLAMARADA!', MAGMA_MAGIC.color, 1.12);
        this.broadcastNetEvent({
          kind: 'text',
          x: ev.originX,
          y: ev.originY - 22,
          text: '¡LLAMARADA!',
          color: MAGMA_MAGIC.color,
          scale: 1.12,
        });
      }

      const tickDmg = Math.max(
        1,
        Math.round(MAGMA_MAGIC.tickDamage * stats.elementalDamageMult * damageScale),
      );
      const isLocalOrigin =
        !fromClone &&
        Math.hypot(ev.originX - this.player.centerX, ev.originY - this.player.centerY) < 4;
      this.flameStreams.push({
        id: this.nextEntityId++,
        x: ev.originX,
        y: ev.originY,
        angle: ev.angle,
        range: MAGMA_MAGIC.range * stats.elementalReactionRadiusMult,
        halfArc: MAGMA_MAGIC.halfArc,
        life: MAGMA_MAGIC.duration,
        maxLife: MAGMA_MAGIC.duration,
        tickTimer: 0.02,
        tickInterval: MAGMA_MAGIC.tickInterval,
        damagePerTick: tickDmg,
        knockback: MAGMA_MAGIC.knockback,
        followLocalPlayer: isLocalOrigin,
      });
      return;
    }

    if (ev.element === 'cryo') {
      if (!fromClone) {
        this.sound.playMagicCryo();
        this.broadcastNetEvent({ kind: 'sfx', sound: 'magic_cryo' });
        this.particles.addText(ev.originX, ev.originY - 22, '¡ABANICO CRIO!', CRYO_MAGIC.color, 1.1);
        this.broadcastNetEvent({
          kind: 'text',
          x: ev.originX,
          y: ev.originY - 22,
          text: '¡ABANICO CRIO!',
          color: CRYO_MAGIC.color,
          scale: 1.1,
        });
      }
      const half = Math.floor(CRYO_MAGIC.shardCount / 2);
      const dmg = Math.max(
        1,
        Math.round(CRYO_MAGIC.baseDamage * stats.elementalDamageMult * damageScale),
      );
      for (let i = -half; i <= half; i++) {
        const a = ev.angle + i * CRYO_MAGIC.spreadStepRad;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        this.projectiles.push({
          id: this.nextEntityId++,
          x: ev.originX + ca * 18,
          y: ev.originY + sa * 18,
          vx: ca * CRYO_MAGIC.speed,
          vy: sa * CRYO_MAGIC.speed,
          radius: CRYO_MAGIC.radius,
          damage: dmg,
          fromPlayer: true,
          life: CRYO_MAGIC.life,
          maxLife: CRYO_MAGIC.life,
          color: CRYO_MAGIC.color,
          gravity: 0,
          pierce: CRYO_MAGIC.pierce,
          element: 'cryo',
          hitIds: new Set(),
          shape: 'cryo_shard',
          angle: a,
        });
      }
      this.particles.burst(ev.originX + dirX * 14, ev.originY + dirY * 14, 12, '#bae6fd', 40, 170);
      return;
    }

    // Voltaic: short-duration electrifying lightning beam
    if (!fromClone) {
      this.sound.playMagicVoltaic();
      this.broadcastNetEvent({ kind: 'sfx', sound: 'magic_voltaic' });
      this.camera.shake(7, 0.16);
      this.particles.addText(ev.originX, ev.originY - 22, '¡RELÁMPAGO!', VOLTAIC_MAGIC.color, 1.15);
      this.broadcastNetEvent({
        kind: 'text',
        x: ev.originX,
        y: ev.originY - 22,
        text: '¡RELÁMPAGO!',
        color: VOLTAIC_MAGIC.color,
        scale: 1.15,
      });
    }

    const ts = this.level.tileSize;
    let endX = ev.originX + dirX * VOLTAIC_MAGIC.range;
    let endY = ev.originY + dirY * VOLTAIC_MAGIC.range;
    const steps = 18;
    for (let s = 1; s <= steps; s++) {
      const dist = (VOLTAIC_MAGIC.range * s) / steps;
      const sx = ev.originX + dirX * dist;
      const sy = ev.originY + dirY * dist;
      if (isWallTile(getTileAt(this.level, Math.floor(sx / ts), Math.floor(sy / ts)))) {
        endX = sx;
        endY = sy;
        break;
      }
    }

    this.lightningBeams.push({
      x1: ev.originX + dirX * 12,
      y1: ev.originY + dirY * 12,
      x2: endX,
      y2: endY,
      color: VOLTAIC_MAGIC.color,
      life: VOLTAIC_MAGIC.duration,
      maxLife: VOLTAIC_MAGIC.duration,
      width: VOLTAIC_MAGIC.beamWidth,
    });
    this.broadcastNetEvent({
      kind: 'lightning',
      x1: ev.originX + dirX * 12,
      y1: ev.originY + dirY * 12,
      x2: endX,
      y2: endY,
      color: VOLTAIC_MAGIC.color,
    });

    const dmg = Math.max(
      1,
      Math.round(VOLTAIC_MAGIC.baseDamage * stats.elementalDamageMult * damageScale),
    );
    const hitRadiusBonus = VOLTAIC_MAGIC.beamWidth * 0.45;
    for (const enemy of this.enemies) {
      if (enemy.dead) continue;
      const radius = (enemy.w + enemy.h) * 0.28 + hitRadiusBonus;
      if (
        segmentIntersectsCircle(
          ev.originX,
          ev.originY,
          endX,
          endY,
          enemy.centerX,
          enemy.centerY,
          radius,
        )
      ) {
        enemy.chillTimer = Math.max(enemy.chillTimer, 0.75);
        this.hitEnemy(enemy, stats, {
          baseDamage: dmg,
          kind: 'ranged',
          knockX: dirX * VOLTAIC_MAGIC.knockback,
          knockY: dirY * VOLTAIC_MAGIC.knockback,
          isHeavy: true,
          elementOverride: 'voltaic',
          actor,
          actorBuild,
        });
      }
    }
    this.particles.burst(endX, endY, 12, '#e9d5ff', 40, 180);
  }

  private resolveSpecialEvent(
    ev: SpecialEvent,
    stats: ComputedStats,
    actor: Player = this.player,
    actorBuild: PlayerBuild = this.build,
  ): void {
    if (ev.kind === 'hammer_slam') {
      this.sound.playHammerSlam();
      this.broadcastNetEvent({ kind: 'sfx', sound: 'hammer_slam' });
      this.camera.shake(11, 0.28);
      const elem = actorBuild.getWeaponElement('hammer');
      const slamColor = this.getElementAccent(elem) ?? '#fb923c';

      this.particles.addRing({
        x: ev.originX,
        y: ev.originY,
        maxRadius: ev.radius,
        color: slamColor,
        life: 0.45,
        maxLife: 0.45,
      });
      this.particles.addRing({
        x: ev.originX,
        y: ev.originY,
        maxRadius: ev.radius * 0.62,
        color: '#fde047',
        life: 0.34,
        maxLife: 0.34,
      });
      this.particles.burst(ev.originX, ev.originY, 24, slamColor, 70, 260);
      this.particles.addText(ev.originX, ev.originY - 24, '¡IMPACTO SÍSMICO!', slamColor, 1.2);
      this.broadcastNetEvent({
        kind: 'ring',
        x: ev.originX,
        y: ev.originY,
        maxRadius: ev.radius,
        color: slamColor,
        life: 0.45,
      });
      this.broadcastNetEvent({
        kind: 'text',
        x: ev.originX,
        y: ev.originY - 24,
        text: '¡IMPACTO SÍSMICO!',
        color: slamColor,
        scale: 1.2,
      });

      let hitAny = false;
      for (const enemy of this.enemies) {
        if (enemy.dead) continue;
        const dx = enemy.centerX - ev.originX;
        const dy = enemy.centerY - ev.originY;
        const dist = Math.hypot(dx, dy);
        if (dist <= ev.radius + (enemy.w + enemy.h) * 0.25) {
          hitAny = true;
          const push = normalize(dx, dy);
          enemy.applyStagger(ev.staggerDuration);
          this.particles.addText(enemy.centerX, enemy.y - 26, '¡ATURDIDO!', '#fde047', 0.95);
          this.hitEnemy(enemy, stats, {
            baseDamage: ev.baseDamage,
            kind: 'melee',
            weapon: 'hammer',
            isComboFinisher: true,
            knockX: push.x * ev.knockback,
            knockY: push.y * ev.knockback,
            isHeavy: true,
            elementOverride: elem,
            actor,
            actorBuild,
          });
        }
      }
      if (hitAny) {
        this.hitstopTimer = 0.06;
      }
      return;
    }

    if (ev.kind === 'boomerang_cone') {
      this.sound.playBoomerangThrow();
      this.broadcastNetEvent({ kind: 'sfx', sound: 'boomerang_throw' });
      const elem = actorBuild.getWeaponElement('boomerang');
      const bmColor = this.getElementAccent(elem) ?? '#34d399';
      const ownerSlot = this.coopSlots.find((s) => s.player === actor);

      this.particles.burst(ev.originX, ev.originY, 14, '#fef08a', 50, 180);
      this.particles.addText(ev.originX, ev.originY - 22, '¡TRÍO BRILLANTE!', '#fef08a', 1.12);
      this.broadcastNetEvent({
        kind: 'text',
        x: ev.originX,
        y: ev.originY - 22,
        text: '¡TRÍO BRILLANTE!',
        color: '#fef08a',
        scale: 1.12,
      });

      for (const a of ev.angles) {
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        this.projectiles.push({
          id: this.nextEntityId++,
          x: ev.originX + ca * 18,
          y: ev.originY + sa * 18,
          vx: ca * ev.speed,
          vy: sa * ev.speed,
          radius: ev.radius,
          damage: ev.baseDamage,
          fromPlayer: true,
          life: 2.2,
          maxLife: 2.2,
          color: bmColor,
          gravity: 0,
          pierce: 99,
          element: elem,
          hitIds: new Set(),
          shape: 'boomerang',
          angle: a,
          boomerang: {
            returning: false,
            originX: ev.originX,
            originY: ev.originY,
            maxDist: ev.maxDist,
            speed: ev.speed,
            spinAngle: a,
            sparkle: true,
            ownerId: ownerSlot?.id,
          },
        });
      }
      return;
    }

    if (ev.kind === 'blade_fan') {
      this.sound.playSlash(3);
      this.broadcastNetEvent({ kind: 'sfx', sound: 'slash' });
      this.camera.shake(6, 0.16);
      const elem = actorBuild.getWeaponElement('blade');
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
      this.broadcastNetEvent({
        kind: 'slash',
        x: ev.originX,
        y: ev.originY,
        radius: ev.meleeRange,
        angle: ev.angle,
        arc: ev.meleeHalfArc * 2,
        comboStep: 3,
        color: elemColor,
      });
      this.particles.addText(ev.originX, ev.originY - 18, '¡ABANICO!', waveColor, 1.15);
      this.broadcastNetEvent({
        kind: 'text',
        x: ev.originX,
        y: ev.originY - 18,
        text: '¡ABANICO!',
        color: waveColor,
        scale: 1.15,
      });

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
            actor,
            actorBuild,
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
    this.broadcastNetEvent({ kind: 'sfx', sound: 'whip' });
    const elem = actorBuild.getWeaponElement('whip');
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
      facing: actor.facing,
      color: elemColor,
      life: ev.isFinisher ? 0.22 : 0.14,
      maxLife: ev.isFinisher ? 0.22 : 0.14,
    });
    this.broadcastNetEvent({
      kind: 'whip',
      originX: ev.originX,
      originY: ev.originY,
      tipX: ev.tipX,
      tipY: ev.tipY,
      facing: actor.facing,
      color: elemColor,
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
          actor,
          actorBuild,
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
      actor.gainEnergy(ev.isFinisher ? 8 : 3);
      this.camera.shake(ev.isFinisher ? 8 : 2.5, ev.isFinisher ? 0.16 : 0.08);
      this.hitstopTimer = ev.isFinisher ? 0.055 : 0.012;
    }
  }

  private updateUpgradeMenu(): void {
    const applyResult = (
      res: ReturnType<BuildMenuController['handleKey']>,
      beforeSnap?: ReturnType<typeof serializeBuild>,
    ): void => {
      if (this.coopRole === 'client') {
        if (res.sound === 'upgrade') this.sound.playCheckpoint();
        else if (res.sound === 'switch') this.sound.playWeaponSwitch();

        if (res.changed && beforeSnap) {
          const afterSnap = serializeBuild(this.build);
          const cmd = detectShopCommand(beforeSnap, afterSnap);
          if (cmd) {
            this.coopTransport.sendToHost({ type: 'shop_command', payload: cmd });
          }
        }
        if (res.close) {
          this.clientLocalReady = !this.clientLocalReady;
          this.coopTransport.sendToHost({
            type: 'shop_command',
            payload: { command: 'set_ready', ready: this.clientLocalReady },
          });
        }
        return;
      }

      if (res.changed) {
        this.player.syncStats(this.build.getStats(this.comboCount), res.hpDelta);
      }
      if (res.sound === 'upgrade') {
        this.sound.playCheckpoint();
      } else if (res.sound === 'switch') {
        this.sound.playWeaponSwitch();
      }
      if (res.close) {
        if (this.coopRole === 'host' && this.coopSlots.length > 0) {
          this.coopSlots[0].ready = !this.coopSlots[0].ready;
          this.checkCoopShopAdvance();
          return;
        }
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
      const before = this.coopRole === 'client' ? serializeBuild(this.build) : undefined;
      const res = this.buildMenu.handleKey(code, this.build);
      applyResult(res, before);
    }

    const click = this.input.consumeClick();
    if (click && this.mode === 'upgrade') {
      const before = this.coopRole === 'client' ? serializeBuild(this.build) : undefined;
      const res = this.buildMenu.handleClick(click.x, click.y, this.build);
      applyResult(res, before);
    }
  }

  private resolveMeleeAttack(
    atk: AttackEvent,
    stats: ComputedStats,
    actor: Player = this.player,
    actorBuild: PlayerBuild = this.build,
  ): void {
    const elem = actorBuild.getWeaponElement(atk.weapon);
    const elemColor = this.getElementAccent(elem);

    if (atk.kind === 'boomerang') {
      this.sound.playBoomerangThrow();
      this.broadcastNetEvent({ kind: 'sfx', sound: 'boomerang_throw' });
      const bmColor = elemColor ?? '#34d399';
      const speed = atk.boomerangSpeed ?? 490;
      const maxDist = atk.boomerangMaxDist ?? 250;
      const radius = atk.boomerangRadius ?? 13;
      const ca = Math.cos(atk.angle);
      const sa = Math.sin(atk.angle);
      const ownerSlot = this.coopSlots.find((s) => s.player === actor);

      this.projectiles.push({
        id: this.nextEntityId++,
        x: atk.originX + ca * 16,
        y: atk.originY + sa * 16,
        vx: ca * speed,
        vy: sa * speed,
        radius,
        damage: atk.baseDamage,
        fromPlayer: true,
        life: 2.0,
        maxLife: 2.0,
        color: bmColor,
        gravity: 0,
        pierce: 99,
        element: elem,
        hitIds: new Set(),
        shape: 'boomerang',
        angle: atk.angle,
        boomerang: {
          returning: false,
          originX: atk.originX,
          originY: atk.originY,
          maxDist,
          speed,
          spinAngle: atk.angle,
          sparkle: false,
          ownerId: ownerSlot?.id,
        },
      });
      this.particles.burst(atk.originX + ca * 12, atk.originY + sa * 12, 6, bmColor, 30, 120);
      return;
    }

    if (atk.kind === 'hammer') {
      this.sound.playHammerHit();
      this.broadcastNetEvent({ kind: 'sfx', sound: 'hammer_hit' });
      const halfArc = atk.halfArc ?? 1.25;
      const slamColor = elemColor ?? '#fb923c';
      this.particles.addSlash({
        x: atk.originX,
        y: atk.originY,
        radius: atk.range,
        angle: atk.angle,
        arc: halfArc * 2,
        comboStep: 3,
        color: slamColor,
        life: 0.2,
        maxLife: 0.2,
      });
      this.broadcastNetEvent({
        kind: 'slash',
        x: atk.originX,
        y: atk.originY,
        radius: atk.range,
        angle: atk.angle,
        arc: halfArc * 2,
        comboStep: 3,
        color: slamColor,
      });

      const dirX = Math.cos(atk.angle);
      const dirY = Math.sin(atk.angle);
      let hitAny = false;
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
          this.hitEnemy(enemy, stats, {
            baseDamage: atk.baseDamage,
            kind: 'melee',
            weapon: 'hammer',
            isComboFinisher: true,
            knockX: dirX * atk.knockback,
            knockY: dirY * atk.knockback,
            isHeavy: true,
            elementOverride: elem,
            actor,
            actorBuild,
          });
        }
      }
      this.deflectProjectiles(atk, stats);
      if (hitAny) {
        actor.gainEnergy(16);
        this.hitstopTimer = 0.055;
        this.camera.shake(7, 0.16);
      }
      return;
    }

    if (atk.kind === 'whip') {
      this.sound.playWhip();
      this.broadcastNetEvent({ kind: 'sfx', sound: 'whip' });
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
        facing: actor.facing,
        color: elemColor,
        life: 0.2,
        maxLife: 0.2,
      });
      this.broadcastNetEvent({
        kind: 'whip',
        originX: atk.originX,
        originY: atk.originY,
        tipX,
        tipY,
        facing: actor.facing,
        color: elemColor,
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
            actor,
            actorBuild,
          });
          if (res.isCrit) {
            hitCrit = true;
          }
        }
      }

      this.deflectProjectiles(atk, stats);

      if (hitAny) {
        actor.gainEnergy(12);
        this.hitstopTimer = hitCrit ? 0.055 : 0.03;
        this.camera.shake(hitCrit ? 7.5 : 3.5, 0.14);
      }
      return;
    }

    // Hoja Goop 360° crescent arc
    this.sound.playSlash(atk.comboStep);
    this.broadcastNetEvent({ kind: 'sfx', sound: 'slash' });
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
    this.broadcastNetEvent({
      kind: 'slash',
      x: atk.originX,
      y: atk.originY,
      radius: atk.range,
      angle: atk.angle,
      arc: halfArc * 2,
      comboStep: atk.comboStep,
      color: elemColor,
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
          actor,
          actorBuild,
        });
        if (res.isCrit) {
          hitCrit = true;
        }
      }
    }

    this.deflectProjectiles(atk, stats);

    if (hitAny) {
      actor.gainEnergy(14);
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
      this.grantUltimateCharge(this.player, ULTIMATE_CHARGE_RULES.parry, true);

      this.particles.burst(proj.x, proj.y, 8, '#fde047');
      this.particles.addText(
        proj.x,
        proj.y - 12,
        stats.hasEscudoAtenea ? 'PARRY +CRIT!' : 'PARRY!',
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
    const triggerActor = opts.actor ?? this.player;
    const triggerBuild = opts.actorBuild ?? this.build;
    const hasElementalStatus = enemy.corroded || enemy.burning || enemy.chilled || enemy.frozen;
    const targetIsBoss = isBossEnemyKind(enemy.kind);
    const targetHpRatio = enemy.maxHp > 0 ? enemy.hp / enemy.maxHp : 0;
    const orcUltMeleeMult =
      opts.kind === 'melee' && triggerActor.isOrcUltActive()
        ? 1 + CHARACTER_CATALOG.orc.ultimate.meleeDamageMultBonus
        : 1;
    const roll = triggerBuild.rollDamage({
      baseDamage: Math.round(opts.baseDamage * orcUltMeleeMult),
      kind: opts.kind,
      weapon: opts.weapon,
      isWhipSweetspot: opts.isWhipSweetspot,
      isComboFinisher: opts.isComboFinisher,
      targetCorroded: enemy.corroded,
      targetHasElementalStatus: hasElementalStatus,
      targetHpRatio,
      targetIsBoss,
      comboCount: this.comboCount,
    });

    const isHeavy = Boolean(opts.isHeavy || roll.isCrit);
    let killed = enemy.takeDamage(roll.damage, opts.knockX, opts.knockY);
    if (
      !killed &&
      !targetIsBoss &&
      stats.executeThreshold > 0 &&
      enemy.maxHp > 0 &&
      enemy.hp > 0 &&
      enemy.hp / enemy.maxHp <= stats.executeThreshold
    ) {
      enemy.hp = 0;
      enemy.dead = true;
      killed = true;
      this.particles.burst(enemy.centerX, enemy.centerY, 16, '#f43f5e', 55, 210);
      this.particles.addText(
        enemy.centerX,
        enemy.y - enemy.jumpZ - 42,
        '¡EJECUTADO!',
        '#f43f5e',
        1.15,
      );
      this.broadcastNetEvent({
        kind: 'burst',
        x: enemy.centerX,
        y: enemy.centerY,
        count: 16,
        color: '#f43f5e',
      });
      this.broadcastNetEvent({
        kind: 'text',
        x: enemy.centerX,
        y: enemy.y - enemy.jumpZ - 42,
        text: '¡EJECUTADO!',
        color: '#f43f5e',
        scale: 1.15,
      });
    }
    this.comboCount += 1;
    if (this.comboCount > this.arenaMaxCombo) {
      this.arenaMaxCombo = this.comboCount;
    }
    this.comboTimer = 2.6;

    const appliedElement: ElementType =
      opts.elementOverride && opts.elementOverride !== 'none'
        ? opts.elementOverride
        : roll.element;
    const hitColor = this.getElementAccent(appliedElement) ?? (isHeavy ? '#f97316' : '#fef08a');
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
      const { healAmount } = triggerBuild.triggerCrit();
      if (healAmount > 0) {
        triggerActor.heal(healAmount);
        this.particles.addText(
          triggerActor.centerX,
          triggerActor.y - 32,
          `+${healAmount} HP`,
          '#fb7185',
          0.95,
        );
        this.broadcastNetEvent({
          kind: 'text',
          x: triggerActor.centerX,
          y: triggerActor.y - 32,
          text: `+${healAmount} HP`,
          color: '#fb7185',
          scale: 0.95,
        });
      }
    }

    const rewardReactionEnergy = (): void => {
      if (stats.elementalTriggerEnergyGain > 0) {
        triggerActor.gainEnergy(stats.elementalTriggerEnergyGain);
        this.particles.addText(
          triggerActor.centerX,
          triggerActor.y - 30,
          `+${stats.elementalTriggerEnergyGain} GOOP`,
          '#4ade80',
          0.85,
        );
      }
    };

    // Elemental application & reactions
    if (appliedElement !== 'none') {
      const elemRes = enemy.applyElement(appliedElement, stats.elementalDamageMult);
      if (elemRes.reaction === 'vapor') {
        const vaporRadius = 75 * stats.elementalReactionRadiusMult;
        const vaporDmg = Math.max(1, Math.round(VAPOR_BASE_DAMAGE * stats.elementalDamageMult));
        this.particles.addRing({
          x: enemy.centerX,
          y: enemy.centerY,
          maxRadius: vaporRadius,
          color: '#e0f2fe',
          life: 0.36,
          maxLife: 0.36,
        });
        this.particles.addText(enemy.centerX, enemy.y - enemy.jumpZ - 38, 'VAPOR!', '#bae6fd', 1.2);
        this.applyAoEDamage(
          enemy.centerX,
          enemy.centerY,
          vaporRadius,
          vaporDmg,
          '#bae6fd',
          triggerActor,
          triggerBuild,
        );
        rewardReactionEnergy();
      } else if (elemRes.frozenNow) {
        if (stats.controlDurationMult > 1) {
          enemy.freezeTimer *= stats.controlDurationMult;
        }
        this.particles.burst(enemy.centerX, enemy.centerY, 12, '#38bdf8', 40, 170);
        this.particles.addText(enemy.centerX, enemy.y - enemy.jumpZ - 34, 'CONGELADO!', '#38bdf8', 1.05);
        rewardReactionEnergy();
      }

      // Magma crit detonation
      if (roll.isCrit && appliedElement === 'magma' && enemy.consumeBurn()) {
        const detRadius = 80 * stats.elementalReactionRadiusMult;
        const detDmg = Math.max(1, Math.round(DETONATION_BASE_DAMAGE * stats.elementalDamageMult));
        this.particles.addRing({
          x: enemy.centerX,
          y: enemy.centerY,
          maxRadius: detRadius,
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
        this.applyAoEDamage(
          enemy.centerX,
          enemy.centerY,
          detRadius,
          detDmg,
          '#fb923c',
          triggerActor,
          triggerBuild,
        );
        rewardReactionEnergy();
      }

      // Voltaic chain lightning
      if (appliedElement === 'voltaic') {
        let nearest: Enemy | null = null;
        let nearestDist = 175 * stats.elementalReactionRadiusMult;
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
          this.applyBonusDamage(nearest, chainDmg, '#c084fc', 0, 0, triggerActor, triggerBuild);
          rewardReactionEnergy();
        }
      }
    }

    // Primary-hit relic procs & ultimate charge (recursion-safe: skipped on secondary procs)
    if (!opts.fromSecondaryProc) {
      const ultGain =
        Math.min(
          ULTIMATE_CHARGE_RULES.hitMax,
          Math.max(
            ULTIMATE_CHARGE_RULES.hitMin,
            ULTIMATE_CHARGE_RULES.hitBase + roll.damage / ULTIMATE_CHARGE_RULES.hitPerDamageDiv,
          ),
        ) + (roll.isCrit ? ULTIMATE_CHARGE_RULES.critBonus : 0);
      this.grantUltimateCharge(triggerActor, ultGain, triggerActor === this.player);
      if (
        stats.ukeleleProcChance > 0 &&
        triggerBuild.rollChanceWithLuck(stats.ukeleleProcChance)
      ) {
        const candidates = this.enemies
          .filter((other) => !other.dead && other.id !== enemy.id)
          .map((other) => ({
            enemy: other,
            dist: Math.hypot(other.centerX - enemy.centerX, other.centerY - enemy.centerY),
          }))
          .filter((item) => item.dist <= 210)
          .sort((a, b) => a.dist - b.dist)
          .slice(0, Math.max(0, stats.ukeleleTargets));
        if (candidates.length > 0) {
          const zapDmg = Math.max(1, Math.round(roll.damage * stats.ukeleleDamageRatio));
          let prevX = enemy.centerX;
          let prevY = enemy.centerY;
          for (const { enemy: target } of candidates) {
            this.particles.addLightningArc({
              x1: prevX,
              y1: prevY,
              x2: target.centerX,
              y2: target.centerY,
              color: '#c084fc',
              life: 0.24,
              maxLife: 0.24,
            });
            this.particles.addLightningArc({
              x1: prevX,
              y1: prevY,
              x2: target.centerX,
              y2: target.centerY,
              color: '#7dd3fc',
              life: 0.16,
              maxLife: 0.16,
            });
            this.broadcastNetEvent({
              kind: 'lightning',
              x1: prevX,
              y1: prevY,
              x2: target.centerX,
              y2: target.centerY,
              color: '#c084fc',
            });
            this.particles.addText(target.centerX, target.y - 20, 'ZAP!', '#7dd3fc', 0.95);
            this.applyBonusDamage(target, zapDmg, '#c084fc', 0, 0, triggerActor, triggerBuild, 0);
            prevX = target.centerX;
            prevY = target.centerY;
          }
        }
      }

      if (stats.divineSplashRatio > 0) {
        const splashRadius = 78;
        const splashDmg = Math.max(1, Math.round(roll.damage * stats.divineSplashRatio));
        this.particles.addRing({
          x: enemy.centerX,
          y: enemy.centerY,
          maxRadius: splashRadius,
          color: '#facc15',
          life: 0.3,
          maxLife: 0.3,
        });
        this.broadcastNetEvent({
          kind: 'ring',
          x: enemy.centerX,
          y: enemy.centerY,
          maxRadius: splashRadius,
          color: '#facc15',
          life: 0.3,
        });
        for (const other of this.enemies) {
          if (other.dead || other.id === enemy.id) continue;
          const d = Math.hypot(other.centerX - enemy.centerX, other.centerY - enemy.centerY);
          if (d <= splashRadius + (other.w + other.h) * 0.25) {
            this.applyBonusDamage(
              other,
              splashDmg,
              '#facc15',
              0,
              0,
              triggerActor,
              triggerBuild,
              0,
            );
          }
        }
      }

      const { divineStrike } = triggerBuild.triggerHit();
      if (divineStrike) {
        const strikeRadius = 65;
        this.particles.addRing({
          x: enemy.centerX,
          y: enemy.centerY,
          maxRadius: strikeRadius,
          color: '#fef08a',
          life: 0.44,
          maxLife: 0.44,
        });
        this.particles.addLightningArc({
          x1: enemy.centerX,
          y1: enemy.centerY - 220,
          x2: enemy.centerX,
          y2: enemy.centerY,
          color: '#fef08a',
          life: 0.34,
          maxLife: 0.34,
        });
        this.particles.addLightningArc({
          x1: enemy.centerX + 4,
          y1: enemy.centerY - 220,
          x2: enemy.centerX,
          y2: enemy.centerY,
          color: '#facc15',
          life: 0.28,
          maxLife: 0.28,
        });
        this.particles.burst(enemy.centerX, enemy.centerY, 18, '#fef08a', 60, 220);
        this.particles.addText(
          enemy.centerX,
          enemy.y - enemy.jumpZ - 48,
          '¡RAYO DIVINO!',
          '#fef08a',
          1.2,
        );
        this.broadcastNetEvent({
          kind: 'ring',
          x: enemy.centerX,
          y: enemy.centerY,
          maxRadius: strikeRadius,
          color: '#fef08a',
          life: 0.44,
        });
        this.broadcastNetEvent({
          kind: 'lightning',
          x1: enemy.centerX,
          y1: enemy.centerY - 220,
          x2: enemy.centerX,
          y2: enemy.centerY,
          color: '#fef08a',
        });
        this.broadcastNetEvent({
          kind: 'text',
          x: enemy.centerX,
          y: enemy.y - enemy.jumpZ - 48,
          text: '¡RAYO DIVINO!',
          color: '#fef08a',
          scale: 1.2,
        });
        this.applyAoEDamage(
          enemy.centerX,
          enemy.centerY,
          strikeRadius,
          stats.divineStrikeDamage,
          '#facc15',
          triggerActor,
          triggerBuild,
          0,
        );
      }
    }

    if (killed) {
      this.handleEnemyKilled(enemy, triggerActor, triggerBuild);
    } else if (!enemy.dead) {
      this.sound.playEnemyHit();
    }

    return { killed: killed || enemy.dead, isCrit: roll.isCrit };
  }

  private applyAoEDamage(
    cx: number,
    cy: number,
    radius: number,
    damage: number,
    color: string,
    actor: Player = this.player,
    actorBuild: PlayerBuild = this.build,
    deathNovaDepth = 0,
  ): void {
    for (const target of this.enemies) {
      if (target.dead) continue;
      const dx = target.centerX - cx;
      const dy = target.centerY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist <= radius + (target.w + target.h) * 0.25) {
        const push = normalize(dx, dy);
        this.applyBonusDamage(
          target,
          damage,
          color,
          push.x * 160,
          push.y * 160,
          actor,
          actorBuild,
          deathNovaDepth,
        );
      }
    }
  }

  private applyBonusDamage(
    target: Enemy,
    damage: number,
    color: string,
    knockX: number,
    knockY: number,
    actor: Player = this.player,
    actorBuild: PlayerBuild = this.build,
    deathNovaDepth = 0,
  ): void {
    if (target.dead) return;
    const killed = target.takeDamage(damage, knockX, knockY);
    this.particles.addText(target.centerX, target.y - target.jumpZ - 8, `${damage}`, color, 0.95);
    if (killed) {
      this.handleEnemyKilled(target, actor, actorBuild, deathNovaDepth);
    }
  }

  private handleEnemyKilled(
    enemy: Enemy,
    actor: Player = this.player,
    actorBuild: PlayerBuild = this.build,
    deathNovaDepth = 0,
  ): void {
    const isBoss = isBossEnemyKind(enemy.kind);
    if (this.redOrbBossTriggered && isBoss) {
      this.redOrbBossDefeated = true;
    }
    const bonus = Math.min(3, 1 + Math.floor(this.comboCount / 4) * 0.5);
    const pts = Math.round(enemy.scoreValue * bonus);
    this.score += pts;
    this.arenaEnemiesKilled += 1;
    if (isBoss) {
      this.arenaBossesKilled += 1;
    }
    this.sound.playEnemyDefeat();
    this.grantUltimateCharge(
      actor,
      isBoss ? ULTIMATE_CHARGE_RULES.killBoss : ULTIMATE_CHARGE_RULES.killNormal,
      actor === this.player,
    );
    this.particles.burst(
      enemy.centerX,
      enemy.centerY,
      isBoss ? 40 : 18,
      isBoss ? this.getBossMeta(enemy.kind).color : '#f43f5e',
    );
    if (enemy.kind === 'grinch_boss') {
      this.particles.burst(enemy.centerX, enemy.centerY, 20, '#fde047');
    }
    this.particles.addText(enemy.centerX, enemy.centerY - 16, `+${pts}`, '#fde047', 1.15);

    const { dashCooldownReduction, healAmount } = actorBuild.triggerKill();
    if (dashCooldownReduction > 0) {
      actor.reduceDashCooldown(dashCooldownReduction);
      this.particles.addText(actor.centerX, actor.y - 18, '¡FRENESÍ!', '#a3e635', 0.9);
    }
    if (healAmount > 0) {
      actor.hp = Math.min(actor.maxHp, actor.hp + healAmount);
      this.particles.addText(actor.centerX, actor.y - 32, `+${healAmount} HP`, '#fb7185', 0.95);
    }

    if (deathNovaDepth < 2) {
      const killStats = actorBuild.getStats(this.comboCount);
      if (killStats.deathNovaDamage > 0) {
        const novaRadius = killStats.deathNovaRadius;
        this.particles.addRing({
          x: enemy.centerX,
          y: enemy.centerY,
          maxRadius: novaRadius,
          color: '#fb923c',
          life: 0.42,
          maxLife: 0.42,
        });
        this.particles.addRing({
          x: enemy.centerX,
          y: enemy.centerY,
          maxRadius: novaRadius * 0.72,
          color: '#c084fc',
          life: 0.34,
          maxLife: 0.34,
        });
        this.particles.burst(enemy.centerX, enemy.centerY, 18, '#fb923c', 55, 220);
        this.particles.addText(enemy.centerX, enemy.centerY - 30, '¡NOVA!', '#fb923c', 1.15);
        this.broadcastNetEvent({
          kind: 'ring',
          x: enemy.centerX,
          y: enemy.centerY,
          maxRadius: novaRadius,
          color: '#fb923c',
          life: 0.42,
        });
        this.broadcastNetEvent({
          kind: 'text',
          x: enemy.centerX,
          y: enemy.centerY - 30,
          text: '¡NOVA!',
          color: '#fb923c',
          scale: 1.15,
        });
        this.applyAoEDamage(
          enemy.centerX,
          enemy.centerY,
          novaRadius,
          killStats.deathNovaDamage,
          '#fb923c',
          actor,
          actorBuild,
          deathNovaDepth + 1,
        );
      }

      if (killStats.ceremonialDaggerCount > 0) {
        const count = killStats.ceremonialDaggerCount;
        const baseAngle = Math.random() * Math.PI * 2;
        for (let i = 0; i < count; i++) {
          const a = baseAngle + (i * Math.PI * 2) / count;
          const speed = 380;
          this.projectiles.push({
            id: this.nextEntityId++,
            x: enemy.centerX + Math.cos(a) * 10,
            y: enemy.centerY + Math.sin(a) * 10,
            vx: Math.cos(a) * speed,
            vy: Math.sin(a) * speed,
            radius: 8,
            damage: killStats.ceremonialDaggerDamage,
            fromPlayer: true,
            life: 2.6,
            maxLife: 2.6,
            color: '#f43f5e',
            gravity: 0,
            pierce: 0,
            shape: 'spectral_dagger',
            homing: true,
            angle: a,
            hitIds: new Set(),
          });
        }
        this.particles.burst(enemy.centerX, enemy.centerY, 10, '#f43f5e', 40, 150);
      }
    }

    if (isBoss) {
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

    if (isBoss) {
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

  private spawnArenaChest(tier: ChestRewardTier): void {
    const ts = this.level.tileSize;
    const portalCenter: Vec2 = this.level.portalRect
      ? {
          x: this.level.portalRect.x + this.level.portalRect.w * 0.5,
          y: this.level.portalRect.y + this.level.portalRect.h * 0.5,
        }
      : { x: this.player.centerX, y: this.player.centerY };

    const isWalkablePos = (px: number, py: number): boolean => {
      const c = Math.floor(px / ts);
      const r = Math.floor(py / ts);
      if (r < 0 || c < 0 || r >= this.level.height || c >= this.level.width) {
        return false;
      }
      const tile = this.level.tiles[r][c];
      return tile !== 'wall' && tile !== 'hazard';
    };

    const candidates: Vec2[] = [
      { x: portalCenter.x + ts * 2.1, y: portalCenter.y + ts * 0.4 },
      { x: portalCenter.x - ts * 2.1, y: portalCenter.y + ts * 0.4 },
    ];
    let chestPos: Vec2 | null = null;
    for (const cand of candidates) {
      if (isWalkablePos(cand.x, cand.y)) {
        chestPos = cand;
        break;
      }
    }
    if (!chestPos) {
      chestPos = findWalkableSpawnAround(
        this.level,
        portalCenter.x,
        portalCenter.y + ts * 1.8,
        0,
        120,
      );
    }

    this.bossChest = {
      x: chestPos.x,
      y: chestPos.y,
      opened: false,
      claimedIds: new Set<string>(),
      tier,
    };
    for (const slot of this.coopSlots) {
      slot.pendingChestChoices = null;
      slot.pendingChestTier = tier;
      slot.chestClaimed = false;
    }

    const tierColor =
      tier === 'challenge' ? '#c084fc' : tier === 'boss' ? '#facc15' : '#38bdf8';
    this.particles.burst(chestPos.x, chestPos.y, 28, tierColor, 65, 220);
    this.particles.addRing({
      x: chestPos.x,
      y: chestPos.y,
      maxRadius: 96,
      color: tierColor,
      life: 0.7,
      maxLife: 0.7,
    });
    this.broadcastNetEvent({
      kind: 'ring',
      x: chestPos.x,
      y: chestPos.y,
      maxRadius: 96,
      color: tierColor,
      life: 0.7,
    });
  }

  private activateRedBossOrb(requester?: CoopPlayerSlot): boolean {
    if (!this.redBossOrb || this.redBossOrb.activated) return false;
    const actor = requester ? requester.player : this.player;
    const dist = Math.hypot(actor.centerX - this.redBossOrb.x, actor.centerY - this.redBossOrb.y);
    if (dist > 110) return false;

    this.redBossOrb.activated = true;
    this.redOrbBossTriggered = true;
    if (this.arenaCleared) {
      this.arenaCleared = false;
    }

    const bossKind = pickRedOrbBossKind(this.arenaNumber);
    const biomeId = this.level.biomeId ?? 1;
    const playerCount = this.getActivePlayerCount();
    const spawnPos = findWalkableSpawnAround(
      this.level,
      this.redBossOrb.x,
      this.redBossOrb.y,
      48,
      120,
    );
    const bossLevel = rollEnemyLevelForArena(
      this.arenaNumber,
      bossKind,
      Math.random,
      playerCount,
    );
    this.enemies.push(
      new Enemy(
        this.nextEntityId++,
        bossKind,
        spawnPos.x,
        spawnPos.y,
        biomeId,
        bossLevel,
        playerCount,
      ),
    );

    this.sound.playBossSummon();
    this.broadcastNetEvent({ kind: 'sfx', sound: 'boss_summon' });
    this.camera.shake(10, 0.32);
    this.broadcastNetEvent({ kind: 'shake', intensity: 10, duration: 0.32 });

    this.particles.addRing({
      x: this.redBossOrb.x,
      y: this.redBossOrb.y,
      maxRadius: 110,
      color: '#ef4444',
      life: 0.65,
      maxLife: 0.65,
    });
    this.particles.addRing({
      x: spawnPos.x,
      y: spawnPos.y,
      maxRadius: 76,
      color: '#dc2626',
      life: 0.55,
      maxLife: 0.55,
    });
    this.particles.burst(this.redBossOrb.x, this.redBossOrb.y, 26, '#ef4444', 60, 220);
    const redBossMeta = this.getBossMeta(bossKind);
    this.waveBannerText = `¡ORBE ROJO ACTIVADO! · ¡${redBossMeta.name} HA DESPERTADO!`;
    this.waveBannerTimer = 3.2;
    this.broadcastNetEvent({
      kind: 'ring',
      x: this.redBossOrb.x,
      y: this.redBossOrb.y,
      maxRadius: 110,
      color: '#ef4444',
      life: 0.65,
    });
    this.broadcastNetEvent({
      kind: 'ring',
      x: spawnPos.x,
      y: spawnPos.y,
      maxRadius: 76,
      color: '#dc2626',
      life: 0.55,
    });
    this.broadcastNetEvent({
      kind: 'burst',
      x: this.redBossOrb.x,
      y: this.redBossOrb.y,
      count: 26,
      color: '#ef4444',
    });
    this.broadcastNetEvent({
      kind: 'banner',
      text: this.waveBannerText,
      duration: this.waveBannerTimer,
    });

    if (this.coopRole === 'host') {
      this.broadcastWorldSnapshot();
    }
    return true;
  }

  private tryActivateRedOrbFromTouchClick(click: Vec2 | null): boolean {
    if (!click || !this.input.touchMode) return false;
    const activeOrb = this.coopRole === 'client' ? this.clientRedBossOrb : this.redBossOrb;
    if (!activeOrb || activeOrb.activated) return false;

    const rect = this.redOrbTouchButtonRect;
    const hitButton =
      rect !== null &&
      click.x >= rect.x &&
      click.x <= rect.x + rect.w &&
      click.y >= rect.y &&
      click.y <= rect.y + rect.h;

    let hitOrb = false;
    if (!hitButton) {
      const playerDist = Math.hypot(
        this.player.centerX - activeOrb.x,
        this.player.centerY - activeOrb.y,
      );
      if (playerDist <= 120) {
        const camX = Math.round(this.camera.x + this.camera.offsetX);
        const camY = Math.round(this.camera.y + this.camera.offsetY);
        const worldX = click.x + camX;
        const worldY = click.y + camY;
        const distToOrbBase = Math.hypot(worldX - activeOrb.x, worldY - activeOrb.y);
        const distToOrbVisual = Math.hypot(worldX - activeOrb.x, worldY - (activeOrb.y - 34));
        hitOrb = distToOrbBase <= 38 || distToOrbVisual <= 38;
      }
    }

    if (!hitButton && !hitOrb) return false;
    if (this.coopRole === 'client') {
      this.coopTransport.sendToHost({ type: 'activate_red_orb' });
    } else {
      this.activateRedBossOrb();
    }
    return true;
  }

  private drawHolyShieldRing(ctx: CanvasRenderingContext2D, player: Player): void {
    const pulse = 0.5 + 0.5 * Math.sin(this.worldTime * 4.5);
    ctx.save();
    ctx.globalAlpha = 0.36 + pulse * 0.22;
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    if (typeof ctx.arc === 'function') {
      ctx.arc(player.centerX, player.centerY, 22 + pulse * 2.5, 0, Math.PI * 2);
    }
    ctx.stroke();
    ctx.globalAlpha = 0.22 + pulse * 0.14;
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 5;
    ctx.beginPath();
    if (typeof ctx.arc === 'function') {
      ctx.arc(player.centerX, player.centerY, 23 + pulse * 2.5, 0, Math.PI * 2);
    }
    ctx.stroke();
    ctx.restore();
  }

  private openLocalChestModal(choices: RelicId[], tier?: ChestRewardTier): void {
    this.relicChestModal.open(choices, tier);
    this.chestKeyQueue = [];
    this.input.consumeClick();
    this.input.consumeQueued();
    this.sound.playChestOpen();
  }

  private applyLocalRelicClaim(
    relicId: RelicId | null,
    actor: Player,
    actorBuild: PlayerBuild,
  ): void {
    if (relicId !== null) {
      const res = actorBuild.unlockRelic(relicId);
      if (!res.ok) return;
      actor.syncStats(actorBuild.getStats(this.comboCount), res.hpDelta);
      this.sound.playCheckpoint();
      const meta = RELIC_CATALOG[relicId];
      const rarity = RARITY_CATALOG[meta.rarity];
      const relicText = `+${meta.name} (${rarity.label})`;
      this.particles.burst(actor.centerX, actor.centerY, 22, rarity.color, 60, 210);
      this.particles.addRing({
        x: actor.centerX,
        y: actor.centerY,
        maxRadius: 72,
        color: rarity.color,
        life: 0.5,
        maxLife: 0.5,
      });
      this.particles.addText(actor.centerX, actor.y - 20, relicText, rarity.color, 1.1);
      this.broadcastNetEvent({
        kind: 'burst',
        x: actor.centerX,
        y: actor.centerY,
        count: 22,
        color: rarity.color,
      });
      this.broadcastNetEvent({
        kind: 'ring',
        x: actor.centerX,
        y: actor.centerY,
        maxRadius: 72,
        color: rarity.color,
        life: 0.5,
      });
      this.broadcastNetEvent({
        kind: 'text',
        x: actor.centerX,
        y: actor.y - 20,
        text: relicText,
        color: rarity.color,
        scale: 1.1,
      });
    } else {
      actorBuild.addOrbs(BOSS_CHEST_FALLBACK_ORBS);
      actor.hp = actor.maxHp;
      actor.energy = actor.maxEnergy;
      this.sound.playCheckpoint();
      this.particles.burst(actor.centerX, actor.centerY, 24, '#facc15', 60, 210);
      this.particles.addText(
        actor.centerX,
        actor.y - 20,
        `+${BOSS_CHEST_FALLBACK_ORBS} ORBES · FULL HP!`,
        '#fde047',
        1.1,
      );
      this.broadcastNetEvent({
        kind: 'burst',
        x: actor.centerX,
        y: actor.centerY,
        count: 24,
        color: '#facc15',
      });
      this.broadcastNetEvent({
        kind: 'text',
        x: actor.centerX,
        y: actor.y - 20,
        text: `+${BOSS_CHEST_FALLBACK_ORBS} ORBES · FULL HP!`,
        color: '#fde047',
        scale: 1.1,
      });
    }
  }

  private updateBossChestOpenedState(): void {
    if (!this.bossChest) return;
    if (this.coopRole === 'host') {
      const connected = this.coopSlots.filter((s) => s.connected);
      this.bossChest.opened =
        connected.length > 0 && connected.every((s) => s.chestClaimed);
    } else {
      this.bossChest.opened = this.bossChest.claimedIds.has('local');
    }
  }

  private resolveChestModalClaim(relicId: RelicId | null): void {
    this.relicChestModal.close();
    this.chestKeyQueue = [];
    this.canvas.style.cursor = 'default';

    if (this.coopRole === 'client') {
      this.coopTransport.sendToHost({ type: 'chest_claim', relicId });
      return;
    }

    if (this.coopRole === 'host') {
      const hostSlot = this.coopSlots[0];
      if (!hostSlot || !this.bossChest || !hostSlot.pendingChestChoices || hostSlot.chestClaimed) {
        return;
      }
      if (relicId === null) {
        if (hostSlot.pendingChestChoices.length !== 0) return;
      } else if (!hostSlot.pendingChestChoices.includes(relicId)) {
        return;
      }
      this.applyLocalRelicClaim(relicId, hostSlot.player, hostSlot.build);
      hostSlot.chestClaimed = true;
      hostSlot.pendingChestChoices = null;
      this.bossChest.claimedIds.add(hostSlot.id);
      this.updateBossChestOpenedState();
      this.broadcastWorldSnapshot();
      return;
    }

    if (!this.bossChest || this.bossChest.opened) return;
    this.applyLocalRelicClaim(relicId, this.player, this.build);
    this.bossChest.claimedIds.add('local');
    this.bossChest.opened = true;
  }

  private updateRelicChestModal(): void {
    if (!this.relicChestModal.isOpen) return;

    while (this.chestKeyQueue.length > 0 && this.relicChestModal.isOpen) {
      const code = this.chestKeyQueue.shift()!;
      const res = this.relicChestModal.handleKey(code);
      if (res.action === 'navigate') {
        this.sound.playWeaponSwitch();
      } else if (res.action === 'pick_relic' && res.relicId) {
        this.resolveChestModalClaim(res.relicId);
        return;
      } else if (res.action === 'claim_fallback') {
        this.resolveChestModalClaim(null);
        return;
      }
    }

    if (!this.input.touchMode && this.input.hasMouseMoved) {
      const hovered = this.relicChestModal.updateHover(this.input.mouseX, this.input.mouseY);
      this.canvas.style.cursor = hovered ? 'pointer' : 'default';
    } else {
      this.canvas.style.cursor = 'default';
    }

    const click = this.input.consumeClick();
    if (click) {
      const res = this.relicChestModal.handleClick(click.x, click.y);
      if (res.action === 'pick_relic' && res.relicId) {
        this.resolveChestModalClaim(res.relicId);
      } else if (res.action === 'claim_fallback') {
        this.resolveChestModalClaim(null);
      }
    }
  }

  private damagePlayer(amount: number, fromX: number, fromY: number, invulnDuration: number): void {
    if (
      !this.player.isDashing() &&
      this.player.invulnTimer <= 0 &&
      this.build.tryAbsorbHitWithShield()
    ) {
      this.player.invulnTimer = 0.75;
      this.grantUltimateCharge(this.player, ULTIMATE_CHARGE_RULES.shieldBlock, true);
      this.sound.playShieldBlock();
      this.camera.shake(4, 0.12);
      this.particles.addRing({
        x: this.player.centerX,
        y: this.player.centerY,
        maxRadius: 48,
        color: '#c084fc',
        life: 0.38,
        maxLife: 0.38,
      });
      this.particles.burst(this.player.centerX, this.player.centerY, 14, '#e0f2fe', 45, 160);
      this.particles.addText(this.player.centerX, this.player.y - 16, '¡ESCUDO!', '#e0f2fe', 1.15);
      return;
    }
    const hurt = this.player.takeDamage(amount, fromX, fromY, invulnDuration);
    if (!hurt) return;
    this.hurtVignetteTimer = 0.38;
    this.grantUltimateCharge(this.player, ULTIMATE_CHARGE_RULES.hurt, true);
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
    if (this.mode === 'character_select') {
      this.characterSelect.render(ctx, this.width, this.height, this.worldTime);
      return;
    }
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

    // Mage Black Hole zones (ground space)
    if (this.coopRole === 'client') {
      for (const bh of this.clientBlackHoles) {
        drawBlackHole(
          ctx,
          bh.x,
          bh.y,
          bh.radius,
          bh.pullRadius,
          this.worldTime,
          bh.life / Math.max(0.01, bh.maxLife),
        );
      }
    } else {
      for (const bh of this.blackHoles) {
        drawBlackHole(
          ctx,
          bh.x,
          bh.y,
          bh.radius,
          bh.pullRadius,
          this.worldTime,
          bh.life / Math.max(0.01, bh.maxLife),
        );
      }
    }

    // Optional Red Boss Orb (voluntary challenge summon)
    const activeOrb = this.coopRole === 'client' ? this.clientRedBossOrb : this.redBossOrb;
    if (activeOrb) {
      const orbDist = Math.hypot(
        this.player.centerX - activeOrb.x,
        this.player.centerY - activeOrb.y,
      );
      drawRedBossOrb(
        ctx,
        activeOrb.x,
        activeOrb.y,
        this.worldTime,
        activeOrb.activated,
        !activeOrb.activated && orbDist <= 105,
        this.input.touchMode,
      );
    }

    // Arena Reward Chest (world space)
    if (this.coopRole === 'client') {
      if (this.clientBossChest) {
        const opened = this.clientBossChest.claimedIds.includes(this.coopLocalPlayerId);
        const dist = Math.hypot(
          this.player.centerX - this.clientBossChest.x,
          this.player.centerY - this.clientBossChest.y,
        );
        drawBossChest(
          ctx,
          this.clientBossChest.x,
          this.clientBossChest.y,
          this.worldTime,
          opened,
          !opened && dist <= 90,
          this.clientBossChest.tier,
        );
      }
    } else if (this.bossChest) {
      const opened =
        this.coopRole === 'host'
          ? Boolean(this.coopSlots[0]?.chestClaimed)
          : this.bossChest.opened;
      const dist = Math.hypot(
        this.player.centerX - this.bossChest.x,
        this.player.centerY - this.bossChest.y,
      );
      drawBossChest(
        ctx,
        this.bossChest.x,
        this.bossChest.y,
        this.worldTime,
        opened,
        !opened && dist <= 90,
        this.bossChest.tier,
      );
    }

    // Elemental ground hazard zones (e.g. Acid Poison Pools)
    for (const zone of this.groundZones) {
      const lifeRatio = Math.max(0, Math.min(1, zone.life / Math.max(0.01, zone.maxLife)));
      const fade = Math.min(1, lifeRatio * 4);
      const pulse = 0.94 + Math.sin(this.worldTime * 7 + zone.id) * 0.06;
      ctx.save();
      ctx.globalAlpha = 0.34 * fade;
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.arc(zone.x, zone.y, zone.radius * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 0.48 * fade;
      ctx.fillStyle = zone.color;
      ctx.beginPath();
      ctx.arc(zone.x, zone.y, zone.radius * 0.72 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 0.72 * fade;
      ctx.strokeStyle = '#bbf7d0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(zone.x, zone.y, zone.radius * pulse, 0, Math.PI * 2);
      ctx.stroke();

      // Animated toxic bubbles inside pool
      for (let b = 0; b < 4; b++) {
        const phase = (this.worldTime * 2.2 + zone.id * 0.7 + b * 1.57) % 1;
        const ba = b * 1.57 + zone.id;
        const br = zone.radius * (0.25 + (b % 2) * 0.32);
        const bx = zone.x + Math.cos(ba) * br;
        const by = zone.y + Math.sin(ba) * br - phase * 6;
        ctx.globalAlpha = (1 - phase) * 0.75 * fade;
        ctx.fillStyle = '#dcfce7';
        ctx.beginPath();
        ctx.arc(bx, by, 2 + (1 - phase) * 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Y-sorted pass for pickups, enemies, and player(s)
    const drawables: Array<{ sortY: number; draw: () => void }> = [];
    const clientSnap = this.coopRole === 'client' ? this.interpolator.sample() : null;

    if (this.coopRole === 'client' && clientSnap) {
      for (const pk of clientSnap.pickups) {
        const tempPickup = new Pickup(pk.kind, pk.x, pk.y);
        drawables.push({
          sortY: pk.y + 8,
          draw: () => tempPickup.render(ctx),
        });
      }
      for (const enemy of this.clientEnemyCache.values()) {
        if (enemy.dead) continue;
        drawables.push({
          sortY: enemy.y + enemy.h,
          draw: () => enemy.render(ctx),
        });
      }
      for (const pSnap of clientSnap.players) {
        if (!pSnap.connected) continue;
        let pEntity = this.clientPlayerCache.get(pSnap.id);
        if (!pEntity) {
          pEntity = new Player(pSnap.x, pSnap.y);
          this.clientPlayerCache.set(pSnap.id, pEntity);
        }
        applyPlayerSnapshotToEntity(pEntity, pSnap);
        if (pSnap.characterId) {
          pEntity.characterId = pSnap.characterId;
        }
        if (pSnap.classAbilityCooldown !== undefined) {
          pEntity.classAbilityCooldown = pSnap.classAbilityCooldown;
        }
        pEntity.orcRoarBuffTimer = pSnap.orcRoarActive ? 0.2 : 0;
        pEntity.orcUltBuffTimer = pSnap.orcUltActive ? 0.2 : 0;
        pEntity.animTime = this.worldTime;
        drawables.push({
          sortY: pEntity.y + pEntity.h,
          draw: () =>
            pEntity!.render(ctx, pSnap.activeElement, {
              displayName: pSnap.name,
              nameColor: pSnap.nameColor,
              slotIndex: pSnap.slotIndex,
              downed: pSnap.lifeState === 'downed',
              reviveProgress: pSnap.reviveProgress,
              characterId: pSnap.characterId ?? pEntity!.characterId,
              orcRoarActive: Boolean(pSnap.orcRoarActive),
              orcUltActive: Boolean(pSnap.orcUltActive),
              ultimateReady: (pSnap.ultimateCharge ?? 0) >= 100,
            }),
        });
      }
      for (const t of this.clientTurrets) {
        drawables.push({
          sortY: t.y + 28,
          draw: () => {
            if (t.overcharged) {
              ctx.save();
              ctx.strokeStyle = '#facc15';
              ctx.globalAlpha = 0.55 + Math.sin(this.worldTime * 8) * 0.2;
              ctx.lineWidth = 2.4;
              ctx.beginPath();
              ctx.arc(t.x + 14, t.y + 22, 20 + Math.sin(this.worldTime * 6) * 2, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }
            drawEngineerTurret(
              ctx,
              {
                x: t.x,
                y: t.y,
                w: 28,
                h: 28,
                hp: t.hp,
                maxHp: t.maxHp,
                aimAngle: t.aimAngle,
                life: t.life,
                maxLife: t.maxLife,
                hurtFlashTimer: t.hurtFlashTimer,
                muzzleFlashTimer: t.muzzleFlashTimer,
              },
              this.worldTime,
            );
          },
        });
      }
      for (const c of this.clientShadowClones) {
        drawables.push({
          sortY: c.y + 28,
          draw: () =>
            renderPlayerSprite(ctx, {
              x: c.x,
              y: c.y,
              w: 26,
              h: 28,
              vx: 0,
              vy: 0,
              facing: c.facing,
              grounded: true,
              animTime: this.worldTime,
              scaleX: 1,
              scaleY: 1,
              invulnTimer: 0,
              dashTimer: 0,
              hurtStunTimer: 0,
              attackVisualTimer: c.attackVisualTimer,
              activeWeapon: c.activeWeapon,
              comboStep: c.comboStep,
              aimAngle: c.aimAngle,
              activeElement: c.activeElement,
              characterId: 'ninja',
              isShadowClone: true,
            }),
        });
      }
    } else {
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
      for (const turret of this.turrets) {
        if (turret.hp <= 0 || turret.life <= 0) continue;
        drawables.push({
          sortY: turret.y + turret.h,
          draw: () => {
            if (turret.overcharged) {
              ctx.save();
              ctx.strokeStyle = '#facc15';
              ctx.globalAlpha = 0.55 + Math.sin(this.worldTime * 8) * 0.2;
              ctx.lineWidth = 2.4;
              ctx.beginPath();
              ctx.arc(
                turret.x + turret.w * 0.5,
                turret.y + turret.h * 0.78,
                20 + Math.sin(this.worldTime * 6) * 2,
                0,
                Math.PI * 2,
              );
              ctx.stroke();
              ctx.restore();
            }
            drawEngineerTurret(ctx, turret, this.worldTime);
          },
        });
      }
      for (const clone of this.shadowClones) {
        if (clone.life <= 0) continue;
        const cloneOwner = this.resolveOwnerActor(clone.ownerId);
        const cloneElem = cloneOwner.actorBuild.getWeaponElement(clone.activeWeapon);
        drawables.push({
          sortY: clone.y + clone.h,
          draw: () =>
            renderPlayerSprite(ctx, {
              x: clone.x,
              y: clone.y,
              w: clone.w,
              h: clone.h,
              vx: 0,
              vy: 0,
              facing: clone.facing,
              grounded: true,
              animTime: this.worldTime,
              scaleX: 1,
              scaleY: 1,
              invulnTimer: 0,
              dashTimer: 0,
              hurtStunTimer: 0,
              attackVisualTimer: clone.attackVisualTimer,
              activeWeapon: clone.activeWeapon,
              comboStep: clone.comboStep,
              aimAngle: clone.aimAngle,
              activeElement: cloneElem,
              characterId: 'ninja',
              isShadowClone: true,
            }),
        });
      }
      if (this.coopRole === 'host' && this.coopSlots.length > 0) {
        for (const slot of this.coopSlots) {
          if (!slot.connected) continue;
          const elem = slot.build.getWeaponElement(slot.player.activeWeapon);
          drawables.push({
            sortY: slot.player.y + slot.player.h,
            draw: () => {
              slot.player.render(ctx, elem, {
                displayName: slot.name,
                nameColor: slot.nameColor,
                slotIndex: slot.slotIndex,
                downed: slot.lifeState === 'downed',
                reviveProgress: slot.reviveProgress,
                characterId: slot.characterId,
                orcRoarActive: slot.player.isOrcRoarActive(),
              });
              if (
                slot.lifeState === 'alive' &&
                slot.build.hasRelic('escudo_atenea') &&
                slot.build.holyShieldReady
              ) {
                this.drawHolyShieldRing(ctx, slot.player);
              }
            },
          });
        }
      } else {
        const activeElement = this.build.getWeaponElement(this.player.activeWeapon);
        const soloName = this.getLocalDisplayName();
        const soloPalette = getCoopPlayerPalette(this.getLocalSlotIndex());
        drawables.push({
          sortY: this.player.y + this.player.h,
          draw: () => {
            this.player.render(ctx, activeElement, {
              ...(soloName
                ? {
                    displayName: soloName,
                    nameColor: soloPalette.nameColor,
                    slotIndex: soloPalette.slotIndex,
                  }
                : {}),
              characterId: this.player.characterId,
              orcRoarActive: this.player.isOrcRoarActive(),
            });
            if (this.build.hasRelic('escudo_atenea') && this.build.holyShieldReady) {
              this.drawHolyShieldRing(ctx, this.player);
            }
          },
        });
      }
    }

    drawables.sort((a, b) => a.sortY - b.sortY);
    for (const d of drawables) {
      d.draw();
    }

    // Projectiles
    const renderProjectiles =
      this.coopRole === 'client' && clientSnap ? clientSnap.projectiles : this.projectiles;
    for (const proj of renderProjectiles) {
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
      } else if (proj.shape === 'cryo_shard') {
        const angle = proj.angle ?? Math.atan2(proj.vy, proj.vx);
        ctx.translate(proj.x, proj.y);
        ctx.rotate(angle);
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 12;
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(proj.radius * 1.45, 0);
        ctx.lineTo(-proj.radius * 0.35, -proj.radius * 0.65);
        ctx.lineTo(-proj.radius * 1.15, 0);
        ctx.lineTo(-proj.radius * 0.35, proj.radius * 0.65);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.moveTo(proj.radius * 0.95, 0);
        ctx.lineTo(-proj.radius * 0.25, -proj.radius * 0.3);
        ctx.lineTo(-proj.radius * 0.55, 0);
        ctx.lineTo(-proj.radius * 0.25, proj.radius * 0.3);
        ctx.closePath();
        ctx.fill();
      } else if (proj.shape === 'boomerang') {
        const bm = (proj as Projectile).boomerang;
        const spin = bm ? bm.spinAngle : this.worldTime * 18 + proj.id;
        const hasSparkle = Boolean(bm?.sparkle);
        ctx.translate(proj.x, proj.y);
        ctx.rotate(spin);

        // Curved spinning V-boomerang
        const r = proj.radius;
        ctx.shadowColor = hasSparkle ? '#fde047' : proj.color;
        ctx.shadowBlur = hasSparkle ? 14 : 9;
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-r * 0.82, -r * 0.48);
        ctx.quadraticCurveTo(r * 0.25, -r * 0.15, r * 0.85, -r * 0.05);
        ctx.quadraticCurveTo(r * 0.25, r * 0.15, -r * 0.62, r * 0.72);
        ctx.stroke();

        ctx.strokeStyle = proj.color;
        ctx.lineWidth = 3.6;
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.strokeStyle = hasSparkle ? '#fefce8' : '#e2e8f0';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Shimmering sparkles ("brillitos") on charged 3-boomerang cone
        if (hasSparkle) {
          for (let s = 0; s < 3; s++) {
            const sa = this.worldTime * 10 + s * 2.1 + proj.id;
            const sx = Math.cos(sa) * (r * 0.95);
            const sy = Math.sin(sa) * (r * 0.95);
            const sp = 2.6 + Math.sin(this.worldTime * 22 + s * 1.9) * 1.4;
            ctx.fillStyle = s % 2 === 0 ? '#ffffff' : '#fde047';
            ctx.beginPath();
            ctx.moveTo(sx, sy - sp);
            ctx.lineTo(sx + sp * 0.35, sy - sp * 0.35);
            ctx.lineTo(sx + sp, sy);
            ctx.lineTo(sx + sp * 0.35, sy + sp * 0.35);
            ctx.lineTo(sx, sy + sp);
            ctx.lineTo(sx - sp * 0.35, sy + sp * 0.35);
            ctx.lineTo(sx - sp, sy);
            ctx.lineTo(sx - sp * 0.35, sy - sp * 0.35);
            ctx.closePath();
            ctx.fill();
          }
        }
      } else if (proj.shape === 'spectral_dagger') {
        const angle = proj.angle ?? Math.atan2(proj.vy, proj.vx);
        const canTransform =
          typeof ctx.translate === 'function' && typeof ctx.rotate === 'function';
        if (canTransform) {
          ctx.translate(proj.x, proj.y);
          ctx.rotate(angle);
        }
        const dx = canTransform ? 0 : proj.x;
        const dy = canTransform ? 0 : proj.y;
        const r = proj.radius;
        ctx.shadowColor = '#f43f5e';
        ctx.shadowBlur = 14;
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.moveTo(dx + r * 1.9, dy);
        ctx.lineTo(dx - r * 0.4, dy - r * 0.65);
        ctx.lineTo(dx - r * 1.25, dy);
        ctx.lineTo(dx - r * 0.4, dy + r * 0.65);
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#fff1f2';
        ctx.beginPath();
        ctx.moveTo(dx + r * 1.4, dy);
        ctx.lineTo(dx - r * 0.3, dy - r * 0.32);
        ctx.lineTo(dx - r * 0.85, dy);
        ctx.lineTo(dx - r * 0.3, dy + r * 0.32);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#fda4af';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(dx - r * 0.5, dy - r * 0.72);
        ctx.lineTo(dx - r * 0.5, dy + r * 0.72);
        ctx.stroke();
      } else if (proj.shape === 'acid_glob') {
        ctx.fillStyle = '#22c55e';
        ctx.shadowColor = '#4ade80';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(proj.x, proj.y, proj.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#bbf7d0';
        ctx.beginPath();
        ctx.arc(proj.x - 2.2, proj.y - 2.2, proj.radius * 0.42, 0, Math.PI * 2);
        ctx.fill();
      } else if (proj.shape === 'mech_missile') {
        const angle = proj.angle ?? Math.atan2(proj.vy, proj.vx);
        const canTransform =
          typeof ctx.translate === 'function' && typeof ctx.rotate === 'function';
        if (canTransform) {
          ctx.translate(proj.x, proj.y);
          ctx.rotate(angle);
        }
        const mx = canTransform ? 0 : proj.x;
        const my = canTransform ? 0 : proj.y;
        const r = Math.max(6, proj.radius);
        const flameLen = r * (1.25 + Math.sin(this.worldTime * 36 + proj.id) * 0.35);

        // Blazing orange thruster plume
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.moveTo(mx - r * 0.9, my - r * 0.34);
        ctx.lineTo(mx - r * 0.9 - flameLen, my);
        ctx.lineTo(mx - r * 0.9, my + r * 0.34);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.moveTo(mx - r * 0.9, my - r * 0.16);
        ctx.lineTo(mx - r * 0.9 - flameLen * 0.55, my);
        ctx.lineTo(mx - r * 0.9, my + r * 0.16);
        ctx.closePath();
        ctx.fill();

        // Tail fins
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.moveTo(mx - r * 0.95, my - r * 0.38);
        ctx.lineTo(mx - r * 1.2, my - r * 0.85);
        ctx.lineTo(mx - r * 0.45, my - r * 0.42);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(mx - r * 0.95, my + r * 0.38);
        ctx.lineTo(mx - r * 1.2, my + r * 0.85);
        ctx.lineTo(mx - r * 0.45, my + r * 0.42);
        ctx.closePath();
        ctx.fill();

        // Armored slate body + crimson warhead nose
        ctx.fillStyle = '#475569';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.6;
        ctx.fillRect(mx - r * 0.9, my - r * 0.42, r * 1.5, r * 0.84);
        ctx.strokeRect(mx - r * 0.9, my - r * 0.42, r * 1.5, r * 0.84);
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.moveTo(mx + r * 0.55, my - r * 0.44);
        ctx.lineTo(mx + r * 1.45, my);
        ctx.lineTo(mx + r * 0.55, my + r * 0.44);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(mx - r * 0.65, my - r * 0.24, r * 1.0, r * 0.16);
      } else if (proj.shape === 'gift_bomb') {
        const size = Math.max(10, proj.radius * 1.75);
        const half = size * 0.5;
        const ribbonW = Math.max(2.6, size * 0.22);
        ctx.translate(proj.x, proj.y);
        ctx.rotate(this.worldTime * 8 + proj.id);

        ctx.shadowColor = proj.color;
        ctx.shadowBlur = 12;
        ctx.fillStyle = proj.color;
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(-half, -half, size, size, 2.5);
        ctx.fill();
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.fillStyle = '#fde047';
        ctx.fillRect(-ribbonW * 0.5, -half + 0.8, ribbonW, size - 1.6);
        ctx.fillRect(-half + 0.8, -ribbonW * 0.5, size - 1.6, ribbonW);

        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = Math.max(1.5, size * 0.13);
        ctx.beginPath();
        ctx.ellipse(-size * 0.18, -half - 2.2, size * 0.18, size * 0.11, -0.4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(size * 0.18, -half - 2.2, size * 0.18, size * 0.11, 0.4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(0, -half - 1.4, Math.max(1.2, size * 0.085), 0, Math.PI * 2);
        ctx.fill();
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

    // Continuous Magma Flame Streams (layered roaring fire plume)
    for (const stream of this.flameStreams) {
      const lifeRatio = Math.max(0, Math.min(1, stream.life / Math.max(0.01, stream.maxLife)));
      const rampIn = Math.min(1, (stream.maxLife - stream.life) / 0.12);
      const rampOut = Math.min(1, lifeRatio * 4);
      const envelope = rampIn * rampOut;
      const reach = stream.range * (0.35 + 0.65 * rampIn);
      const t = this.worldTime * 18 + stream.id * 1.7;

      ctx.save();
      ctx.translate(stream.x, stream.y);
      ctx.rotate(stream.angle);

      const drawFlameLayer = (
        lenScale: number,
        widthScale: number,
        color: string,
        alpha: number,
        phaseOffset: number,
      ): void => {
        const len = reach * lenScale;
        const halfSpread = Math.tan(stream.halfArc) * len * widthScale;
        const startX = 14;
        const midX = startX + (len - startX) * 0.55;
        const wave1 = Math.sin(t + phaseOffset) * 8 * widthScale;
        const wave2 = Math.cos(t * 1.3 + phaseOffset) * 10 * widthScale;

        ctx.globalAlpha = alpha * envelope;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(startX, -4 * widthScale);
        ctx.quadraticCurveTo(midX, -halfSpread * 0.68 + wave1, len, -halfSpread * 0.42 + wave2);
        ctx.quadraticCurveTo(len + 14 * lenScale, wave1 * 0.5, len, halfSpread * 0.42 - wave2);
        ctx.quadraticCurveTo(midX, halfSpread * 0.68 - wave1, startX, 4 * widthScale);
        ctx.closePath();
        ctx.fill();
      };

      // Outer crimson-orange plume, mid bright amber flame, inner white-yellow jet
      ctx.shadowColor = '#f97316';
      ctx.shadowBlur = 16;
      drawFlameLayer(1.0, 1.0, '#ea580c', 0.52, 0);
      drawFlameLayer(0.86, 0.78, '#fb923c', 0.72, 1.8);
      ctx.shadowBlur = 8;
      drawFlameLayer(0.64, 0.52, '#fde047', 0.85, 3.4);
      ctx.shadowBlur = 0;
      drawFlameLayer(0.38, 0.28, '#fffbeb', 0.92, 5.1);

      // Flickering flame tongues near the tip
      for (let f = 0; f < 5; f++) {
        const progress = ((this.worldTime * 3.8 + f * 0.2 + stream.id * 0.3) % 1);
        const fx = 22 + progress * (reach - 18);
        const maxY = Math.tan(stream.halfArc) * fx * 0.75;
        const fy = Math.sin(f * 2.4 + t * 0.7) * maxY;
        const fr = (1 - progress * 0.55) * 9.5;
        ctx.globalAlpha = (1 - progress * 0.7) * 0.75 * envelope;
        ctx.fillStyle = progress < 0.45 ? '#fde047' : '#f97316';
        ctx.beginPath();
        ctx.arc(fx, fy, fr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Short-duration Voltaic Lightning Beams
    for (const beam of this.lightningBeams) {
      const ratio = Math.max(0, Math.min(1, beam.life / Math.max(0.01, beam.maxLife)));
      const dx = beam.x2 - beam.x1;
      const dy = beam.y2 - beam.y1;
      const len = Math.max(1, Math.hypot(dx, dy));
      const nx = -dy / len;
      const ny = dx / len;
      const segments = 9;

      const pts: Array<{ x: number; y: number }> = [];
      for (let s = 0; s <= segments; s++) {
        const t = s / segments;
        const jitter =
          s === 0 || s === segments
            ? 0
            : Math.sin(this.worldTime * 90 + s * 4.7) * (beam.width * 0.36);
        pts.push({
          x: beam.x1 + dx * t + nx * jitter,
          y: beam.y1 + dy * t + ny * jitter,
        });
      }

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = Math.min(1, ratio * 1.4);
      ctx.strokeStyle = beam.color;
      ctx.shadowColor = beam.color;
      ctx.shadowBlur = 18;
      ctx.lineWidth = Math.max(4, beam.width * 0.42 * ratio);
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let s = 1; s < pts.length; s++) {
        ctx.lineTo(pts[s].x, pts[s].y);
      }
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.8, 4 * ratio);
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let s = 1; s < pts.length; s++) {
        ctx.lineTo(pts[s].x, pts[s].y);
      }
      ctx.stroke();
      ctx.restore();
    }

    this.particles.render(ctx);
    ctx.restore();

    // Subtle winter frost vignette + boss tension / hurt edge vignette
    if (typeof ctx.createRadialGradient === 'function') {
      const vignette = ctx.createRadialGradient(
        this.width * 0.5,
        this.height * 0.5,
        this.height * 0.36,
        this.width * 0.5,
        this.height * 0.5,
        this.width * 0.65,
      );
      vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vignette.addColorStop(1, 'rgba(4, 14, 30, 0.42)');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, this.width, this.height);

      const vignetteBossList =
        this.coopRole === 'client' ? Array.from(this.clientEnemyCache.values()) : this.enemies;
      if (vignetteBossList.some((e) => !e.dead && isBossEnemyKind(e.kind))) {
        const pulse = 0.12 + Math.sin(this.worldTime * 3.5) * 0.04;
        const bossVig = ctx.createRadialGradient(
          this.width * 0.5,
          this.height * 0.5,
          this.height * 0.34,
          this.width * 0.5,
          this.height * 0.5,
          this.width * 0.68,
        );
        bossVig.addColorStop(0, 'rgba(0, 0, 0, 0)');
        bossVig.addColorStop(1, `rgba(124, 58, 237, ${pulse.toFixed(3)})`);
        ctx.fillStyle = bossVig;
        ctx.fillRect(0, 0, this.width, this.height);
      }

      if (this.hurtVignetteTimer > 0) {
        const intensity = Math.min(1, this.hurtVignetteTimer / 0.38) * 0.44;
        const hurtVig = ctx.createRadialGradient(
          this.width * 0.5,
          this.height * 0.5,
          this.height * 0.3,
          this.width * 0.5,
          this.height * 0.5,
          this.width * 0.64,
        );
        hurtVig.addColorStop(0, 'rgba(220, 38, 38, 0)');
        hurtVig.addColorStop(1, `rgba(220, 38, 38, ${intensity.toFixed(3)})`);
        ctx.fillStyle = hurtVig;
        ctx.fillRect(0, 0, this.width, this.height);
      }
    }

    // Gentle screen-space foreground snowfall
    drawFestiveSnowfall(ctx, this.width, this.height, this.worldTime, 24, camX * 0.4, camY * 0.4, 0.65);

    // HUD & overlays
    if (this.mode !== 'title') {
      this.renderHUD(ctx);

      if (this.coopRole !== 'solo') {
        const hudEntries: SquadHudEntry[] =
          this.coopRole === 'host'
            ? this.coopSlots.map((s) => ({
                id: s.id,
                slotIndex: s.slotIndex,
                name: s.name,
                nameColor: s.nameColor,
                hp: s.player.hp,
                maxHp: s.player.maxHp,
                lifeState: s.lifeState,
                reviveProgress: s.reviveProgress,
                connected: s.connected,
              }))
            : (clientSnap?.players ?? []).map((p) => ({
                id: p.id,
                slotIndex: p.slotIndex,
                name: p.name,
                nameColor: p.nameColor,
                hp: p.hp,
                maxHp: p.maxHp,
                lifeState: p.lifeState,
                reviveProgress: p.reviveProgress,
                connected: p.connected,
              }));

        const arrowTargets: AllyPointerTarget[] =
          this.coopRole === 'host'
            ? this.coopSlots.map((s) => ({
                id: s.id,
                name: s.name,
                nameColor: s.nameColor,
                centerX: s.player.centerX,
                centerY: s.player.centerY,
                lifeState: s.lifeState,
                connected: s.connected,
              }))
            : (clientSnap?.players ?? []).map((p) => ({
                id: p.id,
                name: p.name,
                nameColor: p.nameColor,
                centerX: p.x + 13,
                centerY: p.y + 14,
                lifeState: p.lifeState,
                connected: p.connected,
              }));

        renderOffscreenAllyArrows(
          ctx,
          this.width,
          this.height,
          camX,
          camY,
          arrowTargets,
          this.coopLocalPlayerId,
          this.worldTime,
        );
        renderSquadHud(
          ctx,
          this.width,
          hudEntries,
          this.coopLocalPlayerId,
          this.coopRoomCode,
          this.coopRole === 'host' ? this.coopPortalCountdown : this.clientPortalCountdown,
        );
      }

      // Offscreen golden diamond arrow pointing toward unopened Boss Reward Chest
      const chestTarget =
        this.coopRole === 'client'
          ? this.clientBossChest &&
            !this.clientBossChest.claimedIds.includes(this.coopLocalPlayerId)
            ? this.clientBossChest
            : null
          : this.bossChest &&
              !(this.coopRole === 'host'
                ? Boolean(this.coopSlots[0]?.chestClaimed)
                : this.bossChest.opened)
            ? this.bossChest
            : null;
      if (chestTarget) {
        const sx = chestTarget.x - camX;
        const sy = chestTarget.y - camY;
        if (sx < 20 || sx > this.width - 20 || sy < 20 || sy > this.height - 20) {
          const cx = this.width * 0.5;
          const cy = this.height * 0.5;
          const angle = Math.atan2(sy - cy, sx - cx);
          const pad = 38;
          const ex = Math.max(pad, Math.min(this.width - pad, sx));
          const ey = Math.max(pad, Math.min(this.height - pad, sy));
          const pulse = 1 + Math.sin(this.worldTime * 5) * 0.1;
          ctx.save();
          if (typeof ctx.translate === 'function' && typeof ctx.rotate === 'function') {
            ctx.translate(ex, ey);
            ctx.rotate(angle);
            if (typeof ctx.scale === 'function') {
              ctx.scale(pulse, pulse);
            }
            ctx.fillStyle = '#facc15';
            ctx.strokeStyle = '#78350f';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(14, 0);
            ctx.lineTo(-4, -9);
            ctx.lineTo(-9, 0);
            ctx.lineTo(-4, 9);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#fef9c3';
            ctx.beginPath();
            ctx.moveTo(6, 0);
            ctx.lineTo(-1, -4);
            ctx.lineTo(-4, 0);
            ctx.lineTo(-1, 4);
            ctx.closePath();
            ctx.fill();
          } else {
            ctx.fillStyle = '#facc15';
            ctx.fillRect(ex - 8, ey - 8, 16, 16);
          }
          ctx.restore();
        }
      }
    }

    if (this.mode === 'upgrade') {
      const isCoop = this.coopRole !== 'solo';
      const connectedCount = this.getActivePlayerCount();
      const readyCount =
        this.coopRole === 'host'
          ? this.coopSlots.filter((s) => s.connected && s.ready).length
          : this.clientShopReadyIds.length;
      const localReady =
        this.coopRole === 'host'
          ? Boolean(this.coopSlots[0]?.ready)
          : this.clientLocalReady;
      const readyTimerSec =
        this.coopRole === 'host'
          ? Math.ceil(this.coopShopTimer)
          : Math.ceil(this.clientShopTimerSec);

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
          isCoop,
          readyCount: isCoop ? readyCount : undefined,
          totalPlayers: isCoop ? connectedCount : undefined,
          localReady: isCoop ? localReady : undefined,
          readyTimerSec: isCoop ? readyTimerSec : undefined,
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
        { ...this.settings, volume: this.sound.getVolume() },
      );
    } else if (this.mode === 'paused' || this.coopLocalPaused) {
      this.pauseMenu.render(ctx, this.width, this.height, this.worldTime, {
        ...this.settings,
        volume: this.sound.getVolume(),
      });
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

    this.redOrbTouchButtonRect = null;
    if (
      this.mode === 'playing' &&
      !this.relicChestModal.isOpen &&
      !this.coopLocalPaused &&
      this.input.touchMode &&
      activeOrb &&
      !activeOrb.activated &&
      Math.hypot(this.player.centerX - activeOrb.x, this.player.centerY - activeOrb.y) <= 120
    ) {
      this.redOrbTouchButtonRect = drawRedOrbTouchActionButton(
        ctx,
        this.width,
        this.height,
        this.worldTime,
      );
    }

    if (this.relicChestModal.isOpen) {
      this.relicChestModal.render(ctx, this.width, this.height, this.build, this.worldTime);
    }
  }

  private renderHUD(ctx: CanvasRenderingContext2D): void {
    // Simplified, borderless top-left RPG HUD (no enclosing card box, icon-only weapons & magic)
    const hpRatio = this.player.maxHp > 0 ? Math.max(0, Math.min(1, this.player.hp / this.player.maxHp)) : 0;
    const activeWeaponElement = this.build.getWeaponElement(this.player.activeWeapon);
    const activeMagicEl = this.getActiveMagicElement();
    const magicCfg = getElementalMagicConfig(activeMagicEl);

    ctx.save();

    // Framed Goop Portrait medallion + ARENA ribbon
    drawGoopPortrait(ctx, 44, 44, 24, {
      activeElement: activeWeaponElement !== 'none' ? activeWeaponElement : activeMagicEl,
      hpRatio,
      arenaNumber: this.arenaNumber,
      animTime: this.worldTime,
      characterId: this.player.characterId,
    });

    // Segmented Hearts row (6 glossy hearts) + crisp outlined HP number
    const heartCount = 6;
    const scaledHearts = hpRatio * heartCount;
    for (let i = 0; i < heartCount; i++) {
      const fillState: 'full' | 'half' | 'empty' =
        scaledHearts >= i + 0.75 ? 'full' : scaledHearts >= i + 0.25 ? 'half' : 'empty';
      drawHeartIcon(ctx, 84 + i * 19, 26, 15, fillState);
    }

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '800 11px ui-sans-serif, system-ui, sans-serif';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(9, 13, 24, 0.9)';
    const hpLabel = `${Math.round(this.player.hp)}/${this.player.maxHp}`;
    ctx.strokeText(hpLabel, 198, 26.5);
    ctx.fillStyle = '#ffe4e6';
    ctx.fillText(hpLabel, 198, 26.5);

    // Goop/Energy bar with Mana Drop icon + Orbs counter (borderless)
    const energyRatio = this.player.maxEnergy > 0 ? this.player.energy / this.player.maxEnergy : 0;
    drawManaDropIcon(ctx, 83, 50, 15);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(94, 43, 136, 14, 7);
    ctx.fill();
    ctx.stroke();
    const eGrad = ctx.createLinearGradient(94, 0, 230, 0);
    eGrad.addColorStop(0, '#0284c7');
    eGrad.addColorStop(1, '#38bdf8');
    ctx.fillStyle = eGrad;
    ctx.beginPath();
    ctx.roundRect(95, 44, Math.max(0, 134 * energyRatio), 12, 6);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f0f9ff';
    ctx.font = '800 9.5px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText(`${Math.round(this.player.energy)}/${this.player.maxEnergy}`, 162, 50.5);

    // Compact Orbs count
    drawOrbCoinIcon(ctx, 244, 50, 13);
    ctx.textAlign = 'left';
    ctx.font = '800 11.5px ui-sans-serif, system-ui, sans-serif';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(9, 13, 24, 0.9)';
    const orbLabel = `${this.build.orbs}`;
    ctx.strokeText(orbLabel, 255, 50.5);
    ctx.fillStyle = '#fde68a';
    ctx.fillText(orbLabel, 255, 50.5);

    // Compact icon-only unlocked weapon slots (NO weapon names!) + [F] Magic icon slot
    const unlockedWeapons = this.build.getUnlockedWeapons();
    const weaponDefaultColors: Record<MeleeWeapon, string> = {
      blade: '#38bdf8',
      whip: '#facc15',
      hammer: '#fb923c',
      boomerang: '#34d399',
    };
    const weaponKeyMap: Record<MeleeWeapon, string> = {
      blade: '1',
      whip: '2',
      hammer: '3',
      boomerang: '4',
    };
    const chargeRatio = this.player.getWeaponChargeRatio();
    const slotSize = 34;
    const slotGap = 6;
    const slotsY = 74;
    let slotX = 80;

    for (const weapon of unlockedWeapons) {
      const isActive = this.player.activeWeapon === weapon;
      const wElem = this.build.getWeaponElement(weapon);
      const accent = this.getElementAccent(wElem) ?? weaponDefaultColors[weapon];

      ctx.fillStyle = isActive ? 'rgba(15, 23, 42, 0.92)' : 'rgba(10, 14, 26, 0.65)';
      ctx.strokeStyle = isActive ? accent : 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = isActive ? 2 : 1;
      ctx.beginPath();
      ctx.roundRect(slotX, slotsY, slotSize, slotSize, 8);
      ctx.fill();
      ctx.stroke();

      if (isActive && chargeRatio > 0.04) {
        ctx.save();
        ctx.globalAlpha = 0.42;
        ctx.fillStyle = '#fde047';
        const fillH = slotSize * chargeRatio;
        ctx.beginPath();
        ctx.roundRect(slotX, slotsY + (slotSize - fillH), slotSize, fillH, 8);
        ctx.fill();
        ctx.restore();
      }

      drawWeaponIcon(ctx, slotX + slotSize * 0.5, slotsY + slotSize * 0.5, 18, weapon);

      // Tiny slot key badge
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = '800 8.5px ui-sans-serif, system-ui, sans-serif';
      ctx.fillStyle = isActive ? accent : '#94a3b8';
      ctx.fillText(weaponKeyMap[weapon], slotX + 4, slotsY + 3);

      slotX += slotSize + slotGap;
    }

    // Compact [F] Character Class Ability slot right beside weapon icons
    const classMeta = getCharacterMeta(this.player.characterId);
    const classCd = this.player.getClassAbilityCooldown();
    const classMaxCd = this.player.getClassAbilityMaxCooldown();
    const classReady = this.player.isClassAbilityReady();
    const classHasEnergy = this.player.energy >= classMeta.ability.energyCost;
    const classRatio = classMaxCd > 0 ? Math.max(0, Math.min(1, 1 - classCd / classMaxCd)) : 1;
    const classX = slotX + 4;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = classReady ? classMeta.color : 'rgba(100, 116, 139, 0.45)';
    ctx.lineWidth = classReady ? 2 : 1;
    ctx.beginPath();
    ctx.roundRect(classX, slotsY, slotSize, slotSize, 8);
    ctx.fill();
    ctx.stroke();

    if (classRatio > 0) {
      ctx.save();
      ctx.globalAlpha = classReady ? 0.3 : 0.16;
      ctx.fillStyle = classHasEnergy ? classMeta.color : '#64748b';
      const fillH = slotSize * classRatio;
      ctx.beginPath();
      ctx.roundRect(classX, slotsY + (slotSize - fillH), slotSize, fillH, 8);
      ctx.fill();
      ctx.restore();
    }

    drawClassEmblem(ctx, classX + slotSize * 0.5, slotsY + slotSize * 0.5, 22, this.player.characterId);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = '800 8.5px ui-sans-serif, system-ui, sans-serif';
    ctx.fillStyle = classReady ? classMeta.color : '#94a3b8';
    ctx.fillText('F', classX + 4, slotsY + 3);

    if (classCd > 0) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '800 10px ui-sans-serif, system-ui, sans-serif';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(9, 13, 24, 0.92)';
      const classCdText = `${classCd.toFixed(1)}`;
      ctx.strokeText(classCdText, classX + slotSize * 0.5, slotsY + slotSize * 0.5);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(classCdText, classX + slotSize * 0.5, slotsY + slotSize * 0.5);
    }

    // Compact Elemental Magic badge beside [F] slot (hold Shoot to charge)
    const magicCd = this.player.getMagicCooldown();
    const magicMaxCd = this.player.getMagicMaxCooldown(activeMagicEl);
    const magicReady = this.player.isMagicReady(activeMagicEl);
    const magicHasEnergy = this.player.energy >= magicCfg.energyCost;
    const magicRatio = magicMaxCd > 0 ? Math.max(0, Math.min(1, 1 - magicCd / magicMaxCd)) : 1;
    const magicChargeRatio = this.player.getMagicChargeRatio();
    const magicSize = 30;
    const magicX = classX + slotSize + 8;
    const magicY = slotsY + (slotSize - magicSize) * 0.5;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    ctx.strokeStyle =
      magicChargeRatio > 0.04
        ? '#fef08a'
        : magicReady
          ? magicCfg.color
          : 'rgba(100, 116, 139, 0.42)';
    ctx.lineWidth = magicChargeRatio > 0.04 ? 2.2 : magicReady ? 1.6 : 1;
    ctx.beginPath();
    ctx.roundRect(magicX, magicY, magicSize, magicSize, 7);
    ctx.fill();
    ctx.stroke();

    if (magicChargeRatio > 0.04) {
      ctx.save();
      ctx.globalAlpha = 0.48;
      ctx.fillStyle = magicCfg.glowColor;
      const chargeH = magicSize * magicChargeRatio;
      ctx.beginPath();
      ctx.roundRect(magicX, magicY + (magicSize - chargeH), magicSize, chargeH, 7);
      ctx.fill();
      ctx.restore();
    } else if (magicRatio > 0) {
      ctx.save();
      ctx.globalAlpha = magicReady ? 0.24 : 0.14;
      ctx.fillStyle = magicHasEnergy ? magicCfg.color : '#64748b';
      const fillH = magicSize * magicRatio;
      ctx.beginPath();
      ctx.roundRect(magicX, magicY + (magicSize - fillH), magicSize, fillH, 7);
      ctx.fill();
      ctx.restore();
    }

    drawElementIcon(ctx, magicX + magicSize * 0.5, magicY + magicSize * 0.5, 16, activeMagicEl);

    if (magicChargeRatio > 0.04) {
      const barY = magicY + magicSize + 3;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(magicX, barY, magicSize, 3.5);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(magicX, barY, magicSize * magicChargeRatio, 3.5);
    }

    if (magicCd > 0) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '800 9.5px ui-sans-serif, system-ui, sans-serif';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(9, 13, 24, 0.92)';
      const cdText = `${magicCd.toFixed(1)}`;
      ctx.strokeText(cdText, magicX + magicSize * 0.5, magicY + magicSize * 0.5);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(cdText, magicX + magicSize * 0.5, magicY + magicSize * 0.5);
    }

    // Compact [R] Ultimate Charge Gauge slot right beside Magic badge
    const ultMeta = CHARACTER_CATALOG[this.player.characterId].ultimate;
    const ultRatio = this.player.getUltimateChargeRatio();
    const ultReady = this.player.isUltimateReady();
    const ultX = magicX + magicSize + 8;
    const ultSize = 34;
    const ultPulse = ultReady ? 0.55 + Math.sin(this.worldTime * 8) * 0.45 : 0;

    ctx.fillStyle = ultReady ? 'rgba(69, 26, 3, 0.92)' : 'rgba(15, 23, 42, 0.88)';
    ctx.strokeStyle = ultReady
      ? ultPulse > 0.5
        ? '#fef08a'
        : '#f59e0b'
      : 'rgba(148, 163, 184, 0.42)';
    ctx.lineWidth = ultReady ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.roundRect(ultX, slotsY, ultSize, ultSize, 8);
    ctx.fill();
    ctx.stroke();

    if (ultRatio > 0) {
      ctx.save();
      ctx.globalAlpha = ultReady ? 0.42 + ultPulse * 0.18 : 0.34;
      ctx.fillStyle = ultReady ? '#facc15' : classMeta.color;
      const fillH = ultSize * ultRatio;
      ctx.beginPath();
      ctx.roundRect(ultX, slotsY + (ultSize - fillH), ultSize, fillH, 8);
      ctx.fill();
      ctx.restore();
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 13px ui-sans-serif, system-ui, sans-serif';
    ctx.fillStyle = ultReady ? '#fef9c3' : '#e2e8f0';
    ctx.fillText(ultMeta.glyph, ultX + ultSize * 0.5, slotsY + ultSize * 0.45);

    ctx.font = '800 8px ui-sans-serif, system-ui, sans-serif';
    ctx.fillStyle = ultReady ? '#fde047' : '#94a3b8';
    ctx.fillText(
      ultReady ? '¡R!' : `${Math.floor(ultRatio * 100)}%`,
      ultX + ultSize * 0.5,
      slotsY + ultSize - 5.5,
    );

    if (!ultReady) {
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = '800 8px ui-sans-serif, system-ui, sans-serif';
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText('R', ultX + 3.5, slotsY + 2.5);
    }

    ctx.restore();

    // Compact, borderless run summary to match the player HUD.
    ctx.save();
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(2, 6, 23, 0.9)';
    ctx.shadowBlur = 5;
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 13px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText(`ARENA ${this.arenaNumber} · ${this.level.name}`, this.width - 18, 24);

    const range =
      this.level.enemyLevelRange ??
      getArenaEnemyLevelRange(this.arenaNumber, this.getActivePlayerCount());
    const waveTotal = this.coopRole === 'client' ? this.clientWaveTotal : this.level.waves.length;
    const enemyCount =
      this.coopRole === 'client' ? this.clientEnemyCache.size : this.enemies.length;
    const waveStatus = this.arenaCleared
      ? 'PORTAL ABIERTO'
      : `OLEADA ${Math.min(this.waveIndex + 1, waveTotal)}/${waveTotal}`;
    ctx.fillStyle = this.arenaCleared ? '#86efac' : '#bae6fd';
    ctx.font = '700 10.5px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText(
      `NV. ${range.min}–${range.max}  ·  ${waveStatus}  ·  ENEMIGOS: ${enemyCount}`,
      this.width - 18,
      43,
    );

    ctx.fillStyle = '#facc15';
    ctx.font = '800 11.5px ui-sans-serif, system-ui, sans-serif';
    const comboStr = this.comboCount >= 2 ? `  ·  COMBO x${this.comboCount}` : '';
    ctx.fillText(`SCORE ${this.score}${comboStr}`, this.width - 18, 62);
    ctx.restore();

    // Wave / Arena transient banner
    if (this.mode === 'playing' && this.waveBannerTimer > 0 && this.waveBannerText) {
      const alpha = Math.min(1, this.waveBannerTimer * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(10, 20, 34, 0.86)';
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(this.width * 0.5 - 190, 24, 380, 36, 10);
      ctx.fill();
      ctx.stroke();
      drawSnowCapStrip(ctx, this.width * 0.5 - 180, 24, 360, 4, 4);
      drawSnowflakeGlyph(ctx, this.width * 0.5 - 170, 42, 7.5, 0.9, '#e0f2fe');
      drawSnowflakeGlyph(ctx, this.width * 0.5 + 170, 42, 7.5, 0.9, '#e0f2fe');
      ctx.fillStyle = '#fde047';
      ctx.font = '900 15px ui-sans-serif, system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.waveBannerText, this.width * 0.5, 42);
      ctx.restore();
    }

    // Boss HP Bar
    const bossList =
      this.coopRole === 'client' ? Array.from(this.clientEnemyCache.values()) : this.enemies;
    const boss = bossList.find((e) => !e.dead && isBossEnemyKind(e.kind));
    if (boss) {
      const meta = this.getBossMeta(boss.kind);
      const enraged = boss.hp <= boss.maxHp * 0.5;
      const activeColor = enraged ? meta.enragedColor : meta.color;
      const barW = 420;
      const bx = (this.width - barW) * 0.5;
      const by = this.height - 50;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(10, 20, 34, 0.88)';
      ctx.strokeStyle = activeColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(bx - 10, by - 22, barW + 20, 42, 10);
      ctx.fill();
      ctx.stroke();

      if (meta.hasSantaHat) {
        drawSantaHat(ctx, {
          x: bx - 4,
          y: by - 20,
          width: 24,
          height: 17,
          tilt: -0.22,
          droop: Math.sin(this.worldTime * 4) * 1.5,
        });
      }

      ctx.fillStyle = enraged ? meta.enragedLabelColor : meta.labelColor;
      ctx.font = '800 12px ui-sans-serif, system-ui, sans-serif';
      const bossLabel = `${meta.name} NV.${boss.enemyLevel}  (${Math.round(boss.hp)}/${boss.maxHp})`;
      ctx.fillText(bossLabel, this.width * 0.5, by - 7);

      ctx.fillStyle = '#1e293b';
      ctx.fillRect(bx, by, barW, 12);
      ctx.fillStyle = activeColor;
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
        'J/X Atacar · K/Der Disparo (Mant.: Magia) · F Clase · R Definitiva · Shift Dash',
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
    ctx.fillStyle = 'rgba(10, 20, 34, 0.95)';
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.58)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(this.width * 0.5 - 330, boxY, 660, boxH, 16);
    ctx.fill();
    ctx.stroke();

    drawSnowCapStrip(ctx, this.width * 0.5 - 318, boxY, 636, 5.5, 5);
    drawFestiveLightsGarland(
      ctx,
      this.width * 0.5 - 304,
      boxY + 4,
      this.width * 0.5 + 304,
      boxY + 4,
      11,
      this.worldTime,
      { sag: 3, bulbRadius: 2.6 },
    );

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
