import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  TouchControlsController,
  computeJoystickVector,
  isTouchCapableDevice,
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
  public readonly style: { transform: string } = { transform: '' };
  public textContent = '';
  public rect = { left: 0, top: 0, width: 100, height: 100 };

  public setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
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

function createMockDom(options: { coarsePointer?: boolean; maxTouchPoints?: number } = {}): MockDomEnv {
  const ids = [
    'touch-controls',
    'touch-joystick',
    'touch-joystick-knob',
    'touch-weapon-label',
    'touch-special-label',
    'touch-special-cd',
    'touch-btn-attack',
    'touch-btn-special',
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
  elements['touch-joystick'].rect = { left: 0, top: 0, width: 100, height: 100 };

  class FakePointerEvent {}
  const windowTarget = Object.assign(new MockEventTarget(), {
    PointerEvent: FakePointerEvent,
    matchMedia: (query: string) => ({
      matches: query === '(pointer: coarse)' ? Boolean(options.coarsePointer) : false,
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
  onFirstGesture: ReturnType<typeof vi.fn>;
} {
  return {
    setTouchMode: vi.fn(),
    setVirtualMove: vi.fn(),
    pressVirtualAction: vi.fn(),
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
    expect(() => controller.detach()).not.toThrow();
    expect(sink.setTouchMode).not.toHaveBeenCalled();
  });

  it('syncs HUD labels/states, supports multi-touch repeat intervals, and resets cleanly when hidden', () => {
    const dom = createMockDom({ maxTouchPoints: 5 });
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
    expect(dom.elements['touch-special-label'].textContent).toBe('ABANICO');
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
    expect(dom.elements['touch-special-label'].textContent).toBe('RÁFAGA');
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

    vi.advanceTimersByTime(150);
    expect(
      sink.pressVirtualAction.mock.calls.filter(([action]) => action === 'melee'),
    ).toHaveLength(2);
    expect(
      sink.pressVirtualAction.mock.calls.filter(([action]) => action === 'shoot'),
    ).toHaveLength(1);

    vi.advanceTimersByTime(90); // total 240ms
    expect(
      sink.pressVirtualAction.mock.calls.filter(([action]) => action === 'shoot'),
    ).toHaveLength(2);

    // Hide controls -> clears repeat intervals, resets joystick knob/move and .pressed
    sink.pressVirtualAction.mockClear();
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
});
