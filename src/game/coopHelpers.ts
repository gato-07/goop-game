import { InputManager } from '../engine/input';
import type { ElementType, PlayerLifeState, Vec2 } from '../engine/types';
import { Player } from '../entities/player';
import {
  decodeActionMask,
  type LobbyPlayerInfo,
  type NetBuildSnapshot,
  type NetPlayerSnapshot,
  type ShopCommandPayload,
} from '../net/protocol';
import { getCoopPlayerPalette } from '../render/playerSprite';
import {
  BRANCH_ORDER,
  ELEMENT_ORDER,
  PlayerBuild,
  RELIC_ORDER,
  WEAPON_ORDER,
  type BranchId,
  type ChestRewardTier,
  type RelicId,
} from '../systems/stats';
import {
  DEFAULT_CHARACTER_ID,
  isCharacterId,
  type CharacterId,
} from '../systems/characters';
import type { MeleeWeapon } from '../engine/types';

export interface CoopPlayerSlot {
  id: string;
  slotIndex: 0 | 1 | 2 | 3;
  name: string;
  nameColor: string;
  isHost: boolean;
  connected: boolean;
  ready: boolean;
  characterId: CharacterId;
  player: Player;
  build: PlayerBuild;
  input: InputManager;
  lifeState: PlayerLifeState;
  reviveProgress: number;
  lastInputSeq: number;
  pendingChestChoices: RelicId[] | null;
  pendingChestTier?: ChestRewardTier;
  chestClaimed: boolean;
}

export function createRemoteInput(): InputManager {
  const input = new InputManager();
  input.setTouchMode(true);
  return input;
}

export function applyRemoteInputFrame(
  input: InputManager,
  moveX: number,
  moveY: number,
  aimAngle: number,
  actionMask: number,
): void {
  input.setTouchMode(true);
  input.setVirtualMove(moveX, moveY);
  input.setVirtualAim(aimAngle);
  const flags = decodeActionMask(actionMask);
  input.setVirtualActionHeld('melee', flags.meleeHeld);
  input.setVirtualActionHeld('shoot', flags.shootHeld);
  if (flags.melee) input.pressVirtualAction('melee');
  if (flags.shoot) input.pressVirtualAction('shoot');
  if (flags.dash) input.pressVirtualAction('dash');
  if (flags.special) input.pressVirtualAction('special');
  if (flags.switchWeapon) input.pressVirtualAction('switchWeapon');
  if (flags.weaponBlade) input.pressVirtualAction('weaponBlade');
  if (flags.weaponWhip) input.pressVirtualAction('weaponWhip');
  if (flags.weaponHammer) input.pressVirtualAction('weaponHammer');
  if (flags.weaponBoomerang) input.pressVirtualAction('weaponBoomerang');
  if (flags.ultimate) input.pressVirtualAction('ultimate');
}

export function getCoopSpawnPositions(baseSpawn: Vec2, count: number): Vec2[] {
  const safeCount = Math.max(1, Math.min(4, Math.floor(count)));
  if (safeCount === 1) {
    return [{ x: baseSpawn.x, y: baseSpawn.y }];
  }
  const offsets: Vec2[] = [
    { x: -24, y: -18 },
    { x: 24, y: -18 },
    { x: -24, y: 20 },
    { x: 24, y: 20 },
  ];
  return offsets.slice(0, safeCount).map((off) => ({
    x: baseSpawn.x + off.x,
    y: baseSpawn.y + off.y,
  }));
}

export function sanitizeDisplayName(raw: string, fallbackIndex: number): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ').slice(0, 18);
  return trimmed.length > 0 ? trimmed : `Jugador ${fallbackIndex + 1}`;
}

export function serializeBuild(build: PlayerBuild): NetBuildSnapshot {
  return {
    orbs: build.orbs,
    ranks: {
      ambar: build.branches.ambar,
      cobalto: build.branches.cobalto,
      medula: build.branches.medula,
    },
    equippedRelics: [...build.equippedRelics],
    ownedRelics: Array.from(build.unlockedRelics),
    unlockedWeapons: build.getUnlockedWeapons(),
    bladeElement: build.weaponElements.blade,
    whipElement: build.weaponElements.whip,
    hammerElement: build.weaponElements.hammer,
    boomerangElement: build.weaponElements.boomerang,
    unlockedElements: Array.from(build.unlockedElements),
  };
}

export function applyBuildSnapshot(build: PlayerBuild, snap: NetBuildSnapshot): void {
  build.orbs = Math.max(0, Math.floor(snap.orbs));
  for (const branchId of BRANCH_ORDER) {
    const raw = snap.ranks[branchId];
    build.branches[branchId] = Number.isFinite(raw) ? Math.max(0, Math.floor(raw)) : 0;
  }

  const hadHolyShield = build.hasRelic('escudo_atenea');
  const validRelics = new Set<RelicId>(RELIC_ORDER);
  build.unlockedRelics = new Set<RelicId>(
    snap.ownedRelics.filter((r): r is RelicId => validRelics.has(r as RelicId)),
  );
  build.equippedRelics = snap.equippedRelics.filter((r): r is RelicId =>
    validRelics.has(r as RelicId),
  );
  if (build.hasRelic('escudo_atenea')) {
    if (!hadHolyShield) {
      build.holyShieldReady = true;
      build.holyShieldCooldown = 0;
    }
  } else {
    build.holyShieldReady = false;
    build.holyShieldCooldown = 0;
  }

  const validWeapons = new Set<MeleeWeapon>(WEAPON_ORDER);
  const unlockedW = (snap.unlockedWeapons ?? ['blade']).filter((w): w is MeleeWeapon =>
    validWeapons.has(w),
  );
  build.unlockedWeapons = new Set<MeleeWeapon>(['blade', ...unlockedW]);

  const validElements = new Set<ElementType>(ELEMENT_ORDER);
  build.unlockedElements = new Set<ElementType>(
    snap.unlockedElements.filter((e): e is ElementType => validElements.has(e)),
  );
  build.unlockedElements.add('none');
  build.weaponElements.blade = validElements.has(snap.bladeElement) ? snap.bladeElement : 'none';
  build.weaponElements.whip = validElements.has(snap.whipElement) ? snap.whipElement : 'none';
  build.weaponElements.hammer =
    snap.hammerElement && validElements.has(snap.hammerElement) ? snap.hammerElement : 'none';
  build.weaponElements.boomerang =
    snap.boomerangElement && validElements.has(snap.boomerangElement)
      ? snap.boomerangElement
      : 'none';
}

export function applyPlayerSnapshotToEntity(player: Player, snap: NetPlayerSnapshot): void {
  player.x = snap.x;
  player.y = snap.y;
  player.vx = snap.vx;
  player.vy = snap.vy;
  player.hp = snap.hp;
  player.maxHp = snap.maxHp;
  player.energy = snap.energy;
  player.maxEnergy = snap.maxEnergy;
  player.aimAngle = snap.aimAngle;
  player.facing = snap.facing;
  player.activeWeapon = snap.activeWeapon;
  player.comboStep = snap.comboStep;
  player.dashTimer = snap.dashTimer;
  player.invulnTimer = snap.invulnTimer;
  player.hurtStunTimer = snap.hurtStunTimer;
  player.attackVisualTimer = snap.attackVisualTimer;
  if (snap.activeWeapon === 'blade') {
    player.bladeSpecialCooldown = snap.specialCooldown;
  } else {
    player.whipSpecialCooldown = snap.specialCooldown;
  }
}

export function toLobbyPlayerInfo(slot: CoopPlayerSlot): LobbyPlayerInfo {
  return {
    id: slot.id,
    slotIndex: slot.slotIndex,
    name: slot.name,
    nameColor: slot.nameColor,
    isHost: slot.isHost,
    ready: slot.ready,
    connected: slot.connected,
    characterId: slot.characterId,
  };
}

export function makePlayerSlotFromLobby(
  info: LobbyPlayerInfo,
  spawnX: number,
  spawnY: number,
  localInput?: InputManager,
): CoopPlayerSlot {
  const palette = getCoopPlayerPalette(info.slotIndex);
  return {
    id: info.id,
    slotIndex: info.slotIndex,
    name: info.name,
    nameColor: info.nameColor || palette.nameColor,
    isHost: info.isHost,
    connected: info.connected,
    ready: info.ready,
    characterId: isCharacterId(info.characterId) ? info.characterId : DEFAULT_CHARACTER_ID,
    player: new Player(spawnX, spawnY),
    build: new PlayerBuild(),
    input: localInput ?? createRemoteInput(),
    lifeState: 'alive',
    reviveProgress: 0,
    lastInputSeq: 0,
    pendingChestChoices: null,
    pendingChestTier: 'normal',
    chestClaimed: false,
  };
}

export function isValidBranchId(id: string): id is BranchId {
  return (BRANCH_ORDER as readonly string[]).includes(id);
}

export function isValidRelicId(id: string): id is RelicId {
  return (RELIC_ORDER as readonly string[]).includes(id);
}

export function detectShopCommand(
  before: NetBuildSnapshot,
  after: NetBuildSnapshot,
): ShopCommandPayload | null {
  for (const branchId of BRANCH_ORDER) {
    if ((after.ranks[branchId] ?? 0) > (before.ranks[branchId] ?? 0)) {
      return { command: 'upgrade_branch', branchId };
    }
  }
  const beforeWeapons = new Set(before.unlockedWeapons ?? ['blade']);
  for (const weapon of after.unlockedWeapons ?? ['blade']) {
    if (!beforeWeapons.has(weapon)) {
      return { command: 'buy_weapon', weapon };
    }
  }
  // Collected relics remain permanently active; toggle_relic is intentionally disabled.
  if (after.bladeElement !== before.bladeElement) {
    return { command: 'equip_element', weapon: 'blade', element: after.bladeElement };
  }
  if (after.whipElement !== before.whipElement) {
    return { command: 'equip_element', weapon: 'whip', element: after.whipElement };
  }
  if ((after.hammerElement ?? 'none') !== (before.hammerElement ?? 'none')) {
    return { command: 'equip_element', weapon: 'hammer', element: after.hammerElement ?? 'none' };
  }
  if ((after.boomerangElement ?? 'none') !== (before.boomerangElement ?? 'none')) {
    return {
      command: 'equip_element',
      weapon: 'boomerang',
      element: after.boomerangElement ?? 'none',
    };
  }
  return null;
}

export function applyShopCommandOnBuild(
  build: PlayerBuild,
  payload: ShopCommandPayload,
): { changed: boolean; hpDelta: number } {
  switch (payload.command) {
    case 'upgrade_branch': {
      if (!isValidBranchId(payload.branchId)) return { changed: false, hpDelta: 0 };
      const res = build.upgradeBranch(payload.branchId);
      return { changed: res.ok, hpDelta: res.hpDelta };
    }
    case 'buy_weapon': {
      const res = build.buyWeapon(payload.weapon);
      return { changed: res.ok, hpDelta: 0 };
    }
    case 'toggle_relic': {
      if (!isValidRelicId(payload.relicId)) return { changed: false, hpDelta: 0 };
      const res = build.toggleRelic(payload.relicId);
      return { changed: res.ok, hpDelta: res.hpDelta };
    }
    case 'equip_element': {
      const res = build.selectWeaponElement(payload.weapon, payload.element);
      return { changed: res.ok, hpDelta: 0 };
    }
    case 'set_ready':
      return { changed: false, hpDelta: 0 };
  }
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.arcTo(x + w, y, x + w, y + radius, radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
  ctx.lineTo(x + radius, y + h);
  ctx.arcTo(x, y + h, x, y + h - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

export interface SquadHudEntry {
  id: string;
  slotIndex: 0 | 1 | 2 | 3;
  name: string;
  nameColor: string;
  hp: number;
  maxHp: number;
  lifeState: PlayerLifeState;
  reviveProgress: number;
  connected: boolean;
}

export function renderSquadHud(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  entries: readonly SquadHudEntry[],
  localId: string,
  roomCode: string | null,
  portalCountdown: number,
): void {
  if (entries.length === 0) return;

  const panelW = 260;
  const x = viewW - panelW - 14;
  let y = 104;

  ctx.save();
  if (roomCode) {
    roundedRect(ctx, x, y, panelW, 22, 6);
    ctx.fillStyle = 'rgba(10, 14, 26, 0.76)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '800 10.5px ui-sans-serif, system-ui, sans-serif';
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText(`CO-OP · SALA ${roomCode}`, x + 10, y + 11);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(`${entries.filter((e) => e.connected).length}/4`, x + panelW - 10, y + 11);
    y += 26;
  }

  for (const entry of entries) {
    if (!entry.connected) continue;
    const isLocal = entry.id === localId;
    const rowH = 26;
    roundedRect(ctx, x, y, panelW, rowH, 6);
    ctx.fillStyle = isLocal ? 'rgba(15, 23, 42, 0.86)' : 'rgba(10, 14, 26, 0.74)';
    ctx.fill();
    ctx.strokeStyle =
      entry.lifeState === 'downed'
        ? 'rgba(251, 113, 133, 0.75)'
        : isLocal
          ? entry.nameColor
          : 'rgba(148, 163, 184, 0.24)';
    ctx.lineWidth = isLocal || entry.lifeState === 'downed' ? 1.4 : 1;
    ctx.stroke();

    // Colored dot
    ctx.fillStyle = entry.nameColor;
    ctx.beginPath();
    ctx.arc(x + 11, y + rowH * 0.5, 4, 0, Math.PI * 2);
    ctx.fill();

    // Player name in distinctive color
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '800 10.5px ui-sans-serif, system-ui, sans-serif';
    ctx.fillStyle = entry.nameColor;
    const displayLabel = entry.name.length > 13 ? `${entry.name.slice(0, 12)}…` : entry.name;
    ctx.fillText(isLocal ? `${displayLabel} (Tú)` : displayLabel, x + 20, y + rowH * 0.5);

    // Mini HP bar or downed status on the right
    const barW = 86;
    const barH = 10;
    const barX = x + panelW - barW - 8;
    const barY = y + (rowH - barH) * 0.5;

    if (entry.lifeState === 'downed') {
      ctx.fillStyle = 'rgba(136, 19, 55, 0.75)';
      roundedRect(ctx, barX, barY, barW, barH, 4);
      ctx.fill();
      if (entry.reviveProgress > 0) {
        ctx.fillStyle = '#4ade80';
        roundedRect(ctx, barX, barY, Math.max(0, barW * entry.reviveProgress), barH, 4);
        ctx.fill();
      }
      ctx.textAlign = 'center';
      ctx.font = '800 8.5px ui-sans-serif, system-ui, sans-serif';
      ctx.fillStyle = '#fff1f2';
      ctx.fillText(
        entry.reviveProgress > 0 ? 'REVIVIENDO' : 'ABATIDO',
        barX + barW * 0.5,
        barY + barH * 0.5 + 0.5,
      );
    } else {
      const ratio = entry.maxHp > 0 ? Math.max(0, Math.min(1, entry.hp / entry.maxHp)) : 0;
      ctx.fillStyle = '#1e293b';
      roundedRect(ctx, barX, barY, barW, barH, 4);
      ctx.fill();
      ctx.fillStyle = ratio > 0.35 ? entry.nameColor : '#fb7185';
      roundedRect(ctx, barX, barY, Math.max(0, barW * ratio), barH, 4);
      ctx.fill();
    }

    y += rowH + 4;
  }

  if (portalCountdown > 0) {
    roundedRect(ctx, x, y + 2, panelW, 24, 6);
    ctx.fillStyle = 'rgba(217, 119, 6, 0.32)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.75)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 11px ui-sans-serif, system-ui, sans-serif';
    ctx.fillStyle = '#fde68a';
    ctx.fillText(`PORTAL EN ${Math.ceil(portalCountdown)}s...`, x + panelW * 0.5, y + 14);
  }

  ctx.restore();
}

export interface AllyPointerTarget {
  id: string;
  name: string;
  nameColor: string;
  centerX: number;
  centerY: number;
  lifeState: PlayerLifeState;
  connected: boolean;
}

export function renderOffscreenAllyArrows(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  camX: number,
  camY: number,
  targets: readonly AllyPointerTarget[],
  localId: string,
  worldTime: number,
): void {
  const margin = 26;
  const cx = viewW * 0.5;
  const cy = viewH * 0.5;

  for (const ally of targets) {
    if (!ally.connected || ally.id === localId) continue;
    const sx = ally.centerX - camX;
    const sy = ally.centerY - camY;
    if (sx >= 16 && sx <= viewW - 16 && sy >= 16 && sy <= viewH - 16) continue;

    const angle = Math.atan2(sy - cy, sx - cx);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const maxDx = cx - margin;
    const maxDy = cy - margin;
    const scale = Math.min(
      Math.abs(cos) > 0.001 ? maxDx / Math.abs(cos) : Infinity,
      Math.abs(sin) > 0.001 ? maxDy / Math.abs(sin) : Infinity,
    );
    const px = cx + cos * scale;
    const py = cy + sin * scale;

    const isDowned = ally.lifeState === 'downed';
    const pulse = isDowned ? 0.65 + 0.35 * Math.sin(worldTime * 8) : 0.92;
    const arrowColor = isDowned ? '#fb7185' : ally.nameColor;

    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.translate(px, py);
    ctx.rotate(angle);
    ctx.fillStyle = arrowColor;
    ctx.strokeStyle = 'rgba(9, 13, 24, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-7, -6.5);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-7, 6.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Small colored name label next to edge indicator
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.font = '800 9.5px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const labelY = Math.max(14, Math.min(viewH - 14, py + (py > cy ? -14 : 14)));
    const labelX = Math.max(36, Math.min(viewW - 36, px));
    ctx.fillStyle = 'rgba(9, 13, 24, 0.8)';
    const text = isDowned ? `${ally.name} (!)` : ally.name;
    const tw = ctx.measureText(text).width + 10;
    roundedRect(ctx, labelX - tw * 0.5, labelY - 7, tw, 14, 4);
    ctx.fill();
    ctx.fillStyle = arrowColor;
    ctx.fillText(text, labelX, labelY + 0.5);
    ctx.restore();
  }
}
