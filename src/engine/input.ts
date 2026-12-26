import { normalize } from './math';
import type { Vec2 } from './types';

export type Action =
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'melee'
  | 'special'
  | 'ultimate'
  | 'switchWeapon'
  | 'weaponBlade'
  | 'weaponWhip'
  | 'weaponHammer'
  | 'weaponBoomerang'
  | 'shoot'
  | 'dash'
  | 'menu'
  | 'pause'
  | 'restart'
  | 'mute'
  | 'confirm';

const KEY_BINDINGS: Record<string, Action[]> = {
  ArrowLeft: ['left'],
  KeyA: ['left'],
  ArrowRight: ['right'],
  KeyD: ['right'],
  ArrowUp: ['up'],
  KeyW: ['up'],
  ArrowDown: ['down'],
  KeyS: ['down'],
  Space: ['dash', 'confirm'],
  ShiftLeft: ['dash'],
  ShiftRight: ['dash'],
  KeyL: ['dash'],
  KeyJ: ['melee'],
  KeyX: ['melee'],
  KeyF: ['special'],
  KeyU: ['special'],
  KeyV: ['special'],
  KeyK: ['shoot'],
  KeyC: ['shoot'],
  KeyQ: ['switchWeapon'],
  Tab: ['switchWeapon'],
  Digit1: ['weaponBlade'],
  Digit2: ['weaponWhip'],
  Digit3: ['weaponHammer'],
  Digit4: ['weaponBoomerang'],
  KeyI: ['menu'],
  KeyE: ['menu'],
  Escape: ['pause'],
  KeyP: ['pause'],
  KeyR: ['ultimate'],
  KeyM: ['mute'],
  Enter: ['confirm'],
};

export class InputManager {
  public mouseX = 0;
  public mouseY = 0;
  public hasMouseMoved = false;
  public touchMode = false;
  public virtualAimAngle: number | null = null;

  private heldCodes = new Set<string>();
  private downActions = new Set<Action>();
  private prevDownActions = new Set<Action>();
  private queuedPressed = new Set<Action>();
  private virtualQueuedPressed = new Set<Action>();
  private virtualMove: Vec2 = { x: 0, y: 0 };
  private virtualHeld = new Set<Action>();
  private mouseHeld = new Set<Action>();
  private lastTouchTime = -Infinity;
  private pendingClick: Vec2 | null = null;
  private canvas: HTMLCanvasElement | null = null;

  private readonly mapClientToCanvas = (e: { clientX: number; clientY: number }): Vec2 => {
    if (!this.canvas) {
      return { x: e.clientX, y: e.clientY };
    }
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = rect.width > 0 ? this.canvas.width / rect.width : 1;
    const scaleY = rect.height > 0 ? this.canvas.height / rect.height : 1;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    const active = typeof document !== 'undefined' ? document.activeElement : null;
    if (
      active instanceof HTMLElement &&
      (active.tagName === 'INPUT' ||
        active.tagName === 'TEXTAREA' ||
        active.tagName === 'SELECT' ||
        active.isContentEditable)
    ) {
      return;
    }
    const actions = KEY_BINDINGS[e.code];
    if (!actions) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) {
      e.preventDefault();
    }
    if (!this.heldCodes.has(e.code)) {
      for (const action of actions) {
        this.queuedPressed.add(action);
      }
    }
    this.heldCodes.add(e.code);
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    this.heldCodes.delete(e.code);
  };

  private readonly onBlur = (): void => {
    this.heldCodes.clear();
    this.mouseHeld.clear();
    this.downActions.clear();
    this.queuedPressed.clear();
    this.pendingClick = null;
    this.clearVirtualInputs();
  };

  private readonly onTouchStart = (e: TouchEvent): void => {
    if (e.cancelable) {
      e.preventDefault();
    }
    this.touchMode = true;
    this.lastTouchTime = performance.now();
    const touch = e.changedTouches[0];
    if (touch) {
      const pos = this.mapClientToCanvas(touch);
      this.mouseX = pos.x;
      this.mouseY = pos.y;
      this.pendingClick = { x: pos.x, y: pos.y };
    }
  };

  private readonly onMouseMove = (e: MouseEvent): void => {
    if (performance.now() - this.lastTouchTime < 800) return;
    this.touchMode = false;
    const pos = this.mapClientToCanvas(e);
    this.mouseX = pos.x;
    this.mouseY = pos.y;
    this.hasMouseMoved = true;
  };

  private readonly onMouseDown = (e: MouseEvent): void => {
    if (performance.now() - this.lastTouchTime < 800) return;
    this.touchMode = false;
    const pos = this.mapClientToCanvas(e);
    this.mouseX = pos.x;
    this.mouseY = pos.y;
    this.hasMouseMoved = true;
    if (e.button === 0) {
      this.pendingClick = { x: pos.x, y: pos.y };
      this.queuedPressed.add('melee');
      this.mouseHeld.add('melee');
    } else if (e.button === 1) {
      e.preventDefault();
      this.queuedPressed.add('special');
    } else if (e.button === 2) {
      this.queuedPressed.add('shoot');
      this.mouseHeld.add('shoot');
    }
  };

  private readonly onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.mouseHeld.delete('melee');
    } else if (e.button === 2) {
      this.mouseHeld.delete('shoot');
    }
  };

  private readonly onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  attach(canvas?: HTMLCanvasElement): void {
    this.detach();
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('blur', this.onBlur);
    if (canvas) {
      this.canvas = canvas;
      canvas.addEventListener('mousemove', this.onMouseMove);
      canvas.addEventListener('mousedown', this.onMouseDown);
      canvas.addEventListener('touchstart', this.onTouchStart, { passive: false });
      canvas.addEventListener('contextmenu', this.onContextMenu);
    }
  }

  detach(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('blur', this.onBlur);
    if (this.canvas) {
      this.canvas.removeEventListener('mousemove', this.onMouseMove);
      this.canvas.removeEventListener('mousedown', this.onMouseDown);
      this.canvas.removeEventListener('touchstart', this.onTouchStart);
      this.canvas.removeEventListener('contextmenu', this.onContextMenu);
      this.canvas = null;
    }
    this.mouseHeld.clear();
    this.pendingClick = null;
    this.clearVirtualInputs();
  }

  setTouchMode(enabled: boolean): void {
    this.touchMode = enabled;
  }

  setVirtualMove(x: number, y: number): void {
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      this.virtualMove = { x: 0, y: 0 };
      return;
    }
    const mag = Math.hypot(x, y);
    if (mag < 0.08) {
      this.virtualMove = { x: 0, y: 0 };
      return;
    }
    if (mag > 1) {
      this.virtualMove = { x: x / mag, y: y / mag };
      return;
    }
    this.virtualMove = { x, y };
  }

  setVirtualAim(angle: number | null): void {
    this.virtualAimAngle = angle !== null && Number.isFinite(angle) ? angle : null;
  }

  pressVirtualAction(action: Action): void {
    this.queuedPressed.add(action);
    this.virtualQueuedPressed.add(action);
  }

  setVirtualActionHeld(action: Action, held: boolean): void {
    if (held) {
      this.virtualHeld.add(action);
    } else {
      this.virtualHeld.delete(action);
    }
  }

  clearVirtualInputs(): void {
    this.virtualMove = { x: 0, y: 0 };
    this.virtualAimAngle = null;
    this.virtualHeld.clear();
    for (const action of this.virtualQueuedPressed) {
      this.queuedPressed.delete(action);
    }
    this.virtualQueuedPressed.clear();
  }

  update(): void {
    this.prevDownActions = new Set(this.downActions);
    this.downActions.clear();
    for (const code of this.heldCodes) {
      const actions = KEY_BINDINGS[code];
      if (!actions) continue;
      for (const action of actions) {
        this.downActions.add(action);
      }
    }
    for (const action of this.virtualHeld) {
      this.downActions.add(action);
    }
    for (const action of this.mouseHeld) {
      this.downActions.add(action);
    }
  }

  consumeQueued(): void {
    this.queuedPressed.clear();
    this.virtualQueuedPressed.clear();
  }

  consumeClick(): Vec2 | null {
    const click = this.pendingClick;
    this.pendingClick = null;
    return click;
  }

  isDown(action: Action): boolean {
    return this.downActions.has(action);
  }

  isPressed(action: Action): boolean {
    return (
      this.queuedPressed.has(action) ||
      (this.downActions.has(action) && !this.prevDownActions.has(action))
    );
  }

  isReleased(action: Action): boolean {
    return !this.downActions.has(action) && this.prevDownActions.has(action);
  }

  getAxisX(): number {
    return (this.isDown('right') ? 1 : 0) - (this.isDown('left') ? 1 : 0);
  }

  getAxisY(): number {
    return (this.isDown('down') ? 1 : 0) - (this.isDown('up') ? 1 : 0);
  }

  getMoveVector(): Vec2 {
    const kx = this.getAxisX();
    const ky = this.getAxisY();
    if (kx !== 0 || ky !== 0) {
      return normalize(kx, ky);
    }
    if (Math.hypot(this.virtualMove.x, this.virtualMove.y) > 0.08) {
      return { x: this.virtualMove.x, y: this.virtualMove.y };
    }
    return { x: 0, y: 0 };
  }
}
