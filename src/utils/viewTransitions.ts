export interface ViewTransitionLike {
  finished?: Promise<unknown>;
  ready?: Promise<unknown>;
  updateCallbackDone?: Promise<unknown>;
}

export interface ViewTransitionDocumentLike {
  startViewTransition?: (updateCallback: () => void) => ViewTransitionLike;
}

export interface MediaQueryWindowLike {
  matchMedia?: (query: string) => { matches: boolean };
}

export function prefersReducedMotion(winOverride?: MediaQueryWindowLike | null): boolean {
  const win = winOverride !== undefined ? winOverride : typeof window !== 'undefined' ? window : null;
  if (!win || typeof win.matchMedia !== 'function') return false;
  try {
    return Boolean(win.matchMedia('(prefers-reduced-motion: reduce)').matches);
  } catch {
    return false;
  }
}

let transitionInFlight = false;
let latestTransitionSeq = 0;

/**
 * Progressive-enhancement wrapper around document.startViewTransition.
 * Falls back immediately to direct state updates on unsupported browsers,
 * when prefers-reduced-motion is enabled, or when another transition is already in flight.
 * Uses a monotonic sequence guard so a pending async callback can never overwrite a newer update.
 */
export function runViewTransition(
  update: () => void,
  docOverride?: ViewTransitionDocumentLike | null,
  winOverride?: MediaQueryWindowLike | null
): boolean {
  const doc =
    docOverride !== undefined
      ? docOverride
      : typeof document !== 'undefined'
        ? (document as unknown as ViewTransitionDocumentLike)
        : null;

  const isGlobalDoc = docOverride === undefined;
  const seq = isGlobalDoc ? ++latestTransitionSeq : 0;

  if (
    !doc ||
    typeof doc.startViewTransition !== 'function' ||
    prefersReducedMotion(winOverride) ||
    (isGlobalDoc && transitionInFlight)
  ) {
    update();
    return false;
  }

  try {
    if (isGlobalDoc) {
      transitionInFlight = true;
    }
    const transition = doc.startViewTransition(() => {
      if (isGlobalDoc && seq !== latestTransitionSeq) return;
      update();
    });
    const swallow = () => {
      // Swallow AbortError/InvalidStateError if rapid view switches overlap
    };
    const clearFlight = () => {
      if (isGlobalDoc && seq === latestTransitionSeq) {
        transitionInFlight = false;
      } else if (isGlobalDoc) {
        transitionInFlight = false;
      }
    };
    transition?.ready?.catch?.(swallow);
    transition?.updateCallbackDone?.catch?.(swallow);
    if (transition?.finished && typeof transition.finished.then === 'function') {
      transition.finished.then(clearFlight, clearFlight);
    } else {
      clearFlight();
    }
    return true;
  } catch {
    if (isGlobalDoc) {
      transitionInFlight = false;
    }
    update();
    return false;
  }
}
