import { describe, expect, it, vi } from 'vitest';
import {
  ACTION_MASK,
  MAX_COOP_PLAYERS,
  ROOM_CODE_LENGTH,
  decodeActionMask,
  encodeActionMask,
  generateRoomCode,
  isNetMessage,
  isValidRoomCode,
  normalizeRoomCode,
  roomCodeToPeerId,
  type NetMessage,
  type NetPlayerSnapshot,
} from '../protocol';
import { SnapshotInterpolator, lerpAngle } from '../interpolation';

function makePlayer(overrides: Partial<NetPlayerSnapshot> = {}): NetPlayerSnapshot {
  return {
    id: 'p1',
    slotIndex: 0,
    name: 'Host',
    nameColor: '#4ade80',
    x: 100,
    y: 200,
    vx: 0,
    vy: 0,
    hp: 300,
    maxHp: 300,
    energy: 100,
    maxEnergy: 100,
    aimAngle: 0,
    facing: 1,
    activeWeapon: 'blade',
    activeElement: 'none',
    comboStep: 0,
    dashTimer: 0,
    invulnTimer: 0,
    hurtStunTimer: 0,
    attackVisualTimer: 0,
    specialCooldown: 0,
    dashCooldown: 0,
    lifeState: 'alive',
    reviveProgress: 0,
    connected: true,
    ...overrides,
  };
}

function makeSnapshot(
  tick: number,
  overrides: Partial<Extract<NetMessage, { type: 'world_snapshot' }>> = {},
): Extract<NetMessage, { type: 'world_snapshot' }> {
  return {
    type: 'world_snapshot',
    tick,
    mode: 'playing',
    arenaNumber: 1,
    waveIndex: 0,
    waveTotal: 3,
    arenaCleared: false,
    score: 0,
    portalCountdown: 0,
    players: [makePlayer()],
    enemies: [],
    projectiles: [],
    pickups: [],
    shopReadyIds: [],
    shopTimerSec: 0,
    ...overrides,
  };
}

describe('protocol room code helpers', () => {
  it('exports expected constants', () => {
    expect(MAX_COOP_PLAYERS).toBe(4);
    expect(ROOM_CODE_LENGTH).toBe(5);
  });

  it('generateRoomCode produces 5-char codes from unambiguous alphabet', () => {
    let seed = 0;
    const seqRng = () => {
      seed = (seed + 0.17) % 1;
      return seed;
    };
    for (let i = 0; i < 30; i++) {
      const code = generateRoomCode(seqRng);
      expect(code).toHaveLength(ROOM_CODE_LENGTH);
      expect(code).not.toMatch(/[0O1I]/);
      expect(isValidRoomCode(code)).toBe(true);
    }
    expect(generateRoomCode(() => 0)).toBe('AAAAA');
    expect(generateRoomCode(() => 0.9999999)).toBe('99999');
  });

  it('generateRoomCode uses globalThis.crypto.getRandomValues by default', () => {
    const getRandomValuesSpy = vi.spyOn(globalThis.crypto, 'getRandomValues');
    try {
      for (let i = 0; i < 10; i++) {
        const code = generateRoomCode();
        expect(code).toHaveLength(ROOM_CODE_LENGTH);
        expect(code).not.toMatch(/[0O1I]/);
        expect(isValidRoomCode(code)).toBe(true);
      }
      expect(getRandomValuesSpy).toHaveBeenCalledTimes(10);

      getRandomValuesSpy.mockImplementation((arr) => {
        const view = arr as Uint32Array;
        view[0] = 0;
        view[1] = 1;
        view[2] = 31;
        view[3] = 32;
        view[4] = 33;
        return arr;
      });
      expect(generateRoomCode()).toBe('AB9AB');
    } finally {
      getRandomValuesSpy.mockRestore();
    }
  });

  it('generateRoomCode falls back to Math.random when crypto is unavailable', () => {
    const originalCrypto = globalThis.crypto;
    const mathRandomSpy = vi.spyOn(Math, 'random').mockReturnValue(0);
    Object.defineProperty(globalThis, 'crypto', { value: undefined, configurable: true });
    try {
      const code = generateRoomCode();
      expect(code).toBe('AAAAA');
      expect(mathRandomSpy).toHaveBeenCalledTimes(ROOM_CODE_LENGTH);
    } finally {
      Object.defineProperty(globalThis, 'crypto', { value: originalCrypto, configurable: true });
      mathRandomSpy.mockRestore();
    }
  });

  it('normalizeRoomCode trims, uppercases, and strips non-alphanumeric chars', () => {
    expect(normalizeRoomCode('  ab-3k_9  ')).toBe('AB3K9');
    expect(normalizeRoomCode('x!y@2#z$7')).toBe('XY2Z7');
  });

  it('isValidRoomCode validates length and excludes ambiguous characters', () => {
    expect(isValidRoomCode('AB3K9')).toBe(true);
    expect(isValidRoomCode(' ab-3k9 ')).toBe(true);
    expect(isValidRoomCode('AB3K')).toBe(false);
    expect(isValidRoomCode('AB3K99')).toBe(false);
    expect(isValidRoomCode('AB0K9')).toBe(false);
    expect(isValidRoomCode('ABOK9')).toBe(false);
    expect(isValidRoomCode('AB1K9')).toBe(false);
    expect(isValidRoomCode('ABIK9')).toBe(false);
  });

  it('roomCodeToPeerId normalizes and prefixes room code', () => {
    expect(roomCodeToPeerId(' ab-3k9 ')).toBe('goop-coop-v1-AB3K9');
  });
});

describe('protocol action mask helpers', () => {
  it('round-trips all action flags cleanly', () => {
    const empty = decodeActionMask(encodeActionMask({}));
    expect(empty).toEqual({
      melee: false,
      shoot: false,
      dash: false,
      special: false,
      switchWeapon: false,
      weaponBlade: false,
      weaponWhip: false,
      meleeHeld: false,
      shootHeld: false,
      weaponHammer: false,
      weaponBoomerang: false,
      ultimate: false,
    });

    const mask = encodeActionMask({
      melee: true,
      dash: true,
      switchWeapon: true,
      weaponWhip: true,
      meleeHeld: true,
      weaponBoomerang: true,
    });
    expect(mask).toBe(
      ACTION_MASK.melee |
        ACTION_MASK.dash |
        ACTION_MASK.switchWeapon |
        ACTION_MASK.weaponWhip |
        ACTION_MASK.meleeHeld |
        ACTION_MASK.weaponBoomerang,
    );
    expect(decodeActionMask(mask)).toEqual({
      melee: true,
      shoot: false,
      dash: true,
      special: false,
      switchWeapon: true,
      weaponBlade: false,
      weaponWhip: true,
      meleeHeld: true,
      shootHeld: false,
      weaponHammer: false,
      weaponBoomerang: true,
      ultimate: false,
    });

    const heldAndHammerMask = encodeActionMask({
      shootHeld: true,
      weaponHammer: true,
      ultimate: true,
    });
    expect(ACTION_MASK.ultimate).toBe(2048);
    expect(heldAndHammerMask).toBe(
      ACTION_MASK.shootHeld | ACTION_MASK.weaponHammer | ACTION_MASK.ultimate,
    );
    expect(decodeActionMask(heldAndHammerMask)).toEqual({
      melee: false,
      shoot: false,
      dash: false,
      special: false,
      switchWeapon: false,
      weaponBlade: false,
      weaponWhip: false,
      meleeHeld: false,
      shootHeld: true,
      weaponHammer: true,
      weaponBoomerang: false,
      ultimate: true,
    });
  });
});

describe('isNetMessage runtime guard', () => {
  it('accepts valid NetMessage variants', () => {
    const validMessages: NetMessage[] = [
      { type: 'join_request', name: 'Slime' },
      {
        type: 'join_accepted',
        playerId: 'peer-1',
        slotIndex: 1,
        roomCode: 'AB3K9',
        lobby: [],
      },
      { type: 'join_rejected', reason: 'room_full', message: 'Sala llena' },
      {
        type: 'lobby_state',
        roomCode: 'AB3K9',
        hostId: 'host-1',
        started: false,
        players: [],
      },
      { type: 'lobby_ready', ready: true },
      { type: 'lobby_character', characterId: 'ninja' },
      { type: 'lobby_character', characterId: 'mage' },
      { type: 'lobby_character', characterId: 'orc' },
      { type: 'lobby_character', characterId: 'engineer' },
      {
        type: 'join_accepted',
        playerId: 'peer-2',
        slotIndex: 1,
        roomCode: 'AB3K9',
        lobby: [
          {
            id: 'peer-2',
            slotIndex: 1,
            name: 'Arcano',
            nameColor: '#a855f7',
            isHost: false,
            ready: true,
            connected: true,
            characterId: 'mage',
          },
        ],
      },
      {
        type: 'lobby_state',
        roomCode: 'AB3K9',
        hostId: 'host-1',
        started: false,
        players: [
          {
            id: 'host-1',
            slotIndex: 0,
            name: 'Host',
            nameColor: '#4ade80',
            isHost: true,
            ready: true,
            connected: true,
          },
          {
            id: 'peer-2',
            slotIndex: 1,
            name: 'Táctico',
            nameColor: '#f59e0b',
            isHost: false,
            ready: false,
            connected: true,
            characterId: 'engineer',
          },
        ],
      },
      { type: 'start_run', runSeed: 42, arenaNumber: 1, players: [] },
      { type: 'arena_change', arenaNumber: 2, runSeed: 42 },
      { type: 'input_frame', seq: 10, moveX: 1, moveY: -0.5, aimAngle: 0.25, actions: 5 },
      makeSnapshot(1),
      makeSnapshot(1, { mode: 'character_select' }),
      makeSnapshot(1, {
        players: [
          makePlayer({
            characterId: 'orc',
            classAbilityCooldown: 4.5,
            orcRoarActive: true,
            ultimateCharge: 100,
            orcUltActive: true,
          }),
          makePlayer({
            id: 'p2',
            slotIndex: 1,
            ultimateCharge: 0,
            orcUltActive: false,
          }),
          makePlayer({
            id: 'p3',
            slotIndex: 2,
            ultimateCharge: 55.5,
          }),
        ],
        blackHoles: [
          {
            id: 1,
            x: 240,
            y: 180,
            radius: 26,
            pullRadius: 195,
            life: 2.1,
            maxLife: 4.2,
          },
        ],
        turrets: [
          {
            id: 2,
            ownerId: 'p1',
            x: 310,
            y: 220,
            hp: 90,
            maxHp: 120,
            aimAngle: 1.2,
            life: 10,
            maxLife: 16,
            hurtFlashTimer: 0,
            muzzleFlashTimer: 0.08,
          },
          {
            id: 3,
            ownerId: 'p1',
            x: 360,
            y: 220,
            hp: 120,
            maxHp: 120,
            aimAngle: 0.4,
            life: 12,
            maxLife: 16,
            hurtFlashTimer: 0,
            muzzleFlashTimer: 0,
            overcharged: true,
          },
          {
            id: 4,
            ownerId: 'p1',
            x: 410,
            y: 220,
            hp: 80,
            maxHp: 120,
            aimAngle: -0.2,
            life: 8,
            maxLife: 16,
            hurtFlashTimer: 0,
            muzzleFlashTimer: 0,
            overcharged: false,
          },
        ],
        shadowClones: [
          {
            ownerId: 'p1',
            x: 150,
            y: 210,
            facing: -1,
            aimAngle: 0.5,
            activeWeapon: 'hammer',
            activeElement: 'voltaic',
            comboStep: 2,
            attackVisualTimer: 0.12,
            life: 5.5,
            maxLife: 8.0,
          },
        ],
      }),
      makeSnapshot(2, { bossChest: null }),
      makeSnapshot(3, { bossChest: { x: 320, y: 240, claimedIds: ['p1', 'p2'] } }),
      makeSnapshot(4, { bossChest: { x: 320, y: 240, claimedIds: ['p1'], tier: 'normal' } }),
      makeSnapshot(5, { bossChest: { x: 320, y: 240, claimedIds: ['p1'], tier: 'boss' } }),
      makeSnapshot(6, { bossChest: { x: 320, y: 240, claimedIds: ['p1'], tier: 'challenge' } }),
      makeSnapshot(7, { redBossOrb: null }),
      makeSnapshot(8, { redBossOrb: { x: 400, y: 260, activated: false } }),
      makeSnapshot(9, { redBossOrb: { x: 400, y: 260, activated: true } }),
      makeSnapshot(10, {
        projectiles: [
          {
            id: 1,
            x: 50,
            y: 60,
            vx: 200,
            vy: 0,
            radius: 6,
            color: '#f43f5e',
            fromPlayer: true,
            shape: 'spectral_dagger',
            angle: 0,
            life: 0.8,
            maxLife: 1.0,
          },
          {
            id: 2,
            x: 90,
            y: 110,
            vx: 260,
            vy: -20,
            radius: 8,
            color: '#f59e0b',
            fromPlayer: true,
            shape: 'mech_missile',
            angle: -0.08,
            life: 1.2,
            maxLife: 1.5,
          },
        ],
      }),
      { type: 'chest_offer', choices: ['gafas_criticas', 'bateria_carga', 'prisma_arcano'], fallback: false },
      { type: 'chest_offer', choices: ['furia_zeus'], fallback: false, tier: 'boss' },
      { type: 'chest_offer', choices: ['trebol_57'], fallback: false, tier: 'challenge' },
      { type: 'chest_offer', choices: [], fallback: true, tier: 'normal' },
      { type: 'chest_claim', relicId: 'gafas_criticas' },
      { type: 'chest_claim', relicId: null },
      { type: 'activate_red_orb' },
      { type: 'net_event', event: { kind: 'sfx', sound: 'hit' } },
      { type: 'net_event', event: { kind: 'banner', text: 'OLEADA 2', duration: 2 } },
      { type: 'shop_command', payload: { command: 'upgrade_branch', branchId: 'ambar' } },
      {
        type: 'shop_command',
        payload: { command: 'equip_element', weapon: 'blade', element: 'acid' },
      },
      {
        type: 'shop_state',
        build: {
          orbs: 100,
          ranks: { ambar: 1 },
          equippedRelics: [],
          ownedRelics: [],
          bladeElement: 'none',
          whipElement: 'acid',
          unlockedElements: ['none', 'acid', 'magma'],
        },
      },
      { type: 'player_left', playerId: 'peer-2', reason: 'disconnected' },
      { type: 'return_to_lobby' },
      { type: 'restart_run', runSeed: 99 },
    ];

    for (const msg of validMessages) {
      expect(isNetMessage(msg)).toBe(true);
    }
  });

  it('rejects primitives, null, unknown types, and malformed payloads', () => {
    expect(isNetMessage(null)).toBe(false);
    expect(isNetMessage(undefined)).toBe(false);
    expect(isNetMessage('join_request')).toBe(false);
    expect(isNetMessage(123)).toBe(false);
    expect(isNetMessage([])).toBe(false);
    expect(isNetMessage({})).toBe(false);
    expect(isNetMessage({ type: 'unknown_type' })).toBe(false);
    expect(isNetMessage({ type: 'join_request', name: 42 })).toBe(false);
    expect(
      isNetMessage({ type: 'join_accepted', playerId: 'p', slotIndex: 5, roomCode: 'AB3K9', lobby: [] }),
    ).toBe(false);
    expect(
      isNetMessage({ type: 'join_rejected', reason: 'banned', message: 'nope' }),
    ).toBe(false);
    expect(
      isNetMessage({ type: 'input_frame', seq: Number.NaN, moveX: 0, moveY: 0, aimAngle: 0, actions: 0 }),
    ).toBe(false);
    expect(
      isNetMessage({ type: 'shop_command', payload: { command: 'equip_element', weapon: 'sword', element: 'acid' } }),
    ).toBe(false);
    expect(
      isNetMessage({ type: 'net_event', event: { kind: 'slash', x: 0, y: 0, radius: 10, angle: 0, arc: 1, comboStep: 4 } }),
    ).toBe(false);

    // world_snapshot.bossChest validation
    expect(isNetMessage(makeSnapshot(1, { bossChest: 'bad' as unknown as null }))).toBe(false);
    expect(isNetMessage(makeSnapshot(1, { bossChest: { x: Number.NaN, y: 100, claimedIds: [] } }))).toBe(false);
    expect(isNetMessage(makeSnapshot(1, { bossChest: { x: 100, y: Number.POSITIVE_INFINITY, claimedIds: [] } }))).toBe(false);
    expect(
      isNetMessage(makeSnapshot(1, { bossChest: { x: 100, y: 100, claimedIds: 'p1' as unknown as string[] } })),
    ).toBe(false);
    expect(
      isNetMessage(makeSnapshot(1, { bossChest: { x: 100, y: 100, claimedIds: [42 as unknown as string] } })),
    ).toBe(false);
    expect(
      isNetMessage(makeSnapshot(1, { bossChest: { x: 100, y: 100, claimedIds: ['a'.repeat(65)] } })),
    ).toBe(false);
    expect(
      isNetMessage(
        makeSnapshot(1, { bossChest: { x: 100, y: 100, claimedIds: ['p1', 'p2', 'p3', 'p4', 'p5'] } }),
      ),
    ).toBe(false);
    expect(
      isNetMessage(
        makeSnapshot(1, {
          bossChest: { x: 100, y: 100, claimedIds: [], tier: 'mythic' as unknown as 'boss' },
        }),
      ),
    ).toBe(false);
    expect(
      isNetMessage(
        makeSnapshot(1, {
          bossChest: { x: 100, y: 100, claimedIds: [], tier: 123 as unknown as 'normal' },
        }),
      ),
    ).toBe(false);

    // world_snapshot.redBossOrb validation
    expect(isNetMessage(makeSnapshot(1, { redBossOrb: 'bad' as unknown as null }))).toBe(false);
    expect(
      isNetMessage(makeSnapshot(1, { redBossOrb: { x: Number.NaN, y: 100, activated: false } })),
    ).toBe(false);
    expect(
      isNetMessage(
        makeSnapshot(1, { redBossOrb: { x: 100, y: Number.POSITIVE_INFINITY, activated: true } }),
      ),
    ).toBe(false);
    expect(
      isNetMessage(
        makeSnapshot(1, { redBossOrb: { x: 100, y: 100, activated: 'yes' as unknown as boolean } }),
      ),
    ).toBe(false);

    // world_snapshot.projectiles shape validation
    expect(
      isNetMessage(
        makeSnapshot(1, {
          projectiles: [
            {
              id: 1,
              x: 0,
              y: 0,
              vx: 10,
              vy: 0,
              radius: 5,
              color: '#fff',
              fromPlayer: true,
              shape: 'laser_beam' as unknown as 'spectral_dagger',
              life: 1,
              maxLife: 1,
            },
          ],
        }),
      ),
    ).toBe(false);
    expect(isNetMessage(makeSnapshot(1, { projectiles: ['bad' as unknown as never] }))).toBe(false);

    // chest_offer validation
    expect(isNetMessage({ type: 'chest_offer', choices: 'gafas_criticas', fallback: false })).toBe(false);
    expect(
      isNetMessage({ type: 'chest_offer', choices: ['a', 'b', 'c', 'd'], fallback: false }),
    ).toBe(false);
    expect(
      isNetMessage({ type: 'chest_offer', choices: [123], fallback: false }),
    ).toBe(false);
    expect(
      isNetMessage({ type: 'chest_offer', choices: ['r'.repeat(49)], fallback: false }),
    ).toBe(false);
    expect(isNetMessage({ type: 'chest_offer', choices: ['gafas_criticas'], fallback: 'no' })).toBe(false);
    expect(isNetMessage({ type: 'chest_offer', choices: ['gafas_criticas'] })).toBe(false);
    expect(
      isNetMessage({ type: 'chest_offer', choices: ['gafas_criticas'], fallback: false, tier: 'rare' }),
    ).toBe(false);
    expect(
      isNetMessage({ type: 'chest_offer', choices: ['gafas_criticas'], fallback: false, tier: 42 }),
    ).toBe(false);

    // chest_claim validation
    expect(isNetMessage({ type: 'chest_claim' })).toBe(false);
    expect(isNetMessage({ type: 'chest_claim', relicId: 123 })).toBe(false);
    expect(isNetMessage({ type: 'chest_claim', relicId: 'r'.repeat(49) })).toBe(false);

    // lobby_character validation
    expect(isNetMessage({ type: 'lobby_character' })).toBe(false);
    expect(isNetMessage({ type: 'lobby_character', characterId: 'paladin' })).toBe(false);
    expect(isNetMessage({ type: 'lobby_character', characterId: 123 })).toBe(false);

    // LobbyPlayerInfo.characterId validation
    expect(
      isNetMessage({
        type: 'join_accepted',
        playerId: 'peer-2',
        slotIndex: 1,
        roomCode: 'AB3K9',
        lobby: [
          {
            id: 'peer-2',
            slotIndex: 1,
            name: 'Arcano',
            nameColor: '#a855f7',
            isHost: false,
            ready: true,
            connected: true,
            characterId: 'wizard',
          },
        ],
      }),
    ).toBe(false);
    expect(
      isNetMessage({
        type: 'lobby_state',
        roomCode: 'AB3K9',
        hostId: 'host-1',
        started: false,
        players: [
          {
            id: 'host-1',
            slotIndex: 0,
            name: 'Host',
            nameColor: '#4ade80',
            isHost: true,
            ready: true,
            connected: true,
            characterId: 'unknown',
          },
        ],
      }),
    ).toBe(false);

    // NetPlayerSnapshot optional class field validation
    expect(
      isNetMessage(
        makeSnapshot(1, {
          players: [makePlayer({ characterId: 'druid' as unknown as 'mage' })],
        }),
      ),
    ).toBe(false);
    expect(
      isNetMessage(
        makeSnapshot(1, {
          players: [makePlayer({ classAbilityCooldown: -1 })],
        }),
      ),
    ).toBe(false);
    expect(
      isNetMessage(
        makeSnapshot(1, {
          players: [makePlayer({ classAbilityCooldown: Number.NaN })],
        }),
      ),
    ).toBe(false);
    expect(
      isNetMessage(
        makeSnapshot(1, {
          players: [makePlayer({ orcRoarActive: 'yes' as unknown as boolean })],
        }),
      ),
    ).toBe(false);
    expect(
      isNetMessage(
        makeSnapshot(1, {
          players: [makePlayer({ ultimateCharge: -1 })],
        }),
      ),
    ).toBe(false);
    expect(
      isNetMessage(
        makeSnapshot(1, {
          players: [makePlayer({ ultimateCharge: 100.1 })],
        }),
      ),
    ).toBe(false);
    expect(
      isNetMessage(
        makeSnapshot(1, {
          players: [makePlayer({ ultimateCharge: Number.NaN })],
        }),
      ),
    ).toBe(false);
    expect(
      isNetMessage(
        makeSnapshot(1, {
          players: [makePlayer({ ultimateCharge: Number.POSITIVE_INFINITY })],
        }),
      ),
    ).toBe(false);
    expect(
      isNetMessage(
        makeSnapshot(1, {
          players: [makePlayer({ ultimateCharge: '50' as unknown as number })],
        }),
      ),
    ).toBe(false);
    expect(
      isNetMessage(
        makeSnapshot(1, {
          players: [makePlayer({ orcUltActive: 'yes' as unknown as boolean })],
        }),
      ),
    ).toBe(false);
    expect(
      isNetMessage(
        makeSnapshot(1, {
          players: [makePlayer({ orcUltActive: 1 as unknown as boolean })],
        }),
      ),
    ).toBe(false);

    // world_snapshot.blackHoles validation
    expect(
      isNetMessage(makeSnapshot(1, { blackHoles: 'bad' as unknown as [] })),
    ).toBe(false);
    expect(
      isNetMessage(
        makeSnapshot(1, {
          blackHoles: Array.from({ length: 17 }, (_, i) => ({
            id: i,
            x: 0,
            y: 0,
            radius: 20,
            pullRadius: 100,
            life: 1,
            maxLife: 4,
          })),
        }),
      ),
    ).toBe(false);
    expect(
      isNetMessage(
        makeSnapshot(1, {
          blackHoles: [
            { id: 1, x: 0, y: 0, radius: -5, pullRadius: 100, life: 1, maxLife: 4 },
          ],
        }),
      ),
    ).toBe(false);

    // world_snapshot.turrets validation
    expect(
      isNetMessage(makeSnapshot(1, { turrets: 'bad' as unknown as [] })),
    ).toBe(false);
    expect(
      isNetMessage(
        makeSnapshot(1, {
          turrets: Array.from({ length: 17 }, (_, i) => ({
            id: i,
            ownerId: 'p1',
            x: 0,
            y: 0,
            hp: 90,
            maxHp: 90,
            aimAngle: 0,
            life: 5,
            maxLife: 16,
            hurtFlashTimer: 0,
            muzzleFlashTimer: 0,
          })),
        }),
      ),
    ).toBe(false);
    expect(
      isNetMessage(
        makeSnapshot(1, {
          turrets: [
            {
              id: 1,
              ownerId: 42 as unknown as string,
              x: 0,
              y: 0,
              hp: 90,
              maxHp: 90,
              aimAngle: 0,
              life: 5,
              maxLife: 16,
              hurtFlashTimer: 0,
              muzzleFlashTimer: 0,
            },
          ],
        }),
      ),
    ).toBe(false);
    expect(
      isNetMessage(
        makeSnapshot(1, {
          turrets: [
            {
              id: 1,
              ownerId: 'p1',
              x: 0,
              y: 0,
              hp: 90,
              maxHp: 90,
              aimAngle: 0,
              life: 5,
              maxLife: 16,
              hurtFlashTimer: 0,
              muzzleFlashTimer: 0,
              overcharged: 'yes' as unknown as boolean,
            },
          ],
        }),
      ),
    ).toBe(false);
    expect(
      isNetMessage(
        makeSnapshot(1, {
          turrets: [
            {
              id: 1,
              ownerId: 'p1',
              x: 0,
              y: 0,
              hp: 90,
              maxHp: 90,
              aimAngle: 0,
              life: 5,
              maxLife: 16,
              hurtFlashTimer: 0,
              muzzleFlashTimer: 0,
              overcharged: 1 as unknown as boolean,
            },
          ],
        }),
      ),
    ).toBe(false);

    // world_snapshot.shadowClones validation
    expect(
      isNetMessage(makeSnapshot(1, { shadowClones: 'bad' as unknown as [] })),
    ).toBe(false);
    expect(
      isNetMessage(
        makeSnapshot(1, {
          shadowClones: Array.from({ length: 13 }, () => ({
            ownerId: 'p1',
            x: 0,
            y: 0,
            facing: 1 as const,
            aimAngle: 0,
            activeWeapon: 'blade' as const,
            activeElement: 'none' as const,
            comboStep: 0 as const,
            attackVisualTimer: 0,
            life: 4,
            maxLife: 8,
          })),
        }),
      ),
    ).toBe(false);
    expect(
      isNetMessage(
        makeSnapshot(1, {
          shadowClones: [
            {
              ownerId: 'p1',
              x: 0,
              y: 0,
              facing: 2 as unknown as 1,
              aimAngle: 0,
              activeWeapon: 'blade',
              activeElement: 'none',
              comboStep: 0,
              attackVisualTimer: 0,
              life: 4,
              maxLife: 8,
            },
          ],
        }),
      ),
    ).toBe(false);
  });
});

describe('lerpAngle', () => {
  it('interpolates along the shortest arc across +/-PI wraparound', () => {
    const a = -Math.PI + 0.1;
    const b = Math.PI - 0.1;
    const mid = lerpAngle(a, b, 0.5);
    expect(mid).toBeCloseTo(-Math.PI, 6);

    const revMid = lerpAngle(b, a, 0.5);
    expect(revMid).toBeCloseTo(Math.PI, 6);
  });

  it('handles normal angles and endpoints', () => {
    expect(lerpAngle(0, Math.PI / 2, 0)).toBeCloseTo(0, 6);
    expect(lerpAngle(0, Math.PI / 2, 0.5)).toBeCloseTo(Math.PI / 4, 6);
    expect(lerpAngle(0, Math.PI / 2, 1)).toBeCloseTo(Math.PI / 2, 6);
  });
});

describe('SnapshotInterpolator', () => {
  it('interpolates players, enemies, and projectiles at midpoint and clamps t', () => {
    const interp = new SnapshotInterpolator();
    const s1 = makeSnapshot(1, {
      players: [makePlayer({ x: 100, y: 100, aimAngle: -Math.PI + 0.1 })],
      enemies: [
        {
          id: 1,
          kind: 'crawler',
          levelId: 1,
          enemyLevel: 1,
          x: 200,
          y: 300,
          vx: 0,
          vy: 0,
          hp: 50,
          maxHp: 50,
          facing: 1,
          jumpZ: 0,
          hurtFlashTimer: 0,
          acidTimer: 0,
          burnTimer: 0,
          chillTimer: 0,
          freezeTimer: 0,
        },
      ],
      projectiles: [
        {
          id: 7,
          x: 10,
          y: 20,
          vx: 100,
          vy: 0,
          radius: 5,
          color: '#fff',
          fromPlayer: true,
          life: 1,
          maxLife: 1,
        },
      ],
    });

    const s2 = makeSnapshot(2, {
      players: [makePlayer({ x: 200, y: 140, aimAngle: Math.PI - 0.1 })],
      enemies: [
        {
          ...s1.enemies[0],
          x: 260,
          y: 340,
        },
      ],
      projectiles: [
        {
          ...s1.projectiles[0],
          x: 50,
          y: 20,
        },
      ],
    });

    interp.push(s1, 1000);
    expect(interp.sample(1000)).toEqual(s1);

    interp.push(s2, 1070);
    // Midpoint is 35ms after latestReceivedAt (1070 + 35 = 1105)
    const mid = interp.sample(1105);
    expect(mid).not.toBeNull();
    expect(mid!.players[0].x).toBeCloseTo(150, 5);
    expect(mid!.players[0].y).toBeCloseTo(120, 5);
    expect(mid!.players[0].aimAngle).toBeCloseTo(-Math.PI, 5);
    expect(mid!.enemies[0].x).toBeCloseTo(230, 5);
    expect(mid!.enemies[0].y).toBeCloseTo(320, 5);
    expect(mid!.projectiles[0].x).toBeCloseTo(30, 5);

    // Clamped before start (t = 0)
    const atStart = interp.sample(1050);
    expect(atStart!.players[0].x).toBeCloseTo(100, 5);

    // Clamped past window (t = 1)
    const atEnd = interp.sample(1200);
    expect(atEnd!.players[0].x).toBeCloseTo(200, 5);
  });

  it('snaps instead of interpolating when distance exceeds 160px', () => {
    const interp = new SnapshotInterpolator();
    const s1 = makeSnapshot(1, {
      players: [makePlayer({ x: 0, y: 0, aimAngle: 0 })],
    });
    const s2 = makeSnapshot(2, {
      players: [makePlayer({ x: 200, y: 0, aimAngle: 1.5 })],
    });

    interp.push(s1, 1000);
    interp.push(s2, 1070);

    const mid = interp.sample(1105);
    expect(mid!.players[0].x).toBe(200);
    expect(mid!.players[0].y).toBe(0);
    expect(mid!.players[0].aimAngle).toBe(1.5);
  });

  it('resets state cleanly', () => {
    const interp = new SnapshotInterpolator();
    const s1 = makeSnapshot(1);
    interp.push(s1, 1000);
    expect(interp.getLatest()).toEqual(s1);

    interp.reset();
    expect(interp.getLatest()).toBeNull();
    expect(interp.sample(1050)).toBeNull();
  });
});
