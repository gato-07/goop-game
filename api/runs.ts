import { randomBytes } from 'node:crypto';
import {
  SESSION_COOKIE_NAME,
  parseCookie,
  verifySessionToken,
} from './_lib/crypto.js';
import {
  getClientIp,
  isSameOriginPost,
  jsonResponse,
  parseJsonBody,
} from './_lib/http.js';
import { checkRateLimit } from './_lib/rateLimit.js';
import {
  RUN_TOKEN_TTL_MS,
  createRunToken,
  verifyRunToken,
} from './_lib/runToken.js';
import {
  validateTelemetry,
  verifyArenaCheckpoint,
} from './_lib/scoreVerifier.js';
import { MAX_VALID_ARENA } from './_lib/validation.js';

const RUNS_RATE_LIMIT = 40;
const RUNS_RATE_WINDOW_MS = 60_000;
const MAX_RUN_TOKEN_LENGTH = 2048;

export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginPost(request)) {
    return jsonResponse({ ok: false, error: 'Origen no permitido.' }, 403);
  }

  const rate = checkRateLimit('runs', getClientIp(request), RUNS_RATE_LIMIT, RUNS_RATE_WINDOW_MS);
  if (!rate.allowed) {
    return jsonResponse(
      { ok: false, error: 'Demasiadas solicitudes. Intenta más tarde.' },
      429,
      { 'Retry-After': String(rate.retryAfterSec) },
    );
  }

  const sessionSecret = process.env.SESSION_SECRET?.trim();
  if (!sessionSecret) {
    return jsonResponse({ ok: false, error: 'Servidor no configurado.' }, 500);
  }

  const sessionCookie = parseCookie(request.headers.get('cookie'), SESSION_COOKIE_NAME);
  const session = sessionCookie ? verifySessionToken(sessionCookie, sessionSecret) : null;
  if (!session) {
    return jsonResponse({ ok: false, error: 'Debes iniciar sesión para registrar una partida.' }, 401);
  }

  const body = await parseJsonBody(request);
  if (!body) {
    return jsonResponse({ ok: false, error: 'Solicitud JSON inválida.' }, 400);
  }

  const action = body.action;

  if (action === 'start') {
    const rid = randomBytes(16).toString('hex');
    const seed = randomBytes(4).readUInt32LE(0) || 1;
    const now = Date.now();
    const payload = {
      rid,
      k: session.k,
      seed,
      st: now,
      cp: now,
      ac: 0,
      maxCap: 0,
      exp: now + RUN_TOKEN_TTL_MS,
    };

    return jsonResponse(
      {
        ok: true,
        runId: rid,
        runSeed: seed,
        runToken: createRunToken(payload, sessionSecret),
        startedAt: now,
      },
      200,
    );
  }

  if (action === 'checkpoint') {
    const rawRunToken = body.runToken;
    if (
      typeof rawRunToken !== 'string' ||
      rawRunToken.length === 0 ||
      rawRunToken.length > MAX_RUN_TOKEN_LENGTH
    ) {
      return jsonResponse({ ok: false, error: 'Token de partida requerido.' }, 400);
    }

    const token = verifyRunToken(rawRunToken, sessionSecret);
    if (!token || token.k !== session.k) {
      return jsonResponse({ ok: false, error: 'Token de partida inválido.' }, 403);
    }

    const clearedArena = body.clearedArena;
    if (
      typeof clearedArena !== 'number' ||
      !Number.isFinite(clearedArena) ||
      !Number.isInteger(clearedArena) ||
      clearedArena < 1 ||
      clearedArena > MAX_VALID_ARENA
    ) {
      return jsonResponse({ ok: false, error: 'La arena completada no es válida.' }, 400);
    }

    const telemetryRes = validateTelemetry(body.telemetry);
    if (!telemetryRes.ok) {
      return jsonResponse({ ok: false, error: telemetryRes.error }, 400);
    }

    const checkpointRes = verifyArenaCheckpoint(token, {
      clearedArena,
      telemetry: telemetryRes.telemetry,
    });
    if (!checkpointRes.ok) {
      return jsonResponse({ ok: false, error: checkpointRes.error }, 422);
    }

    return jsonResponse(
      {
        ok: true,
        runToken: createRunToken(checkpointRes.nextPayload, sessionSecret),
        arenasCleared: checkpointRes.nextPayload.ac,
      },
      200,
    );
  }

  return jsonResponse({ ok: false, error: 'Acción no válida.' }, 400);
}
