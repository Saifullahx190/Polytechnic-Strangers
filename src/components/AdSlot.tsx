import { useEffect, useRef } from 'react';
import {
  resolveAdSenseClientConfig,
  type AdSlotPlacement,
} from '../shared/adsense';
import type { UiLanguage } from '../shared/i18n';

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>>;
  }
}

const ADSENSE_CONFIG = resolveAdSenseClientConfig({
  client: import.meta.env.VITE_ADSENSE_CLIENT,
  slotWaiting: import.meta.env.VITE_ADSENSE_SLOT_WAITING,
  slotToolkit: import.meta.env.VITE_ADSENSE_SLOT_TOOLKIT,
  slotConfessions: import.meta.env.VITE_ADSENSE_SLOT_CONFESSIONS,
  slotCooldown: import.meta.env.VITE_ADSENSE_SLOT_COOLDOWN,
});

const SLOT_MIN_HEIGHT: Record<AdSlotPlacement, number> = {
  waiting: 90,
  cooldown: 90,
  toolkit: 100,
  confessions: 100,
};

let adsenseScriptInjected = false;

function ensureAdSenseScriptLoaded(clientId: string): void {
  if (typeof document === 'undefined' || adsenseScriptInjected) return;
  const existing = document.querySelector<HTMLScriptElement>(
    'script[data-adsense-loader="true"]',
  );
  if (existing) {
    adsenseScriptInjected = true;
    return;
  }
  adsenseScriptInjected = true;
  const script = document.createElement('script');
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.dataset.adsenseLoader = 'true';
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(clientId)}`;
  document.head.appendChild(script);
}

interface AdSlotProps {
  placement: AdSlotPlacement;
  lang?: UiLanguage;
  className?: string;
}

/**
 * Policy-safe, zero-CLS Google AdSense container.
 *
 * - Strictly controlled by optional VITE_ADSENSE_CLIENT and VITE_ADSENSE_SLOT_* env vars.
 * - Renders `null` (zero DOM & zero external requests) when unset or invalid.
 * - Placed ONLY in non-incentivized natural pause zones (Waiting, Toolkit, Confessions, Cooldown).
 */
export function AdSlot({ placement, lang = 'en', className = '' }: AdSlotProps) {
  const pushedRef = useRef(false);
  const clientId = ADSENSE_CONFIG?.clientId ?? null;
  const slotId = ADSENSE_CONFIG?.slots[placement] ?? null;

  useEffect(() => {
    if (!clientId || !slotId || pushedRef.current) return;
    ensureAdSenseScriptLoaded(clientId);
    pushedRef.current = true;
    try {
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
    } catch {
      // Ad blockers or offline environments safely no-op without throwing
    }
  }, [clientId, slotId]);

  if (!clientId || !slotId) {
    return null;
  }

  const minHeight = SLOT_MIN_HEIGHT[placement];

  return (
    <aside
      data-testid={`ad-slot-${placement}`}
      aria-label={lang === 'bn' ? 'বিজ্ঞাপন' : 'Advertisement'}
      className={`w-full rounded-2xl border border-zinc-200/90 dark:border-white/[0.08] bg-stone-50/90 dark:bg-[#12161f] px-3 py-2.5 overflow-hidden ${className}`}
    >
      <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-500 mb-1.5 text-center select-none">
        {lang === 'bn' ? 'বিজ্ঞাপন' : 'Advertisement'}
      </p>
      <div
        className="w-full flex items-center justify-center overflow-hidden"
        style={{ minHeight: `${minHeight}px` }}
      >
        <ins
          className="adsbygoogle block w-full"
          style={{ display: 'block', minHeight: `${minHeight}px` }}
          data-ad-client={clientId}
          data-ad-slot={slotId}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      </div>
    </aside>
  );
}
