import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InputManager } from '../input';

type ListenerFn = (event: unknown) => void;

interface RecordedListener {
  fn: ListenerFn;
  options?: boolean | AddEventListenerOptions;
}

class FakeEventTarget {
  private listeners = new Map<string, RecordedListener[]>();

  addEventListener(
    type: string,
    fn: ListenerFn,
    options?: boolean | AddEventListenerOptions,
  ): void {
    const list = this.listeners.get(type) ?? [];
    list.push({ fn, options });
    this.listeners.set(type, list);
  }

  removeEventListener(type: string, fn: ListenerFn): void {
    const list = this.listeners.get(type);
    if (!list) return;
    this.listeners.set(
      type,
      list.filter((entry) => entry.fn !== fn),
    );
  }

  dispatch(type: string, event: unknown): void {
    const list = this.listeners.get(type) ?? [];
    for (const entry of list) {
      entry.fn(event);
    }
  }

  getListeners(type: string): RecordedListener[] {
    return this.listeners.get(type) ?? [];
  }
}

class FakeCanvas extends FakeEventTarget {
  public width = 960;
  public height = 540;

  getBoundingClientRect(): { left: number; top: number; width: number; height: number } {
    return { left: 100, top: 50, width: 480, height: 270 };
  }
}

function makeKeyEvent(code: string): KeyboardEvent {
  return {
    code,
    preventDefault: vi.fn(),
  } as unknown as KeyboardEvent;
}

function makeMouseEvent(clientX: number, clientY: number, button = 0): MouseEvent {
  return {
    clientX,
    clientY,
    button,
    preventDefault: vi.fn(),
  } as unknown as MouseEvent;
}

function makeTouchEvent(
  touches: Array<{ clientX: number; clientY: number }>,
  cancelable = true,
): { event: TouchEvent; preventDefault: ReturnType<typeof vi.fn> } {
  const preventDefault = vi.fn();
  const event = {
    cancelable,
    preventDefault,
    changedTouches: touches,
  } as unknown as TouchEvent;
  return { event, preventDefault };
}

describe('InputManager touch and virtual inputs', () => {
  let fakeWindow: FakeEventTarget;
  let fakeCanvas: FakeCanvas;
  let input: InputManager;
  let nowMs: number;

  beforeEach(() => {
    fakeWindow = new FakeEventTarget();
    fakeCanvas = new FakeCanvas();
    nowMs = 1000;
    vi.stubGlobal('window', fakeWindow as unknown as Window);
    vi.stubGlobal('HTMLElement', class {});
    vi.spyOn(performance, 'now').mockImplementation(() => nowMs);
    input = new InputManager();
    input.attach(fakeCanvas as unknown as HTMLCanvasElement);
  });

  afterEach(() => {
    input.detach();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('setVirtualMove clamps magnitude, applies deadzone, and handles non-finite inputs', () => {
    input.setVirtualMove(3, 4);
    expect(input.getMoveVector().x).toBeCloseTo(0.6, 6);
    expect(input.getMoveVector().y).toBeCloseTo(0.8, 6);

    input.setVirtualMove(0.5, -0.5);
    expect(input.getMoveVector()).toEqual({ x: 0.5, y: -0.5 });

    // Below deadzone (< 0.08) -> zero
    input.setVirtualMove(0.05, 0.05);
    expect(input.getMoveVector()).toEqual({ x: 0, y: 0 });

    // Exact 0.08 boundary -> getMoveVector requires > 0.08
    input.setVirtualMove(0.08, 0);
    expect(input.getMoveVector()).toEqual({ x: 0, y: 0 });

    // Non-finite values -> zero
    input.setVirtualMove(NaN, 0.5);
    expect(input.getMoveVector()).toEqual({ x: 0, y: 0 });
    input.setVirtualMove(0.5, Infinity);
    expect(input.getMoveVector()).toEqual({ x: 0, y: 0 });
    input.setVirtualMove(-Infinity, 0);
    expect(input.getMoveVector()).toEqual({ x: 0, y: 0 });
  });

  it('getMoveVector prioritizes keyboard input over virtualMove', () => {
    input.setVirtualMove(0, 1);
    expect(input.getMoveVector()).toEqual({ x: 0, y: 1 });

    fakeWindow.dispatch('keydown', makeKeyEvent('KeyD'));
    fakeWindow.dispatch('keydown', makeKeyEvent('KeyW'));
    input.update();

    const vec = input.getMoveVector();
    expect(vec.x).toBeCloseTo(Math.SQRT1_2, 6);
    expect(vec.y).toBeCloseTo(-Math.SQRT1_2, 6);

    fakeWindow.dispatch('keyup', makeKeyEvent('KeyD'));
    fakeWindow.dispatch('keyup', makeKeyEvent('KeyW'));
    input.update();

    expect(input.getMoveVector()).toEqual({ x: 0, y: 1 });
  });

  it('handles pressVirtualAction and setVirtualActionHeld across update cycles', () => {
    input.pressVirtualAction('melee');
    input.update();
    expect(input.isPressed('melee')).toBe(true);
    expect(input.isDown('melee')).toBe(false);

    input.consumeQueued();
    input.update();
    expect(input.isPressed('melee')).toBe(false);

    input.setVirtualActionHeld('dash', true);
    input.update();
    expect(input.isDown('dash')).toBe(true);
    expect(input.isPressed('dash')).toBe(true);
    expect(input.isReleased('dash')).toBe(false);

    input.consumeQueued();
    input.update();
    expect(input.isDown('dash')).toBe(true);
    expect(input.isPressed('dash')).toBe(false);
    expect(input.isReleased('dash')).toBe(false);

    input.setVirtualActionHeld('dash', false);
    input.update();
    expect(input.isDown('dash')).toBe(false);
    expect(input.isPressed('dash')).toBe(false);
    expect(input.isReleased('dash')).toBe(true);
  });

  it('handles canvas touchstart with passive: false, updates click/coords, and does not queue melee', () => {
    const touchListeners = fakeCanvas.getListeners('touchstart');
    expect(touchListeners).toHaveLength(1);
    expect(touchListeners[0]?.options).toEqual({ passive: false });

    const { event, preventDefault } = makeTouchEvent([{ clientX: 250, clientY: 150 }], true);
    fakeCanvas.dispatch('touchstart', event);

    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(input.touchMode).toBe(true);
    // (250 - 100) * (960 / 480) = 300, (150 - 50) * (540 / 270) = 200
    expect(input.mouseX).toBe(300);
    expect(input.mouseY).toBe(200);
    expect(input.consumeClick()).toEqual({ x: 300, y: 200 });

    input.update();
    expect(input.isPressed('melee')).toBe(false);

    // Non-cancelable touchstart with empty changedTouches should not throw or call preventDefault
    const emptyTouch = makeTouchEvent([], false);
    fakeCanvas.dispatch('touchstart', emptyTouch.event);
    expect(emptyTouch.preventDefault).not.toHaveBeenCalled();
    expect(input.consumeClick()).toBeNull();
  });

  it('suppresses ghost mouse events within 800ms after touch and exits touchMode at >= 800ms', () => {
    nowMs = 1000;
    const { event } = makeTouchEvent([{ clientX: 200, clientY: 100 }]);
    fakeCanvas.dispatch('touchstart', event);
    input.consumeClick();
    expect(input.touchMode).toBe(true);

    // Within 800ms -> ignored
    nowMs = 1799;
    fakeCanvas.dispatch('mousemove', makeMouseEvent(400, 200));
    fakeCanvas.dispatch('mousedown', makeMouseEvent(400, 200, 0));
    expect(input.touchMode).toBe(true);
    expect(input.hasMouseMoved).toBe(false);
    expect(input.mouseX).toBe(200);
    expect(input.mouseY).toBe(100);
    expect(input.consumeClick()).toBeNull();
    input.update();
    expect(input.isPressed('melee')).toBe(false);

    // At 800ms -> genuine mouse event exits touchMode and processes normally
    nowMs = 1800;
    fakeCanvas.dispatch('mousemove', makeMouseEvent(400, 200));
    expect(input.touchMode).toBe(false);
    expect(input.hasMouseMoved).toBe(true);
    expect(input.mouseX).toBe(600);
    expect(input.mouseY).toBe(300);

    // Re-enter touch mode and verify mousedown past 800ms also exits touchMode
    nowMs = 2000;
    fakeCanvas.dispatch('touchstart', makeTouchEvent([{ clientX: 150, clientY: 75 }]).event);
    input.consumeClick();
    expect(input.touchMode).toBe(true);

    nowMs = 2800;
    fakeCanvas.dispatch('mousedown', makeMouseEvent(300, 150, 0));
    expect(input.touchMode).toBe(false);
    expect(input.consumeClick()).toEqual({ x: 400, y: 200 });
    input.update();
    expect(input.isPressed('melee')).toBe(true);
  });

  it('clears virtual inputs on clearVirtualInputs, window blur, and detach', () => {
    // Direct clearVirtualInputs preserves unrelated keyboard queued press
    input.setVirtualMove(0.5, 0.5);
    input.setVirtualAim(1.25);
    input.setVirtualActionHeld('shoot', true);
    input.pressVirtualAction('special');
    fakeWindow.dispatch('keydown', makeKeyEvent('KeyM'));

    input.clearVirtualInputs();
    input.update();
    expect(input.getMoveVector()).toEqual({ x: 0, y: 0 });
    expect(input.virtualAimAngle).toBeNull();
    expect(input.isDown('shoot')).toBe(false);
    expect(input.isPressed('special')).toBe(false);
    expect(input.isPressed('mute')).toBe(true);
    input.consumeQueued();

    // Window blur clears virtual inputs
    input.setVirtualMove(-0.6, 0.2);
    input.setVirtualAim(-0.5);
    input.setVirtualActionHeld('dash', true);
    input.pressVirtualAction('shoot');
    fakeWindow.dispatch('blur', {});
    input.update();
    expect(input.getMoveVector()).toEqual({ x: 0, y: 0 });
    expect(input.virtualAimAngle).toBeNull();
    expect(input.isDown('dash')).toBe(false);
    expect(input.isPressed('shoot')).toBe(false);

    // Detach removes touchstart listener and clears virtual inputs
    input.setVirtualMove(0.8, 0);
    input.setVirtualAim(2.0);
    input.setVirtualActionHeld('special', true);
    input.pressVirtualAction('melee');
    input.detach();
    expect(fakeCanvas.getListeners('touchstart')).toHaveLength(0);
    input.update();
    expect(input.getMoveVector()).toEqual({ x: 0, y: 0 });
    expect(input.virtualAimAngle).toBeNull();
    expect(input.isDown('special')).toBe(false);
    expect(input.isPressed('melee')).toBe(false);
  });

  it('setVirtualAim accepts finite angles and resets null/non-finite values to null', () => {
    input.setVirtualAim(0);
    expect(input.virtualAimAngle).toBe(0);

    input.setVirtualAim(-Math.PI / 2);
    expect(input.virtualAimAngle).toBeCloseTo(-Math.PI / 2, 6);

    input.setVirtualAim(NaN);
    expect(input.virtualAimAngle).toBeNull();

    input.setVirtualAim(1.5);
    input.setVirtualAim(Infinity);
    expect(input.virtualAimAngle).toBeNull();

    input.setVirtualAim(1.5);
    input.setVirtualAim(-Infinity);
    expect(input.virtualAimAngle).toBeNull();

    input.setVirtualAim(1.5);
    input.setVirtualAim(null);
    expect(input.virtualAimAngle).toBeNull();
  });

  it('setTouchMode toggles touchMode explicitly', () => {
    expect(input.touchMode).toBe(false);
    input.setTouchMode(true);
    expect(input.touchMode).toBe(true);
    input.setTouchMode(false);
    expect(input.touchMode).toBe(false);
  });

  it('tracks right-click hold-to-shoot across updates until mouseup button 2', () => {
    fakeCanvas.dispatch('mousedown', makeMouseEvent(250, 150, 2));
    input.update();

    expect(input.isDown('shoot')).toBe(true);
    expect(input.isPressed('shoot')).toBe(true);
    expect(input.isReleased('shoot')).toBe(false);

    input.consumeQueued();
    input.update();

    expect(input.isDown('shoot')).toBe(true);
    expect(input.isPressed('shoot')).toBe(false);
    expect(input.isReleased('shoot')).toBe(false);

    // Left mouseup should not release right-click shoot hold
    fakeWindow.dispatch('mouseup', makeMouseEvent(250, 150, 0));
    input.update();
    expect(input.isDown('shoot')).toBe(true);

    fakeWindow.dispatch('mouseup', makeMouseEvent(250, 150, 2));
    input.update();

    expect(input.isDown('shoot')).toBe(false);
    expect(input.isPressed('shoot')).toBe(false);
    expect(input.isReleased('shoot')).toBe(true);
  });

  it('binds KeyR to ultimate and not restart', () => {
    fakeWindow.dispatch('keydown', makeKeyEvent('KeyR'));
    input.update();

    expect(input.isPressed('ultimate')).toBe(true);
    expect(input.isDown('ultimate')).toBe(true);
    expect(input.isPressed('restart')).toBe(false);
    expect(input.isDown('restart')).toBe(false);

    input.consumeQueued();
    fakeWindow.dispatch('keyup', makeKeyEvent('KeyR'));
    input.update();

    expect(input.isDown('ultimate')).toBe(false);
    expect(input.isReleased('ultimate')).toBe(true);
    expect(input.isDown('restart')).toBe(false);
  });
});
