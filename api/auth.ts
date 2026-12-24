import {
  SESSION_COOKIE_NAME,
  buildClearSessionCookieHeader,
  buildSessionCookieHeader,
  createSessionToken,
  hashPassword,
  isSecureRequest,
  parseCookie,
  verifyPassword,
  verifySessionToken,
} from './_lib/crypto.js';
import { isSameOriginPost, jsonResponse, parseJsonBody } from './_lib/http.js';
import { createSheetUser, fetchUserByKey } from './_lib/sheetsClient.js';
import { validatePassword, validateUsername } from './_lib/validation.js';

function getSessionSecret(): string | null {
  const val = process.env.SESSION_SECRET?.trim();
  return val || null;
}

function toPublicUser(user: {
  username: string;
  bestScore: number;
  bestArena: number;
  bestOutcome: string;
}) {
  return {
    username: user.username,
    bestScore: Number(user.bestScore) || 0,
    bestArena: Number(user.bestArena) || 1,
    bestOutcome: user.bestOutcome || 'none',
  };
}

export async function GET(request: Request): Promise<Response> {
  const sessionSecret = getSessionSecret();
  if (!sessionSecret) {
    return jsonResponse({ ok: false, error: 'Servidor no configurado.' }, 500);
  }

  const secure = isSecureRequest(request);
  const token = parseCookie(request.headers.get('cookie'), SESSION_COOKIE_NAME);
  if (!token) {
    return jsonResponse({ ok: true, authenticated: false, user: null }, 200);
  }

  const session = verifySessionToken(token, sessionSecret);
  if (!session) {
    return jsonResponse(
      { ok: true, authenticated: false, user: null },
      200,
      { 'Set-Cookie': buildClearSessionCookieHeader(secure) },
    );
  }

  try {
    const user = await fetchUserByKey(session.k);
    if (!user) {
      return jsonResponse(
        { ok: true, authenticated: false, user: null },
        200,
        { 'Set-Cookie': buildClearSessionCookieHeader(secure) },
      );
    }

    return jsonResponse({
      ok: true,
      authenticated: true,
      user: toPublicUser(user),
    });
  } catch {
    return jsonResponse({ ok: false, error: 'No se pudo verificar la sesión.' }, 502);
  }
}

export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginPost(request)) {
    return jsonResponse({ ok: false, error: 'Origen no permitido.' }, 403);
  }

  const sessionSecret = getSessionSecret();
  if (!sessionSecret) {
    return jsonResponse({ ok: false, error: 'Servidor no configurado.' }, 500);
  }

  const body = await parseJsonBody(request);
  if (!body) {
    return jsonResponse({ ok: false, error: 'Solicitud JSON inválida.' }, 400);
  }

  const secure = isSecureRequest(request);
  const action = body.action;

  if (action === 'logout') {
    return jsonResponse(
      { ok: true },
      200,
      { 'Set-Cookie': buildClearSessionCookieHeader(secure) },
    );
  }

  if (action !== 'register' && action !== 'login') {
    return jsonResponse({ ok: false, error: 'Acción no válida.' }, 400);
  }

  const userRes = validateUsername(body.username);
  if (!userRes.ok) {
    return jsonResponse({ ok: false, error: userRes.error }, 400);
  }

  const passRes = validatePassword(body.password);
  if (!passRes.ok) {
    return jsonResponse({ ok: false, error: passRes.error }, 400);
  }

  try {
    if (action === 'register') {
      const passwordHash = hashPassword(passRes.password);
      const created = await createSheetUser({
        username: userRes.username,
        usernameKey: userRes.usernameKey,
        passwordHash,
      });

      if (!created.ok) {
        if (created.error === 'username_taken') {
          return jsonResponse({ ok: false, error: 'Ese nombre de usuario ya está en uso.' }, 409);
        }
        return jsonResponse({ ok: false, error: 'No se pudo crear la cuenta.' }, 502);
      }

      const publicUser = toPublicUser(
        created.user ?? {
          username: userRes.username,
          bestScore: 0,
          bestArena: 1,
          bestOutcome: 'none',
        },
      );
      const token = createSessionToken(publicUser.username, userRes.usernameKey, sessionSecret);
      return jsonResponse(
        { ok: true, user: publicUser },
        201,
        { 'Set-Cookie': buildSessionCookieHeader(token, secure) },
      );
    }

    // Login
    const existing = await fetchUserByKey(userRes.usernameKey);
    if (!existing || !verifyPassword(passRes.password, existing.passwordHash)) {
      return jsonResponse({ ok: false, error: 'Usuario o contraseña incorrectos.' }, 401);
    }

    const publicUser = toPublicUser(existing);
    const token = createSessionToken(publicUser.username, existing.usernameKey, sessionSecret);
    return jsonResponse(
      { ok: true, user: publicUser },
      200,
      { 'Set-Cookie': buildSessionCookieHeader(token, secure) },
    );
  } catch {
    return jsonResponse({ ok: false, error: 'Error al comunicarse con el servidor de cuentas.' }, 502);
  }
}
