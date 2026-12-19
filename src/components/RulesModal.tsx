import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

export type RulesTab = 'rules' | 'privacy';

interface RulesModalProps {
  open: boolean;
  initialTab?: RulesTab;
  onClose: () => void;
}

const RULES = [
  {
    title: '18+ Polytechnic Community',
    detail: 'You must be 18 or older to use Polytechnic Strangers.',
  },
  {
    title: 'Be Respectful',
    detail:
      'Treat fellow students with decency. Harassment, hate speech, or bullying is not tolerated.',
  },
  {
    title: 'No Sexual Content',
    detail:
      'Keep conversations friendly and appropriate. Explicit or suggestive messages are prohibited.',
  },
  {
    title: 'No Phone Numbers, Links, or Spam',
    detail:
      'Protect your privacy. Sharing phone numbers (English or Bengali digits), @handles, external URLs, or betting/spam terms is masked and triggers session strikes.',
  },
  {
    title: 'No Bots or Automation',
    detail:
      'Every chat is meant for real students. Automated scripts or flooding will disconnect your session.',
  },
];

const PRIVACY_POINTS = [
  {
    title: 'Zero History on Our Servers',
    detail:
      'Normal conversations live strictly in temporary server memory while your room is active. The instant you or the stranger leaves, every message is wiped.',
  },
  {
    title: 'No Signup, No Profile',
    detail:
      'We never ask for your name, email, phone number, college roll, or login credentials.',
  },
  {
    title: 'Local-Only Friends & Saves',
    detail:
      'Saved mutual friends, nicknames, and 24-hour saved chats stay strictly inside your browser’s localStorage. Saved chats auto-delete after 24 hours.',
  },
  {
    title: 'Reported Conversations Only',
    detail:
      'Only when a user submits "Report & Next" are the last 20 messages of that chat logged temporarily on the server for safety review.',
  },
];

export function RulesModal({
  open,
  initialTab = 'rules',
  onClose,
}: RulesModalProps) {
  const [tab, setTab] = useState<RulesTab>(initialTab);

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-zinc-950/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rules-modal-title"
      onClick={onClose}
    >
      <div
        className="animate-modal-in w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-100 dark:border-zinc-800">
          <h2
            id="rules-modal-title"
            className="text-base font-semibold text-zinc-900 dark:text-zinc-100"
          >
            {tab === 'rules' ? 'Community Rules' : 'Privacy (Zero History)'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close rules and privacy dialog"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 pt-3">
          <div
            className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-stone-100 dark:bg-zinc-950 border border-zinc-200/70 dark:border-zinc-800"
            role="tablist"
            aria-label="Rules and privacy sections"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'rules'}
              onClick={() => setTab('rules')}
              className={`min-h-[40px] px-3 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'rules'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-50 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              Community Rules
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'privacy'}
              onClick={() => setTab('privacy')}
              className={`min-h-[40px] px-3 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'privacy'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-50 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              Privacy (Zero History)
            </button>
          </div>
        </div>

        <div className="px-5 py-4 space-y-4 max-h-[65vh] overflow-y-auto">
          {(tab === 'rules' ? RULES : PRIVACY_POINTS).map((item, idx) => (
            <div key={item.title} className="space-y-1">
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {idx + 1}. {item.title}
              </p>
              <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                {item.detail}
              </p>
            </div>
          ))}
        </div>

        <div className="px-5 py-4 border-t border-zinc-100 dark:border-zinc-800 bg-stone-50/70 dark:bg-zinc-950/50">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-sm font-medium transition-colors cursor-pointer"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
