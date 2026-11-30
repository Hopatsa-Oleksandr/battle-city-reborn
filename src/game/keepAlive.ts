interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
}

interface WakeLockLike {
  request: (type: 'screen') => Promise<WakeLockSentinelLike>;
}

export class KeepAliveManager {
  private active = false;
  private wakeLock: WakeLockSentinelLike | null = null;
  private heartbeatInterval: number | null = null;
  private lastInteractionPing = 0;

  private readonly HEARTBEAT_MS = 25_000;
  private readonly INTERACTION_THROTTLE_MS = 5_000;

  private readonly handleVisibilityChange = () => {
    if (this.active && document.visibilityState === 'visible') {
      void this.requestWakeLock();
      this.sendActivityPing();
    }
  };

  private readonly handleUserInteraction = () => {
    const now = Date.now();
    if (now - this.lastInteractionPing >= this.INTERACTION_THROTTLE_MS) {
      this.lastInteractionPing = now;
      this.sendActivityPing();
    }
  };

  public start(): void {
    if (this.active) return;
    this.active = true;

    void this.requestWakeLock();
    this.sendActivityPing();

    this.heartbeatInterval = window.setInterval(() => {
      if (this.active) {
        this.sendActivityPing();
      }
    }, this.HEARTBEAT_MS);

    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    window.addEventListener('pointerdown', this.handleUserInteraction, { passive: true });
    window.addEventListener('touchstart', this.handleUserInteraction, { passive: true });
    window.addEventListener('keydown', this.handleUserInteraction, { passive: true });
  }

  public stop(): void {
    if (!this.active) return;
    this.active = false;

    if (this.heartbeatInterval !== null) {
      window.clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }

    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    window.removeEventListener('pointerdown', this.handleUserInteraction);
    window.removeEventListener('touchstart', this.handleUserInteraction);
    window.removeEventListener('keydown', this.handleUserInteraction);

    void this.releaseWakeLock();
  }

  public notifyActivity(): void {
    this.handleUserInteraction();
  }

  private sendActivityPing(): void {
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(
          {
            type: 'GAME_ACTIVITY_PING',
            source: 'battle-city-reborn',
            timestamp: Date.now(),
          },
          '*'
        );
      } else {
        // Also dispatch on window for standalone testing or wrapper listeners
        window.postMessage(
          {
            type: 'GAME_ACTIVITY_PING',
            source: 'battle-city-reborn',
            timestamp: Date.now(),
          },
          '*'
        );
      }
    } catch {
      // Safe fallback inside restricted iframes
    }
  }

  private async requestWakeLock(): Promise<void> {
    try {
      const wakeLockApi = (navigator as unknown as { wakeLock?: WakeLockLike }).wakeLock;
      if (wakeLockApi && typeof wakeLockApi.request === 'function') {
        if (this.wakeLock && !this.wakeLock.released) return;
        this.wakeLock = await wakeLockApi.request('screen');
      }
    } catch {
      // Wake Lock can fail on unsupported browsers, low battery, or iframe policy
      this.wakeLock = null;
    }
  }

  private async releaseWakeLock(): Promise<void> {
    try {
      if (this.wakeLock && !this.wakeLock.released) {
        await this.wakeLock.release();
      }
    } catch {
      // Ignore release failures
    } finally {
      this.wakeLock = null;
    }
  }
}

export const keepAliveManager = new KeepAliveManager();
