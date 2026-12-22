import { Suspense, lazy, memo, useRef, useState } from 'react';
import {
  Award,
  Check,
  CheckCheck,
  Eye,
  Flag,
  Reply,
  ShieldAlert,
  Smile,
  Sparkles,
} from 'lucide-react';
import {
  QUICK_REACTIONS,
  type ChatMessage,
  type QuickReaction,
} from '../shared/constants';
import { getVibeStamp, isValidVibeStampId } from '../shared/chemistry';
import { getUiStrings, type UiLanguage } from '../shared/i18n';
import { formatMessageTime } from '../shared/validation';
import type { MessageGroupPosition } from '../shared/messageGrouping';

const LazyVoiceClipBubble = lazy(() =>
  import('./VoiceClipBubble').then((m) => ({ default: m.VoiceClipBubble })),
);

interface MessageBubbleProps {
  message: ChatMessage;
  groupPosition?: MessageGroupPosition;
  isReactionPickerOpen: boolean;
  onToggleReactionPicker: (messageId: string | null) => void;
  onReact: (messageId: string, emoji: QuickReaction) => void;
  onReply: (message: ChatMessage) => void;
  onReportMessage?: () => void;
  isLatestSeen?: boolean;
  disabled?: boolean;
  accentSolidBg?: string;
  lang?: UiLanguage;
}

function getBubbleRadiusClass(
  isYou: boolean,
  groupPosition: MessageGroupPosition,
): string {
  if (isYou) {
    if (groupPosition === 'first') return 'rounded-2xl rounded-br-[5px]';
    if (groupPosition === 'middle') return 'rounded-2xl rounded-r-[5px]';
    if (groupPosition === 'last') return 'rounded-2xl rounded-tr-[5px] rounded-br-md';
    return 'rounded-2xl rounded-br-md';
  }
  if (groupPosition === 'first') return 'rounded-2xl rounded-bl-[5px]';
  if (groupPosition === 'middle') return 'rounded-2xl rounded-l-[5px]';
  if (groupPosition === 'last') return 'rounded-2xl rounded-tl-[5px] rounded-bl-md';
  return 'rounded-2xl rounded-bl-md';
}

export const MessageBubble = memo(function MessageBubble({
  message,
  groupPosition = 'single',
  isReactionPickerOpen,
  onToggleReactionPicker,
  onReact,
  onReply,
  onReportMessage,
  isLatestSeen = false,
  disabled = false,
  accentSolidBg = 'bg-teal-700 dark:bg-teal-600',
  lang = 'en',
}: MessageBubbleProps) {
  const s = getUiStrings(lang);
  const isIcebreaker =
    message.kind === 'icebreaker' || message.sender === 'system';
  const isStamp =
    message.kind === 'stamp' && isValidVibeStampId(message.stampId);
  const isYou = message.sender === 'you';
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const [swipeOffset, setSwipeOffset] = useState(0);
  const [blurRevealed, setBlurRevealed] = useState(false);

  const isAutoBlurred =
    !isYou && Boolean(message.flaggedBlur) && !blurRevealed;

  const renderDeliveryReceipt = () => {
    if (!isYou || !message.deliveryStatus) return null;

    if (message.deliveryStatus === 'seen') {
      if (isLatestSeen) {
        return (
          <span
            data-testid="seen-receipt"
            data-receipt-status="seen"
            aria-label={s.seenLabel}
            className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-teal-600 dark:text-teal-400 drop-shadow-[0_0_6px_rgba(20,184,166,0.45)] animate-bubble-in"
          >
            <CheckCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{s.seenLabel}</span>
          </span>
        );
      }
      return (
        <span
          data-testid="message-receipt"
          data-receipt-status="seen"
          aria-label={s.seenLabel}
          className="inline-flex items-center text-teal-600/80 dark:text-teal-400/80"
        >
          <CheckCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        </span>
      );
    }

    if (message.deliveryStatus === 'delivered') {
      return (
        <span
          data-testid="message-receipt"
          data-receipt-status="delivered"
          aria-label="Delivered"
          className="inline-flex items-center text-zinc-400 dark:text-zinc-500"
        >
          <CheckCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        </span>
      );
    }

    return (
      <span
        data-testid="message-receipt"
        data-receipt-status="sent"
        aria-label="Sent"
        className="inline-flex items-center text-zinc-400 dark:text-zinc-500"
      >
        <Check className="w-3 h-3 shrink-0" aria-hidden="true" />
      </span>
    );
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (disabled || isIcebreaker || isAutoBlurred) return;
    const touch = e.touches[0];
    if (!touch) return;
    touchStartX.current = touch.clientX;
    touchStartY.current = touch.clientY;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (
      disabled ||
      isIcebreaker ||
      isAutoBlurred ||
      touchStartX.current === null ||
      touchStartY.current === null
    )
      return;
    const touch = e.touches[0];
    if (!touch) return;
    const dx = touch.clientX - touchStartX.current;
    const dy = Math.abs(touch.clientY - touchStartY.current);

    // Only activate horizontal swipe-right-to-reply when gesture is mostly horizontal
    if (dx > 8 && dy < 24) {
      setSwipeOffset(Math.min(dx, 56));
    }
  };

  const handleTouchEnd = () => {
    if (swipeOffset >= 40 && !disabled && !isAutoBlurred) {
      onReply(message);
    }
    touchStartX.current = null;
    touchStartY.current = null;
    setSwipeOffset(0);
  };

  const reactionList: { emoji: QuickReaction; count: number; byYou: boolean }[] =
    [];
  if (message.reactions.you && message.reactions.stranger) {
    if (message.reactions.you === message.reactions.stranger) {
      reactionList.push({
        emoji: message.reactions.you,
        count: 2,
        byYou: true,
      });
    } else {
      reactionList.push({
        emoji: message.reactions.you,
        count: 1,
        byYou: true,
      });
      reactionList.push({
        emoji: message.reactions.stranger,
        count: 1,
        byYou: false,
      });
    }
  } else if (message.reactions.you) {
    reactionList.push({ emoji: message.reactions.you, count: 1, byYou: true });
  } else if (message.reactions.stranger) {
    reactionList.push({
      emoji: message.reactions.stranger,
      count: 1,
      byYou: false,
    });
  }

  // Animated Polytechnic Vibe Stamp Card
  if (isStamp && isValidVibeStampId(message.stampId)) {
    const stamp = getVibeStamp(message.stampId);
    const title = lang === 'bn' ? stamp.titleBn : stamp.titleEn;
    const subtitle = lang === 'bn' ? stamp.subtitleBn : stamp.subtitleEn;

    return (
      <div
        data-testid="vibe-stamp-card"
        data-stamp-id={stamp.id}
        data-group-position="single"
        className={`mt-3 first:mt-0 group flex flex-col animate-stamp-in ${
          isYou ? 'items-end' : 'items-start'
        }`}
      >
        <div
          className={`w-full max-w-[260px] sm:max-w-[290px] rounded-2xl border px-3.5 py-3 shadow-sm backdrop-blur-md ${stamp.accentBg} ${stamp.accentBorder}`}
        >
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span
              className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wider uppercase ${stamp.accentBorder} ${stamp.accentText} bg-white/60 dark:bg-zinc-950/50`}
            >
              <Award className="w-3 h-3" aria-hidden="true" />
              <span>{stamp.tag} STAMP</span>
            </span>
            <span className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
              {isYou
                ? lang === 'bn'
                  ? 'আপনি'
                  : 'You'
                : lang === 'bn'
                  ? 'অপরিচিত বন্ধু'
                  : 'Stranger'}
            </span>
          </div>

          <p
            className={`font-display text-sm sm:text-base font-bold leading-snug ${stamp.accentText}`}
          >
            {title}
          </p>
          <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-300 leading-snug">
            {subtitle}
          </p>
        </div>

        <div
          className={`mt-1 flex items-center gap-2 px-1 ${
            isYou ? 'flex-row-reverse' : 'flex-row'
          }`}
        >
          <span className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
            {formatMessageTime(message.timestamp)}
          </span>
          {renderDeliveryReceipt()}
          {reactionList.length > 0 && (
            <div className="flex items-center gap-1">
              {reactionList.map((r) => (
                <button
                  key={r.emoji}
                  type="button"
                  disabled={disabled}
                  onClick={() => onReact(message.id, r.emoji)}
                  aria-label={`${r.emoji} reaction${r.count > 1 ? ` (${r.count})` : ''}`}
                  className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-xs border transition-colors ${
                    r.byYou
                      ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-300 dark:border-teal-700 text-teal-900 dark:text-teal-200'
                      : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  <span>{r.emoji}</span>
                  {r.count > 1 && (
                    <span className="text-[10px] font-medium tabular-nums">
                      {r.count}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Synchronized Polytechnic Icebreaker Prompt Card
  if (isIcebreaker) {
    return (
      <div
        data-testid="icebreaker-card"
        data-group-position="single"
        className="mt-3 first:mt-0 mx-auto w-full max-w-lg animate-bubble-in"
      >
        <div className="rounded-2xl border border-teal-200/80 dark:border-teal-800/70 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md px-4 py-3.5 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-teal-700 dark:text-teal-300">
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                Polytechnic Icebreaker
                {message.icebreakerCategory
                  ? ` · ${message.icebreakerCategory}`
                  : ''}
              </span>
            </span>
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums shrink-0">
              {formatMessageTime(message.timestamp)}
            </span>
          </div>

          <p className="text-sm sm:text-[15px] font-medium text-zinc-900 dark:text-zinc-100 leading-relaxed">
            {message.text}
          </p>

          {!disabled && (
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => onReply(message)}
                className="min-h-[44px] sm:min-h-[36px] px-3 rounded-lg bg-stone-100 hover:bg-stone-200/80 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Reply className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reply to prompt</span>
              </button>

              {reactionList.length > 0 && (
                <div className="flex items-center gap-1">
                  {reactionList.map((r) => (
                    <button
                      key={r.emoji}
                      type="button"
                      onClick={() => onReact(message.id, r.emoji)}
                      aria-label={`${r.emoji} reaction${r.count > 1 ? ` (${r.count})` : ''}`}
                      className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-xs border transition-colors cursor-pointer ${
                        r.byYou
                          ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-300 dark:border-teal-700 text-teal-900 dark:text-teal-200'
                          : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      <span>{r.emoji}</span>
                      {r.count > 1 && (
                        <span className="text-[10px] font-medium tabular-nums">
                          {r.count}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  const isGroupedContinuation =
    groupPosition === 'middle' || groupPosition === 'last';
  const showMetaRow =
    groupPosition === 'single' ||
    groupPosition === 'last' ||
    reactionList.length > 0 ||
    isLatestSeen ||
    isReactionPickerOpen;
  const radiusClass = getBubbleRadiusClass(isYou, groupPosition);

  return (
    <div
      data-testid={`message-${message.sender}`}
      data-group-position={groupPosition}
      className={`${
        isGroupedContinuation ? 'mt-0.5' : 'mt-3 first:mt-0'
      } ${!isReactionPickerOpen ? 'message-row-cv' : ''} group flex flex-col animate-bubble-in ${
        isYou ? 'items-end' : 'items-start'
      }`}
    >
      <div
        className={`relative flex items-end gap-1.5 max-w-full ${
          isYou ? 'flex-row-reverse' : 'flex-row'
        }`}
        style={
          swipeOffset > 0
            ? {
                transform: `translateX(${swipeOffset}px)`,
                transition: 'none',
              }
            : { transition: 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)' }
        }
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {/* Message Bubble */}
        <div
          className={`min-w-0 max-w-[calc(100%-5.5rem)] sm:max-w-[72%] ${radiusClass} px-3.5 ${
            groupPosition === 'single' ? 'py-2.5' : 'py-2'
          } text-sm sm:text-[15px] leading-relaxed break-words whitespace-pre-wrap shadow-[0_1px_2px_rgba(0,0,0,0.04)] ${
            isYou
              ? `${accentSolidBg} text-white`
              : isAutoBlurred
                ? 'bg-amber-50/90 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 border border-amber-300/80 dark:border-amber-700/60'
                : 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 border border-zinc-200/90 dark:border-zinc-800'
          }`}
        >
          {/* Quoted Reply Snippet */}
          {message.replyTo && !isAutoBlurred && (
            <div
              className={`mb-2 rounded-xl px-2.5 py-1.5 text-xs leading-snug ${
                isYou
                  ? 'bg-black/20 text-white/95'
                  : 'bg-stone-100 dark:bg-zinc-800/80 text-zinc-600 dark:text-zinc-300'
              }`}
            >
              <span className="block font-semibold opacity-90">
                {message.replyTo.sender === 'you'
                  ? 'You'
                  : message.replyTo.sender === 'system'
                    ? 'Icebreaker'
                    : 'Stranger'}
              </span>
              <span className="block truncate opacity-85">
                {message.replyTo.text}
              </span>
            </div>
          )}

          {isAutoBlurred ? (
            <div
              data-testid="auto-blur-shield"
              className="space-y-2.5 py-0.5"
            >
              <div className="flex items-start gap-2">
                <ShieldAlert
                  className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="min-w-0 space-y-1">
                  <p className="text-xs font-semibold text-amber-900 dark:text-amber-200 leading-snug">
                    {s.blurShieldNotice}
                  </p>
                  <p
                    aria-hidden="true"
                    className="text-xs text-zinc-500 dark:text-zinc-400 blur-sm select-none pointer-events-none truncate max-w-[180px]"
                  >
                    {message.text}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="blur-reveal-btn"
                  onClick={() => setBlurRevealed(true)}
                  className="min-h-[44px] sm:min-h-[36px] px-3 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-stone-100 dark:hover:bg-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{s.tapToView}</span>
                </button>
                {onReportMessage && !disabled && (
                  <button
                    type="button"
                    data-testid="blur-report-btn"
                    onClick={onReportMessage}
                    className="min-h-[44px] sm:min-h-[36px] px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Flag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{s.reportShort}</span>
                  </button>
                )}
              </div>
            </div>
          ) : message.kind === 'voice' && message.voiceClip ? (
            <Suspense
              fallback={
                <div className="w-[215px] h-11 rounded-lg bg-black/10 dark:bg-white/[0.06] animate-pulse" />
              }
            >
              <LazyVoiceClipBubble
                clip={message.voiceClip}
                isYou={isYou}
                lang={lang}
              />
            </Suspense>
          ) : (
            <p>{message.text}</p>
          )}
        </div>

        {/* Inline Action Controls (Reply & React) */}
        {!disabled && !isAutoBlurred && (
          <div className="flex items-center gap-0.5 shrink-0 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity">
            <button
              type="button"
              onClick={() => onReply(message)}
              aria-label={`Reply to ${isYou ? 'your' : 'stranger'} message`}
              title="Reply"
              className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-800 hover:bg-zinc-200/70 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 transition-colors focus-visible:outline-2 focus-visible:outline-teal-600 cursor-pointer"
            >
              <Reply className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() =>
                onToggleReactionPicker(isReactionPickerOpen ? null : message.id)
              }
              aria-label={`React to ${isYou ? 'your' : 'stranger'} message`}
              aria-expanded={isReactionPickerOpen}
              title="React"
              className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-800 hover:bg-zinc-200/70 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 transition-colors focus-visible:outline-2 focus-visible:outline-teal-600 cursor-pointer"
            >
              <Smile className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Quick Emoji Reaction Picker */}
      {isReactionPickerOpen && !disabled && !isAutoBlurred && (
        <div
          role="toolbar"
          aria-label="Quick emoji reactions"
          className={`mt-1.5 inline-flex items-center gap-1 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 shadow-md px-2 py-1 z-20 animate-bubble-in ${
            isYou ? 'self-end' : 'self-start'
          }`}
        >
          {QUICK_REACTIONS.map((emoji) => {
            const active = message.reactions.you === emoji;
            return (
              <button
                key={emoji}
                type="button"
                aria-label={`React with ${emoji}`}
                aria-pressed={active}
                onClick={() => {
                  onReact(message.id, emoji);
                  onToggleReactionPicker(null);
                }}
                className={`min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center rounded-full text-base transition-transform hover:scale-115 active:scale-95 cursor-pointer ${
                  active
                    ? 'bg-teal-100 dark:bg-teal-900/60'
                    : 'hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                {emoji}
              </button>
            );
          })}
        </div>
      )}

      {/* Active Reactions, Subtle Crisp Timestamp & Live Delivery/Seen Receipt Row */}
      {showMetaRow && (
        <div
          data-testid="message-meta-row"
          className={`mt-1 flex items-center gap-2 px-1 ${
            isYou ? 'flex-row-reverse' : 'flex-row'
          }`}
        >
          <div
            className={`inline-flex items-center gap-1.5 ${
              isYou ? 'flex-row-reverse' : 'flex-row'
            }`}
          >
            {renderDeliveryReceipt()}
            <span className="text-[10.5px] font-medium text-zinc-500/85 dark:text-zinc-400/85 tabular-nums tracking-tight">
              {formatMessageTime(message.timestamp)}
            </span>
          </div>

          {reactionList.length > 0 && (
            <div className="flex items-center gap-1">
              {reactionList.map((r) => (
                <button
                  key={r.emoji}
                  type="button"
                  disabled={disabled}
                  onClick={() => onReact(message.id, r.emoji)}
                  aria-label={`${r.emoji} reaction${r.count > 1 ? ` (${r.count})` : ''}`}
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs border transition-transform active:scale-95 ${
                    r.byYou
                      ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-300 dark:border-teal-700 text-teal-900 dark:text-teal-200'
                      : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  <span>{r.emoji}</span>
                  {r.count > 1 && (
                    <span className="text-[10px] font-medium tabular-nums">
                      {r.count}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
});
