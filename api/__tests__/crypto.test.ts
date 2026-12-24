import { describe, expect, it } from 'vitest';
import {
  SESSION_COOKIE_NAME,
  buildClearSessionCookieHeader,
  buildSessionCookieHeader,
  createSessionToken,
  hashPassword,
  parseCookie,
  verifyPassword,
  verifySessionToken,
} from '../_lib/crypto.js';

describe('crypto helpers', () => {
  it('hashes and verifies passwords using salted scrypt', () => {
    const hashA = hashPassword('secreto123');
    const hashB = hashPassword('secreto123');
    expect(hashA.startsWith('scrypt$')).toBe(true);
    expect(hashA).not.toContain('secreto123');
    expect(hashA).not.toBe(hashB);
    expect(verifyPassword('secreto123', hashA)).toBe(true);
    expect(verifyPassword('otraClave', hashA)).toBe(false);
    expect(verifyPassword('secreto123', 'plain$bad')).toBe(false);
  });

  it('creates, verifies, and rejects tampered or expired HMAC session tokens', () => {
    const secret = 'test-session-secret-0123456789abcdef';
    const token = createSessionToken('Caski', 'caski', secret, 1000);
    const verified = verifySessionToken(token, secret, 1005);
    expect(verified).toEqual({
      u: 'Caski',
      k: 'caski',
      exp: 1000 + 60 * 60 * 24 * 30,
    });

    // Tampered token
    const [payload, sig] = token.split('.');
    const badSig = sig.slice(0, -1) + (sig.endsWith('A') ? 'B' : 'A');
    expect(verifySessionToken(`${payload}.${badSig}`, secret, 1005)).toBeNull();

    // Wrong secret
    expect(verifySessionToken(token, 'different-secret', 1005)).toBeNull();

    // Expired token
    expect(verifySessionToken(token, secret, 1000 + 60 * 60 * 24 * 31)).toBeNull();
  });

  it('builds and parses HttpOnly session cookies with conditional Secure flag', () => {
    const cookieHeader = buildSessionCookieHeader('tok.123', true);
    expect(cookieHeader).toContain(`${SESSION_COOKIE_NAME}=tok.123`);
    expect(cookieHeader).toContain('HttpOnly');
    expect(cookieHeader).toContain('SameSite=Lax');
    expect(cookieHeader).toContain('Secure');

    const localCookie = buildSessionCookieHeader('tok.123', false);
    expect(localCookie).not.toContain('Secure');

    const clearCookie = buildClearSessionCookieHeader(true);
    expect(clearCookie).toContain('Max-Age=0');
    expect(clearCookie).toContain('Secure');

    expect(parseCookie(`foo=bar; ${SESSION_COOKIE_NAME}=tok%2E123; x=1`, SESSION_COOKIE_NAME)).toBe(
      'tok.123',
    );
    expect(parseCookie('foo=bar', SESSION_COOKIE_NAME)).toBeNull();
  });
});
