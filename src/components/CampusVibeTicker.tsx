import React, { useEffect, useState } from 'react';
import { Radio, Send, Sparkles, X, AlertCircle } from 'lucide-react';
import { MAX_VIBE_LENGTH, type CampusVibe } from '../shared/vibes';
import { getUiStrings, type UiLanguage } from '../shared/i18n';

interface CampusVibeTickerProps {
  vibes: CampusVibe[];
  vibeError: string | null;
  cooldownUntil: number | null;
  connected: boolean;
  lang: UiLanguage;
  onPostVibe: (text: string) => void;
  onClearError: () => void;
}

function formatAge(createdAt: number, now: number, lang: UiLanguage): string {
  const diffSec = Math.max(0, Math.floor((now - createdAt) / 1000));
  if (diffSec < 45) return lang === 'bn' ? 'এইমাত্র' : 'now';
  const mins = Math.floor(diffSec / 60);
  return lang === 'bn' ? `${mins} মি.` : `${mins}m`;
}

function formatCooldown(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const CampusVibeTicker: React.FC<CampusVibeTickerProps> = ({
  vibes,
  vibeError,
  cooldownUntil,
  connected,
  lang,
  onPostVibe,
  onClearError,
}) => {
  const s = getUiStrings(lang);
  const [composerOpen, setComposerOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const cooldownSeconds =
    cooldownUntil !== null && cooldownUntil > now
      ? Math.ceil((cooldownUntil - now) / 1000)
      : 0;

  // Auto-close composer right after a successful vibe sets cooldown
  const [prevCooldown, setPrevCooldown] = useState<number | null>(null);
  useEffect(() => {
    if (cooldownUntil && cooldownUntil !== prevCooldown && !vibeError) {
      setDraft('');
      setPrevCooldown(cooldownUntil);
    }
  }, [cooldownUntil, prevCooldown, vibeError]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || cooldownSeconds > 0 || !connected) return;
    onPostVibe(trimmed);
  };

  const renderVibeChip = (vibe: CampusVibe, keySuffix: string) => (
    <div
      key={`${vibe.id}_${keySuffix}`}
      className="inline-flex items-center gap-2 rounded-lg border border-zinc-200/80 bg-white/85 px-2.5 py-1 text-xs text-zinc-700 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900/90 dark:text-zinc-200 shrink-0"
    >
      {vibe.departmentShort && (
        <span className="rounded bg-teal-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
          {vibe.departmentShort}
        </span>
      )}
      <span className="max-w-[260px] truncate font-medium">{vibe.text}</span>
      <span className="font-mono text-[10px] text-zinc-400 dark:text-zinc-500 tabular-nums">
        {formatAge(vibe.createdAt, now, lang)}
      </span>
    </div>
  );

  const shouldMarquee = vibes.length >= 2;

  return (
    <section
      aria-label="Live Campus Vibe Ticker"
      data-testid="campus-vibe-ticker"
      className="mb-4 rounded-2xl border border-zinc-200/80 bg-white/80 p-2.5 shadow-sm backdrop-blur-md dark:border-zinc-800/80 dark:bg-zinc-900/75"
    >
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-teal-500/10 px-2 py-0.5 text-[11px] font-semibold text-teal-700 dark:bg-teal-400/15 dark:text-teal-300 shrink-0">
            <Radio className="h-3 w-3" />
            <span>{s.vibeTickerLabel}</span>
          </span>
          <span className="hidden truncate text-[11px] text-zinc-500 dark:text-zinc-400 sm:inline">
            {s.vibeExpiresHint}
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            onClearError();
            setComposerOpen((prev) => !prev);
          }}
          data-testid="toggle-vibe-composer"
          className="inline-flex min-h-[44px] sm:min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-800 transition-transform active:scale-[0.98] hover:border-teal-500/50 hover:text-teal-700 dark:border-zinc-700/80 dark:bg-zinc-800/80 dark:text-zinc-200 dark:hover:border-teal-400/50 dark:hover:text-teal-300 cursor-pointer"
        >
          {composerOpen ? (
            <>
              <X className="h-3.5 w-3.5" />
              <span>{s.cancel}</span>
            </>
          ) : (
            <>
              <Sparkles className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
              <span>{s.dropVibeBtn}</span>
            </>
          )}
        </button>
      </div>

      {/* Live scrolling or static vibe lane */}
      <div className="mt-2 overflow-hidden rounded-xl border border-zinc-200/70 bg-stone-50/80 px-2 py-1.5 dark:border-zinc-800/70 dark:bg-zinc-950/60">
        {vibes.length === 0 ? (
          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="flex w-full items-center justify-between gap-2 px-1 py-0.5 text-left text-xs text-zinc-500 transition-colors hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
          >
            <span className="truncate">{s.vibeEmpty}</span>
            <span className="shrink-0 font-mono text-[10px] uppercase tracking-wider text-teal-600 dark:text-teal-400">
              LIVE
            </span>
          </button>
        ) : shouldMarquee ? (
          <div className="animate-vibe-marquee items-center gap-2">
            <div className="flex items-center gap-2 pr-2">
              {vibes.map((v) => renderVibeChip(v, 'a'))}
            </div>
            <div className="flex items-center gap-2 pr-2" aria-hidden="true">
              {vibes.map((v) => renderVibeChip(v, 'b'))}
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 overflow-x-auto">
            {vibes.map((v) => renderVibeChip(v, 's'))}
          </div>
        )}
      </div>

      {/* Expandable Drop a Vibe composer */}
      {composerOpen && (
        <form onSubmit={handleSubmit} className="mt-2.5 space-y-2 px-0.5">
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <input
                type="text"
                value={draft}
                onChange={(e) => {
                  if (vibeError) onClearError();
                  setDraft(e.target.value.slice(0, MAX_VIBE_LENGTH));
                }}
                maxLength={MAX_VIBE_LENGTH}
                disabled={cooldownSeconds > 0 || !connected}
                placeholder={s.vibePlaceholder}
                aria-label={s.vibeTickerLabel}
                data-testid="vibe-input"
                className="w-full min-h-[44px] rounded-xl border border-zinc-200 bg-white pl-3 pr-12 text-xs sm:text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 disabled:opacity-60 dark:border-zinc-700/80 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
              />
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 font-mono text-[10px] tabular-nums text-zinc-400 dark:text-zinc-500">
                {draft.length}/{MAX_VIBE_LENGTH}
              </span>
            </div>

            <button
              type="submit"
              disabled={!draft.trim() || cooldownSeconds > 0 || !connected}
              data-testid="vibe-submit-btn"
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-teal-600 px-3.5 text-xs font-semibold text-white transition-transform active:scale-[0.98] hover:bg-teal-500 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              <span>
                {cooldownSeconds > 0
                  ? formatCooldown(cooldownSeconds)
                  : s.vibePostBtn}
              </span>
            </button>
          </div>

          {vibeError && (
            <div
              role="alert"
              data-testid="vibe-error"
              className="flex items-start gap-2 rounded-lg border border-amber-300/80 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/50 dark:text-amber-200"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{vibeError}</span>
            </div>
          )}
        </form>
      )}
    </section>
  );
};
