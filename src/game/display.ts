export interface ViewportMetrics {
  width: number;
  height: number;
  orientation: 'portrait' | 'landscape';
  coarsePointer: boolean;
}

interface FullscreenElementLike extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
  msRequestFullscreen?: () => Promise<void> | void;
}

interface FullscreenDocumentLike extends Document {
  webkitFullscreenElement?: Element | null;
  msFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
  msExitFullscreen?: () => Promise<void> | void;
  webkitFullscreenEnabled?: boolean;
}

interface ScreenOrientationLike {
  type?: string;
  lock?: (orientation: string) => Promise<void>;
  unlock?: () => void;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
}

export function getViewportMetrics(): ViewportMetrics {
  if (typeof window === 'undefined') {
    return {
      width: 390,
      height: 844,
      orientation: 'portrait',
      coarsePointer: true,
    };
  }
  const vv = window.visualViewport;
  const width = Math.round(vv ? vv.width : window.innerWidth);
  const height = Math.round(vv ? vv.height : window.innerHeight);
  const coarsePointer =
    window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

  return {
    width: Math.max(240, width),
    height: Math.max(240, height),
    orientation: width >= height ? 'landscape' : 'portrait',
    coarsePointer,
  };
}

export function isFullscreenSupported(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDocumentLike;
  const el = document.documentElement as FullscreenElementLike;
  return Boolean(
    (doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled ?? true) &&
      (el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen)
  );
}

export function isFullscreenActive(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDocumentLike;
  return Boolean(
    doc.fullscreenElement || doc.webkitFullscreenElement || doc.msFullscreenElement
  );
}

export function unlockAutoRotation(): void {
  try {
    const orient = (screen as unknown as { orientation?: ScreenOrientationLike })
      .orientation;
    if (orient && typeof orient.unlock === 'function') {
      orient.unlock();
    }
  } catch {
    // Some browsers (e.g. iOS Safari) do not expose orientation.unlock
  }
}

export async function enterFullscreen(): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  try {
    const el = document.documentElement as FullscreenElementLike;
    if (!isFullscreenActive()) {
      if (el.requestFullscreen) {
        await el.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
      } else if (el.webkitRequestFullscreen) {
        await el.webkitRequestFullscreen();
      } else if (el.msRequestFullscreen) {
        await el.msRequestFullscreen();
      }
    }
    // Ensure device is free to auto-rotate in fullscreen on any phone
    unlockAutoRotation();
    return true;
  } catch {
    return false;
  }
}

export async function exitFullscreen(): Promise<void> {
  if (typeof document === 'undefined') return;
  try {
    const doc = document as FullscreenDocumentLike;
    if (!isFullscreenActive()) return;
    if (doc.exitFullscreen) {
      await doc.exitFullscreen();
    } else if (doc.webkitExitFullscreen) {
      await doc.webkitExitFullscreen();
    } else if (doc.msExitFullscreen) {
      await doc.msExitFullscreen();
    }
  } catch {
    // Ignore
  }
}

export async function toggleFullscreen(): Promise<boolean> {
  if (isFullscreenActive()) {
    await exitFullscreen();
    return false;
  }
  return enterFullscreen();
}

export async function flipOrientation(): Promise<boolean> {
  try {
    const orient = (screen as unknown as { orientation?: ScreenOrientationLike })
      .orientation;
    if (!orient || typeof orient.lock !== 'function') {
      return false;
    }
    // Many Android browsers require fullscreen before orientation.lock succeeds
    if (!isFullscreenActive() && isFullscreenSupported()) {
      await enterFullscreen();
    }
    const current = getViewportMetrics().orientation;
    const target = current === 'portrait' ? 'landscape' : 'portrait';
    await orient.lock(target);
    return true;
  } catch {
    // Fallback: unlock so physical auto-rotation remains free
    unlockAutoRotation();
    return false;
  }
}

export function subscribeViewport(
  listener: (metrics: ViewportMetrics) => void
): () => void {
  if (typeof window === 'undefined') return () => {};

  let t1: number | null = null;
  let t2: number | null = null;

  const emit = () => {
    listener(getViewportMetrics());
  };

  // Delayed re-checks catch iOS Safari / Android Chrome animated rotation & URL bar settle
  const handleOrientationChange = () => {
    emit();
    if (t1 !== null) window.clearTimeout(t1);
    if (t2 !== null) window.clearTimeout(t2);
    t1 = window.setTimeout(emit, 120);
    t2 = window.setTimeout(emit, 340);
  };

  window.addEventListener('resize', emit);
  window.addEventListener('orientationchange', handleOrientationChange);

  const vv = window.visualViewport;
  if (vv) {
    vv.addEventListener('resize', emit);
    vv.addEventListener('scroll', emit);
  }

  const orient = (screen as unknown as { orientation?: ScreenOrientationLike })
    .orientation;
  if (orient && typeof orient.addEventListener === 'function') {
    orient.addEventListener('change', handleOrientationChange);
  }

  return () => {
    if (t1 !== null) window.clearTimeout(t1);
    if (t2 !== null) window.clearTimeout(t2);
    window.removeEventListener('resize', emit);
    window.removeEventListener('orientationchange', handleOrientationChange);
    if (vv) {
      vv.removeEventListener('resize', emit);
      vv.removeEventListener('scroll', emit);
    }
    if (orient && typeof orient.removeEventListener === 'function') {
      orient.removeEventListener('change', handleOrientationChange);
    }
  };
}

export function subscribeFullscreen(
  listener: (active: boolean) => void
): () => void {
  if (typeof document === 'undefined') return () => {};
  const handler = () => listener(isFullscreenActive());
  document.addEventListener('fullscreenchange', handler);
  document.addEventListener('webkitfullscreenchange', handler);
  return () => {
    document.removeEventListener('fullscreenchange', handler);
    document.removeEventListener('webkitfullscreenchange', handler);
  };
}
