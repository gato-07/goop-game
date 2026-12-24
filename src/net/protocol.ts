import type {
  ElementType,
  EnemyKind,
  GameMode,
  MeleeWeapon,
  PickupKind,
} from '../engine/types';

export const MAX_COOP_PLAYERS = 4;
export const ROOM_CODE_LENGTH = 5;

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_REGEX = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{5}$/;

export const ACTION_MASK = {
  melee: 1,
  shoot: 2,
  dash: 4,
  special: 8,
  switchWeapon: 16,
  weaponBlade: 32,
  weaponWhip: 64,
} as const;

export function generateRoomCode(rng: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    const raw = rng();
    const clamped = Number.isFinite(raw) ? Math.min(0.9999999999, Math.max(0, raw)) : 0;
    const idx = Math.floor(clamped * ROOM_CODE_ALPHABET.length);
    code += ROOM_CODE_ALPHABET[idx];
  }
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function isValidRoomCode(raw: string): boolean {
  return ROOM_CODE_REGEX.test(normalizeRoomCode(raw));
}

export function roomCodeToPeerId(code: string): string {
  return `goop-coop-v1-${normalizeRoomCode(code)}`;
}

export interface InputActionFlags {
  melee?: boolean;
  shoot?: boolean;
  dash?: boolean;
  special?: boolean;
  switchWeapon?: boolean;
  weaponBlade?: boolean;
  weaponWhip?: boolean;
}

export function encodeActionMask(flags: InputActionFlags): number {
  let mask = 0;
  if (flags.melee) mask |= ACTION_MASK.melee;
  if (flags.shoot) mask |= ACTION_MASK.shoot;
  if (flags.dash) mask |= ACTION_MASK.dash;
  if (flags.special) mask |= ACTION_MASK.special;
  if (flags.switchWeapon) mask |= ACTION_MASK.switchWeapon;
  if (flags.weaponBlade) mask |= ACTION_MASK.weaponBlade;
  if (flags.weaponWhip) mask |= ACTION_MASK.weaponWhip;
  return mask;
}

export function decodeActionMask(mask: number): Required<InputActionFlags> {
  return {
    melee: (mask & ACTION_MASK.melee) !== 0,
    shoot: (mask & ACTION_MASK.shoot) !== 0,
    dash: (mask & ACTION_MASK.dash) !== 0,
    special: (mask & ACTION_MASK.special) !== 0,
    switchWeapon: (mask & ACTION_MASK.switchWeapon) !== 0,
    weaponBlade: (mask & ACTION_MASK.weaponBlade) !== 0,
    weaponWhip: (mask & ACTION_MASK.weaponWhip) !== 0,
  };
}

export interface LobbyPlayerInfo {
  id: string;
  slotIndex: 0 | 1 | 2 | 3;
  name: string;
  nameColor: string;
  isHost: boolean;
  ready: boolean;
  connected: boolean;
}

export interface NetBuildSnapshot {
  orbs: number;
  ranks: Record<string, number>;
  equippedRelics: string[];
  ownedRelics: string[];
  unlockedWeapons?: MeleeWeapon[];
  bladeElement: ElementType;
  whipElement: ElementType;
  hammerElement?: ElementType;
  boomerangElement?: ElementType;
  unlockedElements: ElementType[];
}

export interface NetPlayerSnapshot {
  id: string;
  slotIndex: 0 | 1 | 2 | 3;
  name: string;
  nameColor: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  aimAngle: number;
  facing: 1 | -1;
  activeWeapon: MeleeWeapon;
  activeElement: ElementType;
  comboStep: 0 | 1 | 2 | 3;
  dashTimer: number;
  invulnTimer: number;
  hurtStunTimer: number;
  attackVisualTimer: number;
  specialCooldown: number;
  dashCooldown: number;
  lifeState: 'alive' | 'downed';
  reviveProgress: number;
  connected: boolean;
}

export interface NetEnemySnapshot {
  id: number;
  kind: EnemyKind;
  levelId: number;
  enemyLevel: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  facing: 1 | -1;
  jumpZ: number;
  hurtFlashTimer: number;
  acidTimer: number;
  burnTimer: number;
  chillTimer: number;
  freezeTimer: number;
}

export interface NetProjectileSnapshot {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  fromPlayer: boolean;
  shape?: 'orb' | 'slash_wave' | 'acid_glob' | 'cryo_shard' | 'boomerang';
  angle?: number;
  arcWidth?: number;
  life: number;
  maxLife: number;
}

export interface NetPickupSnapshot {
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
}

export type NetEventPayload =
  | { kind: 'sfx'; sound: string; pickupKind?: PickupKind; weapon?: MeleeWeapon }
  | {
      kind: 'slash';
      x: number;
      y: number;
      radius: number;
      angle: number;
      arc: number;
      comboStep: 1 | 2 | 3;
      color?: string;
    }
  | {
      kind: 'whip';
      originX: number;
      originY: number;
      tipX: number;
      tipY: number;
      facing: 1 | -1;
      color?: string;
    }
  | { kind: 'ring'; x: number; y: number; maxRadius: number; color: string; life: number }
  | { kind: 'burst'; x: number; y: number; count: number; color: string }
  | { kind: 'text'; x: number; y: number; text: string; color: string; scale?: number }
  | { kind: 'lightning'; x1: number; y1: number; x2: number; y2: number; color: string }
  | { kind: 'banner'; text: string; duration: number }
  | { kind: 'shake'; intensity: number; duration: number };

export type ShopCommandPayload =
  | { command: 'upgrade_branch'; branchId: string }
  | { command: 'buy_weapon'; weapon: MeleeWeapon }
  | { command: 'toggle_relic'; relicId: string }
  | { command: 'equip_element'; weapon: MeleeWeapon; element: ElementType }
  | { command: 'set_ready'; ready: boolean };

export type NetMessage =
  | { type: 'join_request'; name: string }
  | {
      type: 'join_accepted';
      playerId: string;
      slotIndex: 0 | 1 | 2 | 3;
      roomCode: string;
      lobby: LobbyPlayerInfo[];
    }
  | {
      type: 'join_rejected';
      reason: 'room_full' | 'in_progress' | 'invalid_name';
      message: string;
    }
  | {
      type: 'lobby_state';
      roomCode: string;
      hostId: string;
      started: boolean;
      players: LobbyPlayerInfo[];
    }
  | { type: 'lobby_ready'; ready: boolean }
  | { type: 'start_run'; runSeed: number; arenaNumber: number; players: LobbyPlayerInfo[] }
  | { type: 'arena_change'; arenaNumber: number; runSeed: number }
  | {
      type: 'input_frame';
      seq: number;
      moveX: number;
      moveY: number;
      aimAngle: number;
      actions: number;
    }
  | {
      type: 'world_snapshot';
      tick: number;
      mode: GameMode;
      arenaNumber: number;
      waveIndex: number;
      waveTotal: number;
      arenaCleared: boolean;
      score: number;
      portalCountdown: number;
      players: NetPlayerSnapshot[];
      enemies: NetEnemySnapshot[];
      projectiles: NetProjectileSnapshot[];
      pickups: NetPickupSnapshot[];
      shopReadyIds: string[];
      shopTimerSec: number;
    }
  | { type: 'net_event'; event: NetEventPayload }
  | { type: 'shop_command'; payload: ShopCommandPayload }
  | { type: 'shop_state'; build: NetBuildSnapshot }
  | { type: 'player_left'; playerId: string; reason: string }
  | { type: 'return_to_lobby' }
  | { type: 'restart_run'; runSeed: number };

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function isSlotIndex(v: unknown): v is 0 | 1 | 2 | 3 {
  return v === 0 || v === 1 || v === 2 || v === 3;
}

function isWeapon(v: unknown): v is MeleeWeapon {
  return v === 'blade' || v === 'whip';
}

function isElement(v: unknown): v is ElementType {
  return v === 'none' || v === 'acid' || v === 'magma' || v === 'cryo' || v === 'voltaic';
}

function isGameMode(v: unknown): v is GameMode {
  return (
    v === 'title' ||
    v === 'playing' ||
    v === 'paused' ||
    v === 'upgrade' ||
    v === 'level_clear' ||
    v === 'gameover' ||
    v === 'victory'
  );
}

function isNetEventPayload(v: unknown): v is NetEventPayload {
  if (!isRecord(v) || typeof v.kind !== 'string') {
    return false;
  }
  switch (v.kind) {
    case 'sfx':
      return typeof v.sound === 'string';
    case 'slash':
      return (
        isFiniteNumber(v.x) &&
        isFiniteNumber(v.y) &&
        isFiniteNumber(v.radius) &&
        isFiniteNumber(v.angle) &&
        isFiniteNumber(v.arc) &&
        (v.comboStep === 1 || v.comboStep === 2 || v.comboStep === 3)
      );
    case 'whip':
      return (
        isFiniteNumber(v.originX) &&
        isFiniteNumber(v.originY) &&
        isFiniteNumber(v.tipX) &&
        isFiniteNumber(v.tipY) &&
        (v.facing === 1 || v.facing === -1)
      );
    case 'ring':
      return (
        isFiniteNumber(v.x) &&
        isFiniteNumber(v.y) &&
        isFiniteNumber(v.maxRadius) &&
        typeof v.color === 'string' &&
        isFiniteNumber(v.life)
      );
    case 'burst':
      return (
        isFiniteNumber(v.x) &&
        isFiniteNumber(v.y) &&
        isFiniteNumber(v.count) &&
        typeof v.color === 'string'
      );
    case 'text':
      return (
        isFiniteNumber(v.x) &&
        isFiniteNumber(v.y) &&
        typeof v.text === 'string' &&
        typeof v.color === 'string'
      );
    case 'lightning':
      return (
        isFiniteNumber(v.x1) &&
        isFiniteNumber(v.y1) &&
        isFiniteNumber(v.x2) &&
        isFiniteNumber(v.y2) &&
        typeof v.color === 'string'
      );
    case 'banner':
      return typeof v.text === 'string' && isFiniteNumber(v.duration);
    case 'shake':
      return isFiniteNumber(v.intensity) && isFiniteNumber(v.duration);
    default:
      return false;
  }
}

function isShopCommandPayload(v: unknown): v is ShopCommandPayload {
  if (!isRecord(v) || typeof v.command !== 'string') {
    return false;
  }
  switch (v.command) {
    case 'upgrade_branch':
      return typeof v.branchId === 'string';
    case 'toggle_relic':
      return typeof v.relicId === 'string';
    case 'equip_element':
      return isWeapon(v.weapon) && isElement(v.element);
    case 'set_ready':
      return typeof v.ready === 'boolean';
    default:
      return false;
  }
}

function isNetBuildSnapshot(v: unknown): v is NetBuildSnapshot {
  if (!isRecord(v)) {
    return false;
  }
  return (
    isFiniteNumber(v.orbs) &&
    isRecord(v.ranks) &&
    Array.isArray(v.equippedRelics) &&
    Array.isArray(v.ownedRelics) &&
    isElement(v.bladeElement) &&
    isElement(v.whipElement) &&
    Array.isArray(v.unlockedElements)
  );
}

export function isNetMessage(raw: unknown): raw is NetMessage {
  if (!isRecord(raw) || typeof raw.type !== 'string') {
    return false;
  }

  switch (raw.type) {
    case 'join_request':
      return typeof raw.name === 'string';
    case 'join_accepted':
      return (
        typeof raw.playerId === 'string' &&
        isSlotIndex(raw.slotIndex) &&
        typeof raw.roomCode === 'string' &&
        Array.isArray(raw.lobby)
      );
    case 'join_rejected':
      return (
        (raw.reason === 'room_full' ||
          raw.reason === 'in_progress' ||
          raw.reason === 'invalid_name') &&
        typeof raw.message === 'string'
      );
    case 'lobby_state':
      return (
        typeof raw.roomCode === 'string' &&
        typeof raw.hostId === 'string' &&
        typeof raw.started === 'boolean' &&
        Array.isArray(raw.players)
      );
    case 'lobby_ready':
      return typeof raw.ready === 'boolean';
    case 'start_run':
      return (
        isFiniteNumber(raw.runSeed) &&
        isFiniteNumber(raw.arenaNumber) &&
        Array.isArray(raw.players)
      );
    case 'arena_change':
      return isFiniteNumber(raw.arenaNumber) && isFiniteNumber(raw.runSeed);
    case 'input_frame':
      return (
        isFiniteNumber(raw.seq) &&
        isFiniteNumber(raw.moveX) &&
        isFiniteNumber(raw.moveY) &&
        isFiniteNumber(raw.aimAngle) &&
        isFiniteNumber(raw.actions)
      );
    case 'world_snapshot':
      return (
        isFiniteNumber(raw.tick) &&
        isGameMode(raw.mode) &&
        isFiniteNumber(raw.arenaNumber) &&
        isFiniteNumber(raw.waveIndex) &&
        isFiniteNumber(raw.waveTotal) &&
        typeof raw.arenaCleared === 'boolean' &&
        isFiniteNumber(raw.score) &&
        isFiniteNumber(raw.portalCountdown) &&
        Array.isArray(raw.players) &&
        Array.isArray(raw.enemies) &&
        Array.isArray(raw.projectiles) &&
        Array.isArray(raw.pickups) &&
        Array.isArray(raw.shopReadyIds) &&
        isFiniteNumber(raw.shopTimerSec)
      );
    case 'net_event':
      return isNetEventPayload(raw.event);
    case 'shop_command':
      return isShopCommandPayload(raw.payload);
    case 'shop_state':
      return isNetBuildSnapshot(raw.build);
    case 'player_left':
      return typeof raw.playerId === 'string' && typeof raw.reason === 'string';
    case 'return_to_lobby':
      return true;
    case 'restart_run':
      return isFiniteNumber(raw.runSeed);
    default:
      return false;
  }
}
