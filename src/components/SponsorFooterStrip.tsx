import { ExternalLink } from 'lucide-react';
import { resolveFooterSponsorStrip } from '../shared/sponsor';
import type { UiLanguage } from '../shared/i18n';

interface SponsorFooterStripProps {
  lang: UiLanguage;
  className?: string;
}

/**
 * Clean, sponsor-ready footer strip supporting optional environment variables:
 *   - `VITE_HOST_SPONSOR_NAME` / `VITE_HOST_SPONSOR_URL` -> "Hosted on [Name]"
 *   - `VITE_SPONSOR_NAME` / `VITE_SPONSOR_URL` -> "Partner: [Name]"
 *
 * Completely hidden when neither is configured. Strictly enforces `https://`-only
 * URLs and renders external links with `rel="noopener noreferrer sponsored"`.
 */
export function SponsorFooterStrip({
  lang,
  className = '',
}: SponsorFooterStripProps) {
  const env = (import.meta.env ?? {}) as Record<string, string | undefined>;
  const config = resolveFooterSponsorStrip({
    hostName: env.VITE_HOST_SPONSOR_NAME,
    hostUrl: env.VITE_HOST_SPONSOR_URL,
    partnerName: env.VITE_SPONSOR_NAME,
    partnerUrl: env.VITE_SPONSOR_URL,
  });

  if (!config) return null;

  return (
    <div
      data-testid="sponsor-footer-strip"
      className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-500 dark:text-zinc-400 ${className}`}
    >
      {config.host && (
        <span className="inline-flex items-center gap-1">
          <span>{lang === 'bn' ? 'হোস্টিং:' : 'Hosted on'}</span>
          {config.host.url ? (
            <a
              href={config.host.url}
              target="_blank"
              rel="noopener noreferrer sponsored"
              className="inline-flex items-center gap-0.5 font-semibold text-emerald-700 dark:text-emerald-400 hover:underline underline-offset-2"
            >
              <span>{config.host.name}</span>
              <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
            </a>
          ) : (
            <span className="font-semibold text-zinc-700 dark:text-zinc-200">
              {config.host.name}
            </span>
          )}
        </span>
      )}

      {config.host && config.partner && (
        <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">
          ·
        </span>
      )}

      {config.partner && (
        <span className="inline-flex items-center gap-1">
          <span>{lang === 'bn' ? 'পার্টনার:' : 'Partner:'}</span>
          {config.partner.url ? (
            <a
              href={config.partner.url}
              target="_blank"
              rel="noopener noreferrer sponsored"
              className="inline-flex items-center gap-0.5 font-semibold text-emerald-700 dark:text-emerald-400 hover:underline underline-offset-2"
            >
              <span>{config.partner.name}</span>
              <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
            </a>
          ) : (
            <span className="font-semibold text-zinc-700 dark:text-zinc-200">
              {config.partner.name}
            </span>
          )}
        </span>
      )}
    </div>
  );
}
