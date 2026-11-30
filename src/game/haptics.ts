import { SoundEventName } from './types';

export type HapticPatternName =
  | 'shoot'
  | 'missile'
  | 'hit_player'
  | 'explosion_small'
  | 'explosion_big'
  | 'emp'
  | 'bonus'
  | 'victory'
  | 'defeat'
  | 'ui_confirm';

interface HapticSpec {
  pattern: number | number[];
  priority: number; // Higher priority interrupts lower priority
  durationMs: number;
}

const HAPTIC_SPECS: Record<HapticPatternName, HapticSpec> = {
  // Subtle crisp tap for cannon shots
  shoot: { pattern: 14, priority: 1, durationMs: 28 },
  // Light confirmation tap when toggling setting
  ui_confirm: { pattern: 18, priority: 1, durationMs: 30 },
  // Pleasant light double pulse on bonus pickup
  bonus: { pattern: [14, 24, 16], priority: 1, durationMs: 65 },
  // Double ignition kick for homing missile launch
  missile: { pattern: [18, 22, 28], priority: 2, durationMs: 85 },
  // Crisp medium rumble for normal enemy/brick missile explosions
  explosion_small: { pattern: [26, 20, 18], priority: 2, durationMs: 80 },
  // Sharp unmistakable double impact when player takes damage
  hit_player: { pattern: [45, 28, 55], priority: 3, durationMs: 145 },
  // Celebratory triple pulse on victory
  victory: { pattern: [20, 30, 20, 30, 45], priority: 3, durationMs: 160 },
  // Heavy booming shockwave for Juggernaut / player / HQ explosions
  explosion_big: { pattern: [55, 28, 36, 22, 22], priority: 4, durationMs: 180 },
  // Electric EMP shockwave
  emp: { pattern: [30, 20, 52, 24, 32], priority: 4, durationMs: 175 },
  // Heavy defeat pulse
  defeat: { pattern: [70, 38, 85], priority: 4, durationMs: 205 },
};

const SOUND_TO_HAPTIC: Partial<Record<SoundEventName, HapticPatternName>> = {
  shoot: 'shoot',
  missile: 'missile',
  hit_player: 'hit_player',
  explosion_small: 'explosion_small',
  explosion_big: 'explosion_big',
  emp: 'emp',
  bonus: 'bonus',
  victory: 'victory',
  defeat: 'defeat',
};

export class HapticsEngine {
  private enabled = true;
  private busyUntil = 0;
  private activePriority = 0;

  public isSupported(): boolean {
    return (
      typeof navigator !== 'undefined' &&
      typeof navigator.vibrate === 'function'
    );
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.cancel();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public trigger(name: HapticPatternName): void {
    if (!this.enabled || !this.isSupported()) return;

    const spec = HAPTIC_SPECS[name];
    const now = performance.now();

    // Prevent weaker events (e.g. cannon shot) from cutting off heavy explosions or player hits
    if (now < this.busyUntil && spec.priority < this.activePriority) {
      return;
    }

    // Throttle identical low-priority events slightly so rapid bursts feel clean
    if (now < this.busyUntil && spec.priority === 1 && this.activePriority === 1) {
      return;
    }

    try {
      navigator.vibrate(spec.pattern);
      this.busyUntil = now + spec.durationMs;
      this.activePriority = spec.priority;
    } catch {
      // Ignore Vibration API restrictions (e.g. blocked before user gesture or unsupported iframe)
    }
  }

  public triggerFromSound(sound: SoundEventName): void {
    const mapped = SOUND_TO_HAPTIC[sound];
    if (mapped) {
      this.trigger(mapped);
    }
  }

  public pulseConfirm(): void {
    if (!this.isSupported()) return;
    try {
      navigator.vibrate(HAPTIC_SPECS.ui_confirm.pattern);
    } catch {
      // Ignore
    }
  }

  public cancel(): void {
    this.busyUntil = 0;
    this.activePriority = 0;
    if (!this.isSupported()) return;
    try {
      navigator.vibrate(0);
    } catch {
      // Ignore
    }
  }
}

export const hapticsEngine = new HapticsEngine();
