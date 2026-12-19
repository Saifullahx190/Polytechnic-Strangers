import { useEffect } from 'react';

/**
 * Keeps CSS custom properties `--app-vv-height` and `--app-vv-offset-top` synced
 * with `window.visualViewport` so Android Chrome/Brave and iOS Safari keep the
 * chat header anchored and the composer above the virtual keyboard.
 */
export function useVisualViewport(active: boolean): void {
  useEffect(() => {
    if (!active || typeof window === 'undefined') return;
    const root = document.documentElement;
    const vv = window.visualViewport;
    let rafId: number | null = null;

    const apply = () => {
      rafId = null;
      if (vv) {
        root.style.setProperty('--app-vv-height', `${Math.round(vv.height)}px`);
        root.style.setProperty(
          '--app-vv-offset-top',
          `${Math.round(Math.max(0, vv.offsetTop))}px`,
        );
      } else {
        root.style.setProperty('--app-vv-height', '100dvh');
        root.style.setProperty('--app-vv-offset-top', '0px');
      }
    };

    const schedule = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(apply);
    };

    apply();
    vv?.addEventListener('resize', schedule);
    vv?.addEventListener('scroll', schedule);
    window.addEventListener('resize', schedule);
    window.addEventListener('orientationchange', schedule);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      vv?.removeEventListener('resize', schedule);
      vv?.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('orientationchange', schedule);
      root.style.removeProperty('--app-vv-height');
      root.style.removeProperty('--app-vv-offset-top');
    };
  }, [active]);
}
