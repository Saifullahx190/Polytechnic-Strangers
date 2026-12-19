import { useEffect, useState } from 'react';
import { ArrowLeft, Trash2, X } from 'lucide-react';
import { MAX_DAILY_SAVES, type SavedChatRecord } from '../shared/constants';
import { formatMessageTime } from '../shared/validation';
import { formatExpiryRemaining } from '../utils/localStorageVault';

interface SavedChatsDrawerProps {
  open: boolean;
  onClose: () => void;
  savedChats: SavedChatRecord[];
  remainingToday: number;
  onDeleteChat: (chatId: string) => void;
}

export function SavedChatsDrawer({
  open,
  onClose,
  savedChats,
  remainingToday,
  onDeleteChat,
}: SavedChatsDrawerProps) {
  const [activeChatId, setActiveChatId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setActiveChatId(null);
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeChatId) setActiveChatId(null);
        else onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, activeChatId, onClose]);

  if (!open) return null;

  const activeChat = savedChats.find((c) => c.id === activeChatId) ?? null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-zinc-950/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="saved-chats-title"
      onClick={onClose}
    >
      <div
        className="animate-drawer-in w-full sm:max-w-md h-full bg-white dark:bg-zinc-900 border-l border-zinc-200 dark:border-zinc-800 shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between px-5 py-4 border-b border-zinc-100 dark:border-zinc-800">
          <div className="flex items-center gap-2 min-w-0">
            {activeChat && (
              <button
                type="button"
                onClick={() => setActiveChatId(null)}
                aria-label="Back to saved chats list"
                className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] -ml-2 flex items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div className="min-w-0">
              <h2
                id="saved-chats-title"
                className="text-base font-semibold text-zinc-900 dark:text-zinc-100 truncate"
              >
                {activeChat ? activeChat.title : 'Saved Chats'}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                {activeChat
                  ? `${formatExpiryRemaining(activeChat.expiresAt)} · Local only`
                  : `Auto-deletes after 24h · ${remainingToday}/${MAX_DAILY_SAVES} saves left today`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close saved chats"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {activeChat ? (
            <div className="space-y-3">
              {activeChat.contextLine && (
                <p className="text-xs text-center text-zinc-500 dark:text-zinc-400 pb-2 border-b border-zinc-100 dark:border-zinc-800">
                  {activeChat.contextLine}
                </p>
              )}
              {activeChat.messages.map((msg) => {
                const isIcebreaker =
                  msg.sender === 'system' || msg.kind === 'icebreaker';
                const isYou = msg.sender === 'you';
                if (msg.kind === 'stamp') {
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${
                        isYou ? 'items-end' : 'items-start'
                      }`}
                    >
                      <div className="max-w-[85%] rounded-2xl border border-teal-300/60 dark:border-teal-700/60 bg-teal-50/70 dark:bg-teal-950/50 px-3.5 py-2 text-xs">
                        <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-300">
                          Vibe Stamp
                        </p>
                        <p className="font-semibold text-sm text-zinc-900 dark:text-zinc-100">
                          {msg.text}
                        </p>
                      </div>
                      <span className="mt-0.5 px-1 text-[10px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                        {formatMessageTime(msg.timestamp)}
                      </span>
                    </div>
                  );
                }
                if (isIcebreaker) {
                  return (
                    <div
                      key={msg.id}
                      className="rounded-2xl border border-teal-200/80 dark:border-teal-800/70 bg-teal-50/60 dark:bg-teal-950/40 px-3.5 py-2.5 text-center space-y-1"
                    >
                      <p className="text-[11px] font-semibold text-teal-700 dark:text-teal-300">
                        Polytechnic Icebreaker
                        {msg.icebreakerCategory
                          ? ` · ${msg.icebreakerCategory}`
                          : ''}
                      </p>
                      <p className="text-xs sm:text-sm font-medium text-zinc-900 dark:text-zinc-100 leading-relaxed">
                        {msg.text}
                      </p>
                    </div>
                  );
                }
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      isYou ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed break-words whitespace-pre-wrap ${
                        isYou
                          ? 'bg-teal-700 dark:bg-teal-600 text-white rounded-br-md'
                          : 'bg-stone-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 rounded-bl-md'
                      }`}
                    >
                      {msg.replyTo && (
                        <p className="text-[11px] opacity-80 mb-1 truncate">
                          {msg.replyTo.sender === 'you'
                            ? 'You'
                            : msg.replyTo.sender === 'system'
                              ? 'Icebreaker'
                              : 'Stranger'}
                          : {msg.replyTo.text}
                        </p>
                      )}
                      <p>{msg.text}</p>
                    </div>
                    <span className="mt-0.5 px-1 text-[10px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                      {formatMessageTime(msg.timestamp)}
                    </span>
                  </div>
                );
              })}

              <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => {
                    onDeleteChat(activeChat.id);
                    setActiveChatId(null);
                  }}
                  className="w-full min-h-[42px] px-4 rounded-xl border border-rose-200 dark:border-rose-900/70 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  <span>Delete saved chat</span>
                </button>
              </div>
            </div>
          ) : savedChats.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-200 dark:border-zinc-800 bg-stone-50/70 dark:bg-zinc-950/40 px-5 py-8 text-center space-y-1.5">
              <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                No saved chats
              </p>
              <p className="text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                Use &ldquo;Save chat on this device&rdquo; from the chat menu.
                Saved chats stay strictly in this browser and expire after 24
                hours.
              </p>
            </div>
          ) : (
            <ul className="space-y-3" aria-label="Locally saved chats">
              {savedChats.map((chat) => (
                <li
                  key={chat.id}
                  className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-stone-50/60 dark:bg-zinc-950/60 p-3.5 flex items-center justify-between gap-2"
                >
                  <button
                    type="button"
                    onClick={() => setActiveChatId(chat.id)}
                    className="flex-1 min-w-0 text-left space-y-1 cursor-pointer"
                  >
                    <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      {chat.title}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                      {chat.messages.length} messages ·{' '}
                      {formatExpiryRemaining(chat.expiresAt)}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteChat(chat.id)}
                    aria-label={`Delete saved chat ${chat.title}`}
                    className="min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-rose-600 hover:bg-rose-50 dark:text-zinc-400 dark:hover:text-rose-400 dark:hover:bg-rose-950/40 shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
