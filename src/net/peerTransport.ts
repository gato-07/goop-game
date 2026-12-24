import Peer, { type DataConnection } from 'peerjs';
import {
  generateRoomCode,
  isNetMessage,
  isValidRoomCode,
  normalizeRoomCode,
  roomCodeToPeerId,
  type NetMessage,
} from './protocol';

const MAX_HOST_ID_RETRIES = 3;
const JOIN_TIMEOUT_MS = 12_000;

const PEER_OPTIONS = {
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
    ],
  },
};

export interface CoopTransportCallbacks {
  onHostReady?: (roomCode: string, peerId: string) => void;
  onGuestConnected?: (peerId: string) => void;
  onGuestDisconnected?: (peerId: string) => void;
  onConnectedToHost?: (hostPeerId: string, myPeerId: string) => void;
  onDisconnectedFromHost?: (reason: string) => void;
  onMessage?: (fromPeerId: string, msg: NetMessage) => void;
  onError?: (message: string) => void;
}

function mapPeerError(err: unknown, role: 'host' | 'client'): string {
  const errType =
    typeof err === 'object' && err !== null && 'type' in err
      ? String((err as { type?: unknown }).type)
      : '';

  switch (errType) {
    case 'peer-unavailable':
      return 'No se encontró ninguna sala con ese código. Verifica el código e intenta de nuevo.';
    case 'unavailable-id':
      return 'Ese código de sala ya está en uso. Intenta crear la sala nuevamente.';
    case 'network':
      return 'Error de red al conectar con el servidor de señalización.';
    case 'server-error':
      return 'El servidor de señalización no está disponible en este momento.';
    case 'socket-error':
    case 'socket-closed':
      return 'Se perdió la conexión con el servidor de señalización.';
    case 'browser-incompatible':
      return 'Tu navegador no soporta WebRTC para el modo cooperativo.';
    case 'webrtc':
      return 'No se pudo establecer la conexión directa WebRTC.';
    default:
      return role === 'host'
        ? 'No se pudo crear la sala cooperativa. Intenta de nuevo.'
        : 'No se pudo conectar con la sala cooperativa. Intenta de nuevo.';
  }
}

export class CoopPeerTransport {
  public role: 'idle' | 'host' | 'client' = 'idle';
  public roomCode: string | null = null;
  public localPeerId: string | null = null;

  private peer: Peer | null = null;
  private hostConn: DataConnection | null = null;
  private connections = new Map<string, DataConnection>();
  private callbacks: CoopTransportCallbacks = {};
  private joinTimeout: ReturnType<typeof setTimeout> | null = null;
  private hostRetries = 0;
  private sessionSeq = 0;

  public hostRoom(callbacks: CoopTransportCallbacks, preferredCode?: string): void {
    this.destroy();
    const seq = this.sessionSeq;
    this.role = 'host';
    this.callbacks = callbacks;
    this.hostRetries = 0;

    const initialCode =
      preferredCode && isValidRoomCode(preferredCode)
        ? normalizeRoomCode(preferredCode)
        : generateRoomCode();

    this.startHostPeer(initialCode, seq);
  }

  public joinRoom(roomCode: string, callbacks: CoopTransportCallbacks): void {
    const normalized = normalizeRoomCode(roomCode);
    if (!isValidRoomCode(normalized)) {
      callbacks.onError?.('Código de sala inválido. Debe tener 5 caracteres válidos.');
      return;
    }

    this.destroy();
    const seq = this.sessionSeq;
    this.role = 'client';
    this.roomCode = normalized;
    this.callbacks = callbacks;

    const peer = new Peer(PEER_OPTIONS);
    this.peer = peer;

    this.joinTimeout = setTimeout(() => {
      if (this.sessionSeq !== seq) return;
      const onError = this.callbacks.onError;
      this.destroy();
      onError?.('Tiempo de espera agotado al intentar unirse a la sala.');
    }, JOIN_TIMEOUT_MS);

    peer.on('open', (myPeerId: string) => {
      if (this.sessionSeq !== seq) return;
      this.localPeerId = myPeerId;

      const hostPeerId = roomCodeToPeerId(normalized);
      const conn = peer.connect(hostPeerId, { reliable: true });
      this.hostConn = conn;

      conn.on('open', () => {
        if (this.sessionSeq !== seq) return;
        this.clearJoinTimeout();
        this.callbacks.onConnectedToHost?.(hostPeerId, myPeerId);
      });

      conn.on('data', (data: unknown) => {
        if (this.sessionSeq !== seq) return;
        if (isNetMessage(data)) {
          this.callbacks.onMessage?.(hostPeerId, data);
        }
      });

      conn.on('close', () => {
        if (this.sessionSeq !== seq) return;
        this.clearJoinTimeout();
        if (this.hostConn === conn) {
          this.hostConn = null;
          this.callbacks.onDisconnectedFromHost?.('Se perdió la conexión con el anfitrión.');
        }
      });

      conn.on('error', () => {
        if (this.sessionSeq !== seq) return;
        this.clearJoinTimeout();
        this.callbacks.onError?.('Error en la conexión con el anfitrión.');
      });
    });

    peer.on('error', (err: unknown) => {
      if (this.sessionSeq !== seq) return;
      this.clearJoinTimeout();
      this.callbacks.onError?.(mapPeerError(err, 'client'));
    });
  }

  public sendTo(peerId: string, msg: NetMessage): void {
    if (this.role === 'host') {
      const conn = this.connections.get(peerId);
      if (conn && conn.open) {
        try {
          conn.send(msg);
        } catch {
          this.disconnectPeer(peerId);
        }
      }
      return;
    }

    if (this.role === 'client' && this.hostConn && this.hostConn.open) {
      if (this.hostConn.peer === peerId) {
        try {
          this.hostConn.send(msg);
        } catch {
          // Ignore send errors on closing host connection.
        }
      }
    }
  }

  public sendToHost(msg: NetMessage): void {
    if (this.hostConn && this.hostConn.open) {
      try {
        this.hostConn.send(msg);
      } catch {
        // Ignore send errors on closing host connection.
      }
    }
  }

  public broadcast(msg: NetMessage, excludePeerId?: string): void {
    const failedPeers: string[] = [];
    for (const [peerId, conn] of this.connections.entries()) {
      if (peerId !== excludePeerId && conn.open) {
        try {
          conn.send(msg);
        } catch {
          failedPeers.push(peerId);
        }
      }
    }
    for (const peerId of failedPeers) {
      this.disconnectPeer(peerId);
    }
  }

  public disconnectPeer(peerId: string): void {
    const conn = this.connections.get(peerId);
    if (!conn) return;
    this.connections.delete(peerId);
    try {
      conn.close();
    } catch {
      // Ignore close errors on already-closed connections.
    }
  }

  public getConnectedPeerIds(): string[] {
    return Array.from(this.connections.keys());
  }

  public destroy(): void {
    this.sessionSeq += 1;
    this.clearJoinTimeout();

    for (const conn of this.connections.values()) {
      try {
        conn.close();
      } catch {
        // Ignore close errors during teardown.
      }
    }
    this.connections.clear();

    if (this.hostConn) {
      try {
        this.hostConn.close();
      } catch {
        // Ignore close errors during teardown.
      }
      this.hostConn = null;
    }

    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // Ignore destroy errors during teardown.
      }
      this.peer = null;
    }

    this.role = 'idle';
    this.roomCode = null;
    this.localPeerId = null;
    this.callbacks = {};
    this.hostRetries = 0;
  }

  private startHostPeer(code: string, seq: number): void {
    const peerId = roomCodeToPeerId(code);
    const peer = new Peer(peerId, PEER_OPTIONS);
    this.peer = peer;

    peer.on('open', (openedId: string) => {
      if (this.sessionSeq !== seq) return;
      this.roomCode = code;
      this.localPeerId = openedId;
      this.callbacks.onHostReady?.(code, openedId);
    });

    peer.on('connection', (conn: DataConnection) => {
      if (this.sessionSeq !== seq || this.connections.size >= 6) {
        try {
          conn.close();
        } catch {
          // Ignore close errors.
        }
        return;
      }

      let windowStart = Date.now();
      let msgCount = 0;

      const registerOpen = () => {
        if (this.sessionSeq !== seq) return;
        this.connections.set(conn.peer, conn);
        this.callbacks.onGuestConnected?.(conn.peer);
      };

      if (conn.open) {
        registerOpen();
      } else {
        conn.on('open', registerOpen);
      }

      conn.on('data', (data: unknown) => {
        if (this.sessionSeq !== seq) return;
        const now = Date.now();
        if (now - windowStart >= 1000) {
          windowStart = now;
          msgCount = 0;
        }
        msgCount += 1;
        if (msgCount > 80) {
          return;
        }
        if (isNetMessage(data)) {
          this.callbacks.onMessage?.(conn.peer, data);
        }
      });

      const handleDisconnect = () => {
        if (this.sessionSeq !== seq) return;
        if (this.connections.delete(conn.peer)) {
          this.callbacks.onGuestDisconnected?.(conn.peer);
        }
      };

      conn.on('close', handleDisconnect);
      conn.on('error', handleDisconnect);
    });

    peer.on('error', (err: unknown) => {
      if (this.sessionSeq !== seq) return;
      const errType =
        typeof err === 'object' && err !== null && 'type' in err
          ? String((err as { type?: unknown }).type)
          : '';

      if (errType === 'unavailable-id' && this.hostRetries < MAX_HOST_ID_RETRIES) {
        this.hostRetries += 1;
        try {
          peer.destroy();
        } catch {
          // Ignore destroy errors before retry.
        }
        if (this.peer === peer) {
          this.peer = null;
        }
        this.startHostPeer(generateRoomCode(), seq);
        return;
      }

      this.callbacks.onError?.(mapPeerError(err, 'host'));
    });
  }

  private clearJoinTimeout(): void {
    if (this.joinTimeout !== null) {
      clearTimeout(this.joinTimeout);
      this.joinTimeout = null;
    }
  }
}
