import { normalize } from './math';
import type { Vec2 } from './types';

export type Action =
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'melee'
  | 'special'
  | 'switchWeapon'
  | 'weaponBlade'
  | 'weaponWhip'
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
  KeyI: ['menu'],
  KeyE: ['menu'],
  Escape: ['pause'],
  KeyP: ['pause'],
  KeyR: ['restart'],
  KeyM: ['mute'],
  Enter: ['confirm'],
};

export class InputManager {
  public mouseX = 0;
  public mouseY = 0;
  public hasMouseMoved = false;

  private heldCodes = new Set<string>();
  private downActions = new Set<Action>();
  private prevDownActions = new Set<Action>();
  private queuedPressed = new Set<Action>();
  private pendingClick: Vec2 | null = null;
  private canvas: HTMLCanvasElement | null = null;

  private readonly mapClientToCanvas = (e: MouseEvent): Vec2 => {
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
    this.downActions.clear();
    this.queuedPressed.clear();
    this.pendingClick = null;
  };

  private readonly onMouseMove = (e: MouseEvent): void => {
    const pos = this.mapClientToCanvas(e);
    this.mouseX = pos.x;
    this.mouseY = pos.y;
    this.hasMouseMoved = true;
  };

  private readonly onMouseDown = (e: MouseEvent): void => {
    const pos = this.mapClientToCanvas(e);
    this.mouseX = pos.x;
    this.mouseY = pos.y;
    this.hasMouseMoved = true;
    if (e.button === 0) {
      this.pendingClick = { x: pos.x, y: pos.y };
      this.queuedPressed.add('melee');
    } else if (e.button === 1) {
      e.preventDefault();
      this.queuedPressed.add('special');
    } else if (e.button === 2) {
      this.queuedPressed.add('shoot');
    }
  };

  private readonly onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  attach(canvas?: HTMLCanvasElement): void {
    this.detach();
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    if (canvas) {
      this.canvas = canvas;
      canvas.addEventListener('mousemove', this.onMouseMove);
      canvas.addEventListener('mousedown', this.onMouseDown);
      canvas.addEventListener('contextmenu', this.onContextMenu);
    }
  }

  detach(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    if (this.canvas) {
      this.canvas.removeEventListener('mousemove', this.onMouseMove);
      this.canvas.removeEventListener('mousedown', this.onMouseDown);
      this.canvas.removeEventListener('contextmenu', this.onContextMenu);
      this.canvas = null;
    }
    this.pendingClick = null;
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
  }

  consumeQueued(): void {
    this.queuedPressed.clear();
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
    return normalize(this.getAxisX(), this.getAxisY());
  }
}
