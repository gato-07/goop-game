import { isBossEnemyKind, type EnemyKind, type WaveDefinition } from '../engine/types';
import { normalizePlayerCount } from '../systems/scaling';

export const ACTIVE_ENDLESS_BOSS_KIND: EnemyKind = 'grinch_boss';

export const BOSS_ROTATION: readonly EnemyKind[] = [
  'grinch_boss',
  'mech_boss',
  'frost_boss',
  'magma_boss',
  'void_boss',
  'boss',
];

export function getBossKindForArena(arenaNumber: number): EnemyKind {
  const arena = normalizeArena(arenaNumber);
  const bossIndex = Math.max(0, Math.floor(arena / 3) - 1);
  return BOSS_ROTATION[bossIndex % BOSS_ROTATION.length];
}

type NonBossEnemyKind = Exclude<
  EnemyKind,
  'boss' | 'grinch_boss' | 'mech_boss' | 'frost_boss' | 'magma_boss' | 'void_boss'
>;

type BossOnlyKind = Exclude<
  EnemyKind,
  'crawler' | 'jumper' | 'spitter' | 'charger' | 'orbiter' | 'bulwark' | 'bomber' | 'phantom'
>;

const RED_ORB_BOSS_ROTATION: readonly BossOnlyKind[] = [
  'mech_boss',
  'frost_boss',
  'magma_boss',
  'void_boss',
  'boss',
  'grinch_boss',
];

const NON_BOSS_KINDS: readonly NonBossEnemyKind[] = [
  'crawler',
  'jumper',
  'spitter',
  'charger',
  'orbiter',
  'bulwark',
  'bomber',
  'phantom',
];

const KIND_CAPS: Record<NonBossEnemyKind, number> = {
  crawler: 7,
  jumper: 6,
  spitter: 5,
  charger: 4,
  orbiter: 4,
  bulwark: 3,
  bomber: 3,
  phantom: 3,
};

const CORE_PACKS: readonly (readonly NonBossEnemyKind[])[] = [
  ['crawler', 'jumper', 'charger', 'orbiter'],
  ['spitter', 'bulwark', 'bomber', 'crawler'],
  ['phantom', 'jumper', 'charger', 'spitter'],
];

const FINALE_PACK: readonly NonBossEnemyKind[] = [
  'bulwark',
  'phantom',
  'bomber',
  'orbiter',
  'spitter',
  'charger',
];

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function normalizeArena(arenaNumber: number): number {
  if (!Number.isFinite(arenaNumber)) return 1;
  return Math.max(1, Math.floor(arenaNumber));
}

function nextRand(rng: () => number): number {
  const v = rng();
  if (!Number.isFinite(v)) return 0;
  return clamp(v, 0, 0.9999999);
}

function pickOne<T>(items: readonly T[], rng: () => number): T {
  const idx = Math.floor(nextRand(rng) * items.length);
  return items[clamp(idx, 0, items.length - 1)];
}

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand(rng) * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

function mergeAndCapSpawns(
  entries: readonly { kind: EnemyKind; count: number }[],
  maxTotal: number,
): { kind: EnemyKind; count: number }[] {
  const map = new Map<EnemyKind, number>();
  for (const entry of entries) {
    const count = Math.floor(entry.count);
    if (count < 1) continue;
    map.set(entry.kind, (map.get(entry.kind) ?? 0) + count);
  }

  const spawns = Array.from(map.entries()).map(([kind, count]) => ({ kind, count }));
  let total = spawns.reduce((sum, s) => sum + s.count, 0);

  while (total > maxTotal) {
    let largestIdx = -1;
    let largestCount = 1;
    for (let i = 0; i < spawns.length; i++) {
      if (!isBossEnemyKind(spawns[i].kind) && spawns[i].count > largestCount) {
        largestCount = spawns[i].count;
        largestIdx = i;
      }
    }
    if (largestIdx === -1) break;
    spawns[largestIdx].count -= 1;
    total -= 1;
  }

  return spawns;
}

function kindWeight(kind: NonBossEnemyKind, cycle: number): number {
  const lateFactor = clamp((cycle - 2) / 5, 0, 1);
  switch (kind) {
    case 'crawler':
      return 2.4 - lateFactor * 1.1;
    case 'jumper':
      return 2.0 - lateFactor * 0.6;
    case 'spitter':
      return 1.8;
    case 'orbiter':
      return 1.3 + lateFactor * 0.4;
    case 'charger':
      return 1.3 + lateFactor * 0.5;
    case 'bomber':
      return 1.0 + lateFactor * 0.5;
    case 'bulwark':
      return 0.8 + lateFactor * 0.6;
    case 'phantom':
      return 0.9 + lateFactor * 0.6;
  }
}

function buildScaledWaveSpawns(
  roster: readonly NonBossEnemyKind[],
  targetTotal: number,
  maxTotal: number,
  cycle: number,
  rng: () => number,
): { kind: EnemyKind; count: number }[] {
  const counts = new Map<NonBossEnemyKind, number>();
  for (const kind of roster) {
    if (!counts.has(kind)) {
      counts.set(kind, 1);
    }
  }

  const desiredTotal = clamp(targetTotal, counts.size, maxTotal);
  let remaining = desiredTotal - counts.size;

  const fallbackPool = shuffle(NON_BOSS_KINDS, rng);

  while (remaining > 0) {
    const candidates: NonBossEnemyKind[] = [];
    for (const [kind, count] of counts.entries()) {
      if (count < KIND_CAPS[kind]) {
        candidates.push(kind);
      }
    }

    if (candidates.length === 0) {
      const nextKind = fallbackPool.find((k) => !counts.has(k));
      if (!nextKind) break;
      counts.set(nextKind, 1);
      remaining -= 1;
      continue;
    }

    let totalWeight = 0;
    const weights = candidates.map((kind) => {
      const w = kindWeight(kind, cycle) * (0.85 + nextRand(rng) * 0.3);
      totalWeight += w;
      return w;
    });

    let roll = nextRand(rng) * totalWeight;
    let chosen = candidates[candidates.length - 1];
    for (let i = 0; i < candidates.length; i++) {
      roll -= weights[i];
      if (roll <= 0) {
        chosen = candidates[i];
        break;
      }
    }

    counts.set(chosen, (counts.get(chosen) ?? 0) + 1);
    remaining -= 1;
  }

  const entries = Array.from(counts.entries()).map(([kind, count]) => ({ kind, count }));
  return mergeAndCapSpawns(entries, maxTotal);
}

function buildBossWaveSpawns(
  arena: number,
  cycle: number,
  rng: () => number,
): { kind: EnemyKind; count: number }[] {
  const bossKind = getBossKindForArena(arena);
  if (arena <= 3) {
    return mergeAndCapSpawns(
      [
        { kind: bossKind, count: 1 },
        { kind: 'crawler', count: 2 },
        { kind: 'spitter', count: 1 },
      ],
      16,
    );
  }

  if (arena < 9) {
    const escortElite = pickOne(['charger', 'orbiter', 'bomber'] as const, rng);
    return mergeAndCapSpawns(
      [
        { kind: bossKind, count: 1 },
        { kind: 'crawler', count: 2 },
        { kind: 'spitter', count: 2 },
        { kind: escortElite, count: 1 },
      ],
      16,
    );
  }

  if (arena === 9) {
    const extraRanged = pickOne(['orbiter', 'bomber'] as const, rng);
    return mergeAndCapSpawns(
      [
        { kind: bossKind, count: 1 },
        { kind: 'spitter', count: 2 },
        { kind: 'bulwark', count: 1 },
        { kind: 'phantom', count: 2 },
        { kind: 'charger', count: 2 },
        { kind: extraRanged, count: 2 },
      ],
      16,
    );
  }

  return mergeAndCapSpawns(
    [
      { kind: bossKind, count: 1 },
      { kind: 'bulwark', count: Math.min(2, 1 + Math.floor((cycle - 3) / 2)) },
      { kind: 'phantom', count: Math.min(3, 2 + Math.floor((cycle - 4) / 3)) },
      { kind: 'spitter', count: Math.min(3, 2 + Math.floor((cycle - 4) / 2)) },
      { kind: 'charger', count: 2 },
      { kind: 'bomber', count: Math.min(2, 1 + Math.floor((cycle - 4) / 2)) },
      { kind: 'orbiter', count: 2 },
    ],
    16,
  );
}

function getWaveDelay(arena: number, waveIndex: number): number {
  if (waveIndex === 0) {
    return round1(Math.max(2.2, 2.5 - Math.floor((arena - 1) / 4) * 0.1));
  }
  const arenaTighten = Math.min(2.2, Math.max(0, arena - 4) * 0.12);
  const raw = 10.7 + (waveIndex - 1) * 0.45 - arenaTighten;
  return round1(clamp(raw, 8.5, 12));
}

export function isBossArena(arenaNumber: number): boolean {
  if (!Number.isFinite(arenaNumber)) return false;
  const arena = Math.floor(arenaNumber);
  return arena >= 3 && arena % 3 === 0;
}

export function getArenaCycle(arenaNumber: number): number {
  return Math.floor((normalizeArena(arenaNumber) - 1) / 3) + 1;
}

export const RED_BOSS_ORB_CHANCE_NORMAL = 0.45;
export const RED_BOSS_ORB_CHANCE_BOSS_ARENA = 0.30;

export function rollRedBossOrbSpawn(
  arenaNumber: number,
  rng: () => number = Math.random,
): boolean {
  const chance = isBossArena(arenaNumber)
    ? RED_BOSS_ORB_CHANCE_BOSS_ARENA
    : RED_BOSS_ORB_CHANCE_NORMAL;
  return nextRand(rng) < chance;
}

export function pickRedOrbBossKind(arenaNumber: number): BossOnlyKind {
  const arena = normalizeArena(arenaNumber);
  return RED_ORB_BOSS_ROTATION[(arena - 1) % RED_ORB_BOSS_ROTATION.length];
}

const COOP_MAX_WAVE_ENEMIES = 26;
const COOP_MAX_BOSS_WAVE_ENEMIES = 28;

function scaleWavesForCoop(waves: WaveDefinition[], playerCount: 2 | 3 | 4): WaveDefinition[] {
  const mult = 1 + (playerCount - 1) * 0.25;
  return waves.map((wave) => {
    const isBossWave = wave.spawns.some((s) => isBossEnemyKind(s.kind));
    const maxTotal = isBossWave ? COOP_MAX_BOSS_WAVE_ENEMIES : COOP_MAX_WAVE_ENEMIES;
    const scaledSpawns = wave.spawns.map((entry) => ({
      kind: entry.kind,
      count: isBossEnemyKind(entry.kind) ? 1 : Math.max(1, Math.round(entry.count * mult)),
    }));
    return {
      delay: wave.delay,
      spawns: mergeAndCapSpawns(scaledSpawns, maxTotal),
    };
  });
}

export function generateEndlessWaves(
  arenaNumber: number,
  rng: () => number = Math.random,
  playerCount = 1,
): WaveDefinition[] {
  const p = normalizePlayerCount(playerCount);
  const soloWaves = generateSoloEndlessWaves(arenaNumber, rng);
  if (p === 1) return soloWaves;
  return scaleWavesForCoop(soloWaves, p);
}

function generateSoloEndlessWaves(
  arenaNumber: number,
  rng: () => number,
): WaveDefinition[] {
  const arena = normalizeArena(arenaNumber);

  if (arena === 1) {
    return [
      {
        delay: 2.8,
        spawns: [
          { kind: 'crawler', count: 2 },
          { kind: 'jumper', count: 1 },
        ],
      },
      {
        delay: 11.5,
        spawns: [
          { kind: 'crawler', count: 2 },
          { kind: 'jumper', count: 1 },
          { kind: 'spitter', count: 1 },
        ],
      },
      {
        delay: 12.0,
        spawns: [
          { kind: 'crawler', count: 2 },
          { kind: 'jumper', count: 1 },
          { kind: 'spitter', count: 1 },
          { kind: 'orbiter', count: 1 },
          { kind: 'bomber', count: 1 },
        ],
      },
    ];
  }

  if (arena === 2) {
    return [
      {
        delay: 2.6,
        spawns: [
          { kind: 'crawler', count: 2 },
          { kind: 'jumper', count: 2 },
          { kind: 'charger', count: 1 },
        ],
      },
      {
        delay: 11.0,
        spawns: [
          { kind: 'crawler', count: 2 },
          { kind: 'spitter', count: 1 },
          { kind: 'charger', count: 1 },
          { kind: 'orbiter', count: 1 },
          { kind: 'bomber', count: 1 },
        ],
      },
      {
        delay: 11.8,
        spawns: [
          { kind: 'crawler', count: 2 },
          { kind: 'spitter', count: 2 },
          { kind: 'charger', count: 1 },
          { kind: 'orbiter', count: 1 },
          { kind: 'bomber', count: 1 },
          { kind: 'phantom', count: 1 },
        ],
      },
    ];
  }

  if (arena === 3) {
    return [
      {
        delay: 2.5,
        spawns: [
          { kind: 'crawler', count: 2 },
          { kind: 'jumper', count: 2 },
          { kind: 'spitter', count: 1 },
          { kind: 'orbiter', count: 1 },
        ],
      },
      {
        delay: 11.0,
        spawns: [
          { kind: 'jumper', count: 2 },
          { kind: 'spitter', count: 1 },
          { kind: 'charger', count: 1 },
          { kind: 'bulwark', count: 1 },
          { kind: 'phantom', count: 1 },
        ],
      },
      {
        delay: 11.5,
        spawns: [
          { kind: 'crawler', count: 2 },
          { kind: 'spitter', count: 1 },
          { kind: 'charger', count: 1 },
          { kind: 'orbiter', count: 1 },
          { kind: 'bulwark', count: 1 },
          { kind: 'bomber', count: 1 },
          { kind: 'phantom', count: 1 },
        ],
      },
      {
        delay: 12.0,
        spawns: buildBossWaveSpawns(3, 1, rng),
      },
    ];
  }

  const cycle = getArenaCycle(arena);
  const bossArena = isBossArena(arena);
  const waveCount = arena >= 7 ? 5 : 4;
  const nonBossWaveCount = bossArena ? waveCount - 1 : waveCount;
  const maxWaveEnemies = Math.min(20, 15 + Math.min(5, cycle - 1));
  const shuffledCorePacks = shuffle(CORE_PACKS, rng);
  const waves: WaveDefinition[] = [];

  for (let wIdx = 0; wIdx < nonBossWaveCount; wIdx++) {
    let roster: NonBossEnemyKind[];
    if (wIdx < shuffledCorePacks.length) {
      roster = [...shuffledCorePacks[wIdx]];
      if (cycle >= 3 && wIdx === shuffledCorePacks.length - 1) {
        const extra = shuffle(NON_BOSS_KINDS, rng).find((k) => !roster.includes(k));
        if (extra) roster.push(extra);
      }
    } else if (wIdx === nonBossWaveCount - 1) {
      roster = [...FINALE_PACK];
    } else {
      const mixed = shuffle(NON_BOSS_KINDS, rng);
      roster = mixed.slice(0, 5);
    }

    const baseBudget = 7 + Math.min(10, Math.floor((arena - 3) * 0.75) + wIdx);
    const targetTotal = clamp(baseBudget, roster.length, maxWaveEnemies);

    waves.push({
      delay: getWaveDelay(arena, wIdx),
      spawns: buildScaledWaveSpawns(roster, targetTotal, maxWaveEnemies, cycle, rng),
    });
  }

  if (bossArena) {
    waves.push({
      delay: getWaveDelay(arena, waveCount - 1),
      spawns: buildBossWaveSpawns(arena, cycle, rng),
    });
  }

  return waves;
}
