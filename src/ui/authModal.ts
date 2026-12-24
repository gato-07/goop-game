import { loginAccount, registerAccount, type UserProfile } from '../services/accountApi';

export type AuthModalTab = 'login' | 'register';

export interface AuthModalCallbacks {
  onAuthenticated: (user: UserProfile) => void;
  onGuestContinue: () => void;
}

export class AuthModalController {
  private readonly overlay: HTMLElement | null;
  private readonly form: HTMLFormElement | null;
  private readonly tabLogin: HTMLButtonElement | null;
  private readonly tabRegister: HTMLButtonElement | null;
  private readonly usernameInput: HTMLInputElement | null;
  private readonly passwordInput: HTMLInputElement | null;
  private readonly errorEl: HTMLElement | null;
  private readonly submitBtn: HTMLButtonElement | null;
  private readonly guestBtn: HTMLButtonElement | null;

  private activeTab: AuthModalTab = 'login';
  private openState = false;
  private submitting = false;
  private callbacks: AuthModalCallbacks = {
    onAuthenticated: () => {},
    onGuestContinue: () => {},
  };

  constructor() {
    this.overlay = document.getElementById('auth-modal');
    this.form = document.getElementById('auth-form') as HTMLFormElement | null;
    this.tabLogin = document.getElementById('auth-tab-login') as HTMLButtonElement | null;
    this.tabRegister = document.getElementById('auth-tab-register') as HTMLButtonElement | null;
    this.usernameInput = document.getElementById('auth-username') as HTMLInputElement | null;
    this.passwordInput = document.getElementById('auth-password') as HTMLInputElement | null;
    this.errorEl = document.getElementById('auth-error');
    this.submitBtn = document.getElementById('auth-submit') as HTMLButtonElement | null;
    this.guestBtn = document.getElementById('auth-guest') as HTMLButtonElement | null;

    this.tabLogin?.addEventListener('click', () => this.setTab('login'));
    this.tabRegister?.addEventListener('click', () => this.setTab('register'));
    this.guestBtn?.addEventListener('click', () => {
      if (this.submitting) return;
      this.close();
      this.callbacks.onGuestContinue();
    });
    this.form?.addEventListener('submit', (e) => {
      e.preventDefault();
      void this.handleSubmit();
    });
  }

  public setCallbacks(callbacks: AuthModalCallbacks): void {
    this.callbacks = callbacks;
  }

  public isOpen(): boolean {
    return this.openState;
  }

  public open(tab: AuthModalTab = 'login', prefillUsername?: string): void {
    if (!this.overlay) return;
    this.setTab(tab);
    this.setError('');
    if (this.usernameInput && prefillUsername !== undefined) {
      this.usernameInput.value = prefillUsername;
    }
    if (this.passwordInput) {
      this.passwordInput.value = '';
    }
    this.overlay.classList.remove('hidden');
    this.openState = true;
    const target =
      this.usernameInput && !this.usernameInput.value ? this.usernameInput : this.passwordInput;
    target?.focus();
  }

  public close(): void {
    if (!this.overlay) return;
    this.overlay.classList.add('hidden');
    this.openState = false;
    this.setSubmitting(false);
    this.setError('');
  }

  private setTab(tab: AuthModalTab): void {
    this.activeTab = tab;
    const isLogin = tab === 'login';
    this.tabLogin?.classList.toggle('active', isLogin);
    this.tabLogin?.setAttribute('aria-selected', String(isLogin));
    this.tabRegister?.classList.toggle('active', !isLogin);
    this.tabRegister?.setAttribute('aria-selected', String(!isLogin));
    if (this.passwordInput) {
      this.passwordInput.autocomplete = isLogin ? 'current-password' : 'new-password';
    }
    if (this.submitBtn && !this.submitting) {
      this.submitBtn.textContent = isLogin ? 'Entrar' : 'Crear cuenta y entrar';
    }
    this.setError('');
  }

  private setError(message: string): void {
    if (this.errorEl) {
      this.errorEl.textContent = message;
    }
  }

  private setSubmitting(busy: boolean): void {
    this.submitting = busy;
    if (this.submitBtn) {
      this.submitBtn.disabled = busy;
      this.submitBtn.textContent = busy
        ? 'Conectando...'
        : this.activeTab === 'login'
          ? 'Entrar'
          : 'Crear cuenta y entrar';
    }
    if (this.guestBtn) this.guestBtn.disabled = busy;
    if (this.usernameInput) this.usernameInput.disabled = busy;
    if (this.passwordInput) this.passwordInput.disabled = busy;
  }

  private async handleSubmit(): Promise<void> {
    if (this.submitting || !this.usernameInput || !this.passwordInput) return;

    const username = this.usernameInput.value.trim();
    const password = this.passwordInput.value;

    if (/^[=+\-@\t\r\n]/.test(username)) {
      this.setError('El nick no puede comenzar con símbolos especiales.');
      return;
    }
    if (username.length < 3 || username.length > 16) {
      this.setError('El nick debe tener entre 3 y 16 caracteres.');
      return;
    }
    if (password.length < 4 || password.length > 64) {
      this.setError('La contraseña debe tener entre 4 y 64 caracteres.');
      return;
    }

    this.setError('');
    this.setSubmitting(true);
    try {
      const result =
        this.activeTab === 'login'
          ? await loginAccount(username, password)
          : await registerAccount(username, password);

      if (!result.ok || !result.user) {
        this.setError(result.error ?? 'No se pudo completar la operación.');
        return;
      }

      this.close();
      this.callbacks.onAuthenticated(result.user);
    } finally {
      this.setSubmitting(false);
    }
  }
}
