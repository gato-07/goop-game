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
import { consumeRunId, releaseConsumedRunId, verifyRunToken } from './_lib/runToken.js';
import {
  validateTelemetry,
  verifyFinalScoreSubmission,
} from './_lib/scoreVerifier.js';
import { fetchLeaderboard, submitSheetBestScore } from './_lib/sheetsClient.js';
import { validateScorePayload } from './_lib/validation.js';

const SCORES_RATE_LIMIT = 15;
const SCORES_RATE_WINDOW_MS = 60_000;
const MAX_RUN_TOKEN_LENGTH = 2048;

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const rawLimit = Number(url.searchParams.get('limit') ?? '20');
  const limit = Number.isFinite(rawLimit)
    ? Math.max(1, Math.min(50, Math.floor(rawLimit)))
    : 20;

  try {
    const rawEntries = await fetchLeaderboard(limit);
    const entries = rawEntries.map((entry, idx) => ({
      rank: typeof entry.rank === 'number' && entry.rank > 0 ? entry.rank : idx + 1,
      username: String(entry.username ?? ''),
      bestScore: Number(entry.bestScore) || 0,
      bestArena: Number(entry.bestArena) || 1,
      bestOutcome: entry.bestOutcome === 'victory' ? 'victory' : 'gameover',
      updatedAt: String(entry.updatedAt ?? ''),
    }));

    return jsonResponse(
      { ok: true, entries },
      200,
      { 'Cache-Control': 'public, s-maxage=10, stale-while-revalidate=30' },
    );
  } catch {
    return jsonResponse({ ok: false, error: 'No se pudo cargar la tabla de puntajes.' }, 502);
  }
}

export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginPost(request)) {
    return jsonResponse({ ok: false, error: 'Origen no permitido.' }, 403);
  }

  const rate = checkRateLimit(
    'scores',
    getClientIp(request),
    SCORES_RATE_LIMIT,
    SCORES_RATE_WINDOW_MS,
  );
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

  const token = parseCookie(request.headers.get('cookie'), SESSION_COOKIE_NAME);
  const session = token ? verifySessionToken(token, sessionSecret) : null;
  if (!session) {
    return jsonResponse({ ok: false, error: 'Debes iniciar sesión para guardar tu puntaje.' }, 401);
  }

  const body = await parseJsonBody(request);
  if (!body) {
    return jsonResponse({ ok: false, error: 'Solicitud JSON inválida.' }, 400);
  }

  const valid = validateScorePayload(body);
  if (!valid.ok) {
    return jsonResponse({ ok: false, error: valid.error }, 400);
  }

  const telemetryRes = validateTelemetry(body.telemetry);
  if (!telemetryRes.ok) {
    return jsonResponse({ ok: false, error: telemetryRes.error }, 400);
  }

  const rawRunToken = body.runToken;
  if (
    typeof rawRunToken !== 'string' ||
    rawRunToken.length === 0 ||
    rawRunToken.length > MAX_RUN_TOKEN_LENGTH
  ) {
    return jsonResponse({ ok: false, error: 'Token de partida requerido.' }, 403);
  }

  const runToken = verifyRunToken(rawRunToken, sessionSecret);
  if (!runToken || runToken.k !== session.k) {
    return jsonResponse({ ok: false, error: 'Token de partida inválido.' }, 403);
  }

  const verified = verifyFinalScoreSubmission(runToken, {
    score: valid.score,
    arena: valid.arena,
    outcome: valid.outcome,
    telemetry: telemetryRes.telemetry,
  });
  if (!verified.ok) {
    return jsonResponse({ ok: false, error: verified.error }, 422);
  }

  if (!consumeRunId(runToken.rid)) {
    return jsonResponse({ ok: false, error: 'Esta partida ya fue registrada.' }, 409);
  }

  try {
    const result = await submitSheetBestScore({
      usernameKey: session.k,
      score: verified.verifiedScore,
      arena: valid.arena,
      outcome: valid.outcome,
      runId: runToken.rid,
    });

    if (!result.ok) {
      if (result.error === 'user_not_found') {
        return jsonResponse({ ok: false, error: 'Usuario no encontrado.' }, 404);
      }
      if (result.error === 'run_already_submitted') {
        return jsonResponse({ ok: false, error: 'Esta partida ya fue registrada.' }, 409);
      }
      releaseConsumedRunId(runToken.rid);
      return jsonResponse({ ok: false, error: 'No se pudo guardar el puntaje.' }, 502);
    }

    return jsonResponse({
      ok: true,
      updated: Boolean(result.updated),
      bestScore: Number(result.bestScore) || 0,
      bestArena: Number(result.bestArena) || 1,
      bestOutcome: result.bestOutcome === 'victory' ? 'victory' : result.bestOutcome === 'gameover' ? 'gameover' : 'none',
      rank: typeof result.rank === 'number' ? result.rank : null,
    });
  } catch {
    releaseConsumedRunId(runToken.rid);
    return jsonResponse({ ok: false, error: 'No se pudo guardar el puntaje.' }, 502);
  }
}
