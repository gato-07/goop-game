export type RunOutcome = 'gameover' | 'victory';

export type ValidationResult<T> = ({ ok: true } & T) | { ok: false; error: string };

const USERNAME_PATTERN = /^[A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ][A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ _-]{2,15}$/;
const FORMULA_PREFIX_PATTERN = /^[=+\-@\t\r\n]/;
const CONTROL_CHAR_PATTERN = /[\u0000-\u001F\u007F]/;

export const MAX_VALID_SCORE = 10_000_000;
export const MAX_VALID_ARENA = 999;

export function normalizeUsernameKey(username: string): string {
  return username.trim().toLowerCase();
}

export function validateUsername(
  raw: unknown,
): ValidationResult<{ username: string; usernameKey: string }> {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'El nombre de usuario es obligatorio.' };
  }

  if (FORMULA_PREFIX_PATTERN.test(raw) || CONTROL_CHAR_PATTERN.test(raw)) {
    return { ok: false, error: 'El nombre de usuario contiene caracteres no permitidos.' };
  }

  const username = raw.trim();
  if (username.length < 3 || username.length > 16) {
    return { ok: false, error: 'El nombre de usuario debe tener entre 3 y 16 caracteres.' };
  }

  if (FORMULA_PREFIX_PATTERN.test(username) || !USERNAME_PATTERN.test(username)) {
    return {
      ok: false,
      error: 'Usa solo letras, números, espacios, guiones o guiones bajos (3-16 caracteres).',
    };
  }

  return {
    ok: true,
    username,
    usernameKey: normalizeUsernameKey(username),
  };
}

export function validatePassword(raw: unknown): ValidationResult<{ password: string }> {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'La contraseña es obligatoria.' };
  }

  if (raw.includes('\0')) {
    return { ok: false, error: 'La contraseña contiene caracteres inválidos.' };
  }

  if (raw.length < 4 || raw.length > 64) {
    return { ok: false, error: 'La contraseña debe tener entre 4 y 64 caracteres.' };
  }

  return { ok: true, password: raw };
}

export function validateScorePayload(
  raw: unknown,
): ValidationResult<{ score: number; arena: number; outcome: RunOutcome }> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Datos de puntaje inválidos.' };
  }

  const obj = raw as Record<string, unknown>;
  const score = obj.score;
  const arena = obj.arena;
  const outcome = obj.outcome;

  if (
    typeof score !== 'number' ||
    !Number.isFinite(score) ||
    !Number.isInteger(score) ||
    score < 0 ||
    score > MAX_VALID_SCORE
  ) {
    return { ok: false, error: 'El puntaje está fuera de rango.' };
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

  if (outcome !== 'gameover' && outcome !== 'victory') {
    return { ok: false, error: 'El resultado de la partida no es válido.' };
  }

  return {
    ok: true,
    score,
    arena,
    outcome,
  };
}
