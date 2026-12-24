export type TouchControlsMode = 'auto' | 'on' | 'off';

export interface GameSettings {
  volume: number;
  touchControlsMode: TouchControlsMode;
  pcAutoAim: boolean;
}

export const SETTINGS_STORAGE_KEY = 'goop.settings.v1';

export const DEFAULT_GAME_SETTINGS: Readonly<GameSettings> = {
  volume: 1,
  touchControlsMode: 'auto',
  pcAutoAim: false,
};

const TOUCH_CONTROLS_MODES: readonly TouchControlsMode[] = ['auto', 'on', 'off'];

function isTouchControlsMode(value: unknown): value is TouchControlsMode {
  return value === 'auto' || value === 'on' || value === 'off';
}

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore storage access errors (e.g. restricted browsing modes).
  }
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // Ignore storage access errors.
  }
  return null;
}

export function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 1;
  const clamped = Math.min(1, Math.max(0, value));
  const rounded = Math.round(clamped * 100) / 100;
  return rounded === 0 ? 0 : rounded;
}

export function cycleTouchControlsMode(
  current: TouchControlsMode,
  dir: 1 | -1 = 1,
): TouchControlsMode {
  const index = TOUCH_CONTROLS_MODES.indexOf(current);
  const safeIndex = index === -1 ? 0 : index;
  const nextIndex =
    (safeIndex + dir + TOUCH_CONTROLS_MODES.length) % TOUCH_CONTROLS_MODES.length;
  return TOUCH_CONTROLS_MODES[nextIndex] ?? 'auto';
}

export function getTouchControlsModeLabel(mode: TouchControlsMode): string {
  switch (mode) {
    case 'auto':
      return 'Auto (Solo táctil)';
    case 'on':
      return 'Activados (PC y móvil)';
    case 'off':
      return 'Desactivados';
  }
}

export function loadGameSettings(): GameSettings {
  const storage = getStorage();
  if (!storage) {
    return { ...DEFAULT_GAME_SETTINGS };
  }

  try {
    const raw = storage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_GAME_SETTINGS };
    }

    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { ...DEFAULT_GAME_SETTINGS };
    }

    const record = parsed as Record<string, unknown>;
    const volume =
      typeof record.volume === 'number'
        ? clampVolume(record.volume)
        : DEFAULT_GAME_SETTINGS.volume;
    const touchControlsMode = isTouchControlsMode(record.touchControlsMode)
      ? record.touchControlsMode
      : DEFAULT_GAME_SETTINGS.touchControlsMode;
    const pcAutoAim =
      typeof record.pcAutoAim === 'boolean'
        ? record.pcAutoAim
        : DEFAULT_GAME_SETTINGS.pcAutoAim;

    return { volume, touchControlsMode, pcAutoAim };
  } catch {
    return { ...DEFAULT_GAME_SETTINGS };
  }
}

export function saveGameSettings(settings: GameSettings): void {
  const storage = getStorage();
  if (!storage) return;

  const normalized: GameSettings = {
    volume: clampVolume(settings.volume),
    touchControlsMode: isTouchControlsMode(settings.touchControlsMode)
      ? settings.touchControlsMode
      : DEFAULT_GAME_SETTINGS.touchControlsMode,
    pcAutoAim:
      typeof settings.pcAutoAim === 'boolean'
        ? settings.pcAutoAim
        : DEFAULT_GAME_SETTINGS.pcAutoAim,
  };

  try {
    storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // Ignore storage write errors (e.g. quota exceeded or private mode).
  }
}
