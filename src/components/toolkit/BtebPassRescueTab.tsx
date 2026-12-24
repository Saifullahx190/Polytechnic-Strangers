import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Brain,
  Calculator,
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Eye,
  HeartHandshake,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Target,
  Users,
  X,
} from 'lucide-react';
import type { Department } from '../../shared/constants';
import type { UiLanguage } from '../../shared/i18n';
import { decodeBtebSubjectCode } from '../../shared/btebSubjectCodes';
import {
  BTEB_MARK_PRESETS,
  DEFAULT_PASS_RESCUE_STATE,
  MAX_SELECTED_RESCUE_TRACKS,
  RESCUE_TRACKS,
  calculateBtebPassStrategy,
  computeRescueDeckStats,
  generateMicroStudyPlan,
  getRescueTrackMeta,
  mapReferredCodesToRescueTracks,
  previewSm2Intervals,
  reviewSm2Card,
  selectDueCards,
  type BtebMarkPresetId,
  type PassRescueVaultState,
  type RescueTrackId,
  type Sm2Rating,
  type StudyPlanDuration,
} from '../../shared/passRescue';
import {
  getDiagnosticQuestionsForTrack,
  getFlashcardsForTracks,
} from '../../shared/passRescueDecks';
import { localVault } from '../../utils/localVault';
import { TabSyncClient } from '../../utils/tabSync';

interface BtebPassRescueTabProps {
  lang: UiLanguage;
  initialReferredCodes?: readonly string[];
  onConsumeInitialReferredCodes?: () => void;
  onStudyWithPeer?: (department: Department, topicHint?: string) => void;
}

type RescueSubView = 'flashcards' | 'strategy' | 'diagnostic';

export function BtebPassRescueTab({
  lang,
  initialReferredCodes,
  onConsumeInitialReferredCodes,
  onStudyWithPeer,
}: BtebPassRescueTabProps) {
  const [subView, setSubView] = useState<RescueSubView>('flashcards');
  const [vaultState, setVaultState] = useState<PassRescueVaultState>(
    DEFAULT_PASS_RESCUE_STATE,
  );
  const [hydrated, setHydrated] = useState(false);

  // Flashcard UI state
  const [cardFlipped, setCardFlipped] = useState(false);
  const [sessionReviewed, setSessionReviewed] = useState(0);
  const [confirmResetDeck, setConfirmResetDeck] = useState(false);

  // BTEB 40% Pass-Mark Strategist inputs
  const [presetId, setPresetId] = useState<BtebMarkPresetId>('credit4_200');
  const [tcObtainedInput, setTcObtainedInput] = useState('34');
  const [pcObtainedInput, setPcObtainedInput] = useState('18');
  const [pfObtainedInput, setPfObtainedInput] = useState('');

  // Weak-Spot 5-Question Diagnostic state
  const [diagTrack, setDiagTrack] = useState<RescueTrackId>('math');
  const [diagAnswers, setDiagAnswers] = useState<Record<string, string>>({});

  const tabSyncRef = useRef<TabSyncClient | null>(null);

  const persistState = useCallback(
    (updater: (prev: PassRescueVaultState) => PassRescueVaultState) => {
      setVaultState((prev) => {
        const next: PassRescueVaultState = {
          ...updater(prev),
          updatedAt: Date.now(),
        };
        void localVault.savePassRescueState(next).then(() => {
          tabSyncRef.current?.broadcastRescueStateUpdated();
        });
        return next;
      });
    },
    [],
  );

  // Hydrate offline IndexedDB state + subscribe to cross-tab BroadcastChannel sync
  useEffect(() => {
    let active = true;
    const syncClient = new TabSyncClient();
    tabSyncRef.current = syncClient;

    const loadFromVault = () => {
      void localVault.loadPassRescueState().then((loaded) => {
        if (!active) return;
        setVaultState(loaded);
        if (loaded.selectedTracks.length > 0) {
          setDiagTrack(loaded.selectedTracks[0]);
        }
        setHydrated(true);
      });
    };

    loadFromVault();

    const unsubscribe = syncClient.subscribe((msg) => {
      if (msg.type === 'rescue_state_updated') {
        loadFromVault();
      }
    });

    return () => {
      active = false;
      unsubscribe();
      syncClient.dispose();
      tabSyncRef.current = null;
    };
  }, []);

  // Handle seamless 1-tap bridge from a Referred BTEB Result Card
  useEffect(() => {
    if (!hydrated || !initialReferredCodes || initialReferredCodes.length === 0) {
      return;
    }
    const mappedTracks = mapReferredCodesToRescueTracks(initialReferredCodes);
    const cleanedCodes = initialReferredCodes
      .map((c) => c.trim())
      .filter(Boolean)
      .slice(0, 10);

    persistState((prev) => ({
      ...prev,
      selectedTracks: mappedTracks,
      referredCodes: cleanedCodes,
      planDuration: 14,
      completedDays: [],
    }));
    setDiagTrack(mappedTracks[0]);
    setSubView('strategy');
    setCardFlipped(false);
    onConsumeInitialReferredCodes?.();
  }, [hydrated, initialReferredCodes, onConsumeInitialReferredCodes, persistState]);

  // Toggle subject tracks (min 1, max 4)
  const handleToggleTrack = (trackId: RescueTrackId) => {
    setCardFlipped(false);
    persistState((prev) => {
      const exists = prev.selectedTracks.includes(trackId);
      if (exists) {
        if (prev.selectedTracks.length <= 1) return prev;
        const nextTracks = prev.selectedTracks.filter((id) => id !== trackId);
        return { ...prev, selectedTracks: nextTracks };
      }
      if (prev.selectedTracks.length >= MAX_SELECTED_RESCUE_TRACKS) {
        return {
          ...prev,
          selectedTracks: [...prev.selectedTracks.slice(1), trackId],
        };
      }
      return { ...prev, selectedTracks: [...prev.selectedTracks, trackId] };
    });
  };

  // Flashcard deck filtered by selected tracks and ordered by SM-2 urgency
  const activeDeck = useMemo(
    () => getFlashcardsForTracks(vaultState.selectedTracks),
    [vaultState.selectedTracks],
  );

  const orderedCards = useMemo(
    () => selectDueCards(activeDeck, vaultState.sm2Progress),
    [activeDeck, vaultState.sm2Progress],
  );

  const deckStats = useMemo(
    () => computeRescueDeckStats(activeDeck, vaultState.sm2Progress),
    [activeDeck, vaultState.sm2Progress],
  );

  const currentCard = orderedCards[0] ?? null;
  const currentCardProgress = currentCard
    ? vaultState.sm2Progress[currentCard.id]
    : undefined;
  const intervalPreview = useMemo(
    () =>
      currentCard
        ? previewSm2Intervals(currentCardProgress, currentCard.id)
        : null,
    [currentCard, currentCardProgress],
  );

  const handleRateCard = (rating: Sm2Rating) => {
    if (!currentCard) return;
    const updatedProgress = reviewSm2Card(
      vaultState.sm2Progress[currentCard.id],
      currentCard.id,
      rating,
    );
    setCardFlipped(false);
    setSessionReviewed((n) => n + 1);
    persistState((prev) => ({
      ...prev,
      sm2Progress: {
        ...prev.sm2Progress,
        [currentCard.id]: updatedProgress,
      },
    }));
  };

  const handleResetSm2Progress = () => {
    setCardFlipped(false);
    setConfirmResetDeck(false);
    setSessionReviewed(0);
    persistState((prev) => ({
      ...prev,
      sm2Progress: {},
    }));
  };

  // Pass-Mark Strategist calculation
  const activePreset = useMemo(
    () =>
      BTEB_MARK_PRESETS.find((p) => p.id === presetId) ?? BTEB_MARK_PRESETS[0],
    [presetId],
  );

  const handleSelectPreset = (nextId: BtebMarkPresetId) => {
    setPresetId(nextId);
    const nextPreset =
      BTEB_MARK_PRESETS.find((p) => p.id === nextId) ?? BTEB_MARK_PRESETS[0];
    setTcObtainedInput(String(Math.round(nextPreset.tcMax * 0.55)));
    setPcObtainedInput(
      nextPreset.pcMax > 0 ? String(Math.round(nextPreset.pcMax * 0.72)) : '0',
    );
    setPfObtainedInput('');
  };

  const passStrategy = useMemo(() => {
    const tcNum = Number(tcObtainedInput) || 0;
    const pcNum = activePreset.pcMax > 0 ? Number(pcObtainedInput) || 0 : 0;
    const pfParsed =
      activePreset.pfMax > 0 && pfObtainedInput.trim() !== ''
        ? Number(pfObtainedInput)
        : null;
    return calculateBtebPassStrategy({
      tcMax: activePreset.tcMax,
      tcObtained: tcNum,
      tfMax: activePreset.tfMax,
      pcMax: activePreset.pcMax,
      pcObtained: pcNum,
      pfMax: activePreset.pfMax,
      pfObtained: Number.isFinite(pfParsed) ? pfParsed : null,
    });
  }, [activePreset, tcObtainedInput, pcObtainedInput, pfObtainedInput]);

  // Adaptive 7 / 14-Day Micro-Study Plan
  const studyPlan = useMemo(
    () =>
      generateMicroStudyPlan(
        vaultState.selectedTracks,
        vaultState.planDuration,
        vaultState.examDaysLeft,
      ),
    [vaultState.selectedTracks, vaultState.planDuration, vaultState.examDaysLeft],
  );

  const completedInCurrentPlan = useMemo(
    () =>
      vaultState.completedDays.filter((d) => d <= vaultState.planDuration).length,
    [vaultState.completedDays, vaultState.planDuration],
  );

  const planProgressPct = Math.round(
    (completedInCurrentPlan / vaultState.planDuration) * 100,
  );

  const handleToggleDayDone = (day: number) => {
    persistState((prev) => {
      const exists = prev.completedDays.includes(day);
      const nextDays = exists
        ? prev.completedDays.filter((d) => d !== day)
        : [...prev.completedDays, day].sort((a, b) => a - b);
      return { ...prev, completedDays: nextDays };
    });
  };

  const handleChangeDuration = (duration: StudyPlanDuration) => {
    persistState((prev) => ({
      ...prev,
      planDuration: duration,
    }));
  };

  // Weak-Spot Diagnostic
  const diagQuestions = useMemo(
    () => getDiagnosticQuestionsForTrack(diagTrack),
    [diagTrack],
  );

  const diagAnsweredCount = useMemo(
    () => diagQuestions.filter((q) => Boolean(diagAnswers[q.id])).length,
    [diagQuestions, diagAnswers],
  );

  const diagCorrectCount = useMemo(
    () =>
      diagQuestions.filter((q) => diagAnswers[q.id] === q.correctOptionId).length,
    [diagQuestions, diagAnswers],
  );

  const handleAnswerDiagnostic = (questionId: string, optionId: string) => {
    const nextAnswers = { ...diagAnswers, [questionId]: optionId };
    setDiagAnswers(nextAnswers);

    const answered = diagQuestions.filter((q) => Boolean(nextAnswers[q.id])).length;
    if (answered === diagQuestions.length) {
      const score = diagQuestions.filter(
        (q) => nextAnswers[q.id] === q.correctOptionId,
      ).length;
      persistState((prev) => ({
        ...prev,
        diagnosticScores: {
          ...prev.diagnosticScores,
          [diagTrack]: score,
        },
      }));
    }
  };

  const primaryTrackMeta = getRescueTrackMeta(
    vaultState.selectedTracks[0] ?? 'math',
  );

  const handleLaunchStudyPeer = () => {
    if (!onStudyWithPeer) return;
    const topicHint =
      lang === 'bn' ? primaryTrackMeta.shortBn : primaryTrackMeta.shortEn;
    onStudyWithPeer(primaryTrackMeta.recommendedDepartment, topicHint);
  };

  return (
    <div data-testid="bteb-pass-rescue-tab" className="space-y-5">
      {/* Top Supportive Zero-Shame Header + Track Picker */}
      <section className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-1.5 min-w-0">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <HeartHandshake className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {lang === 'bn'
                  ? '১০০% অফলাইন · কোনো চাপ নয়, ধাপে ধাপে পাস করো'
                  : '100% Offline · Calm, Zero-Shame Recovery'}
              </span>
            </div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-900 dark:text-zinc-50">
              {lang === 'bn'
                ? 'রেফার্ড রেসকিউ ও পাস ইঞ্জিন'
                : 'Referred Rescue & Pass Engine'}
            </h2>
            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 max-w-2xl leading-relaxed">
              {lang === 'bn'
                ? 'এক-দুটি সাবজেক্টে রেফার্ড মানেই শেষ নয়। প্রতিদিন মাত্র ২৫ মিনিট স্মার্ট রিভিশন কার্ড আর BTEB ৮০/২০ কৌশল মেনে পড়লে সহজেই পাস ও ৩.০০+ জিপিএ তোলা সম্ভব।'
                : 'A referred paper never defines your engineering future. Spend 25 calm minutes a day with Smart Revision Cards and BTEB’s 80/20 pass strategy to clear tough subjects cleanly.'}
            </p>
          </div>

          {onStudyWithPeer && (
            <button
              type="button"
              data-testid="rescue-study-peer-btn"
              onClick={handleLaunchStudyPeer}
              className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 shrink-0 transition-colors cursor-pointer"
            >
              <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {lang === 'bn' ? 'সহপাঠীর সাথে পড়ো' : 'Study with a Peer'}
              </span>
            </button>
          )}
        </div>

        {/* Active Referred Subject Codes Banner (when linked from Referred Result Card) */}
        {vaultState.referredCodes.length > 0 && (
          <div
            data-testid="rescue-referred-codes-banner"
            className="rounded-xl border border-emerald-500/30 bg-emerald-500/8 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
          >
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 mr-1">
                {lang === 'bn'
                  ? 'তোমার রেফার্ড কোড থেকে প্ল্যান সাজানো হয়েছে:'
                  : 'Tailored from your referred codes:'}
              </span>
              {vaultState.referredCodes.map((raw) => {
                const decoded = decodeBtebSubjectCode(raw);
                return (
                  <span
                    key={raw}
                    className="px-2 py-0.5 rounded-md bg-white/90 dark:bg-[#0b0e14] border border-emerald-500/25 font-mono text-[11px] font-semibold text-zinc-800 dark:text-emerald-200"
                  >
                    {raw}
                    {decoded ? ` · ${decoded.nameEn}` : ''}
                  </span>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() =>
                persistState((prev) => ({ ...prev, referredCodes: [] }))
              }
              aria-label={lang === 'bn' ? 'কোড মুছুন' : 'Clear referred codes'}
              className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Subject Track Selector (1–4 Tough Subjects) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              {lang === 'bn'
                ? `কঠিন বিষয় বাছাই করো (১–${MAX_SELECTED_RESCUE_TRACKS}টি):`
                : `Choose 1–${MAX_SELECTED_RESCUE_TRACKS} Tough Subject Tracks:`}
            </span>
            <span className="font-mono text-[11px] font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
              {vaultState.selectedTracks.length}/{MAX_SELECTED_RESCUE_TRACKS}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {RESCUE_TRACKS.map((track) => {
              const selected = vaultState.selectedTracks.includes(track.id);
              const trackCards = getFlashcardsForTracks([track.id]);
              const trackStats = computeRescueDeckStats(
                trackCards,
                vaultState.sm2Progress,
              );
              return (
                <button
                  key={track.id}
                  type="button"
                  data-testid={`rescue-track-${track.id}`}
                  aria-pressed={selected}
                  onClick={() => handleToggleTrack(track.id)}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                    selected
                      ? 'border-emerald-500 bg-emerald-500/12 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                      : 'border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] text-zinc-700 dark:text-zinc-300 hover:border-emerald-500/40'
                  }`}
                >
                  <span>{lang === 'bn' ? track.shortBn : track.shortEn}</span>
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/[0.06] tabular-nums">
                    {trackStats.dueNow}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Clean 3-SubView Switcher */}
        <div
          role="tablist"
          aria-label="Pass Rescue tools"
          className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 p-1 rounded-xl bg-stone-100 dark:bg-[#0b0e14] border border-zinc-200 dark:border-white/[0.08]"
        >
          {(
            [
              {
                id: 'flashcards' as const,
                testId: 'rescue-subtab-flashcards',
                icon: Brain,
                labelEn: `Smart Revision Cards (${deckStats.dueNow} due)`,
                labelBn: `স্মার্ট রিভিশন কার্ড (${deckStats.dueNow} বাকি)`,
              },
              {
                id: 'strategy' as const,
                testId: 'rescue-subtab-strategy',
                icon: Calculator,
                labelEn: `40% Pass-Mark & ${vaultState.planDuration}d Plan`,
                labelBn: `৪০% পাস-মার্ক ও ${vaultState.planDuration} দিন প্ল্যান`,
              },
              {
                id: 'diagnostic' as const,
                testId: 'rescue-subtab-diagnostic',
                icon: ClipboardCheck,
                labelEn: '5-Q Weak-Spot Check',
                labelBn: '৫ প্রশ্নের দুর্বলতা যাচাই',
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = subView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={item.testId}
                onClick={() => setSubView(item.id)}
                className={`min-h-[44px] px-3 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-[#191e2a] text-emerald-700 dark:text-emerald-400 border border-zinc-200/90 dark:border-emerald-500/30 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {lang === 'bn' ? item.labelBn : item.labelEn}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ================================================================== */}
      {/* SUB-VIEW 1: BROWSER-NATIVE SM-2 SPACED REPETITION FLASHCARDS       */}
      {/* ================================================================== */}
      {subView === 'flashcards' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left 8 cols: Interactive SM-2 Flashcard Stage */}
          <div className="lg:col-span-8 space-y-4">
            {/* Compact Deck Telemetry Line */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
              <div className="flex flex-wrap items-center gap-3">
                <span>
                  {lang === 'bn' ? 'বাকি:' : 'Due:'}{' '}
                  <strong className="text-emerald-600 dark:text-emerald-400">
                    {deckStats.dueNow}
                  </strong>
                  /{deckStats.total}
                </span>
                <span>
                  {lang === 'bn' ? 'আয়ত্ত:' : 'Mastered:'}{' '}
                  <strong className="text-zinc-900 dark:text-zinc-100">
                    {deckStats.mastered}
                  </strong>
                </span>
                <span>
                  Ease:{' '}
                  <strong className="text-zinc-900 dark:text-zinc-100">
                    {deckStats.avgEaseFactor.toFixed(2)}×
                  </strong>
                </span>
                {sessionReviewed > 0 && (
                  <span className="text-emerald-600 dark:text-emerald-400">
                    +{sessionReviewed} {lang === 'bn' ? 'রিভিউড' : 'today'}
                  </span>
                )}
              </div>

              {deckStats.reviewedCount > 0 &&
                (confirmResetDeck ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleResetSm2Progress}
                      className="px-2 py-1 rounded-md bg-rose-600 text-white text-[11px] font-semibold cursor-pointer"
                    >
                      {lang === 'bn' ? 'হ্যাঁ, রিসেট' : 'Confirm Reset'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmResetDeck(false)}
                      className="px-2 py-1 rounded-md border border-zinc-300 dark:border-white/10 text-[11px] cursor-pointer"
                    >
                      {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmResetDeck(true)}
                    className="inline-flex items-center gap-1 text-[11px] text-zinc-500 hover:text-rose-500 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{lang === 'bn' ? 'রিসেট' : 'Reset Progress'}</span>
                  </button>
                ))}
            </div>

            {deckStats.dueNow === 0 && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs sm:text-sm text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {lang === 'bn'
                    ? 'দারুণ! আজকের সব কার্ড শেষ। চাইলে নিচে থেকে অ্যাডভান্স রিভিশন চালিয়ে যেতে পারো।'
                    : 'All due cards cleared for now! You can keep practicing upcoming cards below anytime.'}
                </span>
              </div>
            )}

            {currentCard && (
              <div
                data-testid="sm2-flashcard-stage"
                className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-5 sm:p-6 space-y-5"
              >
                {/* Card Header Meta */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 text-xs font-semibold">
                    {lang === 'bn' ? currentCard.tagBn : currentCard.tagEn}
                  </span>
                  <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                    Code {currentCard.codeHint}
                  </span>
                </div>

                {/* GPU-Composited Flip Surface (transform + opacity, respects prefers-reduced-motion) */}
                <button
                  type="button"
                  data-testid="sm2-card-flip-btn"
                  onClick={() => setCardFlipped((prev) => !prev)}
                  className="w-full min-h-[210px] sm:min-h-[230px] rounded-2xl border border-zinc-200/90 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] p-5 sm:p-6 text-left flex flex-col justify-between gap-4 transition-transform duration-150 motion-reduce:transition-none active:scale-[0.99] hover:border-emerald-500/40 cursor-pointer"
                >
                  <div className="space-y-3">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                      {cardFlipped
                        ? lang === 'bn'
                          ? 'সঠিক উত্তর ও সূত্র'
                          : 'Answer & Formula'
                        : lang === 'bn'
                          ? 'প্রশ্ন (ট্যাপ করে উত্তর দেখো)'
                          : 'Prompt (Tap to Reveal Answer)'}
                    </p>

                    <div
                      key={cardFlipped ? 'back' : 'front'}
                      className="space-y-3 transition-opacity duration-150 motion-reduce:transition-none"
                    >
                      {!cardFlipped ? (
                        <p
                          data-testid="sm2-card-front"
                          className="font-display text-lg sm:text-xl font-bold text-zinc-900 dark:text-zinc-50 leading-snug"
                        >
                          {lang === 'bn'
                            ? currentCard.frontBn
                            : currentCard.frontEn}
                        </p>
                      ) : (
                        <>
                          <p
                            data-testid="sm2-card-back"
                            className="font-mono text-sm sm:text-base font-semibold text-emerald-700 dark:text-emerald-300 leading-relaxed whitespace-pre-wrap"
                          >
                            {lang === 'bn'
                              ? currentCard.backBn
                              : currentCard.backEn}
                          </p>
                          <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/8 px-3.5 py-2.5 flex items-start gap-2 text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
                            <Lightbulb className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                            <span>
                              {lang === 'bn'
                                ? currentCard.tipBn
                                : currentCard.tipEn}
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400 pt-2 border-t border-zinc-200/70 dark:border-white/[0.06]">
                    <span className="inline-flex items-center gap-1.5 font-medium text-emerald-600 dark:text-emerald-400">
                      <Eye className="w-3.5 h-3.5" />
                      {cardFlipped
                        ? lang === 'bn'
                          ? 'প্রশ্নটি আবার দেখো'
                          : 'Show Prompt Again'
                        : lang === 'bn'
                          ? 'উত্তর ও বাংলা টিপস দেখো'
                          : 'Reveal Answer & Exam Tip'}
                    </span>
                    <span className="font-mono text-[11px]">
                      {currentCardProgress
                        ? `Rep ${currentCardProgress.repetitions}`
                        : lang === 'bn'
                          ? 'নতুন কার্ড'
                          : 'New Card'}
                    </span>
                  </div>
                </button>

                {/* 3-Button SM-2 Recall Rating Row */}
                {cardFlipped && intervalPreview ? (
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      data-testid="sm2-rate-hard"
                      onClick={() => handleRateCard('hard')}
                      className="min-h-[52px] px-2.5 py-2 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer"
                    >
                      <span className="text-xs sm:text-sm font-bold">
                        {lang === 'bn' ? 'আবার দেখবো' : 'Hard'}
                      </span>
                      <span className="font-mono text-[10px] opacity-80">
                        {lang === 'bn'
                          ? intervalPreview.hardLabelBn
                          : intervalPreview.hardLabelEn}
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid="sm2-rate-good"
                      onClick={() => handleRateCard('good')}
                      className="min-h-[52px] px-2.5 py-2 rounded-xl border border-emerald-500/45 bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer"
                    >
                      <span className="text-xs sm:text-sm font-bold">
                        {lang === 'bn' ? 'মনে আছে' : 'Good'}
                      </span>
                      <span className="font-mono text-[10px] opacity-80">
                        {intervalPreview.goodDays}
                        {lang === 'bn' ? ' দিন' : 'd'}
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid="sm2-rate-easy"
                      onClick={() => handleRateCard('easy')}
                      className="min-h-[52px] px-2.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer"
                    >
                      <span className="text-xs sm:text-sm font-bold">
                        {lang === 'bn' ? 'সহজ' : 'Easy'}
                      </span>
                      <span className="font-mono text-[10px] opacity-90">
                        {intervalPreview.easyDays}
                        {lang === 'bn' ? ' দিন' : 'd'}
                      </span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setCardFlipped(true)}
                    className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Eye className="w-4 h-4" />
                    <span>
                      {lang === 'bn' ? 'উত্তর দেখো' : 'Reveal Answer'}
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Right 4 cols: Calm Cognitive Guide */}
          <aside className="lg:col-span-4 rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-xs font-semibold">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>
                {lang === 'bn'
                  ? 'কেন স্মার্ট রিভিশন কার্ড কাজ করে?'
                  : 'Why Smart Revision Cards Work'}
              </span>
            </div>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              {lang === 'bn'
                ? 'যে সূত্রগুলো ভুলে যাও সেগুলো ১০ মিনিট পর আবার সামনে আসে। যেগুলো মনে থাকে সেগুলো ১ দিন → ৬ দিন → ১৫ দিন পরপর রিভিশন করিয়ে স্থায়ী মেমোরিতে গেঁথে দেয়।'
                : 'Cards you mark Hard return in 10 minutes; cards you recall cleanly space out (1d → 6d → 15d+) right before your brain forgets them—cutting cramming time in half.'}
            </p>
            <div className="pt-2 border-t border-zinc-200/80 dark:border-white/[0.06] space-y-2">
              <button
                type="button"
                onClick={() => setSubView('strategy')}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] hover:border-emerald-500/40 text-xs font-semibold text-zinc-800 dark:text-zinc-200 inline-flex items-center justify-between cursor-pointer"
              >
                <span>
                  {lang === 'bn'
                    ? '৪০% পাস-মার্ক ও ১৪ দিনের প্ল্যান দেখো'
                    : 'Open 40% Pass-Mark & 14d Plan'}
                </span>
                <ArrowRight className="w-4 h-4 text-emerald-500" />
              </button>
              <button
                type="button"
                onClick={() => setSubView('diagnostic')}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] hover:border-emerald-500/40 text-xs font-semibold text-zinc-800 dark:text-zinc-200 inline-flex items-center justify-between cursor-pointer"
              >
                <span>
                  {lang === 'bn'
                    ? '৫ প্রশ্নের দুর্বলতা যাচাই দাও'
                    : 'Take 5-Question Weak-Spot Check'}
                </span>
                <ArrowRight className="w-4 h-4 text-emerald-500" />
              </button>
            </div>
          </aside>
        </section>
      )}

      {/* ================================================================== */}
      {/* SUB-VIEW 2: BTEB 40% PASS-MARK STRATEGIST & 7/14-DAY STUDY PLAN    */}
      {/* ================================================================== */}
      {subView === 'strategy' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left 6 cols: Interactive BTEB TC/TF/PC/PF Pass-Mark Strategist */}
          <section
            data-testid="bteb-pass-mark-strategist"
            className="lg:col-span-6 rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-4 sm:p-5 space-y-4"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-xs font-semibold">
                <Target className="w-4 h-4 shrink-0" />
                <span>
                  {lang === 'bn'
                    ? 'BTEB পাস-মার্ক ও ৮০/২০ কৌশল'
                    : 'BTEB 40% Pass-Mark & 3.00+ GPA Strategist'}
                </span>
              </div>
              <h3 className="font-display text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50">
                {lang === 'bn'
                  ? 'থিওরি ফাইনালে (TF) ঠিক কত পেলে পাস ও ৩.০০+ হবে?'
                  : 'Exact TF Marks Needed to Pass (40%) & Hit 3.00+'}
              </h3>
            </div>

            {/* Credit Presets */}
            <div className="flex flex-wrap gap-1.5">
              {BTEB_MARK_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset.id)}
                  className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                    presetId === preset.id
                      ? 'border-emerald-500 bg-emerald-500/12 text-emerald-800 dark:text-emerald-300'
                      : 'border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  {preset.id === 'credit4_200'
                    ? lang === 'bn'
                      ? '৪-ক্রেডিট (২০০)'
                      : '4-Cr (200)'
                    : preset.id === 'credit3_150'
                      ? lang === 'bn'
                        ? '৩-ক্রেডিট (১৫০)'
                        : '3-Cr (150)'
                      : lang === 'bn'
                        ? '২-ক্রেডিট (১০০)'
                        : '2-Cr (100)'}
                </button>
              ))}
            </div>

            {/* TC / PC / Optional PF Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                  TC ({lang === 'bn' ? 'সর্বোচ্চ' : 'Max'} {activePreset.tcMax})
                </span>
                <input
                  type="number"
                  min={0}
                  max={activePreset.tcMax}
                  data-testid="rescue-tc-input"
                  value={tcObtainedInput}
                  onChange={(e) => setTcObtainedInput(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-3 font-mono text-sm font-bold tabular-nums text-zinc-900 dark:text-zinc-50 focus:outline-none focus:border-emerald-500"
                />
              </label>

              {activePreset.pcMax > 0 && (
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                    PC ({lang === 'bn' ? 'সর্বোচ্চ' : 'Max'}{' '}
                    {activePreset.pcMax})
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={activePreset.pcMax}
                    data-testid="rescue-pc-input"
                    value={pcObtainedInput}
                    onChange={(e) => setPcObtainedInput(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-3 font-mono text-sm font-bold tabular-nums text-zinc-900 dark:text-zinc-50 focus:outline-none focus:border-emerald-500"
                  />
                </label>
              )}

              {activePreset.pfMax > 0 && (
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                    PF ({lang === 'bn' ? 'ঐচ্ছিক' : 'Opt'} /{' '}
                    {activePreset.pfMax})
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={activePreset.pfMax}
                    placeholder={`~${Math.round(activePreset.pfMax * 0.75)}`}
                    value={pfObtainedInput}
                    onChange={(e) => setPfObtainedInput(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-3 font-mono text-sm font-bold tabular-nums text-zinc-900 dark:text-zinc-50 placeholder:text-zinc-400 focus:outline-none focus:border-emerald-500"
                  />
                </label>
              )}
            </div>

            {/* Live Pass-Mark Output Cards */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 space-y-1">
                <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                  {lang === 'bn'
                    ? 'নিরাপদ পাস (৪০% TF)'
                    : 'Min TF to Pass (40%)'}
                </p>
                <p
                  data-testid="rescue-tf-pass-value"
                  className="font-mono text-2xl font-extrabold tabular-nums text-zinc-900 dark:text-white"
                >
                  {passStrategy.tfNeededForPass}
                  <span className="text-xs font-normal text-zinc-500 dark:text-zinc-400">
                    /{passStrategy.tfMax}
                  </span>
                </p>
                <p className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {lang === 'bn' ? 'সেফ টার্গেট:' : 'Safe target:'}{' '}
                  {passStrategy.safePassMarginTf}/{passStrategy.tfMax}
                </p>
              </div>

              <div className="rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] p-3.5 space-y-1">
                <p className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                  {lang === 'bn'
                    ? '৩.০০+ GPA (৬০% মোট)'
                    : 'TF for 3.00+ GPA (60%)'}
                </p>
                <p
                  data-testid="rescue-tf-gpa3-value"
                  className="font-mono text-2xl font-extrabold tabular-nums text-zinc-900 dark:text-white"
                >
                  {passStrategy.gpa3Achievable
                    ? passStrategy.tfNeededForGpa3
                    : '—'}
                  {passStrategy.gpa3Achievable && (
                    <span className="text-xs font-normal text-zinc-500 dark:text-zinc-400">
                      /{passStrategy.tfMax}
                    </span>
                  )}
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {passStrategy.gpa3Achievable
                    ? activePreset.pfMax > 0
                      ? lang === 'bn'
                        ? `PF ~${passStrategy.pfEstimated}/${passStrategy.pfMax} ধরে`
                        : `Assuming PF ${passStrategy.pfEstimated}/${passStrategy.pfMax}`
                      : lang === 'bn'
                        ? 'অর্জনযোগ্য টার্গেট'
                        : 'Achievable target'
                    : lang === 'bn'
                      ? 'TC কম থাকায় ৩.০০ কঠিন, পাস ফোকাস করো'
                      : 'Low TC—focus on safe 40%+ pass first'}
                </p>
              </div>
            </div>

            {(!passStrategy.tcPassed || !passStrategy.pcPassed) && (
              <p className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                {lang === 'bn'
                  ? `সতর্কতা: BTEB নিয়মে TC (ন্যূনতম ${passStrategy.minTcToPass}) এবং PC (ন্যূনতম ${passStrategy.minPcToPass}) আলাদাভাবে ৪০% পেতে হয়। স্যারের সাথে কথা বলে ধারাবাহিক মার্কস নিশ্চিত করো।`
                  : `Note: BTEB requires ≥40% separately in TC (min ${passStrategy.minTcToPass}) and PC (min ${passStrategy.minPcToPass}). Check with your subject teacher about continuous marks.`}
              </p>
            )}

            {/* Smart 80/20 BTEB Exam Paper Blueprint */}
            <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                  {lang === 'bn'
                    ? 'স্মার্ট ৮০/২০ বোর্ড পরীক্ষার কৌশল'
                    : 'Smart 80/20 BTEB Exam Paper Strategy'}
                </p>
                <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {passStrategy.exam8020.totalStrategyMarks}/{passStrategy.tfMax}{' '}
                  ({passStrategy.exam8020.strategyPctOfTf}%)
                </span>
              </div>
              <ul className="space-y-1.5 text-xs text-zinc-600 dark:text-zinc-300">
                <li className="flex items-center justify-between gap-2">
                  <span>
                    1.{' '}
                    {lang === 'bn'
                      ? 'ক-বিভাগ: অতি সংক্ষিপ্ত (১–২ নম্বর কমন সূত্র/সংজ্ঞা)'
                      : 'Ati-Songkhipto (Easy formulas & definitions)'}
                  </span>
                  <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    +{passStrategy.exam8020.atiSongkhiptoTarget}/
                    {passStrategy.exam8020.atiSongkhiptoMax}
                  </span>
                </li>
                <li className="flex items-center justify-between gap-2">
                  <span>
                    2.{' '}
                    {lang === 'bn'
                      ? 'খ-বিভাগ: সংক্ষিপ্ত (বারবার আসা কমন শর্ট অঙ্ক)'
                      : 'Songkhipto (Repeating previous-year shorts)'}
                  </span>
                  <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    +{passStrategy.exam8020.songkhiptoTarget}/
                    {passStrategy.exam8020.songkhiptoMax}
                  </span>
                </li>
                <li className="flex items-center justify-between gap-2">
                  <span>
                    3.{' '}
                    {lang === 'bn'
                      ? 'গ-বিভাগ: মাত্র ২–৩টি হাই-প্রবাবিলিটি বড় প্রশ্ন'
                      : 'Broad Qs (Master just 2–3 high-yield chapters)'}
                  </span>
                  <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    +{passStrategy.exam8020.broadTarget}/
                    {passStrategy.exam8020.broadMax}
                  </span>
                </li>
              </ul>
              {activePreset.pfMax > 0 && (
                <p className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 pt-1 border-t border-zinc-200/70 dark:border-white/[0.06]">
                  {lang === 'bn'
                    ? `ব্যবহারিক ফাইনাল (PF): পাস করতে ন্যূনতম ${passStrategy.minPfToPass}/${passStrategy.pfMax} (জব শিট + ভাইভা)।`
                    : `Practical Final (PF): Min ${passStrategy.minPfToPass}/${passStrategy.pfMax} to pass (bring neat job sheets + viva basics).`}
                </p>
              )}
            </div>
          </section>

          {/* Right 6 cols: Adaptive 7-Day / 14-Day 25-Min Micro-Study Plan */}
          <section
            data-testid="bteb-micro-study-plan"
            className="lg:col-span-6 rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-4 sm:p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 text-xs font-semibold">
                  <CalendarCheck className="w-4 h-4 shrink-0" />
                  <span>
                    {lang === 'bn'
                      ? 'দৈনিক ২৫ মিনিটের শান্ত স্টাডি প্ল্যান'
                      : 'Daily 25-Min Micro-Study Plan'}
                  </span>
                </div>
                <h3 className="font-display text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50">
                  {lang === 'bn'
                    ? `${vaultState.planDuration}-দিনের পাস রেসকিউ চেকলিস্ট`
                    : `${vaultState.planDuration}-Day Pass Rescue Checklist`}
                </h3>
              </div>

              <div className="flex items-center gap-1 p-1 rounded-xl bg-stone-100 dark:bg-[#0b0e14] border border-zinc-200 dark:border-white/[0.08]">
                {([7, 14] as const).map((dur) => (
                  <button
                    key={dur}
                    type="button"
                    data-testid={`rescue-plan-dur-${dur}`}
                    onClick={() => handleChangeDuration(dur)}
                    className={`min-h-[34px] px-2.5 rounded-lg font-mono text-xs font-semibold cursor-pointer transition-colors ${
                      vaultState.planDuration === dur
                        ? 'bg-emerald-600 text-white'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {dur}
                    {lang === 'bn' ? ' দিন' : 'd'}
                  </button>
                ))}
              </div>
            </div>

            {/* Countdown + Visual Progress Bar */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <label className="inline-flex items-center gap-2 text-zinc-600 dark:text-zinc-400">
                  <Clock className="w-3.5 h-3.5 text-emerald-500" />
                  <span>
                    {lang === 'bn' ? 'পরীক্ষার বাকি দিন:' : 'Exam in (days):'}
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={vaultState.examDaysLeft}
                    onChange={(e) => {
                      const val = Math.max(
                        1,
                        Math.min(180, Number(e.target.value) || 1),
                      );
                      persistState((prev) => ({ ...prev, examDaysLeft: val }));
                    }}
                    className="w-16 min-h-[34px] rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-2 text-center font-mono text-xs font-bold tabular-nums text-zinc-900 dark:text-zinc-100"
                  />
                </label>

                <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {completedInCurrentPlan}/{vaultState.planDuration} (
                  {planProgressPct}%)
                </span>
              </div>

              <div className="h-2 w-full rounded-full bg-zinc-200 dark:bg-white/[0.08] overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-200 motion-reduce:transition-none"
                  style={{ width: `${planProgressPct}%` }}
                />
              </div>
            </div>

            {/* Day-by-Day Checklist */}
            <div className="max-h-[420px] overflow-y-auto pr-1 space-y-2">
              {studyPlan.map((task) => {
                const done = vaultState.completedDays.includes(task.day);
                return (
                  <button
                    key={task.day}
                    type="button"
                    data-testid={`rescue-day-${task.day}`}
                    aria-pressed={done}
                    onClick={() => handleToggleDayDone(task.day)}
                    className={`w-full min-h-[56px] rounded-xl border p-3 text-left flex items-start gap-3 transition-colors cursor-pointer ${
                      done
                        ? 'border-emerald-500/35 bg-emerald-500/10'
                        : 'border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] hover:border-emerald-500/35'
                    }`}
                  >
                    <span
                      className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                        done
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'border-zinc-400 dark:border-zinc-600'
                      }`}
                    >
                      {done && <CheckCircle2 className="w-3.5 h-3.5" />}
                    </span>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span
                          className={`text-xs sm:text-sm font-semibold ${
                            done
                              ? 'line-through text-zinc-500 dark:text-zinc-400'
                              : 'text-zinc-900 dark:text-zinc-100'
                          }`}
                        >
                          {lang === 'bn' ? `দিন ${task.day}` : `Day ${task.day}`}{' '}
                          · {lang === 'bn' ? task.titleBn : task.titleEn}
                        </span>
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-400 shrink-0">
                          {task.minutes}m
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
                        {lang === 'bn' ? task.focusBn : task.focusEn}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* ================================================================== */}
      {/* SUB-VIEW 3: GENTLE 5-QUESTION WEAK-SPOT DIAGNOSTIC                 */}
      {/* ================================================================== */}
      {subView === 'diagnostic' && (
        <section
          data-testid="bteb-weak-spot-diagnostic"
          className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 text-xs font-semibold">
                <ClipboardCheck className="w-4 h-4 shrink-0" />
                <span>
                  {lang === 'bn'
                    ? '৫ প্রশ্নের সহজ দুর্বলতা যাচাই + বাংলা ব্যাখ্যা'
                    : 'Gentle 5-Question Diagnostic + Step-by-Step Hints'}
                </span>
              </div>
              <h3 className="font-display text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50">
                {lang === 'bn'
                  ? 'কোথায় আটকে যাচ্ছো, চাপ ছাড়াই জেনে নাও'
                  : 'Spot Your Easy Wins Without Any Pressure'}
              </h3>
            </div>

            {diagAnsweredCount > 0 && (
              <button
                type="button"
                onClick={() => setDiagAnswers({})}
                className="min-h-[40px] px-3 rounded-xl border border-zinc-200 dark:border-white/[0.08] text-xs font-semibold text-zinc-600 dark:text-zinc-300 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'আবার চেষ্টা' : 'Retry Quiz'}</span>
              </button>
            )}
          </div>

          {/* Track Picker for Diagnostic */}
          <div className="flex flex-wrap gap-1.5">
            {RESCUE_TRACKS.map((track) => {
              const savedScore = vaultState.diagnosticScores[track.id];
              const active = diagTrack === track.id;
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => {
                    setDiagTrack(track.id);
                    setDiagAnswers({});
                  }}
                  className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    active
                      ? 'border-emerald-500 bg-emerald-600 text-white'
                      : 'border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  <span>{lang === 'bn' ? track.shortBn : track.shortEn}</span>
                  {typeof savedScore === 'number' && (
                    <span className="font-mono text-[10px] opacity-85">
                      ({savedScore}/5)
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* 5 Diagnostic Question Cards */}
          <div className="space-y-3">
            {diagQuestions.map((q, qIdx) => {
              const picked = diagAnswers[q.id];
              const isCorrect = picked === q.correctOptionId;
              return (
                <div
                  key={q.id}
                  className="rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] p-4 space-y-3"
                >
                  <p className="text-xs sm:text-sm font-semibold text-zinc-900 dark:text-zinc-100 leading-snug">
                    <span className="font-mono text-emerald-600 dark:text-emerald-400 mr-1.5">
                      Q{qIdx + 1}.
                    </span>
                    {lang === 'bn' ? q.questionBn : q.questionEn}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt) => {
                      const chosen = picked === opt.id;
                      const showRight =
                        Boolean(picked) && opt.id === q.correctOptionId;
                      const showWrong = chosen && !isCorrect;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleAnswerDiagnostic(q.id, opt.id)}
                          className={`min-h-[44px] px-3 py-2 rounded-xl border text-left text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                            showRight
                              ? 'border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 font-semibold'
                              : showWrong
                                ? 'border-amber-500/70 bg-amber-500/12 text-amber-800 dark:text-amber-300'
                                : 'border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] text-zinc-800 dark:text-zinc-200 hover:border-emerald-500/40'
                          }`}
                        >
                          <span className="font-mono uppercase text-[11px] opacity-60 mr-2">
                            {opt.id}.
                          </span>
                          {lang === 'bn' ? opt.textBn : opt.textEn}
                        </button>
                      );
                    })}
                  </div>

                  {picked && (
                    <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/8 px-3 py-2.5 flex items-start gap-2 text-xs text-zinc-700 dark:text-zinc-200 leading-relaxed">
                      <Lightbulb className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold text-emerald-700 dark:text-emerald-300 mb-0.5">
                          {isCorrect
                            ? lang === 'bn'
                              ? 'একদম ঠিক হয়েছে!'
                              : 'Spot on!'
                            : lang === 'bn'
                              ? 'কোনো সমস্যা নেই — সহজ ব্যাখ্যাটি দেখে নাও:'
                              : 'No worries — here’s the clean step-by-step:'}
                        </p>
                        <p>{lang === 'bn' ? q.hintBn : q.hintEn}</p>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* End-of-Quiz Supportive Summary */}
          {diagAnsweredCount === diagQuestions.length && (
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="font-display text-sm sm:text-base font-bold text-emerald-800 dark:text-emerald-300">
                  {lang === 'bn'
                    ? `তোমার স্কোর: ${diagCorrectCount}/5 — দারুণ শুরু!`
                    : `Diagnostic Score: ${diagCorrectCount}/5 — Solid Step Forward!`}
                </p>
                <p className="text-xs text-zinc-700 dark:text-zinc-300">
                  {diagCorrectCount >= 4
                    ? lang === 'bn'
                      ? 'তোমার বেসিক বেশ ভালো আছে। এখন শুধু স্মার্ট রিভিশন কার্ডগুলো প্র্যাকটিস করলে বোর্ডে ভালো করবে।'
                      : 'Your fundamentals are strong—quick Smart Revision Card reviews will lock in a 3.00+ grade.'
                    : lang === 'bn'
                      ? 'যে কয়টি ভুল হলো সেগুলোই বোর্ডে বেশি আসে। এখন এই সাবজেক্টের স্মার্ট রিভিশন কার্ড প্র্যাকটিস করো।'
                      : 'Every missed question above is a classic BTEB mark-booster. Jump into Smart Revision Cards to lock them in.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!vaultState.selectedTracks.includes(diagTrack)) {
                    handleToggleTrack(diagTrack);
                  }
                  setSubView('flashcards');
                  setCardFlipped(false);
                }}
                className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
              >
                <span>
                  {lang === 'bn'
                    ? 'স্মার্ট রিভিশন কার্ডে যাও'
                    : 'Practice Smart Revision Cards'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export default BtebPassRescueTab;
