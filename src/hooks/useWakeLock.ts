import { useEffect, useState } from 'react';

export interface WakeLockSentinelLike {
  readonly released?: boolean;
  release: () => Promise<void>;
  addEventListener?: (type: 'release', listener: () => void) => void;
  removeEventListener?: (type: 'release', listener: () => void) => void;
}

export interface WakeLockNavigatorLike {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
}

export interface VisibilityDocumentLike {
  visibilityState: 'visible' | 'hidden' | string;
  addEventListener: (type: 'visibilitychange', listener: () => void) => void;
  removeEventListener: (type: 'visibilitychange', listener: () => void) => void;
}

/**
 * Framework-agnostic Screen Wake Lock controller with automatic release
 * when hidden or deactivated, and automatic re-acquisition when returning
 * to the foreground.
 */
export class WakeLockController {
  private readonly nav: WakeLockNavigatorLike | null;
  private readonly doc: VisibilityDocumentLike | null;
  private sentinel: WakeLockSentinelLike | null = null;
  private desiredActive = false;
  private disposed = false;
  private acquiring = false;
  private readonly onChange?: (active: boolean) => void;
  private readonly boundVisibilityHandler: () => void;
  private readonly boundReleaseHandler: () => void;

  constructor(options?: {
    navigatorLike?: WakeLockNavigatorLike | null;
    documentLike?: VisibilityDocumentLike | null;
    onChange?: (active: boolean) => void;
  }) {
    this.nav =
      options?.navigatorLike !== undefined
        ? options.navigatorLike
        : typeof navigator !== 'undefined'
          ? (navigator as unknown as WakeLockNavigatorLike)
          : null;
    this.doc =
      options?.documentLike !== undefined
        ? options.documentLike
        : typeof document !== 'undefined'
          ? (document as unknown as VisibilityDocumentLike)
          : null;
    this.onChange = options?.onChange;

    this.boundReleaseHandler = () => {
      this.sentinel = null;
      this.onChange?.(false);
    };

    this.boundVisibilityHandler = () => {
      void this.handleVisibilityChange();
    };

    this.doc?.addEventListener('visibilitychange', this.boundVisibilityHandler);
  }

  public isSupported(): boolean {
    return Boolean(this.nav?.wakeLock && typeof this.nav.wakeLock.request === 'function');
  }

  public isActive(): boolean {
    return Boolean(this.sentinel && !this.sentinel.released);
  }

  public async setActive(active: boolean): Promise<boolean> {
    if (this.disposed) return false;
    this.desiredActive = active;
    if (!active) {
      await this.release();
      return false;
    }
    return this.acquire();
  }

  public async acquire(): Promise<boolean> {
    if (this.disposed || !this.desiredActive) return false;
    if (!this.isSupported()) return false;
    if (this.doc && this.doc.visibilityState !== 'visible') return false;
    if (this.isActive() || this.acquiring) return this.isActive();

    this.acquiring = true;
    try {
      const sentinel = await this.nav!.wakeLock!.request('screen');
      if (this.disposed || !this.desiredActive) {
        try {
          await sentinel.release();
        } catch {
          // Ignore release errors on disposed controller
        }
        return false;
      }
      this.sentinel = sentinel;
      sentinel.addEventListener?.('release', this.boundReleaseHandler);
      this.onChange?.(true);
      return true;
    } catch {
      this.onChange?.(false);
      return false;
    } finally {
      this.acquiring = false;
    }
  }

  public async release(): Promise<void> {
    const current = this.sentinel;
    this.sentinel = null;
    if (!current) {
      this.onChange?.(false);
      return;
    }
    try {
      current.removeEventListener?.('release', this.boundReleaseHandler);
      if (!current.released) {
        await current.release();
      }
    } catch {
      // Ignore already-released sentinel errors
    } finally {
      this.onChange?.(false);
    }
  }

  public async handleVisibilityChange(): Promise<void> {
    if (this.disposed) return;
    if (this.doc?.visibilityState === 'visible') {
      if (this.desiredActive) {
        await this.acquire();
      }
    } else {
      await this.release();
    }
  }

  public async dispose(): Promise<void> {
    if (this.disposed) return;
    this.disposed = true;
    this.desiredActive = false;
    this.doc?.removeEventListener('visibilitychange', this.boundVisibilityHandler);
    await this.release();
  }
}

/**
 * Reusable React hook keeping the mobile screen awake during active
 * Study Sprints, mini-games, or group sessions while automatically
 * releasing when hidden or unmounted.
 */
export function useWakeLock(active: boolean): { supported: boolean; active: boolean } {
  const [supported] = useState<boolean>(() => {
    if (typeof navigator === 'undefined') return false;
    const nav = navigator as unknown as WakeLockNavigatorLike;
    return Boolean(nav.wakeLock && typeof nav.wakeLock.request === 'function');
  });
  const [lockActive, setLockActive] = useState(false);

  useEffect(() => {
    const controller = new WakeLockController({
      onChange: (isHeld) => setLockActive(isHeld),
    });

    void controller.setActive(active);

    return () => {
      void controller.dispose();
    };
  }, [active]);

  return { supported, active: lockActive };
}
