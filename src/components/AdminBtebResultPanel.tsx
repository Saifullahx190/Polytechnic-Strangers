import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  FileSpreadsheet,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  BTEB_EXAMS,
  BTEB_REGULATIONS,
  BTEB_SEMESTERS,
  type BtebDatasetSummary,
  type BtebExam,
  type BtebRegulation,
  type BtebSemester,
} from '../shared/btebResults';

interface AdminBtebResultPanelProps {
  sessionToken: string;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}

export function AdminBtebResultPanel({
  sessionToken,
  onNotice,
  onError,
}: AdminBtebResultPanelProps) {
  const [datasets, setDatasets] = useState<BtebDatasetSummary[]>([]);
  const [loadingList, setLoadingList] = useState(false);

  const [exam, setExam] = useState<BtebExam>('Diploma in Engineering');
  const [semester, setSemester] = useState<BtebSemester>(4);
  const [regulation, setRegulation] = useState<BtebRegulation>('2022');
  const [title, setTitle] = useState('');
  const [rawText, setRawText] = useState('');
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchDatasets = useCallback(async () => {
    setLoadingList(true);
    try {
      const res = await fetch('/api/admin/bteb-results', {
        headers: { Authorization: `Bearer ${sessionToken}` },
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = (await res.json()) as { datasets?: BtebDatasetSummary[] };
      if (Array.isArray(data.datasets)) {
        setDatasets(data.datasets);
      }
    } catch {
      // Ignore silent refresh failure
    } finally {
      setLoadingList(false);
    }
  }, [sessionToken]);

  useEffect(() => {
    void fetchDatasets();
  }, [fetchDatasets]);

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_500_000) {
      onError('File exceeds 1.5 MB text limit. Please split or trim the sheet.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawText(reader.result);
        if (!title.trim()) {
          setTitle(file.name.replace(/\.(txt|csv|tsv)$/i, '').slice(0, 80));
        }
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawText.trim()) return;
    setUploading(true);
    try {
      const res = await fetch('/api/admin/bteb-results', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({
          exam,
          semester,
          regulation,
          title: title.trim() || undefined,
          rawText,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        error?: string;
        dataset?: BtebDatasetSummary;
      };
      if (!res.ok || !body.dataset) {
        onError(body.error ?? 'Could not parse BTEB result sheet.');
        return;
      }
      onNotice(
        `Published "${body.dataset.title}": ${body.dataset.totalRolls.toLocaleString()} rolls (${body.dataset.passedCount.toLocaleString()} passed, ${body.dataset.referredCount.toLocaleString()} referred).`,
      );
      setRawText('');
      setTitle('');
      await fetchDatasets();
    } catch {
      onError('Network error while uploading BTEB result sheet.');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (datasetId: string, label: string) => {
    setDeletingId(datasetId);
    try {
      const res = await fetch(
        `/api/admin/bteb-results/${encodeURIComponent(datasetId)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${sessionToken}` },
        },
      );
      if (!res.ok) {
        onError('Could not delete BTEB result dataset.');
        return;
      }
      onNotice(`Deleted BTEB result sheet: ${label}.`);
      await fetchDatasets();
    } catch {
      onError('Network error while deleting dataset.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section
      aria-label="BTEB Result Sheets Uploader"
      data-testid="admin-bteb-results-section"
      className="rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] overflow-hidden"
    >
      <div className="px-4 py-3 border-b border-zinc-200 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <h2 className="font-display text-sm font-semibold">
            BTEB Result Sheets (PDF Text / CSV Parser)
          </h2>
        </div>
        <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
          {loadingList ? 'Syncing…' : `${datasets.length} indexed`}
        </span>
      </div>

      <div className="p-4 grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Upload / Paste Form */}
        <form onSubmit={handleUploadSubmit} className="lg:col-span-7 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <label className="space-y-1 text-xs">
              <span className="font-medium text-zinc-600 dark:text-zinc-400">
                Exam
              </span>
              <select
                value={exam}
                onChange={(e) => setExam(e.target.value as BtebExam)}
                data-testid="admin-bteb-exam-select"
                className="w-full min-h-[42px] rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-2.5 text-xs text-zinc-900 dark:text-zinc-100"
              >
                {BTEB_EXAMS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-zinc-600 dark:text-zinc-400">
                Semester
              </span>
              <select
                value={semester}
                onChange={(e) =>
                  setSemester(Number(e.target.value) as BtebSemester)
                }
                data-testid="admin-bteb-semester-select"
                className="w-full min-h-[42px] rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-2.5 text-xs text-zinc-900 dark:text-zinc-100"
              >
                {BTEB_SEMESTERS.map((sem) => (
                  <option key={sem} value={sem}>
                    Semester {sem}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-zinc-600 dark:text-zinc-400">
                Regulation
              </span>
              <select
                value={regulation}
                onChange={(e) =>
                  setRegulation(e.target.value as BtebRegulation)
                }
                data-testid="admin-bteb-reg-select"
                className="w-full min-h-[42px] rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-2.5 text-xs text-zinc-900 dark:text-zinc-100"
              >
                {BTEB_REGULATIONS.map((reg) => (
                  <option key={reg} value={reg}>
                    Probidhan {reg}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value.slice(0, 96))}
              placeholder="Optional label (e.g. Jan-Feb 2026 Official Sheet)"
              className="flex-1 min-h-[42px] rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-3 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500"
            />
            <label className="min-h-[42px] px-3 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#191e2a] hover:bg-stone-100 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200 inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0">
              <Upload className="w-3.5 h-3.5" />
              <span>Load .txt / .csv</span>
              <input
                type="file"
                accept=".txt,.csv,.tsv,text/plain,text/csv"
                onChange={handleFilePick}
                className="sr-only"
              />
            </label>
          </div>

          <div className="space-y-1">
            <textarea
              rows={5}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              data-testid="admin-bteb-raw-textarea"
              placeholder={
                'Paste official BTEB PDF-extracted text or CSV here…\nExamples:\n654321 (3.75)  654322 (3.42)\n654323 {66651(T), 65921(T)}'
              }
              className="w-full rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] p-3 font-mono text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
            />
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Supports standard BTEB PDF dump syntax{' '}
              <code className="font-mono">123456 (3.75)</code>,{' '}
              <code className="font-mono">123456 &#123;66651(T)&#125;</code>,
              and CSV rows. Max 1.5 MB / 25,000 rolls per sheet.
            </p>
          </div>

          <button
            type="submit"
            disabled={uploading || rawText.trim().length === 0}
            data-testid="admin-bteb-upload-submit"
            className="min-h-[42px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {uploading ? 'Parsing & Saving…' : 'Parse & Publish Result Sheet'}
            </span>
          </button>
        </form>

        {/* Indexed Datasets List */}
        <div className="lg:col-span-5 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50/70 dark:bg-[#0b0e14] overflow-hidden flex flex-col">
          <div className="px-3.5 py-2.5 border-b border-zinc-200 dark:border-white/[0.08] flex items-center gap-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
            <Database className="w-3.5 h-3.5 text-emerald-500" />
            <span>Published Result Datasets</span>
          </div>

          {datasets.length === 0 ? (
            <div className="p-5 text-center text-xs text-zinc-500 dark:text-zinc-400">
              No BTEB sheets published yet. Students will see an official BTEB
              link plus manual PNG result card mode until you upload a sheet.
            </div>
          ) : (
            <div className="divide-y divide-zinc-200 dark:divide-white/[0.06] max-h-72 overflow-y-auto">
              {datasets.map((ds) => (
                <div
                  key={ds.id}
                  data-testid={`admin-bteb-dataset-${ds.id}`}
                  className="p-3 flex items-start justify-between gap-2.5"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      {ds.title}
                    </p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                      {ds.exam} · Sem {ds.semester} · {ds.regulation}
                    </p>
                    <p className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {ds.totalRolls.toLocaleString()} rolls ({ds.passedCount}{' '}
                      pass · {ds.referredCount} ref)
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={deletingId === ds.id}
                    onClick={() => handleDelete(ds.id, ds.title)}
                    className="min-h-[36px] px-2.5 rounded-lg border border-rose-300 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/35 text-rose-700 dark:text-rose-300 text-xs font-medium inline-flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
