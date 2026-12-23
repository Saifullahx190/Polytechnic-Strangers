import { memo, useState } from 'react';
import { ChevronDown, Sparkles, X } from 'lucide-react';
import type { UiLanguage } from '../shared/i18n';
import {
  MAX_VIBE_TAGS,
  VIBE_CATEGORIES,
  VIBE_TAG_DEFINITIONS,
  getVibeTagLabel,
  type VibeMatchPreview,
  type VibeTagId,
} from '../shared/vibeMatch';
import { triggerHaptic } from '../utils/haptics';

interface VibeTagPickerProps {
  selectedTags: readonly VibeTagId[];
  onChangeTags: (next: VibeTagId[]) => void;
  lang: UiLanguage;
  hapticsEnabled?: boolean;
}

/**
 * Progressive-disclosure on-device Vibe Tag selector tucked inside the Hero card.
 * Collapsed by default so the landing screen stays ultra-clean and uncluttered.
 */
export const VibeTagPicker = memo(function VibeTagPicker({
  selectedTags,
  onChangeTags,
  lang,
  hapticsEnabled = false,
}: VibeTagPickerProps) {
  const [open, setOpen] = useState(false);

  const toggleTag = (id: VibeTagId) => {
    triggerHaptic('tap', hapticsEnabled);
    if (selectedTags.includes(id)) {
      onChangeTags(selectedTags.filter((item) => item !== id));
      return;
    }
    if (selectedTags.length >= MAX_VIBE_TAGS) return;
    onChangeTags([...selectedTags, id]);
  };

  const count = selectedTags.length;
  const previewLabels = selectedTags
    .slice(0, 2)
    .map((id) => getVibeTagLabel(id, lang))
    .filter(Boolean);

  return (
    <div data-testid="vibe-tag-picker" className="pt-0.5">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-testid="vibe-tags-toggle"
          aria-expanded={open}
          onClick={() => {
            triggerHaptic('tap', hapticsEnabled);
            setOpen((prev) => !prev);
          }}
          className={`micro-spring min-h-[44px] sm:min-h-[34px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
            open || count > 0
              ? 'border-emerald-500/45 bg-emerald-500/[0.08] text-emerald-800 dark:text-emerald-300'
              : 'border-zinc-200/80 dark:border-white/[0.08] bg-transparent hover:bg-stone-100/80 dark:hover:bg-white/[0.04] text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
          }`}
        >
          <Sparkles
            className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
            aria-hidden="true"
          />
          <span className={lang === 'bn' ? 'leading-[1.4]' : undefined}>
            {lang === 'bn'
              ? count > 0
                ? `ভাইব ট্যাগ (${count}/${MAX_VIBE_TAGS})`
                : `ভাইব ট্যাগ যোগ করো (0/${MAX_VIBE_TAGS})`
              : count > 0
                ? `Vibe Tags (${count}/${MAX_VIBE_TAGS})`
                : `Add Vibe Tags (0/${MAX_VIBE_TAGS})`}
          </span>
          <ChevronDown
            className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
              open ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>

        {!open && count > 0 && (
          <div className="flex items-center gap-1.5 min-w-0 text-[11px] text-zinc-500 dark:text-zinc-400">
            <span className="truncate">
              {previewLabels.join(' · ')}
              {count > 2 ? ` +${count - 2}` : ''}
            </span>
          </div>
        )}
      </div>

      {open && (
        <div
          data-testid="vibe-tags-panel"
          className="animate-bubble-in mt-2.5 rounded-2xl border border-zinc-200/85 dark:border-white/[0.08] bg-stone-50/75 dark:bg-[#0b0e14]/80 p-3 sm:p-3.5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
              {lang === 'bn'
                ? 'সর্বোচ্চ ৫টি ট্যাগ বাছাই করো — শুধু তোমার ডিভাইসেই থাকে, ম্যাচে E2E এনক্রিপ্টেড শেয়ার হয়।'
                : 'Pick up to 5 tags — saved only on your device & shared E2E encrypted on match.'}
            </p>
            {count > 0 && (
              <button
                type="button"
                data-testid="vibe-tags-clear"
                onClick={() => {
                  triggerHaptic('tap', hapticsEnabled);
                  onChangeTags([]);
                }}
                className="min-h-[32px] px-2 rounded-lg text-[11px] font-semibold text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {lang === 'bn' ? 'মুছো' : 'Clear'}
              </button>
            )}
          </div>

          <div className="space-y-2.5">
            {VIBE_CATEGORIES.map((category) => {
              const items = VIBE_TAG_DEFINITIONS.filter(
                (t) => t.category === category.id,
              );
              return (
                <div key={category.id} className="space-y-1.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    {lang === 'bn' ? category.labelBn : category.labelEn}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {items.map((tag) => {
                      const active = selectedTags.includes(tag.id);
                      const atLimit = !active && count >= MAX_VIBE_TAGS;
                      return (
                        <button
                          key={tag.id}
                          type="button"
                          data-testid={`vibe-tag-${tag.id}`}
                          aria-pressed={active}
                          disabled={atLimit}
                          onClick={() => toggleTag(tag.id)}
                          className={`micro-spring min-h-[38px] sm:min-h-[30px] px-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                            active
                              ? 'border-emerald-500/70 bg-emerald-500/14 text-emerald-800 dark:text-emerald-300 font-semibold'
                              : 'border-zinc-200/90 dark:border-white/[0.08] bg-white/90 dark:bg-[#12161f] text-zinc-700 dark:text-zinc-300 hover:border-emerald-500/40'
                          }`}
                        >
                          {lang === 'bn' ? tag.labelBn : tag.labelEn}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
});

interface VibeChemistryStripProps {
  preview: VibeMatchPreview;
  lang: UiLanguage;
  disabled?: boolean;
  onSelectIcebreaker: (text: string) => void;
  onDismiss: () => void;
}

/**
 * Minimal inline Live Chemistry Match Pill + 2 subtle 1-tap bilingual icebreakers
 * shown at the top of a fresh 1-on-1 chat. Auto-dismisses once messages start flowing.
 */
export const VibeChemistryStrip = memo(function VibeChemistryStrip({
  preview,
  lang,
  disabled = false,
  onSelectIcebreaker,
  onDismiss,
}: VibeChemistryStripProps) {
  const sharedLabels = preview.sharedTags
    .slice(0, 3)
    .map((id) => getVibeTagLabel(id, lang))
    .filter(Boolean);
  const extraCount = Math.max(0, preview.sharedTags.length - 3);

  const pillHeadline =
    preview.status === 'matched' && preview.matchPercent !== null
      ? lang === 'bn'
        ? `${preview.matchPercent}% ভাইব ম্যাচ · মিল: ${sharedLabels.join(', ')}${extraCount > 0 ? ` +${extraCount}` : ''}`
        : `${preview.matchPercent}% Vibe Match · Shared: ${sharedLabels.join(', ')}${extraCount > 0 ? ` +${extraCount}` : ''}`
      : preview.status === 'fresh'
        ? lang === 'bn'
          ? 'নতুন ভাইব · ভিন্ন দুনিয়ার আড্ডা'
          : 'Fresh Vibe · Different Worlds'
        : lang === 'bn'
          ? 'আড্ডা শুরু করার টিপস'
          : 'Quick Adda Icebreakers';

  return (
    <div
      data-testid="vibe-match-strip"
      className="animate-bubble-in mx-auto w-full max-w-lg flex flex-col items-center gap-2 py-0.5"
    >
      <div className="inline-flex items-center gap-1.5 max-w-full rounded-full border border-emerald-500/30 bg-emerald-500/[0.07] dark:bg-emerald-500/[0.1] px-3 py-1">
        <Sparkles
          className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
          aria-hidden="true"
        />
        <span
          data-testid="vibe-match-pill"
          className={`text-xs font-semibold text-emerald-900 dark:text-emerald-200 truncate ${
            lang === 'bn' ? 'leading-[1.45]' : 'leading-snug'
          }`}
        >
          {pillHeadline}
        </span>
        <button
          type="button"
          data-testid="vibe-match-dismiss"
          onClick={onDismiss}
          aria-label={lang === 'bn' ? 'প্রিভিউ বন্ধ করো' : 'Dismiss vibe preview'}
          className="ml-0.5 p-0.5 rounded-full text-emerald-700/70 hover:text-emerald-900 dark:text-emerald-300/70 dark:hover:text-emerald-100 cursor-pointer shrink-0"
        >
          <X className="w-3 h-3" aria-hidden="true" />
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-1.5 w-full">
        {preview.icebreakers.map((prompt, idx) => (
          <button
            key={idx}
            type="button"
            data-testid="vibe-icebreaker-chip"
            disabled={disabled}
            onClick={() => onSelectIcebreaker(prompt)}
            className={`micro-spring min-h-[44px] sm:min-h-[34px] max-w-full px-3 py-1.5 rounded-xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/90 hover:border-emerald-500/50 hover:bg-emerald-500/[0.05] dark:bg-[#12161f] dark:hover:border-emerald-500/45 text-xs font-medium text-zinc-700 dark:text-zinc-200 text-left transition-colors cursor-pointer disabled:opacity-50 ${
              lang === 'bn' ? 'leading-[1.55]' : 'leading-snug'
            }`}
          >
            {prompt}
          </button>
        ))}
      </div>
    </div>
  );
});
