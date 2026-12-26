import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  TouchControlsController,
  computeJoystickVector,
  isTouchCapableDevice,
  type TouchDisplayMode,
  type TouchInputSink,
} from '../touchControls';

type Listener = (event: unknown) => void;

class MockClassList {
  private readonly items = new Set<string>();

  public add(...tokens: string[]): void {
    for (const token of tokens) {
      this.items.add(token);
    }
  }

  public remove(...tokens: string[]): void {
    for (const token of tokens) {
      this.items.delete(token);
    }
  }

  public toggle(token: string, force?: boolean): boolean {
    if (force === undefined) {
      if (this.items.has(token)) {
        this.items.delete(token);
        return false;
      }
      this.items.add(token);
      return true;
    }
    if (force) {
      this.items.add(token);
    } else {
      this.items.delete(token);
    }
    return force;
  }

  public contains(token: string): boolean {
    return this.items.has(token);
  }
}

class MockEventTarget {
  private readonly listeners = new Map<string, Set<Listener>>();

  public addEventListener(type: string, listener: Listener): void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set<Listener>();
      this.listeners.set(type, set);
    }
    set.add(listener);
  }

  public removeEventListener(type: string, listener: Listener): void {
    this.listeners.get(type)?.delete(listener);
  }

  public dispatch(type: string, event: Record<string, unknown> = {}): void {
    const set = this.listeners.get(type);
    if (!set) return;
    for (const listener of [...set]) {
      listener(event);
    }
  }

  public listenerCount(type: string): number {
    return this.listeners.get(type)?.size ?? 0;
  }
}

class MockElement extends MockEventTarget {
  public readonly classList = new MockClassList();
  public readonly attributes = new Map<string, string>();
  public readonly dataset: Record<string, string | undefined> = {};
  public readonly style: { transform: string } = { transform: '' };
  public textContent = '';
  public rect = { left: 0, top: 0, width: 100, height: 100 };

  public setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }

  public removeAttribute(name: string): void {
    this.attributes.delete(name);
  }

  public getAttribute(name: string): string | undefined {
    return this.attributes.get(name);
  }

  public getBoundingClientRect(): { left: number; top: number; width: number; height: number } {
    return this.rect;
  }

  public setPointerCapture(): void {
    throw new Error('Synthetic capture unavailable');
  }

  public releasePointerCapture(): void {
    throw new Error('Synthetic release unavailable');
  }
}

interface MockDomEnv {
  windowTarget: MockEventTarget & {
    PointerEvent: new () => object;
    matchMedia: (query: string) => { matches: boolean };
  };
  documentTarget: MockEventTarget & {
    hidden: boolean;
    body: { classList: MockClassList };
    getElementById: (id: string) => MockElement | null;
  };
  elements: Record<string, MockElement>;
}

function createMockDom(
  options: { coarsePointer?: boolean; hoverNone?: boolean; maxTouchPoints?: number } = {},
): MockDomEnv {
  const ids = [
    'touch-controls',
    'touch-joystick',
    'touch-joystick-knob',
    'touch-weapon-label',
    'touch-special-label',
    'touch-special-cd',
    'touch-btn-attack',
    'touch-btn-special',
    'touch-btn-ultimate',
    'touch-btn-shoot',
    'touch-btn-dash',
    'touch-btn-weapon',
    'touch-btn-pause',
    'touch-btn-mute',
  ];

  const elements: Record<string, MockElement> = {};
  for (const id of ids) {
    elements[id] = new MockElement();
  }
  elements['touch-controls'].classList.add('hidden');
  elements['touch-controls'].setAttribute('aria-hidden', 'true');
  elements['touch-btn-ultimate'].classList.add('hidden');
  elements['touch-btn-ultimate'].setAttribute('aria-hidden', 'true');
  elements['touch-joystick'].rect = { left: 0, top: 0, width: 100, height: 100 };

  class FakePointerEvent {}
  const windowTarget = Object.assign(new MockEventTarget(), {
    PointerEvent: FakePointerEvent,
    matchMedia: (query: string) => ({
      matches:
        query === '(pointer: coarse)'
          ? Boolean(options.coarsePointer)
          : query === '(hover: none)'
            ? Boolean(options.hoverNone ?? options.coarsePointer)
            : false,
    }),
  });

  const documentTarget = Object.assign(new MockEventTarget(), {
    hidden: false,
    body: { classList: new MockClassList() },
    getElementById: (id: string) => elements[id] ?? null,
  });

  vi.stubGlobal('window', windowTarget);
  vi.stubGlobal('document', documentTarget);
  vi.stubGlobal('navigator', { maxTouchPoints: options.maxTouchPoints ?? 0 });

  return { windowTarget, documentTarget, elements };
}

function createSink(): TouchInputSink & {
  setTouchMode: ReturnType<typeof vi.fn>;
  setVirtualMove: ReturnType<typeof vi.fn>;
  pressVirtualAction: ReturnType<typeof vi.fn>;
  setVirtualActionHeld: ReturnType<typeof vi.fn>;
  onFirstGesture: ReturnType<typeof vi.fn>;
} {
  return {
    setTouchMode: vi.fn(),
    setVirtualMove: vi.fn(),
    pressVirtualAction: vi.fn(),
    setVirtualActionHeld: vi.fn(),
    onFirstGesture: vi.fn(),
  };
}

describe('computeJoystickVector', () => {
  it('returns zeros at center', () => {
    expect(computeJoystickVector(0, 0, 50)).toEqual({
      x: 0,
      y: 0,
      clampedDx: 0,
      clampedDy: 0,
    });
  });

  it('returns zeros inside deadzone', () => {
    expect(computeJoystickVector(2, 2, 50, 0.08)).toEqual({
      x: 0,
      y: 0,
      clampedDx: 0,
      clampedDy: 0,
    });
    expect(computeJoystickVector(9, 0, 100, 0.1)).toEqual({
      x: 0,
      y: 0,
      clampedDx: 0,
      clampedDy: 0,
    });
  });

  it('preserves exact tilt within maxRadius', () => {
    const horizontal = computeJoystickVector(25, 0, 50);
    expect(horizontal).toEqual({
      x: 0.5,
      y: 0,
      clampedDx: 25,
      clampedDy: 0,
    });

    const diagonal = computeJoystickVector(30, 40, 50);
    expect(diagonal.x).toBeCloseTo(0.6);
    expect(diagonal.y).toBeCloseTo(0.8);
    expect(diagonal.clampedDx).toBeCloseTo(30);
    expect(diagonal.clampedDy).toBeCloseTo(40);
  });

  it('clamps displacement beyond maxRadius while preserving angle', () => {
    const right = computeJoystickVector(120, 0, 50);
    expect(right).toEqual({
      x: 1,
      y: 0,
      clampedDx: 50,
      clampedDy: 0,
    });

    const diag = computeJoystickVector(60, 80, 50);
    expect(diag.x).toBeCloseTo(0.6);
    expect(diag.y).toBeCloseTo(0.8);
    expect(diag.clampedDx).toBeCloseTo(30);
    expect(diag.clampedDy).toBeCloseTo(40);
  });

  it('returns zeros for zero, negative, or non-finite maxRadius and inputs', () => {
    expect(computeJoystickVector(20, 10, 0)).toEqual({ x: 0, y: 0, clampedDx: 0, clampedDy: 0 });
    expect(computeJoystickVector(20, 10, -25)).toEqual({ x: 0, y: 0, clampedDx: 0, clampedDy: 0 });
    expect(computeJoystickVector(20, 10, Number.NaN)).toEqual({
      x: 0,
      y: 0,
      clampedDx: 0,
      clampedDy: 0,
    });
    expect(computeJoystickVector(20, 10, Number.POSITIVE_INFINITY)).toEqual({
      x: 0,
      y: 0,
      clampedDx: 0,
      clampedDy: 0,
    });
    expect(computeJoystickVector(Number.NaN, 10, 50)).toEqual({
      x: 0,
      y: 0,
      clampedDx: 0,
      clampedDy: 0,
    });
  });
});

describe('isTouchCapableDevice', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns false safely in Node when window is undefined', () => {
    expect(typeof window).toBe('undefined');
    expect(isTouchCapableDevice()).toBe(false);
  });

  it('detects touch via maxTouchPoints, ontouchstart, or coarse pointer media query', () => {
    vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
    vi.stubGlobal('navigator', { maxTouchPoints: 0 });
    expect(isTouchCapableDevice()).toBe(false);

    vi.stubGlobal('navigator', { maxTouchPoints: 5 });
    expect(isTouchCapableDevice()).toBe(true);

    vi.stubGlobal('navigator', { maxTouchPoints: 0 });
    vi.stubGlobal('window', { ontouchstart: null, matchMedia: () => ({ matches: false }) });
    expect(isTouchCapableDevice()).toBe(true);

    vi.stubGlobal('window', {
      matchMedia: (q: string) => ({ matches: q === '(pointer: coarse)' }),
    });
    expect(isTouchCapableDevice()).toBe(true);
  });
});

describe('TouchControlsController', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('is a safe no-op in Node when document/window are absent', () => {
    const controller = new TouchControlsController();
    const sink = createSink();

    expect(() => controller.attach(sink)).not.toThrow();
    expect(controller.isMobileActive()).toBe(false);
    expect(() =>
      controller.syncHudState({
        visible: true,
        weapon: 'blade',
        muted: false,
        specialReady: true,
        specialCooldownSec: 0,
        dashReady: true,
        canShoot: true,
      }),
    ).not.toThrow();
    expect(controller.getDisplayMode()).toBe('auto');
    expect(() => controller.setDisplayMode('on')).not.toThrow();
    expect(controller.getDisplayMode()).toBe('on');
    expect(() => controller.setDisplayMode('off')).not.toThrow();
    expect(controller.getDisplayMode()).toBe('off');
    expect(() => controller.setDisplayMode('auto')).not.toThrow();
    expect(controller.isMobileActive()).toBe(false);
    expect(() => controller.detach()).not.toThrow();
    expect(sink.setTouchMode).not.toHaveBeenCalled();
  });

  it('syncs HUD labels/states, supports multi-touch hold-to-charge, and resets cleanly when hidden', () => {
    const dom = createMockDom({ maxTouchPoints: 5, coarsePointer: true, hoverNone: true });
    const controller = new TouchControlsController();
    const sink = createSink();

    controller.attach(sink);
    expect(controller.isMobileActive()).toBe(true);
    expect(dom.documentTarget.body.classList.contains('mobile-view')).toBe(true);
    expect(sink.setTouchMode).toHaveBeenCalledWith(true);

    controller.syncHudState({
      visible: true,
      weapon: 'blade',
      muted: false,
      specialReady: true,
      specialCooldownSec: 0,
      dashReady: true,
      canShoot: true,
    });

    const root = dom.elements['touch-controls'];
    expect(root.classList.contains('hidden')).toBe(false);
    expect(root.getAttribute('aria-hidden')).toBe('false');
    expect(dom.elements['touch-weapon-label'].textContent).toBe('ESPADA');
    expect(dom.elements['touch-special-label'].textContent).toBe('✦');
    expect(dom.elements['touch-btn-special'].getAttribute('aria-label')).toBe(
      'Ataque cargado ABANICO',
    );
    expect(dom.elements['touch-btn-shoot'].getAttribute('aria-label')).toBe(
      'Disparar Goop (Mantener: Magia Elemental)',
    );
    expect(dom.elements['touch-special-cd'].textContent).toBe('');
    expect(dom.elements['touch-btn-special'].classList.contains('on-cooldown')).toBe(false);
    expect(dom.elements['touch-btn-dash'].classList.contains('on-cooldown')).toBe(false);
    expect(dom.elements['touch-btn-shoot'].classList.contains('no-energy')).toBe(false);
    expect(dom.elements['touch-btn-mute'].textContent).toBe('SFX');
    expect(dom.elements['touch-btn-mute'].classList.contains('muted')).toBe(false);

    controller.syncHudState({
      visible: true,
      weapon: 'whip',
      muted: true,
      specialReady: false,
      specialCooldownSec: 2.4,
      dashReady: false,
      canShoot: false,
    });

    expect(dom.elements['touch-weapon-label'].textContent).toBe('LÁTIGO');
    expect(dom.elements['touch-special-label'].textContent).toBe('✦');
    expect(dom.elements['touch-btn-special'].getAttribute('aria-label')).toBe(
      'Ataque cargado RÁFAGA',
    );
    expect(dom.elements['touch-special-cd'].textContent).toBe('2.4s');
    expect(dom.elements['touch-btn-special'].classList.contains('on-cooldown')).toBe(true);
    expect(dom.elements['touch-btn-dash'].classList.contains('on-cooldown')).toBe(true);
    expect(dom.elements['touch-btn-shoot'].classList.contains('no-energy')).toBe(true);
    expect(dom.elements['touch-btn-mute'].textContent).toBe('MUTE');
    expect(dom.elements['touch-btn-mute'].classList.contains('muted')).toBe(true);
    expect(dom.elements['touch-btn-mute'].getAttribute('aria-pressed')).toBe('true');

    // Multi-touch: hold joystick (pointerId 1), melee (pointerId 2), shoot (pointerId 3)
    const preventJoystick = vi.fn();
    dom.elements['touch-joystick'].dispatch('pointerdown', {
      pointerId: 1,
      pointerType: 'touch',
      clientX: 90, // rect center 50, maxRadius 40 => dx = +40 => x = 1
      clientY: 50,
      cancelable: true,
      preventDefault: preventJoystick,
    });
    expect(preventJoystick).toHaveBeenCalledTimes(1);
    expect(dom.elements['touch-joystick'].classList.contains('pressed')).toBe(true);
    expect(dom.elements['touch-joystick-knob'].style.transform).toBe('translate3d(40px, 0px, 0px)');
    expect(sink.setVirtualMove).toHaveBeenLastCalledWith(1, 0);

    dom.elements['touch-btn-attack'].dispatch('pointerdown', {
      pointerId: 2,
      pointerType: 'touch',
      cancelable: true,
      preventDefault: vi.fn(),
    });
    dom.elements['touch-btn-shoot'].dispatch('pointerdown', {
      pointerId: 3,
      pointerType: 'touch',
      cancelable: true,
      preventDefault: vi.fn(),
    });

    expect(dom.elements['touch-btn-attack'].classList.contains('pressed')).toBe(true);
    expect(dom.elements['touch-btn-shoot'].classList.contains('pressed')).toBe(true);
    expect(sink.pressVirtualAction).toHaveBeenNthCalledWith(1, 'melee');
    expect(sink.pressVirtualAction).toHaveBeenNthCalledWith(2, 'shoot');
    expect(sink.setVirtualActionHeld).toHaveBeenCalledWith('melee', true);
    expect(sink.setVirtualActionHeld).toHaveBeenCalledWith('shoot', true);

    // Holding attack charges weapon special and holding shoot charges elemental magic (no auto-repeat)
    vi.advanceTimersByTime(150);
    expect(
      sink.pressVirtualAction.mock.calls.filter(([action]) => action === 'melee'),
    ).toHaveLength(1);
    expect(
      sink.pressVirtualAction.mock.calls.filter(([action]) => action === 'shoot'),
    ).toHaveLength(1);

    vi.advanceTimersByTime(500);
    expect(
      sink.pressVirtualAction.mock.calls.filter(([action]) => action === 'melee'),
    ).toHaveLength(1);
    expect(
      sink.pressVirtualAction.mock.calls.filter(([action]) => action === 'shoot'),
    ).toHaveLength(1);

    // Hide controls -> clears repeat intervals, releases held actions, resets joystick knob/move and .pressed
    sink.pressVirtualAction.mockClear();
    sink.setVirtualActionHeld.mockClear();
    sink.setVirtualMove.mockClear();

    controller.syncHudState({
      visible: false,
      weapon: 'whip',
      muted: true,
      specialReady: false,
      specialCooldownSec: 1.8,
      dashReady: false,
      canShoot: false,
    });

    expect(root.classList.contains('hidden')).toBe(true);
    expect(root.getAttribute('aria-hidden')).toBe('true');
    expect(dom.elements['touch-joystick'].classList.contains('pressed')).toBe(false);
    expect(dom.elements['touch-joystick-knob'].style.transform).toBe('translate3d(0px, 0px, 0px)');
    expect(dom.elements['touch-btn-attack'].classList.contains('pressed')).toBe(false);
    expect(dom.elements['touch-btn-shoot'].classList.contains('pressed')).toBe(false);
    expect(sink.setVirtualMove).toHaveBeenCalledWith(0, 0);
    expect(sink.setVirtualActionHeld).toHaveBeenCalledWith('melee', false);
    expect(sink.setVirtualActionHeld).toHaveBeenCalledWith('shoot', false);

    vi.advanceTimersByTime(1000);
    expect(sink.pressVirtualAction).not.toHaveBeenCalled();

    // Detach cleans up listeners and body class
    controller.detach();
    expect(controller.isMobileActive()).toBe(false);
    expect(dom.documentTarget.body.classList.contains('mobile-view')).toBe(false);
    expect(dom.windowTarget.listenerCount('touchstart')).toBe(0);
    expect(dom.windowTarget.listenerCount('pointerup')).toBe(0);
    expect(dom.windowTarget.listenerCount('blur')).toBe(0);
    expect(dom.documentTarget.listenerCount('visibilitychange')).toBe(0);
  });

  it('enables mobile mode dynamically on first touchstart for hybrid devices', () => {
    const dom = createMockDom({ maxTouchPoints: 0, coarsePointer: false });
    const controller = new TouchControlsController();
    const sink = createSink();

    controller.attach(sink);
    expect(controller.isMobileActive()).toBe(false);

    controller.syncHudState({
      visible: true,
      weapon: 'blade',
      muted: false,
      specialReady: true,
      specialCooldownSec: 0,
      dashReady: true,
      canShoot: true,
    });

    expect(dom.elements['touch-controls'].classList.contains('hidden')).toBe(true);

    dom.windowTarget.dispatch('touchstart');
    expect(controller.isMobileActive()).toBe(true);
    expect(dom.documentTarget.body.classList.contains('mobile-view')).toBe(true);
    expect(dom.elements['touch-controls'].classList.contains('hidden')).toBe(false);
    expect(sink.setTouchMode).toHaveBeenCalledWith(true);
    expect(sink.onFirstGesture).toHaveBeenCalledTimes(1);

    dom.windowTarget.dispatch('touchstart');
    expect(sink.onFirstGesture).toHaveBeenCalledTimes(1);

    controller.detach();
  });

  it('defaults to auto mode: hidden on non-touch PC, visible on touch-capable device', () => {
    const hudState = {
      visible: true,
      weapon: 'blade' as const,
      muted: false,
      specialReady: true,
      specialCooldownSec: 0,
      dashReady: true,
      canShoot: true,
    };

    const pcDom = createMockDom({ maxTouchPoints: 0, coarsePointer: false });
    const pcController = new TouchControlsController();
    const pcSink = createSink();
    expect(pcController.getDisplayMode()).toBe<TouchDisplayMode>('auto');
    pcController.attach(pcSink);
    pcController.syncHudState(hudState);
    expect(pcController.isMobileActive()).toBe(false);
    expect(pcDom.documentTarget.body.classList.contains('mobile-view')).toBe(false);
    expect(pcDom.elements['touch-controls'].classList.contains('hidden')).toBe(true);
    pcController.detach();

    const touchDom = createMockDom({ maxTouchPoints: 5, coarsePointer: true });
    const touchController = new TouchControlsController();
    const touchSink = createSink();
    expect(touchController.getDisplayMode()).toBe<TouchDisplayMode>('auto');
    touchController.attach(touchSink);
    touchController.syncHudState(hudState);
    expect(touchController.isMobileActive()).toBe(true);
    expect(touchDom.documentTarget.body.classList.contains('mobile-view')).toBe(true);
    expect(touchDom.elements['touch-controls'].classList.contains('hidden')).toBe(false);
    touchController.detach();
  });

  it('supports setDisplayMode("on") on non-touch PC without forcing setTouchMode(true) until touch', () => {
    const dom = createMockDom({ maxTouchPoints: 0, coarsePointer: false });
    const controller = new TouchControlsController();
    const sink = createSink();

    controller.attach(sink);
    controller.syncHudState({
      visible: true,
      weapon: 'blade',
      muted: false,
      specialReady: true,
      specialCooldownSec: 0,
      dashReady: true,
      canShoot: true,
    });

    expect(controller.isMobileActive()).toBe(false);
    expect(dom.elements['touch-controls'].classList.contains('hidden')).toBe(true);

    controller.setDisplayMode('on');
    expect(controller.getDisplayMode()).toBe('on');
    expect(controller.isMobileActive()).toBe(true);
    expect(dom.documentTarget.body.classList.contains('mobile-view')).toBe(true);
    expect(dom.elements['touch-controls'].classList.contains('hidden')).toBe(false);
    expect(dom.elements['touch-controls'].getAttribute('aria-hidden')).toBe('false');
    expect(sink.setTouchMode).not.toHaveBeenCalled();

    // Mouse pointer clicks/drags drive virtual joystick & buttons without enabling touch mode
    dom.elements['touch-joystick'].dispatch('pointerdown', {
      pointerId: 10,
      pointerType: 'mouse',
      clientX: 90,
      clientY: 50,
      cancelable: true,
      preventDefault: vi.fn(),
    });
    expect(sink.setVirtualMove).toHaveBeenLastCalledWith(1, 0);
    expect(sink.setTouchMode).not.toHaveBeenCalled();

    dom.elements['touch-btn-attack'].dispatch('pointerdown', {
      pointerId: 11,
      pointerType: 'mouse',
      cancelable: true,
      preventDefault: vi.fn(),
    });
    expect(sink.pressVirtualAction).toHaveBeenCalledWith('melee');
    expect(sink.setTouchMode).not.toHaveBeenCalled();

    // Switching back to 'auto' on non-touch PC hides controls and resets active inputs
    sink.pressVirtualAction.mockClear();
    sink.setVirtualMove.mockClear();
    controller.setDisplayMode('auto');
    expect(controller.getDisplayMode()).toBe('auto');
    expect(controller.isMobileActive()).toBe(false);
    expect(dom.documentTarget.body.classList.contains('mobile-view')).toBe(false);
    expect(dom.elements['touch-controls'].classList.contains('hidden')).toBe(true);
    expect(sink.setVirtualMove).toHaveBeenCalledWith(0, 0);

    vi.advanceTimersByTime(500);
    expect(sink.pressVirtualAction).not.toHaveBeenCalled();

    controller.detach();
  });

  it('supports setDisplayMode("off") on touch devices: hides controls, clears repeats, resets joystick, and restores on "auto"', () => {
    const dom = createMockDom({ maxTouchPoints: 5, coarsePointer: true });
    const controller = new TouchControlsController();
    const sink = createSink();

    controller.attach(sink);
    controller.syncHudState({
      visible: true,
      weapon: 'whip',
      muted: false,
      specialReady: true,
      specialCooldownSec: 0,
      dashReady: true,
      canShoot: true,
    });

    expect(controller.isMobileActive()).toBe(true);
    expect(dom.elements['touch-controls'].classList.contains('hidden')).toBe(false);

    // Hold joystick and melee button
    dom.elements['touch-joystick'].dispatch('pointerdown', {
      pointerId: 1,
      pointerType: 'touch',
      clientX: 90,
      clientY: 50,
      cancelable: true,
      preventDefault: vi.fn(),
    });
    dom.elements['touch-btn-attack'].dispatch('pointerdown', {
      pointerId: 2,
      pointerType: 'touch',
      cancelable: true,
      preventDefault: vi.fn(),
    });
    expect(dom.elements['touch-joystick-knob'].style.transform).toBe('translate3d(40px, 0px, 0px)');
    expect(sink.setVirtualMove).toHaveBeenLastCalledWith(1, 0);

    sink.pressVirtualAction.mockClear();
    sink.setVirtualMove.mockClear();

    // Turn off touch controls (portrait mobile-view class stays on to reserve deck height)
    controller.setDisplayMode('off');
    expect(controller.getDisplayMode()).toBe('off');
    expect(controller.isMobileActive()).toBe(false);
    expect(dom.documentTarget.body.classList.contains('mobile-view')).toBe(true);
    expect(dom.elements['touch-controls'].classList.contains('hidden')).toBe(true);
    expect(dom.elements['touch-controls'].getAttribute('aria-hidden')).toBe('true');
    expect(dom.elements['touch-joystick'].classList.contains('pressed')).toBe(false);
    expect(dom.elements['touch-joystick-knob'].style.transform).toBe('translate3d(0px, 0px, 0px)');
    expect(dom.elements['touch-btn-attack'].classList.contains('pressed')).toBe(false);
    expect(sink.setVirtualMove).toHaveBeenCalledWith(0, 0);

    vi.advanceTimersByTime(1000);
    expect(sink.pressVirtualAction).not.toHaveBeenCalled();

    // Dynamic touchstart while 'off' must NOT re-enable controls
    dom.windowTarget.dispatch('touchstart');
    expect(controller.isMobileActive()).toBe(false);
    expect(dom.elements['touch-controls'].classList.contains('hidden')).toBe(true);

    // Switching back to 'auto' restores visibility immediately on touch-capable device
    controller.setDisplayMode('auto');
    expect(controller.getDisplayMode()).toBe('auto');
    expect(controller.isMobileActive()).toBe(true);
    expect(dom.documentTarget.body.classList.contains('mobile-view')).toBe(true);
    expect(dom.elements['touch-controls'].classList.contains('hidden')).toBe(false);

    controller.detach();
  });

  it('records touchDetected and fires onFirstGesture while mode is "off", activating immediately when switched to "auto"', () => {
    const dom = createMockDom({ maxTouchPoints: 0, coarsePointer: false });
    const controller = new TouchControlsController();
    const sink = createSink();

    controller.setDisplayMode('off');
    controller.attach(sink);
    controller.syncHudState({
      visible: true,
      weapon: 'blade',
      muted: false,
      specialReady: true,
      specialCooldownSec: 0,
      dashReady: true,
      canShoot: true,
    });

    expect(controller.isMobileActive()).toBe(false);
    dom.windowTarget.dispatch('touchstart');
    expect(controller.isMobileActive()).toBe(false);
    expect(dom.elements['touch-controls'].classList.contains('hidden')).toBe(true);
    expect(sink.onFirstGesture).toHaveBeenCalledTimes(1);
    expect(sink.setTouchMode).not.toHaveBeenCalled();

    // Second touchstart does not duplicate onFirstGesture
    dom.windowTarget.dispatch('touchstart');
    expect(sink.onFirstGesture).toHaveBeenCalledTimes(1);

    // Switching back to 'auto' activates immediately because touch was detected
    controller.setDisplayMode('auto');
    expect(controller.isMobileActive()).toBe(true);
    expect(dom.documentTarget.body.classList.contains('mobile-view')).toBe(true);
    expect(dom.elements['touch-controls'].classList.contains('hidden')).toBe(false);
    expect(sink.setTouchMode).toHaveBeenCalledWith(true);

    controller.detach();
  });

  it('tracks melee hold-to-charge via setVirtualActionHeld on press, release, blur, and hide', () => {
    const dom = createMockDom({ maxTouchPoints: 5 });
    const controller = new TouchControlsController();
    const sink = createSink();

    controller.attach(sink);
    controller.syncHudState({
      visible: true,
      weapon: 'blade',
      muted: false,
      specialReady: true,
      specialCooldownSec: 0,
      dashReady: true,
      canShoot: true,
      weaponChargeRatio: 0,
    });

    expect(dom.elements['touch-btn-attack'].classList.contains('charging')).toBe(false);

    // Press attack -> immediate melee press + held true
    dom.elements['touch-btn-attack'].dispatch('pointerdown', {
      pointerId: 7,
      pointerType: 'touch',
      cancelable: true,
      preventDefault: vi.fn(),
    });
    expect(sink.pressVirtualAction).toHaveBeenCalledWith('melee');
    expect(sink.setVirtualActionHeld).toHaveBeenCalledWith('melee', true);

    // Charge ratio > 0.08 adds .charging class; <= 0.08 removes it
    controller.syncHudState({
      visible: true,
      weapon: 'blade',
      muted: false,
      specialReady: true,
      specialCooldownSec: 0,
      dashReady: true,
      canShoot: true,
      weaponChargeRatio: 0.42,
    });
    expect(dom.elements['touch-btn-attack'].classList.contains('charging')).toBe(true);

    // Release pointer -> held false
    dom.windowTarget.dispatch('pointerup', { pointerId: 7 });
    expect(sink.setVirtualActionHeld).toHaveBeenCalledWith('melee', false);

    // Charge drops back to 0 -> .charging removed
    controller.syncHudState({
      visible: true,
      weapon: 'blade',
      muted: false,
      specialReady: true,
      specialCooldownSec: 0,
      dashReady: true,
      canShoot: true,
      weaponChargeRatio: 0.05,
    });
    expect(dom.elements['touch-btn-attack'].classList.contains('charging')).toBe(false);

    // Press again and trigger window blur -> held false
    sink.setVirtualActionHeld.mockClear();
    dom.elements['touch-btn-attack'].dispatch('pointerdown', {
      pointerId: 8,
      pointerType: 'touch',
      cancelable: true,
      preventDefault: vi.fn(),
    });
    expect(sink.setVirtualActionHeld).toHaveBeenCalledWith('melee', true);

    dom.windowTarget.dispatch('blur');
    expect(sink.setVirtualActionHeld).toHaveBeenCalledWith('melee', false);

    // Press again and hide HUD -> held false + .charging cleared
    sink.setVirtualActionHeld.mockClear();
    dom.elements['touch-btn-attack'].dispatch('pointerdown', {
      pointerId: 9,
      pointerType: 'touch',
      cancelable: true,
      preventDefault: vi.fn(),
    });
    controller.syncHudState({
      visible: false,
      weapon: 'blade',
      muted: false,
      specialReady: true,
      specialCooldownSec: 0,
      dashReady: true,
      canShoot: true,
      weaponChargeRatio: 0.9,
    });
    expect(sink.setVirtualActionHeld).toHaveBeenCalledWith('melee', false);
    expect(dom.elements['touch-btn-attack'].classList.contains('charging')).toBe(false);

    controller.detach();
  });

  it('updates elemental magic button label, data-element attribute, and magic cooldown state', () => {
    const dom = createMockDom({ maxTouchPoints: 5 });
    const controller = new TouchControlsController();
    const sink = createSink();

    controller.attach(sink);

    const cases: Array<{ element: 'acid' | 'magma' | 'cryo' | 'voltaic'; label: string }> = [
      { element: 'acid', label: 'ÁCIDO' },
      { element: 'magma', label: 'MAGMA' },
      { element: 'cryo', label: 'CRIO' },
      { element: 'voltaic', label: 'RAYO' },
    ];

    for (const { element, label } of cases) {
      controller.syncHudState({
        visible: true,
        weapon: 'blade',
        muted: false,
        specialReady: false,
        specialCooldownSec: 5.0,
        dashReady: true,
        canShoot: true,
        magicElement: element,
        magicReady: true,
        magicCooldownSec: 0,
      });

      expect(dom.elements['touch-special-label'].textContent).toBe('✦');
      expect(dom.elements['touch-special-label'].classList.contains('touch-symbol')).toBe(true);
      expect(dom.elements['touch-btn-special'].getAttribute('aria-label')).toBe(
        `Magia elemental ${label}`,
      );
      expect(dom.elements['touch-btn-special'].dataset.element).toBe(element);
      expect(dom.elements['touch-btn-special'].getAttribute('data-element')).toBe(element);
      expect(dom.elements['touch-btn-special'].classList.contains('on-cooldown')).toBe(false);
      expect(dom.elements['touch-special-cd'].textContent).toBe('');
    }

    // Cooldown driven by magicReady / magicCooldownSec when provided
    controller.syncHudState({
      visible: true,
      weapon: 'blade',
      muted: false,
      specialReady: true,
      specialCooldownSec: 0,
      dashReady: true,
      canShoot: true,
      magicElement: 'cryo',
      magicReady: false,
      magicCooldownSec: 3.7,
    });
    expect(dom.elements['touch-special-label'].textContent).toBe('✦');
    expect(dom.elements['touch-btn-special'].getAttribute('aria-label')).toBe(
      'Magia elemental CRIO',
    );
    expect(dom.elements['touch-btn-special'].classList.contains('on-cooldown')).toBe(true);
    expect(dom.elements['touch-special-cd'].textContent).toBe('3.7s');

    controller.detach();
  });

  it('updates weapon/special labels for hammer and boomerang and dims swap button when <= 1 weapon unlocked', () => {
    const dom = createMockDom({ maxTouchPoints: 5 });
    const controller = new TouchControlsController();
    const sink = createSink();

    controller.attach(sink);

    controller.syncHudState({
      visible: true,
      weapon: 'hammer',
      muted: false,
      specialReady: true,
      specialCooldownSec: 0,
      dashReady: true,
      canShoot: true,
      unlockedWeaponCount: 1,
    });

    expect(dom.elements['touch-weapon-label'].textContent).toBe('MARTILLO');
    expect(dom.elements['touch-special-label'].textContent).toBe('✦');
    expect(dom.elements['touch-btn-special'].getAttribute('aria-label')).toBe(
      'Ataque cargado SLAM',
    );
    expect(dom.elements['touch-btn-weapon'].classList.contains('no-energy')).toBe(true);
    expect(dom.elements['touch-btn-weapon'].getAttribute('aria-disabled')).toBe('true');

    controller.syncHudState({
      visible: true,
      weapon: 'boomerang',
      muted: false,
      specialReady: true,
      specialCooldownSec: 0,
      dashReady: true,
      canShoot: true,
      unlockedWeaponCount: 4,
    });

    expect(dom.elements['touch-weapon-label'].textContent).toBe('BÚMERAN');
    expect(dom.elements['touch-special-label'].textContent).toBe('✦');
    expect(dom.elements['touch-btn-special'].getAttribute('aria-label')).toBe(
      'Ataque cargado TRÍO',
    );
    expect(dom.elements['touch-btn-weapon'].classList.contains('no-energy')).toBe(false);
    expect(dom.elements['touch-btn-weapon'].getAttribute('aria-disabled')).toBe('false');

    controller.detach();
  });

  it('holds shoot to charge elemental magic without repeat intervals, toggles charging class, and syncs data-element', () => {
    const dom = createMockDom({ maxTouchPoints: 5 });
    const controller = new TouchControlsController();
    const sink = createSink();

    controller.attach(sink);
    controller.syncHudState({
      visible: true,
      weapon: 'blade',
      muted: false,
      specialReady: true,
      specialCooldownSec: 0,
      dashReady: true,
      canShoot: true,
      magicElement: 'magma',
      magicChargeRatio: 0,
    });

    expect(dom.elements['touch-btn-shoot'].getAttribute('aria-label')).toBe(
      'Disparar Goop (Mantener: Magia Elemental)',
    );
    expect(dom.elements['touch-btn-shoot'].dataset.element).toBe('magma');
    expect(dom.elements['touch-btn-shoot'].getAttribute('data-element')).toBe('magma');
    expect(dom.elements['touch-btn-shoot'].classList.contains('charging')).toBe(false);

    dom.elements['touch-btn-shoot'].dispatch('pointerdown', {
      pointerId: 12,
      pointerType: 'touch',
      cancelable: true,
      preventDefault: vi.fn(),
    });
    expect(sink.pressVirtualAction).toHaveBeenCalledTimes(1);
    expect(sink.pressVirtualAction).toHaveBeenCalledWith('shoot');
    expect(sink.setVirtualActionHeld).toHaveBeenCalledWith('shoot', true);

    vi.advanceTimersByTime(1000);
    expect(sink.pressVirtualAction).toHaveBeenCalledTimes(1);

    controller.syncHudState({
      visible: true,
      weapon: 'blade',
      muted: false,
      specialReady: true,
      specialCooldownSec: 0,
      dashReady: true,
      canShoot: true,
      magicElement: 'voltaic',
      magicChargeRatio: 0.5,
    });
    expect(dom.elements['touch-btn-shoot'].classList.contains('charging')).toBe(true);
    expect(dom.elements['touch-btn-shoot'].dataset.element).toBe('voltaic');
    expect(dom.elements['touch-btn-shoot'].getAttribute('data-element')).toBe('voltaic');

    dom.windowTarget.dispatch('pointerup', { pointerId: 12 });
    expect(sink.setVirtualActionHeld).toHaveBeenCalledWith('shoot', false);

    // Clearing magicElement removes data-element; ratio <= 0.08 clears charging
    controller.syncHudState({
      visible: true,
      weapon: 'blade',
      muted: false,
      specialReady: true,
      specialCooldownSec: 0,
      dashReady: true,
      canShoot: true,
      magicChargeRatio: 0.08,
    });
    expect(dom.elements['touch-btn-shoot'].classList.contains('charging')).toBe(false);
    expect(dom.elements['touch-btn-shoot'].dataset.element).toBeUndefined();
    expect(dom.elements['touch-btn-shoot'].getAttribute('data-element')).toBeUndefined();

    // Detach also clears charging even when last HUD state was charging
    controller.syncHudState({
      visible: true,
      weapon: 'blade',
      muted: false,
      specialReady: true,
      specialCooldownSec: 0,
      dashReady: true,
      canShoot: true,
      magicElement: 'acid',
      magicChargeRatio: 0.9,
    });
    expect(dom.elements['touch-btn-shoot'].classList.contains('charging')).toBe(true);
    controller.detach();
    expect(dom.elements['touch-btn-shoot'].classList.contains('charging')).toBe(false);
  });

  it('displays class ability glyph, label, data-character, and cooldown on Special button for all 4 characters', () => {
    const dom = createMockDom({ maxTouchPoints: 5 });
    const controller = new TouchControlsController();
    const sink = createSink();

    controller.attach(sink);

    const characters: Array<{
      id: 'ninja' | 'mage' | 'orc' | 'engineer';
      glyph: string;
      name: string;
      ready: boolean;
      cooldown: number;
      cdText: string;
    }> = [
      { id: 'ninja', glyph: '影', name: 'Clon de Sombra', ready: true, cooldown: 0, cdText: '' },
      { id: 'mage', glyph: '✦', name: 'Black Hole', ready: false, cooldown: 6.2, cdText: '6.2s' },
      { id: 'orc', glyph: '⚡', name: 'Grito Orko', ready: true, cooldown: 0, cdText: '' },
      {
        id: 'engineer',
        glyph: '⚙',
        name: 'Torreta Automática',
        ready: false,
        cooldown: 11.4,
        cdText: '11.4s',
      },
    ];

    for (const char of characters) {
      controller.syncHudState({
        visible: true,
        weapon: 'blade',
        muted: false,
        specialReady: !char.ready,
        specialCooldownSec: 99,
        dashReady: true,
        canShoot: true,
        magicElement: 'cryo',
        characterId: char.id,
        classAbilityReady: char.ready,
        classAbilityCooldownSec: char.cooldown,
      });

      expect(dom.elements['touch-special-label'].textContent).toBe(char.glyph);
      expect(dom.elements['touch-special-label'].classList.contains('touch-symbol')).toBe(true);
      expect(dom.elements['touch-btn-special'].getAttribute('aria-label')).toBe(
        `Habilidad de clase: ${char.name}`,
      );
      expect((dom.elements['touch-btn-special'] as unknown as { title: string }).title).toBe(
        `Habilidad de clase: ${char.name}`,
      );
      expect(dom.elements['touch-btn-special'].dataset.character).toBe(char.id);
      expect(dom.elements['touch-btn-special'].getAttribute('data-character')).toBe(char.id);
      expect(dom.elements['touch-btn-special'].dataset.element).toBeUndefined();
      expect(dom.elements['touch-btn-special'].getAttribute('data-element')).toBeUndefined();
      expect(dom.elements['touch-btn-special'].classList.contains('on-cooldown')).toBe(!char.ready);
      expect(dom.elements['touch-btn-special'].getAttribute('aria-disabled')).toBe(
        String(!char.ready),
      );
      expect(dom.elements['touch-special-cd'].textContent).toBe(char.cdText);
    }

    controller.detach();
  });

  it('safely skips glyph setup on minimal mock elements lacking querySelector and writes glyphs when present', () => {
    const dom = createMockDom({ maxTouchPoints: 5 });
    const controller = new TouchControlsController();
    const sink = createSink();

    // Minimal mock elements without querySelector never throw
    expect(() => controller.attach(sink)).not.toThrow();
    expect(() =>
      controller.syncHudState({
        visible: true,
        weapon: 'blade',
        muted: false,
        specialReady: true,
        specialCooldownSec: 0,
        dashReady: true,
        canShoot: true,
        characterId: 'ninja',
        classAbilityReady: true,
        classAbilityCooldownSec: 0,
        magicChargeRatio: 0.4,
      }),
    ).not.toThrow();
    expect(() => controller.detach()).not.toThrow();

    // Elements exposing querySelector('.touch-btn-main') receive glyphs and touch-symbol class
    const mainNodes: Record<string, { textContent: string; classList: MockClassList }> = {};
    for (const id of ['touch-btn-special', 'touch-btn-dash', 'touch-btn-shoot'] as const) {
      const node = { textContent: '', classList: new MockClassList() };
      mainNodes[id] = node;
      Object.assign(dom.elements[id], {
        querySelector: (selector: string) => (selector === '.touch-btn-main' ? node : null),
      });
    }

    // Minimal .touch-btn-main without classList also never throws
    const attackNode = { textContent: '' };
    Object.assign(dom.elements['touch-btn-attack'], {
      querySelector: (selector: string) => (selector === '.touch-btn-main' ? attackNode : null),
    });
    expect(() => controller.attach(sink)).not.toThrow();
    expect(attackNode.textContent).toBe('⚔');
    expect(mainNodes['touch-btn-special'].textContent).toBe('✦');
    expect(mainNodes['touch-btn-special'].classList.contains('touch-symbol')).toBe(true);
    expect(mainNodes['touch-btn-dash'].textContent).toBe('⚡');
    expect(mainNodes['touch-btn-dash'].classList.contains('touch-symbol')).toBe(true);
    expect(mainNodes['touch-btn-shoot'].textContent).toBe('➤');
    expect(mainNodes['touch-btn-shoot'].classList.contains('touch-symbol')).toBe(true);

    controller.detach();
  });

  it('shows ultimate button strictly when visible && mobileActive && ultimateReady, fires ultimate, and hides cleanly', () => {
    const dom = createMockDom({ maxTouchPoints: 5, coarsePointer: true, hoverNone: true });
    const ultGlyph = { textContent: '★', classList: new MockClassList() };
    Object.assign(dom.elements['touch-btn-ultimate'], {
      querySelector: (selector: string) => (selector === '.touch-btn-main' ? ultGlyph : null),
    });

    const controller = new TouchControlsController();
    const sink = createSink();
    controller.attach(sink);

    const ultBtn = dom.elements['touch-btn-ultimate'];
    expect(ultBtn.classList.contains('hidden')).toBe(true);
    expect(ultBtn.classList.contains('ult-ready-pop')).toBe(false);
    expect(ultBtn.getAttribute('aria-hidden')).toBe('true');
    expect(ultBtn.getAttribute('aria-disabled')).toBe('true');

    // Omitted ultimateReady -> stays strictly hidden
    controller.syncHudState({
      visible: true,
      weapon: 'blade',
      muted: false,
      specialReady: true,
      specialCooldownSec: 0,
      dashReady: true,
      canShoot: true,
      characterId: 'ninja',
    });
    expect(ultBtn.classList.contains('hidden')).toBe(true);
    expect(ultBtn.classList.contains('ult-ready-pop')).toBe(false);
    expect(ultBtn.getAttribute('aria-hidden')).toBe('true');
    expect(ultBtn.getAttribute('aria-disabled')).toBe('true');

    // ultimateReady: false even at 99% charge -> stays strictly hidden
    controller.syncHudState({
      visible: true,
      weapon: 'blade',
      muted: false,
      specialReady: true,
      specialCooldownSec: 0,
      dashReady: true,
      canShoot: true,
      characterId: 'mage',
      ultimateReady: false,
      ultimateChargeRatio: 0.99,
    });
    expect(ultBtn.classList.contains('hidden')).toBe(true);
    expect(ultBtn.classList.contains('ult-ready-pop')).toBe(false);
    expect(ultBtn.getAttribute('aria-hidden')).toBe('true');
    expect(ultBtn.getAttribute('aria-disabled')).toBe('true');

    // Ready for each class -> pops visible with exact glyph, data-character, and aria-label
    const classes: Array<{ id: 'ninja' | 'mage' | 'orc' | 'engineer'; glyph: string; name: string }> = [
      { id: 'ninja', glyph: '刃', name: 'Ninja' },
      { id: 'mage', glyph: '✸', name: 'Mago' },
      { id: 'orc', glyph: 'Ω', name: 'Orko' },
      { id: 'engineer', glyph: '◈', name: 'Ingeniero' },
    ];
    for (const cls of classes) {
      controller.syncHudState({
        visible: true,
        weapon: 'blade',
        muted: false,
        specialReady: true,
        specialCooldownSec: 0,
        dashReady: true,
        canShoot: true,
        characterId: cls.id,
        ultimateReady: true,
        ultimateChargeRatio: 1,
      });
      expect(ultBtn.classList.contains('hidden')).toBe(false);
      expect(ultBtn.classList.contains('ult-ready-pop')).toBe(true);
      expect(ultBtn.getAttribute('aria-hidden')).toBe('false');
      expect(ultBtn.getAttribute('aria-disabled')).toBe('false');
      expect(ultGlyph.textContent).toBe(cls.glyph);
      expect(ultGlyph.classList.contains('touch-symbol')).toBe(true);
      expect(ultBtn.dataset.character).toBe(cls.id);
      expect(ultBtn.getAttribute('data-character')).toBe(cls.id);
      expect(ultBtn.getAttribute('aria-label')).toBe(`Definitiva lista: ${cls.name}`);
    }

    // Tapping fires 'ultimate'
    ultBtn.dispatch('pointerdown', {
      pointerId: 42,
      pointerType: 'touch',
      cancelable: true,
      preventDefault: vi.fn(),
    });
    expect(sink.pressVirtualAction).toHaveBeenCalledWith('ultimate');
    expect(sink.setVirtualActionHeld).toHaveBeenCalledWith('ultimate', true);
    expect(ultBtn.classList.contains('pressed')).toBe(true);

    // Becoming not ready immediately hides button and clears held/pressed state
    sink.setVirtualActionHeld.mockClear();
    controller.syncHudState({
      visible: true,
      weapon: 'blade',
      muted: false,
      specialReady: true,
      specialCooldownSec: 0,
      dashReady: true,
      canShoot: true,
      characterId: 'engineer',
      ultimateReady: false,
      ultimateChargeRatio: 0,
    });
    expect(ultBtn.classList.contains('hidden')).toBe(true);
    expect(ultBtn.classList.contains('ult-ready-pop')).toBe(false);
    expect(ultBtn.classList.contains('pressed')).toBe(false);
    expect(ultBtn.getAttribute('aria-hidden')).toBe('true');
    expect(ultBtn.getAttribute('aria-disabled')).toBe('true');
    expect(ultBtn.dataset.character).toBeUndefined();
    expect(ultBtn.getAttribute('aria-label')).toBe('Habilidad Definitiva');
    expect(sink.setVirtualActionHeld).toHaveBeenCalledWith('ultimate', false);

    // Re-show and verify hiding controls (visible: false) also hides ultimate
    controller.syncHudState({
      visible: true,
      weapon: 'blade',
      muted: false,
      specialReady: true,
      specialCooldownSec: 0,
      dashReady: true,
      canShoot: true,
      ultimateReady: true,
    });
    expect(ultBtn.classList.contains('hidden')).toBe(false);
    expect(ultGlyph.textContent).toBe('★');
    expect(ultBtn.getAttribute('aria-label')).toBe('Definitiva lista');

    controller.syncHudState({
      visible: false,
      weapon: 'blade',
      muted: false,
      specialReady: true,
      specialCooldownSec: 0,
      dashReady: true,
      canShoot: true,
      ultimateReady: true,
    });
    expect(ultBtn.classList.contains('hidden')).toBe(true);
    expect(ultBtn.classList.contains('ult-ready-pop')).toBe(false);
    expect(ultBtn.getAttribute('aria-hidden')).toBe('true');

    // Also stays hidden when displayMode is 'off' (mobileActive === false)
    controller.setDisplayMode('off');
    controller.syncHudState({
      visible: true,
      weapon: 'blade',
      muted: false,
      specialReady: true,
      specialCooldownSec: 0,
      dashReady: true,
      canShoot: true,
      characterId: 'ninja',
      ultimateReady: true,
    });
    expect(ultBtn.classList.contains('hidden')).toBe(true);
    expect(ultBtn.getAttribute('aria-hidden')).toBe('true');

    controller.detach();
  });

  it('guards optional DOM methods on touch-btn-ultimate minimal mocks without throwing', () => {
    const dom = createMockDom({ maxTouchPoints: 5, coarsePointer: true, hoverNone: true });
    dom.elements['touch-btn-ultimate'] = Object.assign(new MockEventTarget(), {
      classList: undefined,
      setAttribute: undefined,
      removeAttribute: undefined,
      dataset: undefined,
      querySelector: undefined,
    }) as unknown as MockElement;

    const controller = new TouchControlsController();
    const sink = createSink();
    expect(() => controller.attach(sink)).not.toThrow();
    expect(() =>
      controller.syncHudState({
        visible: true,
        weapon: 'blade',
        muted: false,
        specialReady: true,
        specialCooldownSec: 0,
        dashReady: true,
        canShoot: true,
        characterId: 'ninja',
        ultimateReady: true,
      }),
    ).not.toThrow();
    expect(() =>
      controller.syncHudState({
        visible: true,
        weapon: 'blade',
        muted: false,
        specialReady: true,
        specialCooldownSec: 0,
        dashReady: true,
        canShoot: true,
        characterId: 'ninja',
        ultimateReady: false,
      }),
    ).not.toThrow();
    expect(() => controller.detach()).not.toThrow();
  });
});
