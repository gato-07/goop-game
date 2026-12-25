import {
  CHARACTER_CATALOG,
  DEFAULT_CHARACTER_ID,
  isCharacterId,
  type CharacterId,
} from '../systems/characters';

export interface CoopLobbySlotView {
  id: string;
  slotIndex: 0 | 1 | 2 | 3;
  name: string;
  nameColor: string;
  isHost: boolean;
  ready: boolean;
  connected: boolean;
  characterId?: CharacterId;
}

export interface CoopLobbyRoomView {
  roomCode: string;
  isHost: boolean;
  localPlayerId: string;
  localCharacterId?: CharacterId;
  players: CoopLobbySlotView[];
  canStart: boolean;
}

export interface CoopLobbyCallbacks {
  onCreateRoom: (nickname: string) => void;
  onJoinRoom: (roomCode: string, nickname: string) => void;
  onToggleReady: () => void;
  onSelectCharacter?: (characterId: CharacterId) => void;
  onStartMatch: () => void;
  onLeaveRoom: () => void;
  onClose: () => void;
}

const MAX_SLOTS = 4;

export function readRoomCodeFromUrl(): string | null {
  if (typeof window === 'undefined' || !window.location) {
    return null;
  }
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('room');
    if (!raw) {
      return null;
    }
    const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    return cleaned.length > 0 ? cleaned : null;
  } catch {
    return null;
  }
}

async function copyTextWithFallback(text: string): Promise<boolean> {
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }

  if (typeof document === 'undefined' || !document.body) {
    return false;
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', 'true');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  textarea.style.pointerEvents = 'none';
  document.body.appendChild(textarea);
  textarea.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  } finally {
    document.body.removeChild(textarea);
  }
  return ok;
}

export class CoopLobbyModalController {
  private readonly modalEl: HTMLElement | null;
  private readonly entryViewEl: HTMLElement | null;
  private readonly roomViewEl: HTMLElement | null;
  private readonly nicknameInput: HTMLInputElement | null;
  private readonly roomCodeInput: HTMLInputElement | null;
  private readonly createBtn: HTMLButtonElement | null;
  private readonly joinBtn: HTMLButtonElement | null;
  private readonly roomCodeDisplayEl: HTMLElement | null;
  private readonly copyCodeBtn: HTMLButtonElement | null;
  private readonly copyLinkBtn: HTMLButtonElement | null;
  private readonly characterPickerEl: HTMLElement | null;
  private readonly characterButtons: HTMLButtonElement[];
  private readonly playerListEl: HTMLElement | null;
  private readonly readyBtn: HTMLButtonElement | null;
  private readonly startBtn: HTMLButtonElement | null;
  private readonly leaveBtn: HTMLButtonElement | null;
  private readonly closeBtn: HTMLButtonElement | null;
  private readonly statusEl: HTMLElement | null;
  private readonly errorEl: HTMLElement | null;

  private callbacks: CoopLobbyCallbacks | null = null;
  private openState = false;
  private loading = false;
  private currentRoomCode = '';
  private currentCanStart = false;
  private currentCharacterId: CharacterId = DEFAULT_CHARACTER_ID;

  constructor() {
    if (typeof document === 'undefined') {
      this.modalEl = null;
      this.entryViewEl = null;
      this.roomViewEl = null;
      this.nicknameInput = null;
      this.roomCodeInput = null;
      this.createBtn = null;
      this.joinBtn = null;
      this.roomCodeDisplayEl = null;
      this.copyCodeBtn = null;
      this.copyLinkBtn = null;
      this.characterPickerEl = null;
      this.characterButtons = [];
      this.playerListEl = null;
      this.readyBtn = null;
      this.startBtn = null;
      this.leaveBtn = null;
      this.closeBtn = null;
      this.statusEl = null;
      this.errorEl = null;
      return;
    }

    this.modalEl = document.getElementById('coop-modal');
    this.entryViewEl = document.getElementById('coop-entry-view');
    this.roomViewEl = document.getElementById('coop-room-view');
    this.nicknameInput = document.getElementById('coop-nickname') as HTMLInputElement | null;
    this.roomCodeInput = document.getElementById('coop-room-code-input') as HTMLInputElement | null;
    this.createBtn = document.getElementById('coop-btn-create') as HTMLButtonElement | null;
    this.joinBtn = document.getElementById('coop-btn-join') as HTMLButtonElement | null;
    this.roomCodeDisplayEl = document.getElementById('coop-room-code-display');
    this.copyCodeBtn = document.getElementById('coop-btn-copy-code') as HTMLButtonElement | null;
    this.copyLinkBtn = document.getElementById('coop-btn-copy-link') as HTMLButtonElement | null;
    this.characterPickerEl = document.getElementById('coop-character-picker');
    this.characterButtons = this.characterPickerEl
      ? Array.from(this.characterPickerEl.querySelectorAll<HTMLButtonElement>('.coop-class-btn'))
      : [];
    this.playerListEl = document.getElementById('coop-player-list');
    this.readyBtn = document.getElementById('coop-btn-ready') as HTMLButtonElement | null;
    this.startBtn = document.getElementById('coop-btn-start') as HTMLButtonElement | null;
    this.leaveBtn = document.getElementById('coop-btn-leave') as HTMLButtonElement | null;
    this.closeBtn = document.getElementById('coop-btn-close') as HTMLButtonElement | null;
    this.statusEl = document.getElementById('coop-status');
    this.errorEl = document.getElementById('coop-error');

    this.bindEvents();
  }

  public setCallbacks(cb: CoopLobbyCallbacks): void {
    this.callbacks = cb;
  }

  public open(defaultNickname?: string, prefillRoomCode?: string): void {
    this.openState = true;
    if (!this.modalEl) {
      return;
    }

    if (this.nicknameInput && defaultNickname !== undefined && this.nicknameInput.value.trim() === '') {
      this.nicknameInput.value = defaultNickname.trim().slice(0, 18);
    }

    if (this.roomCodeInput && prefillRoomCode !== undefined) {
      this.roomCodeInput.value = prefillRoomCode.trim().toUpperCase().slice(0, 6);
    }

    this.setError('');
    this.modalEl.classList.remove('hidden');
    this.modalEl.setAttribute('aria-hidden', 'false');

    if (prefillRoomCode && this.roomCodeInput) {
      this.roomCodeInput.focus();
    } else if (this.nicknameInput && !this.nicknameInput.value.trim()) {
      this.nicknameInput.focus();
    }
  }

  public close(): void {
    this.openState = false;
    if (!this.modalEl) {
      return;
    }
    this.modalEl.classList.add('hidden');
    this.modalEl.setAttribute('aria-hidden', 'true');
  }

  public isOpen(): boolean {
    return this.openState;
  }

  public showEntry(): void {
    this.currentRoomCode = '';
    this.currentCanStart = false;
    if (this.entryViewEl) {
      this.entryViewEl.classList.remove('hidden');
    }
    if (this.roomViewEl) {
      this.roomViewEl.classList.add('hidden');
    }
    this.setError('');
    this.setStatus('');
    this.applyDisabledState();
  }

  public showRoom(room: CoopLobbyRoomView): void {
    this.currentRoomCode = room.roomCode;
    this.currentCanStart = room.canStart;

    if (this.entryViewEl) {
      this.entryViewEl.classList.add('hidden');
    }
    if (this.roomViewEl) {
      this.roomViewEl.classList.remove('hidden');
    }
    if (this.roomCodeDisplayEl) {
      this.roomCodeDisplayEl.textContent = room.roomCode;
    }

    this.renderPlayerList(room);

    const localSlot = room.players.find((p) => p.id === room.localPlayerId);
    const selectedChar = isCharacterId(room.localCharacterId)
      ? room.localCharacterId
      : isCharacterId(localSlot?.characterId)
        ? localSlot.characterId
        : this.currentCharacterId;
    this.updateCharacterPicker(selectedChar);
    if (this.readyBtn) {
      if (room.isHost) {
        this.readyBtn.classList.add('hidden');
      } else {
        this.readyBtn.classList.remove('hidden');
        const isReady = Boolean(localSlot?.ready);
        this.readyBtn.textContent = isReady ? '✓ Listo (Cancelar)' : 'Marcar Listo';
        this.readyBtn.classList.toggle('is-ready', isReady);
      }
    }

    if (this.startBtn) {
      if (room.isHost) {
        this.startBtn.classList.remove('hidden');
      } else {
        this.startBtn.classList.add('hidden');
      }
    }

    this.applyDisabledState();
  }

  public setLoading(loading: boolean, statusText?: string): void {
    this.loading = loading;
    if (statusText !== undefined) {
      this.setStatus(statusText);
    }
    this.applyDisabledState();
  }

  public setError(message: string): void {
    if (this.errorEl) {
      this.errorEl.textContent = message;
    }
  }

  public setStatus(message: string): void {
    if (this.statusEl) {
      this.statusEl.textContent = message;
    }
  }

  private bindEvents(): void {
    this.closeBtn?.addEventListener('click', () => {
      this.close();
      this.callbacks?.onClose();
    });

    this.roomCodeInput?.addEventListener('input', () => {
      if (!this.roomCodeInput) {
        return;
      }
      const cleaned = this.roomCodeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      if (this.roomCodeInput.value !== cleaned) {
        this.roomCodeInput.value = cleaned;
      }
    });

    this.roomCodeInput?.addEventListener('keydown', (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.triggerJoin();
      }
    });

    this.createBtn?.addEventListener('click', () => {
      if (this.loading) {
        return;
      }
      this.setError('');
      const nickname = this.getNickname();
      this.callbacks?.onCreateRoom(nickname);
    });

    this.joinBtn?.addEventListener('click', () => {
      this.triggerJoin();
    });

    this.readyBtn?.addEventListener('click', () => {
      if (this.loading) {
        return;
      }
      this.setError('');
      this.callbacks?.onToggleReady();
    });

    this.startBtn?.addEventListener('click', () => {
      if (this.loading || !this.currentCanStart) {
        return;
      }
      this.setError('');
      this.callbacks?.onStartMatch();
    });

    this.leaveBtn?.addEventListener('click', () => {
      if (this.loading) {
        return;
      }
      this.setError('');
      this.callbacks?.onLeaveRoom();
    });

    this.copyCodeBtn?.addEventListener('click', () => {
      if (!this.currentRoomCode) {
        return;
      }
      void copyTextWithFallback(this.currentRoomCode).then((ok) => {
        this.setStatus(
          ok
            ? `ID ${this.currentRoomCode} copiado al portapapeles.`
            : 'No se pudo copiar el ID automáticamente.',
        );
      });
    });

    this.copyLinkBtn?.addEventListener('click', () => {
      if (!this.currentRoomCode || typeof window === 'undefined' || !window.location) {
        return;
      }
      const url = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(this.currentRoomCode)}`;
      void copyTextWithFallback(url).then((ok) => {
        this.setStatus(
          ok
            ? 'Enlace de invitación copiado al portapapeles.'
            : 'No se pudo copiar el enlace automáticamente.',
        );
      });
    });

    for (const btn of this.characterButtons) {
      const charRaw = btn.dataset.character;
      if (isCharacterId(charRaw)) {
        const meta = CHARACTER_CATALOG[charRaw];
        btn.style.setProperty('--class-color', meta.color);
        btn.style.setProperty('--class-accent', meta.accent);
      }
      btn.addEventListener('click', () => {
        if (this.loading) {
          return;
        }
        const selected = btn.dataset.character;
        if (!isCharacterId(selected)) {
          return;
        }
        this.setError('');
        this.updateCharacterPicker(selected);
        this.callbacks?.onSelectCharacter?.(selected);
      });
    }
  }

  private updateCharacterPicker(selectedId: CharacterId): void {
    this.currentCharacterId = selectedId;
    for (const btn of this.characterButtons) {
      const btnChar = btn.dataset.character;
      if (isCharacterId(btnChar)) {
        const meta = CHARACTER_CATALOG[btnChar];
        btn.style.setProperty('--class-color', meta.color);
        btn.style.setProperty('--class-accent', meta.accent);
      }
      const isSelected = btnChar === selectedId;
      btn.classList.toggle('is-selected', isSelected);
      btn.setAttribute('aria-checked', isSelected ? 'true' : 'false');
    }
  }

  private getNickname(): string {
    return (this.nicknameInput?.value ?? '').trim().slice(0, 18);
  }

  private triggerJoin(): void {
    if (this.loading) {
      return;
    }
    const code = (this.roomCodeInput?.value ?? '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 6);
    if (code.length < 4) {
      this.setError('Ingresa un ID de sala válido (mínimo 4 caracteres).');
      return;
    }
    this.setError('');
    this.callbacks?.onJoinRoom(code, this.getNickname());
  }

  private applyDisabledState(): void {
    if (this.nicknameInput) {
      this.nicknameInput.disabled = this.loading;
    }
    if (this.roomCodeInput) {
      this.roomCodeInput.disabled = this.loading;
    }
    if (this.createBtn) {
      this.createBtn.disabled = this.loading;
    }
    if (this.joinBtn) {
      this.joinBtn.disabled = this.loading;
    }
    if (this.readyBtn) {
      this.readyBtn.disabled = this.loading;
    }
    if (this.startBtn) {
      this.startBtn.disabled = this.loading || !this.currentCanStart;
    }
    if (this.leaveBtn) {
      this.leaveBtn.disabled = this.loading;
    }
    for (const btn of this.characterButtons) {
      btn.disabled = this.loading;
    }
  }

  private renderPlayerList(room: CoopLobbyRoomView): void {
    if (!this.playerListEl || typeof document === 'undefined') {
      return;
    }

    while (this.playerListEl.firstChild) {
      this.playerListEl.removeChild(this.playerListEl.firstChild);
    }

    const bySlot = new Map<number, CoopLobbySlotView>();
    for (let i = 0; i < room.players.length; i += 1) {
      const p = room.players[i];
      bySlot.set(p.slotIndex, p);
    }

    for (let slotIndex = 0; slotIndex < MAX_SLOTS; slotIndex += 1) {
      const slot = bySlot.get(slotIndex);
      const li = document.createElement('li');
      li.className = 'coop-player-row';

      if (!slot) {
        li.classList.add('is-empty');
        const emptyLabel = document.createElement('span');
        emptyLabel.className = 'coop-player-empty-label';
        emptyLabel.textContent = `Espacio ${slotIndex + 1} · Disponible`;
        li.appendChild(emptyLabel);
        this.playerListEl.appendChild(li);
        continue;
      }

      if (!slot.connected) {
        li.classList.add('is-disconnected');
      }

      const left = document.createElement('div');
      left.className = 'coop-player-left';

      const dot = document.createElement('span');
      dot.className = 'coop-player-dot';
      dot.style.backgroundColor = slot.nameColor;
      dot.style.color = slot.nameColor;

      const nameEl = document.createElement('span');
      nameEl.className = 'coop-player-name';
      nameEl.style.color = slot.nameColor;
      nameEl.textContent =
        slot.id === room.localPlayerId ? `${slot.name} (Tú)` : slot.name;

      left.appendChild(dot);
      left.appendChild(nameEl);

      const classId = isCharacterId(slot.characterId) ? slot.characterId : DEFAULT_CHARACTER_ID;
      const classMeta = CHARACTER_CATALOG[classId];
      const classBadge = document.createElement('span');
      classBadge.className = 'coop-player-class-badge';
      classBadge.style.borderColor = classMeta.color;
      classBadge.style.color = classMeta.color;

      const classDot = document.createElement('span');
      classDot.className = 'coop-player-class-dot';
      classDot.style.backgroundColor = classMeta.color;

      const classLabel = document.createElement('span');
      classLabel.textContent = classMeta.name;

      classBadge.appendChild(classDot);
      classBadge.appendChild(classLabel);
      left.appendChild(classBadge);

      const badges = document.createElement('div');
      badges.className = 'coop-player-badges';

      if (slot.isHost) {
        const hostBadge = document.createElement('span');
        hostBadge.className = 'coop-badge coop-badge-host';
        hostBadge.textContent = 'Host';
        badges.appendChild(hostBadge);
      }

      const statusBadge = document.createElement('span');
      if (!slot.connected) {
        statusBadge.className = 'coop-badge coop-badge-offline';
        statusBadge.textContent = 'Desconectado';
      } else if (slot.isHost || slot.ready) {
        statusBadge.className = 'coop-badge coop-badge-ready';
        statusBadge.textContent = 'Listo';
      } else {
        statusBadge.className = 'coop-badge coop-badge-waiting';
        statusBadge.textContent = 'Esperando';
      }
      badges.appendChild(statusBadge);

      li.appendChild(left);
      li.appendChild(badges);
      this.playerListEl.appendChild(li);
    }
  }
}
