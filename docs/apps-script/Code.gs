/**
 * GOOP Leaderboard & Accounts — Google Apps Script Web App
 *
 * IMPORTANTE: No hardcodees ningún secreto ni ID de planilla en este archivo.
 * Configura las siguientes "Script Properties" (Configuración del proyecto -> Propiedades de la secuencia de comandos):
 *   - SPREADSHEET_ID: ID de tu única Google Sheet (el segmento entre /d/ y /edit en la URL).
 *   - SHARED_API_SECRET: Token aleatorio de 64 caracteres hex (debe coincidir con APPS_SCRIPT_SECRET en Vercel).
 *
 * Despliegue recomendado:
 *   Implementar -> Nueva implementación -> Tipo: Aplicación web
 *   - Ejecutar como: Yo
 *   - Quién tiene acceso: Cualquier persona
 *
 * Nota de seguridad:
 *   Este script solo acepta llamadas POST con `secret` en el body JSON.
 *   Nunca expone `passwordHash` ni `usernameKey` en la acción pública `list`.
 */

const SHEET_NAME = 'Users';
const HEADERS = [
  'username',
  'usernameKey',
  'passwordHash',
  'bestScore',
  'bestArena',
  'bestOutcome',
  'createdAt',
  'updatedAt',
];
const MAX_SCORE = 10000000;
const MAX_BODY_CHARS = 16384;
const RUN_ID_CACHE_TTL_SECONDS = 21600;
const RUN_ID_RE = /^[0-9a-fA-F]{16,64}$/;

function jsonOut(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON,
  );
}

function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function sanitizeSheetText(value) {
  const str = String(value || '');
  if (/^[=+\-@\t\r\n]/.test(str)) {
    return "'" + str;
  }
  return str;
}

function getUsersSheet() {
  const props = PropertiesService.getScriptProperties();
  const spreadsheetId = props.getProperty('SPREADSHEET_ID');
  if (!spreadsheetId) {
    throw new Error('missing_spreadsheet_id');
  }
  const ss = SpreadsheetApp.openById(spreadsheetId);
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
  } else if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function readAllRows(sheet) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  const values = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
  return values.map(function (row, idx) {
    return {
      rowNumber: idx + 2,
      username: String(row[0] || ''),
      usernameKey: String(row[1] || '').toLowerCase(),
      passwordHash: String(row[2] || ''),
      bestScore: Number(row[3]) || 0,
      bestArena: Number(row[4]) || 1,
      bestOutcome: String(row[5] || 'none'),
      createdAt: String(row[6] || ''),
      updatedAt: String(row[7] || ''),
    };
  });
}

function sortRanked(rows) {
  return rows
    .filter(function (r) {
      return r.bestScore > 0 && r.username.length > 0;
    })
    .sort(function (a, b) {
      if (b.bestScore !== a.bestScore) return b.bestScore - a.bestScore;
      const ta = a.updatedAt ? Date.parse(a.updatedAt) : Number.MAX_SAFE_INTEGER;
      const tb = b.updatedAt ? Date.parse(b.updatedAt) : Number.MAX_SAFE_INTEGER;
      return ta - tb;
    });
}

function computeRank(rows, usernameKey) {
  const ranked = sortRanked(rows);
  for (let i = 0; i < ranked.length; i++) {
    if (ranked[i].usernameKey === usernameKey) {
      return i + 1;
    }
  }
  return null;
}

function doGet() {
  return jsonOut({ ok: false, error: 'method_not_allowed' });
}

function doPost(e) {
  try {
    const props = PropertiesService.getScriptProperties();
    const expectedSecret = props.getProperty('SHARED_API_SECRET');
    const spreadsheetId = props.getProperty('SPREADSHEET_ID');
    if (!expectedSecret || !spreadsheetId) {
      return jsonOut({ ok: false, error: 'server_not_configured' });
    }

    if (!e || !e.postData || !e.postData.contents) {
      return jsonOut({ ok: false, error: 'invalid_payload' });
    }
    if (e.postData.contents.length > MAX_BODY_CHARS) {
      return jsonOut({ ok: false, error: 'payload_too_large' });
    }

    let body;
    try {
      body = JSON.parse(e.postData.contents);
    } catch (_err) {
      return jsonOut({ ok: false, error: 'invalid_json' });
    }

    if (!body || !timingSafeEqual(String(body.secret || ''), expectedSecret)) {
      return jsonOut({ ok: false, error: 'unauthorized' });
    }

    const action = String(body.action || '');
    const sheet = getUsersSheet();

    if (action === 'getUser') {
      const key = String(body.usernameKey || '').trim().toLowerCase();
      if (!key) return jsonOut({ ok: false, error: 'invalid_username' });
      const rows = readAllRows(sheet);
      const found = rows.find(function (r) {
        return r.usernameKey === key;
      });
      if (!found) {
        return jsonOut({ ok: true, user: null });
      }
      return jsonOut({
        ok: true,
        user: {
          username: found.username,
          usernameKey: found.usernameKey,
          passwordHash: found.passwordHash,
          bestScore: found.bestScore,
          bestArena: found.bestArena,
          bestOutcome: found.bestOutcome,
          createdAt: found.createdAt,
          updatedAt: found.updatedAt,
        },
      });
    }

    if (action === 'createUser') {
      const username = sanitizeSheetText(String(body.username || '').trim());
      const usernameKey = String(body.usernameKey || '').trim().toLowerCase();
      const passwordHash = String(body.passwordHash || '').trim();
      if (!username || !usernameKey || !passwordHash || passwordHash.indexOf('scrypt$') !== 0) {
        return jsonOut({ ok: false, error: 'invalid_payload' });
      }

      const lock = LockService.getScriptLock();
      lock.waitLock(10000);
      try {
        const rows = readAllRows(sheet);
        const duplicate = rows.some(function (r) {
          return r.usernameKey === usernameKey;
        });
        if (duplicate) {
          return jsonOut({ ok: false, error: 'username_taken' });
        }
        const nowIso = new Date().toISOString();
        const nextRow = Math.max(2, sheet.getLastRow() + 1);
        sheet.getRange(nextRow, 1, 1, 3).setNumberFormat('@');
        sheet
          .getRange(nextRow, 1, 1, HEADERS.length)
          .setValues([
            [username, sanitizeSheetText(usernameKey), passwordHash, 0, 1, 'none', nowIso, nowIso],
          ]);
        return jsonOut({
          ok: true,
          user: {
            username: username,
            bestScore: 0,
            bestArena: 1,
            bestOutcome: 'none',
          },
        });
      } finally {
        lock.releaseLock();
      }
    }

    if (action === 'submitBest') {
      const usernameKey = String(body.usernameKey || '').trim().toLowerCase();
      const validScore =
        typeof body.score === 'number' &&
        isFinite(body.score) &&
        Math.floor(body.score) === body.score;
      const validArena =
        typeof body.arena === 'number' &&
        isFinite(body.arena) &&
        Math.floor(body.arena) === body.arena;
      const score = validScore ? body.score : NaN;
      const arena = validArena ? body.arena : NaN;
      const outcome = body.outcome === 'victory' ? 'victory' : body.outcome === 'gameover' ? 'gameover' : '';
      if (
        !usernameKey ||
        !validScore ||
        score < 0 ||
        score > MAX_SCORE ||
        !validArena ||
        arena < 1 ||
        arena > 999 ||
        !outcome
      ) {
        return jsonOut({ ok: false, error: 'invalid_payload' });
      }
      let cleanRunId = '';
      if (body.runId !== undefined && body.runId !== null && body.runId !== '') {
        const trimmedRunId = String(body.runId).trim();
        if (!RUN_ID_RE.test(trimmedRunId)) {
          return jsonOut({ ok: false, error: 'invalid_run_id' });
        }
        cleanRunId = trimmedRunId.toLowerCase();
      }
      const cleanScore = Math.floor(score);
      const cleanArena = Math.floor(arena);

      const lock = LockService.getScriptLock();
      lock.waitLock(10000);
      try {
        const rows = readAllRows(sheet);
        const found = rows.find(function (r) {
          return r.usernameKey === usernameKey;
        });
        if (!found) {
          return jsonOut({ ok: false, error: 'user_not_found' });
        }

        if (cleanRunId) {
          const cache = CacheService.getScriptCache();
          const cacheKey = 'used_run_' + cleanRunId;
          if (cache.get(cacheKey)) {
            return jsonOut({ ok: false, error: 'run_already_submitted' });
          }
          cache.put(cacheKey, '1', RUN_ID_CACHE_TTL_SECONDS);
        }

        let updated = false;
        if (cleanScore > found.bestScore) {
          const nowIso = new Date().toISOString();
          found.bestScore = cleanScore;
          found.bestArena = cleanArena;
          found.bestOutcome = outcome;
          found.updatedAt = nowIso;
          sheet
            .getRange(found.rowNumber, 4, 1, 5)
            .setValues([[cleanScore, cleanArena, outcome, found.createdAt || nowIso, nowIso]]);
          updated = true;
        }

        const rank = computeRank(rows, usernameKey);
        return jsonOut({
          ok: true,
          updated: updated,
          bestScore: found.bestScore,
          bestArena: found.bestArena,
          bestOutcome: found.bestOutcome,
          rank: rank,
        });
      } finally {
        lock.releaseLock();
      }
    }

    if (action === 'list') {
      const rawLimit = Number(body.limit);
      const limit =
        body.limit !== undefined && body.limit !== null && body.limit !== '' && isFinite(rawLimit)
          ? Math.max(1, Math.min(50, Math.floor(rawLimit)))
          : 50;
      const rows = readAllRows(sheet);
      const ranked = sortRanked(rows).slice(0, limit);
      const entries = ranked.map(function (r, idx) {
        return {
          rank: idx + 1,
          username: r.username,
          bestScore: r.bestScore,
          bestArena: r.bestArena,
          bestOutcome: r.bestOutcome,
          updatedAt: r.updatedAt,
        };
      });
      return jsonOut({ ok: true, entries: entries });
    }

    return jsonOut({ ok: false, error: 'unknown_action' });
  } catch (_err) {
    return jsonOut({ ok: false, error: 'internal_error' });
  }
}
