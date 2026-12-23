import { useCallback, useEffect, useState } from 'react';
import { Bell, ExternalLink, Plus, RefreshCw, Trash2 } from 'lucide-react';
import {
  getExamCountdownDays,
  type BtebNoticeCategory,
  type BtebNoticeItem,
} from '../shared/btebNotices';

interface AdminBtebNoticesPanelProps {
  sessionToken: string;
  onNotice: (message: string) => void;
  onError: (message: string) => void;
}

export function AdminBtebNoticesPanel({
  sessionToken,
  onNotice,
  onError,
}: AdminBtebNoticesPanelProps) {
  const [notices, setNotices] = useState<BtebNoticeItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<BtebNoticeCategory>('exam_routine');
  const [examDate, setExamDate] = useState('');
  const [meta, setMeta] = useState('');
  const [officialUrl, setOfficialUrl] = useState('');

  const fetchNotices = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/bteb-notices', {
        headers: { Authorization: `Bearer ${sessionToken}` },
        cache: 'no-store',
      });
      if (!res.ok) return;
      const body = (await res.json()) as { notices?: BtebNoticeItem[] };
      if (Array.isArray(body.notices)) {
        setNotices(body.notices);
      }
    } catch {
      // ignore transient network errors
    } finally {
      setLoading(false);
    }
  }, [sessionToken]);

  useEffect(() => {
    void fetchNotices();
  }, [fetchNotices]);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 4) {
      onError('Notice title must be at least 4 characters.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/bteb-notices', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({
          title: title.trim(),
          category,
          examDate: examDate.trim() || undefined,
          meta: meta.trim() || undefined,
          officialUrl: officialUrl.trim() || undefined,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        error?: string;
        notice?: BtebNoticeItem;
      };
      if (!res.ok) {
        onError(body.error ?? 'Failed to publish BTEB notice.');
        return;
      }
      setTitle('');
      setExamDate('');
      setMeta('');
      setOfficialUrl('');
      onNotice('Published BTEB notice & persisted atomically to disk.');
      await fetchNotices();
    } catch {
      onError('Network error while publishing BTEB notice.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      const res = await fetch(
        `/api/admin/bteb-notices/${encodeURIComponent(id)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${sessionToken}` },
        },
      );
      if (!res.ok) {
        onError('Could not delete BTEB notice.');
        return;
      }
      onNotice('Deleted BTEB notice.');
      await fetchNotices();
    } catch {
      onError('Network error while deleting BTEB notice.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section
      aria-label="BTEB Exam Routine & Notices Manager"
      data-testid="admin-bteb-notices-panel"
      className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden"
    >
      <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <h2 className="font-display text-sm font-semibold">
            BTEB Exam Routine &amp; Notice Board (HTTPS-Only)
          </h2>
        </div>
        <button
          type="button"
          onClick={() => void fetchNotices()}
          disabled={loading}
          className="min-h-[34px] px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="p-4 space-y-5">
        <form onSubmit={handlePublish} className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <label className="md:col-span-6 block space-y-1 text-xs">
              <span className="font-medium text-zinc-700 dark:text-zinc-300">
                Title *
              </span>
              <input
                type="text"
                required
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Diploma in Engineering 4th & 6th Sem Exam Routine 2026"
                className="w-full min-h-[42px] rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 px-3 text-sm text-zinc-900 dark:text-zinc-100"
              />
            </label>

            <label className="md:col-span-3 block space-y-1 text-xs">
              <span className="font-medium text-zinc-700 dark:text-zinc-300">
                Category
              </span>
              <select
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as BtebNoticeCategory)
                }
                className="w-full min-h-[42px] rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 px-3 text-sm text-zinc-900 dark:text-zinc-100"
              >
                <option value="exam_routine">Exam Routine</option>
                <option value="official_notice">Official Notice</option>
                <option value="result_alert">Result Alert</option>
              </select>
            </label>

            <label className="md:col-span-3 block space-y-1 text-xs">
              <span className="font-medium text-zinc-700 dark:text-zinc-300">
                Exam Date (Optional)
              </span>
              <input
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 px-3 font-mono text-sm text-zinc-900 dark:text-zinc-100"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <label className="md:col-span-5 block space-y-1 text-xs">
              <span className="font-medium text-zinc-700 dark:text-zinc-300">
                Short Meta Tag (Optional)
              </span>
              <input
                type="text"
                maxLength={80}
                value={meta}
                onChange={(e) => setMeta(e.target.value)}
                placeholder="Probidhan 2022 · Sem 1–7"
                className="w-full min-h-[42px] rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 px-3 text-sm text-zinc-900 dark:text-zinc-100"
              />
            </label>

            <label className="md:col-span-5 block space-y-1 text-xs">
              <span className="font-medium text-zinc-700 dark:text-zinc-300">
                Official HTTPS Link (Optional, https:// only)
              </span>
              <input
                type="url"
                maxLength={320}
                value={officialUrl}
                onChange={(e) => setOfficialUrl(e.target.value)}
                placeholder="https://bteb.gov.bd/site/view/notices"
                className="w-full min-h-[42px] rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 px-3 font-mono text-xs text-zinc-900 dark:text-zinc-100"
              />
            </label>

            <div className="md:col-span-2 flex items-end">
              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[42px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{submitting ? 'Saving…' : 'Publish'}</span>
              </button>
            </div>
          </div>
        </form>

        {/* Published Notices List */}
        {notices.length === 0 ? (
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            No custom BTEB notices published yet. Default official BTEB portal links remain active in /toolkit.
          </p>
        ) : (
          <div className="divide-y divide-zinc-200 dark:divide-zinc-800 rounded-xl border border-zinc-200 dark:border-zinc-800">
            {notices.map((item) => {
              const countdown = getExamCountdownDays(item.examDate);
              return (
                <div
                  key={item.id}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                        {item.category}
                      </span>
                      {item.examDate && (
                        <span className="text-zinc-500">
                          · {item.examDate}
                          {countdown !== null ? ` (${countdown}d)` : ''}
                        </span>
                      )}
                      {item.meta && (
                        <span className="text-zinc-500">· {item.meta}</span>
                      )}
                    </div>
                    <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      {item.title}
                    </p>
                    {item.officialUrl && (
                      <a
                        href={item.officialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-600 dark:text-emerald-400 hover:underline"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span className="truncate max-w-[320px]">
                          {item.officialUrl}
                        </span>
                      </a>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={deletingId === item.id}
                    onClick={() => void handleDelete(item.id)}
                    className="min-h-[38px] px-3 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-700 dark:text-rose-300 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
