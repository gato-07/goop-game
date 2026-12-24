import { describe, expect, it } from 'vitest';
import {
  MAX_VALID_ARENA,
  MAX_VALID_SCORE,
  normalizeUsernameKey,
  validatePassword,
  validateScorePayload,
  validateUsername,
} from '../_lib/validation.js';

describe('validation', () => {
  it('accepts valid usernames including Spanish accents, spaces, hyphens, and underscores', () => {
    const res = validateUsername('  Ángel_07-X  ');
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.username).toBe('Ángel_07-X');
      expect(res.usernameKey).toBe('ángel_07-x');
    }
    expect(normalizeUsernameKey('  Caski ')).toBe('caski');
  });

  it('rejects formula injection prefixes and invalid lengths or characters', () => {
    const badNames = [
      '',
      'ab',
      'a'.repeat(17),
      '=1+1',
      '+SUM(A1:A2)',
      '-A1',
      '@cmd',
      '\tadmin',
      'bad\rname',
      'bad\nname',
      'user$name',
      123,
    ];
    for (const candidate of badNames) {
      expect(validateUsername(candidate).ok).toBe(false);
    }
  });

  it('validates passwords for length and null bytes', () => {
    expect(validatePassword('1234').ok).toBe(true);
    expect(validatePassword('a'.repeat(64)).ok).toBe(true);
    expect(validatePassword('123').ok).toBe(false);
    expect(validatePassword('a'.repeat(65)).ok).toBe(false);
    expect(validatePassword('ab\0cd').ok).toBe(false);
    expect(validatePassword(null).ok).toBe(false);
  });

  it('validates score payload bounds, integer checks, and outcomes', () => {
    expect(MAX_VALID_ARENA).toBe(999);
    expect(validateScorePayload({ score: 0, arena: 1, outcome: 'gameover' }).ok).toBe(true);
    expect(validateScorePayload({ score: 4250, arena: 3, outcome: 'victory' }).ok).toBe(true);
    expect(validateScorePayload({ score: 9000, arena: 15, outcome: 'gameover' }).ok).toBe(true);
    expect(validateScorePayload({ score: 12000, arena: 999, outcome: 'gameover' }).ok).toBe(true);
    expect(validateScorePayload({ score: -1, arena: 1, outcome: 'gameover' }).ok).toBe(false);
    expect(validateScorePayload({ score: 12.5, arena: 1, outcome: 'gameover' }).ok).toBe(false);
    expect(validateScorePayload({ score: MAX_VALID_SCORE + 1, arena: 1, outcome: 'victory' }).ok).toBe(false);
    expect(validateScorePayload({ score: 100, arena: 0, outcome: 'gameover' }).ok).toBe(false);
    expect(validateScorePayload({ score: 100, arena: -1, outcome: 'gameover' }).ok).toBe(false);
    expect(validateScorePayload({ score: 100, arena: 1000, outcome: 'gameover' }).ok).toBe(false);
    expect(validateScorePayload({ score: 100, arena: 2, outcome: 'paused' }).ok).toBe(false);
    expect(validateScorePayload(null).ok).toBe(false);
  });
});
