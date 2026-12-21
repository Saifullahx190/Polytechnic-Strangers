import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import {
  DEFAULT_PREFERENCES,
  type AppScreen,
  type CampusRevealPayload,
  type ChatMessage,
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
import type {
  RoomGameClientView,
  RoomGameType,
  TruthOrDareSpinChoice,
  VibeCheckPick,
} from './shared/miniGames';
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
import {
  playLeaveSound,
  playMatchSound,
  playMessageSound,
  playStampSound,
} from './utils/sound';
import {
  E2EE_MAX_REPORT_SNIPPETS,
  computeSessionFingerprint,
  decryptMessageEnvelope,
  deriveSharedAesKey,
  encryptMessageEnvelope,
  generateEphemeralKeyPair,
  isValidEcdhPublicJwk,
  isValidEncryptedEnvelope,
  isWebCryptoE2eeSupported,
  type E2eePublicJwk,
  type E2eeSessionView,
  type ReportSnippetInput,
} from './shared/e2ee';
import {
  deleteSavedChat,
  getRemainingDailySaves,
  loadFriends,
  loadOrCreateUserToken,
  loadSavedChats,
  persistUserToken,
  saveChatLocally,
  saveFriends,
} from './utils/localStorageVault';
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
const loadClientSafetyFilter = () => import('../server/safetyFilter');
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
import { isToolkitLocation } from './shared/btebToolkit';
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
  const { theme, toggleTheme } = useTheme();
  const { lang, toggleLang } = useLanguage();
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

  const [screen, setScreen] = useState<AppScreen>(() => {
    if (
      typeof window !== 'undefined' &&
      window.location.pathname !== '/admin' &&
      isToolkitLocation(
        window.location.pathname,
        window.location.search,
        window.location.hash,
      )
    ) {
      return 'toolkit';
    }
    return 'landing';
  });

  const [toolkitInitialTab, setToolkitInitialTab] = useState<ToolkitTab>(() => {
    if (typeof window === 'undefined') return 'cgpa';
    const hash = window.location.hash.replace(/^#/, '').toLowerCase();
    const view = new URLSearchParams(window.location.search)
      .get('view')
      ?.toLowerCase();
    return hash === 'flex' || view === 'flex' ? 'flex' : 'cgpa';
  });

  useEffect(() => {
    const syncRouteFromUrl = () => {
      const admin = window.location.pathname === '/admin';
      setIsAdminRoute(admin);
      if (admin) return;
      if (
        isToolkitLocation(
          window.location.pathname,
          window.location.search,
          window.location.hash,
        )
      ) {
        const hash = window.location.hash.replace(/^#/, '').toLowerCase();
        const view = new URLSearchParams(window.location.search)
          .get('view')
          ?.toLowerCase();
        setToolkitInitialTab(hash === 'flex' || view === 'flex' ? 'flex' : 'cgpa');
        setScreen('toolkit');
      } else if (screenRef.current === 'toolkit') {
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

  const socketRef = useRef<Socket | null>(null);
  const soundEnabledRef = useRef<boolean>(soundEnabled);
  const screenRef = useRef<AppScreen>(screen);
  const preferencesRef = useRef<MatchPreferences>(preferences);
  const userTokenRef = useRef<string>(userToken);
  const friendsRef = useRef<FriendRecord[]>(friends);
  const turnstileTokenRef = useRef<string | null>(turnstileToken);
  const roomGameRef = useRef<RoomGameClientView | null>(roomGame);
  const sessionStartedAtRef = useRef<number>(Date.now());
  const sessionGameWinsRef = useRef<number>(0);
  const messagesRef = useRef<ChatMessage[]>([]);
  const safetyFilterModRef = useRef<typeof import('../server/safetyFilter') | null>(
    null,
  );
  const clientSafetyStrikesRef = useRef<number>(0);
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
    friendsRef.current = friends;
    saveFriends(friends);
    socketRef.current?.emit('friends:watch', {
      friendTokens: friends.map((f) => f.token),
    });
  }, [friends]);

  // Periodically refresh auto-expiring saved chats when opening drawer
  useEffect(() => {
    if (!savedChatsDrawerOpen) return;
    setSavedChats(loadSavedChats());
    setRemainingDailySaves(getRemainingDailySaves());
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
  }, []);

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
        await flushPendingOutgoingE2ee(roomId, 'fallback');
      }
    },
    [deliverIncomingChatMessage, flushPendingOutgoingE2ee],
  );

  const startE2eeHandshake = useCallback(
    async (roomId: string) => {
      wipeE2eeSession();
      e2eeRef.current.roomId = roomId;

      // Warm up client-side pre-send safety filter alongside keypair generation
      if (!safetyFilterModRef.current) {
        void loadClientSafetyFilter()
          .then((mod) => {
            safetyFilterModRef.current = mod;
          })
          .catch(() => {});
      }

      if (!isWebCryptoE2eeSupported()) {
        e2eeRef.current.status = 'fallback';
        setE2eeSession({
          status: 'fallback',
          fingerprint: null,
          fallbackReason:
            'Your browser does not support Web Crypto subtle API — using standard TLS.',
        });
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
        socketRef.current?.emit('chat:e2ee_pubkey', {
          roomId,
          unsupported: true,
        });
        await flushPendingOutgoingE2ee(roomId, 'fallback');
      }
    },
    [finalizeE2eeKeyAgreement, flushPendingOutgoingE2ee, wipeE2eeSession],
  );

  const resetActiveRoomState = useCallback(
    (nextMatchInfo: MatchInfo | null) => {
      wipeE2eeSession();
      clientSafetyStrikesRef.current = 0;
      sessionStartedAtRef.current = Date.now();
      sessionGameWinsRef.current = 0;
      setMatchInfo(nextMatchInfo);
      setMessages([]);
      setMessageCounts({ you: 0, stranger: 0 });
      setFriendRequestState('idle');
      setRevealState('idle');
      setCampusReveal(null);
      setRoomGame(null);
      setGameDrawerOpen(false);
      setSketchStrokes([]);
      setSketchpadOpen(false);
      setChemistry(computeChemistryState(0));
      setActionFeedback(null);
      setStrangerTyping(false);
      setStrangerDisconnected(false);
      setDisconnectNotice(null);
      setChatError(null);
      setSafetyWarning(null);
      setReportModalOpen(false);
    },
    [wipeE2eeSession],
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

    socket.on('connect', () => {
      setIsSocketConnected(true);
      socket.emit('stats:request');
      socket.emit('preferences:update', {
        preferences: preferencesRef.current,
      });
      socket.emit('identity:register', {
        token: userTokenRef.current,
        friendTokens: friendsRef.current.map((f) => f.token),
      });
      if (screenRef.current === 'matching') {
        socket.emit('queue:join', {
          preferences: preferencesRef.current,
          turnstileToken: turnstileTokenRef.current ?? undefined,
        });
      }
    });

    socket.on('disconnect', () => {
      setIsSocketConnected(false);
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
      setScreen('tong');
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
      resetActiveRoomState(info);
      setFriendsDrawerOpen(false);
      setSavedChatsDrawerOpen(false);
      setConfessionsDrawerOpen(false);
      setTongTopicModalOpen(false);
      setIncomingInvite(null);
      setInvitePendingToken(null);
      setInviteFeedback(null);
      setScreen('chat');
      playMatchSound(soundEnabledRef.current);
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
        setChemistry(state);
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
      setGameDrawerOpen(false);
      setSketchpadOpen(true);
    });

    socket.on('sketch:cleared', () => {
      setSketchStrokes([]);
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
      if (wonTtt || wonTrivia || wonTyping) {
        sessionGameWinsRef.current += 1;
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
      if (newlySpunTod || newlyRevealedVibe) {
        playStampSound(soundEnabledRef.current);
      }

      setRoomGame(state);
      if (hadNoGame || switchedType) {
        setSketchpadOpen(false);
        setGameDrawerOpen(true);
      }
    });

    socket.on('game:closed', () => {
      setRoomGame(null);
      setGameDrawerOpen(false);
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
        setFriendRequestState('idle');
        setRevealState((prev) => (prev === 'revealed' ? 'revealed' : 'idle'));
        wipeE2eeSession();
        setDisconnectNotice(
          payload?.reason === 'reported'
            ? 'This chat has been closed.'
            : payload?.reason === 'blocked'
              ? 'This chat has been ended.'
              : 'Stranger has disconnected. This conversation has been cleared.',
        );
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
      wipeE2eeSession();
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
    resetActiveRoomState,
    startE2eeHandshake,
    finalizeE2eeKeyAgreement,
    flushPendingOutgoingE2ee,
    deliverIncomingChatMessage,
    wipeE2eeSession,
  ]);

  // Keep page <title> and canonical link aligned with SPA route
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const isToolkit = !isAdminRoute && screen === 'toolkit';
    document.title = isAdminRoute
      ? 'Moderation Admin — Polytechnic Strangers'
      : isToolkit
        ? 'BTEB CGPA Calculator (Probidhan 2022 & 2016) & Polytechnic ID Card — Polytechnic Strangers'
        : 'Polytechnic Strangers — Anonymous Campus Chat, Tong Adda & BTEB CGPA Calculator';

    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonical) {
      canonical.href = isToolkit
        ? 'https://polytechnicstrangers.bd/toolkit'
        : 'https://polytechnicstrangers.bd/';
    }
  }, [isAdminRoute, screen]);

  const enterMatchmaking = useCallback(() => {
    resetActiveRoomState(null);
    setQueueError(null);
    setScreen('matching');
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

  const handleCancelMatching = useCallback(() => {
    socketRef.current?.emit('queue:leave');
    setScreen('landing');
  }, []);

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

      let outgoingText = check.text;
      let flaggedBlur = false;
      let blurReason: string | null = null;
      let triggered = false;

      // Pre-send client-side safety screening for E2EE rooms (keeps phone/link/slur masking + Auto-Blur Shield intact)
      if (useE2ee && safetyFilterModRef.current) {
        const screened = safetyFilterModRef.current.filterMessageWithServerRules(
          check.text,
        );
        outgoingText = screened.sanitizedText;
        flaggedBlur = screened.flaggedBlur;
        blurReason = screened.blurReason;
        triggered = screened.triggered;

        if (screened.triggered) {
          clientSafetyStrikesRef.current = Math.min(
            safetyFilterModRef.current.STRIKE_LIMIT,
            clientSafetyStrikesRef.current + 1,
          );
          setSafetyWarning({
            message: safetyFilterModRef.current.SAFETY_WARNING_MESSAGE,
            strikes: clientSafetyStrikesRef.current,
            maxStrikes: safetyFilterModRef.current.STRIKE_LIMIT,
            cooldownUntil: null,
            action: 'warning',
          });
        }
      }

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
          text: outgoingText,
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
        if (session.status === 'active' && session.aesKey) {
          void encryptMessageEnvelope(
            session.aesKey,
            {
              text: outgoingText,
              replyText,
              flaggedBlur,
              blurReason,
            },
            activeRoomId,
          )
            .then((envelope) => {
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
            })
            .catch(() => {
              if (e2eeRef.current.roomId !== activeRoomId) return;
              socketRef.current?.emit('chat:message', {
                clientMessageId,
                text: outgoingText,
                replyToId,
              });
            });
        } else {
          // Handshake still finishing (~10ms): queue briefly so first message is also E2EE
          session.pendingOutgoing.push({
            clientMessageId,
            text: outgoingText,
            replyToId,
            replyText,
            flaggedBlur,
            blurReason,
            triggered,
          });
        }
        return true;
      }

      socketRef.current?.emit('chat:message', {
        clientMessageId,
        text: outgoingText,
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
    setScreen('landing');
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
      const url = buildCampusInviteUrl(origin, targetInstitute, mode);
      if (!url) return;

      const result = await shareOrCopyCampusInvite({
        url,
        institute: targetInstitute,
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

  const handleToggleSketchpad = useCallback(() => {
    setSketchpadOpen((prev) => {
      const next = !prev;
      if (next) setGameDrawerOpen(false);
      return next;
    });
  }, []);

  const handleEmitStroke = useCallback((stroke: SketchStroke) => {
    setSketchStrokes((prev) => {
      const next = [...prev, stroke];
      return next.length > MAX_ROOM_STROKES
        ? next.slice(next.length - MAX_ROOM_STROKES)
        : next;
    });
    socketRef.current?.emit('sketch:stroke', stroke);
  }, []);

  const handleClearSketchpad = useCallback(() => {
    setSketchStrokes([]);
    socketRef.current?.emit('sketch:clear');
  }, []);

  const handleSendStamp = useCallback((stampId: VibeStampId) => {
    socketRef.current?.emit('chat:stamp', { stampId });
  }, []);

  const handleNextStranger = useCallback(() => {
    wipeE2eeSession();
    socketRef.current?.emit('chat:leave');
    enterMatchmaking();
  }, [enterMatchmaking, wipeE2eeSession]);

  const handleBlockStranger = useCallback(() => {
    wipeE2eeSession();
    socketRef.current?.emit('chat:block');
    setStrangerTyping(false);
    setStrangerDisconnected(true);
    setDisconnectNotice(
      'Stranger blocked for this session. You will not be re-matched.',
    );
  }, [wipeE2eeSession]);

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
      socketRef.current?.emit('chat:report', {
        reason,
        reportSnippets: reportSnippets.length > 0 ? reportSnippets : undefined,
      });
      setReportModalOpen(false);
      enterMatchmaking();
    },
    [enterMatchmaking, wipeE2eeSession],
  );

  const handleOpenToolkit = useCallback((tab: ToolkitTab = 'cgpa') => {
    setToolkitInitialTab(tab);
    setScreen('toolkit');
    if (typeof window !== 'undefined' && window.location.pathname !== '/toolkit') {
      try {
        window.history.pushState(null, '', '/toolkit');
      } catch {
        // Ignore history restrictions in sandboxed environments
      }
    }
  }, []);

  const handleCloseToolkit = useCallback(() => {
    setScreen('landing');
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

  const handleLeaveToHome = useCallback(() => {
    socketRef.current?.emit('chat:leave');
    socketRef.current?.emit('queue:leave');
    resetActiveRoomState(null);
    setScreen('landing');
  }, [resetActiveRoomState]);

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
    const res = saveChatLocally(messages, currentContextLine);
    if (!res.ok) {
      setChatError(res.error);
      return;
    }
    setSavedChats(loadSavedChats());
    setRemainingDailySaves(res.remainingToday);
    setActionFeedback(
      `Saved on this device for 24 hours (${res.remainingToday} saves left today).`,
    );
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
        });
        if (ok) {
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
          onShareCampusInvite={() => void handleShareCampusInvite()}
          onOpenTransparency={() => setTransparencyModalOpen(true)}
          confessionsCount={confessions.length}
          onOpenConfessions={() => {
            setConfessionError(null);
            setConfessionSuccess(null);
            setConfessionsDrawerOpen(true);
            socketRef.current?.emit('confessions:request');
          }}
          tongActiveCount={tongTopicCounts.totalActive}
          onOpenTongAdda={() => {
            setTongError(null);
            setTongTopicModalOpen(true);
          }}
          onOpenToolkit={() => handleOpenToolkit('cgpa')}
          sponsor={SPONSOR_CONFIG}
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
          sponsor={SPONSOR_CONFIG}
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
            onToggleGameDrawer={() =>
              setGameDrawerOpen((prev) => {
                const next = !prev;
                if (next) setSketchpadOpen(false);
                return next;
              })
            }
            onCollapseGameDrawer={() => setGameDrawerOpen(false)}
            onStartGame={handleStartGame}
            onTicTacToeMove={handleTicTacToeMove}
            onTriviaAnswer={handleTriviaAnswer}
            onTypingProgress={handleTypingProgress}
            onTruthOrDareSpin={handleTruthOrDareSpin}
            onVibeCheckAnswer={handleVibeCheckAnswer}
            onGameRematch={handleGameRematch}
            onCloseGameForRoom={handleCloseGameForRoom}
            lang={lang}
            onToggleLang={toggleLang}
            chemistry={chemistry}
            onSendStamp={handleSendStamp}
            sketchStrokes={sketchStrokes}
            sketchpadOpen={sketchpadOpen}
            onToggleSketchpad={handleToggleSketchpad}
            onCollapseSketchpad={() => setSketchpadOpen(false)}
            onEmitStroke={handleEmitStroke}
            onClearSketchpad={handleClearSketchpad}
            isNightOwl={nightOwl.isNightOwl}
            rainPlaying={nightOwl.rainPlaying}
            onToggleRain={nightOwl.toggleRain}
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
            onDeleteChat={(chatId) => setSavedChats(deleteSavedChat(chatId))}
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
            onBackToHome={handleCloseToolkit}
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
            onClose={() => setConfessionsDrawerOpen(false)}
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

      <OfflineIndicator lang={lang} />
    </>
  );
}
