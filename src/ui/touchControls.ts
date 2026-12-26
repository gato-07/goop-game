export type TouchAction =
  | 'melee'
  | 'shoot'
  | 'dash'
  | 'swapWeapon'
  | 'special'
  | 'ultimate'
  | 'pause'
  | 'mute';
export type TouchDisplayMode = 'auto' | 'on' | 'off';
export type TouchCharacterId = 'ninja' | 'mage' | 'orc' | 'engineer';

export interface TouchInputSink {
  setTouchMode(enabled: boolean): void;
  setVirtualMove(x: number, y: number): void;
  pressVirtualAction(action: TouchAction): void;
  setVirtualActionHeld?: (action: TouchAction, held: boolean) => void;
  onFirstGesture?: () => void;
}

export interface TouchControlsHudState {
  visible: boolean;
  weapon: 'blade' | 'whip' | 'hammer' | 'boomerang';
  muted: boolean;
  specialReady: boolean;
  specialCooldownSec: number;
  dashReady: boolean;
  canShoot: boolean;
  magicElement?: 'acid' | 'magma' | 'cryo' | 'voltaic';
  magicReady?: boolean;
  magicCooldownSec?: number;
  magicChargeRatio?: number;
  weaponChargeRatio?: number;
  unlockedWeaponCount?: number;
  characterId?: TouchCharacterId;
  classAbilityReady?: boolean;
  classAbilityCooldownSec?: number;
  ultimateReady?: boolean;
  ultimateChargeRatio?: number;
}

interface ButtonBinding {
  action: TouchAction;
  el: HTMLElement;
  repeatMs: number | null;
  activeIds: Set<number>;
  intervalId: ReturnType<typeof setInterval> | null;
  held: boolean;
}

interface JoystickOrigin {
  cx: number;
  cy: number;
  maxRadius: number;
}

const CLASS_ABILITY_GLYPHS: Record<TouchCharacterId, string> = {
  ninja: '影',
  mage: '✦',
  orc: '⚡',
  engineer: '⚙',
};

const CLASS_ABILITY_NAMES: Record<TouchCharacterId, string> = {
  ninja: 'Clon de Sombra',
  mage: 'Black Hole',
  orc: 'Grito Orko',
  engineer: 'Torreta Automática',
};

const ULTIMATE_GLYPHS: Record<TouchCharacterId, string> = {
  ninja: '刃',
  mage: '✸',
  orc: 'Ω',
  engineer: '◈',
};

const CHARACTER_LABELS: Record<TouchCharacterId, string> = {
  ninja: 'Ninja',
  mage: 'Mago',
  orc: 'Orko',
  engineer: 'Ingeniero',
};

const WEAPON_LABELS: Record<'blade' | 'whip' | 'hammer' | 'boomerang', string> = {
  blade: 'ESPADA',
  whip: 'LÁTIGO',
  hammer: 'MARTILLO',
  boomerang: 'BÚMERAN',
};

const SPECIAL_LABELS: Record<'blade' | 'whip' | 'hammer' | 'boomerang', string> = {
  blade: 'ABANICO',
  whip: 'RÁFAGA',
  hammer: 'SLAM',
  boomerang: 'TRÍO',
};

const MAGIC_ELEMENT_LABELS: Record<'acid' | 'magma' | 'cryo' | 'voltaic', string> = {
  acid: 'ÁCIDO',
  magma: 'MAGMA',
  cryo: 'CRIO',
  voltaic: 'RAYO',
};

function normalizeZero(value: number): number {
  return value === 0 ? 0 : value;
}

function preventEventDefault(event: Event): void {
  if (typeof event.preventDefault === 'function' && event.cancelable !== false) {
    event.preventDefault();
  }
}

export function computeJoystickVector(
  dx: number,
  dy: number,
  maxRadius: number,
  deadzone = 0.08,
): { x: number; y: number; clampedDx: number; clampedDy: number } {
  if (
    !Number.isFinite(dx) ||
    !Number.isFinite(dy) ||
    !Number.isFinite(maxRadius) ||
    maxRadius <= 0
  ) {
    return { x: 0, y: 0, clampedDx: 0, clampedDy: 0 };
  }

  const dist = Math.hypot(dx, dy);
  if (dist === 0) {
    return { x: 0, y: 0, clampedDx: 0, clampedDy: 0 };
  }

  const safeDeadzone = Number.isFinite(deadzone) ? Math.min(Math.max(deadzone, 0), 0.99) : 0.08;
  const rawMag = dist / maxRadius;
  if (rawMag < safeDeadzone) {
    return { x: 0, y: 0, clampedDx: 0, clampedDy: 0 };
  }

  const scale = dist > maxRadius ? maxRadius / dist : 1;
  const clampedDx = normalizeZero(dx * scale);
  const clampedDy = normalizeZero(dy * scale);
  return {
    x: normalizeZero(clampedDx / maxRadius),
    y: normalizeZero(clampedDy / maxRadius),
    clampedDx,
    clampedDy,
  };
}

export function isTouchCapableDevice(): boolean {
  if (typeof window === 'undefined') return false;
  if (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) {
    return true;
  }
  if ('ontouchstart' in window) {
    return true;
  }
  if (typeof window.matchMedia === 'function') {
    return Boolean(window.matchMedia('(pointer: coarse)')?.matches);
  }
  return false;
}

function prefersTouchControlsByDefault(): boolean {
  if (!isTouchCapableDevice() || typeof window === 'undefined') return false;
  if (typeof window.matchMedia === 'function') {
    const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
    const hoverUnavailable = window.matchMedia('(hover: none)').matches;
    return coarsePointer && hoverUnavailable;
  }
  return Math.max(window.innerWidth, window.innerHeight) <= 900;
}

export class TouchControlsController {
  private sink: TouchInputSink | null = null;
  private displayMode: TouchDisplayMode = 'auto';
  private touchDetected = false;
  private mobileActive = false;
  private firstGestureFired = false;
  private lastHudState: TouchControlsHudState | null = null;

  private root: HTMLElement | null = null;
  private joystick: HTMLElement | null = null;
  private knob: HTMLElement | null = null;
  private weaponLabel: HTMLElement | null = null;
  private specialLabel: HTMLElement | null = null;
  private specialCd: HTMLElement | null = null;
  private btnAttack: HTMLElement | null = null;
  private btnWeapon: HTMLElement | null = null;
  private btnSpecial: HTMLElement | null = null;
  private btnUltimate: HTMLElement | null = null;
  private btnDash: HTMLElement | null = null;
  private btnShoot: HTMLElement | null = null;
  private btnMute: HTMLElement | null = null;

  private joystickPointerId: number | null = null;
  private joystickOrigin: JoystickOrigin | null = null;
  private buttons: ButtonBinding[] = [];
  private cleanups: Array<() => void> = [];

  public attach(sink: TouchInputSink): void {
    if (typeof document === 'undefined' || typeof window === 'undefined') {
      return;
    }

    if (this.sink !== null) {
      this.detach();
    }

    const root = document.getElementById('touch-controls');
    if (!root) {
      return;
    }

    this.sink = sink;
    this.root = root;
    this.joystick = document.getElementById('touch-joystick');
    this.knob = document.getElementById('touch-joystick-knob');
    this.weaponLabel = document.getElementById('touch-weapon-label');
    this.specialLabel = document.getElementById('touch-special-label');
    this.specialCd = document.getElementById('touch-special-cd');
    this.btnAttack = document.getElementById('touch-btn-attack');
    this.btnWeapon = document.getElementById('touch-btn-weapon');
    this.btnSpecial = document.getElementById('touch-btn-special');
    this.btnUltimate = document.getElementById('touch-btn-ultimate');
    this.btnDash = document.getElementById('touch-btn-dash');
    this.btnShoot = document.getElementById('touch-btn-shoot');
    this.btnMute = document.getElementById('touch-btn-mute');

    this.setButtonGlyph(this.btnAttack, '⚔');
    this.setButtonGlyph(this.btnSpecial, '✦');
    this.setButtonGlyph(this.btnDash, '⚡');
    this.setButtonGlyph(this.btnShoot, '➤');

    if (this.btnUltimate) {
      this.btnUltimate.classList?.add('hidden');
      this.btnUltimate.classList?.remove('ult-ready-pop');
      this.btnUltimate.setAttribute?.('aria-hidden', 'true');
      this.btnUltimate.setAttribute?.('aria-disabled', 'true');
    }

    this.buttons = [];
    this.registerButton('touch-btn-attack', 'melee', null);
    this.registerButton('touch-btn-shoot', 'shoot', null);
    this.registerButton('touch-btn-dash', 'dash', null);
    this.registerButton('touch-btn-weapon', 'swapWeapon', null);
    this.registerButton('touch-btn-special', 'special', null);
    this.registerButton('touch-btn-ultimate', 'ultimate', null);
    this.registerButton('touch-btn-pause', 'pause', null);
    this.registerButton('touch-btn-mute', 'mute', null);

    this.mobileActive = false;
    this.touchDetected = false;
    this.firstGestureFired = false;

    const usePointerEvents = 'PointerEvent' in window;
    this.bindRootContextMenu(root);
    this.bindHybridTouchDetection();
    this.bindGlobalSafetyEvents();
    this.bindJoystickEvents(usePointerEvents);
    this.bindButtonEvents(usePointerEvents);

    if (prefersTouchControlsByDefault()) {
      this.touchDetected = true;
    }
    this.applyDisplayMode();
  }

  public detach(): void {
    for (const cleanup of this.cleanups) {
      cleanup();
    }
    this.cleanups = [];

    this.resetAllInputs();

    if (this.root) {
      this.root.classList.add('hidden');
      this.root.setAttribute('aria-hidden', 'true');
    }

    if (typeof document !== 'undefined') {
      document.body?.classList.remove('mobile-view');
    }

    if (this.btnAttack) {
      this.btnAttack.classList.remove('charging');
    }

    if (this.btnShoot) {
      this.btnShoot.classList.remove('charging');
    }

    if (this.btnWeapon) {
      this.btnWeapon.classList.remove('no-energy');
    }

    if (this.btnUltimate) {
      this.btnUltimate.classList?.add('hidden');
      this.btnUltimate.classList?.remove('ult-ready-pop');
      this.btnUltimate.setAttribute?.('aria-hidden', 'true');
      this.btnUltimate.setAttribute?.('aria-disabled', 'true');
      this.setDataAttribute(this.btnUltimate, 'character', undefined);
    }

    this.mobileActive = false;
    this.touchDetected = false;
    this.firstGestureFired = false;
    this.lastHudState = null;
    this.sink = null;
    this.root = null;
    this.joystick = null;
    this.knob = null;
    this.weaponLabel = null;
    this.specialLabel = null;
    this.specialCd = null;
    this.btnAttack = null;
    this.btnWeapon = null;
    this.btnSpecial = null;
    this.btnUltimate = null;
    this.btnDash = null;
    this.btnShoot = null;
    this.btnMute = null;
    this.buttons = [];
  }

  public isMobileActive(): boolean {
    return this.mobileActive;
  }

  public getDisplayMode(): TouchDisplayMode {
    return this.displayMode;
  }

  public setDisplayMode(mode: TouchDisplayMode): void {
    this.displayMode = mode;
    this.applyDisplayMode(mode === 'off');
  }

  public syncHudState(state: TouchControlsHudState): void {
    this.lastHudState = state;
    const shouldShow = state.visible && this.mobileActive;

    if (this.root) {
      this.root.classList.toggle('hidden', !shouldShow);
      this.root.setAttribute('aria-hidden', String(!shouldShow));
    }

    if (!shouldShow) {
      this.resetAllInputs();
    }

    if (this.btnAttack) {
      const charging =
        shouldShow &&
        Number.isFinite(state.weaponChargeRatio) &&
        (state.weaponChargeRatio ?? 0) > 0.08;
      this.btnAttack.classList.toggle('charging', charging);
    }

    if (this.btnShoot) {
      const magicCharging =
        shouldShow &&
        Number.isFinite(state.magicChargeRatio) &&
        (state.magicChargeRatio ?? 0) > 0.08;
      this.btnShoot.classList.toggle('charging', magicCharging);
      this.setDataAttribute(this.btnShoot, 'element', state.magicElement);
    }

    if (this.weaponLabel) {
      this.weaponLabel.textContent = WEAPON_LABELS[state.weapon];
    }
    this.btnWeapon?.setAttribute('aria-label', `Cambiar arma: ${WEAPON_LABELS[state.weapon]}`);
    this.btnAttack?.setAttribute('aria-label', `Atacar con ${WEAPON_LABELS[state.weapon]}`);
    this.btnDash?.setAttribute('aria-label', 'Dash evasivo');
    this.btnShoot?.setAttribute('aria-label', 'Disparar Goop (Mantener: Magia Elemental)');

    if (this.btnWeapon) {
      const onlyOneUnlocked =
        state.unlockedWeaponCount !== undefined && state.unlockedWeaponCount <= 1;
      this.btnWeapon.classList.toggle('no-energy', onlyOneUnlocked);
      this.btnWeapon.setAttribute('aria-disabled', String(onlyOneUnlocked));
    }

    const useClassAbilityMode = state.classAbilityReady !== undefined;
    const effectiveReady = useClassAbilityMode
      ? Boolean(state.classAbilityReady)
      : (state.magicReady ?? state.specialReady);
    const effectiveCooldownSec = useClassAbilityMode
      ? (state.classAbilityCooldownSec ?? 0)
      : (state.magicCooldownSec ?? state.specialCooldownSec);

    if (useClassAbilityMode) {
      if (this.specialLabel) {
        this.specialLabel.textContent = state.characterId
          ? CLASS_ABILITY_GLYPHS[state.characterId]
          : '✦';
        this.specialLabel.classList?.add('touch-symbol');
      }
      if (this.btnSpecial) {
        if (state.characterId) {
          const abilityLabel = `Habilidad de clase: ${CLASS_ABILITY_NAMES[state.characterId]}`;
          this.btnSpecial.setAttribute('aria-label', abilityLabel);
          this.btnSpecial.title = abilityLabel;
        }
        this.setDataAttribute(this.btnSpecial, 'character', state.characterId);
        this.setDataAttribute(this.btnSpecial, 'element', undefined);
      }
    } else {
      if (this.specialLabel) {
        this.specialLabel.textContent = '✦';
        this.specialLabel.classList?.add('touch-symbol');
      }
      if (this.btnSpecial) {
        const specialName = state.magicElement
          ? `Magia elemental ${MAGIC_ELEMENT_LABELS[state.magicElement]}`
          : `Ataque cargado ${SPECIAL_LABELS[state.weapon]}`;
        this.btnSpecial.setAttribute('aria-label', specialName);
        this.btnSpecial.title = specialName;
        this.setDataAttribute(this.btnSpecial, 'character', undefined);
        this.setDataAttribute(this.btnSpecial, 'element', state.magicElement);
      }
    }

    if (this.specialCd) {
      if (effectiveReady) {
        this.specialCd.textContent = '';
      } else {
        const sec = Math.max(0, Number.isFinite(effectiveCooldownSec) ? effectiveCooldownSec : 0);
        this.specialCd.textContent = sec > 0 ? `${sec.toFixed(1)}s` : '';
      }
    }

    if (this.btnSpecial) {
      this.btnSpecial.classList.toggle('on-cooldown', !effectiveReady);
      this.btnSpecial.setAttribute('aria-disabled', String(!effectiveReady));
    }

    const showUlt = shouldShow && Boolean(state.ultimateReady);
    if (this.btnUltimate) {
      this.btnUltimate.classList?.toggle('hidden', !showUlt);
      this.btnUltimate.classList?.toggle('ult-ready-pop', showUlt);
      this.btnUltimate.setAttribute?.('aria-hidden', String(!showUlt));
      this.btnUltimate.setAttribute?.('aria-disabled', String(!showUlt));
      if (showUlt && state.characterId) {
        this.setButtonGlyph(this.btnUltimate, ULTIMATE_GLYPHS[state.characterId]);
        this.setDataAttribute(this.btnUltimate, 'character', state.characterId);
        this.btnUltimate.setAttribute?.(
          'aria-label',
          `Definitiva lista: ${CHARACTER_LABELS[state.characterId]}`,
        );
      } else {
        if (showUlt) {
          this.setButtonGlyph(this.btnUltimate, '★');
          this.btnUltimate.setAttribute?.('aria-label', 'Definitiva lista');
        } else {
          this.btnUltimate.setAttribute?.('aria-label', 'Habilidad Definitiva');
          this.clearActionButtonState('ultimate');
        }
        this.setDataAttribute(this.btnUltimate, 'character', undefined);
      }
    }

    if (this.btnDash) {
      this.btnDash.classList.toggle('on-cooldown', !state.dashReady);
      this.btnDash.setAttribute('aria-disabled', String(!state.dashReady));
    }

    if (this.btnShoot) {
      this.btnShoot.classList.toggle('no-energy', !state.canShoot);
      this.btnShoot.setAttribute('aria-disabled', String(!state.canShoot));
    }

    if (this.btnMute) {
      this.btnMute.textContent = state.muted ? 'MUTE' : 'SFX';
      this.btnMute.classList.toggle('muted', state.muted);
      this.btnMute.setAttribute('aria-pressed', String(state.muted));
    }
  }

  private registerButton(elementId: string, action: TouchAction, repeatMs: number | null): void {
    const el = document.getElementById(elementId);
    if (!el) return;
    this.buttons.push({
      action,
      el,
      repeatMs,
      activeIds: new Set<number>(),
      intervalId: null,
      held: false,
    });
  }

  private setDataAttribute(el: HTMLElement, name: string, value: string | undefined): void {
    const attrName = `data-${name}`;
    if (value) {
      if (el.dataset) {
        el.dataset[name] = value;
      }
      el.setAttribute?.(attrName, value);
    } else {
      if (el.dataset) {
        delete el.dataset[name];
      }
      el.removeAttribute?.(attrName);
    }
  }

  private setButtonGlyph(button: HTMLElement | null, glyph: string): void {
    if (!button || typeof button.querySelector !== 'function') {
      return;
    }
    const mainLabel = button.querySelector<HTMLElement>('.touch-btn-main');
    if (mainLabel) {
      mainLabel.textContent = glyph;
      mainLabel.classList?.add('touch-symbol');
    }
  }

  private computeMobileActive(): boolean {
    if (this.displayMode === 'on') return true;
    if (this.displayMode === 'off') return false;
    return this.touchDetected || prefersTouchControlsByDefault();
  }

  private applyDisplayMode(forceResetWhenInactive = false): void {
    if (this.sink === null) return;

    const wasActive = this.mobileActive;
    this.mobileActive = this.computeMobileActive();

    if (typeof document !== 'undefined') {
      document.body?.classList.toggle(
        'mobile-view',
        this.mobileActive || prefersTouchControlsByDefault(),
      );
    }

    if (this.mobileActive && this.displayMode === 'auto') {
      this.sink.setTouchMode(true);
    }

    if (this.lastHudState) {
      this.syncHudState(this.lastHudState);
    } else if (!this.mobileActive && (wasActive || forceResetWhenInactive)) {
      if (this.root) {
        this.root.classList.add('hidden');
        this.root.setAttribute('aria-hidden', 'true');
      }
      this.resetAllInputs();
    }
  }

  private handleTouchDetected(): void {
    this.touchDetected = true;
    if (this.displayMode === 'off') {
      return;
    }
    if (!this.mobileActive) {
      this.mobileActive = true;
      if (typeof document !== 'undefined') {
        document.body?.classList.add('mobile-view');
      }
      this.sink?.setTouchMode(true);
      if (this.lastHudState) {
        this.syncHudState(this.lastHudState);
      }
    } else if (this.displayMode === 'on') {
      this.sink?.setTouchMode(true);
    }
  }

  private fireFirstGesture(): void {
    if (this.firstGestureFired) return;
    this.firstGestureFired = true;
    this.sink?.onFirstGesture?.();
  }

  private addListener(
    target: EventTarget,
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: AddEventListenerOptions,
  ): void {
    target.addEventListener(type, listener, options);
    this.cleanups.push(() => {
      target.removeEventListener(type, listener, options);
    });
  }

  private bindRootContextMenu(root: HTMLElement): void {
    this.addListener(root, 'contextmenu', (event: Event) => {
      preventEventDefault(event);
    });
  }

  private bindHybridTouchDetection(): void {
    this.addListener(
      window,
      'touchstart',
      () => {
        this.handleTouchDetected();
        this.fireFirstGesture();
      },
      { passive: true },
    );
  }

  private bindGlobalSafetyEvents(): void {
    this.addListener(window, 'blur', () => {
      this.resetAllInputs();
    });

    this.addListener(document, 'visibilitychange', () => {
      if (document.hidden) {
        this.resetAllInputs();
      }
    });
  }

  private bindJoystickEvents(usePointerEvents: boolean): void {
    const joystick = this.joystick;
    if (!joystick) return;

    if (usePointerEvents) {
      this.addListener(
        joystick,
        'pointerdown',
        (event: Event) => {
          const pe = event as PointerEvent;
          preventEventDefault(pe);
          if (pe.pointerType === 'touch') {
            this.handleTouchDetected();
          }
          this.fireFirstGesture();
          if (this.joystickPointerId !== null) return;
          this.capturePointerSafe(joystick, pe.pointerId);
          this.startJoystick(pe.pointerId, pe.clientX, pe.clientY);
        },
        { passive: false },
      );

      this.addListener(
        window,
        'pointermove',
        (event: Event) => {
          const pe = event as PointerEvent;
          if (this.joystickPointerId !== pe.pointerId) return;
          preventEventDefault(pe);
          this.updateJoystick(pe.clientX, pe.clientY);
        },
        { passive: false },
      );

      const handlePointerEnd = (event: Event) => {
        const pe = event as PointerEvent;
        if (this.joystickPointerId !== pe.pointerId) return;
        this.releasePointerSafe(joystick, pe.pointerId);
        this.resetJoystick();
      };

      this.addListener(window, 'pointerup', handlePointerEnd);
      this.addListener(window, 'pointercancel', handlePointerEnd);
      this.addListener(joystick, 'lostpointercapture', handlePointerEnd);
      return;
    }

    this.addListener(
      joystick,
      'touchstart',
      (event: Event) => {
        const te = event as TouchEvent;
        preventEventDefault(te);
        this.handleTouchDetected();
        this.fireFirstGesture();
        if (this.joystickPointerId !== null) return;
        const touch = te.changedTouches?.[0];
        if (!touch) return;
        this.startJoystick(touch.identifier, touch.clientX, touch.clientY);
      },
      { passive: false },
    );

    this.addListener(
      window,
      'touchmove',
      (event: Event) => {
        if (this.joystickPointerId === null) return;
        const te = event as TouchEvent;
        const touch = this.findTouchById(te.changedTouches, this.joystickPointerId);
        if (!touch) return;
        preventEventDefault(te);
        this.updateJoystick(touch.clientX, touch.clientY);
      },
      { passive: false },
    );

    const handleTouchEnd = (event: Event) => {
      if (this.joystickPointerId === null) return;
      const te = event as TouchEvent;
      if (!this.findTouchById(te.changedTouches, this.joystickPointerId)) return;
      this.resetJoystick();
    };

    this.addListener(window, 'touchend', handleTouchEnd);
    this.addListener(window, 'touchcancel', handleTouchEnd);
  }

  private bindButtonEvents(usePointerEvents: boolean): void {
    for (const button of this.buttons) {
      if (usePointerEvents) {
        this.addListener(
          button.el,
          'pointerdown',
          (event: Event) => {
            const pe = event as PointerEvent;
            preventEventDefault(pe);
            if (pe.pointerType === 'touch') {
              this.handleTouchDetected();
            }
            this.fireFirstGesture();
            this.capturePointerSafe(button.el, pe.pointerId);
            this.pressButton(button, pe.pointerId);
          },
          { passive: false },
        );

        const handlePointerEnd = (event: Event) => {
          const pe = event as PointerEvent;
          if (!button.activeIds.has(pe.pointerId)) return;
          this.releasePointerSafe(button.el, pe.pointerId);
          this.releaseButton(button, pe.pointerId);
        };

        this.addListener(window, 'pointerup', handlePointerEnd);
        this.addListener(window, 'pointercancel', handlePointerEnd);
        this.addListener(button.el, 'lostpointercapture', handlePointerEnd);
        continue;
      }

      this.addListener(
        button.el,
        'touchstart',
        (event: Event) => {
          const te = event as TouchEvent;
          preventEventDefault(te);
          this.handleTouchDetected();
          this.fireFirstGesture();
          const list = te.changedTouches;
          if (!list) return;
          for (let i = 0; i < list.length; i += 1) {
            this.pressButton(button, list[i].identifier);
          }
        },
        { passive: false },
      );

      const handleTouchEnd = (event: Event) => {
        const te = event as TouchEvent;
        const list = te.changedTouches;
        if (!list) return;
        for (let i = 0; i < list.length; i += 1) {
          this.releaseButton(button, list[i].identifier);
        }
      };

      this.addListener(window, 'touchend', handleTouchEnd);
      this.addListener(window, 'touchcancel', handleTouchEnd);
    }
  }

  private startJoystick(id: number, clientX: number, clientY: number): void {
    const joystick = this.joystick;
    if (!joystick) return;
    const rect =
      typeof joystick.getBoundingClientRect === 'function'
        ? joystick.getBoundingClientRect()
        : { left: 0, top: 0, width: 0, height: 0 };
    const minSide = Math.min(rect.width, rect.height);
    this.joystickOrigin = {
      cx: rect.left + rect.width / 2,
      cy: rect.top + rect.height / 2,
      maxRadius: minSide > 0 ? minSide * 0.4 : 0,
    };
    this.joystickPointerId = id;
    joystick.classList.add('pressed');
    this.updateJoystick(clientX, clientY);
  }

  private updateJoystick(clientX: number, clientY: number): void {
    const origin = this.joystickOrigin;
    if (!origin) return;
    const vec = computeJoystickVector(clientX - origin.cx, clientY - origin.cy, origin.maxRadius);
    if (this.knob?.style) {
      this.knob.style.transform = `translate3d(${vec.clampedDx}px, ${vec.clampedDy}px, 0px)`;
    }
    this.sink?.setVirtualMove(vec.x, vec.y);
  }

  private resetJoystick(): void {
    this.joystickPointerId = null;
    this.joystickOrigin = null;
    this.joystick?.classList.remove('pressed');
    if (this.knob?.style) {
      this.knob.style.transform = 'translate3d(0px, 0px, 0px)';
    }
    this.sink?.setVirtualMove(0, 0);
  }

  private pressButton(button: ButtonBinding, id: number): void {
    if (button.activeIds.has(id)) return;
    const wasIdle = button.activeIds.size === 0;
    button.activeIds.add(id);

    if (!wasIdle) return;

    button.held = true;
    button.el.classList.add('pressed');
    this.sink?.pressVirtualAction(button.action);
    this.sink?.setVirtualActionHeld?.(button.action, true);

    if (button.repeatMs !== null) {
      button.intervalId = setInterval(() => {
        this.sink?.pressVirtualAction(button.action);
      }, button.repeatMs);
    }
  }

  private releaseButton(button: ButtonBinding, id: number): void {
    if (!button.activeIds.delete(id)) return;
    if (button.activeIds.size > 0) return;
    this.clearButtonState(button);
  }

  private clearButtonState(button: ButtonBinding): void {
    const wasHeld = button.held;
    button.held = false;
    button.activeIds.clear();
    if (button.intervalId !== null) {
      clearInterval(button.intervalId);
      button.intervalId = null;
    }
    button.el.classList?.remove('pressed');
    if (wasHeld) {
      this.sink?.setVirtualActionHeld?.(button.action, false);
    }
  }

  private clearActionButtonState(action: TouchAction): void {
    for (const button of this.buttons) {
      if (button.action === action) {
        this.clearButtonState(button);
      }
    }
  }

  private resetAllInputs(): void {
    this.resetJoystick();
    for (const button of this.buttons) {
      this.clearButtonState(button);
    }
  }

  private capturePointerSafe(el: HTMLElement, pointerId: number): void {
    try {
      el.setPointerCapture?.(pointerId);
    } catch {
      // Synthetic events or detached nodes may throw; global window listeners still track release.
    }
  }

  private releasePointerSafe(el: HTMLElement, pointerId: number): void {
    try {
      el.releasePointerCapture?.(pointerId);
    } catch {
      // Ignore release failures when capture was never established.
    }
  }

  private findTouchById(touches: TouchList | undefined, id: number): Touch | null {
    if (!touches) return null;
    for (let i = 0; i < touches.length; i += 1) {
      if (touches[i].identifier === id) {
        return touches[i];
      }
    }
    return null;
  }
}
