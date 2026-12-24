import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import {
  DEFAULT_PREFERENCES,
  type AppScreen,
  type CampusRevealPayload,
  type ChatMessage,
  type Department,
  type DirectChatInvite,
  type FriendRecord,
  type MatchInfo,
  type MatchPreferences,
  type MessageCounts,
  type MessageReactions,
  type QuickReaction,
  type ReportReason,
  type SafetyWarningPayload,
  type SavedChatRecord,
} from './shared/constants';
import type { CampusPulsePayload } from './shared/campusPulse';
import type { PomodoroClientState } from './shared/pomodoro';
import {
  BURST_PARTICLE_LIFETIME_MS,
  BURST_PARTICLES_PER_TAP,
  MAX_ACTIVE_BURST_PARTICLES,
  appendCappedParticles,
  createReactionBurstParticles,
  isValidBurstEmoji,
  type ReactionBurstEmoji,
  type ReactionBurstParticle,
} from './shared/reactionBursts';
import { ANY_INSTITUTE } from './shared/institutes';
import type {
  RoomGameClientView,
  RoomGameType,
  RpsMove,
  TruthOrDareSpinChoice,
  VibeCheckPick,
  VivaDepartmentId,
  WyrPick,
} from './shared/miniGames';
import { getAddaStreakRank } from './shared/championship';
import type { CampusVibe } from './shared/vibes';
import type {
  CampusConfessionPublic,
  ConfessionReactionKey,
} from './shared/confessions';
import type {
  DailyPollPublicUpdate,
  DailyPollSnapshot,
} from './shared/dailyPoll';
import {
  MAX_ROOM_STROKES,
  type SketchStroke,
} from './shared/sketchpad';
import {
  computeChemistryState,
  type ChemistryState,
  type VibeStampId,
} from './shared/chemistry';
import { sanitizeNickname, validateMessageText } from './shared/validation';
import {
  markMessagesSeenUpTo,
  reconcileIncomingMessage,
} from './shared/receipts';
import {
  getDepartmentAccent,
  getShortDepartmentName,
} from './shared/departmentTheme';
import { resolveSponsorConfig } from './shared/sponsor';
import {
  buildCampusInviteUrl,
  parseCampusInviteParams,
  shareOrCopyCampusInvite,
} from './shared/campusInvite';
import { getUiStrings } from './shared/i18n';
import { useTheme } from './hooks/useTheme';
import { useLanguage } from './hooks/useLanguage';
import { useNightOwl } from './hooks/useNightOwl';
import { useWakeLock } from './hooks/useWakeLock';
import { useRtcDataChannel } from './hooks/useRtcDataChannel';
import type { RtcSignalPayload } from './shared/webrtcSignaling';
import {
  INITIAL_CODEPAD_STATE,
  INITIAL_LOGIC_LAB_STATE,
  validateCodepadPayload,
  validateLogicLabPayload,
  type CodepadState,
  type LogicLabState,
} from './shared/engineeringLab';
import {
  playLeaveSound,
  playMatchSound,
  playMessageSound,
  playStampSound,
} from './utils/sound';
import { ChatEngineClient } from './utils/chatEngineClient';
import {
  loadHapticsPreference,
  saveHapticsPreference,
  triggerHaptic,
} from './utils/haptics';
import { runViewTransition } from './utils/viewTransitions';
import {
  E2EE_MAX_REPORT_SNIPPETS,
  base64ToBytes,
  bytesToBase64,
  computeSessionFingerprint,
  decryptBinaryEnvelope,
  decryptMessageEnvelope,
  decryptSchematicDeltaEnvelope,
  decryptVibeTagsEnvelope,
  deriveSharedAesKey,
  encryptBinaryEnvelope,
  encryptMessageEnvelope,
  encryptSchematicDeltaEnvelope,
  encryptVibeTagsEnvelope,
  generateEphemeralKeyPair,
  isValidEcdhPublicJwk,
  isValidEncryptedEnvelope,
  isWebCryptoE2eeSupported,
  type E2eePublicJwk,
  type E2eeSessionView,
  type EncryptedEnvelope,
  type ReportSnippetInput,
} from './shared/e2ee';
import {
  SCHEMATIC_MAX_CIPHERTEXT_B64_LEN,
  SchematicRateLimiter,
  applySchematicDelta,
  validateSchematicDeltaPacket,
  type SchematicDeltaPacket,
  type SchematicElement,
} from './shared/blueprintSchematic';
import {
  VIBE_MAX_CIPHERTEXT_B64_LEN,
  computeVibeMatchPreview,
  sanitizeVibeTags,
  type VibeMatchPreview,
  type VibeTagId,
} from './shared/vibeMatch';
import {
  INITIAL_WALKIE_STATE,
  MAX_VOICE_CLIP_BYTES,
  VoiceChunkAssembler,
  VoiceClipRateTracker,
  splitVoiceBase64IntoChunks,
  validateVoiceClipChunk,
  validateVoiceClipMetadata,
  type VoiceClipChunkPacket,
  type VoiceMaskMode,
  type WalkieTalkieRoomState,
} from './shared/walkieTalkie';
import {
  getRemainingDailySaves,
  loadFriends,
  loadOrCreateUserToken,
  loadSavedChats,
  persistUserToken,
} from './utils/localStorageVault';
import { localVault } from './utils/localVault';
import { TabSyncClient } from './utils/tabSync';
import {
  DEFAULT_ADDA_PASSPORT,
  type AddaPassportData,
  type StoryCardBorderAccentId,
} from './shared/addaPassport';
import {
  fireBackgroundMatchNotification,
  getMatchNotificationPermission,
  loadMatchNotifyPreference,
  requestMatchNotificationPermission,
  saveMatchNotifyPreference,
  type MatchNotificationPermission,
} from './utils/matchNotifications';
import { LandingScreen } from './components/LandingScreen';
import { MatchingScreen } from './components/MatchingScreen';
import type {
  FriendRequestState,
  RevealRequestState,
} from './components/ChatRoomScreen';
import type { RulesTab } from './components/RulesModal';
import type { PostConfessionPayload } from './components/ConfessionsDrawer';
import type { ToolkitTab } from './components/BtebToolkitScreen';
import { BlueprintLazyFallback } from './components/BlueprintLazyFallback';
import { OfflineIndicator } from './components/PWAInstallButton';

const loadChatRoomScreen = () => import('./components/ChatRoomScreen');
const LazyChatRoomScreen = lazy(() =>
  loadChatRoomScreen().then((m) => ({ default: m.ChatRoomScreen })),
);
const LazyRulesModal = lazy(() =>
  import('./components/RulesModal').then((m) => ({ default: m.RulesModal })),
);
const LazySafetyHelpModal = lazy(() =>
  import('./components/SafetyHelpModal').then((m) => ({
    default: m.SafetyHelpModal,
  })),
);
const LazyTransparencyModal = lazy(() =>
  import('./components/TransparencyModal').then((m) => ({
    default: m.TransparencyModal,
  })),
);
const LazyReportModal = lazy(() =>
  import('./components/ReportModal').then((m) => ({ default: m.ReportModal })),
);
const LazyFriendsDrawer = lazy(() =>
  import('./components/FriendsDrawer').then((m) => ({
    default: m.FriendsDrawer,
  })),
);
const LazySavedChatsDrawer = lazy(() =>
  import('./components/SavedChatsDrawer').then((m) => ({
    default: m.SavedChatsDrawer,
  })),
);

const LazyConfessionsDrawer = lazy(() =>
  import('./components/ConfessionsDrawer').then((m) => ({
    default: m.ConfessionsDrawer,
  })),
);
const LazyTongTopicModal = lazy(() =>
  import('./components/TongTopicModal').then((m) => ({
    default: m.TongTopicModal,
  })),
);
const LazyTongAddaScreen = lazy(() =>
  import('./components/TongAddaScreen').then((m) => ({
    default: m.TongAddaScreen,
  })),
);
const LazyBtebToolkitScreen = lazy(() =>
  import('./components/BtebToolkitScreen').then((m) => ({
    default: m.BtebToolkitScreen,
  })),
);
const LazyAdminDashboard = lazy(() =>
  import('./components/AdminDashboard').then((m) => ({
    default: m.AdminDashboard,
  })),
);
const LazyLegalPageScreen = lazy(() =>
  import('./components/LegalPageScreen').then((m) => ({
    default: m.LegalPageScreen,
  })),
);
const LazyBlueprintCommandPalette = lazy(() =>
  import('./components/BlueprintCommandPalette').then((m) => ({
    default: m.BlueprintCommandPalette,
  })),
);
const LazyCampusShowdownDrawer = lazy(() =>
  import('./components/CampusShowdownDrawer').then((m) => ({
    default: m.CampusShowdownDrawer,
  })),
);
const LazyNightOwlFmDrawer = lazy(() =>
  import('./components/NightOwlFmDrawer').then((m) => ({
    default: m.NightOwlFmDrawer,
  })),
);
const LazyPolytechnicLandingScreen = lazy(
  () => import('./components/PolytechnicLandingScreen'),
);
const LazyDepartmentLandingScreen = lazy(
  () => import('./components/DepartmentLandingScreen'),
);
const LazyNotFoundScreen = lazy(() => import('./components/NotFoundScreen'));
const LazyBtebGuidesScreen = lazy(() => import('./components/BtebGuidesScreen'));
import {
  canEnterMatchmaking,
  evaluateChatMatchedEvent,
  type CommandActionId,
} from './shared/blueprintOs';
import {
  buildDivisionQuickMatchPreferences,
  type BangladeshDivisionId,
} from './shared/divisions';
import { isToolkitLocation } from './shared/btebToolkit';
import {
  parseGuidesRoute,
  type BtebGuideArticle,
} from './shared/btebGuides';
import {
  LEGAL_PAGE_META,
  parseLegalRoute,
  type LegalPageSlug,
} from './shared/legalRoutes';
import {
  parseProgrammaticRoute,
  type DepartmentSeoPage,
  type PolytechnicSeoPage,
} from './shared/programmaticSeo';
import {
  getSeoPathForToolkitTab,
  isKnownAppRoute,
  resolveSeoRouteMeta,
  resolveToolkitTabFromPath,
} from './shared/seoRoutes';
import {
  type TongChatMessage,
  type TongSeatNumber,
  type TongTableSnapshot,
  type TongTopicCountsSnapshot,
  type TongTopicId,
} from './shared/tongAdda';

const SOUND_STORAGE_KEY = 'ps_sound_enabled';
const DAILY_POLL_STORAGE_KEY = 'ps_daily_poll_vote_v1';
const TURNSTILE_SITE_KEY = (
  import.meta.env.VITE_TURNSTILE_SITE_KEY ?? ''
).trim();
const SPONSOR_CONFIG = resolveSponsorConfig(
  import.meta.env.VITE_SPONSOR_NAME,
  import.meta.env.VITE_SPONSOR_URL,
  import.meta.env.VITE_SPONSOR_TAGLINE,
);

interface SavedDailyPollVote {
  dateKey: string;
  pollId: string;
  optionId: string;
}

function readSavedDailyPollVote(): SavedDailyPollVote | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(DAILY_POLL_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedDailyPollVote>;
    if (
      typeof parsed?.dateKey === 'string' &&
      typeof parsed?.pollId === 'string' &&
      typeof parsed?.optionId === 'string'
    ) {
      return {
        dateKey: parsed.dateKey,
        pollId: parsed.pollId,
        optionId: parsed.optionId,
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

function persistDailyPollVote(vote: SavedDailyPollVote) {
  try {
    window.localStorage.setItem(DAILY_POLL_STORAGE_KEY, JSON.stringify(vote));
  } catch {
    // Ignore storage write errors
  }
}

function mergePollWithLocalVote(
  incoming: DailyPollSnapshot | DailyPollPublicUpdate,
  prev: DailyPollSnapshot | null,
): DailyPollSnapshot {
  const saved = readSavedDailyPollVote();
  const incomingHasVote =
    'hasVoted' in incoming && incoming.hasVoted && incoming.selectedOptionId;
  let selectedOptionId: string | null = incomingHasVote
    ? incoming.selectedOptionId
    : null;

  if (
    !selectedOptionId &&
    saved &&
    saved.dateKey === incoming.dateKey &&
    saved.pollId === incoming.pollId
  ) {
    selectedOptionId = saved.optionId;
  } else if (
    !selectedOptionId &&
    prev &&
    prev.dateKey === incoming.dateKey &&
    prev.pollId === incoming.pollId &&
    prev.hasVoted &&
    prev.selectedOptionId
  ) {
    selectedOptionId = prev.selectedOptionId;
  }

  if (selectedOptionId) {
    persistDailyPollVote({
      dateKey: incoming.dateKey,
      pollId: incoming.pollId,
      optionId: selectedOptionId,
    });
  }

  return {
    ...incoming,
    hasVoted: selectedOptionId !== null,
    selectedOptionId,
  };
}

function getInitialSoundEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const saved = window.localStorage.getItem(SOUND_STORAGE_KEY);
    if (saved === 'false') return false;
  } catch {
    // Ignore storage read errors
  }
  return true;
}

export default function App() {
  const { theme, setTheme, toggleTheme: toggleThemeLocal } = useTheme();
  const { lang, setLang, toggleLang: toggleLangLocal } = useLanguage();
  const tabSyncRef = useRef<TabSyncClient | null>(null);
  const skipNextFriendsBroadcastRef = useRef<boolean>(false);

  const toggleTheme = useCallback(() => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    toggleThemeLocal();
    tabSyncRef.current?.broadcastTheme(nextTheme);
  }, [theme, toggleThemeLocal]);

  const toggleLang = useCallback(() => {
    const nextLang = lang === 'en' ? 'bn' : 'en';
    toggleLangLocal();
    tabSyncRef.current?.broadcastLang(nextLang);
  }, [lang, toggleLangLocal]);
  const langRef = useRef(lang);
  useEffect(() => {
    langRef.current = lang;
  }, [lang]);
  const nightOwl = useNightOwl();
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(
    () =>
      typeof window !== 'undefined' && window.location.pathname === '/admin',
  );

  // Parse optional ?inst=<slug>&mode=<adda|study> Smart Campus Invite params once
  const initialInvite = useMemo(
    () =>
      typeof window !== 'undefined'
        ? parseCampusInviteParams(window.location.search)
        : { institute: null, chatMode: null },
    [],
  );

  const [legalSlug, setLegalSlug] = useState<LegalPageSlug>(
    () =>
      (typeof window !== 'undefined'
        ? parseLegalRoute(window.location.pathname)
        : null) ?? 'about',
  );

  const [activePolytechnicPage, setActivePolytechnicPage] =
    useState<PolytechnicSeoPage | null>(() => {
      if (typeof window === 'undefined') return null;
      const parsed = parseProgrammaticRoute(window.location.pathname);
      return parsed?.kind === 'polytechnic' ? parsed.page : null;
    });

  const [activeDepartmentPage, setActiveDepartmentPage] =
    useState<DepartmentSeoPage | null>(() => {
      if (typeof window === 'undefined') return null;
      const parsed = parseProgrammaticRoute(window.location.pathname);
      return parsed?.kind === 'department' ? parsed.page : null;
    });

  const [activeGuideArticle, setActiveGuideArticle] =
    useState<BtebGuideArticle | null>(() => {
      if (typeof window === 'undefined') return null;
      const parsed = parseGuidesRoute(window.location.pathname);
      return parsed?.kind === 'article' ? parsed.guide : null;
    });

  const [notFoundPath, setNotFoundPath] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/',
  );

  const [toolkitInstituteQuery, setToolkitInstituteQuery] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    const params = new URLSearchParams(window.location.search);
    return (params.get('q') || params.get('institute') || '').trim();
  });

  const [screen, setScreen] = useState<AppScreen>(() => {
    if (typeof window !== 'undefined' && window.location.pathname !== '/admin') {
      const pathname = window.location.pathname;
      if (parseLegalRoute(pathname)) {
        return 'legal';
      }
      if (
        isToolkitLocation(pathname, window.location.search, window.location.hash)
      ) {
        return 'toolkit';
      }
      const guideRoute = parseGuidesRoute(pathname);
      if (guideRoute) {
        if (guideRoute.kind === 'hub' || guideRoute.kind === 'article') {
          return 'guides';
        }
        return 'not_found';
      }
      const prog = parseProgrammaticRoute(pathname);
      if (prog) {
        if (prog.kind === 'polytechnic') return 'polytechnic';
        if (prog.kind === 'department') return 'department';
        return 'not_found';
      }
      if (!isKnownAppRoute(pathname)) {
        return 'not_found';
      }
    }
    return 'landing';
  });

  const resolveToolkitTabFromUrl = (): ToolkitTab => {
    if (typeof window === 'undefined') return 'results';
    const fromPath = resolveToolkitTabFromPath(window.location.pathname);
    if (fromPath) return fromPath;

    const params = new URLSearchParams(window.location.search);
    const tab = (
      params.get('tab') ||
      window.location.hash.replace(/^#/, '') ||
      params.get('view') ||
      ''
    ).toLowerCase();
    if (tab === 'results' || tab === 'result') return 'results';
    if (tab === 'latest-results' || tab === 'latest' || tab === 'feed')
      return 'latest-results';
    if (tab === 'point-results' || tab === 'point' || tab === 'merit')
      return 'point-results';
    if (tab === 'rescue' || tab === 'pass-rescue' || tab === 'referred')
      return 'rescue';
    if (tab === 'institutes' || tab === 'institute') return 'institutes';
    if (tab === 'gpa' || tab === 'gpa-calculator' || tab === 'subject-gpa')
      return 'gpa';
    if (tab === 'booklist' || tab === 'books') return 'booklist';
    if (tab === 'notices' || tab === 'routine' || tab === 'exam-routine')
      return 'notices';
    if (tab === 'fee' || tab === 'form-fillup' || tab === 'form-fillup-fee')
      return 'fee';
    if (tab === 'calculators' || tab === 'attendance' || tab === 'age')
      return 'calculators';
    if (tab === 'flex') return 'flex';
    if (tab === 'fun' || tab === 'fortune' || tab === 'excuse') return 'fun';
    if (tab === 'cgpa') return 'cgpa';
    return 'results';
  };

  const [toolkitInitialTab, setToolkitInitialTab] = useState<ToolkitTab>(
    resolveToolkitTabFromUrl,
  );

  useEffect(() => {
    const syncRouteFromUrl = () => {
      const pathname = window.location.pathname;
      const admin = pathname === '/admin';
      setIsAdminRoute(admin);
      if (admin) return;
      const parsedLegal = parseLegalRoute(pathname);
      if (parsedLegal) {
        setLegalSlug(parsedLegal);
        setScreen('legal');
        return;
      }
      if (
        isToolkitLocation(pathname, window.location.search, window.location.hash)
      ) {
        const params = new URLSearchParams(window.location.search);
        setToolkitInstituteQuery(
          (params.get('q') || params.get('institute') || '').trim(),
        );
        setToolkitInitialTab(resolveToolkitTabFromUrl());
        setScreen('toolkit');
        return;
      }
      const guideRoute = parseGuidesRoute(pathname);
      if (guideRoute) {
        if (guideRoute.kind === 'hub') {
          setActiveGuideArticle(null);
          setScreen('guides');
          return;
        }
        if (guideRoute.kind === 'article') {
          setActiveGuideArticle(guideRoute.guide);
          setScreen('guides');
          return;
        }
        setActiveGuideArticle(null);
        setNotFoundPath(pathname);
        setScreen('not_found');
        return;
      }
      const prog = parseProgrammaticRoute(pathname);
      if (prog) {
        if (prog.kind === 'polytechnic') {
          setActivePolytechnicPage(prog.page);
          setActiveDepartmentPage(null);
          setScreen('polytechnic');
          return;
        }
        if (prog.kind === 'department') {
          setActiveDepartmentPage(prog.page);
          setActivePolytechnicPage(null);
          setScreen('department');
          return;
        }
        setActivePolytechnicPage(null);
        setActiveDepartmentPage(null);
        setNotFoundPath(pathname);
        setScreen('not_found');
        return;
      }
      if (!isKnownAppRoute(pathname)) {
        setNotFoundPath(pathname);
        setScreen('not_found');
        return;
      }
      if (
        screenRef.current === 'toolkit' ||
        screenRef.current === 'legal' ||
        screenRef.current === 'polytechnic' ||
        screenRef.current === 'department' ||
        screenRef.current === 'guides' ||
        screenRef.current === 'not_found'
      ) {
        setScreen('landing');
      }
    };
    window.addEventListener('popstate', syncRouteFromUrl);
    window.addEventListener('hashchange', syncRouteFromUrl);
    return () => {
      window.removeEventListener('popstate', syncRouteFromUrl);
      window.removeEventListener('hashchange', syncRouteFromUrl);
    };
  }, []);
  const [onlineCount, setOnlineCount] = useState<number>(1);
  const [campusPulse, setCampusPulse] = useState<CampusPulsePayload>({
    topDepartments: [],
    topInstitutes: [],
    totalActive: 1,
  });
  const [isSocketConnected, setIsSocketConnected] = useState<boolean>(false);

  // V2 Live Ephemeral Campus Vibe Ticker
  const [vibes, setVibes] = useState<CampusVibe[]>([]);
  const [vibeError, setVibeError] = useState<string | null>(null);
  const [vibeCooldownUntil, setVibeCooldownUntil] = useState<number | null>(
    null,
  );

  // Daily National Polytechnic Poll (BD Time UTC+6)
  const [dailyPoll, setDailyPoll] = useState<DailyPollSnapshot | null>(null);
  const [dailyPollError, setDailyPollError] = useState<string | null>(null);

  // 24-Hour Ephemeral Campus Confessions Wall
  const [confessions, setConfessions] = useState<CampusConfessionPublic[]>([]);
  const [confessionsDrawerOpen, setConfessionsDrawerOpen] = useState(false);
  const [confessionError, setConfessionError] = useState<string | null>(null);
  const [confessionSuccess, setConfessionSuccess] = useState<string | null>(
    null,
  );
  const [confessionCooldownUntil, setConfessionCooldownUntil] = useState<
    number | null
  >(null);

  // 4-Student "টং আড্ডা (Tong Adda)" Micro-Group Rooms
  const [tongTopicModalOpen, setTongTopicModalOpen] = useState(false);
  const [tongTopicCounts, setTongTopicCounts] =
    useState<TongTopicCountsSnapshot>({
      totalActive: 0,
      totalTables: 0,
      byTopic: {
        general: 0,
        cst_coding: 0,
        lab_core: 0,
        duet_career: 0,
        gaming_chill: 0,
      },
    });
  const [selectedTongTopic, setSelectedTongTopic] =
    useState<TongTopicId>('general');
  const [tongTable, setTongTable] = useState<TongTableSnapshot | null>(null);
  const [tongMessages, setTongMessages] = useState<TongChatMessage[]>([]);
  const [tongTypingSeats, setTongTypingSeats] = useState<TongSeatNumber[]>([]);
  const [tongError, setTongError] = useState<string | null>(null);
  const [tongSafetyWarning, setTongSafetyWarning] =
    useState<SafetyWarningPayload | null>(null);
  const [tongCooldownUntil, setTongCooldownUntil] = useState<number | null>(
    null,
  );
  const tongTableIdRef = useRef<string | null>(null);
  const tongTypingTimersRef = useRef<Map<TongSeatNumber, number>>(new Map());

  // V4 Prompt 7: Synced 25/5 Pomodoro Study Sprint & 60fps GPU Reaction Bursts
  const [pomodoroState, setPomodoroState] =
    useState<PomodoroClientState | null>(null);
  const [burstParticles, setBurstParticles] = useState<ReactionBurstParticle[]>(
    [],
  );
  const burstPruneTimersRef = useRef<Set<number>>(new Set());

  const clearAllBurstParticles = useCallback(() => {
    for (const timerId of burstPruneTimersRef.current) {
      window.clearTimeout(timerId);
    }
    burstPruneTimersRef.current.clear();
    setBurstParticles([]);
  }, []);

  const spawnBurstParticles = useCallback((emoji: ReactionBurstEmoji) => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const created = createReactionBurstParticles(
      emoji,
      BURST_PARTICLES_PER_TAP,
      Date.now(),
    );
    const createdIds = new Set(created.map((p) => p.id));
    setBurstParticles((prev) =>
      appendCappedParticles(prev, created, MAX_ACTIVE_BURST_PARTICLES),
    );
    const pruneId = window.setTimeout(() => {
      burstPruneTimersRef.current.delete(pruneId);
      setBurstParticles((prev) => prev.filter((p) => !createdIds.has(p.id)));
    }, BURST_PARTICLE_LIFETIME_MS + 450);
    burstPruneTimersRef.current.add(pruneId);
  }, []);

  useEffect(() => {
    return () => {
      clearAllBurstParticles();
    };
  }, [clearAllBurstParticles]);

  // Smart Campus Invite welcome banner & copy confirmation toast
  const [inviteWelcomeInstitute, setInviteWelcomeInstitute] = useState<
    string | null
  >(initialInvite.institute);
  const [campusInviteToast, setCampusInviteToast] = useState<string | null>(
    null,
  );

  const [preferences, setPreferences] = useState<MatchPreferences>(() => ({
    ...DEFAULT_PREFERENCES,
    institute: initialInvite.institute ?? DEFAULT_PREFERENCES.institute,
    chatMode: initialInvite.chatMode ?? DEFAULT_PREFERENCES.chatMode,
  }));
  const [agreedToRules, setAgreedToRules] = useState<boolean>(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileResetKey, setTurnstileResetKey] = useState<number>(0);
  const [queueError, setQueueError] = useState<string | null>(null);

  // Modals & Drawers
  const [rulesModalOpen, setRulesModalOpen] = useState<boolean>(false);
  const [rulesModalTab, setRulesModalTab] = useState<RulesTab>('rules');
  const [safetyHelpOpen, setSafetyHelpOpen] = useState<boolean>(false);
  const [transparencyModalOpen, setTransparencyModalOpen] =
    useState<boolean>(false);
  const [reportModalOpen, setReportModalOpen] = useState<boolean>(false);
  const [friendsDrawerOpen, setFriendsDrawerOpen] = useState<boolean>(false);
  const [savedChatsDrawerOpen, setSavedChatsDrawerOpen] =
    useState<boolean>(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState<boolean>(false);
  const [showdownOpen, setShowdownOpen] = useState<boolean>(false);
  const [nightOwlFmOpen, setNightOwlFmOpen] = useState<boolean>(false);
  const [wsLatencyMs, setWsLatencyMs] = useState<number | null>(null);
  const [highShieldMode, setHighShieldMode] = useState<boolean>(false);
  const matchInfoRef = useRef<MatchInfo | null>(null);
  const strangerDisconnectedRef = useRef<boolean>(false);
  const hasConnectedOnceRef = useRef<boolean>(false);

  // Anonymous identity, friends & saved chats (browser localStorage only)
  const [userToken, setUserToken] = useState<string>(loadOrCreateUserToken);
  const [friends, setFriends] = useState<FriendRecord[]>(loadFriends);
  const [friendOnlineMap, setFriendOnlineMap] = useState<
    Record<string, boolean>
  >({});
  const [savedChats, setSavedChats] = useState<SavedChatRecord[]>(loadSavedChats);
  const [remainingDailySaves, setRemainingDailySaves] = useState<number>(
    getRemainingDailySaves,
  );
  const [incomingInvite, setIncomingInvite] = useState<DirectChatInvite | null>(
    null,
  );
  const [invitePendingToken, setInvitePendingToken] = useState<string | null>(
    null,
  );
  const [inviteFeedback, setInviteFeedback] = useState<string | null>(null);

  // Active Chat Room state
  const [matchInfo, setMatchInfo] = useState<MatchInfo | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [e2eeSession, setE2eeSession] = useState<E2eeSessionView>({
    status: 'idle',
    fingerprint: null,
  });
  // On-device Smart Vibe Match tags (IndexedDB + BroadcastChannel) & ephemeral room chemistry preview
  const [vibeTags, setVibeTags] = useState<VibeTagId[]>([]);
  const vibeTagsRef = useRef<VibeTagId[]>([]);
  const [peerVibeTags, setPeerVibeTags] = useState<VibeTagId[] | null>(null);
  const [vibeMatchPreview, setVibeMatchPreview] = useState<VibeMatchPreview | null>(
    null,
  );
  const pendingEncryptedVibeRef = useRef<{
    roomId: string;
    envelope: EncryptedEnvelope;
  } | null>(null);
  const vibeSeqRef = useRef(0);
  const [messageCounts, setMessageCounts] = useState<MessageCounts>({
    you: 0,
    stranger: 0,
  });
  const [friendRequestState, setFriendRequestState] =
    useState<FriendRequestState>('idle');
  const [revealState, setRevealState] = useState<RevealRequestState>('idle');
  const [campusReveal, setCampusReveal] = useState<CampusRevealPayload | null>(
    null,
  );
  const [roomGame, setRoomGame] = useState<RoomGameClientView | null>(null);
  const [gameDrawerOpen, setGameDrawerOpen] = useState<boolean>(false);
  const [sketchStrokes, setSketchStrokes] = useState<SketchStroke[]>([]);
  const [sketchpadOpen, setSketchpadOpen] = useState<boolean>(false);
  const [schematicOpen, setSchematicOpen] = useState<boolean>(false);
  const [schematicElements, setSchematicElements] = useState<SchematicElement[]>([]);
  const schematicIncomingLimiterRef = useRef(new SchematicRateLimiter());
  const [remoteCursor, setRemoteCursor] = useState<{ x: number; y: number } | null>(null);
  const [chemistry, setChemistry] = useState<ChemistryState>(() =>
    computeChemistryState(0),
  );
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  const [strangerTyping, setStrangerTyping] = useState<boolean>(false);
  const [strangerDisconnected, setStrangerDisconnected] =
    useState<boolean>(false);
  const [disconnectNotice, setDisconnectNotice] = useState<string | null>(null);
  const [chatError, setChatError] = useState<string | null>(null);
  const [safetyWarning, setSafetyWarning] =
    useState<SafetyWarningPayload | null>(null);
  const [cooldownUntil, setCooldownUntil] = useState<number | null>(null);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(
    getInitialSoundEnabled,
  );
  const [hapticsEnabled, setHapticsEnabled] = useState<boolean>(
    loadHapticsPreference,
  );
  const [smartQuickReplies, setSmartQuickReplies] = useState<string[]>([]);
  const [matchNotifyEnabled, setMatchNotifyEnabled] = useState<boolean>(
    loadMatchNotifyPreference,
  );
  const [matchNotifyPermission, setMatchNotifyPermission] =
    useState<MatchNotificationPermission>(() => getMatchNotificationPermission());
  const matchNotifyEnabledRef = useRef<boolean>(matchNotifyEnabled);
  const [walkieState, setWalkieState] =
    useState<WalkieTalkieRoomState>(INITIAL_WALKIE_STATE);
  const [codepadOpen, setCodepadOpen] = useState<boolean>(false);
  const [codepadState, setCodepadState] =
    useState<CodepadState>(INITIAL_CODEPAD_STATE);
  const [codepadError, setCodepadError] = useState<string | null>(null);
  const [logicLabOpen, setLogicLabOpen] = useState<boolean>(false);
  const [logicLabState, setLogicLabState] =
    useState<LogicLabState>(INITIAL_LOGIC_LAB_STATE);

  const socketRef = useRef<Socket | null>(null);
  const codepadWsTimerRef = useRef<number | null>(null);
  const chatEngineRef = useRef<ChatEngineClient | null>(null);
  const quickReplySeqRef = useRef<number>(0);
  const chemistrySeqRef = useRef<number>(0);
  const soundEnabledRef = useRef<boolean>(soundEnabled);
  const hapticsEnabledRef = useRef<boolean>(hapticsEnabled);
  const screenRef = useRef<AppScreen>(screen);
  const preferencesRef = useRef<MatchPreferences>(preferences);
  const userTokenRef = useRef<string>(userToken);
  const friendsRef = useRef<FriendRecord[]>(friends);
  const turnstileTokenRef = useRef<string | null>(turnstileToken);
  const roomGameRef = useRef<RoomGameClientView | null>(roomGame);
  const sessionStartedAtRef = useRef<number>(Date.now());
  const [sessionStartedAt, setSessionStartedAt] = useState<number>(() => Date.now());
  const sessionGameWinsRef = useRef<number>(0);
  const peacefulChatAwardedRef = useRef<boolean>(false);
  const [addaPassport, setAddaPassport] = useState<AddaPassportData>(
    DEFAULT_ADDA_PASSPORT,
  );
  const addaPassportRef = useRef<AddaPassportData>(addaPassport);
  useEffect(() => {
    addaPassportRef.current = addaPassport;
  }, [addaPassport]);
  const messagesRef = useRef<ChatMessage[]>([]);
  const clientSafetyStrikesRef = useRef<number>(0);
  const handleRtcSignalRef = useRef<(raw: unknown) => void>(() => {});
  const teardownP2pRef = useRef<() => void>(() => {});
  const walkieStateRef = useRef<WalkieTalkieRoomState>(INITIAL_WALKIE_STATE);
  const voiceObjectUrlsRef = useRef<Set<string>>(new Set());
  const voiceAssemblerRef = useRef<VoiceChunkAssembler>(new VoiceChunkAssembler());
  const voiceRateTrackerRef = useRef<VoiceClipRateTracker>(new VoiceClipRateTracker());
  const handleIncomingVoiceChunkRef = useRef<
    (rawChunk: unknown, transport: 'p2p' | 'ws') => void
  >(() => {});
  const e2eeRef = useRef<{
    roomId: string | null;
    status: E2eeSessionView['status'];
    keyPair: CryptoKeyPair | null;
    ownPublicJwk: E2eePublicJwk | null;
    peerPublicJwk: E2eePublicJwk | null;
    aesKey: CryptoKey | null;
    pendingIncoming: ChatMessage[];
    pendingOutgoing: Array<{
      clientMessageId: string;
      text: string;
      replyToId?: string;
      replyText?: string;
      flaggedBlur?: boolean;
      blurReason?: string | null;
      triggered?: boolean;
    }>;
  }>({
    roomId: null,
    status: 'idle',
    keyPair: null,
    ownPublicJwk: null,
    peerPublicJwk: null,
    aesKey: null,
    pendingIncoming: [],
    pendingOutgoing: [],
  });

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
    try {
      window.localStorage.setItem(SOUND_STORAGE_KEY, String(soundEnabled));
    } catch {
      // Ignore storage write errors
    }
  }, [soundEnabled]);

  useEffect(() => {
    hapticsEnabledRef.current = hapticsEnabled;
    saveHapticsPreference(hapticsEnabled);
  }, [hapticsEnabled]);

  const handleToggleHaptics = useCallback(() => {
    setHapticsEnabled((prev) => {
      const next = !prev;
      if (next) {
        triggerHaptic('tap', true);
      }
      return next;
    });
  }, []);

  // Dedicated off-main-thread Web Worker lifecycle (strict worker.terminate() on unmount)
  useEffect(() => {
    if (isAdminRoute) return;
    const engine = new ChatEngineClient();
    chatEngineRef.current = engine;
    return () => {
      engine.dispose();
      if (chatEngineRef.current === engine) {
        chatEngineRef.current = null;
      }
    };
  }, [isAdminRoute]);

  // Keep mobile screen awake during active Pomodoro Focus Sprints, Study Mode, mini-games, or Tong Adda tables
  const shouldKeepAwake =
    !isAdminRoute &&
    ((screen === 'chat' &&
      !strangerDisconnected &&
      (pomodoroState?.phase === 'focus' ||
        matchInfo?.chatMode === 'study' ||
        roomGame !== null)) ||
      (screen === 'tong' && tongTable !== null));
  useWakeLock(shouldKeepAwake);

  // Off-main-thread Bangla/Banglish contextual quick-reply chips for active 1-on-1 chat
  useEffect(() => {
    if (screen !== 'chat' || !matchInfo || strangerDisconnected) {
      setSmartQuickReplies([]);
      return;
    }
    const engine = chatEngineRef.current;
    if (!engine) return;

    const seq = ++quickReplySeqRef.current;
    const sample = messages.slice(-8).map((m) => ({
      sender: m.sender,
      text: m.text,
      kind: m.kind === 'voice' ? 'text' : m.kind,
    }));

    void engine
      .suggestQuickReplies({
        messages: sample,
        lang,
        chatMode: matchInfo.chatMode ?? preferences.chatMode ?? 'adda',
        userDepartment: preferences.department,
      })
      .then((chips) => {
        if (quickReplySeqRef.current === seq) {
          setSmartQuickReplies(chips);
        }
      });
  }, [
    screen,
    matchInfo?.roomId,
    matchInfo?.chatMode,
    messages,
    lang,
    preferences.chatMode,
    preferences.department,
    strangerDisconnected,
  ]);

  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);

  useEffect(() => {
    preferencesRef.current = preferences;
    const timer = window.setTimeout(() => {
      socketRef.current?.emit('preferences:update', { preferences });
    }, 180);
    return () => window.clearTimeout(timer);
  }, [preferences]);

  useEffect(() => {
    userTokenRef.current = userToken;
  }, [userToken]);

  useEffect(() => {
    turnstileTokenRef.current = turnstileToken;
  }, [turnstileToken]);

  useEffect(() => {
    roomGameRef.current = roomGame;
  }, [roomGame]);

  useEffect(() => {
    matchNotifyEnabledRef.current = matchNotifyEnabled;
  }, [matchNotifyEnabled]);

  useEffect(() => {
    matchInfoRef.current = matchInfo;
  }, [matchInfo]);

  useEffect(() => {
    strangerDisconnectedRef.current = strangerDisconnected;
  }, [strangerDisconnected]);

  const closeAllOverlays = useCallback(() => {
    setCommandPaletteOpen(false);
    setShowdownOpen(false);
    setNightOwlFmOpen(false);
    setRulesModalOpen(false);
    setSafetyHelpOpen(false);
    setTransparencyModalOpen(false);
    setReportModalOpen(false);
    setFriendsDrawerOpen(false);
    setSavedChatsDrawerOpen(false);
    setConfessionsDrawerOpen(false);
    setTongTopicModalOpen(false);
  }, []);

  // Global Blueprint Command Palette shortcut (Ctrl+K / Cmd+K)
  useEffect(() => {
    if (isAdminRoute) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => {
          const next = !prev;
          if (next) {
            setShowdownOpen(false);
            setNightOwlFmOpen(false);
            setRulesModalOpen(false);
            setSafetyHelpOpen(false);
            setTransparencyModalOpen(false);
            setReportModalOpen(false);
            setFriendsDrawerOpen(false);
            setSavedChatsDrawerOpen(false);
            setConfessionsDrawerOpen(false);
            setTongTopicModalOpen(false);
          }
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isAdminRoute]);

  // Hydrate Friends, 24h Saved Chats & Local Adda Passport asynchronously from IndexedDB vault
  useEffect(() => {
    let active = true;
    void (async () => {
      const [vaultFriends, vaultChats, vaultRemaining, passportRes, vaultVibeTags] =
        await Promise.all([
          localVault.loadFriends(),
          localVault.loadSavedChats(),
          localVault.getRemainingDailySaves(),
          localVault.recordPassportVisit(),
          localVault.loadVibeTags(),
        ]);
      if (!active) return;
      if (vaultFriends.length > 0) {
        skipNextFriendsBroadcastRef.current = true;
        setFriends(vaultFriends);
      }
      setSavedChats(vaultChats);
      setRemainingDailySaves(vaultRemaining);
      setAddaPassport(passportRes.passport);
      if (passportRes.changed) {
        tabSyncRef.current?.broadcastPassportUpdated(passportRes.passport);
      }
      vibeTagsRef.current = vaultVibeTags;
      setVibeTags(vaultVibeTags);
    })();
    return () => {
      active = false;
    };
  }, []);

  // Multi-tab BroadcastChannel sync for theme, language, friends, saved chats & queue lock
  useEffect(() => {
    if (isAdminRoute) return;
    const sync = new TabSyncClient();
    tabSyncRef.current = sync;

    const unsubscribe = sync.subscribe((msg) => {
      if (msg.type === 'theme') {
        setTheme(msg.theme);
      } else if (msg.type === 'lang') {
        setLang(msg.lang);
      } else if (msg.type === 'friends_updated') {
        skipNextFriendsBroadcastRef.current = true;
        setFriends(msg.friends);
      } else if (msg.type === 'saved_chats_updated') {
        void Promise.all([
          localVault.loadSavedChats(),
          localVault.getRemainingDailySaves(),
        ]).then(([chats, remaining]) => {
          setSavedChats(chats);
          setRemainingDailySaves(remaining);
        });
      } else if (msg.type === 'passport_updated') {
        setAddaPassport(msg.passport);
      } else if (msg.type === 'vibe_tags_updated') {
        vibeTagsRef.current = msg.tags;
        setVibeTags(msg.tags);
      } else if (msg.type === 'queue_ping') {
        if (screenRef.current === 'matching' || screenRef.current === 'chat') {
          sync.broadcastQueueClaim(screenRef.current);
        }
      } else if (msg.type === 'queue_claim') {
        // Prevent duplicate open tabs from simultaneously occupying matchmaking queue slots
        if (
          (msg.phase === 'matching' || msg.phase === 'chat') &&
          screenRef.current === 'matching'
        ) {
          socketRef.current?.emit('queue:leave');
          setScreen('landing');
          setQueueError(
            langRef.current === 'bn'
              ? 'অন্য ট্যাবে ম্যাচমেকিং চালু হয়েছে — ডুপ্লিকেট কিউ এড়াতে এই ট্যাবটি থামানো হয়েছে।'
              : 'Matchmaking is active in another open tab — paused here to avoid duplicate queue slots.',
          );
        }
      }
    });

    const handlePageHide = () => {
      if (screenRef.current === 'matching' || screenRef.current === 'chat') {
        sync.broadcastQueueClaim('idle');
      }
    };
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      if (screenRef.current === 'matching' || screenRef.current === 'chat') {
        sync.broadcastQueueClaim('idle');
      }
      unsubscribe();
      sync.dispose();
      tabSyncRef.current = null;
    };
  }, [isAdminRoute, setLang, setTheme]);

  // Keep other tabs informed when this tab transitions between matching / chat / idle
  useEffect(() => {
    const phase =
      screen === 'matching' ? 'matching' : screen === 'chat' ? 'chat' : 'idle';
    tabSyncRef.current?.broadcastQueueClaim(phase);
  }, [screen]);

  useEffect(() => {
    friendsRef.current = friends;
    void localVault.saveFriends(friends);
    if (skipNextFriendsBroadcastRef.current) {
      skipNextFriendsBroadcastRef.current = false;
    } else {
      tabSyncRef.current?.broadcastFriendsUpdated(friends);
    }
    socketRef.current?.emit('friends:watch', {
      friendTokens: friends.map((f) => f.token),
    });
  }, [friends]);

  // Periodically refresh auto-expiring saved chats asynchronously from IndexedDB vault when opening drawer
  useEffect(() => {
    if (!savedChatsDrawerOpen) return;
    let active = true;
    void Promise.all([
      localVault.loadSavedChats(),
      localVault.getRemainingDailySaves(),
    ]).then(([chats, remaining]) => {
      if (!active) return;
      setSavedChats(chats);
      setRemainingDailySaves(remaining);
    });
    return () => {
      active = false;
    };
  }, [savedChatsDrawerOpen]);

  // Auto-dismiss transient action feedback after 5 seconds
  useEffect(() => {
    if (!actionFeedback) return;
    const timer = window.setTimeout(() => setActionFeedback(null), 5000);
    return () => window.clearTimeout(timer);
  }, [actionFeedback]);

  const openRules = useCallback((tab: RulesTab = 'rules') => {
    setRulesModalTab(tab);
    setRulesModalOpen(true);
  }, []);

  const revokeAllVoiceClips = useCallback(() => {
    for (const url of voiceObjectUrlsRef.current) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore already-revoked object URLs
      }
    }
    voiceObjectUrlsRef.current.clear();
    voiceAssemblerRef.current.clear();
    voiceRateTrackerRef.current.reset();
    walkieStateRef.current = INITIAL_WALKIE_STATE;
    setWalkieState(INITIAL_WALKIE_STATE);
  }, []);

  useEffect(() => {
    return () => {
      revokeAllVoiceClips();
    };
  }, [revokeAllVoiceClips]);

  const wipeE2eeSession = useCallback(() => {
    e2eeRef.current = {
      roomId: null,
      status: 'idle',
      keyPair: null,
      ownPublicJwk: null,
      peerPublicJwk: null,
      aesKey: null,
      pendingIncoming: [],
      pendingOutgoing: [],
    };
    setE2eeSession({ status: 'idle', fingerprint: null });
    pendingEncryptedVibeRef.current = null;
    vibeSeqRef.current += 1;
    setPeerVibeTags(null);
    setVibeMatchPreview(null);
    revokeAllVoiceClips();
  }, [revokeAllVoiceClips]);

  const handleChangeVibeTags = useCallback((nextTags: VibeTagId[]) => {
    const clean = sanitizeVibeTags(nextTags);
    vibeTagsRef.current = clean;
    setVibeTags(clean);
    void localVault.saveVibeTags(clean);
    tabSyncRef.current?.broadcastVibeTagsUpdated(clean);
  }, []);

  // Compute on-device Vibe Match Cosine Similarity off the main thread in the Web Worker
  useEffect(() => {
    if (peerVibeTags === null) {
      setVibeMatchPreview(null);
      return;
    }
    const seq = ++vibeSeqRef.current;
    const req = {
      ownTags: vibeTags,
      peerTags: peerVibeTags,
      lang,
    };
    const engine = chatEngineRef.current;
    if (engine) {
      void engine.computeVibeMatch(req).then((preview) => {
        if (vibeSeqRef.current === seq) {
          setVibeMatchPreview(preview);
        }
      });
    } else {
      setVibeMatchPreview(computeVibeMatchPreview(req));
    }
  }, [peerVibeTags, vibeTags, lang]);

  const deliverIncomingChatMessage = useCallback(async (incoming: ChatMessage) => {
    // Pass non-encrypted or outgoing server acks straight through reconciliation
    if (!incoming.encrypted || incoming.sender !== 'stranger') {
      setMessages((prev) => reconcileIncomingMessage(prev, incoming));
      if (incoming.kind === 'stamp') {
        if (incoming.sender === 'stranger') setStrangerTyping(false);
        playStampSound(soundEnabledRef.current);
      } else if (
        incoming.sender === 'stranger' ||
        incoming.kind === 'icebreaker'
      ) {
        if (incoming.sender === 'stranger') setStrangerTyping(false);
        playMessageSound(soundEnabledRef.current);
      }
      return;
    }

    const session = e2eeRef.current;
    const roomId = session.roomId;
    if (!roomId) return;

    // Buffer briefly if encrypted frame arrives milliseconds before key derivation completes
    if (!session.aesKey) {
      if (session.status === 'negotiating' && session.pendingIncoming.length < 30) {
        session.pendingIncoming.push(incoming);
      }
      return;
    }

    if (
      !isValidEncryptedEnvelope({
        ciphertext: incoming.ciphertext,
        iv: incoming.iv,
      })
    ) {
      return;
    }

    const decrypted = await decryptMessageEnvelope(
      session.aesKey,
      {
        ciphertext: incoming.ciphertext as string,
        iv: incoming.iv as string,
      },
      roomId,
    );

    // Ensure session has not been wiped or switched during async decryption
    if (e2eeRef.current.roomId !== roomId) return;

    const resolvedMessage: ChatMessage = decrypted.ok
      ? {
          ...incoming,
          text: decrypted.payload.text,
          ciphertext: undefined,
          iv: undefined,
          replyTo: incoming.replyTo
            ? {
                ...incoming.replyTo,
                text: decrypted.payload.replyText ?? incoming.replyTo.text,
              }
            : undefined,
          flaggedBlur: decrypted.payload.flaggedBlur ?? incoming.flaggedBlur,
          blurReason: decrypted.payload.blurReason ?? incoming.blurReason,
        }
      : {
          ...incoming,
          text: '🔒 Unable to decrypt message (session key mismatch).',
          ciphertext: undefined,
          iv: undefined,
        };

    setMessages((prev) => reconcileIncomingMessage(prev, resolvedMessage));
    setStrangerTyping(false);
    playMessageSound(soundEnabledRef.current);
  }, []);

  const flushPendingOutgoingE2ee = useCallback(
    async (roomId: string, mode: 'active' | 'fallback') => {
      const session = e2eeRef.current;
      if (session.roomId !== roomId || session.pendingOutgoing.length === 0) {
        return;
      }
      const queued = session.pendingOutgoing.splice(0);
      for (const item of queued) {
        if (e2eeRef.current.roomId !== roomId) return;
        if (mode === 'active' && session.aesKey) {
          try {
            const envelope = await encryptMessageEnvelope(
              session.aesKey,
              {
                text: item.text,
                replyText: item.replyText,
                flaggedBlur: item.flaggedBlur,
                blurReason: item.blurReason,
              },
              roomId,
            );
            if (e2eeRef.current.roomId !== roomId) return;
            socketRef.current?.emit('chat:message', {
              clientMessageId: item.clientMessageId,
              encrypted: true,
              ciphertext: envelope.ciphertext,
              iv: envelope.iv,
              replyToId: item.replyToId,
              safetyMeta:
                item.triggered || item.flaggedBlur
                  ? {
                      triggered: Boolean(item.triggered),
                      flaggedBlur: Boolean(item.flaggedBlur),
                    }
                  : undefined,
            });
          } catch {
            // Fall back to plaintext only if encryption unexpectedly throws
            socketRef.current?.emit('chat:message', {
              clientMessageId: item.clientMessageId,
              text: item.text,
              replyToId: item.replyToId,
            });
          }
        } else {
          socketRef.current?.emit('chat:message', {
            clientMessageId: item.clientMessageId,
            text: item.text,
            replyToId: item.replyToId,
          });
        }
      }
    },
    [],
  );

  const finalizeE2eeKeyAgreement = useCallback(
    async (roomId: string) => {
      const session = e2eeRef.current;
      if (
        session.roomId !== roomId ||
        !session.keyPair ||
        !session.ownPublicJwk ||
        !session.peerPublicJwk ||
        session.aesKey
      ) {
        return;
      }

      try {
        const [aesKey, fingerprint] = await Promise.all([
          deriveSharedAesKey(
            session.keyPair.privateKey,
            session.peerPublicJwk,
            roomId,
          ),
          computeSessionFingerprint(
            session.ownPublicJwk,
            session.peerPublicJwk,
            roomId,
          ),
        ]);

        // Discard derived key immediately if user left or matched a new room
        if (e2eeRef.current.roomId !== roomId) return;

        session.aesKey = aesKey;
        session.status = 'active';
        setE2eeSession({
          status: 'active',
          fingerprint,
          fallbackReason: null,
        });

        await flushPendingOutgoingE2ee(roomId, 'active');

        // Exchange strictly allowlisted Vibe Match tags exclusively over the verified E2EE channel
        try {
          const encryptedVibe = await encryptVibeTagsEnvelope(
            aesKey,
            vibeTagsRef.current,
            roomId,
          );
          if (e2eeRef.current.roomId === roomId) {
            socketRef.current?.emit('chat:e2ee_vibe', {
              roomId,
              ciphertext: encryptedVibe.ciphertext,
              iv: encryptedVibe.iv,
            });
          }
        } catch {
          // Non-fatal: chat remains fully functional with neutral icebreakers
        }

        // Decrypt any peer encrypted vibe envelope that arrived while key agreement was finishing
        const bufferedVibe = pendingEncryptedVibeRef.current;
        if (bufferedVibe && bufferedVibe.roomId === roomId) {
          pendingEncryptedVibeRef.current = null;
          const decryptedVibe = await decryptVibeTagsEnvelope(
            aesKey,
            bufferedVibe.envelope,
            roomId,
          );
          if (e2eeRef.current.roomId === roomId) {
            setPeerVibeTags(decryptedVibe.ok ? decryptedVibe.tags : []);
          }
        }

        const bufferedIncoming = session.pendingIncoming.splice(0);
        for (const msg of bufferedIncoming) {
          await deliverIncomingChatMessage(msg);
        }
      } catch {
        if (e2eeRef.current.roomId !== roomId) return;
        session.status = 'fallback';
        session.aesKey = null;
        setE2eeSession({
          status: 'fallback',
          fingerprint: null,
          fallbackReason: 'Key agreement failed — using standard encrypted transport.',
        });
        setPeerVibeTags([]);
        await flushPendingOutgoingE2ee(roomId, 'fallback');
      }
    },
    [deliverIncomingChatMessage, flushPendingOutgoingE2ee],
  );

  const startE2eeHandshake = useCallback(
    async (roomId: string) => {
      wipeE2eeSession();
      e2eeRef.current.roomId = roomId;

      if (!isWebCryptoE2eeSupported()) {
        e2eeRef.current.status = 'fallback';
        setE2eeSession({
          status: 'fallback',
          fingerprint: null,
          fallbackReason:
            'Your browser does not support Web Crypto subtle API — using standard TLS.',
        });
        setPeerVibeTags([]);
        socketRef.current?.emit('chat:e2ee_pubkey', {
          roomId,
          unsupported: true,
        });
        return;
      }

      e2eeRef.current.status = 'negotiating';
      setE2eeSession({ status: 'negotiating', fingerprint: null });

      try {
        const { keyPair, publicJwk } = await generateEphemeralKeyPair();
        if (e2eeRef.current.roomId !== roomId) return;

        e2eeRef.current.keyPair = keyPair;
        e2eeRef.current.ownPublicJwk = publicJwk;
        socketRef.current?.emit('chat:e2ee_pubkey', {
          roomId,
          publicKey: publicJwk,
        });

        if (e2eeRef.current.peerPublicJwk) {
          await finalizeE2eeKeyAgreement(roomId);
        }
      } catch {
        if (e2eeRef.current.roomId !== roomId) return;
        e2eeRef.current.status = 'fallback';
        setE2eeSession({
          status: 'fallback',
          fingerprint: null,
          fallbackReason:
            'Could not initialize Web Crypto keypair — using standard TLS.',
        });
        setPeerVibeTags([]);
        socketRef.current?.emit('chat:e2ee_pubkey', {
          roomId,
          unsupported: true,
        });
        await flushPendingOutgoingE2ee(roomId, 'fallback');
      }
    },
    [finalizeE2eeKeyAgreement, flushPendingOutgoingE2ee, wipeE2eeSession],
  );

  const clearRoomEphemeralLabsAndTimers = useCallback(() => {
    setRoomGame(null);
    setGameDrawerOpen(false);
    setPomodoroState(null);
    clearAllBurstParticles();
    setSketchStrokes([]);
    setSketchpadOpen(false);
    setSchematicOpen(false);
    setSchematicElements([]);
    schematicIncomingLimiterRef.current.clearAll();
    if (codepadWsTimerRef.current !== null) {
      window.clearTimeout(codepadWsTimerRef.current);
      codepadWsTimerRef.current = null;
    }
    setCodepadOpen(false);
    setCodepadState(INITIAL_CODEPAD_STATE);
    setCodepadError(null);
    setLogicLabOpen(false);
    setLogicLabState(INITIAL_LOGIC_LAB_STATE);
  }, [clearAllBurstParticles]);

  const resetActiveRoomState = useCallback(
    (nextMatchInfo: MatchInfo | null) => {
      wipeE2eeSession();
      teardownP2pRef.current();
      clientSafetyStrikesRef.current = 0;
      const now = Date.now();
      sessionStartedAtRef.current = now;
      setSessionStartedAt(now);
      sessionGameWinsRef.current = 0;
      peacefulChatAwardedRef.current = false;
      setMatchInfo(nextMatchInfo);
      setMessages([]);
      setMessageCounts({ you: 0, stranger: 0 });
      setFriendRequestState('idle');
      setRevealState('idle');
      setCampusReveal(null);
      clearRoomEphemeralLabsAndTimers();
      setChemistry(computeChemistryState(0));
      setSmartQuickReplies([]);
      setActionFeedback(null);
      setStrangerTyping(false);
      setStrangerDisconnected(false);
      setDisconnectNotice(null);
      setChatError(null);
      setSafetyWarning(null);
      setReportModalOpen(false);
    },
    [clearRoomEphemeralLabsAndTimers, wipeE2eeSession],
  );

  useEffect(() => {
    if (isAdminRoute) return;
    const socket = io({
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 800,
    });
    socketRef.current = socket;

    const measureEnginePing = () => {
      if (!socket.connected) return;
      if (typeof document !== 'undefined' && document.hidden) return;
      const startedAt = performance.now();
      socket.emit(
        'engine:ping',
        (res?: { ok?: boolean; highShieldMode?: boolean }) => {
          const rtt = Math.max(1, Math.round(performance.now() - startedAt));
          setWsLatencyMs(rtt);
          if (typeof res?.highShieldMode === 'boolean') {
            setHighShieldMode(res.highShieldMode);
          }
        },
      );
    };

    const enginePingTimer = window.setInterval(measureEnginePing, 15_000);

    socket.on('connect', () => {
      const isReconnect = hasConnectedOnceRef.current;
      hasConnectedOnceRef.current = true;
      setIsSocketConnected(true);
      measureEnginePing();
      socket.emit('stats:request');
      socket.emit('preferences:update', {
        preferences: preferencesRef.current,
      });
      socket.emit('identity:register', {
        token: userTokenRef.current,
        friendTokens: friendsRef.current.map((f) => f.token),
      });
      if (
        isReconnect &&
        screenRef.current === 'chat' &&
        matchInfoRef.current &&
        !strangerDisconnectedRef.current
      ) {
        // Server tore down the previous socket's room during disconnect; surface clean reconnect state
        wipeE2eeSession();
        teardownP2pRef.current();
        clearRoomEphemeralLabsAndTimers();
        strangerDisconnectedRef.current = true;
        setStrangerDisconnected(true);
        setStrangerTyping(false);
        setDisconnectNotice(
          langRef.current === 'bn'
            ? 'নেটওয়ার্ক পুনঃসংযোগ হওয়ায় আগের রুমটি শেষ হয়েছে। নতুন আড্ডা শুরু করুন।'
            : 'Your connection refreshed and closed the previous room. Start a new chat right away.',
        );
      } else if (screenRef.current === 'matching') {
        socket.emit('queue:join', {
          preferences: preferencesRef.current,
          turnstileToken: turnstileTokenRef.current ?? undefined,
        });
      }
    });

    socket.on('disconnect', () => {
      setIsSocketConnected(false);
      setWsLatencyMs(null);
    });

    socket.on('connect_error', (err: Error) => {
      setIsSocketConnected(false);
      if (err?.message && /access suspended|banned/i.test(err.message)) {
        setScreen('landing');
        setQueueError(err.message);
      }
    });

    socket.on('stats:online', (payload: { onlineCount?: number }) => {
      if (typeof payload?.onlineCount === 'number') {
        setOnlineCount(Math.max(1, payload.onlineCount));
      }
    });

    socket.on('stats:campus_pulse', (payload: CampusPulsePayload) => {
      if (payload && Array.isArray(payload.topDepartments)) {
        setCampusPulse({
          topDepartments: payload.topDepartments,
          topInstitutes: Array.isArray(payload.topInstitutes)
            ? payload.topInstitutes
            : [],
          totalActive: Math.max(1, payload.totalActive ?? 1),
          safetyStats: payload.safetyStats,
          championship: payload.championship,
          recentActivity: Array.isArray(payload.recentActivity)
            ? payload.recentActivity
            : undefined,
          divisionPulse: Array.isArray(payload.divisionPulse)
            ? payload.divisionPulse
            : undefined,
          showdown: payload.showdown,
        });
      }
    });

    socket.on('friends:online_status', (statuses: Record<string, boolean>) => {
      if (!statuses || typeof statuses !== 'object') return;
      setFriendOnlineMap((prev) => ({ ...prev, ...statuses }));
    });

    socket.on('vibes:list', (incomingVibes: CampusVibe[]) => {
      if (Array.isArray(incomingVibes)) {
        setVibes(incomingVibes);
      }
    });

    socket.on(
      'vibes:posted',
      (payload: { vibe?: CampusVibe; cooldownMs?: number }) => {
        setVibeError(null);
        const ms =
          typeof payload?.cooldownMs === 'number'
            ? payload.cooldownMs
            : 3 * 60 * 1000;
        setVibeCooldownUntil(Date.now() + ms);
      },
    );

    socket.on(
      'vibes:error',
      (payload: { message?: string; cooldownRemainingMs?: number }) => {
        if (payload?.message) setVibeError(payload.message);
        if (typeof payload?.cooldownRemainingMs === 'number') {
          setVibeCooldownUntil(Date.now() + payload.cooldownRemainingMs);
        }
      },
    );

    socket.on('poll:state', (snapshot: DailyPollSnapshot) => {
      if (!snapshot || !Array.isArray(snapshot.options)) return;
      setDailyPoll((prev) => mergePollWithLocalVote(snapshot, prev));
    });

    socket.on('poll:update', (update: DailyPollPublicUpdate) => {
      if (!update || !Array.isArray(update.options)) return;
      setDailyPoll((prev) => mergePollWithLocalVote(update, prev));
    });

    socket.on('poll:error', (payload: { message?: string }) => {
      if (payload?.message) setDailyPollError(payload.message);
    });

    socket.on('confessions:list', (list: CampusConfessionPublic[]) => {
      if (Array.isArray(list)) {
        setConfessions(list);
      }
    });

    socket.on(
      'confessions:posted',
      (payload: {
        confession?: CampusConfessionPublic;
        cooldownMs?: number;
      }) => {
        setConfessionError(null);
        setConfessionSuccess(getUiStrings(langRef.current).confessionsPostSuccess);
        if (typeof payload?.cooldownMs === 'number' && payload.cooldownMs > 0) {
          setConfessionCooldownUntil(Date.now() + payload.cooldownMs);
        }
      },
    );

    socket.on(
      'confessions:error',
      (payload: {
        message?: string;
        cooldownRemainingMs?: number;
        requiresTurnstile?: boolean;
      }) => {
        setConfessionSuccess(null);
        if (payload?.message) setConfessionError(payload.message);
        if (payload?.requiresTurnstile) {
          setTurnstileToken(null);
          setTurnstileResetKey((prev) => prev + 1);
        }
        if (
          typeof payload?.cooldownRemainingMs === 'number' &&
          payload.cooldownRemainingMs > 0
        ) {
          setConfessionCooldownUntil(Date.now() + payload.cooldownRemainingMs);
        }
      },
    );

    socket.on(
      'confessions:reported',
      (payload: { autoHidden?: boolean }) => {
        if (payload?.autoHidden) {
          setConfessionSuccess(
            getUiStrings(langRef.current).confessionsAutoHiddenNotice,
          );
        }
      },
    );

    // 4-Seat Tong Adda Micro-Group Room events
    socket.on('tong:stats', (counts: TongTopicCountsSnapshot) => {
      if (counts && counts.byTopic) {
        setTongTopicCounts(counts);
      }
    });

    socket.on('tong:state', (snapshot: TongTableSnapshot) => {
      if (!snapshot || !snapshot.tableId) return;
      const isNewTable = tongTableIdRef.current !== snapshot.tableId;
      tongTableIdRef.current = snapshot.tableId;
      setTongTable(snapshot);
      if (isNewTable) {
        setTongMessages([]);
        setTongTypingSeats([]);
        for (const timerId of tongTypingTimersRef.current.values()) {
          window.clearTimeout(timerId);
        }
        tongTypingTimersRef.current.clear();
        setTongError(null);
        setTongSafetyWarning(null);
        setTongCooldownUntil(null);
        playMatchSound(soundEnabledRef.current);
      }
      setTongTopicModalOpen(false);
      setFriendsDrawerOpen(false);
      setSavedChatsDrawerOpen(false);
      setConfessionsDrawerOpen(false);
      if (screenRef.current !== 'tong') {
        runViewTransition(() => setScreen('tong'));
      } else {
        setScreen('tong');
      }
    });

    socket.on('tong:message', (incoming: TongChatMessage) => {
      if (!incoming || !incoming.id) return;
      setTongMessages((prev) => {
        if (prev.some((m) => m.id === incoming.id)) return prev;
        const next = [...prev, incoming];
        return next.length > 160 ? next.slice(next.length - 160) : next;
      });
      if (incoming.seat !== 0) {
        const senderSeat = incoming.seat;
        const existingTimer = tongTypingTimersRef.current.get(senderSeat);
        if (existingTimer) {
          window.clearTimeout(existingTimer);
          tongTypingTimersRef.current.delete(senderSeat);
        }
        setTongTypingSeats((prev) =>
          prev.filter((seat) => seat !== senderSeat),
        );
      }
      if (!incoming.isYou && !incoming.isSystem && incoming.seat !== 0) {
        playMessageSound(soundEnabledRef.current);
      }
    });

    socket.on(
      'tong:typing',
      (payload: { seat?: TongSeatNumber; isTyping?: boolean }) => {
        const seat = payload?.seat;
        if (seat !== 1 && seat !== 2 && seat !== 3 && seat !== 4) return;
        const existingTimer = tongTypingTimersRef.current.get(seat);
        if (existingTimer) {
          window.clearTimeout(existingTimer);
          tongTypingTimersRef.current.delete(seat);
        }
        if (payload?.isTyping) {
          setTongTypingSeats((prev) =>
            prev.includes(seat) ? prev : [...prev, seat],
          );
          const timeoutId = window.setTimeout(() => {
            tongTypingTimersRef.current.delete(seat);
            setTongTypingSeats((prev) => prev.filter((item) => item !== seat));
          }, 3500);
          tongTypingTimersRef.current.set(seat, timeoutId);
        } else {
          setTongTypingSeats((prev) => prev.filter((item) => item !== seat));
        }
      },
    );

    socket.on(
      'tong:error',
      (payload: { message?: string; requiresTurnstile?: boolean }) => {
        if (payload?.message) setTongError(payload.message);
        if (payload?.requiresTurnstile) {
          setTurnstileToken(null);
          setTurnstileResetKey((prev) => prev + 1);
        }
      },
    );

    socket.on('tong:safety_warning', (warning: SafetyWarningPayload) => {
      if (!warning || !warning.message) return;
      setTongSafetyWarning(warning);
      if (warning.cooldownUntil && warning.cooldownUntil > Date.now()) {
        setTongCooldownUntil(warning.cooldownUntil);
      }
    });

    socket.on(
      'tong:kicked',
      (payload: { message?: string; cooldownMs?: number }) => {
        tongTableIdRef.current = null;
        setTongTable(null);
        setTongMessages([]);
        setTongTypingSeats([]);
        for (const timerId of tongTypingTimersRef.current.values()) {
          window.clearTimeout(timerId);
        }
        tongTypingTimersRef.current.clear();
        setScreen('landing');
        setTongError(
          payload?.message ??
            (langRef.current === 'bn'
              ? 'টেবিলমেটদের ভোটে আপনাকে সরানো হয়েছে (৫ মিনিট কুলডাউন)।'
              : 'You were vote-kicked from this table (5-minute cooldown).'),
        );
        setTongTopicModalOpen(true);
        playLeaveSound(soundEnabledRef.current);
      },
    );

    socket.on('chat:matched', (info: MatchInfo) => {
      const decision = evaluateChatMatchedEvent({
        currentScreen: screenRef.current,
        activeRoomId: matchInfoRef.current?.roomId ?? null,
        incomingRoomId: info?.roomId ?? '',
        isDirectChat: info?.isDirectChat,
      });
      if (decision === 'ignore_duplicate') return;
      if (decision === 'reject_stale') {
        socket.emit('chat:leave');
        return;
      }

      matchInfoRef.current = info;
      strangerDisconnectedRef.current = false;
      screenRef.current = 'chat';
      resetActiveRoomState(info);
      setCommandPaletteOpen(false);
      setFriendsDrawerOpen(false);
      setSavedChatsDrawerOpen(false);
      setConfessionsDrawerOpen(false);
      setTongTopicModalOpen(false);
      setIncomingInvite(null);
      setInvitePendingToken(null);
      setInviteFeedback(null);
      runViewTransition(() => setScreen('chat'));
      playMatchSound(soundEnabledRef.current);
      triggerHaptic('match', hapticsEnabledRef.current);
      fireBackgroundMatchNotification({
        enabled: matchNotifyEnabledRef.current,
        lang: langRef.current,
        partnerLabel:
          info.matchedDepartment ||
          info.strangerDepartment ||
          info.matchedInstitute ||
          null,
      });
      void startE2eeHandshake(info.roomId);
    });

    socket.on(
      'chat:e2ee_pubkey',
      (payload: {
        roomId?: string;
        publicKey?: unknown;
        unsupported?: boolean;
      }) => {
        const session = e2eeRef.current;
        if (!session.roomId || payload?.roomId !== session.roomId) return;

        if (payload.unsupported === true) {
          session.status = 'fallback';
          session.aesKey = null;
          setE2eeSession({
            status: 'fallback',
            fingerprint: null,
            fallbackReason:
              "Peer's browser lacks Web Crypto API — using standard TLS.",
          });
          setPeerVibeTags([]);
          void flushPendingOutgoingE2ee(session.roomId, 'fallback');
          return;
        }

        if (!isValidEcdhPublicJwk(payload.publicKey)) return;
        session.peerPublicJwk = {
          kty: 'EC',
          crv: 'P-256',
          x: payload.publicKey.x,
          y: payload.publicKey.y,
        };
        if (session.keyPair) {
          void finalizeE2eeKeyAgreement(session.roomId);
        }
      },
    );

    socket.on(
      'chat:e2ee_vibe',
      (payload: { roomId?: string; ciphertext?: unknown; iv?: unknown }) => {
        const session = e2eeRef.current;
        const activeRoomId = session.roomId;
        if (!activeRoomId || payload?.roomId !== activeRoomId) return;
        if (
          !isValidEncryptedEnvelope(payload) ||
          payload.ciphertext.length > VIBE_MAX_CIPHERTEXT_B64_LEN
        ) {
          return;
        }
        const envelope: EncryptedEnvelope = {
          ciphertext: payload.ciphertext,
          iv: payload.iv,
        };

        if (session.status === 'active' && session.aesKey) {
          void decryptVibeTagsEnvelope(
            session.aesKey,
            envelope,
            activeRoomId,
          ).then((res) => {
            if (e2eeRef.current.roomId !== activeRoomId) return;
            setPeerVibeTags(res.ok ? res.tags : []);
          });
        } else if (session.status === 'negotiating') {
          pendingEncryptedVibeRef.current = { roomId: activeRoomId, envelope };
        }
      },
    );

    socket.on('chat:message', (incoming: ChatMessage) => {
      void deliverIncomingChatMessage(incoming);
    });

    socket.on('message_seen', (payload: { upToMessageId?: string }) => {
      if (typeof payload?.upToMessageId === 'string') {
        setMessages((prev) =>
          markMessagesSeenUpTo(prev, payload.upToMessageId as string),
        );
      }
    });

    socket.on('chat:chemistry', (state: ChemistryState) => {
      if (state && typeof state.points === 'number') {
        const engine = chatEngineRef.current;
        if (engine) {
          const seq = ++chemistrySeqRef.current;
          void engine.computeChemistry({ points: state.points }).then((computed) => {
            if (chemistrySeqRef.current === seq) {
              setChemistry(computed);
            }
          });
        } else {
          setChemistry(state);
        }
      }
    });

    socket.on('rtc:signal', (payload: unknown) => {
      handleRtcSignalRef.current(payload);
    });

    socket.on('voice:state', (state: WalkieTalkieRoomState) => {
      if (
        state &&
        typeof state.youEnabled === 'boolean' &&
        typeof state.peerEnabled === 'boolean' &&
        typeof state.active === 'boolean'
      ) {
        walkieStateRef.current = state;
        setWalkieState(state);
        if (!state.active) {
          voiceAssemblerRef.current.clear();
        }
      }
    });

    socket.on('voice:clip_chunk', (chunk: unknown) => {
      handleIncomingVoiceChunkRef.current(chunk, 'ws');
    });

    socket.on('voice:error', (payload: { message?: string }) => {
      if (payload?.message) {
        setChatError(payload.message);
      }
    });

    socket.on('sketch:stroke', (stroke: SketchStroke) => {
      if (!stroke || !Array.isArray(stroke.points)) return;
      setSketchStrokes((prev) => {
        if (prev.some((s) => s.id === stroke.id)) return prev;
        const next = [...prev, stroke];
        return next.length > MAX_ROOM_STROKES
          ? next.slice(next.length - MAX_ROOM_STROKES)
          : next;
      });
      if (roomGameRef.current?.type !== 'pictionary') {
        setSketchpadOpen(true);
      }
      setGameDrawerOpen(true);
    });

    socket.on('sketch:cleared', () => {
      setSketchStrokes([]);
      setRemoteCursor(null);
    });

    socket.on(
      'schematic:delta',
      (payload: {
        roomId?: string;
        encrypted?: boolean;
        ciphertext?: unknown;
        iv?: unknown;
        packet?: unknown;
      }) => {
        const session = e2eeRef.current;
        const activeRoomId = session.roomId;
        if (!activeRoomId || payload?.roomId !== activeRoomId) return;
        if (!schematicIncomingLimiterRef.current.allow('ws')) return;

        if (payload.encrypted === true) {
          if (
            !session.aesKey ||
            !isValidEncryptedEnvelope(payload) ||
            payload.ciphertext.length > SCHEMATIC_MAX_CIPHERTEXT_B64_LEN
          ) {
            return;
          }
          void decryptSchematicDeltaEnvelope(
            session.aesKey,
            { ciphertext: payload.ciphertext, iv: payload.iv },
            activeRoomId,
          ).then((res) => {
            if (!res.ok || e2eeRef.current.roomId !== activeRoomId) return;
            setSchematicElements((prev) => applySchematicDelta(prev, res.packet));
            setSchematicOpen(true);
          });
          return;
        }

        const validated = validateSchematicDeltaPacket(payload.packet);
        if (!validated) return;
        setSchematicElements((prev) => applySchematicDelta(prev, validated));
        setSchematicOpen(true);
      },
    );

    socket.on('codepad:opened', () => {
      setSketchpadOpen(false);
      setLogicLabOpen(false);
      setCodepadOpen(true);
      setGameDrawerOpen(true);
    });

    socket.on('codepad:sync', (raw: unknown) => {
      const validated = validateCodepadPayload(raw);
      if (!validated) return;
      setCodepadState(validated);
      setCodepadError(null);
      setSketchpadOpen(false);
      setLogicLabOpen(false);
      setCodepadOpen(true);
      setGameDrawerOpen(true);
    });

    socket.on('codepad:error', (payload: { message?: string }) => {
      if (payload?.message) {
        setCodepadError(payload.message);
      }
    });

    socket.on('logic:opened', () => {
      setSketchpadOpen(false);
      setCodepadOpen(false);
      setLogicLabOpen(true);
      setGameDrawerOpen(true);
    });

    socket.on('logic:sync', (raw: unknown) => {
      const validated = validateLogicLabPayload(raw);
      if (!validated) return;
      setLogicLabState(validated);
      setSketchpadOpen(false);
      setCodepadOpen(false);
      setLogicLabOpen(true);
      setGameDrawerOpen(true);
    });

    socket.on('chat:counts', (counts: MessageCounts) => {
      if (
        counts &&
        typeof counts.you === 'number' &&
        typeof counts.stranger === 'number'
      ) {
        setMessageCounts(counts);
      }
    });

    socket.on('chat:typing', (payload: { isTyping?: boolean }) => {
      setStrangerTyping(Boolean(payload?.isTyping));
    });

    socket.on(
      'chat:reaction',
      (payload: { messageId: string; reactions: MessageReactions }) => {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === payload.messageId
              ? { ...m, reactions: payload.reactions }
              : m,
          ),
        );
      },
    );

    // Double-Blind Mutual Campus Reveal events
    socket.on('reveal:sent', () => {
      setRevealState('sent');
      setActionFeedback(
        'Campus reveal requested! Waiting for stranger to accept.',
      );
    });

    socket.on('reveal:requested', () => {
      setRevealState('received');
      playMatchSound(soundEnabledRef.current);
    });

    socket.on('reveal:declined', () => {
      setRevealState('declined');
      setActionFeedback('Stranger chose to stay unrevealed for now.');
    });

    socket.on('reveal:completed', (payload: CampusRevealPayload) => {
      setRevealState('revealed');
      setCampusReveal(payload);
      setActionFeedback('Mutual Campus Reveal unlocked!');
      playMatchSound(soundEnabledRef.current);
      triggerHaptic('reveal', hapticsEnabledRef.current);
    });

    // Live Synchronized Mini-Game events
    socket.on('game:state', (state: RoomGameClientView | null) => {
      if (!state) {
        setRoomGame(null);
        setGameDrawerOpen(false);
        return;
      }
      const prev = roomGameRef.current;
      const hadNoGame = prev === null;
      const switchedType = prev !== null && prev.type !== state.type;

      // Track anonymous mini-game wins for the 9:16 Adda Summary Story Card
      const wonTtt =
        state.type === 'tictactoe' &&
        state.status === 'won' &&
        (prev?.type !== 'tictactoe' ||
          prev.status !== 'won' ||
          prev.round !== state.round);
      const wonTrivia =
        state.type === 'trivia' &&
        state.finished &&
        state.score.you > state.score.stranger &&
        (prev?.type !== 'trivia' || !prev.finished || prev.round !== state.round);
      const wonTyping =
        state.type === 'typing' &&
        state.finished &&
        state.status === 'won' &&
        (prev?.type !== 'typing' || !prev.finished || prev.round !== state.round);
      const wonRps =
        state.type === 'rps' &&
        state.matchFinished &&
        state.matchStatus === 'won' &&
        (prev?.type !== 'rps' ||
          !prev.matchFinished ||
          prev.matchNumber !== state.matchNumber);
      const wonReflex =
        state.type === 'reflex' &&
        state.phase === 'finished' &&
        state.matchStatus === 'won' &&
        (prev?.type !== 'reflex' ||
          prev.phase !== 'finished' ||
          prev.matchNumber !== state.matchNumber);
      const wonPictionary =
        state.type === 'pictionary' &&
        state.phase === 'round_over' &&
        state.outcome === 'guessed' &&
        (prev?.type !== 'pictionary' ||
          prev.phase !== 'round_over' ||
          prev.round !== state.round);
      const wonHangman =
        state.type === 'hangman' &&
        ((state.phase === 'won' && state.role === 'guesser') ||
          (state.phase === 'lost' && state.role === 'setter')) &&
        (prev?.type !== 'hangman' ||
          (prev.phase !== 'won' && prev.phase !== 'lost') ||
          prev.round !== state.round);
      const wonViva =
        state.type === 'viva' &&
        state.phase === 'finished' &&
        state.matchStatus === 'won' &&
        (prev?.type !== 'viva' ||
          prev.phase !== 'finished' ||
          prev.matchNumber !== state.matchNumber);
      if (
        wonTtt ||
        wonTrivia ||
        wonTyping ||
        wonRps ||
        wonReflex ||
        wonPictionary ||
        wonHangman ||
        wonViva
      ) {
        sessionGameWinsRef.current += 1;
        triggerHaptic('win', hapticsEnabledRef.current);
        void localVault.recordPassportArcadeWin().then((nextPassport) => {
          setAddaPassport(nextPassport);
          tabSyncRef.current?.broadcastPassportUpdated(nextPassport);
        });
      }

      const newlySpunTod =
        state.type === 'truth_or_dare' &&
        state.lastSpin !== null &&
        (prev?.type !== 'truth_or_dare' ||
          prev.lastSpin?.spinId !== state.lastSpin.spinId);
      const newlyRevealedVibe =
        state.type === 'vibe_check' &&
        state.revealed &&
        (prev?.type !== 'vibe_check' || !prev.revealed || prev.round !== state.round);
      const newlyRevealedWyr =
        state.type === 'wyr' &&
        state.revealed &&
        (prev?.type !== 'wyr' || !prev.revealed || prev.round !== state.round);
      const newlyGoReflex =
        state.type === 'reflex' &&
        state.phase === 'go' &&
        (prev?.type !== 'reflex' ||
          prev.phase !== 'go' ||
          prev.subRound !== state.subRound);
      if (newlySpunTod || newlyRevealedVibe || newlyRevealedWyr) {
        playStampSound(soundEnabledRef.current);
        triggerHaptic('reveal', hapticsEnabledRef.current);
      } else if (newlyGoReflex) {
        triggerHaptic('tap', hapticsEnabledRef.current);
      }

      setRoomGame(state);
      if (hadNoGame || switchedType) {
        setSketchpadOpen(false);
        setCodepadOpen(false);
        setLogicLabOpen(false);
        setGameDrawerOpen(true);
      }
    });

    socket.on('game:closed', () => {
      setRoomGame(null);
      setGameDrawerOpen(false);
    });

    // Synchronized 25/5 Pomodoro Study Sprint state
    socket.on('pomodoro:state', (state: PomodoroClientState | null) => {
      setPomodoroState(state ?? null);
    });

    // 60fps GPU-only floating reaction burst relays (1-on-1 Chat & Tong Adda)
    socket.on('chat:reaction_burst', (payload: { emoji?: unknown }) => {
      if (isValidBurstEmoji(payload?.emoji)) {
        spawnBurstParticles(payload.emoji);
      }
    });

    socket.on('tong:reaction_burst', (payload: { emoji?: unknown }) => {
      if (isValidBurstEmoji(payload?.emoji)) {
        spawnBurstParticles(payload.emoji);
      }
    });

    // Mutual Friends events
    socket.on('friend:request_sent', () => {
      setFriendRequestState('sent');
      setActionFeedback('Friend request sent! Waiting for stranger to accept.');
    });

    socket.on('friend:request_received', () => {
      setFriendRequestState('received');
    });

    socket.on('friend:declined', () => {
      setFriendRequestState('declined');
      setActionFeedback('Stranger declined the friend request.');
    });

    socket.on(
      'friend:accepted',
      (payload: {
        token: string;
        institute: string | null;
        department: string | null;
        shift: string | null;
        addedAt: number;
      }) => {
        setFriendRequestState('accepted');
        setActionFeedback(
          'Added to Your Friends! Find them on the landing page to chat again.',
        );
        setFriends((prev) => {
          if (prev.some((f) => f.token === payload.token)) return prev;
          const labelBase = payload.department || payload.institute || 'Friend';
          const newFriend: FriendRecord = {
            token: payload.token,
            nickname: labelBase,
            institute: payload.institute,
            department: payload.department,
            shift: payload.shift,
            addedAt: payload.addedAt,
          };
          return [newFriend, ...prev];
        });
        setFriendOnlineMap((prev) => ({ ...prev, [payload.token]: true }));
      },
    );

    socket.on('friend:invite_received', (invite: DirectChatInvite) => {
      setIncomingInvite(invite);
      playMatchSound(soundEnabledRef.current);
    });

    socket.on('friend:invite_declined', () => {
      setInvitePendingToken(null);
      setInviteFeedback('Your friend declined the chat invite for now.');
    });

    socket.on('friend:invite_error', (payload: { message?: string }) => {
      setInvitePendingToken(null);
      if (payload?.message) setInviteFeedback(payload.message);
    });

    socket.on(
      'chat:ended',
      (payload: { reason?: 'stranger_left' | 'reported' | 'blocked' }) => {
        setStrangerTyping(false);
        setStrangerDisconnected(true);
        clearRoomEphemeralLabsAndTimers();
        setFriendRequestState('idle');
        setRevealState((prev) => (prev === 'revealed' ? 'revealed' : 'idle'));
        wipeE2eeSession();
        teardownP2pRef.current();
        setDisconnectNotice(
          payload?.reason === 'reported'
            ? 'This chat has been closed.'
            : payload?.reason === 'blocked'
              ? 'This chat has been ended.'
              : 'Stranger has disconnected. This conversation has been cleared.',
        );
        if (
          payload?.reason !== 'reported' &&
          payload?.reason !== 'blocked' &&
          !peacefulChatAwardedRef.current &&
          messagesRef.current.some((m) => m.sender !== 'system')
        ) {
          peacefulChatAwardedRef.current = true;
          void localVault.recordPassportPeacefulChat().then((nextPassport) => {
            setAddaPassport(nextPassport);
            tabSyncRef.current?.broadcastPassportUpdated(nextPassport);
          });
        }
        playLeaveSound(soundEnabledRef.current);
      },
    );

    socket.on('chat:error', (payload: { message?: string }) => {
      if (payload?.message) {
        setChatError(payload.message);
      }
    });

    socket.on(
      'queue:error',
      (payload: { message?: string; requiresTurnstile?: boolean }) => {
        setScreen('landing');
        if (payload?.message) {
          setQueueError(payload.message);
        }
        if (payload?.requiresTurnstile) {
          setTurnstileToken(null);
          setTurnstileResetKey((prev) => prev + 1);
        }
      },
    );

    socket.on('chat:safety_warning', (payload: SafetyWarningPayload) => {
      setSafetyWarning(payload);
      if (typeof payload.cooldownUntil === 'number') {
        setCooldownUntil(payload.cooldownUntil);
      }
    });

    socket.on(
      'chat:banned',
      (payload: {
        reason?: string;
        expiresAt?: number | null;
        permanent?: boolean;
      }) => {
        resetActiveRoomState(null);
        setScreen('landing');
        const reason = payload?.reason || 'policy violation';
        const suffix =
          payload?.permanent || payload?.expiresAt === null
            ? 'permanently suspended'
            : typeof payload?.expiresAt === 'number'
              ? `temporarily suspended until ${new Date(payload.expiresAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`
              : 'temporarily suspended';
        setQueueError(`Access ${suffix}: ${reason}.`);
      },
    );

    return () => {
      window.clearInterval(enginePingTimer);
      wipeE2eeSession();
      teardownP2pRef.current();
      if (codepadWsTimerRef.current !== null) {
        window.clearTimeout(codepadWsTimerRef.current);
        codepadWsTimerRef.current = null;
      }
      for (const timerId of tongTypingTimersRef.current.values()) {
        window.clearTimeout(timerId);
      }
      tongTypingTimersRef.current.clear();
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [
    isAdminRoute,
    clearRoomEphemeralLabsAndTimers,
    resetActiveRoomState,
    startE2eeHandshake,
    finalizeE2eeKeyAgreement,
    flushPendingOutgoingE2ee,
    deliverIncomingChatMessage,
    wipeE2eeSession,
  ]);

  // Keep page <title>, meta description, and canonical link aligned with SPA route
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (screen === 'polytechnic' || screen === 'department' || screen === 'guides') {
      // Dedicated programmatic & guide screens sync title, canonical & structured JSON-LD themselves.
      return;
    }

    const origin =
      typeof window !== 'undefined'
        ? window.location.origin
        : 'https://polytechnicstrangers.bd';

    if (isAdminRoute) {
      document.title = 'Moderation Admin — Polytechnic Strangers';
      return;
    }

    if (screen === 'not_found') {
      const resolved404 = resolveSeoRouteMeta(notFoundPath || '/404', origin);
      document.title = resolved404.route.title;
      const metaDesc = document.querySelector<HTMLMetaElement>(
        'meta[name="description"]',
      );
      if (metaDesc) metaDesc.content = resolved404.route.description;
      return;
    }

    const isToolkit = screen === 'toolkit';
    const isLegal = screen === 'legal';
    const legalMeta = LEGAL_PAGE_META[legalSlug];
    const resolvedToolkit = resolveSeoRouteMeta(
      getSeoPathForToolkitTab(toolkitInitialTab),
      origin,
    );

    document.title = isLegal
      ? legalMeta.documentTitle
      : isToolkit
        ? resolvedToolkit.route.title
        : 'Polytechnic Strangers — Anonymous Campus Chat, Tong Adda & BTEB CGPA Calculator';

    const metaDesc = document.querySelector<HTMLMetaElement>(
      'meta[name="description"]',
    );
    if (metaDesc) {
      if (isLegal) {
        metaDesc.content = legalMeta.description;
      } else if (isToolkit) {
        metaDesc.content = resolvedToolkit.route.description;
      }
    }

    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonical) {
      canonical.href = isLegal
        ? legalMeta.canonicalUrl
        : isToolkit
          ? resolvedToolkit.canonicalUrl
          : `${origin}/`;
    }
  }, [isAdminRoute, screen, legalSlug, notFoundPath, toolkitInitialTab]);

  const enterMatchmaking = useCallback(() => {
    if (!canEnterMatchmaking(screenRef.current)) return;
    screenRef.current = 'matching';
    matchInfoRef.current = null;
    strangerDisconnectedRef.current = false;
    resetActiveRoomState(null);
    setQueueError(null);
    runViewTransition(() => setScreen('matching'));
    // Pre-warm 1-on-1 ChatRoomScreen chunk in the background while matching
    void loadChatRoomScreen();
    socketRef.current?.emit('queue:join', {
      preferences: preferencesRef.current,
      turnstileToken: turnstileTokenRef.current ?? undefined,
    });
    if (TURNSTILE_SITE_KEY) {
      setTurnstileToken(null);
      setTurnstileResetKey((prev) => prev + 1);
    }
  }, [resetActiveRoomState]);

  const handleStartChatting = useCallback(() => {
    if (!agreedToRules) return;
    if (TURNSTILE_SITE_KEY && !turnstileToken) {
      setQueueError('Please complete the human verification check first.');
      return;
    }
    enterMatchmaking();
  }, [agreedToRules, turnstileToken, enterMatchmaking]);

  const handleStartDivisionMatch = useCallback(
    (division: BangladeshDivisionId) => {
      const nextPrefs = buildDivisionQuickMatchPreferences(
        preferencesRef.current,
        division,
      );
      preferencesRef.current = nextPrefs;
      setPreferences(nextPrefs);
      socketRef.current?.emit('preferences:update', { preferences: nextPrefs });

      if (!agreedToRules) {
        setQueueError(
          langRef.current === 'bn'
            ? 'বিভাগ নির্বাচিত হয়েছে! ম্যাচ শুরু করতে উপরে নিয়মাবলীতে টিক দিন।'
            : 'Division selected! Tick the community rules box above to start matching.',
        );
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (TURNSTILE_SITE_KEY && !turnstileToken) {
        setQueueError('Please complete the human verification check first.');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      enterMatchmaking();
    },
    [agreedToRules, turnstileToken, enterMatchmaking],
  );

  const handleCancelMatching = useCallback(() => {
    screenRef.current = 'landing';
    socketRef.current?.emit('queue:leave');
    tabSyncRef.current?.broadcastQueueClaim('idle');
    runViewTransition(() => setScreen('landing'));
  }, []);

  const handleToggleMatchNotify = useCallback(() => {
    if (matchNotifyEnabled && matchNotifyPermission === 'granted') {
      setMatchNotifyEnabled(false);
      saveMatchNotifyPreference(false);
      return;
    }
    void requestMatchNotificationPermission().then((perm) => {
      setMatchNotifyPermission(perm);
      const nextEnabled = perm === 'granted';
      setMatchNotifyEnabled(nextEnabled);
      saveMatchNotifyPreference(nextEnabled);
    });
  }, [matchNotifyEnabled, matchNotifyPermission]);

  const handleSendMessage = useCallback(
    (text: string, replyToId?: string): boolean => {
      const check = validateMessageText(text);
      if (!check.ok) {
        setChatError(check.error);
        return false;
      }

      const now = Date.now();
      const clientMessageId = `m_${now}_${Math.random()
        .toString(36)
        .slice(2, 8)}`;

      const session = e2eeRef.current;
      const useE2ee =
        Boolean(session.roomId) &&
        (session.status === 'active' || session.status === 'negotiating');

      const replyTarget = replyToId
        ? messagesRef.current.find((m) => m.id === replyToId)
        : undefined;
      const replyText = replyTarget ? replyTarget.text.slice(0, 120) : undefined;

      // Optimistically render outgoing message with 'sent' (✓) until server confirms 'delivered' (✓✓)
      setMessages((prev) => {
        const localReplyTarget = replyToId
          ? prev.find((m) => m.id === replyToId)
          : undefined;
        const optimistic: ChatMessage = {
          id: clientMessageId,
          sender: 'you',
          text: check.text,
          encrypted: useE2ee || undefined,
          timestamp: now,
          replyTo: localReplyTarget
            ? {
                id: localReplyTarget.id,
                sender: localReplyTarget.sender,
                text: localReplyTarget.text.slice(0, 120),
              }
            : undefined,
          reactions: {},
          deliveryStatus: 'sent',
        };
        return reconcileIncomingMessage(prev, optimistic);
      });

      if (useE2ee && session.roomId) {
        const activeRoomId = session.roomId;
        const engine = chatEngineRef.current;

        void (async () => {
          let outgoingText = check.text;
          let flaggedBlur = false;
          let blurReason: string | null = null;
          let triggered = false;

          // Off-main-thread pre-flight safety screening inside dedicated Web Worker
          if (engine) {
            const preflight = await engine.screenMessage(check.text);
            if (e2eeRef.current.roomId !== activeRoomId) return;
            outgoingText = preflight.result.sanitizedText;
            flaggedBlur = preflight.result.flaggedBlur;
            blurReason = preflight.result.blurReason;
            triggered = preflight.result.triggered;

            if (outgoingText !== check.text) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === clientMessageId ? { ...m, text: outgoingText } : m,
                ),
              );
            }

            if (triggered) {
              clientSafetyStrikesRef.current = Math.min(
                preflight.strikeLimit,
                clientSafetyStrikesRef.current + 1,
              );
              setSafetyWarning({
                message: preflight.warningMessage,
                strikes: clientSafetyStrikesRef.current,
                maxStrikes: preflight.strikeLimit,
                cooldownUntil: null,
                action: 'warning',
              });
            }
          }

          const latestSession = e2eeRef.current;
          if (latestSession.roomId !== activeRoomId) return;

          if (latestSession.status === 'active' && latestSession.aesKey) {
            try {
              const envelope = await encryptMessageEnvelope(
                latestSession.aesKey,
                {
                  text: outgoingText,
                  replyText,
                  flaggedBlur,
                  blurReason,
                },
                activeRoomId,
              );
              if (e2eeRef.current.roomId !== activeRoomId) return;
              socketRef.current?.emit('chat:message', {
                clientMessageId,
                encrypted: true,
                ciphertext: envelope.ciphertext,
                iv: envelope.iv,
                replyToId,
                safetyMeta:
                  triggered || flaggedBlur
                    ? { triggered, flaggedBlur }
                    : undefined,
              });
            } catch {
              if (e2eeRef.current.roomId !== activeRoomId) return;
              socketRef.current?.emit('chat:message', {
                clientMessageId,
                text: outgoingText,
                replyToId,
              });
            }
          } else {
            // Handshake still finishing (~10ms): queue briefly so first message is also E2EE
            latestSession.pendingOutgoing.push({
              clientMessageId,
              text: outgoingText,
              replyToId,
              replyText,
              flaggedBlur,
              blurReason,
              triggered,
            });
          }
        })();
        return true;
      }

      socketRef.current?.emit('chat:message', {
        clientMessageId,
        text: check.text,
        replyToId,
      });
      return true;
    },
    [],
  );

  const handleTypingChange = useCallback((isTyping: boolean) => {
    socketRef.current?.emit('chat:typing', { isTyping });
  }, []);

  const handleReact = useCallback((messageId: string, emoji: QuickReaction) => {
    socketRef.current?.emit('chat:react', { messageId, emoji });
  }, []);

  const handleMarkSeen = useCallback((lastMessageId: string) => {
    socketRef.current?.emit('message_seen', { lastMessageId });
  }, []);

  const handleTriggerIcebreaker = useCallback(() => {
    socketRef.current?.emit('chat:icebreaker');
  }, []);

  const handleRequestReveal = useCallback(() => {
    socketRef.current?.emit('reveal:request');
  }, []);

  const handleDeclineReveal = useCallback(() => {
    socketRef.current?.emit('reveal:decline');
    setRevealState('declined');
  }, []);

  const handleStartGame = useCallback(
    (gameType: RoomGameType) => {
      setSketchpadOpen(false);
      setCodepadOpen(false);
      setLogicLabOpen(false);
      setGameDrawerOpen(true);
      socketRef.current?.emit('game:start', { gameType });
    },
    [],
  );

  const handleTicTacToeMove = useCallback((cellIndex: number) => {
    socketRef.current?.emit('game:ttt_move', { cellIndex });
  }, []);

  const handleTriviaAnswer = useCallback((optionIndex: number) => {
    socketRef.current?.emit('game:trivia_answer', { optionIndex });
  }, []);

  const handleTypingProgress = useCallback((typedText: string) => {
    socketRef.current?.emit('game:typing_progress', { typedText });
  }, []);

  const handleTruthOrDareSpin = useCallback(
    (choice: TruthOrDareSpinChoice = 'random') => {
      socketRef.current?.emit('game:tod_spin', { choice });
    },
    [],
  );

  const handleVibeCheckAnswer = useCallback(
    (questionIndex: number, pick: VibeCheckPick) => {
      socketRef.current?.emit('game:vibe_answer', { questionIndex, pick });
    },
    [],
  );

  const handleRpsMove = useCallback((move: RpsMove) => {
    socketRef.current?.emit('game:rps_move', { move });
  }, []);

  const handleRpsNext = useCallback(() => {
    socketRef.current?.emit('game:rps_next');
  }, []);

  const handleReflexTap = useCallback(() => {
    socketRef.current?.emit('game:reflex_tap');
  }, []);

  const handleWyrPick = useCallback((pick: WyrPick) => {
    socketRef.current?.emit('game:wyr_pick', { pick });
  }, []);

  const handleWyrNext = useCallback(() => {
    socketRef.current?.emit('game:wyr_next');
  }, []);

  const handlePictionaryGuess = useCallback((guess: string) => {
    socketRef.current?.emit('game:pictionary_guess', { guess });
  }, []);

  const handlePictionaryNext = useCallback(() => {
    setSketchStrokes([]);
    setRemoteCursor(null);
    socketRef.current?.emit('game:pictionary_next');
  }, []);

  const handleHangmanSetWord = useCallback(
    (payload: {
      mode: 'preset' | 'custom';
      presetId?: string;
      word?: string;
      hint?: string;
    }) => {
      socketRef.current?.emit('game:hangman_set_word', payload);
    },
    [],
  );

  const handleHangmanGuess = useCallback((letter: string) => {
    socketRef.current?.emit('game:hangman_guess', { letter });
  }, []);

  const handleVivaPickDept = useCallback((department: VivaDepartmentId) => {
    socketRef.current?.emit('game:viva_dept', { department });
  }, []);

  const handleVivaAnswer = useCallback((optionIndex: number) => {
    socketRef.current?.emit('game:viva_answer', { optionIndex });
  }, []);

  const handleGameRematch = useCallback(() => {
    socketRef.current?.emit('game:rematch');
  }, []);

  const handleCloseGameForRoom = useCallback(() => {
    socketRef.current?.emit('game:close');
  }, []);

  const handlePostVibe = useCallback((text: string) => {
    setVibeError(null);
    socketRef.current?.emit('vibes:post', { text });
  }, []);

  const handlePostConfession = useCallback(
    (payload: PostConfessionPayload) => {
      setConfessionError(null);
      setConfessionSuccess(null);
      socketRef.current?.emit('confessions:post', {
        ...payload,
        turnstileToken: turnstileToken ?? undefined,
      });
    },
    [turnstileToken],
  );

  const handleJoinTongTopic = useCallback(
    (topic: TongTopicId) => {
      setTongError(null);
      setSelectedTongTopic(topic);
      socketRef.current?.emit('tong:join', {
        topic,
        department: preferencesRef.current.department,
        institute: preferencesRef.current.institute,
        turnstileToken: turnstileToken ?? undefined,
      });
    },
    [turnstileToken],
  );

  const handleSwitchTongTable = useCallback(
    (topic?: TongTopicId) => {
      setTongError(null);
      const nextTopic = topic ?? tongTable?.topic ?? selectedTongTopic;
      setSelectedTongTopic(nextTopic);
      socketRef.current?.emit('tong:switch', {
        topic: nextTopic,
        department: preferencesRef.current.department,
        institute: preferencesRef.current.institute,
        turnstileToken: turnstileToken ?? undefined,
      });
    },
    [selectedTongTopic, tongTable?.topic, turnstileToken],
  );

  const handleSendTongMessage = useCallback((text: string) => {
    setTongError(null);
    socketRef.current?.emit('tong:message', { text });
  }, []);

  const handleTongTypingChange = useCallback((isTyping: boolean) => {
    socketRef.current?.emit('tong:typing', { isTyping });
  }, []);

  const handleVoteKick = useCallback((targetSeat: TongSeatNumber) => {
    setTongError(null);
    socketRef.current?.emit('tong:vote_kick', { targetSeat });
  }, []);

  const handleLeaveTongToHome = useCallback(() => {
    socketRef.current?.emit('tong:leave');
    tongTableIdRef.current = null;
    setTongTable(null);
    setTongMessages([]);
    setTongTypingSeats([]);
    for (const timerId of tongTypingTimersRef.current.values()) {
      window.clearTimeout(timerId);
    }
    tongTypingTimersRef.current.clear();
    setTongError(null);
    setTongSafetyWarning(null);
    setTongCooldownUntil(null);
    runViewTransition(() => setScreen('landing'));
  }, []);

  const handleReactConfession = useCallback(
    (confessionId: string, reaction: ConfessionReactionKey) => {
      socketRef.current?.emit('confessions:react', { confessionId, reaction });
    },
    [],
  );

  const handleReportConfession = useCallback((confessionId: string) => {
    socketRef.current?.emit('confessions:report', { confessionId });
  }, []);

  const handleVoteDailyPoll = useCallback((pollId: string, optionId: string) => {
    setDailyPollError(null);
    socketRef.current?.emit('poll:vote', { pollId, optionId });
  }, []);

  const handleShareCampusInvite = useCallback(
    async (instituteOverride?: string) => {
      const targetInstitute =
        instituteOverride ?? preferencesRef.current.institute;
      const mode = preferencesRef.current.chatMode ?? 'adda';
      const origin =
        typeof window !== 'undefined'
          ? window.location.origin
          : 'https://polytechnicstrangers.bd';
      const url = buildCampusInviteUrl(origin, targetInstitute, mode) ?? `${origin}/`;

      const result = await shareOrCopyCampusInvite({
        url,
        institute:
          targetInstitute === ANY_INSTITUTE ? 'Bangladesh Polytechnics' : targetInstitute,
        chatMode: mode,
      });
      const strings = getUiStrings(lang);
      const feedbackText =
        result === 'shared'
          ? strings.inviteShared
          : result === 'copied'
            ? strings.inviteCopied
            : null;
      if (!feedbackText) return;

      socketRef.current?.emit('championship:flex_share', {
        institute: targetInstitute,
      });

      if (screenRef.current === 'chat') {
        setActionFeedback(feedbackText);
      } else {
        setCampusInviteToast(feedbackText);
      }
    },
    [lang],
  );

  useEffect(() => {
    if (!campusInviteToast) return;
    const timer = window.setTimeout(() => setCampusInviteToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [campusInviteToast]);

  const handleEmitRtcSignal = useCallback((payload: RtcSignalPayload) => {
    socketRef.current?.emit('rtc:signal', payload);
  }, []);

  const handleRemoteP2pStroke = useCallback((stroke: SketchStroke) => {
    setSketchStrokes((prev) => {
      if (prev.some((s) => s.id === stroke.id)) return prev;
      const next = [...prev, stroke];
      return next.length > MAX_ROOM_STROKES
        ? next.slice(next.length - MAX_ROOM_STROKES)
        : next;
    });
    if (roomGameRef.current?.type !== 'pictionary') {
      setSketchpadOpen(true);
    }
    setGameDrawerOpen(true);
  }, []);

  const handleRemoteP2pClear = useCallback(() => {
    setSketchStrokes([]);
    setRemoteCursor(null);
  }, []);

  const handleIncomingVoiceChunk = useCallback(
    async (rawChunk: unknown, transport: 'p2p' | 'ws') => {
      if (!walkieStateRef.current.active) return;
      const validated = validateVoiceClipChunk(rawChunk);
      if (!validated) return;
      const assembled = voiceAssemblerRef.current.push(validated);
      if (!assembled) return;

      const session = e2eeRef.current;
      let audioBytes: Uint8Array | null = null;
      if (assembled.encrypted) {
        if (!session.aesKey || !session.roomId || !assembled.iv) return;
        const decrypted = await decryptBinaryEnvelope(
          session.aesKey,
          { ciphertext: assembled.base64Payload, iv: assembled.iv },
          session.roomId,
          MAX_VOICE_CLIP_BYTES,
        );
        if (!decrypted.ok) return;
        audioBytes = decrypted.bytes;
      } else {
        const decoded = base64ToBytes(assembled.base64Payload);
        if (!decoded || decoded.byteLength === 0 || decoded.byteLength > MAX_VOICE_CLIP_BYTES) {
          return;
        }
        audioBytes = decoded;
      }

      // Guard against race if room ended while decrypting
      if (!walkieStateRef.current.active) return;

      const safeBytes = new Uint8Array(audioBytes);
      const blob = new Blob([safeBytes], { type: assembled.mimeType });
      const objectUrl = URL.createObjectURL(blob);
      voiceObjectUrlsRef.current.add(objectUrl);

      const voiceMsg: ChatMessage = {
        id: `voice_${assembled.clipId}`,
        sender: 'stranger',
        kind: 'voice',
        text:
          assembled.voiceMask === 'anonymous'
            ? 'Voice clip (Privacy Mask)'
            : 'Voice clip',
        encrypted: assembled.encrypted,
        voiceClip: {
          clipId: assembled.clipId,
          objectUrl,
          mimeType: assembled.mimeType,
          durationMs: assembled.durationMs,
          voiceMask: assembled.voiceMask,
          waveform: assembled.waveform,
          transport,
          encrypted: assembled.encrypted,
        },
        timestamp: Date.now(),
        reactions: {},
      };

      setMessages((prev) => {
        if (prev.some((m) => m.id === voiceMsg.id)) return prev;
        return [...prev, voiceMsg];
      });
      setStrangerTyping(false);
      playMessageSound(soundEnabledRef.current);
      triggerHaptic('tap', hapticsEnabledRef.current);
    },
    [],
  );

  useEffect(() => {
    handleIncomingVoiceChunkRef.current = (rawChunk, transport) => {
      void handleIncomingVoiceChunk(rawChunk, transport);
    };
  }, [handleIncomingVoiceChunk]);

  const handleRemoteP2pVoiceChunk = useCallback(
    (chunk: VoiceClipChunkPacket) => {
      void handleIncomingVoiceChunk(chunk, 'p2p');
    },
    [handleIncomingVoiceChunk],
  );

  const handleRemoteP2pCodepadSync = useCallback((state: CodepadState) => {
    setCodepadState(state);
    setCodepadError(null);
    setSketchpadOpen(false);
    setLogicLabOpen(false);
    setCodepadOpen(true);
    setGameDrawerOpen(true);
  }, []);

  const handleRemoteP2pLogicSync = useCallback((state: LogicLabState) => {
    setLogicLabState(state);
    setSketchpadOpen(false);
    setCodepadOpen(false);
    setLogicLabOpen(true);
    setGameDrawerOpen(true);
  }, []);

  const handleRemoteP2pSchematicDelta = useCallback(
    (packet: SchematicDeltaPacket) => {
      if (!schematicIncomingLimiterRef.current.allow('p2p')) return;
      const validated = validateSchematicDeltaPacket(packet);
      if (!validated) return;
      setSchematicElements((prev) => applySchematicDelta(prev, validated));
      setSchematicOpen(true);
    },
    [],
  );

  const {
    isP2pActive,
    handleIncomingSignal: handleIncomingRtcSignal,
    sendStrokeP2p,
    sendClearP2p,
    sendCursorP2p,
    sendVoiceChunkP2p,
    sendCodepadSyncP2p,
    sendLogicSyncP2p,
    sendSchematicDeltaP2p,
    teardownP2p,
  } = useRtcDataChannel({
    roomId: screen === 'chat' && matchInfo ? matchInfo.roomId : null,
    isInitiator: Boolean(matchInfo?.rtcInitiator),
    enabled: screen === 'chat' && Boolean(matchInfo) && !strangerDisconnected && isSocketConnected,
    emitSignal: handleEmitRtcSignal,
    onRemoteStroke: handleRemoteP2pStroke,
    onRemoteClear: handleRemoteP2pClear,
    onRemoteCursor: setRemoteCursor,
    onRemoteVoiceChunk: handleRemoteP2pVoiceChunk,
    onRemoteCodepadSync: handleRemoteP2pCodepadSync,
    onRemoteLogicSync: handleRemoteP2pLogicSync,
    onRemoteSchematicDelta: handleRemoteP2pSchematicDelta,
  });

  useEffect(() => {
    handleRtcSignalRef.current = handleIncomingRtcSignal;
  }, [handleIncomingRtcSignal]);

  useEffect(() => {
    teardownP2pRef.current = teardownP2p;
  }, [teardownP2p]);

  const handleToggleWalkieTalkie = useCallback((enabled: boolean) => {
    socketRef.current?.emit('voice:opt_in', { enabled });
  }, []);

  const handleSendVoiceClip = useCallback(
    async (params: {
      blob: Blob;
      durationMs: number;
      voiceMask: VoiceMaskMode;
      waveform: number[];
    }): Promise<{ ok: true } | { ok: false; error: string }> => {
      if (!walkieStateRef.current.active) {
        return {
          ok: false,
          error: 'Both peers must enable Walkie-Talkie first.',
        };
      }
      if (!voiceRateTrackerRef.current.canSend()) {
        const waitSec = Math.max(
          1,
          Math.ceil(voiceRateTrackerRef.current.nextAvailableInMs() / 1000),
        );
        return {
          ok: false,
          error: `Rate limit reached. Try again in ${waitSec}s.`,
        };
      }

      const metaCheck = validateVoiceClipMetadata({
        byteLength: params.blob.size,
        durationMs: params.durationMs,
        mimeType: params.blob.type || 'audio/webm;codecs=opus',
      });
      if (!metaCheck.ok) {
        return { ok: false, error: metaCheck.error };
      }

      const rawBytes = new Uint8Array(await params.blob.arrayBuffer());
      if (rawBytes.byteLength > MAX_VOICE_CLIP_BYTES) {
        return {
          ok: false,
          error: 'Voice clip exceeds 140 KB limit.',
        };
      }

      const session = e2eeRef.current;
      let base64Payload: string;
      let encrypted = false;
      let iv: string | undefined;

      if (session.aesKey && session.roomId) {
        try {
          const enc = await encryptBinaryEnvelope(
            session.aesKey,
            rawBytes,
            session.roomId,
          );
          base64Payload = enc.ciphertext;
          iv = enc.iv;
          encrypted = true;
        } catch {
          base64Payload = bytesToBase64(rawBytes);
        }
      } else {
        base64Payload = bytesToBase64(rawBytes);
      }

      const clipId = `vc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      let chunks: VoiceClipChunkPacket[];
      try {
        chunks = splitVoiceBase64IntoChunks({
          clipId,
          base64Payload,
          mimeType: metaCheck.mimeType,
          durationMs: metaCheck.durationMs,
          voiceMask: params.voiceMask,
          waveform: params.waveform,
          encrypted,
          iv,
          byteLength: rawBytes.byteLength,
        });
      } catch {
        return { ok: false, error: 'Voice clip is too large to send.' };
      }

      if (!voiceRateTrackerRef.current.record()) {
        return { ok: false, error: 'Too many voice clips. Please wait a moment.' };
      }

      // Prefer zero-VPS WebRTC P2P DataChannel; seamlessly fall back to encrypted WS relay
      let sentViaP2p = isP2pActive;
      if (sentViaP2p) {
        for (const chunk of chunks) {
          if (!sendVoiceChunkP2p(chunk)) {
            sentViaP2p = false;
            break;
          }
        }
      }
      if (!sentViaP2p) {
        for (const chunk of chunks) {
          socketRef.current?.emit('voice:clip_chunk', chunk);
        }
      }

      const objectUrl = URL.createObjectURL(params.blob);
      voiceObjectUrlsRef.current.add(objectUrl);

      const ownVoiceMsg: ChatMessage = {
        id: `voice_${clipId}`,
        sender: 'you',
        kind: 'voice',
        text:
          params.voiceMask === 'anonymous'
            ? 'Voice clip (Privacy Mask)'
            : 'Voice clip',
        encrypted,
        voiceClip: {
          clipId,
          objectUrl,
          mimeType: metaCheck.mimeType,
          durationMs: metaCheck.durationMs,
          voiceMask: params.voiceMask,
          waveform: params.waveform,
          transport: sentViaP2p ? 'p2p' : 'ws',
          encrypted,
        },
        timestamp: Date.now(),
        reactions: {},
        deliveryStatus: 'delivered',
      };

      setMessages((prev) => [...prev, ownVoiceMsg]);
      triggerHaptic('tap', hapticsEnabledRef.current);
      return { ok: true };
    },
    [isP2pActive, sendVoiceChunkP2p],
  );

  const handleToggleSketchpad = useCallback(() => {
    setCodepadOpen(false);
    setLogicLabOpen(false);
    setSketchpadOpen(true);
    setGameDrawerOpen(true);
  }, []);

  const handleOpenCodepad = useCallback(() => {
    setSketchpadOpen(false);
    setLogicLabOpen(false);
    setCodepadOpen(true);
    setGameDrawerOpen(true);
    socketRef.current?.emit('codepad:open');
  }, []);

  const handleChangeCodepad = useCallback(
    (next: CodepadState) => {
      setCodepadState(next);
      setCodepadError(null);
      if (sendCodepadSyncP2p(next)) {
        return;
      }
      if (codepadWsTimerRef.current !== null) {
        window.clearTimeout(codepadWsTimerRef.current);
      }
      codepadWsTimerRef.current = window.setTimeout(() => {
        codepadWsTimerRef.current = null;
        socketRef.current?.emit('codepad:sync', next);
      }, 140);
    },
    [sendCodepadSyncP2p],
  );

  const handleOpenLogicLab = useCallback(() => {
    setSketchpadOpen(false);
    setCodepadOpen(false);
    setLogicLabOpen(true);
    setGameDrawerOpen(true);
    socketRef.current?.emit('logic:open');
  }, []);

  const handleChangeLogicLab = useCallback(
    (next: LogicLabState) => {
      setLogicLabState(next);
      if (!sendLogicSyncP2p(next)) {
        socketRef.current?.emit('logic:sync', next);
      }
    },
    [sendLogicSyncP2p],
  );

  useEffect(() => {
    return () => {
      if (codepadWsTimerRef.current !== null) {
        window.clearTimeout(codepadWsTimerRef.current);
        codepadWsTimerRef.current = null;
      }
    };
  }, []);

  const handleEmitStroke = useCallback(
    (stroke: SketchStroke) => {
      setSketchStrokes((prev) => {
        const next = [...prev, stroke];
        return next.length > MAX_ROOM_STROKES
          ? next.slice(next.length - MAX_ROOM_STROKES)
          : next;
      });
      // Prefer zero-VPS-bandwidth WebRTC P2P DataChannel when open; fallback silently to WebSocket
      if (!sendStrokeP2p(stroke)) {
        socketRef.current?.emit('sketch:stroke', stroke);
      }
    },
    [sendStrokeP2p],
  );

  const handleEmitCursor = useCallback(
    (cursor: { x: number; y: number } | null) => {
      // Ephemeral live cursor coordinates flow strictly over P2P (zero VPS load)
      sendCursorP2p(cursor);
    },
    [sendCursorP2p],
  );

  const handleClearSketchpad = useCallback(() => {
    setSketchStrokes([]);
    setRemoteCursor(null);
    if (!sendClearP2p()) {
      socketRef.current?.emit('sketch:clear');
    }
  }, [sendClearP2p]);

  const handleEmitSchematicDelta = useCallback(
    (packet: SchematicDeltaPacket) => {
      const clean = validateSchematicDeltaPacket(packet);
      if (!clean) return;
      setSchematicElements((prev) => applySchematicDelta(prev, clean));

      // Stream compact vector delta over WebRTC P2P DataChannel when open
      if (sendSchematicDeltaP2p(clean)) {
        return;
      }

      // Fallback: encrypt with active room AES-256-GCM key over WebSocket
      const session = e2eeRef.current;
      const activeRoomId = session.roomId;
      if (!activeRoomId) return;

      if (session.status === 'active' && session.aesKey) {
        void encryptSchematicDeltaEnvelope(
          session.aesKey,
          clean,
          activeRoomId,
        )
          .then((envelope) => {
            if (e2eeRef.current.roomId !== activeRoomId) return;
            socketRef.current?.emit('schematic:delta', {
              roomId: activeRoomId,
              encrypted: true,
              ciphertext: envelope.ciphertext,
              iv: envelope.iv,
            });
          })
          .catch(() => {
            // Non-fatal fallback ignored if key cleared mid-flight
          });
      } else {
        socketRef.current?.emit('schematic:delta', {
          roomId: activeRoomId,
          encrypted: false,
          packet: clean,
        });
      }
    },
    [sendSchematicDeltaP2p],
  );

  const handleSendStamp = useCallback((stampId: VibeStampId) => {
    socketRef.current?.emit('chat:stamp', { stampId });
  }, []);

  const handleStartPomodoro = useCallback(() => {
    socketRef.current?.emit('pomodoro:start');
  }, []);

  const handleRepeatPomodoro = useCallback(() => {
    socketRef.current?.emit('pomodoro:repeat');
  }, []);

  const handleEndPomodoro = useCallback(() => {
    socketRef.current?.emit('pomodoro:end');
  }, []);

  const handleSendChatReactionBurst = useCallback(
    (emoji: ReactionBurstEmoji) => {
      triggerHaptic('tap', hapticsEnabledRef.current);
      socketRef.current?.emit('chat:reaction_burst', { emoji });
    },
    [],
  );

  const handleSendTongReactionBurst = useCallback(
    (emoji: ReactionBurstEmoji) => {
      triggerHaptic('tap', hapticsEnabledRef.current);
      socketRef.current?.emit('tong:reaction_burst', { emoji });
    },
    [],
  );

  const maybeCreditLocalPeacefulChat = useCallback(() => {
    if (
      !peacefulChatAwardedRef.current &&
      messagesRef.current.some((m) => m.sender !== 'system')
    ) {
      peacefulChatAwardedRef.current = true;
      void localVault.recordPassportPeacefulChat().then((nextPassport) => {
        setAddaPassport(nextPassport);
        tabSyncRef.current?.broadcastPassportUpdated(nextPassport);
      });
    }
  }, []);

  const handleNextStranger = useCallback(() => {
    maybeCreditLocalPeacefulChat();
    wipeE2eeSession();
    teardownP2p();
    socketRef.current?.emit('chat:leave');
    enterMatchmaking();
  }, [enterMatchmaking, maybeCreditLocalPeacefulChat, teardownP2p, wipeE2eeSession]);

  const handleBlockStranger = useCallback(() => {
    wipeE2eeSession();
    teardownP2p();
    clearRoomEphemeralLabsAndTimers();
    socketRef.current?.emit('chat:block');
    setStrangerTyping(false);
    setStrangerDisconnected(true);
    setDisconnectNotice(
      'Stranger blocked for this session. You will not be re-matched.',
    );
  }, [clearRoomEphemeralLabsAndTimers, teardownP2p, wipeE2eeSession]);

  const handleSubmitReport = useCallback(
    (reason: ReportReason) => {
      // Voluntarily attach decrypted report snippets when reporting abuse in an E2EE room
      const reportSnippets: ReportSnippetInput[] = messagesRef.current
        .filter((m) => m.sender !== 'system' && m.text.trim().length > 0)
        .slice(-E2EE_MAX_REPORT_SNIPPETS)
        .map((m) => ({
          senderRole: m.sender === 'you' ? 'reporter' : 'reported',
          text: m.text.slice(0, 500),
          timestamp: m.timestamp,
        }));
      wipeE2eeSession();
      teardownP2p();
      socketRef.current?.emit('chat:report', {
        reason,
        reportSnippets: reportSnippets.length > 0 ? reportSnippets : undefined,
      });
      setReportModalOpen(false);
      enterMatchmaking();
    },
    [enterMatchmaking, teardownP2p, wipeE2eeSession],
  );

  const handleOpenToolkit = useCallback((tab: ToolkitTab = 'results') => {
    setToolkitInitialTab(tab);
    runViewTransition(() => setScreen('toolkit'));
    if (typeof window !== 'undefined') {
      const targetPath = getSeoPathForToolkitTab(tab);
      if (window.location.pathname !== targetPath) {
        try {
          window.history.pushState(null, '', targetPath);
        } catch {
          // Ignore history restrictions in sandboxed environments
        }
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const handleCloseToolkit = useCallback(() => {
    runViewTransition(() => setScreen('landing'));
    if (
      typeof window !== 'undefined' &&
      isToolkitLocation(
        window.location.pathname,
        window.location.search,
        window.location.hash,
      )
    ) {
      try {
        window.history.pushState(null, '', '/');
      } catch {
        // Ignore history restrictions in sandboxed environments
      }
    }
  }, []);

  const handleStudyWithPeerFromToolkit = useCallback(
    (department: Department) => {
      setPreferences((prev) => {
        const nextInterests = prev.interests.includes('Board Exam Prep')
          ? prev.interests
          : [...prev.interests.slice(0, 4), 'Board Exam Prep' as const];
        return {
          ...prev,
          chatMode: 'study',
          department,
          matchMode:
            department !== 'Any Department' ? 'same_department' : 'any',
          interests: nextInterests,
        };
      });
      handleCloseToolkit();
      if (agreedToRules && (!TURNSTILE_SITE_KEY || turnstileToken)) {
        window.setTimeout(() => {
          enterMatchmaking();
        }, 60);
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [agreedToRules, enterMatchmaking, handleCloseToolkit, turnstileToken],
  );

  const handleOpenLegal = useCallback((slug: LegalPageSlug) => {
    setLegalSlug(slug);
    runViewTransition(() => setScreen('legal'));
    if (typeof window !== 'undefined') {
      const targetPath = LEGAL_PAGE_META[slug].path;
      if (window.location.pathname !== targetPath) {
        try {
          window.history.pushState(null, '', targetPath);
        } catch {
          // Ignore history restrictions in sandboxed environments
        }
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const handleCloseLegal = useCallback(() => {
    runViewTransition(() => setScreen('landing'));
    if (
      typeof window !== 'undefined' &&
      (parseLegalRoute(window.location.pathname) ||
        window.location.pathname !== '/')
    ) {
      try {
        window.history.pushState(null, '', '/');
      } catch {
        // Ignore history restrictions in sandboxed environments
      }
    }
  }, []);

  const handleNavigateProgrammaticPath = useCallback(
    (path: string) => {
      const prog = parseProgrammaticRoute(path);
      if (prog?.kind === 'polytechnic') {
        setActivePolytechnicPage(prog.page);
        setActiveDepartmentPage(null);
        runViewTransition(() => setScreen('polytechnic'));
      } else if (prog?.kind === 'department') {
        setActiveDepartmentPage(prog.page);
        setActivePolytechnicPage(null);
        runViewTransition(() => setScreen('department'));
      } else {
        setActivePolytechnicPage(null);
        setActiveDepartmentPage(null);
        setNotFoundPath(path);
        runViewTransition(() => setScreen('not_found'));
      }
      if (typeof window !== 'undefined') {
        if (window.location.pathname !== path) {
          try {
            window.history.pushState(null, '', path);
          } catch {
            // Ignore history restrictions in sandboxed environments
          }
        }
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    [],
  );

  const handleNavigateGuidePath = useCallback((path: string) => {
    const parsed = parseGuidesRoute(path);
    if (parsed?.kind === 'hub') {
      setActiveGuideArticle(null);
      runViewTransition(() => setScreen('guides'));
    } else if (parsed?.kind === 'article') {
      setActiveGuideArticle(parsed.guide);
      runViewTransition(() => setScreen('guides'));
    } else {
      setActiveGuideArticle(null);
      setNotFoundPath(path);
      runViewTransition(() => setScreen('not_found'));
    }
    if (typeof window !== 'undefined') {
      if (window.location.pathname !== path) {
        try {
          window.history.pushState(null, '', path);
        } catch {
          // Ignore history restrictions in sandboxed environments
        }
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const handleCheckInstituteResultsFromLanding = useCallback(
    (instituteName: string) => {
      const cleanName = instituteName.trim();
      setToolkitInstituteQuery(cleanName);
      setToolkitInitialTab('institutes');
      runViewTransition(() => setScreen('toolkit'));
      if (typeof window !== 'undefined') {
        const query = cleanName ? `?q=${encodeURIComponent(cleanName)}` : '';
        const targetUrl = `/institute-results${query}`;
        try {
          window.history.pushState(null, '', targetUrl);
        } catch {
          // Ignore history restrictions in sandboxed environments
        }
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    [],
  );

  const handleChatWithCampusPeersFromLanding = useCallback(
    (instituteName: string) => {
      setPreferences((prev) => ({
        ...prev,
        institute: instituteName,
        matchMode: 'same_institute',
        chatMode: 'adda',
      }));
      runViewTransition(() => setScreen('landing'));
      if (typeof window !== 'undefined' && window.location.pathname !== '/') {
        try {
          window.history.pushState(null, '', '/');
        } catch {
          // Ignore history restrictions in sandboxed environments
        }
      }
      if (agreedToRules && (!TURNSTILE_SITE_KEY || turnstileToken)) {
        window.setTimeout(() => {
          enterMatchmaking();
        }, 60);
      } else if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [agreedToRules, enterMatchmaking, turnstileToken],
  );

  const handleSelectPassportAccent = useCallback(
    (accentId: StoryCardBorderAccentId) => {
      void localVault.selectPassportAccent(accentId).then(({ passport, applied }) => {
        if (!applied) return;
        setAddaPassport(passport);
        tabSyncRef.current?.broadcastPassportUpdated(passport);
      });
    },
    [],
  );

  const handleLeaveToHome = useCallback(() => {
    maybeCreditLocalPeacefulChat();
    socketRef.current?.emit('chat:leave');
    socketRef.current?.emit('queue:leave');
    resetActiveRoomState(null);
    runViewTransition(() => setScreen('landing'));
  }, [maybeCreditLocalPeacefulChat, resetActiveRoomState]);

  const handlePostChatOpenTong = useCallback(() => {
    maybeCreditLocalPeacefulChat();
    socketRef.current?.emit('chat:leave');
    socketRef.current?.emit('queue:leave');
    resetActiveRoomState(null);
    setTongError(null);
    runViewTransition(() => setScreen('landing'));
    setTongTopicModalOpen(true);
  }, [maybeCreditLocalPeacefulChat, resetActiveRoomState]);

  const handlePostChatOpenPoll = useCallback(() => {
    maybeCreditLocalPeacefulChat();
    socketRef.current?.emit('chat:leave');
    socketRef.current?.emit('queue:leave');
    resetActiveRoomState(null);
    runViewTransition(() => setScreen('landing'));
    window.setTimeout(() => {
      document
        .getElementById('daily-poll-card')
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
  }, [maybeCreditLocalPeacefulChat, resetActiveRoomState]);

  const handlePostChatOpenToolkit = useCallback(() => {
    maybeCreditLocalPeacefulChat();
    socketRef.current?.emit('chat:leave');
    socketRef.current?.emit('queue:leave');
    resetActiveRoomState(null);
    handleOpenToolkit('cgpa');
  }, [handleOpenToolkit, maybeCreditLocalPeacefulChat, resetActiveRoomState]);

  const currentContextLine = useMemo(() => {
    if (!matchInfo) return null;
    const parts: string[] = [];
    if (matchInfo.matchedInstitute || matchInfo.strangerInstitute) {
      parts.push((matchInfo.matchedInstitute || matchInfo.strangerInstitute)!);
    }
    if (matchInfo.matchedDepartment || matchInfo.strangerDepartment) {
      parts.push(
        (matchInfo.matchedDepartment || matchInfo.strangerDepartment)!,
      );
    }
    if (matchInfo.strangerShift) parts.push(matchInfo.strangerShift);
    return parts.length > 0 ? parts.join(' · ') : null;
  }, [matchInfo]);

  const handleSaveChatLocally = useCallback(() => {
    // Ephemeral voice clips are NEVER saved to device storage
    const sanitizedForLocalSave = messages.map((m) =>
      m.kind === 'voice'
        ? {
            ...m,
            kind: 'text' as const,
            voiceClip: undefined,
            text: '[Ephemeral voice clip — cleared]',
          }
        : m,
    );
    void localVault
      .saveChatLocally(sanitizedForLocalSave, currentContextLine)
      .then((res) => {
        if (!res.ok) {
          setChatError(res.error);
          return;
        }
        setSavedChats(res.chats);
        setRemainingDailySaves(res.remainingToday);
        tabSyncRef.current?.broadcastSavedChatsUpdated();
        setActionFeedback(
          `Saved on this device for 24 hours (${res.remainingToday} saves left today).`,
        );
      });
  }, [messages, currentContextLine]);

  const handleSaveChatAsPicture = useCallback(() => {
    void import('./utils/chatImageExport')
      .then(({ exportChatAsPng }) => {
        const ok = exportChatAsPng(messages, currentContextLine, theme);
        if (ok) {
          setActionFeedback('Chat image downloaded.');
        } else {
          setChatError('Could not create chat picture right now.');
        }
      })
      .catch(() => {
        setChatError('Could not create chat picture right now.');
      });
  }, [messages, currentContextLine, theme]);

  const handleExportStoryCard = useCallback(() => {
    const dept =
      matchInfo?.matchedDepartment ||
      matchInfo?.strangerDepartment ||
      preferences.department;
    const accent = getDepartmentAccent(dept);
    const messagesExchanged = Math.max(
      messageCounts.you + messageCounts.stranger,
      messages.filter((m) => m.sender !== 'system').length,
    );
    const durationMs = Math.max(1000, Date.now() - sessionStartedAtRef.current);
    const highestStreakRank = getAddaStreakRank(durationMs);
    const miniGameWins = sessionGameWinsRef.current;
    const chatMode = matchInfo?.chatMode ?? preferences.chatMode ?? 'adda';
    const departmentLabel =
      dept !== 'Any Department' ? getShortDepartmentName(dept) : null;

    void import('./utils/storyCardExport')
      .then(({ exportStoryCardPng }) => {
        const ok = exportStoryCardPng({
          durationMs,
          messagesExchanged,
          chemistryPoints: chemistry.points,
          miniGameWins,
          chatMode,
          departmentLabel,
          accentHex: accent.swatchHex,
          borderAccent: addaPassportRef.current.selectedAccent,
          highestStreakRank: highestStreakRank
            ? {
                emoji: highestStreakRank.emoji,
                labelEn: highestStreakRank.labelEn,
                minMinutes: highestStreakRank.minMinutes,
              }
            : null,
        });
        if (ok) {
          socketRef.current?.emit('championship:flex_share', {
            institute: preferencesRef.current.institute,
          });
          setActionFeedback('9:16 Story Card downloaded!');
        } else {
          setChatError('Could not create 9:16 Story Card right now.');
        }
      })
      .catch(() => {
        setChatError('Could not create 9:16 Story Card right now.');
      });
  }, [
    matchInfo,
    messages,
    messageCounts,
    chemistry.points,
    preferences.department,
    preferences.chatMode,
  ]);

  const handleRenameFriend = useCallback((token: string, nickname: string) => {
    const cleaned = sanitizeNickname(nickname, 'Campus Friend');
    setFriends((prev) =>
      prev.map((f) => (f.token === token ? { ...f, nickname: cleaned } : f)),
    );
  }, []);

  const handleRemoveFriend = useCallback((token: string) => {
    setFriends((prev) => prev.filter((f) => f.token !== token));
  }, []);

  const handleInviteFriend = useCallback((friendToken: string) => {
    setInviteFeedback(null);
    setInvitePendingToken(friendToken);
    socketRef.current?.emit('friend:invite', { friendToken });
  }, []);

  const handleRestoreBackup = useCallback(
    (restoredToken: string, restoredFriends: FriendRecord[]) => {
      persistUserToken(restoredToken);
      setUserToken(restoredToken);
      setFriends(restoredFriends);
      socketRef.current?.emit('identity:register', {
        token: restoredToken,
        friendTokens: restoredFriends.map((f) => f.token),
      });
    },
    [],
  );

  const onlineFriendsCount = useMemo(
    () => friends.filter((f) => friendOnlineMap[f.token]).length,
    [friends, friendOnlineMap],
  );

  const handleOpenCommandPalette = useCallback(() => {
    closeAllOverlays();
    setCommandPaletteOpen(true);
  }, [closeAllOverlays]);

  const handleExecuteCommand = useCallback(
    (actionId: CommandActionId) => {
      closeAllOverlays();
      triggerHaptic('tap', hapticsEnabledRef.current);

      const leaveActiveSessionIfNeeded = () => {
        if (screenRef.current === 'matching') {
          socketRef.current?.emit('queue:leave');
          tabSyncRef.current?.broadcastQueueClaim('idle');
        } else if (screenRef.current === 'chat') {
          socketRef.current?.emit('chat:leave');
          resetActiveRoomState(null);
          tabSyncRef.current?.broadcastQueueClaim('idle');
        }
      };

      switch (actionId) {
        case 'start-adda': {
          if (screenRef.current === 'chat' || screenRef.current === 'matching') {
            return;
          }
          setPreferences((prev) => ({ ...prev, chatMode: 'adda' }));
          if (screenRef.current !== 'landing') {
            runViewTransition(() => setScreen('landing'));
          }
          if (agreedToRules && (!TURNSTILE_SITE_KEY || turnstileToken)) {
            enterMatchmaking();
          } else {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
          return;
        }
        case 'study-duet': {
          setPreferences((prev) => ({ ...prev, chatMode: 'study' }));
          if (screenRef.current === 'chat') return;
          if (screenRef.current !== 'landing') {
            runViewTransition(() => setScreen('landing'));
          }
          if (agreedToRules && (!TURNSTILE_SITE_KEY || turnstileToken)) {
            enterMatchmaking();
          } else {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
          return;
        }
        case 'campus-map': {
          leaveActiveSessionIfNeeded();
          if (screenRef.current !== 'landing') {
            runViewTransition(() => setScreen('landing'));
          }
          window.setTimeout(() => {
            document
              .getElementById('campus-pulse-map')
              ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 120);
          return;
        }
        case 'campus-showdown': {
          setShowdownOpen(true);
          return;
        }
        case 'tong-adda': {
          setTongError(null);
          setTongTopicModalOpen(true);
          return;
        }
        case 'confessions': {
          setConfessionError(null);
          setConfessionSuccess(null);
          runViewTransition(() => setConfessionsDrawerOpen(true));
          socketRef.current?.emit('confessions:request');
          return;
        }
        case 'arcade-games': {
          if (screenRef.current === 'chat') {
            setGameDrawerOpen(true);
          } else {
            if (screenRef.current !== 'landing') {
              runViewTransition(() => setScreen('landing'));
            }
            if (agreedToRules && (!TURNSTILE_SITE_KEY || turnstileToken)) {
              enterMatchmaking();
            } else {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          }
          return;
        }
        case 'codepad-lab': {
          if (screenRef.current === 'chat') {
            handleOpenCodepad();
          } else {
            setPreferences((prev) => ({ ...prev, chatMode: 'study' }));
            if (screenRef.current !== 'landing') {
              runViewTransition(() => setScreen('landing'));
            }
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
          return;
        }
        case 'logic-lab': {
          if (screenRef.current === 'chat') {
            handleOpenLogicLab();
          } else {
            setPreferences((prev) => ({ ...prev, chatMode: 'study' }));
            if (screenRef.current !== 'landing') {
              runViewTransition(() => setScreen('landing'));
            }
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
          return;
        }
        case 'schematic-canvas': {
          if (screenRef.current === 'chat') {
            setGameDrawerOpen(false);
            setSchematicOpen(true);
          } else {
            setPreferences((prev) => ({ ...prev, chatMode: 'study' }));
            if (screenRef.current !== 'landing') {
              runViewTransition(() => setScreen('landing'));
            }
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
          return;
        }
        case 'night-owl-fm': {
          setNightOwlFmOpen(true);
          return;
        }
        case 'bteb-result': {
          leaveActiveSessionIfNeeded();
          handleOpenToolkit('results');
          return;
        }
        case 'pass-rescue': {
          leaveActiveSessionIfNeeded();
          handleOpenToolkit('rescue');
          return;
        }
        case 'cgpa-calc': {
          leaveActiveSessionIfNeeded();
          handleOpenToolkit('cgpa');
          return;
        }
        case 'theme-toggle': {
          toggleTheme();
          return;
        }
        case 'language-toggle': {
          toggleLang();
          return;
        }
        case 'safety-guide': {
          setSafetyHelpOpen(true);
          return;
        }
      }
    },
    [
      agreedToRules,
      closeAllOverlays,
      enterMatchmaking,
      handleOpenCodepad,
      handleOpenLogicLab,
      handleOpenToolkit,
      resetActiveRoomState,
      toggleLang,
      toggleTheme,
      turnstileToken,
    ],
  );

  if (isAdminRoute) {
    return (
      <Suspense
        fallback={
          <BlueprintLazyFallback
            variant="fullscreen"
            label="Loading Moderation Console…"
          />
        }
      >
        <LazyAdminDashboard
          theme={theme}
          onToggleTheme={toggleTheme}
          onBackToApp={() => {
            window.history.pushState({}, '', '/');
            setIsAdminRoute(false);
          }}
        />
      </Suspense>
    );
  }

  return (
    <>
      {screen === 'landing' && (
        <LandingScreen
          onlineCount={onlineCount}
          campusPulse={campusPulse}
          isSocketConnected={isSocketConnected}
          theme={theme}
          onToggleTheme={toggleTheme}
          preferences={preferences}
          onChangePreferences={setPreferences}
          agreedToRules={agreedToRules}
          onChangeAgreed={setAgreedToRules}
          onStartChatting={handleStartChatting}
          onOpenRules={openRules}
          onOpenHelp={() => setSafetyHelpOpen(true)}
          friends={friends}
          onlineFriendsCount={onlineFriendsCount}
          savedChatsCount={savedChats.length}
          onOpenFriends={() => {
            setInviteFeedback(null);
            setFriendsDrawerOpen(true);
          }}
          onOpenSavedChats={() => setSavedChatsDrawerOpen(true)}
          incomingInvite={incomingInvite}
          onAcceptInvite={(inviteId) => {
            socketRef.current?.emit('friend:invite_accept', { inviteId });
            setIncomingInvite(null);
          }}
          onDeclineInvite={(inviteId) => {
            socketRef.current?.emit('friend:invite_decline', { inviteId });
            setIncomingInvite(null);
          }}
          turnstileSiteKey={TURNSTILE_SITE_KEY}
          turnstileToken={turnstileToken}
          turnstileResetKey={turnstileResetKey}
          onTurnstileToken={(token) => {
            setTurnstileToken(token);
            setQueueError(null);
          }}
          onTurnstileExpire={() => setTurnstileToken(null)}
          onTurnstileError={() => {
            setTurnstileToken(null);
            setQueueError(
              'Verification check could not load. Please check your connection and try again.',
            );
          }}
          queueError={queueError}
          lang={lang}
          onToggleLang={toggleLang}
          vibes={vibes}
          vibeError={vibeError}
          vibeCooldownUntil={vibeCooldownUntil}
          onPostVibe={handlePostVibe}
          onClearVibeError={() => setVibeError(null)}
          dailyPoll={dailyPoll}
          dailyPollError={dailyPollError}
          onVoteDailyPoll={handleVoteDailyPoll}
          isNightOwl={nightOwl.isNightOwl}
          bstClock={nightOwl.bstClock}
          rainPlaying={nightOwl.rainPlaying}
          onToggleRain={nightOwl.toggleRain}
          inviteWelcomeInstitute={inviteWelcomeInstitute}
          onDismissInviteWelcome={() => setInviteWelcomeInstitute(null)}
          campusInviteToast={campusInviteToast}
          onShareCampusInvite={(inst) => void handleShareCampusInvite(inst)}
          onOpenTransparency={() => setTransparencyModalOpen(true)}
          confessionsCount={confessions.length}
          onOpenConfessions={() => {
            setConfessionError(null);
            setConfessionSuccess(null);
            runViewTransition(() => setConfessionsDrawerOpen(true));
            socketRef.current?.emit('confessions:request');
          }}
          tongActiveCount={tongTopicCounts.totalActive}
          onOpenTongAdda={() => {
            setTongError(null);
            setTongTopicModalOpen(true);
          }}
          onOpenToolkit={() => handleOpenToolkit('cgpa')}
          hapticsEnabled={hapticsEnabled}
          onToggleHaptics={handleToggleHaptics}
          sponsor={SPONSOR_CONFIG}
          onOpenLegal={handleOpenLegal}
          passport={addaPassport}
          onSelectPassportAccent={handleSelectPassportAccent}
          wsLatencyMs={wsLatencyMs}
          highShieldMode={highShieldMode}
          onOpenCommandPalette={handleOpenCommandPalette}
          onStartDivisionMatch={handleStartDivisionMatch}
          vibeTags={vibeTags}
          onChangeVibeTags={handleChangeVibeTags}
          onOpenShowdown={() => setShowdownOpen(true)}
          onOpenNightOwlFm={() => setNightOwlFmOpen(true)}
        />
      )}

      {screen === 'matching' && (
        <MatchingScreen
          onlineCount={onlineCount}
          isSocketConnected={isSocketConnected}
          theme={theme}
          onToggleTheme={toggleTheme}
          lang={lang}
          onToggleLang={toggleLang}
          preferences={preferences}
          onCancel={handleCancelMatching}
          matchNotifyEnabled={matchNotifyEnabled}
          matchNotifyPermission={matchNotifyPermission}
          onToggleMatchNotify={handleToggleMatchNotify}
          sponsor={SPONSOR_CONFIG}
          isNightOwl={nightOwl.isNightOwl}
          wsLatencyMs={wsLatencyMs}
          highShieldMode={highShieldMode}
          onOpenCommandPalette={handleOpenCommandPalette}
        />
      )}

      {screen === 'chat' && matchInfo && (
        <Suspense
          fallback={
            <BlueprintLazyFallback
              variant="fullscreen"
              label="Opening encrypted adda room…"
            />
          }
        >
          <LazyChatRoomScreen
            key={matchInfo.roomId}
            matchInfo={matchInfo}
            isSocketConnected={isSocketConnected}
            userDepartment={preferences.department}
            userInstitute={preferences.institute}
            messages={messages}
            strangerTyping={strangerTyping}
            strangerDisconnected={strangerDisconnected}
            e2eeSession={e2eeSession}
            disconnectNotice={disconnectNotice}
            chatError={chatError}
            onDismissError={() => setChatError(null)}
            safetyWarning={safetyWarning}
            onDismissSafetyWarning={() => setSafetyWarning(null)}
            cooldownUntil={cooldownUntil}
            onCooldownComplete={() => {
              setCooldownUntil(null);
              setSafetyWarning(null);
            }}
            soundEnabled={soundEnabled}
            onToggleSound={() => setSoundEnabled((prev) => !prev)}
            hapticsEnabled={hapticsEnabled}
            onToggleHaptics={handleToggleHaptics}
            smartQuickReplies={smartQuickReplies}
            theme={theme}
            onToggleTheme={toggleTheme}
            onSendMessage={handleSendMessage}
            onTypingChange={handleTypingChange}
            onReact={handleReact}
            onMarkSeen={handleMarkSeen}
            onNextStranger={handleNextStranger}
            onOpenReportModal={() => setReportModalOpen(true)}
            onBlockStranger={handleBlockStranger}
            onLeaveToHome={handleLeaveToHome}
            onOpenRules={openRules}
            onOpenHelp={() => setSafetyHelpOpen(true)}
            messageCounts={messageCounts}
            friendRequestState={friendRequestState}
            isAlreadyFriend={friendRequestState === 'accepted'}
            onSendFriendRequest={() => socketRef.current?.emit('friend:request')}
            onAcceptFriendRequest={() =>
              socketRef.current?.emit('friend:request')
            }
            onDeclineFriendRequest={() => {
              socketRef.current?.emit('friend:decline');
              setFriendRequestState('declined');
            }}
            onSaveChatLocally={handleSaveChatLocally}
            onSaveChatAsPicture={handleSaveChatAsPicture}
            onExportStoryCard={handleExportStoryCard}
            onShareCampusInvite={(inst) => void handleShareCampusInvite(inst)}
            remainingDailySaves={remainingDailySaves}
            actionFeedback={actionFeedback}
            onDismissActionFeedback={() => setActionFeedback(null)}
            onTriggerIcebreaker={handleTriggerIcebreaker}
            revealState={revealState}
            campusReveal={campusReveal}
            onRequestReveal={handleRequestReveal}
            onDeclineReveal={handleDeclineReveal}
            roomGame={roomGame}
            gameDrawerOpen={gameDrawerOpen}
            onToggleGameDrawer={() => setGameDrawerOpen((prev) => !prev)}
            onCollapseGameDrawer={() => setGameDrawerOpen(false)}
            onStartGame={handleStartGame}
            onTicTacToeMove={handleTicTacToeMove}
            onTriviaAnswer={handleTriviaAnswer}
            onTypingProgress={handleTypingProgress}
            onTruthOrDareSpin={handleTruthOrDareSpin}
            onVibeCheckAnswer={handleVibeCheckAnswer}
            onRpsMove={handleRpsMove}
            onRpsNext={handleRpsNext}
            onReflexTap={handleReflexTap}
            onWyrPick={handleWyrPick}
            onWyrNext={handleWyrNext}
            onPictionaryGuess={handlePictionaryGuess}
            onPictionaryNext={handlePictionaryNext}
            onHangmanSetWord={handleHangmanSetWord}
            onHangmanGuess={handleHangmanGuess}
            onVivaPickDept={handleVivaPickDept}
            onVivaAnswer={handleVivaAnswer}
            onGameRematch={handleGameRematch}
            onCloseGameForRoom={handleCloseGameForRoom}
            lang={lang}
            onToggleLang={toggleLang}
            chemistry={chemistry}
            sessionStartedAt={sessionStartedAt}
            onSendStamp={handleSendStamp}
            sketchStrokes={sketchStrokes}
            sketchpadOpen={sketchpadOpen}
            isP2pActive={isP2pActive}
            remoteCursor={remoteCursor}
            onToggleSketchpad={handleToggleSketchpad}
            onCollapseSketchpad={() => setSketchpadOpen(false)}
            onEmitStroke={handleEmitStroke}
            onEmitCursor={handleEmitCursor}
            onClearSketchpad={handleClearSketchpad}
            isNightOwl={nightOwl.isNightOwl}
            rainPlaying={nightOwl.rainPlaying}
            onToggleRain={nightOwl.toggleRain}
            onOpenNightOwlFm={() => setNightOwlFmOpen(true)}
            pomodoroState={pomodoroState}
            wakeLockActive={shouldKeepAwake}
            onStartPomodoro={handleStartPomodoro}
            onRepeatPomodoro={handleRepeatPomodoro}
            onEndPomodoro={handleEndPomodoro}
            burstParticles={burstParticles}
            onSendReactionBurst={handleSendChatReactionBurst}
            walkieState={walkieState}
            onToggleWalkieTalkie={handleToggleWalkieTalkie}
            onSendVoiceClip={handleSendVoiceClip}
            codepadOpen={codepadOpen}
            codepadState={codepadState}
            codepadError={codepadError}
            onOpenCodepad={handleOpenCodepad}
            onCollapseCodepad={() => setCodepadOpen(false)}
            onChangeCodepad={handleChangeCodepad}
            logicLabOpen={logicLabOpen}
            logicLabState={logicLabState}
            onOpenLogicLab={handleOpenLogicLab}
            onCollapseLogicLab={() => setLogicLabOpen(false)}
            onChangeLogicLab={handleChangeLogicLab}
            passport={addaPassport}
            onSelectPassportAccent={handleSelectPassportAccent}
            onOpenTongFromPostChat={handlePostChatOpenTong}
            onOpenPollFromPostChat={handlePostChatOpenPoll}
            onOpenToolkitFromPostChat={handlePostChatOpenToolkit}
            sponsor={SPONSOR_CONFIG}
            wsLatencyMs={wsLatencyMs}
            highShieldMode={highShieldMode}
            onOpenCommandPalette={handleOpenCommandPalette}
            vibeMatchPreview={vibeMatchPreview}
            schematicOpen={schematicOpen}
            schematicElements={schematicElements}
            onOpenSchematic={() => {
              setGameDrawerOpen(false);
              setSchematicOpen(true);
            }}
            onCloseSchematic={() => setSchematicOpen(false)}
            onEmitSchematicDelta={handleEmitSchematicDelta}
          />
        </Suspense>
      )}

      {rulesModalOpen && (
        <Suspense fallback={<BlueprintLazyFallback variant="drawer" />}>
          <LazyRulesModal
            open={rulesModalOpen}
            initialTab={rulesModalTab}
            onClose={() => setRulesModalOpen(false)}
          />
        </Suspense>
      )}

      {safetyHelpOpen && (
        <Suspense fallback={<BlueprintLazyFallback variant="drawer" />}>
          <LazySafetyHelpModal
            open={safetyHelpOpen}
            onClose={() => setSafetyHelpOpen(false)}
          />
        </Suspense>
      )}

      {transparencyModalOpen && (
        <Suspense fallback={<BlueprintLazyFallback variant="drawer" />}>
          <LazyTransparencyModal
            open={transparencyModalOpen}
            onClose={() => setTransparencyModalOpen(false)}
            lang={lang}
            liveSummary={campusPulse.safetyStats}
          />
        </Suspense>
      )}

      {reportModalOpen && (
        <Suspense fallback={<BlueprintLazyFallback variant="drawer" />}>
          <LazyReportModal
            open={reportModalOpen}
            onClose={() => setReportModalOpen(false)}
            onSubmitReport={handleSubmitReport}
          />
        </Suspense>
      )}

      {friendsDrawerOpen && (
        <Suspense fallback={<BlueprintLazyFallback variant="drawer" />}>
          <LazyFriendsDrawer
            open={friendsDrawerOpen}
            onClose={() => setFriendsDrawerOpen(false)}
            userToken={userToken}
            friends={friends}
            onlineMap={friendOnlineMap}
            onRenameFriend={handleRenameFriend}
            onRemoveFriend={handleRemoveFriend}
            onInviteFriend={handleInviteFriend}
            onRestoreBackup={handleRestoreBackup}
            invitePendingToken={invitePendingToken}
            inviteFeedback={inviteFeedback}
          />
        </Suspense>
      )}

      {savedChatsDrawerOpen && (
        <Suspense fallback={<BlueprintLazyFallback variant="drawer" />}>
          <LazySavedChatsDrawer
            open={savedChatsDrawerOpen}
            onClose={() => setSavedChatsDrawerOpen(false)}
            savedChats={savedChats}
            remainingToday={remainingDailySaves}
            onDeleteChat={(chatId) => {
              void localVault.deleteSavedChat(chatId).then((next) => {
                setSavedChats(next);
                tabSyncRef.current?.broadcastSavedChatsUpdated();
              });
            }}
          />
        </Suspense>
      )}

      {screen === 'tong' && tongTable && (
        <Suspense
          fallback={
            <BlueprintLazyFallback
              variant="fullscreen"
              label="Loading টং আড্ডা Table…"
            />
          }
        >
          <LazyTongAddaScreen
            key={tongTable.tableId}
            table={tongTable}
            messages={tongMessages}
            typingSeats={tongTypingSeats}
            isSocketConnected={isSocketConnected}
            theme={theme}
            onToggleTheme={toggleTheme}
            lang={lang}
            onToggleLang={toggleLang}
            tongError={tongError}
            onDismissError={() => setTongError(null)}
            safetyWarning={tongSafetyWarning}
            onDismissSafetyWarning={() => setTongSafetyWarning(null)}
            cooldownUntil={tongCooldownUntil}
            onSendMessage={handleSendTongMessage}
            onTypingChange={handleTongTypingChange}
            onSwitchTable={handleSwitchTongTable}
            onVoteKick={handleVoteKick}
            onLeaveToHome={handleLeaveTongToHome}
            burstParticles={burstParticles}
            onSendReactionBurst={handleSendTongReactionBurst}
            sponsor={SPONSOR_CONFIG}
          />
        </Suspense>
      )}

      {screen === 'legal' && (
        <Suspense
          fallback={
            <BlueprintLazyFallback
              variant="fullscreen"
              label="Loading page…"
            />
          }
        >
          <LazyLegalPageScreen
            slug={legalSlug}
            theme={theme}
            onToggleTheme={toggleTheme}
            lang={lang}
            onToggleLang={toggleLang}
            onNavigateLegal={handleOpenLegal}
            onBackToHome={handleCloseLegal}
            onOpenToolkit={() => handleOpenToolkit('results')}
          />
        </Suspense>
      )}

      {screen === 'toolkit' && (
        <Suspense
          fallback={
            <BlueprintLazyFallback
              variant="fullscreen"
              label="Loading BTEB Student Toolkit…"
            />
          }
        >
          <LazyBtebToolkitScreen
            theme={theme}
            onToggleTheme={toggleTheme}
            lang={lang}
            onToggleLang={toggleLang}
            defaultInstitute={preferences.institute}
            defaultDepartment={preferences.department}
            defaultShift={preferences.shift}
            initialTab={toolkitInitialTab}
            initialInstituteQuery={toolkitInstituteQuery}
            onBackToHome={handleCloseToolkit}
            onOpenGuidePath={handleNavigateGuidePath}
            onStudyWithPeer={handleStudyWithPeerFromToolkit}
            onFlexCardExported={(inst) => {
              socketRef.current?.emit('championship:flex_share', {
                institute: inst,
              });
            }}
          />
        </Suspense>
      )}

      {screen === 'guides' && (
        <Suspense
          fallback={
            <BlueprintLazyFallback
              variant="fullscreen"
              label="Loading BTEB Guides…"
            />
          }
        >
          <LazyBtebGuidesScreen
            activeGuide={activeGuideArticle}
            theme={theme}
            onToggleTheme={toggleTheme}
            lang={lang}
            onToggleLang={toggleLang}
            onNavigateGuidePath={handleNavigateGuidePath}
            onOpenToolkitTab={handleOpenToolkit}
            onBackToHome={handleCloseLegal}
          />
        </Suspense>
      )}

      {screen === 'polytechnic' && activePolytechnicPage && (
        <Suspense
          fallback={
            <BlueprintLazyFallback
              variant="fullscreen"
              label="Loading Polytechnic Hub…"
            />
          }
        >
          <LazyPolytechnicLandingScreen
            page={activePolytechnicPage}
            theme={theme}
            onToggleTheme={toggleTheme}
            lang={lang}
            onToggleLang={toggleLang}
            onBackToHome={handleCloseLegal}
            onCheckInstituteResults={handleCheckInstituteResultsFromLanding}
            onChatWithCampusPeers={handleChatWithCampusPeersFromLanding}
            onOpenToolkitTab={handleOpenToolkit}
            onNavigatePath={handleNavigateProgrammaticPath}
          />
        </Suspense>
      )}

      {screen === 'department' && activeDepartmentPage && (
        <Suspense
          fallback={
            <BlueprintLazyFallback
              variant="fullscreen"
              label="Loading Department Guide…"
            />
          }
        >
          <LazyDepartmentLandingScreen
            page={activeDepartmentPage}
            theme={theme}
            onToggleTheme={toggleTheme}
            lang={lang}
            onToggleLang={toggleLang}
            onBackToHome={handleCloseLegal}
            onFindDeptStudyPartner={handleStudyWithPeerFromToolkit}
            onOpenToolkitTab={handleOpenToolkit}
            onNavigatePath={handleNavigateProgrammaticPath}
          />
        </Suspense>
      )}

      {screen === 'not_found' && (
        <Suspense
          fallback={
            <BlueprintLazyFallback
              variant="fullscreen"
              label="Loading…"
            />
          }
        >
          <LazyNotFoundScreen
            requestedPath={notFoundPath}
            lang={lang}
            onBackToHome={handleCloseLegal}
            onOpenToolkitTab={handleOpenToolkit}
          />
        </Suspense>
      )}

      {tongTopicModalOpen && (
        <Suspense
          fallback={
            <BlueprintLazyFallback
              variant="drawer"
              label="Loading টং আড্ডা Topics…"
            />
          }
        >
          <LazyTongTopicModal
            open={tongTopicModalOpen}
            onClose={() => setTongTopicModalOpen(false)}
            lang={lang}
            theme={theme}
            agreedToRules={agreedToRules}
            onChangeAgreed={setAgreedToRules}
            topicCounts={tongTopicCounts}
            selectedTopic={selectedTongTopic}
            onSelectTopic={setSelectedTongTopic}
            onJoinTopic={handleJoinTongTopic}
            error={tongError}
            onClearError={() => setTongError(null)}
            turnstileSiteKey={TURNSTILE_SITE_KEY}
            turnstileToken={turnstileToken}
            turnstileResetKey={turnstileResetKey}
            onTurnstileToken={(token) => {
              setTurnstileToken(token);
              setTongError(null);
            }}
            onTurnstileExpire={() => setTurnstileToken(null)}
            onTurnstileError={() => {
              setTurnstileToken(null);
              setTongError(
                'Verification check could not load. Please check your connection and try again.',
              );
            }}
          />
        </Suspense>
      )}

      {confessionsDrawerOpen && (
        <Suspense
          fallback={
            <BlueprintLazyFallback
              variant="drawer"
              label="Loading Campus Confessions…"
            />
          }
        >
          <LazyConfessionsDrawer
            open={confessionsDrawerOpen}
            onClose={() => runViewTransition(() => setConfessionsDrawerOpen(false))}
            lang={lang}
            defaultInstitute={preferences.institute}
            defaultDepartment={preferences.department}
            confessions={confessions}
            isSocketConnected={isSocketConnected}
            error={confessionError}
            successNotice={confessionSuccess}
            cooldownUntil={confessionCooldownUntil}
            onClearFeedback={() => {
              setConfessionError(null);
              setConfessionSuccess(null);
            }}
            onPostConfession={handlePostConfession}
            onReactConfession={handleReactConfession}
            onReportConfession={handleReportConfession}
            theme={theme}
            turnstileSiteKey={TURNSTILE_SITE_KEY}
            turnstileToken={turnstileToken}
            turnstileResetKey={turnstileResetKey}
            onTurnstileToken={(token) => {
              setTurnstileToken(token);
              setConfessionError(null);
            }}
            onTurnstileExpire={() => setTurnstileToken(null)}
            onTurnstileError={() => {
              setTurnstileToken(null);
              setConfessionError(
                'Verification check could not load. Please check your connection and try again.',
              );
            }}
          />
        </Suspense>
      )}

      {showdownOpen && (
        <Suspense fallback={null}>
          <LazyCampusShowdownDrawer
            open={showdownOpen}
            lang={lang}
            snapshot={campusPulse.showdown}
            onClose={() => setShowdownOpen(false)}
            onStartChat={
              screen === 'landing' ? handleStartChatting : undefined
            }
          />
        </Suspense>
      )}

      {nightOwlFmOpen && (
        <Suspense fallback={null}>
          <LazyNightOwlFmDrawer
            open={nightOwlFmOpen}
            lang={lang}
            isNightOwl={nightOwl.isNightOwl}
            bstClock={nightOwl.bstClock}
            isPlaying={nightOwl.fm.isPlaying}
            isMuted={nightOwl.fm.isMuted}
            isSupported={nightOwl.fm.isSupported}
            volumes={nightOwl.fm.volumes}
            activePreset={nightOwl.fm.activePreset}
            sleepTimerMinutes={nightOwl.fm.sleepTimerMinutes}
            sleepRemainingMs={nightOwl.fm.sleepRemainingMs}
            sleepFading={nightOwl.fm.sleepFading}
            onClose={() => setNightOwlFmOpen(false)}
            onTogglePlay={nightOwl.fm.togglePlay}
            onToggleMute={nightOwl.fm.toggleMute}
            onChangeChannelVolume={nightOwl.fm.setChannelVolume}
            onSelectPreset={nightOwl.fm.applyPreset}
            onSelectSleepTimer={nightOwl.fm.setSleepTimer}
          />
        </Suspense>
      )}

      {commandPaletteOpen && (
        <Suspense fallback={null}>
          <LazyBlueprintCommandPalette
            open={commandPaletteOpen}
            lang={lang}
            darkMode={theme === 'dark'}
            inActiveChat={screen === 'chat'}
            onClose={() => setCommandPaletteOpen(false)}
            onExecute={handleExecuteCommand}
            onNavigatePath={handleNavigateProgrammaticPath}
          />
        </Suspense>
      )}

      <OfflineIndicator lang={lang} />
    </>
  );
}
