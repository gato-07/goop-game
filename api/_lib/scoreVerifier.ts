import { RUN_TOKEN_TTL_MS } from './runToken.js';
import type { RunTokenPayload } from './runToken.js';
import { MAX_VALID_ARENA, MAX_VALID_SCORE } from './validation.js';
import type { RunOutcome, ValidationResult } from './validation.js';

export interface RunTelemetry {
  enemiesKilled: number;
  bossesKilled: number;
  orbsCollected: number;
  remainingHp: number;
  maxCombo: number;
  durationMs: number;
}

export const MIN_ARENA_CLEAR_MS = 12000;
export const MIN_RUN_DURATION_MS = 2000;

type EnemyKind =
  | 'crawler'
  | 'jumper'
  | 'spitter'
  | 'orbiter'
  | 'bomber'
  | 'phantom'
  | 'charger'
  | 'bulwark'
  | 'boss'
  | 'grinch_boss'
  | 'mech_boss'
  | 'frost_boss'
  | 'magma_boss'
  | 'void_boss';

// Mirrored solo base score values from src/systems/scaling.ts
const ENEMY_BASE_SCORE: Record<EnemyKind, number> = {
  crawler: 100,
  jumper: 150,
  spitter: 200,
  orbiter: 190,
  bomber: 230,
  phantom: 270,
  charger: 260,
  bulwark: 340,
  boss: 1500,
  grinch_boss: 1500,
  mech_boss: 1500,
  frost_boss: 1500,
  magma_boss: 1500,
  void_boss: 1500,
};

const MAX_NON_BOSS_BASE_SCORE = Math.max(
  ENEMY_BASE_SCORE.crawler,
  ENEMY_BASE_SCORE.jumper,
  ENEMY_BASE_SCORE.spitter,
  ENEMY_BASE_SCORE.orbiter,
  ENEMY_BASE_SCORE.bomber,
  ENEMY_BASE_SCORE.phantom,
  ENEMY_BASE_SCORE.charger,
  ENEMY_BASE_SCORE.bulwark,
);

const MAX_COMBO_MULTIPLIER = 3.0;
const ORB_PICKUP_SCORE = 50;
const SAFETY_HEADROOM = 1.15;
const MAX_REMAINING_HP = 1500;
const MAX_COMBO_COUNT = 5000;
const MAX_ENEMIES_TELEMETRY = 10000;
const MAX_BOSSES_TELEMETRY = 200;
const MAX_ORBS_TELEMETRY = 20000;
const MAX_BOSS_ORBS_PER_KILL = 6;
const MAX_NON_BOSS_ORBS_PER_KILL = 2;

function isBoundedInt(value: unknown, max: number): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= max
  );
}

function getArenaClearScoreBonus(arenaNumber: number, remainingHp: number): number {
  const arena = Math.max(1, Math.floor(arenaNumber));
  return 500 + arena * 150 + Math.max(0, Math.round(remainingHp));
}

function isBossArena(arenaNumber: number): boolean {
  return arenaNumber >= 3 && arenaNumber % 3 === 0;
}

function getArenaCycle(arenaNumber: number): number {
  return Math.floor((arenaNumber - 1) / 3) + 1;
}

function getMaxNonBossUnitScore(arenaNumber: number): number {
  const maxLevel = 1 + (arenaNumber - 1) * 2 + 2;
  const scoreMult = 1 + (maxLevel - 1) * 0.2;
  return Math.round(MAX_NON_BOSS_BASE_SCORE * scoreMult);
}

function getMaxBossUnitScore(arenaNumber: number): number {
  const bossLevel = 1 + (arenaNumber - 1) * 2 + 3;
  const scoreMult = 1 + (bossLevel - 1) * 0.2;
  return Math.round(ENEMY_BASE_SCORE.boss * scoreMult);
}

function computeTelemetryScoreCap(arenaNumber: number, telemetry: RunTelemetry): number {
  const nonBossUnit = getMaxNonBossUnitScore(arenaNumber);
  const bossUnit = getMaxBossUnitScore(arenaNumber);
  const comboMult = Math.min(3, 1 + Math.floor(telemetry.maxCombo / 4) * 0.5);
  // enemiesKilled already includes bosses; subtract them before applying the
  // non-boss estimate so each kill contributes to the cap exactly once.
  const nonBossKills = telemetry.enemiesKilled - telemetry.bossesKilled;
  const killScore =
    nonBossKills * nonBossUnit * comboMult +
    telemetry.bossesKilled * bossUnit * comboMult;
  const orbScore = telemetry.orbsCollected * ORB_PICKUP_SCORE;
  const clearBonus = getArenaClearScoreBonus(arenaNumber, telemetry.remainingHp);
  return Math.min(
    MAX_VALID_SCORE,
    Math.ceil((killScore + orbScore + clearBonus) * SAFETY_HEADROOM),
  );
}

function hasConsistentKillCounts(telemetry: RunTelemetry): boolean {
  return telemetry.bossesKilled <= telemetry.enemiesKilled;
}

export function validateTelemetry(raw: unknown): ValidationResult<{ telemetry: RunTelemetry }> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Telemetría de partida inválida.' };
  }

  const obj = raw as Record<string, unknown>;
  if (!isBoundedInt(obj.enemiesKilled, MAX_ENEMIES_TELEMETRY)) {
    return { ok: false, error: 'Conteo de enemigos inválido.' };
  }
  if (!isBoundedInt(obj.bossesKilled, MAX_BOSSES_TELEMETRY)) {
    return { ok: false, error: 'Conteo de jefes inválido.' };
  }
  if (!isBoundedInt(obj.orbsCollected, MAX_ORBS_TELEMETRY)) {
    return { ok: false, error: 'Conteo de orbes inválido.' };
  }
  if (!isBoundedInt(obj.remainingHp, MAX_REMAINING_HP)) {
    return { ok: false, error: 'Vida restante inválida.' };
  }
  if (!isBoundedInt(obj.maxCombo, MAX_COMBO_COUNT)) {
    return { ok: false, error: 'Combo máximo inválido.' };
  }
  if (!isBoundedInt(obj.durationMs, RUN_TOKEN_TTL_MS)) {
    return { ok: false, error: 'Duración de telemetría inválida.' };
  }
  if (obj.bossesKilled > obj.enemiesKilled) {
    return { ok: false, error: 'Los jefes derrotados superan el total de enemigos.' };
  }

  return {
    ok: true,
    telemetry: {
      enemiesKilled: obj.enemiesKilled,
      bossesKilled: obj.bossesKilled,
      orbsCollected: obj.orbsCollected,
      remainingHp: obj.remainingHp,
      maxCombo: obj.maxCombo,
      durationMs: obj.durationMs,
    },
  };
}

export function computeArenaMaxCap(arenaNumber: number): {
  maxScore: number;
  maxEnemies: number;
  maxBosses: number;
  maxOrbs: number;
} {
  const arena = Math.max(1, Math.floor(arenaNumber));
  let maxNonBoss = 0;
  let baseBosses = 0;
  let mapOrbs = 3;

  // Arenas 1-3 take the maximum of static LEVELS (src/levels/levels.ts) and procedural endless waves
  if (arena === 1) {
    // Static: 32 wave + 6 initial = 38 non-boss, 6 orbs. Procedural: 13 + 2 = 15, 3 orbs.
    maxNonBoss = 38;
    baseBosses = 0;
    mapOrbs = 6;
  } else if (arena === 2) {
    // Static: 46 wave + 4 initial = 50 non-boss, 6 orbs. Procedural: 19 + 2 = 21, 3 orbs.
    maxNonBoss = 50;
    baseBosses = 0;
    mapOrbs = 6;
  } else if (arena === 3) {
    // Static: 48 non-boss + 1 boss wave + 4 initial = 52 non-boss, 1 boss, 6 orbs.
    // Procedural: 23 non-boss + 1 boss wave + 2 initial = 25 non-boss, 1 boss, 3 orbs.
    maxNonBoss = 52;
    baseBosses = 1;
    mapOrbs = 6;
  } else {
    const cycle = getArenaCycle(arena);
    const waveCount = arena >= 7 ? 5 : 4;
    const maxWaveEnemies = Math.min(20, 15 + Math.min(5, cycle - 1));
    const initialEnemies = arena <= 6 ? 3 : 4;
    mapOrbs = 3;

    if (isBossArena(arena)) {
      const nonBossWaves = waveCount - 1;
      const bossWaveEscorts = 15;
      maxNonBoss = nonBossWaves * maxWaveEnemies + bossWaveEscorts + initialEnemies;
      baseBosses = 1;
    } else {
      maxNonBoss = waveCount * maxWaveEnemies + initialEnemies;
      baseBosses = 0;
    }
  }

  // Allow +1 optional Red Boss Orb spawn per arena
  const maxBosses = baseBosses + 1;

  const maxEnemies = maxNonBoss + maxBosses;
  const maxOrbs =
    maxNonBoss * MAX_NON_BOSS_ORBS_PER_KILL +
    maxBosses * MAX_BOSS_ORBS_PER_KILL +
    mapOrbs;

  const nonBossUnit = getMaxNonBossUnitScore(arena);
  const bossUnit = getMaxBossUnitScore(arena);
  const rawMaxScore =
    maxNonBoss * nonBossUnit * MAX_COMBO_MULTIPLIER +
    maxBosses * bossUnit * MAX_COMBO_MULTIPLIER +
    maxOrbs * ORB_PICKUP_SCORE +
    getArenaClearScoreBonus(arena, MAX_REMAINING_HP);

  const maxScore = Math.min(MAX_VALID_SCORE, Math.ceil(rawMaxScore * SAFETY_HEADROOM));
  return { maxScore, maxEnemies, maxBosses, maxOrbs };
}

export function verifyArenaCheckpoint(
  token: RunTokenPayload,
  input: { clearedArena: number; telemetry: RunTelemetry },
  nowMs = Date.now(),
): ValidationResult<{ nextPayload: RunTokenPayload }> {
  const { clearedArena, telemetry } = input;

  if (!hasConsistentKillCounts(telemetry)) {
    return { ok: false, error: 'Los jefes derrotados superan el total de enemigos.' };
  }

  if (
    typeof clearedArena !== 'number' ||
    !Number.isFinite(clearedArena) ||
    !Number.isInteger(clearedArena) ||
    clearedArena < 1 ||
    clearedArena > MAX_VALID_ARENA ||
    clearedArena !== token.ac + 1
  ) {
    return { ok: false, error: 'Secuencia de arena inválida.' };
  }

  if (nowMs - token.cp < MIN_ARENA_CLEAR_MS) {
    return { ok: false, error: 'Tiempo mínimo de arena no alcanzado.' };
  }

  const arenaCap = computeArenaMaxCap(clearedArena);
  if (telemetry.enemiesKilled > arenaCap.maxEnemies) {
    return { ok: false, error: 'Cantidad de enemigos fuera de rango.' };
  }
  if (telemetry.bossesKilled > arenaCap.maxBosses) {
    return { ok: false, error: 'Cantidad de jefes fuera de rango.' };
  }
  if (telemetry.orbsCollected > arenaCap.maxOrbs) {
    return { ok: false, error: 'Cantidad de orbes fuera de rango.' };
  }

  const telemetryScoreCap = computeTelemetryScoreCap(clearedArena, telemetry);
  const arenaAllowance = Math.min(arenaCap.maxScore, telemetryScoreCap);
  const nextPayload: RunTokenPayload = {
    ...token,
    ac: clearedArena,
    cp: nowMs,
    maxCap: Math.min(MAX_VALID_SCORE, token.maxCap + arenaAllowance),
  };

  return { ok: true, nextPayload };
}

export function verifyFinalScoreSubmission(
  token: RunTokenPayload,
  input: { score: number; arena: number; outcome: RunOutcome; telemetry: RunTelemetry },
  nowMs = Date.now(),
): ValidationResult<{ verifiedScore: number }> {
  const { score, arena, outcome, telemetry } = input;

  if (!hasConsistentKillCounts(telemetry)) {
    return { ok: false, error: 'Los jefes derrotados superan el total de enemigos.' };
  }

  if (
    typeof arena !== 'number' ||
    !Number.isFinite(arena) ||
    !Number.isInteger(arena) ||
    arena < 1 ||
    arena > MAX_VALID_ARENA
  ) {
    return { ok: false, error: 'La arena indicada no es válida.' };
  }

  const isNextArena = arena === token.ac + 1;
  const isJustClearedArena = token.ac > 0 && arena === token.ac;
  if (!isNextArena && !isJustClearedArena) {
    return { ok: false, error: 'Arena no verificada para esta partida.' };
  }

  if (outcome === 'victory' && arena < 3) {
    return { ok: false, error: 'La victoria requiere alcanzar al menos la arena 3.' };
  }

  if (score > 0) {
    const minDuration = Math.max(MIN_RUN_DURATION_MS, token.ac * MIN_ARENA_CLEAR_MS);
    if (nowMs - token.st < minDuration) {
      return { ok: false, error: 'Duración de partida insuficiente.' };
    }
  }

  if (
    typeof score !== 'number' ||
    !Number.isFinite(score) ||
    !Number.isInteger(score) ||
    score < 0 ||
    score > MAX_VALID_SCORE
  ) {
    return { ok: false, error: 'El puntaje está fuera de rango.' };
  }

  const arenaCap = computeArenaMaxCap(arena);
  if (telemetry.enemiesKilled > arenaCap.maxEnemies) {
    return { ok: false, error: 'Cantidad de enemigos fuera de rango.' };
  }
  if (telemetry.bossesKilled > arenaCap.maxBosses) {
    return { ok: false, error: 'Cantidad de jefes fuera de rango.' };
  }
  if (telemetry.orbsCollected > arenaCap.maxOrbs) {
    return { ok: false, error: 'Cantidad de orbes fuera de rango.' };
  }

  const allowedMax = isNextArena
    ? Math.min(
        MAX_VALID_SCORE,
        token.maxCap + Math.min(arenaCap.maxScore, computeTelemetryScoreCap(arena, telemetry)),
      )
    : token.maxCap;

  if (score > allowedMax) {
    return { ok: false, error: 'El puntaje supera el límite verificable de la partida.' };
  }

  return { ok: true, verifiedScore: score };
}
