import Peer, { DataConnection } from 'peerjs';
import { GameStateSnapshot, InputState, NetworkPacket } from './types';

const ROOM_PREFIX = 'bcr-tanks-2026-';
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export type NetworkConnectionState =
  | 'idle'
  | 'creating'
  | 'waiting'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'error';

export interface NetworkCallbacks {
  onStateChange?: (state: NetworkConnectionState, message?: string) => void;
  onPacket?: (packet: NetworkPacket) => void;
  onPeerConnected?: () => void;
  onPeerDisconnected?: () => void;
}

export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return code;
}

export function normalizeRoomCode(input: string): string {
  return input
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4);
}

export class NetworkManager {
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private role: 'host' | 'client' | null = null;
  private roomCode = '';
  private state: NetworkConnectionState = 'idle';
  private callbacks: NetworkCallbacks = {};
  private pingInterval: number | null = null;
  private lastPongAt = 0;
  private reconnectTimer: number | null = null;
  private latencyMs = 0;

  public setCallbacks(callbacks: NetworkCallbacks): void {
    this.callbacks = callbacks;
  }

  public getRoomCode(): string {
    return this.roomCode;
  }

  public getRole(): 'host' | 'client' | null {
    return this.role;
  }

  public getState(): NetworkConnectionState {
    return this.state;
  }

  public getLatencyMs(): number {
    return this.latencyMs;
  }

  public isConnected(): boolean {
    return this.state === 'connected' && Boolean(this.conn && this.conn.open);
  }

  private setState(next: NetworkConnectionState, message?: string): void {
    this.state = next;
    this.callbacks.onStateChange?.(next, message);
  }

  public createRoom(): Promise<string> {
    this.destroy();
    this.role = 'host';
    this.roomCode = generateRoomCode();
    this.setState('creating', 'Создание комнаты...');

    return new Promise((resolve, reject) => {
      const peerId = `${ROOM_PREFIX}${this.roomCode}`;
      const peer = new Peer(peerId, {
        debug: 0,
        config: {
          iceServers: [
            { urls: 'stun:stun.l.google.com:19302' },
            { urls: 'stun:stun1.l.google.com:19302' },
          ],
        },
      });
      this.peer = peer;

      let settled = false;

      peer.on('open', () => {
        if (!settled) {
          settled = true;
          this.setState('waiting', 'Ожидание подключения Игрока 2...');
          resolve(this.roomCode);
        }
      });

      peer.on('connection', (connection) => {
        // Accept latest connection (supports seamless reconnect)
        if (this.conn && this.conn !== connection) {
          try {
            this.conn.close();
          } catch {
            // ignore
          }
        }
        this.attachConnection(connection);
      });

      peer.on('disconnected', () => {
        if (this.peer && !this.peer.destroyed) {
          try {
            this.peer.reconnect();
          } catch {
            // ignore
          }
        }
      });

      peer.on('error', (err) => {
        const msg =
          err.type === 'unavailable-id'
            ? 'Код занят, попробуйте создать комнату ещё раз.'
            : 'Ошибка сети WebRTC. Проверьте подключение к интернету.';
        if (!settled) {
          settled = true;
          this.setState('error', msg);
          reject(new Error(msg));
        } else if (!this.isConnected()) {
          this.setState('reconnecting', 'Ожидание восстановления связи...');
        }
      });
    });
  }

  public joinRoom(rawCode: string): Promise<void> {
    this.destroy();
    const code = normalizeRoomCode(rawCode);
    if (code.length !== 4) {
      return Promise.reject(new Error('Введите корректный 4-символьный код комнаты.'));
    }

    this.role = 'client';
    this.roomCode = code;
    this.setState('connecting', `Подключение к комнате ${code}...`);

    return new Promise((resolve, reject) => {
      const peer = new Peer({
        debug: 0,
        config: {
          iceServers: [
            { urls: 'stun:stun.l.google.com:19302' },
            { urls: 'stun:stun1.l.google.com:19302' },
          ],
        },
      });
      this.peer = peer;

      let settled = false;
      const timeout = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          this.setState('error', 'Комната не найдена или хост не отвечает.');
          reject(new Error('Время ожидания подключения истекло.'));
        }
      }, 12_000);

      peer.on('open', () => {
        const hostId = `${ROOM_PREFIX}${this.roomCode}`;
        const conn = peer.connect(hostId, {
          reliable: false,
          serialization: 'json',
        });

        this.attachConnection(conn, () => {
          if (!settled) {
            settled = true;
            window.clearTimeout(timeout);
            resolve();
          }
        });
      });

      peer.on('error', (err) => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timeout);
          const msg =
            err.type === 'peer-unavailable'
              ? `Комната ${code} не найдена.`
              : 'Не удалось подключиться к комнате.';
          this.setState('error', msg);
          reject(new Error(msg));
        } else {
          this.handleDisconnect();
        }
      });
    });
  }

  public attemptReconnect(): void {
    if (this.role === 'client' && this.roomCode && this.peer && !this.peer.destroyed) {
      this.setState('reconnecting', `Повторное подключение к ${this.roomCode}...`);
      try {
        if (this.peer.disconnected) {
          this.peer.reconnect();
        }
        const hostId = `${ROOM_PREFIX}${this.roomCode}`;
        const conn = this.peer.connect(hostId, {
          reliable: false,
          serialization: 'json',
        });
        this.attachConnection(conn);
      } catch {
        // Wait for next attempt
      }
    } else if (this.role === 'host' && this.peer && !this.peer.destroyed) {
      this.setState('reconnecting', 'Ожидание переподключения Игрока 2...');
      if (this.peer.disconnected) {
        try {
          this.peer.reconnect();
        } catch {
          // ignore
        }
      }
    }
  }

  private attachConnection(conn: DataConnection, onOpenOnce?: () => void): void {
    this.conn = conn;

    conn.on('open', () => {
      this.clearReconnectTimer();
      this.lastPongAt = Date.now();
      this.setState('connected', 'Игрок 2 подключен');
      this.startHeartbeat();
      this.send({ type: 'hello', role: this.role ?? 'client' });
      onOpenOnce?.();
      this.callbacks.onPeerConnected?.();
    });

    conn.on('data', (raw) => {
      if (!raw || typeof raw !== 'object') return;
      const packet = raw as NetworkPacket;
      if (packet.type === 'ping') {
        this.send({ type: 'pong', ts: packet.ts });
        this.lastPongAt = Date.now();
        return;
      }
      if (packet.type === 'pong') {
        this.lastPongAt = Date.now();
        this.latencyMs = Math.max(1, Math.round((Date.now() - packet.ts) / 2));
        return;
      }
      this.lastPongAt = Date.now();
      this.callbacks.onPacket?.(packet);
    });

    conn.on('close', () => {
      if (this.conn === conn) {
        this.handleDisconnect();
      }
    });

    conn.on('error', () => {
      if (this.conn === conn) {
        this.handleDisconnect();
      }
    });
  }

  private handleDisconnect(): void {
    this.stopHeartbeat();
    if (this.state === 'idle') return;
    this.setState('reconnecting', 'Соединение потеряно. Ожидание переподключения...');
    this.callbacks.onPeerDisconnected?.();

    if (this.role === 'client') {
      this.clearReconnectTimer();
      this.reconnectTimer = window.setInterval(() => {
        if (this.state === 'reconnecting') {
          this.attemptReconnect();
        } else {
          this.clearReconnectTimer();
        }
      }, 3500);
    }
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.lastPongAt = Date.now();
    this.pingInterval = window.setInterval(() => {
      if (!this.conn || !this.conn.open) return;
      this.send({ type: 'ping', ts: Date.now() });
      if (Date.now() - this.lastPongAt > 8500) {
        this.handleDisconnect();
      }
    }, 2000);
  }

  private stopHeartbeat(): void {
    if (this.pingInterval !== null) {
      window.clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      window.clearInterval(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  public send(packet: NetworkPacket): void {
    if (!this.conn || !this.conn.open) return;
    try {
      this.conn.send(packet);
    } catch {
      // Ignore transient send error
    }
  }

  public sendSnapshot(snapshot: GameStateSnapshot): void {
    this.send({ type: 'snapshot', data: snapshot });
  }

  public sendInput(input: InputState, seq: number): void {
    this.send({ type: 'input', input, seq });
  }

  public sendControl(
    action: 'pause' | 'resume' | 'restart' | 'menu' | 'next_level',
    levelId?: number
  ): void {
    this.send({ type: 'control', action, levelId });
  }

  public sendStartMatch(levelId: number): void {
    this.send({ type: 'start_match', levelId });
  }

  public destroy(): void {
    this.stopHeartbeat();
    this.clearReconnectTimer();
    this.state = 'idle';
    if (this.conn) {
      try {
        this.conn.close();
      } catch {
        // ignore
      }
      this.conn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
    this.role = null;
    this.roomCode = '';
    this.latencyMs = 0;
  }
}

export const networkManager = new NetworkManager();
