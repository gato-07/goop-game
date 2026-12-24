import { afterEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_GAME_SETTINGS,
  SETTINGS_STORAGE_KEY,
  clampVolume,
  cycleTouchControlsMode,
  getTouchControlsModeLabel,
  loadGameSettings,
  saveGameSettings,
} from '../settings';

class MockStorage implements Storage {
  private readonly store = new Map<string, string>();
  public throwOnGet = false;
  public throwOnSet = false;

  get length(): number {
    return this.store.size;
  }

  clear(): void {
    this.store.clear();
  }

  getItem(key: string): string | null {
    if (this.throwOnGet) {
      throw new Error('getItem blocked');
    }
    return this.store.get(key) ?? null;
  }

  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }

  setItem(key: string, value: string): void {
    if (this.throwOnSet) {
      throw new Error('setItem blocked');
    }
    this.store.set(key, value);
  }
}

describe('settings store & helpers', () => {
  const originalWindowDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const originalLocalStorageDescriptor = Object.getOwnPropertyDescriptor(
    globalThis,
    'localStorage',
  );

  afterEach(() => {
    if (originalWindowDescriptor) {
      Object.defineProperty(globalThis, 'window', originalWindowDescriptor);
    } else {
      Reflect.deleteProperty(globalThis, 'window');
    }

    if (originalLocalStorageDescriptor) {
      Object.defineProperty(globalThis, 'localStorage', originalLocalStorageDescriptor);
    } else {
      Reflect.deleteProperty(globalThis, 'localStorage');
    }
  });

  function installMockStorage(storage: Storage): void {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      writable: true,
      value: storage,
    });
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      writable: true,
      value: { localStorage: storage },
    });
  }

  function removeStorage(): void {
    Reflect.deleteProperty(globalThis, 'window');
    Reflect.deleteProperty(globalThis, 'localStorage');
  }

  it('clamps finite volume values to [0, 1] rounded to 2 decimals and defaults non-finite to 1', () => {
    expect(clampVolume(-0.5)).toBe(0);
    expect(clampVolume(-0)).toBe(0);
    expect(clampVolume(0)).toBe(0);
    expect(clampVolume(0.124)).toBe(0.12);
    expect(clampVolume(0.126)).toBe(0.13);
    expect(clampVolume(0.75)).toBe(0.75);
    expect(clampVolume(1)).toBe(1);
    expect(clampVolume(1.8)).toBe(1);
    expect(clampVolume(Number.NaN)).toBe(1);
    expect(clampVolume(Number.POSITIVE_INFINITY)).toBe(1);
    expect(clampVolume(Number.NEGATIVE_INFINITY)).toBe(1);
  });

  it('cycles touchControlsMode forward and backward', () => {
    expect(cycleTouchControlsMode('auto')).toBe('on');
    expect(cycleTouchControlsMode('on', 1)).toBe('off');
    expect(cycleTouchControlsMode('off', 1)).toBe('auto');

    expect(cycleTouchControlsMode('auto', -1)).toBe('off');
    expect(cycleTouchControlsMode('off', -1)).toBe('on');
    expect(cycleTouchControlsMode('on', -1)).toBe('auto');
  });

  it('returns localized labels for all touchControlsMode values', () => {
    expect(getTouchControlsModeLabel('auto')).toBe('Auto (Solo táctil)');
    expect(getTouchControlsModeLabel('on')).toBe('Activados (PC y móvil)');
    expect(getTouchControlsModeLabel('off')).toBe('Desactivados');
  });

  it('falls back to defaults in Node / missing localStorage without throwing', () => {
    removeStorage();

    expect(loadGameSettings()).toEqual(DEFAULT_GAME_SETTINGS);
    expect(DEFAULT_GAME_SETTINGS.pcAutoAim).toBe(false);
    expect(() =>
      saveGameSettings({ volume: 0.4, touchControlsMode: 'on', pcAutoAim: true }),
    ).not.toThrow();
  });

  it('saves and loads validated settings including pcAutoAim with mocked localStorage', () => {
    const storage = new MockStorage();
    installMockStorage(storage);

    expect(loadGameSettings()).toEqual(DEFAULT_GAME_SETTINGS);

    saveGameSettings({ volume: 0.654, touchControlsMode: 'on', pcAutoAim: true });
    expect(storage.getItem(SETTINGS_STORAGE_KEY)).toBe(
      JSON.stringify({ volume: 0.65, touchControlsMode: 'on', pcAutoAim: true }),
    );
    expect(loadGameSettings()).toEqual({
      volume: 0.65,
      touchControlsMode: 'on',
      pcAutoAim: true,
    });

    saveGameSettings({ volume: 2.5, touchControlsMode: 'off', pcAutoAim: false });
    expect(loadGameSettings()).toEqual({
      volume: 1,
      touchControlsMode: 'off',
      pcAutoAim: false,
    });
  });

  it('remains backwards compatible with legacy JSON missing pcAutoAim', () => {
    const storage = new MockStorage();
    installMockStorage(storage);

    storage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ volume: 0.45, touchControlsMode: 'on' }),
    );
    expect(loadGameSettings()).toEqual({
      volume: 0.45,
      touchControlsMode: 'on',
      pcAutoAim: false,
    });
  });

  it('recovers gracefully from invalid JSON, invalid field types, and storage exceptions', () => {
    const storage = new MockStorage();
    installMockStorage(storage);

    storage.setItem(SETTINGS_STORAGE_KEY, '{not-valid-json');
    expect(loadGameSettings()).toEqual(DEFAULT_GAME_SETTINGS);

    storage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ volume: -3, touchControlsMode: 'invalid-mode', pcAutoAim: 'yes' }),
    );
    expect(loadGameSettings()).toEqual({
      volume: 0,
      touchControlsMode: 'auto',
      pcAutoAim: false,
    });

    storage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ volume: 'loud', touchControlsMode: 'off', pcAutoAim: true }),
    );
    expect(loadGameSettings()).toEqual({
      volume: 1,
      touchControlsMode: 'off',
      pcAutoAim: true,
    });

    storage.throwOnGet = true;
    expect(loadGameSettings()).toEqual(DEFAULT_GAME_SETTINGS);

    storage.throwOnSet = true;
    expect(() =>
      saveGameSettings({ volume: 0.3, touchControlsMode: 'on', pcAutoAim: true }),
    ).not.toThrow();
  });
});
