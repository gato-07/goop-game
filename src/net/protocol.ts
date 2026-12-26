import type {
  ElementType,
  EnemyKind,
  GameMode,
  MeleeWeapon,
  PickupKind,
} from '../engine/types';
import type { ChestRewardTier } from '../systems/stats';
import { isCharacterId, type CharacterId } from '../systems/characters';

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
  meleeHeld: 128,
  shootHeld: 256,
  weaponHammer: 512,
  weaponBoomerang: 1024,
  ultimate: 2048,
} as const;

export function generateRoomCode(rng?: () => number): string {
  if (!rng && typeof globalThis.crypto?.getRandomValues === 'function') {
    const buf = new Uint32Array(ROOM_CODE_LENGTH);
    globalThis.crypto.getRandomValues(buf);
    let code = '';
    for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
      code += ROOM_CODE_ALPHABET[buf[i] % ROOM_CODE_ALPHABET.length];
    }
    return code;
  }
  const nextRandom = rng ?? Math.random;
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    const raw = nextRandom();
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
  meleeHeld?: boolean;
  shootHeld?: boolean;
  weaponHammer?: boolean;
  weaponBoomerang?: boolean;
  ultimate?: boolean;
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
  if (flags.meleeHeld) mask |= ACTION_MASK.meleeHeld;
  if (flags.shootHeld) mask |= ACTION_MASK.shootHeld;
  if (flags.weaponHammer) mask |= ACTION_MASK.weaponHammer;
  if (flags.weaponBoomerang) mask |= ACTION_MASK.weaponBoomerang;
  if (flags.ultimate) mask |= ACTION_MASK.ultimate;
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
    meleeHeld: (mask & ACTION_MASK.meleeHeld) !== 0,
    shootHeld: (mask & ACTION_MASK.shootHeld) !== 0,
    weaponHammer: (mask & ACTION_MASK.weaponHammer) !== 0,
    weaponBoomerang: (mask & ACTION_MASK.weaponBoomerang) !== 0,
    ultimate: (mask & ACTION_MASK.ultimate) !== 0,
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
  characterId?: CharacterId;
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
  characterId?: CharacterId;
  classAbilityCooldown?: number;
  orcRoarActive?: boolean;
  ultimateCharge?: number;
  orcUltActive?: boolean;
}

export interface NetBlackHoleSnapshot {
  id: number;
  x: number;
  y: number;
  radius: number;
  pullRadius: number;
  life: number;
  maxLife: number;
}

export interface NetTurretSnapshot {
  id: number;
  ownerId: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  aimAngle: number;
  life: number;
  maxLife: number;
  hurtFlashTimer: number;
  muzzleFlashTimer: number;
  overcharged?: boolean;
}

export interface NetShadowCloneSnapshot {
  ownerId: string;
  x: number;
  y: number;
  facing: 1 | -1;
  aimAngle: number;
  activeWeapon: MeleeWeapon;
  activeElement: ElementType;
  comboStep: 0 | 1 | 2 | 3;
  attackVisualTimer: number;
  life: number;
  maxLife: number;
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
  shape?:
    | 'orb'
    | 'slash_wave'
    | 'acid_glob'
    | 'cryo_shard'
    | 'boomerang'
    | 'gift_bomb'
    | 'spectral_dagger'
    | 'mech_missile';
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
  | { type: 'lobby_character'; characterId: CharacterId }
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
      bossChest?: { x: number; y: number; claimedIds: string[]; tier?: ChestRewardTier } | null;
      redBossOrb?: { x: number; y: number; activated: boolean } | null;
      blackHoles?: NetBlackHoleSnapshot[];
      turrets?: NetTurretSnapshot[];
      shadowClones?: NetShadowCloneSnapshot[];
    }
  | { type: 'net_event'; event: NetEventPayload }
  | { type: 'shop_command'; payload: ShopCommandPayload }
  | { type: 'shop_state'; build: NetBuildSnapshot }
  | { type: 'chest_offer'; choices: string[]; fallback: boolean; tier?: ChestRewardTier }
  | { type: 'chest_claim'; relicId: string | null }
  | { type: 'activate_red_orb' }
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

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function isSafeString(v: unknown, maxLen = 128): v is string {
  return typeof v === 'string' && v.length <= maxLen;
}

function isWeapon(v: unknown): v is MeleeWeapon {
  return v === 'blade' || v === 'whip' || v === 'hammer' || v === 'boomerang';
}

function isElement(v: unknown): v is ElementType {
  return v === 'none' || v === 'acid' || v === 'magma' || v === 'cryo' || v === 'voltaic';
}

function isGameMode(v: unknown): v is GameMode {
  return (
    v === 'title' ||
    v === 'character_select' ||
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
        v.maxRadius >= 0 &&
        v.maxRadius <= 600 &&
        isSafeString(v.color, 32) &&
        isFiniteNumber(v.life) &&
        v.life >= 0 &&
        v.life <= 10
      );
    case 'burst':
      return (
        isFiniteNumber(v.x) &&
        isFiniteNumber(v.y) &&
        isFiniteNumber(v.count) &&
        v.count >= 1 &&
        v.count <= 80 &&
        isSafeString(v.color, 32)
      );
    case 'text':
      return (
        isFiniteNumber(v.x) &&
        isFiniteNumber(v.y) &&
        isSafeString(v.text, 64) &&
        isSafeString(v.color, 32)
      );
    case 'lightning':
      return (
        isFiniteNumber(v.x1) &&
        isFiniteNumber(v.y1) &&
        isFiniteNumber(v.x2) &&
        isFiniteNumber(v.y2) &&
        isSafeString(v.color, 32)
      );
    case 'banner':
      return isSafeString(v.text, 128) && isFiniteNumber(v.duration) && v.duration >= 0 && v.duration <= 20;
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
      return isSafeString(v.branchId, 32);
    case 'buy_weapon':
      return isWeapon(v.weapon);
    case 'toggle_relic':
      return isSafeString(v.relicId, 32);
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

function isChestTier(v: unknown): v is ChestRewardTier {
  return v === 'normal' || v === 'boss' || v === 'challenge';
}

function isProjectileShape(v: unknown): v is NonNullable<NetProjectileSnapshot['shape']> {
  return (
    v === 'orb' ||
    v === 'slash_wave' ||
    v === 'acid_glob' ||
    v === 'cryo_shard' ||
    v === 'boomerang' ||
    v === 'gift_bomb' ||
    v === 'spectral_dagger' ||
    v === 'mech_missile'
  );
}

function isBossChestSnapshot(v: unknown): boolean {
  if (v === undefined || v === null) {
    return true;
  }
  return (
    isRecord(v) &&
    isFiniteNumber(v.x) &&
    isFiniteNumber(v.y) &&
    Array.isArray(v.claimedIds) &&
    v.claimedIds.length <= MAX_COOP_PLAYERS &&
    v.claimedIds.every((id) => isSafeString(id, 64)) &&
    (v.tier === undefined || isChestTier(v.tier))
  );
}

function isRedBossOrbSnapshot(v: unknown): boolean {
  if (v === undefined || v === null) {
    return true;
  }
  return (
    isRecord(v) &&
    isFiniteNumber(v.x) &&
    isFiniteNumber(v.y) &&
    typeof v.activated === 'boolean'
  );
}

function isLobbyPlayerInfo(v: unknown): v is LobbyPlayerInfo {
  return (
    isRecord(v) &&
    isSafeString(v.id, 128) &&
    isSlotIndex(v.slotIndex) &&
    isSafeString(v.name, 32) &&
    (typeof v.nameColor !== 'string' || HEX_COLOR_RE.test(v.nameColor)) &&
    typeof v.isHost === 'boolean' &&
    typeof v.ready === 'boolean' &&
    typeof v.connected === 'boolean' &&
    (v.characterId === undefined || isCharacterId(v.characterId))
  );
}

function isNetPlayerSnapshot(v: unknown): v is NetPlayerSnapshot {
  return (
    isRecord(v) &&
    isSafeString(v.id, 128) &&
    isSlotIndex(v.slotIndex) &&
    isSafeString(v.name, 32) &&
    isSafeString(v.nameColor, 32) &&
    isFiniteNumber(v.x) &&
    isFiniteNumber(v.y) &&
    isFiniteNumber(v.vx) &&
    isFiniteNumber(v.vy) &&
    isFiniteNumber(v.hp) &&
    isFiniteNumber(v.maxHp) &&
    isFiniteNumber(v.energy) &&
    isFiniteNumber(v.maxEnergy) &&
    isFiniteNumber(v.aimAngle) &&
    (v.facing === 1 || v.facing === -1) &&
    isWeapon(v.activeWeapon) &&
    isElement(v.activeElement) &&
    (v.comboStep === 0 || v.comboStep === 1 || v.comboStep === 2 || v.comboStep === 3) &&
    isFiniteNumber(v.dashTimer) &&
    isFiniteNumber(v.invulnTimer) &&
    isFiniteNumber(v.hurtStunTimer) &&
    isFiniteNumber(v.attackVisualTimer) &&
    isFiniteNumber(v.specialCooldown) &&
    isFiniteNumber(v.dashCooldown) &&
    (v.lifeState === 'alive' || v.lifeState === 'downed') &&
    isFiniteNumber(v.reviveProgress) &&
    typeof v.connected === 'boolean' &&
    (v.characterId === undefined || isCharacterId(v.characterId)) &&
    (v.classAbilityCooldown === undefined ||
      (isFiniteNumber(v.classAbilityCooldown) && v.classAbilityCooldown >= 0)) &&
    (v.orcRoarActive === undefined || typeof v.orcRoarActive === 'boolean') &&
    (v.ultimateCharge === undefined ||
      (isFiniteNumber(v.ultimateCharge) && v.ultimateCharge >= 0 && v.ultimateCharge <= 100)) &&
    (v.orcUltActive === undefined || typeof v.orcUltActive === 'boolean')
  );
}

function isNetBlackHoleSnapshot(v: unknown): v is NetBlackHoleSnapshot {
  return (
    isRecord(v) &&
    isFiniteNumber(v.id) &&
    isFiniteNumber(v.x) &&
    isFiniteNumber(v.y) &&
    isFiniteNumber(v.radius) &&
    v.radius >= 0 &&
    isFiniteNumber(v.pullRadius) &&
    v.pullRadius >= 0 &&
    isFiniteNumber(v.life) &&
    v.life >= 0 &&
    isFiniteNumber(v.maxLife) &&
    v.maxLife >= 0
  );
}

function isNetTurretSnapshot(v: unknown): v is NetTurretSnapshot {
  return (
    isRecord(v) &&
    isFiniteNumber(v.id) &&
    isSafeString(v.ownerId, 128) &&
    isFiniteNumber(v.x) &&
    isFiniteNumber(v.y) &&
    isFiniteNumber(v.hp) &&
    isFiniteNumber(v.maxHp) &&
    v.maxHp >= 0 &&
    isFiniteNumber(v.aimAngle) &&
    isFiniteNumber(v.life) &&
    v.life >= 0 &&
    isFiniteNumber(v.maxLife) &&
    v.maxLife >= 0 &&
    isFiniteNumber(v.hurtFlashTimer) &&
    v.hurtFlashTimer >= 0 &&
    isFiniteNumber(v.muzzleFlashTimer) &&
    v.muzzleFlashTimer >= 0 &&
    (v.overcharged === undefined || typeof v.overcharged === 'boolean')
  );
}

function isNetShadowCloneSnapshot(v: unknown): v is NetShadowCloneSnapshot {
  return (
    isRecord(v) &&
    isSafeString(v.ownerId, 128) &&
    isFiniteNumber(v.x) &&
    isFiniteNumber(v.y) &&
    (v.facing === 1 || v.facing === -1) &&
    isFiniteNumber(v.aimAngle) &&
    isWeapon(v.activeWeapon) &&
    isElement(v.activeElement) &&
    (v.comboStep === 0 || v.comboStep === 1 || v.comboStep === 2 || v.comboStep === 3) &&
    isFiniteNumber(v.attackVisualTimer) &&
    v.attackVisualTimer >= 0 &&
    isFiniteNumber(v.life) &&
    v.life >= 0 &&
    isFiniteNumber(v.maxLife) &&
    v.maxLife >= 0
  );
}

export function isNetMessage(raw: unknown): raw is NetMessage {
  if (!isRecord(raw) || typeof raw.type !== 'string') {
    return false;
  }

  switch (raw.type) {
    case 'join_request':
      return isSafeString(raw.name, 32);
    case 'join_accepted':
      return (
        isSafeString(raw.playerId, 128) &&
        isSlotIndex(raw.slotIndex) &&
        isSafeString(raw.roomCode, 16) &&
        Array.isArray(raw.lobby) &&
        raw.lobby.length <= MAX_COOP_PLAYERS &&
        raw.lobby.every(isLobbyPlayerInfo)
      );
    case 'join_rejected':
      return (
        (raw.reason === 'room_full' ||
          raw.reason === 'in_progress' ||
          raw.reason === 'invalid_name') &&
        isSafeString(raw.message, 128)
      );
    case 'lobby_state':
      return (
        isSafeString(raw.roomCode, 16) &&
        isSafeString(raw.hostId, 128) &&
        typeof raw.started === 'boolean' &&
        Array.isArray(raw.players) &&
        raw.players.length <= MAX_COOP_PLAYERS &&
        raw.players.every(isLobbyPlayerInfo)
      );
    case 'lobby_ready':
      return typeof raw.ready === 'boolean';
    case 'lobby_character':
      return isCharacterId(raw.characterId);
    case 'start_run':
      return (
        isFiniteNumber(raw.runSeed) &&
        isFiniteNumber(raw.arenaNumber) &&
        Array.isArray(raw.players) &&
        raw.players.length <= MAX_COOP_PLAYERS &&
        raw.players.every(isLobbyPlayerInfo)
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
        raw.players.length <= MAX_COOP_PLAYERS &&
        raw.players.every(isNetPlayerSnapshot) &&
        Array.isArray(raw.enemies) &&
        raw.enemies.length <= 200 &&
        Array.isArray(raw.projectiles) &&
        raw.projectiles.length <= 300 &&
        raw.projectiles.every(
          (p) => isRecord(p) && (p.shape === undefined || isProjectileShape(p.shape)),
        ) &&
        Array.isArray(raw.pickups) &&
        raw.pickups.length <= 200 &&
        Array.isArray(raw.shopReadyIds) &&
        raw.shopReadyIds.length <= MAX_COOP_PLAYERS &&
        isFiniteNumber(raw.shopTimerSec) &&
        isBossChestSnapshot(raw.bossChest) &&
        isRedBossOrbSnapshot(raw.redBossOrb) &&
        (raw.blackHoles === undefined ||
          (Array.isArray(raw.blackHoles) &&
            raw.blackHoles.length <= 16 &&
            raw.blackHoles.every(isNetBlackHoleSnapshot))) &&
        (raw.turrets === undefined ||
          (Array.isArray(raw.turrets) &&
            raw.turrets.length <= 16 &&
            raw.turrets.every(isNetTurretSnapshot))) &&
        (raw.shadowClones === undefined ||
          (Array.isArray(raw.shadowClones) &&
            raw.shadowClones.length <= 12 &&
            raw.shadowClones.every(isNetShadowCloneSnapshot)))
      );
    case 'net_event':
      return isNetEventPayload(raw.event);
    case 'shop_command':
      return isShopCommandPayload(raw.payload);
    case 'shop_state':
      return isNetBuildSnapshot(raw.build);
    case 'chest_offer':
      return (
        Array.isArray(raw.choices) &&
        raw.choices.length <= 3 &&
        raw.choices.every((c) => isSafeString(c, 48)) &&
        typeof raw.fallback === 'boolean' &&
        (raw.tier === undefined || isChestTier(raw.tier))
      );
    case 'chest_claim':
      return raw.relicId === null || isSafeString(raw.relicId, 48);
    case 'activate_red_orb':
      return true;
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
