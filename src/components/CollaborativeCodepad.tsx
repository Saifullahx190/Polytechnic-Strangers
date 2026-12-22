import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type UIEvent } from 'react';
import { Check, Code2, Copy, RotateCcw, Trash2 } from 'lucide-react';
import {
  CODEPAD_LANGUAGES,
  CODEPAD_MAX_BYTES,
  CODEPAD_STARTER_SNIPPETS,
  getUtf8ByteLength,
  sanitizeCodepadText,
  tokenizeCodeLine,
  type CodeTokenKind,
  type CodepadLanguage,
  type CodepadState,
} from '../shared/engineeringLab';
import type { UiLanguage } from '../shared/i18n';
import { triggerHaptic } from '../utils/haptics';

interface CollaborativeCodepadProps {
  state: CodepadState;
  disabled: boolean;
  isP2pActive: boolean;
  lang: UiLanguage;
  hapticsEnabled: boolean;
  errorMessage?: string | null;
  onChangeState: (next: CodepadState) => void;
}

const LANGUAGE_LABELS: Record<CodepadLanguage, string> = {
  c: 'C',
  python: 'Python',
  javascript: 'JS',
  html: 'HTML',
};

const TOKEN_CLASSES: Record<CodeTokenKind, string> = {
  plain: 'text-zinc-900 dark:text-zinc-100',
  keyword: 'text-emerald-700 dark:text-emerald-400 font-semibold',
  string: 'text-sky-700 dark:text-sky-300',
  comment: 'text-zinc-400 dark:text-zinc-500 italic',
  number: 'text-amber-700 dark:text-amber-300',
  tag: 'text-emerald-700 dark:text-emerald-400 font-semibold',
  attr: 'text-cyan-700 dark:text-cyan-300',
  operator: 'text-zinc-500 dark:text-zinc-400',
};

export function CollaborativeCodepad({
  state,
  disabled,
  isP2pActive,
  lang,
  hapticsEnabled,
  errorMessage,
  onChangeState,
}: CollaborativeCodepadProps) {
  const [copied, setCopied] = useState(false);
  const [capHit, setCapHit] = useState(false);
  const highlightRef = useRef<HTMLDivElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, []);

  const byteLength = useMemo(() => getUtf8ByteLength(state.code), [state.code]);
  const lines = useMemo(() => state.code.split('\n'), [state.code]);

  const tokenizedLines = useMemo(
    () => lines.map((line) => tokenizeCodeLine(line, state.language)),
    [lines, state.language],
  );

  const handleCodeChange = useCallback(
    (rawValue: string) => {
      if (disabled) return;
      const sanitized = sanitizeCodepadText(rawValue);
      setCapHit(getUtf8ByteLength(rawValue) > CODEPAD_MAX_BYTES);
      onChangeState({
        language: state.language,
        code: sanitized,
        revision: state.revision + 1,
      });
    },
    [disabled, onChangeState, state.language, state.revision],
  );

  const handleLanguageChange = useCallback(
    (nextLang: CodepadLanguage) => {
      if (disabled || nextLang === state.language) return;
      triggerHaptic('tap', hapticsEnabled);
      const isCurrentlyStarter = Object.values(CODEPAD_STARTER_SNIPPETS).includes(
        state.code.trim(),
      );
      const nextCode =
        state.code.trim().length === 0 || isCurrentlyStarter
          ? CODEPAD_STARTER_SNIPPETS[nextLang]
          : state.code;
      setCapHit(false);
      onChangeState({
        language: nextLang,
        code: nextCode,
        revision: state.revision + 1,
      });
    },
    [disabled, hapticsEnabled, onChangeState, state.code, state.language, state.revision],
  );

  const handleLoadStarter = useCallback(() => {
    if (disabled) return;
    triggerHaptic('tap', hapticsEnabled);
    setCapHit(false);
    onChangeState({
      language: state.language,
      code: CODEPAD_STARTER_SNIPPETS[state.language],
      revision: state.revision + 1,
    });
  }, [disabled, hapticsEnabled, onChangeState, state.language, state.revision]);

  const handleClear = useCallback(() => {
    if (disabled) return;
    triggerHaptic('tap', hapticsEnabled);
    setCapHit(false);
    onChangeState({
      language: state.language,
      code: '',
      revision: state.revision + 1,
    });
  }, [disabled, hapticsEnabled, onChangeState, state.language, state.revision]);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(state.code);
      triggerHaptic('tap', hapticsEnabled);
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        copyTimerRef.current = null;
        setCopied(false);
      }, 1800);
    } catch {
      // Ignore clipboard permission denial
    }
  }, [hapticsEnabled, state.code]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key !== 'Tab' || disabled) return;
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const nextRaw = `${state.code.slice(0, start)}  ${state.code.slice(end)}`;
      handleCodeChange(nextRaw);
      window.requestAnimationFrame(() => {
        target.selectionStart = start + 2;
        target.selectionEnd = start + 2;
      });
    },
    [disabled, handleCodeChange, state.code],
  );

  const handleScroll = useCallback((e: UIEvent<HTMLTextAreaElement>) => {
    const { scrollTop, scrollLeft } = e.currentTarget;
    if (highlightRef.current) {
      highlightRef.current.scrollTop = scrollTop;
      highlightRef.current.scrollLeft = scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = scrollTop;
    }
  }, []);

  const nearLimit = byteLength >= CODEPAD_MAX_BYTES - 256;

  return (
    <div
      data-testid="collaborative-codepad"
      className="space-y-2.5"
    >
      {/* Language Selector + Actions Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label={lang === 'bn' ? 'প্রোগ্রামিং ভাষা' : 'Programming language'}
          className="inline-flex items-center gap-1 p-1 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-100 dark:bg-[#0b0e14]"
        >
          {CODEPAD_LANGUAGES.map((l) => {
            const active = state.language === l;
            return (
              <button
                key={l}
                type="button"
                data-testid={`codepad-lang-${l}`}
                aria-pressed={active}
                disabled={disabled}
                onClick={() => handleLanguageChange(l)}
                className={`min-h-[44px] sm:min-h-[32px] px-2.5 rounded-lg text-xs font-mono font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50 ${
                  active
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                {LANGUAGE_LABELS[l]}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-testid="codepad-starter-btn"
            disabled={disabled}
            onClick={handleLoadStarter}
            title={lang === 'bn' ? 'স্টার্টার কোড লোড করো' : 'Load starter snippet'}
            className="min-h-[44px] sm:min-h-[34px] px-2.5 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 hover:bg-stone-100 dark:bg-[#191e2a] dark:hover:bg-white/[0.08] text-xs font-medium text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden min-[380px]:inline">
              {lang === 'bn' ? 'নমুনা' : 'Sample'}
            </span>
          </button>

          <button
            type="button"
            data-testid="codepad-clear-btn"
            disabled={disabled || state.code.length === 0}
            onClick={handleClear}
            aria-label={lang === 'bn' ? 'কোড মুছে ফেলো' : 'Clear code'}
            title={lang === 'bn' ? 'মুছো' : 'Clear'}
            className="min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] px-2 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 hover:bg-stone-100 dark:bg-[#191e2a] dark:hover:bg-white/[0.08] text-zinc-600 dark:text-zinc-300 inline-flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40"
          >
            <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </button>

          <button
            type="button"
            data-testid="codepad-copy-btn"
            onClick={() => void handleCopy()}
            className="min-h-[44px] sm:min-h-[34px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>
              {copied
                ? lang === 'bn'
                  ? 'কপি হয়েছে'
                  : 'Copied'
                : lang === 'bn'
                  ? 'কপি'
                  : 'Copy'}
            </span>
          </button>
        </div>
      </div>

      {/* Unboxed Studio Metadata Line */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-zinc-500 dark:text-zinc-400">
        <span className="inline-flex items-center gap-1.5">
          <Code2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" aria-hidden="true" />
          <span>{isP2pActive ? 'P2P Live Sync' : 'WebSocket Sync'}</span>
          <span aria-hidden="true">·</span>
          <span>
            {lang === 'bn' ? 'শুধুমাত্র নিরাপদ টেক্সট (কোনো এক্সিকিউশন নয়)' : 'Plain-text only · Zero eval'}
          </span>
        </span>
        <span
          data-testid="codepad-byte-counter"
          className={`font-mono tabular-nums ${
            nearLimit ? 'text-amber-600 dark:text-amber-400 font-semibold' : ''
          }`}
        >
          {byteLength} / {CODEPAD_MAX_BYTES} B · {lines.length}L
        </span>
      </div>

      {/* Synchronized Line-Numbered + Tokenized Span Editor Stage */}
      <div className="relative flex rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] overflow-hidden h-[250px] sm:h-[285px]">
        {/* Line Number Gutter */}
        <div
          ref={gutterRef}
          aria-hidden="true"
          className="select-none shrink-0 w-9 sm:w-10 py-3 px-1.5 text-right font-mono text-[12px] leading-[1.6] tabular-nums text-zinc-400 dark:text-zinc-600 bg-stone-100/80 dark:bg-[#12161f] border-r border-zinc-200/80 dark:border-white/[0.06] overflow-hidden"
        >
          {lines.map((_, idx) => (
            <div key={idx}>{idx + 1}</div>
          ))}
        </div>

        {/* Layered Tokenized Backdrop + Transparent Interactive Textarea */}
        <div className="relative flex-1 min-w-0 overflow-hidden">
          {/* Pure Safe React Text Spans (ZERO dangerouslySetInnerHTML) */}
          <div
            ref={highlightRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden p-3 font-mono text-[12.5px] sm:text-[13px] leading-[1.6] whitespace-pre"
          >
            {tokenizedLines.map((lineTokens, lineIdx) => (
              <div key={lineIdx} className="min-h-[1.6em]">
                {lineTokens.length === 0
                  ? '\u00A0'
                  : lineTokens.map((tok, tokIdx) => (
                      <span key={tokIdx} className={TOKEN_CLASSES[tok.kind]}>
                        {tok.text}
                      </span>
                    ))}
              </div>
            ))}
          </div>

          <textarea
            data-testid="codepad-textarea"
            value={state.code}
            disabled={disabled}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            wrap="off"
            aria-label={
              lang === 'bn'
                ? 'লাইভ কোলাবোরেটিভ কোডপ্যাড এডিটর'
                : 'Live collaborative codepad editor'
            }
            placeholder={
              lang === 'bn'
                ? 'এখানে C, Python, JS বা HTML কোড লিখুন — বন্ধুর স্ক্রিনে লাইভ সিঙ্ক হবে…'
                : 'Write C, Python, JS, or HTML here — syncs live with your study partner…'
            }
            onChange={(e) => handleCodeChange(e.target.value)}
            onKeyDown={handleKeyDown}
            onScroll={handleScroll}
            className="relative z-10 w-full h-full resize-none bg-transparent p-3 font-mono text-[12.5px] sm:text-[13px] leading-[1.6] text-transparent caret-emerald-600 dark:caret-emerald-400 selection:bg-emerald-500/25 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none overflow-auto disabled:cursor-not-allowed"
          />
        </div>
      </div>

      {(capHit || errorMessage) && (
        <p className="text-xs text-amber-700 dark:text-amber-300">
          {errorMessage ??
            (lang === 'bn'
              ? 'সর্বোচ্চ ৪ KB (৪,০৯৬ বাইট) সীমা পূর্ণ হয়েছে।'
              : 'Maximum 4 KB (4,096 bytes) safety limit reached.')}
        </p>
      )}
    </div>
  );
}
