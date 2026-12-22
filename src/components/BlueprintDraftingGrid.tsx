import React, { useEffect, useRef } from 'react';

interface BlueprintDraftingGridProps {
  isNightOwl?: boolean;
}

/**
 * Interactive GPU-composited Blueprint Drafting Grid.
 * - Ultra-subtle millimeter engineering grid backdrop (CSS-only).
 * - Pointer/touch-reactive emerald (or Night Owl amber) coordinate reticle & spotlight
 *   driven strictly via requestAnimationFrame + GPU `transform: translate3d(...)` and `opacity`
 *   so there are ZERO React re-renders during pointer movement.
 * - Automatically disabled on `prefers-reduced-motion: reduce` and fades out after 2.5s idle.
 */
export const BlueprintDraftingGrid: React.FC<BlueprintDraftingGridProps> = React.memo(
  ({ isNightOwl = false }) => {
    const spotlightRef = useRef<HTMLDivElement | null>(null);
    const crossXRef = useRef<HTMLDivElement | null>(null);
    const crossYRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
      if (typeof window === 'undefined') return;
      const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (reducedMotion) return;

      let rafId = 0;
      let idleTimer: number | null = null;
      let targetX = -400;
      let targetY = -400;
      let active = false;

      const setVisible = (visible: boolean) => {
        active = visible;
        const opacity = visible ? '1' : '0';
        if (spotlightRef.current) spotlightRef.current.style.opacity = opacity;
        if (crossXRef.current) crossXRef.current.style.opacity = visible ? '0.45' : '0';
        if (crossYRef.current) crossYRef.current.style.opacity = visible ? '0.45' : '0';
      };

      const commitFrame = () => {
        rafId = 0;
        if (spotlightRef.current) {
          spotlightRef.current.style.transform = `translate3d(${targetX - 180}px, ${targetY - 180}px, 0)`;
        }
        if (crossXRef.current) {
          crossXRef.current.style.transform = `translate3d(0, ${targetY}px, 0)`;
        }
        if (crossYRef.current) {
          crossYRef.current.style.transform = `translate3d(${targetX}px, 0, 0)`;
        }
      };

      const scheduleIdleFade = () => {
        if (idleTimer !== null) window.clearTimeout(idleTimer);
        idleTimer = window.setTimeout(() => {
          setVisible(false);
        }, 2500);
      };

      const onPointerMove = (e: PointerEvent) => {
        targetX = e.clientX;
        targetY = e.clientY;
        if (!active) setVisible(true);
        if (!rafId) {
          rafId = window.requestAnimationFrame(commitFrame);
        }
        scheduleIdleFade();
      };

      const onPointerLeave = () => {
        setVisible(false);
      };

      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('pointerdown', onPointerMove, { passive: true });
      document.addEventListener('pointerleave', onPointerLeave, { passive: true });

      return () => {
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerdown', onPointerMove);
        document.removeEventListener('pointerleave', onPointerLeave);
        if (rafId) window.cancelAnimationFrame(rafId);
        if (idleTimer !== null) window.clearTimeout(idleTimer);
      };
    }, []);

    return (
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        {/* Base millimeter engineering drafting grid */}
        <div className={`blueprint-grid-layer ${isNightOwl ? 'night-owl-grid' : ''}`} />

        {/* Pointer/touch-reactive GPU spotlight (transform + opacity only) */}
        <div
          ref={spotlightRef}
          className={`blueprint-reticle-spotlight ${isNightOwl ? 'night-owl-reticle' : ''}`}
          style={{ opacity: 0, transform: 'translate3d(-400px, -400px, 0)' }}
        />

        {/* Ultra-fine drafting crosshairs (transform + opacity only) */}
        <div
          ref={crossXRef}
          className={`blueprint-reticle-line-x ${isNightOwl ? 'night-owl-reticle' : ''}`}
          style={{ opacity: 0, transform: 'translate3d(0, -10px, 0)' }}
        />
        <div
          ref={crossYRef}
          className={`blueprint-reticle-line-y ${isNightOwl ? 'night-owl-reticle' : ''}`}
          style={{ opacity: 0, transform: 'translate3d(-10px, 0, 0)' }}
        />
      </div>
    );
  },
);

BlueprintDraftingGrid.displayName = 'BlueprintDraftingGrid';
