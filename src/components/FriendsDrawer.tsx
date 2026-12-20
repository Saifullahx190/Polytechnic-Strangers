import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  MessageSquare,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import type { FriendRecord } from '../shared/constants';
import { sanitizeNickname } from '../shared/validation';
import {
  decodeFriendsBackupCode,
  encodeFriendsBackupCode,
} from '../utils/localStorageVault';

interface FriendsDrawerProps {
  open: boolean;
  onClose: () => void;
  userToken: string;
  friends: FriendRecord[];
  onlineMap: Record<string, boolean>;
  onRenameFriend: (token: string, nickname: string) => void;
  onRemoveFriend: (token: string) => void;
  onInviteFriend: (token: string) => void;
  onRestoreBackup: (token: string, friends: FriendRecord[]) => void;
  invitePendingToken: string | null;
  inviteFeedback: string | null;
}

export function FriendsDrawer({
  open,
  onClose,
  userToken,
  friends,
  onlineMap,
  onRenameFriend,
  onRemoveFriend,
  onInviteFriend,
  onRestoreBackup,
  invitePendingToken,
  inviteFeedback,
}: FriendsDrawerProps) {
  const [editingToken, setEditingToken] = useState<string | null>(null);
  const [nicknameDraft, setNicknameDraft] = useState('');

  const [backupOpen, setBackupOpen] = useState<'none' | 'show' | 'restore'>(
    'none',
  );
  const [copied, setCopied] = useState(false);
  const [restoreInput, setRestoreInput] = useState('');
  const [restoreMessage, setRestoreMessage] = useState<{
    type: 'ok' | 'error';
    text: string;
  } | null>(null);

  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const backupCode = encodeFriendsBackupCode(userToken, friends);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(backupCode);
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        copyTimerRef.current = null;
        setCopied(false);
      }, 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleRestoreSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const decoded = decodeFriendsBackupCode(restoreInput);
    if (!decoded.ok) {
      setRestoreMessage({ type: 'error', text: decoded.error });
      return;
    }
    onRestoreBackup(decoded.token, decoded.friends);
    setRestoreInput('');
    setRestoreMessage({
      type: 'ok',
      text: `Restored ${decoded.friends.length} friend${decoded.friends.length === 1 ? '' : 's'} on this device.`,
    });
  };

  const startEditing = (friend: FriendRecord) => {
    setEditingToken(friend.token);
    setNicknameDraft(friend.nickname);
  };

  const saveEdit = (token: string) => {
    const cleaned = sanitizeNickname(nicknameDraft, '');
    if (cleaned.length > 0) {
      onRenameFriend(token, cleaned);
    }
    setEditingToken(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-zinc-950/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="friends-drawer-title"
      onClick={onClose}
    >
      <div
        className="animate-drawer-in w-full sm:max-w-md h-full bg-white dark:bg-zinc-900 border-l border-zinc-200 dark:border-zinc-800 shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between px-5 py-4 border-b border-zinc-100 dark:border-zinc-800">
          <div>
            <h2
              id="friends-drawer-title"
              className="text-base font-semibold text-zinc-900 dark:text-zinc-100"
            >
              Your Friends
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Stored locally in this browser · {friends.length} saved
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close friends drawer"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
          {inviteFeedback && (
            <div
              role="status"
              className="rounded-xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-900 px-3.5 py-2.5 text-xs text-teal-800 dark:text-teal-200"
            >
              {inviteFeedback}
            </div>
          )}

          {/* Friends List */}
          {friends.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-200 dark:border-zinc-800 bg-stone-50/70 dark:bg-zinc-950/40 px-5 py-8 text-center space-y-1.5">
              <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                No friends added yet
              </p>
              <p className="text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                When both you and a stranger send at least 10 messages each,
                you can tap &ldquo;Add Friend&rdquo; in the chat header to stay
                in touch.
              </p>
            </div>
          ) : (
            <ul className="space-y-3" aria-label="Saved friends">
              {friends.map((friend) => {
                const isOnline = Boolean(onlineMap[friend.token]);
                const isPending = invitePendingToken === friend.token;
                const metaParts = [
                  friend.institute,
                  friend.department,
                  friend.shift,
                ].filter(Boolean);

                return (
                  <li
                    key={friend.token}
                    className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-stone-50/60 dark:bg-zinc-950/60 p-3.5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1 space-y-1">
                        {editingToken === friend.token ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              saveEdit(friend.token);
                            }}
                            className="flex items-center gap-1.5"
                          >
                            <input
                              type="text"
                              value={nicknameDraft}
                              maxLength={40}
                              autoFocus
                              onChange={(e) => setNicknameDraft(e.target.value)}
                              aria-label="Edit friend nickname"
                              className="flex-1 min-w-0 min-h-[44px] sm:min-h-[36px] px-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-teal-500 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none"
                            />
                            <button
                              type="submit"
                              aria-label="Save nickname"
                              className="min-h-[44px] sm:min-h-[36px] px-3 rounded-lg bg-teal-700 text-white text-xs font-medium cursor-pointer"
                            >
                              Save
                            </button>
                          </form>
                        ) : (
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                isOnline
                                  ? 'bg-emerald-500'
                                  : 'bg-zinc-300 dark:bg-zinc-600'
                              }`}
                              aria-hidden="true"
                            />
                            <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                              {friend.nickname}
                            </p>
                            <span className="text-[11px] text-zinc-500 dark:text-zinc-400 shrink-0">
                              {isOnline ? 'Online' : 'Offline'}
                            </span>
                          </div>
                        )}

                        {metaParts.length > 0 && (
                          <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                            {metaParts.join(' · ')}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        {editingToken !== friend.token && (
                          <button
                            type="button"
                            onClick={() => startEditing(friend)}
                            aria-label={`Rename ${friend.nickname}`}
                            className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/60 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onRemoveFriend(friend.token)}
                          aria-label={`Remove ${friend.nickname}`}
                          className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] flex items-center justify-center rounded-lg text-zinc-500 hover:text-rose-600 hover:bg-rose-50 dark:text-zinc-400 dark:hover:text-rose-400 dark:hover:bg-rose-950/40 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!isOnline || isPending}
                      onClick={() => onInviteFriend(friend.token)}
                      className={`w-full min-h-[40px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                        isOnline && !isPending
                          ? 'bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white cursor-pointer'
                          : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-500 cursor-not-allowed'
                      }`}
                    >
                      <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {isPending
                          ? 'Invite sent...'
                          : isOnline
                            ? 'Start Direct Chat'
                            : 'Currently Offline'}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Backup Code Section */}
          <section className="pt-5 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
            <div className="flex items-center gap-2">
              <KeyRound
                className="w-4 h-4 text-teal-700 dark:text-teal-400"
                aria-hidden="true"
              />
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Backup Code
              </h3>
            </div>
            <p className="text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              Move your friends list to another phone or browser without creating
              an account.
            </p>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                aria-pressed={backupOpen === 'show'}
                onClick={() => {
                  setRestoreMessage(null);
                  setBackupOpen((prev) => (prev === 'show' ? 'none' : 'show'));
                }}
                className={`min-h-[42px] px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                  backupOpen === 'show'
                    ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300'
                    : 'border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800'
                }`}
              >
                Show my code
              </button>
              <button
                type="button"
                aria-pressed={backupOpen === 'restore'}
                onClick={() => {
                  setRestoreMessage(null);
                  setBackupOpen((prev) =>
                    prev === 'restore' ? 'none' : 'restore',
                  );
                }}
                className={`min-h-[42px] px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                  backupOpen === 'restore'
                    ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300'
                    : 'border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800'
                }`}
              >
                I have a code
              </button>
            </div>

            {backupOpen === 'show' && (
              <div className="rounded-2xl border border-amber-200 dark:border-amber-900/70 bg-amber-50/60 dark:bg-amber-950/30 p-3.5 space-y-2.5">
                <p className="text-xs leading-relaxed text-amber-900 dark:text-amber-200">
                  Privacy warning: Anyone with this code can restore your
                  friends list and anonymous identity. Keep it private and never
                  post it publicly.
                </p>
                <textarea
                  readOnly
                  rows={3}
                  value={backupCode}
                  aria-label="Your backup code"
                  className="w-full rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 px-3 py-2 text-xs font-mono text-zinc-800 dark:text-zinc-200 break-all focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" aria-hidden="true" />
                      <span>Copy backup code</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {backupOpen === 'restore' && (
              <form
                onSubmit={handleRestoreSubmit}
                className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-stone-50/70 dark:bg-zinc-950/50 p-3.5 space-y-2.5"
              >
                <textarea
                  rows={3}
                  value={restoreInput}
                  onChange={(e) => {
                    setRestoreInput(e.target.value);
                    if (restoreMessage) setRestoreMessage(null);
                  }}
                  aria-label="Paste backup code"
                  placeholder="Paste your PS1. backup code here..."
                  className="w-full rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-3 py-2 text-xs font-mono text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-teal-600"
                />
                {restoreMessage && (
                  <p
                    className={`text-xs ${
                      restoreMessage.type === 'ok'
                        ? 'text-teal-700 dark:text-teal-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {restoreMessage.text}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={restoreInput.trim().length === 0}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 disabled:bg-zinc-200 dark:disabled:bg-zinc-800 disabled:text-zinc-500 text-white text-xs font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  Restore Friends
                </button>
              </form>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
