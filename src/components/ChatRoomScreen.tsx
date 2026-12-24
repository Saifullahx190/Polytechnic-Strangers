import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  Award,
  Ban,
  BarChart2,
  Bookmark,
  Building2,
  Check,
  Code2,
  Coffee,
  Command,
  Cpu,
  Flag,
  Flame,
  GraduationCap,
  Headphones,
  ImageDown,
  Languages,
  LifeBuoy,
  Link2,
  Lock,
  LogOut,
  Mic,
  Moon,
  MoreVertical,
  PenTool,
  Plus,
  Send,
  Share2,
  ShieldAlert,
  ShieldCheck,
  SkipForward,
  Sparkles,
  Sun,
  Timer,
  UserPlus,
  Vibrate,
  Volume2,
  VolumeX,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import { formatLatencyMs, getEngineLatencyTier } from '../shared/blueprintOs';
import {
  FRIEND_UNLOCK_THRESHOLD,
  MAX_DAILY_SAVES,
  MAX_MESSAGE_LENGTH,
  type CampusRevealPayload,
  type ChatMessage,
  type Department,
  type MatchInfo,
  type MessageCounts,
  type QuickReaction,
  type SafetyWarningPayload,
} from '../shared/constants';
import { getDepartmentAccent } from '../shared/departmentTheme';
import { ANY_INSTITUTE } from '../shared/institutes';
import type {
  RoomGameClientView,
  RoomGameType,
  RpsMove,
  TruthOrDareSpinChoice,
  VibeCheckPick,
  VivaDepartmentId,
  WyrPick,
} from '../shared/miniGames';
import {
  getAddaStreakRank,
  type AddaStreakRank,
} from '../shared/championship';
import {
  DEFAULT_ADDA_PASSPORT,
  STORY_CARD_BORDER_ACCENTS,
  getPassportStreakRank,
  isStoryCardAccentUnlocked,
  type AddaPassportData,
  type StoryCardBorderAccentId,
} from '../shared/addaPassport';
import {
  CHEMISTRY_STAMP_UNLOCK_POINTS,
  VIBE_STAMPS,
  type ChemistryState,
  type VibeStampId,
} from '../shared/chemistry';
import type { SketchStroke } from '../shared/sketchpad';
import type { E2eeSessionView } from '../shared/e2ee';
import { getUiStrings, type UiLanguage } from '../shared/i18n';
import {
  getLatestSeenMessageId,
  getLatestStrangerMessageId,
} from '../shared/receipts';
import { formatCountdown, truncateSnippet } from '../shared/validation';
import { computeMessageGroupPosition } from '../shared/messageGrouping';
import type { ThemeMode } from '../hooks/useTheme';
import { useVisualViewport } from '../hooks/useVisualViewport';
import { triggerHaptic } from '../utils/haptics';
import { MessageBubble } from './MessageBubble';
import { CampusRevealCard } from './CampusRevealCard';
import { BlueprintLazyFallback } from './BlueprintLazyFallback';
import {
  ReactionBurstBar,
  ReactionBurstOverlay,
} from './ReactionBurstOverlay';
import type { PomodoroClientState } from '../shared/pomodoro';
import type {
  ReactionBurstEmoji,
  ReactionBurstParticle,
} from '../shared/reactionBursts';
import type { SponsorConfig } from '../shared/sponsor';
import {
  INITIAL_WALKIE_STATE,
  type VoiceMaskMode,
  type WalkieTalkieRoomState,
} from '../shared/walkieTalkie';
import {
  INITIAL_CODEPAD_STATE,
  INITIAL_LOGIC_LAB_STATE,
  type CodepadState,
  type LogicLabState,
} from '../shared/engineeringLab';
import { CooldownPauseCard } from './CooldownPauseCard';
import { VibeChemistryStrip } from './VibeTagPicker';
import type { VibeMatchPreview } from '../shared/vibeMatch';
import type {
  SchematicDeltaPacket,
  SchematicElement,
} from '../shared/blueprintSchematic';

const LazyMiniGameDrawer = lazy(() =>
  import('./MiniGameDrawer').then((m) => ({
    default: m.MiniGameDrawer,
  })),
);

const LazyPomodoroSprintPanel = lazy(() => import('./PomodoroSprintPanel'));

const LazyWalkieTalkieComposer = lazy(() =>
  import('./WalkieTalkieComposer').then((m) => ({
    default: m.WalkieTalkieComposer,
  })),
);

const LazyBlueprintSchematicCanvas = lazy(
  () => import('./BlueprintSchematicCanvas'),
);

export type FriendRequestState =
  | 'idle'
  | 'sent'
  | 'received'
  | 'accepted'
  | 'declined';

export type RevealRequestState =
  | 'idle'
  | 'sent'
  | 'received'
  | 'revealed'
  | 'declined';

interface ChatRoomScreenProps {
  matchInfo: MatchInfo;
  isSocketConnected: boolean;
  userDepartment: Department;
  userInstitute: string;
  messages: ChatMessage[];
  strangerTyping: boolean;
  strangerDisconnected: boolean;
  e2eeSession: E2eeSessionView;
  disconnectNotice: string | null;
  chatError: string | null;
  onDismissError: () => void;
  safetyWarning: SafetyWarningPayload | null;
  onDismissSafetyWarning: () => void;
  cooldownUntil: number | null;
  onCooldownComplete: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  hapticsEnabled: boolean;
  onToggleHaptics: () => void;
  smartQuickReplies: string[];
  theme: ThemeMode;
  onToggleTheme: () => void;
  onSendMessage: (text: string, replyToId?: string) => boolean;
  onTypingChange: (isTyping: boolean) => void;
  onReact: (messageId: string, emoji: QuickReaction) => void;
  onMarkSeen: (lastMessageId: string) => void;
  onNextStranger: () => void;
  onOpenReportModal: () => void;
  onBlockStranger: () => void;
  onLeaveToHome: () => void;
  onOpenRules: (tab: 'rules' | 'privacy') => void;
  onOpenHelp: () => void;
  messageCounts: MessageCounts;
  friendRequestState: FriendRequestState;
  isAlreadyFriend: boolean;
  onSendFriendRequest: () => void;
  onAcceptFriendRequest: () => void;
  onDeclineFriendRequest: () => void;
  onSaveChatLocally: () => void;
  onSaveChatAsPicture: () => void;
  onExportStoryCard: () => void;
  onShareCampusInvite: (instituteOverride?: string) => void;
  remainingDailySaves: number;
  actionFeedback: string | null;
  onDismissActionFeedback: () => void;
  // Flagship Polytechnic Features
  onTriggerIcebreaker: () => void;
  revealState: RevealRequestState;
  campusReveal: CampusRevealPayload | null;
  onRequestReveal: () => void;
  onDeclineReveal: () => void;
  roomGame: RoomGameClientView | null;
  gameDrawerOpen: boolean;
  onToggleGameDrawer: () => void;
  onCollapseGameDrawer: () => void;
  onStartGame: (gameType: RoomGameType) => void;
  onTicTacToeMove: (cellIndex: number) => void;
  onTriviaAnswer: (optionIndex: number) => void;
  onTypingProgress: (typedText: string) => void;
  onTruthOrDareSpin: (choice?: TruthOrDareSpinChoice) => void;
  onVibeCheckAnswer: (questionIndex: number, pick: VibeCheckPick) => void;
  onRpsMove: (move: RpsMove) => void;
  onRpsNext: () => void;
  onReflexTap: () => void;
  onWyrPick: (pick: WyrPick) => void;
  onWyrNext: () => void;
  onPictionaryGuess: (guess: string) => void;
  onPictionaryNext: () => void;
  onHangmanSetWord: (payload: {
    mode: 'preset' | 'custom';
    presetId?: string;
    word?: string;
    hint?: string;
  }) => void;
  onHangmanGuess: (letter: string) => void;
  onVivaPickDept: (dept: VivaDepartmentId) => void;
  onVivaAnswer: (optionIndex: number) => void;
  onGameRematch: () => void;
  onCloseGameForRoom: () => void;
  // V2 Features: Language, Adda Chemistry, Vibe Stamps, Blueprint Sketchpad, WebRTC P2P
  lang: UiLanguage;
  onToggleLang: () => void;
  chemistry: ChemistryState;
  sessionStartedAt: number;
  onSendStamp: (stampId: VibeStampId) => void;
  sketchStrokes: SketchStroke[];
  sketchpadOpen: boolean;
  isP2pActive: boolean;
  remoteCursor: { x: number; y: number } | null;
  onToggleSketchpad: () => void;
  onCollapseSketchpad: () => void;
  onEmitStroke: (stroke: SketchStroke) => void;
  onEmitCursor: (cursor: { x: number; y: number } | null) => void;
  onClearSketchpad: () => void;
  isNightOwl: boolean;
  rainPlaying: boolean;
  onToggleRain: () => void;
  onOpenNightOwlFm?: () => void;
  // V4 Prompt 7: Synced 25/5 Pomodoro Study Sprint & 60fps GPU Reaction Bursts
  pomodoroState: PomodoroClientState | null;
  wakeLockActive: boolean;
  onStartPomodoro: () => void;
  onRepeatPomodoro: () => void;
  onEndPomodoro: () => void;
  burstParticles: readonly ReactionBurstParticle[];
  onSendReactionBurst: (emoji: ReactionBurstEmoji) => void;
  walkieState?: WalkieTalkieRoomState;
  onToggleWalkieTalkie?: (enabled: boolean) => void;
  onSendVoiceClip?: (params: {
    blob: Blob;
    durationMs: number;
    voiceMask: VoiceMaskMode;
    waveform: number[];
  }) => Promise<{ ok: true } | { ok: false; error: string }>;
  codepadOpen?: boolean;
  codepadState?: CodepadState;
  codepadError?: string | null;
  onOpenCodepad?: () => void;
  onCollapseCodepad?: () => void;
  onChangeCodepad?: (next: CodepadState) => void;
  logicLabOpen?: boolean;
  logicLabState?: LogicLabState;
  onOpenLogicLab?: () => void;
  onCollapseLogicLab?: () => void;
  onChangeLogicLab?: (next: LogicLabState) => void;
  passport?: AddaPassportData;
  onSelectPassportAccent?: (accentId: StoryCardBorderAccentId) => void;
  onOpenTongFromPostChat?: () => void;
  onOpenPollFromPostChat?: () => void;
  onOpenToolkitFromPostChat?: () => void;
  sponsor?: SponsorConfig | null;
  wsLatencyMs?: number | null;
  highShieldMode?: boolean;
  onOpenCommandPalette?: () => void;
  vibeMatchPreview?: VibeMatchPreview | null;
  schematicOpen?: boolean;
  schematicElements?: readonly SchematicElement[];
  onOpenSchematic?: () => void;
  onCloseSchematic?: () => void;
  onEmitSchematicDelta?: (packet: SchematicDeltaPacket) => void;
}

export function ChatRoomScreen({
  matchInfo,
  isSocketConnected,
  userDepartment,
  userInstitute,
  messages,
  strangerTyping,
  strangerDisconnected,
  e2eeSession,
  disconnectNotice,
  chatError,
  onDismissError,
  safetyWarning,
  onDismissSafetyWarning,
  cooldownUntil,
  onCooldownComplete,
  soundEnabled,
  onToggleSound,
  hapticsEnabled,
  onToggleHaptics,
  smartQuickReplies,
  theme,
  onToggleTheme,
  onSendMessage,
  onTypingChange,
  onReact,
  onMarkSeen,
  onNextStranger,
  onOpenReportModal,
  onBlockStranger,
  onLeaveToHome,
  onOpenRules,
  onOpenHelp,
  messageCounts,
  friendRequestState,
  isAlreadyFriend,
  onSendFriendRequest,
  onAcceptFriendRequest,
  onDeclineFriendRequest,
  onSaveChatLocally,
  onSaveChatAsPicture,
  onExportStoryCard,
  onShareCampusInvite,
  remainingDailySaves,
  actionFeedback,
  onDismissActionFeedback,
  onTriggerIcebreaker,
  revealState,
  campusReveal,
  onRequestReveal,
  onDeclineReveal,
  roomGame,
  gameDrawerOpen,
  onToggleGameDrawer,
  onCollapseGameDrawer,
  onStartGame,
  onTicTacToeMove,
  onTriviaAnswer,
  onTypingProgress,
  onTruthOrDareSpin,
  onVibeCheckAnswer,
  onRpsMove,
  onRpsNext,
  onReflexTap,
  onWyrPick,
  onWyrNext,
  onPictionaryGuess,
  onPictionaryNext,
  onHangmanSetWord,
  onHangmanGuess,
  onVivaPickDept,
  onVivaAnswer,
  onGameRematch,
  onCloseGameForRoom,
  lang,
  onToggleLang,
  chemistry,
  sessionStartedAt,
  onSendStamp,
  sketchStrokes,
  sketchpadOpen,
  isP2pActive,
  remoteCursor,
  onToggleSketchpad,
  onCollapseSketchpad,
  onEmitStroke,
  onEmitCursor,
  onClearSketchpad,
  isNightOwl,
  rainPlaying,
  onToggleRain,
  onOpenNightOwlFm,
  pomodoroState,
  wakeLockActive,
  onStartPomodoro,
  onRepeatPomodoro,
  onEndPomodoro,
  burstParticles,
  onSendReactionBurst,
  walkieState = INITIAL_WALKIE_STATE,
  onToggleWalkieTalkie,
  onSendVoiceClip,
  codepadOpen = false,
  codepadState = INITIAL_CODEPAD_STATE,
  codepadError = null,
  onOpenCodepad,
  onCollapseCodepad,
  onChangeCodepad,
  logicLabOpen = false,
  logicLabState = INITIAL_LOGIC_LAB_STATE,
  onOpenLogicLab,
  onCollapseLogicLab,
  onChangeLogicLab,
  passport = DEFAULT_ADDA_PASSPORT,
  onSelectPassportAccent,
  onOpenTongFromPostChat,
  onOpenPollFromPostChat,
  onOpenToolkitFromPostChat,
  sponsor = null,
  wsLatencyMs = null,
  highShieldMode = false,
  onOpenCommandPalette,
  vibeMatchPreview = null,
  schematicOpen = false,
  schematicElements = [],
  onOpenSchematic,
  onCloseSchematic,
  onEmitSchematicDelta,
}: ChatRoomScreenProps) {
  const s = getUiStrings(lang);
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [openPickerId, setOpenPickerId] = useState<string | null>(null);
  const [confirmNext, setConfirmNext] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [e2eePopoverOpen, setE2eePopoverOpen] = useState(false);
  const [stampsTrayOpen, setStampsTrayOpen] = useState(false);
  const [vibeBurstOpen, setVibeBurstOpen] = useState(false);
  const [toolsTrayOpen, setToolsTrayOpen] = useState(false);
  const [vibePreviewDismissed, setVibePreviewDismissed] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [showNewMessageBtn, setShowNewMessageBtn] = useState(false);

  const mainScrollRef = useRef<HTMLElement | null>(null);
  const isNearBottomRef = useRef<boolean>(true);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const e2eePopoverRef = useRef<HTMLDivElement | null>(null);
  const typingTimerRef = useRef<number | null>(null);
  const isTypingRef = useRef(false);
  const lastMarkedSeenIdRef = useRef<string | null>(null);

  // Sync mobile virtual keyboard height with CSS custom properties
  useVisualViewport(true);

  // Dynamic Department Accent Color for this active session
  const sessionDepartment =
    campusReveal?.stranger.department ||
    matchInfo.matchedDepartment ||
    matchInfo.strangerDepartment ||
    userDepartment;
  const sessionAccent = getDepartmentAccent(sessionDepartment);

  // Reset local room UI state defensively whenever roomId changes
  useEffect(() => {
    setDraft('');
    setReplyTo(null);
    setOpenPickerId(null);
    setConfirmNext(false);
    setMenuOpen(false);
    setStampsTrayOpen(false);
    setVibeBurstOpen(false);
    setToolsTrayOpen(false);
    setVibePreviewDismissed(false);
    setShowNewMessageBtn(false);
    isNearBottomRef.current = true;
    isTypingRef.current = false;
    lastMarkedSeenIdRef.current = null;
    if (typingTimerRef.current) {
      window.clearTimeout(typingTimerRef.current);
      typingTimerRef.current = null;
    }
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
    setE2eePopoverOpen(false);
  }, [matchInfo.roomId]);

  useEffect(() => {
    if (strangerDisconnected) {
      setToolsTrayOpen(false);
    }
  }, [strangerDisconnected]);

  useEffect(() => {
    if (!toolsTrayOpen) return;
    const onEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setToolsTrayOpen(false);
    };
    window.addEventListener('keydown', onEscape);
    return () => window.removeEventListener('keydown', onEscape);
  }, [toolsTrayOpen]);

  const hasActiveChatTool = Boolean(
    gameDrawerOpen ||
      roomGame ||
      sketchpadOpen ||
      codepadOpen ||
      logicLabOpen ||
      schematicOpen ||
      pomodoroState ||
      walkieState.active ||
      walkieState.peerEnabled ||
      walkieState.youEnabled ||
      stampsTrayOpen ||
      vibeBurstOpen,
  );

  useEffect(() => {
    if (!e2eePopoverOpen) return;
    const handleMouseDown = (e: MouseEvent) => {
      if (
        e2eePopoverRef.current &&
        !e2eePopoverRef.current.contains(e.target as Node)
      ) {
        setE2eePopoverOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setE2eePopoverOpen(false);
      }
    };
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [e2eePopoverOpen]);

  const latestSeenMessageId = getLatestSeenMessageId(messages);
  const latestStrangerMessageId = getLatestStrangerMessageId(messages);

  // Emit message_seen whenever the chat tab is visible and focused
  useEffect(() => {
    const tryMarkSeen = () => {
      if (
        strangerDisconnected ||
        !isSocketConnected ||
        !latestStrangerMessageId
      ) {
        return;
      }
      if (lastMarkedSeenIdRef.current === latestStrangerMessageId) return;
      if (
        typeof document !== 'undefined' &&
        document.visibilityState === 'visible' &&
        document.hasFocus()
      ) {
        lastMarkedSeenIdRef.current = latestStrangerMessageId;
        onMarkSeen(latestStrangerMessageId);
      }
    };

    tryMarkSeen();
    window.addEventListener('focus', tryMarkSeen);
    document.addEventListener('visibilitychange', tryMarkSeen);
    return () => {
      window.removeEventListener('focus', tryMarkSeen);
      document.removeEventListener('visibilitychange', tryMarkSeen);
    };
  }, [
    latestStrangerMessageId,
    strangerDisconnected,
    isSocketConnected,
    matchInfo.roomId,
    onMarkSeen,
  ]);

  const handleMessageListScroll = useCallback(() => {
    const el = mainScrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom <= 140;
    isNearBottomRef.current = nearBottom;
    if (nearBottom) {
      setShowNewMessageBtn(false);
    }
  }, []);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    messagesEndRef.current?.scrollIntoView({ behavior });
    isNearBottomRef.current = true;
    setShowNewMessageBtn(false);
  }, []);

  const latestMessagesRef = useRef(messages);
  latestMessagesRef.current = messages;

  // Smart auto-scroll: only snap when a new message arrives (never thrash on seen receipts or reactions)
  useEffect(() => {
    const currentMessages = latestMessagesRef.current;
    const lastMessage = currentMessages[currentMessages.length - 1];
    const userJustSent = lastMessage?.sender === 'you';
    const shouldSnap =
      isNearBottomRef.current || userJustSent || strangerDisconnected;
    if (shouldSnap) {
      messagesEndRef.current?.scrollIntoView({
        behavior: currentMessages.length <= 1 ? 'auto' : 'smooth',
      });
      setShowNewMessageBtn(false);
    } else if (currentMessages.length > 0) {
      setShowNewMessageBtn(true);
    }
  }, [
    messages.length,
    strangerTyping,
    strangerDisconnected,
    campusReveal,
    gameDrawerOpen,
  ]);

  // Auto-reset "Really?" double-tap confirmation after 4 seconds
  useEffect(() => {
    if (!confirmNext) return;
    const timer = window.setTimeout(() => setConfirmNext(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmNext]);

  // Close menu on outside click or Escape
  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

  // Reset typing timeout on unmount
  useEffect(() => {
    return () => {
      if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    };
  }, []);

  // Tick countdown timer while in temporary safety cooldown
  useEffect(() => {
    if (!cooldownUntil) return;
    setNowMs(Date.now());
    const interval = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= cooldownUntil) {
        window.clearInterval(interval);
        onCooldownComplete();
      }
    }, 500);
    return () => window.clearInterval(interval);
  }, [cooldownUntil, onCooldownComplete]);

  // Live Adda Streak Rank progression (2m -> 5m -> 10m -> 20m) with strict timer cleanup
  const [addaStreakRank, setAddaStreakRank] = useState<AddaStreakRank | null>(
    () => getAddaStreakRank(Date.now() - sessionStartedAt),
  );
  const [streakToast, setStreakToast] = useState<AddaStreakRank | null>(null);
  const highestStreakIdRef = useRef<string | null>(
    getAddaStreakRank(Date.now() - sessionStartedAt)?.id ?? null,
  );
  const streakToastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const initial = getAddaStreakRank(Date.now() - sessionStartedAt);
    setAddaStreakRank(initial);
    highestStreakIdRef.current = initial?.id ?? null;
    setStreakToast(null);
    return () => {
      if (streakToastTimerRef.current) {
        window.clearTimeout(streakToastTimerRef.current);
        streakToastTimerRef.current = null;
      }
    };
  }, [matchInfo.roomId, sessionStartedAt]);

  useEffect(() => {
    if (strangerDisconnected) return;
    const checkRank = () => {
      const next = getAddaStreakRank(Date.now() - sessionStartedAt);
      if (next && next.id !== highestStreakIdRef.current) {
        highestStreakIdRef.current = next.id;
        setAddaStreakRank(next);
        setStreakToast(next);
        triggerHaptic('reveal', hapticsEnabled);
        if (streakToastTimerRef.current) {
          window.clearTimeout(streakToastTimerRef.current);
        }
        streakToastTimerRef.current = window.setTimeout(() => {
          setStreakToast(null);
          streakToastTimerRef.current = null;
        }, 4500);
      }
    };
    checkRank();
    const interval = window.setInterval(checkRank, 2000);
    return () => {
      window.clearInterval(interval);
    };
  }, [sessionStartedAt, strangerDisconnected, hapticsEnabled]);

  const cooldownRemainingMs = cooldownUntil
    ? Math.max(0, cooldownUntil - nowMs)
    : 0;
  const isCoolingDown = cooldownRemainingMs > 0;
  const inputLocked = strangerDisconnected || isCoolingDown || !isSocketConnected;

  const stopTypingSignal = () => {
    if (typingTimerRef.current) {
      window.clearTimeout(typingTimerRef.current);
      typingTimerRef.current = null;
    }
    if (isTypingRef.current) {
      isTypingRef.current = false;
      onTypingChange(false);
    }
  };

  const handleDraftChange = (val: string) => {
    setDraft(val);
    if (chatError) onDismissError();

    // Auto-size textarea up to 4 lines
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(
        textareaRef.current.scrollHeight,
        112,
      )}px`;
    }

    if (inputLocked) return;

    if (val.trim().length > 0) {
      if (!isTypingRef.current) {
        isTypingRef.current = true;
        onTypingChange(true);
      }
      if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
      typingTimerRef.current = window.setTimeout(() => {
        isTypingRef.current = false;
        onTypingChange(false);
      }, 2000);
    } else {
      stopTypingSignal();
    }
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (inputLocked) return;
    const trimmed = draft.trim();
    if (!trimmed) return;

    const sent = onSendMessage(trimmed, replyTo?.id);
    if (sent) {
      setDraft('');
      setReplyTo(null);
      setOpenPickerId(null);
      stopTypingSignal();
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
        textareaRef.current.focus();
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    } else if (e.key === 'Escape' && replyTo) {
      setReplyTo(null);
    }
  };

  const handleNextTap = () => {
    if (strangerDisconnected) {
      onNextStranger();
      return;
    }
    if (!confirmNext) {
      setConfirmNext(true);
      return;
    }
    setConfirmNext(false);
    stopTypingSignal();
    onNextStranger();
  };

  const handleToggleReactionPicker = useCallback((messageId: string | null) => {
    setOpenPickerId(messageId);
  }, []);

  const handleSelectReply = useCallback((msg: ChatMessage) => {
    setReplyTo(msg);
    setOpenPickerId(null);
    textareaRef.current?.focus();
  }, []);

  // Build crisp unboxed matched metadata line
  const statusDetails: string[] = [];
  if (matchInfo.chatMode === 'study') {
    statusDetails.push('Study / DUET');
  }
  if (matchInfo.matchedInstitute) {
    statusDetails.push(matchInfo.matchedInstitute);
  } else if (matchInfo.strangerInstitute) {
    statusDetails.push(matchInfo.strangerInstitute);
  }
  if (matchInfo.matchedDepartment) {
    statusDetails.push(matchInfo.matchedDepartment);
  } else if (matchInfo.strangerDepartment) {
    statusDetails.push(matchInfo.strangerDepartment);
  }
  if (matchInfo.strangerShift) {
    statusDetails.push(matchInfo.strangerShift);
  }
  if (matchInfo.sharedInterests.length > 0) {
    statusDetails.push(matchInfo.sharedInterests.join(', '));
  }

  const friendUnlocked =
    !strangerDisconnected &&
    !isAlreadyFriend &&
    !matchInfo.isDirectChat &&
    messageCounts.you >= FRIEND_UNLOCK_THRESHOLD &&
    messageCounts.stranger >= FRIEND_UNLOCK_THRESHOLD;

  const subtitleText = strangerDisconnected
    ? 'Disconnected'
    : matchInfo.isDirectChat
      ? statusDetails.length > 0
        ? `Direct chat · ${statusDetails.join(' · ')}`
        : 'Private direct chat'
      : statusDetails.length > 0
        ? statusDetails.join(' · ')
        : 'Polytechnic Student · Connected';

  return (
    <div className="chat-viewport fixed inset-x-0 top-0 flex flex-col overflow-hidden bg-stone-50 dark:bg-[#0b0e14] text-zinc-900 dark:text-zinc-100">
      {/* Studio 2-Line Max Top Bar (Line 1: Identity + Primary Actions | Line 2: Slim Non-Overlapping Status Strip) */}
      <header className="shrink-0 z-30 pt-[env(safe-area-inset-top)] border-b border-zinc-200 dark:border-white/[0.08] bg-white/95 dark:bg-[#12161f]/95 backdrop-blur-md">
        {/* LINE 1: Avatar + Partner Title + Primary Controls */}
        <div className="max-w-3xl mx-auto h-11 sm:h-[52px] px-3 sm:px-5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              data-testid="session-accent-avatar"
              className={`relative shrink-0 w-8 h-8 sm:w-9 sm:h-9 rounded-full border font-display font-semibold text-xs sm:text-sm flex items-center justify-center transition-colors duration-200 ${sessionAccent.softBg} ${sessionAccent.softBorder} ${sessionAccent.accentText}`}
            >
              {matchInfo.isDirectChat ? 'F' : 'S'}
              <span
                className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ring-2 ring-white dark:ring-[#12161f] ${
                  strangerDisconnected ? 'bg-zinc-400' : 'bg-emerald-500'
                }`}
                aria-hidden="true"
              />
            </div>

            <div className="min-w-0">
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50 leading-tight truncate">
                {matchInfo.isDirectChat ? s.friend : s.stranger}
              </p>
              <p
                data-testid="stranger-status-meta"
                className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400 leading-tight truncate"
              >
                {subtitleText}
              </p>
            </div>
          </div>

          {/* Primary Right Controls: Reveal, Add Friend (when unlocked), Sound, Menu */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {!strangerDisconnected && revealState !== 'revealed' && (
              <button
                type="button"
                data-testid="reveal-campus-btn"
                disabled={revealState === 'sent'}
                onClick={onRequestReveal}
                aria-label={
                  revealState === 'sent'
                    ? 'Campus reveal requested'
                    : revealState === 'received'
                      ? 'Accept campus reveal'
                      : 'Reveal Campus Info'
                }
                title="Reveal Campus Info (Mutual)"
                className={`min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-0 px-2.5 sm:px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  revealState === 'received'
                    ? 'bg-emerald-600 hover:bg-emerald-500 border-transparent text-white'
                    : revealState === 'sent'
                      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 cursor-default'
                      : 'bg-stone-50 dark:bg-[#191e2a] border-zinc-200 dark:border-white/[0.08] hover:border-emerald-500/40 text-zinc-700 dark:text-zinc-200'
                }`}
              >
                <Building2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">
                  {revealState === 'sent'
                    ? 'Reveal Sent'
                    : revealState === 'received'
                      ? 'Accept Reveal'
                      : 'Reveal'}
                </span>
              </button>
            )}

            {friendUnlocked && (
              <button
                type="button"
                data-testid="add-friend-btn"
                disabled={
                  friendRequestState === 'sent' ||
                  friendRequestState === 'accepted'
                }
                onClick={
                  friendRequestState === 'received'
                    ? onAcceptFriendRequest
                    : onSendFriendRequest
                }
                aria-label={
                  friendRequestState === 'sent'
                    ? 'Friend request sent'
                    : friendRequestState === 'accepted'
                      ? 'Friends added'
                      : friendRequestState === 'received'
                        ? 'Accept friend request'
                        : 'Add Friend'
                }
                className={`min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-0 px-2.5 sm:px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  friendRequestState === 'accepted'
                    ? 'bg-emerald-600 text-white cursor-default'
                    : friendRequestState === 'sent'
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 cursor-default'
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                }`}
              >
                {friendRequestState === 'accepted' ? (
                  <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <UserPlus
                    className="w-3.5 h-3.5 shrink-0"
                    aria-hidden="true"
                  />
                )}
                <span className="hidden sm:inline">
                  {friendRequestState === 'sent'
                    ? 'Requested'
                    : friendRequestState === 'accepted'
                      ? 'Friends'
                      : friendRequestState === 'received'
                        ? 'Accept'
                        : 'Add Friend'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleSound}
              aria-label={
                soundEnabled ? 'Mute chat sounds' : 'Unmute chat sounds'
              }
              aria-pressed={soundEnabled}
              className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center rounded-lg text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
              ) : (
                <VolumeX className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
              )}
            </button>

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-label="Chat options menu"
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center rounded-lg text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                <MoreVertical className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="animate-modal-in absolute right-0 mt-1.5 w-64 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xl py-1.5 z-40"
                >
                  {!strangerDisconnected && revealState !== 'revealed' && (
                    <button
                      type="button"
                      role="menuitem"
                      disabled={revealState === 'sent'}
                      onClick={() => {
                        setMenuOpen(false);
                        onRequestReveal();
                      }}
                      className="w-full min-h-[44px] px-4 py-2 text-left text-sm text-zinc-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-50 flex items-center gap-2.5 cursor-pointer"
                    >
                      <Building2 className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                      <span>
                        {revealState === 'sent'
                          ? 'Campus Reveal Requested'
                          : revealState === 'received'
                            ? 'Accept Campus Reveal'
                            : 'Reveal Campus Info'}
                      </span>
                    </button>
                  )}

                  {!strangerDisconnected && (
                    <button
                      type="button"
                      role="menuitem"
                      data-testid="study-sprint-menu-btn"
                      onClick={() => {
                        setMenuOpen(false);
                        if (pomodoroState) {
                          onEndPomodoro();
                        } else {
                          onStartPomodoro();
                        }
                      }}
                      className="w-full min-h-[44px] px-4 py-2 text-left text-sm text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40 flex items-center gap-2.5 cursor-pointer"
                    >
                      <Timer className="w-4 h-4 shrink-0" />
                      <span>
                        {pomodoroState
                          ? lang === 'bn'
                            ? 'স্টাডি স্প্রিন্ট শেষ করো'
                            : 'End Study Sprint'
                          : lang === 'bn'
                            ? 'স্টাডি স্প্রিন্ট (২৫ মিঃ / ৫ মিঃ)'
                            : 'Study Sprint (25m / 5m)'}
                      </span>
                    </button>
                  )}

                  {!strangerDisconnected && onToggleWalkieTalkie && (
                    <button
                      type="button"
                      role="menuitem"
                      data-testid="walkie-menu-toggle-btn"
                      onClick={() => {
                        setMenuOpen(false);
                        onToggleWalkieTalkie(!walkieState.youEnabled);
                      }}
                      className={`w-full min-h-[44px] px-4 py-2 text-left text-sm flex items-center justify-between gap-2 cursor-pointer ${
                        walkieState.active
                          ? 'text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                          : 'text-zinc-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Mic className="w-4 h-4 text-emerald-500 shrink-0" />
                        <span className="truncate">
                          {walkieState.youEnabled
                            ? lang === 'bn'
                              ? 'ওয়াকি-টকি বন্ধ করো'
                              : 'Disable Walkie-Talkie'
                            : lang === 'bn'
                              ? 'ওয়াকি-টকি চালু করো (৮ সেঃ)'
                              : 'Enable Walkie-Talkie'}
                        </span>
                      </span>
                      {walkieState.active && (
                        <span className="text-[10px] font-mono text-emerald-500 shrink-0">
                          ON
                        </span>
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    disabled={messages.length === 0 || remainingDailySaves <= 0}
                    onClick={() => {
                      setMenuOpen(false);
                      onSaveChatLocally();
                    }}
                    className="w-full min-h-[44px] px-4 py-2 text-left text-sm text-zinc-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Bookmark className="w-4 h-4 text-zinc-500 dark:text-zinc-400 shrink-0" />
                      <span className="truncate">Save chat on this device</span>
                    </span>
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums shrink-0">
                      {remainingDailySaves}/{MAX_DAILY_SAVES}
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    disabled={messages.length === 0}
                    onClick={() => {
                      setMenuOpen(false);
                      onSaveChatAsPicture();
                    }}
                    className="w-full min-h-[44px] px-4 py-2 text-left text-sm text-zinc-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-45 disabled:cursor-not-allowed flex items-center gap-2.5 cursor-pointer"
                  >
                    <ImageDown className="w-4 h-4 text-zinc-500 dark:text-zinc-400 shrink-0" />
                    <span>Save chat as picture</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    data-testid="export-story-card-menu-btn"
                    onClick={() => {
                      setMenuOpen(false);
                      onExportStoryCard();
                    }}
                    className="w-full min-h-[44px] px-4 py-2 text-left text-sm text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Share2 className="w-4 h-4 shrink-0" />
                    <span>{s.storyCardAction}</span>
                  </button>

                  <div className="my-1 border-t border-zinc-100 dark:border-zinc-800" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onToggleTheme();
                    }}
                    className="w-full min-h-[44px] px-4 py-2 text-left text-sm text-zinc-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 flex items-center gap-2.5 cursor-pointer"
                  >
                    {theme === 'dark' ? (
                      <Sun className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
                    ) : (
                      <Moon className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
                    )}
                    <span>
                      {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onToggleLang();
                    }}
                    className="w-full min-h-[44px] px-4 py-2 text-left text-sm text-zinc-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Languages className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
                    <span>
                      {lang === 'en' ? 'বাংলা ভাষা (Bangla)' : 'English UI'}
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    data-testid="chat-haptics-toggle"
                    aria-checked={hapticsEnabled}
                    onClick={() => {
                      onToggleHaptics();
                    }}
                    className="w-full min-h-[44px] px-4 py-2 text-left text-sm text-zinc-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Vibrate className="w-4 h-4 text-zinc-500 dark:text-zinc-400 shrink-0" />
                      <span className="truncate">
                        {lang === 'bn' ? 'হ্যাপটিক ভাইব্রেশন' : 'Haptic Feedback'}
                      </span>
                    </span>
                    <span
                      className={`text-[11px] font-semibold px-1.5 py-0.5 rounded-md shrink-0 ${
                        hapticsEnabled
                          ? 'bg-teal-500/15 text-teal-700 dark:text-teal-300'
                          : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      {hapticsEnabled ? 'ON' : 'OFF'}
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenRules('rules');
                    }}
                    className="w-full min-h-[44px] px-4 py-2 text-left text-sm text-zinc-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 flex items-center gap-2.5 cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
                    <span>Rules &amp; Privacy</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenHelp();
                    }}
                    className="w-full min-h-[44px] px-4 py-2 text-left text-sm text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/40 flex items-center gap-2.5 cursor-pointer"
                  >
                    <LifeBuoy className="w-4 h-4" />
                    <span>Need Help?</span>
                  </button>

                  {!strangerDisconnected && (
                    <>
                      <div className="my-1 border-t border-zinc-100 dark:border-zinc-800" />
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          stopTypingSignal();
                          onBlockStranger();
                        }}
                        className="w-full min-h-[44px] px-4 py-2 text-left text-sm text-zinc-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 flex items-center gap-2.5 cursor-pointer"
                      >
                        <Ban className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
                        <span>Block Stranger</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          onOpenReportModal();
                        }}
                        className="w-full min-h-[44px] px-4 py-2 text-left text-sm text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2.5 cursor-pointer"
                      >
                        <Flag className="w-4 h-4" />
                        <span>Report &amp; Next</span>
                      </button>
                    </>
                  )}

                  <div className="my-1 border-t border-zinc-100 dark:border-zinc-800" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      stopTypingSignal();
                      onLeaveToHome();
                    }}
                    className="w-full min-h-[44px] px-4 py-2 text-left text-sm text-zinc-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 flex items-center gap-2.5 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
                    <span>Leave to Home</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* LINE 2: Slim Non-Overlapping Studio Status Strip (E2E · P2P · Chemistry · Streak · Night Owl) */}
        {!strangerDisconnected && (
          <div
            data-testid="chat-status-strip"
            className="border-t border-zinc-200/70 dark:border-white/[0.06] bg-stone-50/75 dark:bg-[#0b0e14]/70"
          >
            <div className="max-w-3xl mx-auto px-3 sm:px-5 py-1 flex items-center gap-2 overflow-x-auto no-scrollbar text-[11px]">
              {/* E2E Encryption status button */}
              {e2eeSession.status !== 'idle' && (
                <button
                  type="button"
                  data-testid="e2ee-badge"
                  data-e2ee-status={e2eeSession.status}
                  aria-expanded={e2eePopoverOpen}
                  aria-haspopup="dialog"
                  aria-label={
                    e2eeSession.status === 'active'
                      ? 'End-to-End Encrypted session verified'
                      : e2eeSession.status === 'negotiating'
                        ? 'Negotiating End-to-End Encryption'
                        : 'Standard TLS transport details'
                  }
                  onClick={() => setE2eePopoverOpen((prev) => !prev)}
                  className={`shrink-0 inline-flex items-center gap-1 py-0.5 font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    e2eeSession.status === 'active'
                      ? 'text-emerald-700 dark:text-emerald-400 hover:text-emerald-600 dark:hover:text-emerald-300'
                      : e2eeSession.status === 'negotiating'
                        ? 'text-zinc-500 dark:text-zinc-400'
                        : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span className="font-mono font-semibold">
                    {e2eeSession.status === 'active'
                      ? 'E2E'
                      : e2eeSession.status === 'negotiating'
                        ? 'E2E…'
                        : 'TLS'}
                  </span>
                </button>
              )}

              {/* Direct WebRTC P2P indicator */}
              {isP2pActive && (
                <>
                  <span className="text-zinc-300 dark:text-zinc-700 shrink-0" aria-hidden="true">·</span>
                  <span
                    data-testid="chat-p2p-badge"
                    title="Direct WebRTC Peer-to-Peer DataChannel active for live Sketch & Pictionary"
                    className="shrink-0 inline-flex items-center gap-0.5 font-mono font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap"
                  >
                    <Zap className="w-3 h-3 fill-current shrink-0" aria-hidden="true" />
                    <span>P2P</span>
                  </span>
                </>
              )}

              {/* Calm Chemistry Meter Button (zero neon glow, zero overlap) */}
              {e2eeSession.status !== 'idle' && (
                <span className="text-zinc-300 dark:text-zinc-700 shrink-0" aria-hidden="true">·</span>
              )}
              <button
                type="button"
                data-testid="chemistry-meter"
                data-chemistry-points={chemistry.points}
                data-stamps-unlocked={String(chemistry.stampsUnlocked)}
                onClick={() => setStampsTrayOpen((prev) => !prev)}
                title={`${s.chemistryLabel} Chemistry: ${chemistry.points}%`}
                className="shrink-0 inline-flex items-center gap-1.5 py-0.5 text-zinc-700 dark:text-zinc-300 hover:text-emerald-600 dark:hover:text-emerald-400 font-medium whitespace-nowrap cursor-pointer transition-colors"
              >
                <Flame
                  className={`w-3 h-3 shrink-0 ${
                    chemistry.stampsUnlocked
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-zinc-400 dark:text-zinc-500'
                  }`}
                  aria-hidden="true"
                />
                <span className="font-mono font-semibold tabular-nums">
                  {chemistry.points}%
                </span>
                <span className="text-zinc-500 dark:text-zinc-400">
                  {s.chemistryLabel}
                </span>
              </button>

              {/* Adda Streak Rank */}
              {addaStreakRank && (
                <>
                  <span className="text-zinc-300 dark:text-zinc-700 shrink-0" aria-hidden="true">·</span>
                  <span
                    data-testid="adda-streak-rank-pill"
                    title={`${addaStreakRank.labelEn} (${addaStreakRank.minMinutes}m+ Adda Streak)`}
                    className="shrink-0 inline-flex items-center gap-1 font-medium text-zinc-700 dark:text-zinc-300 whitespace-nowrap"
                  >
                    <span aria-hidden="true">{addaStreakRank.emoji}</span>
                    <span>
                      {lang === 'bn'
                        ? addaStreakRank.labelBn
                        : addaStreakRank.labelEn}
                    </span>
                  </span>
                </>
              )}

              {/* Department short tag */}
              {sessionDepartment !== 'Any Department' && (
                <>
                  <span className="text-zinc-300 dark:text-zinc-700 shrink-0" aria-hidden="true">·</span>
                  <span className="shrink-0 inline-flex items-center gap-1 font-mono text-[10.5px] font-medium text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${sessionAccent.swatchClass}`}
                      aria-hidden="true"
                    />
                    <span>{sessionAccent.shortLabel}</span>
                  </span>
                </>
              )}

              {/* Night Owl FM discreet ambient trigger (Line 2 studio strip — zero header clutter) */}
              <>
                <span className="text-zinc-300 dark:text-zinc-700 shrink-0" aria-hidden="true">·</span>
                {isNightOwl && (
                  <span
                    data-testid="chat-night-owl-badge"
                    className="shrink-0 inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap"
                  >
                    <Moon className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{s.nightOwlStatus}</span>
                  </span>
                )}
                <button
                  type="button"
                  data-testid="chat-lofi-rain-btn"
                  onClick={onOpenNightOwlFm ?? onToggleRain}
                  aria-label={
                    lang === 'bn'
                      ? 'নাইট আউল এফএম অ্যাম্বিয়েন্ট সাউন্ড মিক্সার খুলুন'
                      : 'Open Night Owl FM Ambient Sound Mixer'
                  }
                  aria-pressed={rainPlaying}
                  className={`shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10.5px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    rainPlaying
                      ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                      : isNightOwl
                        ? 'border-amber-400/35 text-amber-700 dark:text-amber-300 hover:border-amber-400/60'
                        : 'border-zinc-200 dark:border-white/[0.08] text-zinc-600 dark:text-zinc-400 hover:text-emerald-600 dark:hover:text-emerald-300'
                  }`}
                >
                  <Headphones className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>
                    {rainPlaying
                      ? lang === 'bn'
                        ? 'FM চালু'
                        : 'FM On'
                      : 'Night Owl FM'}
                  </span>
                </button>
              </>

              {/* Live WebSocket Latency (tabular-nums) + High-Shield indicator + Compact ⌘ Jump */}
              <div className="ml-auto flex items-center gap-2 shrink-0 pl-2">
                {wsLatencyMs !== null && isSocketConnected && (
                  <span
                    className={`font-mono tabular-nums text-[10.5px] font-semibold whitespace-nowrap ${
                      getEngineLatencyTier(wsLatencyMs, isSocketConnected) === 'optimal'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : getEngineLatencyTier(wsLatencyMs, isSocketConnected) === 'steady'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-rose-600 dark:text-rose-400'
                    }`}
                    title={lang === 'bn' ? 'লাইভ সার্ভার পিং' : 'Live WebSocket Latency'}
                  >
                    {formatLatencyMs(wsLatencyMs, isSocketConnected)}
                  </span>
                )}
                {highShieldMode && (
                  <span
                    className="inline-flex items-center gap-0.5 font-mono text-[10.5px] font-semibold text-amber-600 dark:text-amber-400 whitespace-nowrap"
                    title="Anti-DDoS High-Shield Active"
                  >
                    <ShieldAlert className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span className="hidden sm:inline">Shield</span>
                  </span>
                )}
                {onOpenCommandPalette && (
                  <button
                    type="button"
                    onClick={onOpenCommandPalette}
                    aria-label={lang === 'bn' ? 'কমান্ড প্যালেট (Ctrl+K)' : 'Command Palette (Ctrl+K)'}
                    title={lang === 'bn' ? 'কমান্ড প্যালেট (Ctrl+K)' : 'Command Palette (Ctrl+K)'}
                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md border border-zinc-200 dark:border-white/[0.1] bg-white/80 dark:bg-[#191e2a] hover:border-emerald-500/50 text-zinc-600 dark:text-zinc-300 font-mono text-[10px] cursor-pointer transition-colors"
                  >
                    <Command className="w-2.5 h-2.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    <span className="hidden sm:inline">K</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* E2E Encryption Zero-Knowledge Popover (mounted outside overflow-x-auto strip so it never clips) */}
        {e2eePopoverOpen && !strangerDisconnected && e2eeSession.status !== 'idle' && (
          <div
            ref={e2eePopoverRef}
            role="dialog"
            data-testid="e2ee-popover"
            aria-label="End-to-End Encryption details"
            className="fixed left-3 sm:left-1/2 sm:-translate-x-1/2 top-[88px] z-50 w-[min(21rem,calc(100vw-1.5rem))] rounded-2xl border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#12161f] shadow-2xl p-3.5 space-y-2.5 text-left"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${
                    e2eeSession.status === 'active'
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                      : 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-zinc-900 dark:text-zinc-50 leading-tight">
                    {e2eeSession.status === 'active'
                      ? lang === 'bn'
                        ? 'এন্ড-টু-এন্ড এনক্রিপ্টেড (যাচাইকৃত)'
                        : 'E2E Encrypted (Verified)'
                      : e2eeSession.status === 'negotiating'
                        ? lang === 'bn'
                          ? 'সেশন কী তৈরি হচ্ছে…'
                          : 'Deriving Ephemeral Keys…'
                        : lang === 'bn'
                          ? 'স্ট্যান্ডার্ড TLS মোড'
                          : 'Standard TLS Mode'}
                  </p>
                  <p className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400">
                    {e2eeSession.status === 'fallback'
                      ? 'Web Crypto subtle unavailable'
                      : 'ECDH P-256 · HKDF · AES-256-GCM'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setE2eePopoverOpen(false)}
                aria-label="Close encryption details"
                className="min-h-[32px] min-w-[32px] rounded-lg flex items-center justify-center text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-stone-100 dark:hover:bg-white/[0.06] cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {e2eeSession.status === 'active' && e2eeSession.fingerprint && (
              <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/8 dark:bg-emerald-500/10 px-3 py-2 space-y-0.5">
                <p className="text-[10px] uppercase tracking-wider font-semibold text-emerald-800 dark:text-emerald-300">
                  {lang === 'bn'
                    ? 'সেশন ফিঙ্গারপ্রিন্ট (দুই পাশে একই)'
                    : 'Session Fingerprint (Identical on both devices)'}
                </p>
                <p
                  data-testid="e2ee-fingerprint"
                  className="text-xs font-mono font-bold tracking-wider text-zinc-900 dark:text-zinc-50 select-all"
                >
                  {e2eeSession.fingerprint}
                </p>
              </div>
            )}

            {e2eeSession.status === 'fallback' ? (
              <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                {e2eeSession.fallbackReason ??
                  'Using standard encrypted WebSocket transport.'}
              </p>
            ) : (
              <p className="text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                {lang === 'bn'
                  ? 'আপনার ব্রাউজারেই অস্থায়ী গোপন সেশন কী (ECDH P-256 + AES-256-GCM) তৈরি হয়। প্রতিটি মেসেজ নতুন ৯৬-বিট IV দিয়ে এনক্রিপ্ট হয় — Next বা ডিসকানেক্ট করলেই কী সাথে সাথে মুছে যায়।'
                  : 'Ephemeral zero-knowledge session keys are derived exclusively in browser memory using Web Crypto (ECDH P-256 + AES-256-GCM). Every message uses a fresh 96-bit IV and keys are wiped instantly on Next or disconnect.'}
              </p>
            )}
          </div>
        )}

        {/* Incoming Double-Blind Mutual Campus Reveal Consent Banner */}
        {revealState === 'received' && !strangerDisconnected && (
          <div
            role="status"
            data-testid="reveal-consent-banner"
            className="animate-bubble-in border-t border-zinc-200 dark:border-zinc-800 bg-stone-50/95 dark:bg-zinc-950/85 px-3 sm:px-5 py-2.5"
          >
            <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Building2
                  className={`w-4 h-4 shrink-0 ${sessionAccent.accentText}`}
                  aria-hidden="true"
                />
                <p className="text-xs sm:text-sm font-medium text-zinc-800 dark:text-zinc-200">
                  Stranger wants to mutually reveal Institute, Department &amp;
                  Shift (100% anonymous).
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  data-testid="accept-reveal-btn"
                  onClick={onRequestReveal}
                  className={`min-h-[44px] sm:min-h-[36px] px-3.5 rounded-lg ${sessionAccent.solidBg} ${sessionAccent.solidBgHover} text-white text-xs font-semibold cursor-pointer active:scale-[0.98] transition-transform`}
                >
                  Accept &amp; Reveal
                </button>
                <button
                  type="button"
                  onClick={onDeclineReveal}
                  className="min-h-[44px] sm:min-h-[36px] px-3 rounded-lg border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 text-xs font-medium cursor-pointer"
                >
                  Decline
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Incoming Mutual Friend Request Banner */}
        {friendRequestState === 'received' && !strangerDisconnected && (
          <div
            role="status"
            data-testid="friend-request-banner"
            className="animate-bubble-in border-t border-teal-200 dark:border-teal-900 bg-teal-50 dark:bg-teal-950/60 px-3 sm:px-5 py-2"
          >
            <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs sm:text-sm font-medium text-teal-900 dark:text-teal-100">
                Stranger wants to stay in touch. Accept?
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onAcceptFriendRequest}
                  className="min-h-[44px] sm:min-h-[36px] px-3.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
                >
                  Accept
                </button>
                <button
                  type="button"
                  onClick={onDeclineFriendRequest}
                  className="min-h-[44px] sm:min-h-[36px] px-3 rounded-lg border border-teal-300 dark:border-teal-800 text-teal-900 dark:text-teal-200 text-xs font-medium cursor-pointer"
                >
                  Decline
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Gentle Live Adda Streak Milestone Toast */}
        {streakToast && !strangerDisconnected && (
          <div
            role="status"
            data-testid="adda-streak-toast"
            className="animate-bubble-in border-t border-amber-500/30 bg-amber-50/95 dark:bg-amber-950/55 px-3 sm:px-5 py-1.5 text-center"
          >
            <p className="max-w-3xl mx-auto text-xs font-semibold text-amber-900 dark:text-amber-200 inline-flex items-center justify-center gap-1.5">
              <span aria-hidden="true">{streakToast.emoji}</span>
              <span>
                {lang === 'bn'
                  ? `আড্ডা র‍্যাঙ্ক আপগ্রেড: ${streakToast.labelBn} (${streakToast.minMinutes} মি.+)`
                  : `Adda Streak Rank Unlocked: ${streakToast.labelEn} (${streakToast.minMinutes}m+)`}
              </span>
            </p>
          </div>
        )}

        {/* Small Fallback Note in Chat Header */}
        {matchInfo.isFallbackMatch &&
          matchInfo.fallbackNote &&
          !strangerDisconnected && (
            <div
              data-testid="fallback-match-note"
              className="border-t border-zinc-100 dark:border-zinc-800/80 bg-stone-50/90 dark:bg-zinc-950/70 px-3 sm:px-5 py-1.5 text-center"
            >
              <p className="max-w-3xl mx-auto text-[11px] sm:text-xs text-zinc-600 dark:text-zinc-400">
                {matchInfo.fallbackNote}
              </p>
            </div>
          )}
      </header>

      {/* Unified Polytechnic Arcade Bottom-Sheet Drawer (lazy-loaded on demand — hosts all 9 experiences incl. Blueprint Sketchpad) */}
      {gameDrawerOpen && (
        <Suspense
          fallback={
            <BlueprintLazyFallback
              variant="inline"
              label="Loading Polytechnic Arcade…"
            />
          }
        >
          <LazyMiniGameDrawer
            open={gameDrawerOpen}
            game={roomGame}
            sketchpadActive={sketchpadOpen && !strangerDisconnected}
            sketchStrokes={sketchStrokes}
            codepadActive={codepadOpen && !strangerDisconnected}
            codepadState={codepadState}
            codepadError={codepadError}
            logicLabActive={logicLabOpen && !strangerDisconnected}
            logicLabState={logicLabState}
            isP2pActive={isP2pActive}
            remoteCursor={remoteCursor}
            disabled={strangerDisconnected}
            isSocketConnected={isSocketConnected}
            lang={lang}
            hapticsEnabled={hapticsEnabled}
            onStartGame={onStartGame}
            onOpenSketchpad={onToggleSketchpad}
            onCloseSketchpad={onCollapseSketchpad}
            onOpenCodepad={onOpenCodepad}
            onCloseCodepad={onCollapseCodepad}
            onChangeCodepad={onChangeCodepad}
            onOpenLogicLab={onOpenLogicLab}
            onCloseLogicLab={onCollapseLogicLab}
            onChangeLogicLab={onChangeLogicLab}
            onEmitStroke={onEmitStroke}
            onEmitCursor={onEmitCursor}
            onClearSketchpad={onClearSketchpad}
            onTicTacToeMove={onTicTacToeMove}
            onTriviaAnswer={onTriviaAnswer}
            onTypingProgress={onTypingProgress}
            onTruthOrDareSpin={onTruthOrDareSpin}
            onVibeCheckAnswer={onVibeCheckAnswer}
            onRpsMove={onRpsMove}
            onRpsNext={onRpsNext}
            onReflexTap={onReflexTap}
            onWyrPick={onWyrPick}
            onWyrNext={onWyrNext}
            onPictionaryGuess={onPictionaryGuess}
            onPictionaryNext={onPictionaryNext}
            onHangmanSetWord={onHangmanSetWord}
            onHangmanGuess={onHangmanGuess}
            onVivaPickDept={onVivaPickDept}
            onVivaAnswer={onVivaAnswer}
            onRematch={onGameRematch}
            onCloseGameForRoom={onCloseGameForRoom}
            onCollapse={onCollapseGameDrawer}
          />
        </Suspense>
      )}

      {/* Lazy-Loaded 60fps Collaborative Blueprint Schematic & Chalkboard Canvas */}
      {schematicOpen && !strangerDisconnected && onEmitSchematicDelta && onCloseSchematic && (
        <Suspense
          fallback={
            <div className="border-b border-white/[0.08] bg-[#0e131d] px-4 py-6">
              <BlueprintLazyFallback
                variant="inline"
                label={
                  lang === 'bn'
                    ? 'ব্লুপ্রিন্ট স্কেমেটিক ক্যানভাস লোড হচ্ছে…'
                    : 'Loading Blueprint Schematic Canvas…'
                }
              />
            </div>
          }
        >
          <LazyBlueprintSchematicCanvas
            roomId={matchInfo.roomId}
            elements={schematicElements}
            isP2pActive={isP2pActive}
            isE2eeActive={e2eeSession.status === 'active'}
            disabled={strangerDisconnected || !isSocketConnected}
            lang={lang}
            hapticsEnabled={hapticsEnabled}
            onEmitDelta={onEmitSchematicDelta}
            onClose={onCloseSchematic}
          />
        </Suspense>
      )}

      {/* Reconnecting Banner when mobile internet drops */}
      {!isSocketConnected && !strangerDisconnected && (
        <div
          role="status"
          data-testid="reconnecting-banner"
          className="shrink-0 z-20 border-b border-amber-200 dark:border-amber-900/70 bg-amber-50 dark:bg-amber-950/50 px-3 sm:px-5 py-2 flex items-center justify-center gap-2 text-xs font-medium text-amber-900 dark:text-amber-200"
        >
          <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Connection paused — reconnecting automatically…</span>
        </div>
      )}

      {/* Scrollable Chat Message List */}
      <main
        ref={mainScrollRef}
        onScroll={handleMessageListScroll}
        className="relative flex-1 overflow-y-auto overscroll-contain"
        onClick={() => {
          if (openPickerId) setOpenPickerId(null);
        }}
      >
        <div className="max-w-3xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4 min-h-full flex flex-col lg:border-x lg:border-zinc-200/70 lg:dark:border-zinc-800/70 lg:bg-stone-50/40 lg:dark:bg-zinc-950/40">
          {/* System Notice at Top of Each Chat */}
          <div className="mx-auto max-w-md text-center space-y-1.5 py-2">
            <p
              data-testid="chat-system-notice"
              className="text-xs sm:text-sm font-medium text-zinc-600 dark:text-zinc-300 bg-stone-100/90 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-xl px-4 py-2.5"
            >
              {s.connectedNotice}
            </p>
            {statusDetails.length > 0 && (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {s.matchedContext}: {statusDetails.join(' · ')}
              </p>
            )}
          </div>

          {/* Minimal Inline Live Chemistry Match Pill + 2 Tailored Icebreakers (auto-dismisses once messages flow) */}
          {vibeMatchPreview &&
            !vibePreviewDismissed &&
            !strangerDisconnected &&
            messages.filter((m) => m.sender !== 'system').length < 2 && (
              <VibeChemistryStrip
                preview={vibeMatchPreview}
                lang={lang}
                disabled={inputLocked}
                onSelectIcebreaker={(text) => {
                  const sent = onSendMessage(text);
                  if (sent) {
                    triggerHaptic('tap', hapticsEnabled);
                    stopTypingSignal();
                    setVibePreviewDismissed(true);
                  }
                }}
                onDismiss={() => setVibePreviewDismissed(true)}
              />
            )}

          {/* Double-Blind Mutual Campus Reveal 3D Flip-Card */}
          {campusReveal && <CampusRevealCard reveal={campusReveal} />}

          {/* Synchronized 25/5 Pomodoro Study Sprint Panel (lazy-loaded) */}
          {pomodoroState && !strangerDisconnected && (
            <Suspense
              fallback={
                <BlueprintLazyFallback
                  variant="inline"
                  label={
                    lang === 'bn'
                      ? 'স্টাডি স্প্রিন্ট লোড হচ্ছে…'
                      : 'Loading Study Sprint…'
                  }
                />
              }
            >
              <LazyPomodoroSprintPanel
                lang={lang}
                state={pomodoroState}
                wakeLockActive={wakeLockActive}
                loFiRainOn={rainPlaying}
                hapticsEnabled={hapticsEnabled}
                disabled={strangerDisconnected || !isSocketConnected}
                onToggleLoFiRain={onToggleRain}
                onOpenNightOwlFm={onOpenNightOwlFm}
                onRepeatSprint={onRepeatPomodoro}
                onEndSprint={onEndPomodoro}
              />
            </Suspense>
          )}

          {/* Messages (Telegram-grade consecutive grouping & tight spacing) */}
          <div
            data-testid="chat-messages"
            className="flex-1 flex flex-col justify-end"
          >
            {messages.map((msg, idx) => (
              <MessageBubble
                key={msg.id}
                message={msg}
                groupPosition={computeMessageGroupPosition(messages, idx)}
                isReactionPickerOpen={openPickerId === msg.id}
                onToggleReactionPicker={handleToggleReactionPicker}
                onReact={onReact}
                onReply={handleSelectReply}
                onReportMessage={onOpenReportModal}
                isLatestSeen={msg.id === latestSeenMessageId}
                disabled={strangerDisconnected}
                accentSolidBg={sessionAccent.solidBg}
                lang={lang}
              />
            ))}

            {/* Typing Indicator */}
            {strangerTyping && !strangerDisconnected && (
              <div
                data-testid="typing-indicator"
                className="mt-3 animate-bubble-in flex items-center gap-2 self-start px-3.5 py-2 rounded-2xl rounded-bl-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-500 dark:text-zinc-400"
                aria-live="polite"
              >
                <span>{s.strangerTyping}</span>
                <span
                  className="inline-flex items-center gap-0.5"
                  aria-hidden="true"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 dark:bg-zinc-500 animate-typing-dot" />
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-zinc-400 dark:bg-zinc-500 animate-typing-dot"
                    style={{ animationDelay: '0.18s' }}
                  />
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-zinc-400 dark:bg-zinc-500 animate-typing-dot"
                    style={{ animationDelay: '0.36s' }}
                  />
                </span>
              </div>
            )}

            {/* High-Converting Post-Chat "One-More-Adda" Studio Action Card */}
            {strangerDisconnected && (() => {
              const inviteTargetInstitute =
                userInstitute !== ANY_INSTITUTE
                  ? userInstitute
                  : (matchInfo.matchedInstitute ??
                      matchInfo.strangerInstitute ??
                      null);
              const passportRank = getPassportStreakRank(passport.currentStreak);
              return (
                <section
                  data-testid="stranger-disconnected-notice"
                  aria-label={lang === 'bn' ? 'পরবর্তী পদক্ষেপ' : 'What next'}
                  className="animate-bubble-in my-3 mx-auto w-full max-w-lg rounded-2xl bg-white/95 dark:bg-[#12161f] border border-zinc-200/90 dark:border-white/[0.1] p-4 sm:p-5 space-y-4 text-left"
                >
                  {/* Calm Header + Local Passport Progress */}
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-sm sm:text-base font-semibold text-zinc-900 dark:text-zinc-50">
                        {disconnectNotice ??
                          (lang === 'bn'
                            ? 'স্ট্রেঞ্জার সংযোগ বিচ্ছিন্ন করেছেন।'
                            : 'Stranger has disconnected.')}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {lang === 'bn'
                          ? 'এক ট্যাপেই আরেকটি আড্ডা শুরু করো অথবা কার্ড এক্সপোর্ট করো।'
                          : 'Keep the momentum going with one tap — zero chat logs saved.'}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-emerald-700 dark:text-emerald-400 tabular-nums shrink-0">
                      <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {lang === 'bn'
                          ? `দিন ${passport.currentStreak} · ${passportRank.shortBn}`
                          : `Day ${passport.currentStreak} · ${passportRank.shortEn}`}
                      </span>
                    </span>
                  </div>

                  {/* Primary Action 1: Next Stranger (Instant Match) */}
                  <button
                    type="button"
                    data-testid="postchat-next-stranger-btn"
                    onClick={onNextStranger}
                    className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors active:scale-[0.99] cursor-pointer"
                  >
                    <SkipForward className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>
                      {lang === 'bn'
                        ? 'নতুন স্ট্রেঞ্জার (ইনস্ট্যান্ট ম্যাচ)'
                        : 'Next Stranger (Instant Match)'}
                    </span>
                  </button>

                  {/* Story Card Border Accent Picker (uses Passport unlocks) */}
                  {onSelectPassportAccent && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                        {lang === 'bn'
                          ? '৯:১৬ কার্ড বর্ডার অ্যাক্সেন্ট'
                          : '9:16 Card border accent'}
                      </p>
                      <div
                        className="grid grid-cols-3 gap-1.5"
                        role="group"
                        aria-label={
                          lang === 'bn'
                            ? 'কার্ড বর্ডার অ্যাক্সেন্ট বাছাই'
                            : 'Select Story Card border accent'
                        }
                      >
                        {STORY_CARD_BORDER_ACCENTS.map((accent) => {
                          const unlocked = isStoryCardAccentUnlocked(passport, accent.id);
                          const selected = passport.selectedAccent === accent.id;
                          return (
                            <button
                              key={accent.id}
                              type="button"
                              disabled={!unlocked}
                              aria-pressed={selected}
                              onClick={() => onSelectPassportAccent(accent.id)}
                              title={
                                unlocked
                                  ? lang === 'bn'
                                    ? accent.nameBn
                                    : accent.nameEn
                                  : lang === 'bn'
                                    ? accent.unlockHintBn
                                    : accent.unlockHintEn
                              }
                              className={`min-h-[44px] sm:min-h-[36px] px-2 py-1.5 rounded-xl border text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors ${
                                selected
                                  ? 'border-emerald-500/70 bg-emerald-500/12 text-emerald-800 dark:text-emerald-300 font-semibold cursor-pointer'
                                  : unlocked
                                    ? 'border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-white/[0.16] cursor-pointer'
                                    : 'border-zinc-200/60 dark:border-white/[0.05] bg-zinc-100/60 dark:bg-[#0b0e14]/50 text-zinc-400 dark:text-zinc-600 cursor-not-allowed'
                              }`}
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: accent.swatchHex }}
                                aria-hidden="true"
                              />
                              <span className="truncate">
                                {lang === 'bn'
                                  ? accent.nameBn.split(' ')[0]
                                  : accent.nameEn.split(' ')[0]}
                              </span>
                              {!unlocked && (
                                <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Actions 2, 3 & 4: Export 9:16 Card, Join Tong Adda, Today's Poll / BTEB Toolkit */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      data-testid="export-story-card-postchat-btn"
                      onClick={onExportStoryCard}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {lang === 'bn' ? '৯:১৬ আড্ডা কার্ড সেভ' : 'Export 9:16 Adda Card'}
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid="postchat-tong-btn"
                      onClick={onOpenTongFromPostChat ?? onLeaveToHome}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-white/[0.1] bg-stone-50/90 dark:bg-[#191e2a] hover:border-amber-500/50 text-zinc-800 dark:text-zinc-100 text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Coffee className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {lang === 'bn' ? 'টং আড্ডা টেবিলে জয়েন' : 'Join a টং আড্ডা Table'}
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid="postchat-poll-btn"
                      onClick={onOpenPollFromPostChat ?? onLeaveToHome}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-white/[0.1] bg-stone-50/90 dark:bg-[#191e2a] hover:border-emerald-500/40 text-zinc-800 dark:text-zinc-200 text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <BarChart2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {lang === 'bn' ? 'আজকের ক্যাম্পাস পোল' : "Today's Campus Poll"}
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid="postchat-toolkit-btn"
                      onClick={onOpenToolkitFromPostChat ?? onLeaveToHome}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-white/[0.1] bg-stone-50/90 dark:bg-[#191e2a] hover:border-emerald-500/40 text-zinc-800 dark:text-zinc-200 text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <GraduationCap className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {lang === 'bn' ? 'BTEB স্টুডেন্ট টুলকিট' : 'BTEB Student Toolkit'}
                      </span>
                    </button>
                  </div>

                  {/* Quiet Footer Row: Optional Campus Invite + Home */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-200/75 dark:border-white/[0.07] text-xs">
                    {inviteTargetInstitute ? (
                      <button
                        type="button"
                        data-testid="invite-campus-postchat-btn"
                        onClick={() => onShareCampusInvite(inviteTargetInstitute)}
                        className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400 hover:underline underline-offset-2 cursor-pointer"
                      >
                        <Link2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{s.inviteCampus}</span>
                      </button>
                    ) : (
                      <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {lang === 'bn' ? 'E2E সেশন নিরাপদে মুছে ফেলা হয়েছে' : 'E2E session cleared safely'}
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={onLeaveToHome}
                      className="min-h-[44px] sm:min-h-[36px] px-2 font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 underline-offset-2 hover:underline cursor-pointer"
                    >
                      {s.home}
                    </button>
                  </div>
                </section>
              );
            })()}

            <div ref={messagesEndRef} />
          </div>
        </div>
      </main>

      {/* Fixed Text-Only Bottom Input Bar (Studio ultra-compact footer so messages get 70%+ screen height) */}
      <footer className="relative shrink-0 z-30 border-t border-zinc-200 dark:border-white/[0.08] bg-white/95 dark:bg-[#12161f]/95 backdrop-blur-md pb-[max(0.25rem,env(safe-area-inset-bottom))]">
        {showNewMessageBtn && !strangerDisconnected && (
          <div className="pointer-events-none absolute -top-12 inset-x-0 flex justify-center z-40">
            <button
              type="button"
              data-testid="new-message-pill"
              onClick={() => scrollToBottom('smooth')}
              className="pointer-events-auto min-h-[40px] sm:min-h-[36px] px-4 rounded-full shadow-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 animate-bubble-in active:scale-[0.97] transition-transform cursor-pointer"
            >
              <span>New message</span>
              <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
        <div className="max-w-3xl mx-auto px-3 sm:px-5 py-1 sm:py-2 space-y-1 sm:space-y-1.5">
          {/* Action Feedback Notice */}
          {actionFeedback && (
            <div
              role="status"
              data-testid="chat-action-feedback"
              className="animate-bubble-in flex items-center justify-between gap-2 rounded-xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-900 px-3 py-2 text-xs text-teal-800 dark:text-teal-200"
            >
              <span>{actionFeedback}</span>
              <button
                type="button"
                onClick={onDismissActionFeedback}
                aria-label="Dismiss notification"
                className="p-1 rounded-lg hover:bg-teal-100 dark:hover:bg-teal-900/50 shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Upgraded Minor 5-Minute Cooldown Pause Card (Countdown Ring + Sponsor + Viva Practice + Policy-Safe AdSlot) */}
          {isCoolingDown && (
            <CooldownPauseCard
              remainingMs={cooldownRemainingMs}
              lang={lang}
              sponsor={sponsor}
              testId="safety-cooldown-banner"
            />
          )}

          {/* Gentle Inline Safety Warning Banner */}
          {!isCoolingDown && safetyWarning && (
            <div
              role="status"
              data-testid="safety-warning-banner"
              className="flex items-center justify-between gap-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/70 px-3 py-2 text-xs text-amber-900 dark:text-amber-200"
            >
              <div className="flex items-center gap-2 min-w-0">
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="leading-snug">
                  {safetyWarning.message}{' '}
                  <span className="font-medium opacity-80 tabular-nums">
                    ({safetyWarning.strikes}/{safetyWarning.maxStrikes})
                  </span>
                </span>
              </div>
              <button
                type="button"
                onClick={onDismissSafetyWarning}
                aria-label="Dismiss safety warning"
                className="p-1 rounded-lg hover:bg-amber-100 dark:hover:bg-amber-900/50 shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Validation / Rate-Limit Error Banner */}
          {chatError && (
            <div
              role="alert"
              className="flex items-center justify-between gap-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 px-3 py-2 text-xs text-rose-700 dark:text-rose-300"
            >
              <span>{chatError}</span>
              <button
                type="button"
                onClick={onDismissError}
                aria-label="Dismiss error"
                className="p-1 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-900/60"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Active Reply Preview Bar */}
          {replyTo && !inputLocked && (
            <div
              data-testid="reply-preview-bar"
              className="flex items-center justify-between gap-2 rounded-xl bg-stone-100 dark:bg-zinc-800/80 px-3 py-2 text-xs"
            >
              <div className="min-w-0">
                <span className="block font-semibold text-teal-700 dark:text-teal-400">
                  Replying to{' '}
                  {replyTo.sender === 'you'
                    ? 'yourself'
                    : replyTo.sender === 'system'
                      ? 'Icebreaker'
                      : 'Stranger'}
                </span>
                <span className="block truncate text-zinc-600 dark:text-zinc-300">
                  {truncateSnippet(replyTo.text, 72)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setReplyTo(null)}
                aria-label="Cancel reply"
                className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Collapsible 1-Tap Polytechnic Vibe Stamps Tray */}
          {stampsTrayOpen && !strangerDisconnected && (
            <div
              data-testid="vibe-stamps-tray"
              className="animate-bubble-in rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-stone-50/95 dark:bg-zinc-950/95 p-2.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-800 dark:text-zinc-100">
                  <Award className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                  <span>{s.stamps}</span>
                  <span className="font-mono text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    · {s.chemistryLabel} {chemistry.points}%
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setStampsTrayOpen(false)}
                  aria-label="Close stamps tray"
                  className="p-1 rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {!chemistry.stampsUnlocked ? (
                <div className="rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 px-3 py-2.5 space-y-1.5">
                  <p className="text-xs text-zinc-600 dark:text-zinc-300">
                    {s.chemistryLockedHint}
                  </p>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                      <div
                        className="h-full w-full origin-left rounded-full bg-teal-500 transition-transform duration-300"
                        style={{
                          transform: `scaleX(${Math.min(1, chemistry.points / CHEMISTRY_STAMP_UNLOCK_POINTS)})`,
                        }}
                      />
                    </div>
                    <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                      {chemistry.points}/{CHEMISTRY_STAMP_UNLOCK_POINTS}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                  {VIBE_STAMPS.map((stamp) => (
                    <button
                      key={stamp.id}
                      type="button"
                      disabled={inputLocked}
                      data-testid={`stamp-btn-${stamp.id}`}
                      onClick={() => {
                        onSendStamp(stamp.id);
                        setStampsTrayOpen(false);
                      }}
                      className={`min-h-[44px] rounded-xl border px-2.5 py-2 text-left transition-all active:scale-[0.97] cursor-pointer disabled:opacity-50 ${stamp.accentBg} ${stamp.accentBorder} hover:brightness-105`}
                    >
                      <span
                        className={`block font-mono text-[9px] font-bold uppercase tracking-wider opacity-80 ${stamp.accentText}`}
                      >
                        {stamp.tag}
                      </span>
                      <span
                        className={`block text-xs font-semibold leading-tight mt-0.5 ${stamp.accentText}`}
                      >
                        {lang === 'bn' ? stamp.titleBn : stamp.titleEn}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Collapsible 60fps GPU-Only Quick Vibe Burst Popover Strip (tucked away until tapped to preserve 70%+ message viewport) */}
          {vibeBurstOpen && !strangerDisconnected && (
            <div
              data-testid="vibe-burst-popover"
              className="animate-bubble-in flex items-center justify-between gap-2 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-2.5 py-1.5"
            >
              <span className="hidden sm:inline text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                {lang === 'bn' ? 'লাইভ ভাইব বার্স্ট' : 'Live Vibe Burst'}
              </span>
              <ReactionBurstBar
                compact
                disabled={inputLocked}
                onBurst={onSendReactionBurst}
                ariaLabel={
                  lang === 'bn'
                    ? 'লাইভ ভাইব বার্স্ট রিঅ্যাকশন'
                    : 'Live vibe burst reactions'
                }
              />
              <button
                type="button"
                onClick={() => setVibeBurstOpen(false)}
                aria-label="Close vibe burst bar"
                className="p-1 rounded-md text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Collapsible "+ Tools" Composer Tray (hidden by default so 1-on-1 chat stays calm with >=75% message viewport) */}
          {toolsTrayOpen && !strangerDisconnected && (
            <div
              data-testid="chat-toolbar"
              className="animate-bubble-in flex items-center gap-1.5 overflow-x-auto no-scrollbar rounded-xl border border-zinc-200/90 dark:border-white/[0.08] bg-stone-50/90 dark:bg-[#0d1118]/95 px-2 py-1.5"
            >
              <button
                type="button"
                data-testid="icebreaker-btn"
                disabled={inputLocked}
                onClick={() => {
                  onTriggerIcebreaker();
                  setToolsTrayOpen(false);
                }}
                className="min-h-[44px] sm:min-h-[36px] px-3 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white hover:bg-stone-100 dark:bg-[#191e2a] dark:hover:bg-white/[0.08] text-xs font-medium text-zinc-700 dark:text-zinc-200 inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <Sparkles
                  className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                  aria-hidden="true"
                />
                <span>{s.icebreaker}</span>
              </button>

              <button
                type="button"
                data-testid="games-toggle-btn"
                aria-expanded={gameDrawerOpen}
                onClick={() => {
                  triggerHaptic('tap', hapticsEnabled);
                  onToggleGameDrawer();
                  setToolsTrayOpen(false);
                }}
                className={`min-h-[44px] sm:min-h-[36px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  gameDrawerOpen || roomGame || sketchpadOpen || codepadOpen || logicLabOpen
                    ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                    : 'border-zinc-200 dark:border-white/[0.08] bg-white hover:bg-stone-100 dark:bg-[#191e2a] dark:hover:bg-white/[0.08] text-zinc-800 dark:text-zinc-100'
                }`}
              >
                <span className="text-xs leading-none shrink-0" aria-hidden="true">
                  🎮
                </span>
                <span>
                  {codepadOpen
                    ? lang === 'bn'
                      ? 'কোডপ্যাড'
                      : 'Codepad'
                    : logicLabOpen
                      ? lang === 'bn'
                        ? 'লজিক ল্যাব'
                        : 'Logic Lab'
                      : sketchpadOpen
                        ? s.sketchpad
                        : roomGame
                      ? roomGame.type === 'viva'
                        ? lang === 'bn'
                          ? 'ভাইভা'
                          : 'Viva'
                        : roomGame.type === 'pictionary'
                          ? lang === 'bn'
                            ? 'পিকশনারি'
                            : 'Sketch'
                          : roomGame.type === 'hangman'
                            ? lang === 'bn'
                              ? 'ওয়ার্ড গেস'
                              : 'Hangman'
                            : roomGame.type === 'rps'
                              ? 'RPS'
                              : roomGame.type === 'reflex'
                                ? 'Reflex'
                                : roomGame.type === 'wyr'
                                  ? 'WYR'
                                  : roomGame.type === 'tictactoe'
                                    ? 'Tic-Tac-Toe'
                                    : roomGame.type === 'trivia'
                                      ? 'Quiz Duel'
                                      : roomGame.type === 'typing'
                                        ? s.speedSprint
                                        : roomGame.type === 'truth_or_dare'
                                          ? s.truthOrDare
                                          : s.vibeCheckShort
                      : s.arcadeGames}
                </span>
                {roomGame &&
                  !sketchpadOpen &&
                  !codepadOpen &&
                  !logicLabOpen &&
                  roomGame.type !== 'truth_or_dare' &&
                  roomGame.type !== 'vibe_check' &&
                  roomGame.type !== 'wyr' && (
                    <span
                      data-testid="games-toolbar-score"
                      className="font-mono text-[10px] font-semibold tabular-nums shrink-0"
                    >
                      {roomGame.type === 'pictionary' || roomGame.type === 'hangman'
                        ? `${roomGame.myScore}–${roomGame.partnerScore}`
                        : `${roomGame.score.you}–${roomGame.score.stranger}`}
                    </span>
                  )}
              </button>

              {onOpenCodepad && (
                <button
                  type="button"
                  data-testid="codepad-toolbar-btn"
                  disabled={inputLocked}
                  onClick={() => {
                    triggerHaptic('tap', hapticsEnabled);
                    onOpenCodepad();
                    setToolsTrayOpen(false);
                  }}
                  className={`min-h-[44px] sm:min-h-[36px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                    codepadOpen
                      ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                      : 'border-zinc-200 dark:border-white/[0.08] bg-white hover:bg-stone-100 dark:bg-[#191e2a] dark:hover:bg-white/[0.08] text-zinc-700 dark:text-zinc-200'
                  }`}
                >
                  <Code2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" aria-hidden="true" />
                  <span>{lang === 'bn' ? 'কোডপ্যাড' : 'Codepad'}</span>
                </button>
              )}

              {onOpenLogicLab && (
                <button
                  type="button"
                  data-testid="logic-lab-toolbar-btn"
                  disabled={inputLocked}
                  onClick={() => {
                    triggerHaptic('tap', hapticsEnabled);
                    onOpenLogicLab();
                    setToolsTrayOpen(false);
                  }}
                  className={`min-h-[44px] sm:min-h-[36px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                    logicLabOpen
                      ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                      : 'border-zinc-200 dark:border-white/[0.08] bg-white hover:bg-stone-100 dark:bg-[#191e2a] dark:hover:bg-white/[0.08] text-zinc-700 dark:text-zinc-200'
                  }`}
                >
                  <Cpu className="w-3.5 h-3.5 text-emerald-500 shrink-0" aria-hidden="true" />
                  <span>{lang === 'bn' ? 'লজিক ল্যাব' : 'Logic Lab'}</span>
                </button>
              )}

              {onOpenSchematic && (
                <button
                  type="button"
                  data-testid="schematic-toolbar-btn"
                  disabled={inputLocked}
                  onClick={() => {
                    triggerHaptic('tap', hapticsEnabled);
                    if (schematicOpen && onCloseSchematic) {
                      onCloseSchematic();
                    } else {
                      onOpenSchematic();
                    }
                    setToolsTrayOpen(false);
                  }}
                  className={`min-h-[44px] sm:min-h-[36px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                    schematicOpen
                      ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                      : 'border-zinc-200 dark:border-white/[0.08] bg-white hover:bg-stone-100 dark:bg-[#191e2a] dark:hover:bg-white/[0.08] text-zinc-700 dark:text-zinc-200'
                  }`}
                >
                  <PenTool className="w-3.5 h-3.5 text-emerald-500 shrink-0" aria-hidden="true" />
                  <span>{lang === 'bn' ? 'স্কেমেটিক বোর্ড' : 'Schematic'}</span>
                </button>
              )}

              {(matchInfo.chatMode === 'study' || pomodoroState) && (
                <button
                  type="button"
                  data-testid="study-sprint-btn"
                  disabled={inputLocked}
                  onClick={() => {
                    triggerHaptic('tap', hapticsEnabled);
                    if (pomodoroState) {
                      onEndPomodoro();
                    } else {
                      onStartPomodoro();
                    }
                    setToolsTrayOpen(false);
                  }}
                  className={`min-h-[44px] sm:min-h-[36px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                    pomodoroState
                      ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                      : 'border-zinc-200 dark:border-white/[0.08] bg-white hover:bg-stone-100 dark:bg-[#191e2a] dark:hover:bg-white/[0.08] text-zinc-700 dark:text-zinc-200'
                  }`}
                >
                  <Timer className="w-3.5 h-3.5 text-emerald-500 shrink-0" aria-hidden="true" />
                  <span>
                    {pomodoroState
                      ? lang === 'bn'
                        ? 'স্প্রিন্ট চালু'
                        : 'Sprint Live'
                      : lang === 'bn'
                        ? 'স্টাডি স্প্রিন্ট'
                        : 'Study Sprint'}
                  </span>
                </button>
              )}

              <button
                type="button"
                data-testid="stamps-toggle-btn"
                aria-expanded={stampsTrayOpen}
                onClick={() => {
                  setVibeBurstOpen(false);
                  setStampsTrayOpen((prev) => !prev);
                  setToolsTrayOpen(false);
                }}
                className={`min-h-[44px] sm:min-h-[36px] px-3 rounded-lg border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  stampsTrayOpen || chemistry.stampsUnlocked
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-zinc-200 dark:border-white/[0.08] bg-white hover:bg-stone-100 dark:bg-[#191e2a] dark:hover:bg-white/[0.08] text-zinc-600 dark:text-zinc-300'
                }`}
              >
                {chemistry.stampsUnlocked ? (
                  <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Lock className="w-3 h-3 shrink-0 opacity-75" aria-hidden="true" />
                )}
                <span>{s.stamps}</span>
              </button>

              <button
                type="button"
                data-testid="vibe-burst-toggle-btn"
                aria-expanded={vibeBurstOpen}
                onClick={() => {
                  setStampsTrayOpen(false);
                  setVibeBurstOpen((prev) => !prev);
                  setToolsTrayOpen(false);
                }}
                className={`min-h-[44px] sm:min-h-[36px] px-3 rounded-lg border text-xs font-medium inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  vibeBurstOpen
                    ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                    : 'border-zinc-200 dark:border-white/[0.08] bg-white hover:bg-stone-100 dark:bg-[#191e2a] dark:hover:bg-white/[0.08] text-zinc-600 dark:text-zinc-300'
                }`}
              >
                <Flame className="w-3.5 h-3.5 text-emerald-500 shrink-0" aria-hidden="true" />
                <span>{lang === 'bn' ? 'ভাইব' : 'Vibe'}</span>
              </button>

              {onToggleWalkieTalkie && (
                <button
                  type="button"
                  data-testid="walkie-toolbar-btn"
                  aria-pressed={walkieState.youEnabled}
                  onClick={() => {
                    onToggleWalkieTalkie(!walkieState.youEnabled);
                    setToolsTrayOpen(false);
                  }}
                  className={`min-h-[44px] sm:min-h-[36px] px-3 rounded-lg border text-xs font-medium inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    walkieState.active
                      ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                      : walkieState.peerEnabled || walkieState.youEnabled
                        ? 'border-amber-500/45 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                        : 'border-zinc-200 dark:border-white/[0.08] bg-white hover:bg-stone-100 dark:bg-[#191e2a] dark:hover:bg-white/[0.08] text-zinc-600 dark:text-zinc-300'
                  }`}
                >
                  <Mic className="w-3.5 h-3.5 text-emerald-500 shrink-0" aria-hidden="true" />
                  <span>
                    {lang === 'bn' ? 'ওয়াকি-টকি' : 'Walkie'}
                  </span>
                </button>
              )}

              {onOpenCommandPalette && (
                <button
                  type="button"
                  data-testid="chat-tools-cmdk-btn"
                  onClick={() => {
                    setToolsTrayOpen(false);
                    onOpenCommandPalette();
                  }}
                  className="min-h-[44px] sm:min-h-[36px] px-2.5 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white hover:bg-stone-100 dark:bg-[#191e2a] dark:hover:bg-white/[0.08] text-xs font-mono font-semibold text-zinc-600 dark:text-zinc-300 inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Command className="w-3.5 h-3.5 text-emerald-500 shrink-0" aria-hidden="true" />
                  <span>⌘K</span>
                </button>
              )}
            </div>
          )}

          {/* Mutual Opt-In Walkie-Talkie Consent Strip or Active Lazy Hold-to-Talk Composer */}
          {!strangerDisconnected && onToggleWalkieTalkie && (
            <>
              {walkieState.peerEnabled && !walkieState.youEnabled && (
                <div
                  data-testid="walkie-invite-banner"
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.07] dark:bg-[#121a1a] px-3 py-1.5 text-xs"
                >
                  <span className="inline-flex items-center gap-2 text-zinc-800 dark:text-zinc-200 min-w-0">
                    <Mic className="w-3.5 h-3.5 text-emerald-500 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {lang === 'bn'
                        ? 'বন্ধু ওয়াকি-টকি চালু করতে চায় (৮ সেঃ অডিও)'
                        : 'Partner invited Walkie-Talkie (8s ephemeral voice)'}
                    </span>
                  </span>
                  <button
                    type="button"
                    data-testid="walkie-accept-btn"
                    onClick={() => onToggleWalkieTalkie(true)}
                    className="min-h-[44px] sm:min-h-[34px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap cursor-pointer shrink-0"
                  >
                    {lang === 'bn' ? 'চালু করো' : 'Enable Walkie-Talkie'}
                  </button>
                </div>
              )}

              {walkieState.youEnabled && !walkieState.peerEnabled && (
                <div
                  data-testid="walkie-waiting-banner"
                  className="flex items-center justify-between gap-2 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#12161f] px-3 py-1.5 text-xs text-zinc-600 dark:text-zinc-400"
                >
                  <span className="inline-flex items-center gap-2 min-w-0 truncate">
                    <Mic className="w-3.5 h-3.5 text-emerald-500 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {lang === 'bn'
                        ? 'ওয়াকি-টকি অনুরোধ পাঠানো হয়েছে — বন্ধুর সম্মতির অপেক্ষায়…'
                        : 'Walkie-Talkie requested — waiting for partner to opt in…'}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleWalkieTalkie(false)}
                    className="min-h-[44px] sm:min-h-[34px] px-2.5 rounded-lg text-xs font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                  </button>
                </div>
              )}

              {walkieState.active && onSendVoiceClip && (
                <Suspense fallback={null}>
                  <LazyWalkieTalkieComposer
                    disabled={inputLocked}
                    isP2pActive={isP2pActive}
                    lang={lang}
                    hapticsEnabled={hapticsEnabled}
                    onDisableWalkie={() => onToggleWalkieTalkie(false)}
                    onSendVoiceClip={onSendVoiceClip}
                  />
                </Suspense>
              )}
            </>
          )}

          {/* Slim Worker-Powered 1-Tap Bangla/Banglish Quick-Reply Chips (no-scrollbar) */}
          {!strangerDisconnected && !inputLocked && smartQuickReplies.length > 0 && (
            <div
              data-testid="smart-quick-replies"
              aria-label={lang === 'bn' ? 'দ্রুত রিপ্লাই সাজেশন' : 'Smart quick replies'}
              className="flex items-center gap-1.5 overflow-x-auto no-scrollbar"
            >
              {smartQuickReplies.map((chip, idx) => (
                <button
                  key={`${idx}-${chip}`}
                  type="button"
                  data-testid="smart-reply-chip"
                  onClick={() => {
                    const sent = onSendMessage(chip);
                    if (sent) {
                      triggerHaptic('tap', hapticsEnabled);
                      stopTypingSignal();
                    }
                  }}
                  className="min-h-[26px] px-2.5 py-0.5 rounded-full border border-zinc-200 dark:border-white/[0.08] bg-stone-50 hover:border-emerald-500/40 dark:bg-[#191e2a] dark:hover:border-emerald-500/40 text-xs font-medium text-zinc-700 dark:text-zinc-200 transition-colors active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {chip}
                </button>
              ))}
            </div>
          )}

          {/* Bottom Ergonomic Next/Really? + Strictly Text-Only Message Composer */}
          <form
            onSubmit={handleSubmit}
            className="flex items-end gap-1.5 sm:gap-2"
          >
            <button
              type="button"
              data-testid="bottom-next-btn"
              onClick={handleNextTap}
              aria-label={
                strangerDisconnected
                  ? 'Find next stranger'
                  : confirmNext
                    ? 'Confirm skipping to next stranger'
                    : 'Next stranger'
              }
              className={`min-h-[44px] px-2.5 sm:px-3.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1 transition-all active:scale-[0.98] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-600 cursor-pointer ${
                confirmNext
                  ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-sm'
                  : strangerDisconnected
                    ? 'bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white'
                    : 'bg-stone-100 hover:bg-stone-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-900 dark:text-zinc-100 border border-zinc-200/80 dark:border-zinc-700/80'
              }`}
            >
              <SkipForward
                className="w-3.5 h-3.5 shrink-0"
                aria-hidden="true"
              />
              <span>
                {strangerDisconnected
                  ? s.next
                  : confirmNext
                    ? s.really
                    : s.next}
              </span>
            </button>

            {!strangerDisconnected && (
              <button
                type="button"
                data-testid="chat-tools-toggle"
                aria-expanded={toolsTrayOpen}
                aria-label={
                  toolsTrayOpen
                    ? lang === 'bn'
                      ? 'টুলস বন্ধ করো'
                      : 'Close chat tools'
                    : lang === 'bn'
                      ? 'গেম, কোডপ্যাড ও টুলস খোলো'
                      : 'Open chat tools, games, and labs'
                }
                onClick={() => {
                  triggerHaptic('tap', hapticsEnabled);
                  setToolsTrayOpen((prev) => !prev);
                }}
                className={`relative min-h-[44px] min-w-[44px] px-2.5 sm:px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1 transition-all active:scale-[0.98] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-emerald-500 cursor-pointer ${
                  toolsTrayOpen
                    ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                    : hasActiveChatTool
                      ? 'border-emerald-500/40 bg-emerald-500/[0.08] text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15'
                      : 'border-zinc-200/80 dark:border-zinc-700/80 bg-stone-100 hover:bg-stone-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200'
                }`}
              >
                {toolsTrayOpen ? (
                  <X className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">
                  {lang === 'bn' ? 'টুলস' : 'Tools'}
                </span>
                {hasActiveChatTool && !toolsTrayOpen && (
                  <span
                    className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-zinc-900"
                    aria-hidden="true"
                  />
                )}
              </button>
            )}

            <div className="flex-1 min-w-0 relative">
              <textarea
                ref={textareaRef}
                rows={1}
                value={draft}
                maxLength={MAX_MESSAGE_LENGTH}
                disabled={inputLocked}
                onChange={(e) => handleDraftChange(e.target.value)}
                onKeyDown={handleKeyDown}
                aria-label="Message input"
                placeholder={
                  strangerDisconnected
                    ? s.chatEndedPlaceholder
                    : !isSocketConnected
                      ? s.reconnectingPlaceholder
                      : isCoolingDown
                        ? `Paused for ${formatCountdown(cooldownRemainingMs)}...`
                        : s.typeMessage
                }
                className="w-full min-h-[44px] max-h-28 resize-none rounded-xl bg-stone-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 px-3 sm:px-3.5 py-2.5 text-sm sm:text-[15px] text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 dark:placeholder:text-zinc-400 focus:outline-none focus:border-teal-600 dark:focus:border-teal-500 focus:ring-2 focus:ring-teal-600/20 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
              />
              {draft.length >= MAX_MESSAGE_LENGTH - 120 && (
                <span className="absolute right-2.5 bottom-1.5 text-[10px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {draft.length}/{MAX_MESSAGE_LENGTH}
                </span>
              )}
            </div>

            <button
              type="submit"
              disabled={inputLocked || draft.trim().length === 0}
              aria-label="Send message"
              className={`min-h-[44px] min-w-[44px] px-3 sm:px-4 rounded-xl inline-flex items-center justify-center gap-1.5 text-sm font-semibold transition-all active:scale-[0.98] shrink-0 focus-visible:outline-2 focus-visible:outline-teal-600 ${
                !inputLocked && draft.trim().length > 0
                  ? `${sessionAccent.solidBg} ${sessionAccent.solidBgHover} text-white cursor-pointer`
                  : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-600 cursor-not-allowed'
              }`}
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">{s.send}</span>
            </button>
          </form>
        </div>
      </footer>

      <ReactionBurstOverlay particles={burstParticles} />
    </div>
  );
}
