import 'dotenv/config';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server as SocketIOServer } from 'socket.io';
import { Matchmaker, buildMatchInfo } from './src/shared/matchmaker.ts';
import {
  DEFAULT_PREFERENCES,
  FALLBACK_MATCH_MS,
  FRIEND_UNLOCK_THRESHOLD,
  MAX_REPORT_MESSAGES,
  REPORT_REASONS,
  STUDY_FALLBACK_MATCH_MS,
  type CampusRevealPayload,
  type DirectChatInvite,
  type MatchPreferences,
  type QuickReaction,
  type ReportReason,
  type SafetyWarningPayload,
} from './src/shared/constants.ts';
import { ANY_INSTITUTE } from './src/shared/institutes.ts';
import { computeCampusPulse } from './src/shared/campusPulse.ts';
import {
  computeDivisionPulse,
  INSTITUTE_PRIVACY_THRESHOLD,
  type DivisionActivitySample,
} from './src/shared/divisions.ts';
import {
  POMODORO_BREAK_MS,
  POMODORO_FOCUS_MS,
  createPomodoroFocus,
  serializePomodoroForSocket,
  transitionPomodoroToBreak,
  type PomodoroServerState,
} from './src/shared/pomodoro.ts';
import {
  isValidBurstEmoji,
  mapStampIdToBurstEmoji,
} from './src/shared/reactionBursts.ts';
import { pickNextIcebreaker } from './src/shared/icebreakers.ts';
import {
  HANGMAN_PRESET_WORDS,
  PICTIONARY_ROUND_DURATION_MS,
  REFLEX_SECOND_TAP_TIMEOUT_MS,
  TYPING_SPRINT_DURATION_MS,
  VIVA_QUESTION_DURATION_MS,
  VIVA_REVEAL_DURATION_MS,
  advanceHangmanRematch,
  advancePictionaryRound,
  advanceReflexRound,
  advanceRpsRound,
  advanceTriviaQuestion,
  advanceVivaQuestion,
  applyHangmanLetter,
  applyReflexTap,
  applyRpsMove,
  applyTicTacToeMove,
  applyTriviaAnswer,
  applyTypingProgress,
  applyVibeCheckAnswer,
  applyVivaAnswer,
  applyWyrPick,
  createHangmanGame,
  createPictionaryGame,
  createReflexGame,
  createRpsGame,
  createTicTacToeGame,
  createTriviaDuel,
  createTruthOrDareGame,
  createTypingSprint,
  createVibeCheckGame,
  createVivaDuelGame,
  createWyrGame,
  finalizePictionaryTimeout,
  finalizeTypingSprint,
  isValidRpsMove,
  isValidVivaDepartment,
  pickRandomHangmanPreset,
  pickVivaDepartment,
  resolveReflexTimeout,
  resolveVivaQuestionTimeout,
  serializeHangmanForSocket,
  serializePictionaryForSocket,
  serializeReflexForSocket,
  serializeRpsForSocket,
  serializeTicTacToeForSocket,
  serializeTriviaForSocket,
  serializeTruthOrDareForSocket,
  serializeTypingForSocket,
  serializeVibeCheckForSocket,
  serializeVivaDuelForSocket,
  serializeWyrForSocket,
  setHangmanWord,
  spinTruthOrDare,
  submitPictionaryGuess,
  triggerReflexGo,
  validateHangmanCustomWord,
  type RoomGameServerState,
  type TruthOrDareSpinChoice,
} from './src/shared/miniGames.ts';
import {
  CampusChampionshipStore,
  PEACEFUL_CHAT_MIN_DURATION_MS,
  PEACEFUL_CHAT_MIN_MESSAGES_EACH,
  type ChampionshipAwardReason,
} from './src/shared/championship.ts';
import {
  CampusShowdownStore,
  SHOWDOWN_PEACEFUL_CHAT_MIN_MESSAGES_EACH,
  SHOWDOWN_PEACEFUL_CHAT_MIN_MS,
  type ShowdownAwardReason,
} from './src/shared/campusShowdown.ts';
import { ActivityTickerBuffer } from './src/shared/activityTicker.ts';
import { validateRtcSignalPayload } from './src/shared/webrtcSignaling.ts';
import {
  VOICE_CLIPS_PER_MINUTE,
  applyWalkieOptIn,
  isWalkieMutuallyActive,
  validateVoiceClipChunk,
} from './src/shared/walkieTalkie.ts';
import { DailyPollStore } from './src/shared/dailyPoll.ts';
import { SafetyTransparencyTracker } from './src/shared/transparency.ts';
import {
  DailySponsorMetricsTracker,
  buildSponsorProofSnapshot,
} from './src/shared/sponsorProof.ts';
import {
  BTEB_MAX_POINT_PAGE_SIZE,
  computePointDistributionAndPage,
  parseGpaPointTierFilter,
} from './src/shared/btebPointResults.ts';
import {
  BTEB_MAX_BATCH_CHECK_ROLLS,
  BTEB_MAX_INSTITUTE_PAGE_SIZE,
  BtebBatchUploadManager,
  BtebResultStore,
  MAX_BTEB_RAW_TEXT_CHARS,
  isValidBtebExam,
  isValidBtebRegulation,
  isValidBtebRoll,
  isValidBtebSheetVariant,
  isValidDatasetId,
  normalizeBtebSheetVariant,
  parseBatchRollsInput,
  parseBtebResultSheet,
  parseBtebSemester,
  sanitizeExamYear,
  sanitizePublishedDate,
  validateBtebBatchPayload,
} from './src/shared/btebResults.ts';
import {
  deleteBtebDatasetFromDisk,
  loadBtebResultStoreFromDisk,
  rekeyBtebDatasetOnDisk,
  saveBtebDatasetToDisk,
} from './server/btebResultPersistence.ts';
import {
  BtebNoticesStore,
  DEFAULT_OFFICIAL_BTEB_LINKS,
  isValidNoticeId,
  validateBtebNoticeInput,
} from './src/shared/btebNotices.ts';
import {
  loadBtebNoticesFromDisk,
  saveBtebNoticesToDisk,
} from './server/btebNoticesPersistence.ts';
import {
  isValidEntityId,
  isValidReaction,
  sanitizePreferences,
  truncateSnippet,
  validateMessageText,
} from './src/shared/validation.ts';
import {
  SAFETY_WARNING_MESSAGE,
  STRIKE_LIMIT,
  filterMessageWithServerRules,
} from './server/safetyFilter.ts';
import {
  isValidEncryptedEnvelope,
  sanitizeEcdhPublicJwk,
  sanitizeReportSnippets,
  type E2eePublicJwk,
  type EncryptedEnvelope,
} from './src/shared/e2ee.ts';
import { VIBE_MAX_CIPHERTEXT_B64_LEN } from './src/shared/vibeMatch.ts';
import {
  SCHEMATIC_MAX_CIPHERTEXT_B64_LEN,
  SchematicRateLimiter,
  validateSchematicDeltaPacket,
} from './src/shared/blueprintSchematic.ts';
import {
  ADMIN_24H_BAN_MS,
  AbuseReportTracker,
  AdminAuthManager,
  IpBanStore,
  TWO_REPORT_BAN_MS,
  evaluateStrikeEscalation,
  isAbuseAutoBanReason,
} from './server/moderation.ts';

import {
  ExpiringMap,
  SlidingWindowLimiter,
  extractClientIp,
  isPlainObject,
  verifyTurnstileToken,
} from './server/security.ts';
import {
  CampusVibeStore,
  validateVibeText,
} from './src/shared/vibes.ts';
import {
  CONFESSION_IP_COOLDOWN_MS,
  CampusConfessionStore,
  isValidConfessionReaction,
  validateConfessionInput,
} from './src/shared/confessions.ts';
import {
  MAX_ROOM_STROKES,
  validateSketchStroke,
  type SketchStroke,
} from './src/shared/sketchpad.ts';
import {
  validateCodepadPayload,
  validateLogicLabPayload,
  type CodepadState,
  type LogicLabState,
} from './src/shared/engineeringLab.ts';
import {
  computeChemistryState,
  getVibeStamp,
  isValidVibeStampId,
} from './src/shared/chemistry.ts';
import { getShortDepartmentName } from './src/shared/departmentTheme.ts';
import { createStateAdapter } from './server/stateAdapter.ts';
import {
  BROADCAST_COALESCE_INTERVAL_MS,
  BroadcastCoalescer,
  EventLoopLagMonitor,
  MAX_WS_PAYLOAD_BYTES,
  TokenBucketLimiter,
  WS_BACKPRESSURE_LIMIT_BYTES,
  WS_ZOMBIE_REAPER_INTERVAL_MS,
  WS_ZOMBIE_TIMEOUT_MS,
  buildServerHealthTelemetry,
  getSocketBufferedAmount,
  parseMaxConnectionsPerIp,
} from './server/scaling.ts';

import {
  TONG_SEAT_STYLES,
  TongAddaManager,
  isValidTongSeat,
  isValidTongTopic,
  type TongTopicId,
} from './src/shared/tongAdda.ts';
import {
  DEFAULT_WS_HANDSHAKES_PER_MIN,
  HighShieldController,
  MAX_JSON_BODY_SIZE,
  SLOWLORIS_HEADERS_TIMEOUT_MS,
  SLOWLORIS_KEEP_ALIVE_TIMEOUT_MS,
  SLOWLORIS_REQUEST_TIMEOUT_MS,
  buildSecurityHeaders,
  isAllowedWebSocketOrigin,
  isPreviewIframeHost,
  isRateLimitExemptStaticOrPageRoute,
  parseAllowedOrigins,
  parseAutoShieldDurationMs,
  parseAutoShieldThreshold,
  parseMaxTotalConnections,
  shouldServeSpaFallback,
} from './server/ddosGuard.ts';
import { RollingLatencyBuffer } from './server/telemetry.ts';
import {
  applyHtmlCacheHeaders,
  applyImmutableAssetCacheHeaders,
  sendCachedPublicResponse,
} from './server/cacheHeaders.ts';

import {
  buildAdsTxtContent,
  normalizeAdSensePublisherId,
} from './src/shared/adsense.ts';
import {
  DEFAULT_SITE_ORIGIN,
  buildSitemapXml,
  normalizeSiteOrigin,
  renderRouteHtmlWithStatus,
} from './src/shared/seoRoutes.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const PUBLIC_SITE_ORIGIN = normalizeSiteOrigin(
  process.env.SITE_ORIGIN || process.env.APP_URL || DEFAULT_SITE_ORIGIN,
);
const TURNSTILE_SECRET_KEY = (process.env.TURNSTILE_SECRET_KEY ?? '').trim();
const ADSENSE_PUBLISHER_ID = normalizeAdSensePublisherId(
  process.env.ADSENSE_PUBLISHER_ID ?? process.env.VITE_ADSENSE_CLIENT,
);
const ADS_TXT_BODY = buildAdsTxtContent(process.env.ADSENSE_PUBLISHER_ID);
const TURNSTILE_VERIFIED_TTL_MS = 10 * 60 * 1000; // 10 minutes per verified socket
const MAX_CONNECTIONS_PER_IP = parseMaxConnectionsPerIp(
  process.env.MAX_CONNECTIONS_PER_IP,
  25,
);
const MAX_TOTAL_CONNECTIONS = parseMaxTotalConnections(
  process.env.MAX_TOTAL_CONNECTIONS,
  10_000,
);
const ALLOWED_ORIGINS = parseAllowedOrigins(process.env.ALLOWED_ORIGINS);
const AUTO_SHIELD_THRESHOLD = parseAutoShieldThreshold(
  process.env.AUTO_SHIELD_THRESHOLD,
);
const AUTO_SHIELD_DURATION_MS = parseAutoShieldDurationMs(
  process.env.AUTO_SHIELD_DURATION_MIN,
);
const highShield = new HighShieldController({
  baseMaxConnectionsPerIp: MAX_CONNECTIONS_PER_IP,
  maxTotalConnections: MAX_TOTAL_CONNECTIONS,
  autoThreshold: AUTO_SHIELD_THRESHOLD,
  autoDurationMs: AUTO_SHIELD_DURATION_MS,
});
const httpLatencyBuffer = new RollingLatencyBuffer(512);
const wsLatencyBuffer = new RollingLatencyBuffer(512);
const NODE_ID = `node_${process.pid}_${Math.random().toString(36).slice(2, 7)}`;

interface StoredMessage {
  id: string;
  senderSocketId: string;
  text: string;
  encrypted?: boolean;
  timestamp: number;
  reactionsBySocket: Record<string, QuickReaction>;
}

interface EphemeralRoom {
  id: string;
  isDirectChat: boolean;
  participants: [string, string];
  prefsBySocket: Record<string, MatchPreferences>;
  sentCountsBySocket: Record<string, number>;
  friendRequests: Set<string>;
  friendsLinked: boolean;
  revealRequests: Set<string>;
  campusRevealed: boolean;
  usedIcebreakers: Set<string>;
  lastIcebreakerAt: number;
  game: RoomGameServerState | null;
  triviaAdvanceTimer: NodeJS.Timeout | null;
  typingFinishTimer: NodeJS.Timeout | null;
  rpsAdvanceTimer: NodeJS.Timeout | null;
  reflexGoTimer: NodeJS.Timeout | null;
  reflexSecondTapTimer: NodeJS.Timeout | null;
  reflexNextRoundTimer: NodeJS.Timeout | null;
  pictionaryTimer: NodeJS.Timeout | null;
  vivaQuestionTimer: NodeJS.Timeout | null;
  vivaRevealTimer: NodeJS.Timeout | null;
  pomodoro: PomodoroServerState | null;
  pomodoroTimer: NodeJS.Timeout | null;
  championshipChatAwarded: boolean;
  showdownChatAwarded: boolean;
  strokes: SketchStroke[];
  chemistryPoints: number;
  lastSpeakerSocketId: string | null;
  lastSketchChemistryAt: number;
  lastSeenBySocket: Record<string, string | null>;
  e2eePublicKeys: Record<string, E2eePublicJwk | 'unsupported'>;
  e2eeVibeEnvelopes: Record<string, EncryptedEnvelope>;
  p2pActive: boolean;
  voiceOptIn: Set<string>;
  activeVoiceTransferBySocket: Record<
    string,
    { clipId: string; totalChunks: number; seenChunks: Set<number> } | null
  >;
  codepad: CodepadState | null;
  logicLab: LogicLabState | null;
  messages: Map<string, StoredMessage>;
  createdAt: number;
}

interface SafetyState {
  strikes: number;
  cooldownUntil: number | null;
}

interface ModerationReport {
  id: string;
  createdAt: number;
  reason: ReportReason;
  reporterToken: string;
  reportedToken: string;
  reportedIp: string;
  lastMessages: { senderRole: 'reporter' | 'reported'; text: string; timestamp: number }[];
}

interface PendingDirectInvite {
  inviteId: string;
  fromSocketId: string;
  fromToken: string;
  toSocketId: string;
  toToken: string;
  createdAt: number;
}

const matchmaker = new Matchmaker();
const roomsById = new Map<string, EphemeralRoom>();
const roomBySocketId = new Map<string, string>();
const fallbackTimersBySocket = new Map<string, NodeJS.Timeout>();
const safetyBySocketId = new Map<string, SafetyState>();
const lastPongBySocketId = new Map<string, number>();

// Per-socket Token Bucket message rate limiter (smooth 6-msg burst, 1.5 msg/s refill, bounded)
const messageTokenBucket = new TokenBucketLimiter({
  capacity: 6,
  refillPerSec: 1.5,
  maxKeys: 50_000,
  idleTtlMs: 5 * 60 * 1000,
});

// Anonymous identity token <-> socket mapping (strictly in-memory)
const tokenBySocketId = new Map<string, string>();
const socketIdsByToken = new Map<string, Set<string>>();
const lastPrefsBySocketId = new Map<string, MatchPreferences>();
const friendWatchlistBySocketId = new Map<string, Set<string>>();
const queueRequestEpochBySocketId = new Map<string, number>();

// Session-level blocked pairs (sorted tokenA::tokenB) with 6h TTL & bounded size
const BLOCK_TTL_MS = 6 * 60 * 60 * 1000;
const blockedPairs = new ExpiringMap(50_000);

// Pending direct-chat invites between mutual friends (2-minute TTL)
const DIRECT_INVITE_TTL_MS = 2 * 60 * 1000;
const MAX_PENDING_INVITES = 5_000;
const directInvitesById = new Map<string, PendingDirectInvite>();

// In-memory moderation reports store (logs ONLY last 20 non-system messages, 24h TTL)
const MAX_STORED_REPORTS = 200;
const REPORT_TTL_MS = 24 * 60 * 60 * 1000;
const reportsStore: ModerationReport[] = [];

const MAX_ROOM_AGE_MS = 6 * 60 * 60 * 1000;
const GC_INTERVAL_MS = 60_000;
const RATE_LIMIT_WINDOW_MS = 4000;
const RATE_LIMIT_MAX_MESSAGES = 6;
const IP_MESSAGE_RATE_LIMIT_MAX = 25;
const IP_QUEUE_RATE_WINDOW_MS = 30_000;
const IP_QUEUE_RATE_LIMIT_MAX = 12;
const MAX_ROOM_MESSAGES_TRACKED = 300;
const MAX_WATCHLIST_SIZE = 100;
const MAX_WATCHLIST_SCAN = 200;

// Proxy-aware per-IP connection & rate-limit tracking
const ipBySocketId = new Map<string, string>();
const activeConnectionsByIp = new Map<string, number>();
const verifiedTurnstileBySocketId = new Map<string, number>();
const ipMessageLimiter = new SlidingWindowLimiter(
  RATE_LIMIT_WINDOW_MS,
  IP_MESSAGE_RATE_LIMIT_MAX,
);
const ipQueueLimiter = new SlidingWindowLimiter(
  IP_QUEUE_RATE_WINDOW_MS,
  IP_QUEUE_RATE_LIMIT_MAX,
);

// Ephemeral Campus Vibe Ticker store (15m TTL, max 25 items, 3m per-socket cooldown)
const campusVibeStore = new CampusVibeStore();
const ipVibeLimiter = new SlidingWindowLimiter(60_000, 3);

// Bounded Zero-PII Anonymized Ambient Activity Ring Buffer (coalesced into 3s campus_pulse ticks)
const activityTicker = new ActivityTickerBuffer();

// 24-Hour Ephemeral Campus Confessions Wall (24h TTL, bounded max 200 items, 10m per-IP cooldown)
const confessionStore = new CampusConfessionStore();
const confessionReactLimiter = new SlidingWindowLimiter(15_000, 20);
const confessionReportLimiter = new SlidingWindowLimiter(60_000, 6);
const confessionApiLimiter = new SlidingWindowLimiter(10_000, 30);

// 4-Student Topic-Based "টং আড্ডা (Tong Adda)" Micro-Group Tables
const tongManager = new TongAddaManager();
const tongJoinLimiter = new SlidingWindowLimiter(20_000, 10);
const tongVoteLimiter = new SlidingWindowLimiter(30_000, 6);

// Anti-DDoS WebSocket Handshake & HTTP API per-IP rate limiters
const wsHandshakeLimiter = new SlidingWindowLimiter(
  60_000,
  DEFAULT_WS_HANDSHAKES_PER_MIN,
);
const apiGeneralLimiter = new SlidingWindowLimiter(10_000, 40);
const pollApiLimiter = new SlidingWindowLimiter(10_000, 30);
const adminApiLimiter = new SlidingWindowLimiter(60_000, 60);

// Daily National Polytechnic Poll (rotates automatically at 00:00 BD Time UTC+6)
const dailyPollStore = new DailyPollStore();

// Live Daily/Weekly Campus Championship & Department Battle (anti-bot capped, zero PII)
const campusChampionship = new CampusChampionshipStore();

// Live 24/7 Campus Showdown (8-Dept Tug-of-War & Govt vs. Private, UTC+6 daily counters, zero PII)
const campusShowdown = new CampusShowdownStore();

// Live Public Safety & Transparency anonymized counters (zero PII)
const safetyTransparency = new SafetyTransparencyTracker();
const transparencyApiLimiter = new SlidingWindowLimiter(10_000, 30);

// Roll-Based BTEB Result Finder store (admin-uploaded official sheets, persisted safely under ./data/bteb-sheets/)
const btebResultStore = new BtebResultStore();
loadBtebResultStoreFromDisk(btebResultStore);
const btebBatchManager = new BtebBatchUploadManager();
const btebNoticesStore = new BtebNoticesStore();
loadBtebNoticesFromDisk(btebNoticesStore);
const sponsorMetricsTracker = new DailySponsorMetricsTracker();
const btebResultApiLimiter = new SlidingWindowLimiter(60_000, 30);
const adminBtebBatchLimiter = new SlidingWindowLimiter(60_000, 120);

// Per-socket anti-spam limiters for all non-message events
const typingLimiter = new SlidingWindowLimiter(3_000, 10);
const reactionLimiter = new SlidingWindowLimiter(4_000, 12);
const icebreakerLimiter = new SlidingWindowLimiter(8_000, 4);
const revealLimiter = new SlidingWindowLimiter(10_000, 4);
const friendActionLimiter = new SlidingWindowLimiter(10_000, 4);
const inviteLimiter = new SlidingWindowLimiter(30_000, 5);
const gameActionLimiter = new SlidingWindowLimiter(4_000, 15);
const prefsUpdateLimiter = new SlidingWindowLimiter(5_000, 8);
const statsRequestLimiter = new SlidingWindowLimiter(10_000, 5);
const identityLimiter = new SlidingWindowLimiter(15_000, 6);
const reportLimiter = new SlidingWindowLimiter(60_000, 3);
const sketchLimiter = new SlidingWindowLimiter(2_000, 35);
const stampLimiter = new SlidingWindowLimiter(10_000, 4);
const vibePostBurstLimiter = new SlidingWindowLimiter(10_000, 4);
const seenLimiter = new SlidingWindowLimiter(2_000, 12);
const typingGameLimiter = new SlidingWindowLimiter(2_000, 28);
const pollVoteLimiter = new SlidingWindowLimiter(10_000, 4);
const todSpinLimiter = new SlidingWindowLimiter(3_000, 4);
const rtcSignalLimiter = new SlidingWindowLimiter(15_000, 45);
const flexShareLimiter = new SlidingWindowLimiter(60_000, 3);
const voiceToggleLimiter = new SlidingWindowLimiter(15_000, 8);
const voiceClipLimiter = new SlidingWindowLimiter(60_000, VOICE_CLIPS_PER_MINUTE);
const codepadLimiter = new SlidingWindowLimiter(10_000, 24);
const logicLabLimiter = new SlidingWindowLimiter(10_000, 32);
const enginePingLimiter = new SlidingWindowLimiter(10_000, 6);
const schematicRateLimiter = new SchematicRateLimiter();

// Zero-tolerance anti-harassment IP bans, 2-report tracker & private /admin auth
const ipBanStore = new IpBanStore();
const abuseReportTracker = new AbuseReportTracker();
const adminAuth = new AdminAuthManager(process.env.ADMIN_SECRET);
const adminLoginLimiter = new SlidingWindowLimiter(15 * 60 * 1000, 8);

const allSocketLimiters = [
  typingLimiter,
  reactionLimiter,
  icebreakerLimiter,
  revealLimiter,
  friendActionLimiter,
  inviteLimiter,
  gameActionLimiter,
  prefsUpdateLimiter,
  statsRequestLimiter,
  identityLimiter,
  reportLimiter,
  sketchLimiter,
  stampLimiter,
  vibePostBurstLimiter,
  seenLimiter,
  typingGameLimiter,
  pollVoteLimiter,
  todSpinLimiter,
  rtcSignalLimiter,
  flexShareLimiter,
  voiceToggleLimiter,
  voiceClipLimiter,
  codepadLimiter,
  logicLabLimiter,
  enginePingLimiter,
  tongJoinLimiter,
  tongVoteLimiter,
];

const httpApiFloodLimiters = new Set<SlidingWindowLimiter>([
  apiGeneralLimiter,
  pollApiLimiter,
  transparencyApiLimiter,
  confessionApiLimiter,
  adminApiLimiter,
  btebResultApiLimiter,
]);

function allowWithShield(
  limiter: SlidingWindowLimiter,
  key: string,
  now = Date.now(),
): boolean {
  const effectiveMax = highShield.scaleLimit(limiter.getBaseMaxEvents());
  const allowed = limiter.allow(key, now, effectiveMax);
  if (!allowed) {
    if (limiter === wsHandshakeLimiter) {
      highShield.recordSignal('ws_upgrade_burst', 1, now);
    } else if (httpApiFloodLimiters.has(limiter)) {
      highShield.recordSignal('http_rate_limit', 1, now);
    }
  }
  return allowed;
}

function isValidToken(value: unknown): value is string {
  return typeof value === 'string' && /^[a-zA-Z0-9_-]{8,80}$/.test(value);
}

function pairKey(tokenA: string, tokenB: string): string {
  return tokenA < tokenB ? `${tokenA}::${tokenB}` : `${tokenB}::${tokenA}`;
}

function isPairBlocked(tokenA: string, tokenB: string): boolean {
  return blockedPairs.hasActive(pairKey(tokenA, tokenB));
}

function blockPair(tokenA: string, tokenB: string) {
  if (!tokenA || !tokenB || tokenA === tokenB) return;
  blockedPairs.set(pairKey(tokenA, tokenB), Date.now() + BLOCK_TTL_MS);
}

function bumpQueueEpoch(socketId: string): number {
  const next = (queueRequestEpochBySocketId.get(socketId) ?? 0) + 1;
  queueRequestEpochBySocketId.set(socketId, next);
  return next;
}

function getTokenForSocket(socketId: string): string {
  return tokenBySocketId.get(socketId) ?? socketId;
}

function getOnlineSocketForToken(token: string): string | null {
  const set = socketIdsByToken.get(token);
  if (!set || set.size === 0) return null;
  // Return most recently connected socket ID in set
  let latest: string | null = null;
  for (const id of set) latest = id;
  return latest;
}

function isTokenOnline(token: string): boolean {
  const set = socketIdsByToken.get(token);
  return Boolean(set && set.size > 0);
}

function emitFriendStatuses(io: SocketIOServer, targetSocketId: string) {
  const watchlist = friendWatchlistBySocketId.get(targetSocketId);
  if (!watchlist || watchlist.size === 0) return;
  const statuses: Record<string, boolean> = {};
  for (const friendToken of watchlist) {
    statuses[friendToken] = isTokenOnline(friendToken);
  }
  io.to(targetSocketId).emit('friends:online_status', statuses);
}

function notifyWatchersOfToken(io: SocketIOServer, changedToken: string) {
  const online = isTokenOnline(changedToken);
  for (const [socketId, watchlist] of friendWatchlistBySocketId.entries()) {
    if (watchlist.has(changedToken)) {
      io.to(socketId).emit('friends:online_status', { [changedToken]: online });
    }
  }
}

function isValidReportReason(value: unknown): value is ReportReason {
  return (
    typeof value === 'string' &&
    (REPORT_REASONS as readonly string[]).includes(value)
  );
}

function checkRateLimit(socketId: string, now = Date.now()): boolean {
  const scale = highShield.isEnabled() ? 0.5 : 1;
  return messageTokenBucket.consume(socketId, 1, now, scale);
}

function clearFallbackTimer(socketId: string) {
  const existing = fallbackTimersBySocket.get(socketId);
  if (existing) {
    clearTimeout(existing);
    fallbackTimersBySocket.delete(socketId);
  }
}

function getPeerSocketId(room: EphemeralRoom, socketId: string): string {
  return room.participants[0] === socketId
    ? room.participants[1]
    : room.participants[0];
}

function getSafetyState(socketId: string, now = Date.now()): SafetyState {
  const state = safetyBySocketId.get(socketId);
  if (!state) {
    const fresh: SafetyState = { strikes: 0, cooldownUntil: null };
    safetyBySocketId.set(socketId, fresh);
    return fresh;
  }
  if (state.cooldownUntil !== null && now >= state.cooldownUntil) {
    state.strikes = 0;
    state.cooldownUntil = null;
  }
  return state;
}

async function startServer() {
  const stateAdapter = await createStateAdapter({
    redisUrl: process.env.REDIS_URL,
  });
  const eventLoopLagMonitor = new EventLoopLagMonitor(1_000);
  eventLoopLagMonitor.start();

  const app = express();
  app.disable('x-powered-by');
  // Trust reverse proxy headers from Nginx / Cloudflare
  app.set('trust proxy', true);

  const httpServer = http.createServer(app);
  // Slowloris & slow-HTTP attack hardening
  httpServer.headersTimeout = SLOWLORIS_HEADERS_TIMEOUT_MS;
  httpServer.requestTimeout = SLOWLORIS_REQUEST_TIMEOUT_MS;
  httpServer.keepAliveTimeout = SLOWLORIS_KEEP_ALIVE_TIMEOUT_MS;

  const io = new SocketIOServer(httpServer, {
    path: '/socket.io',
    cors: {
      origin: false,
    },
    maxHttpBufferSize: MAX_WS_PAYLOAD_BYTES, // Strict 16 KB text-only cap
    pingInterval: 25_000,
    pingTimeout: 20_000,
    allowRequest: (req, callback) => {
      // 1. Validate WebSocket Origin header (blocks Cross-Site WebSocket Hijacking / bot embeds)
      const originCheck = isAllowedWebSocketOrigin({
        originHeader: req.headers.origin,
        hostHeader: req.headers.host,
        forwardedHostHeader: req.headers['x-forwarded-host'],
        allowedOrigins: ALLOWED_ORIGINS,
      });
      if (!originCheck.ok) {
        highShield.recordSignal('ws_upgrade_burst');
        return callback(originCheck.reason ?? 'Origin rejected', false);
      }

      const rawUrl = req.url ?? '';
      const isInitialHandshake = !rawUrl.includes('sid=');

      // 2. Global MAX_TOTAL_CONNECTIONS circuit breaker (graceful load shedding)
      if (
        isInitialHandshake &&
        io.engine.clientsCount >= highShield.getMaxTotalConnections()
      ) {
        return callback(
          '503 Service Unavailable: server at capacity. Please retry shortly.',
          false,
        );
      }

      // 3. Per-IP WebSocket upgrade/handshake rate limiter (tightened 50% in High-Shield Mode)
      if (isInitialHandshake) {
        const reqIp = extractClientIp(req.headers, req.socket.remoteAddress);
        if (reqIp !== 'unknown' && !allowWithShield(wsHandshakeLimiter, reqIp)) {
          return callback(
            '429 Too Many Requests: WebSocket handshake rate limit exceeded.',
            false,
          );
        }
      }

      return callback(null, true);
    },
  });

  // Enforce IP bans, global cap & per-IP WebSocket connection cap using CF-Connecting-IP / X-Forwarded-For
  io.use((socket, next) => {
    const clientIp = extractClientIp(
      socket.handshake.headers,
      socket.handshake.address,
    );
    if (io.engine.clientsCount >= highShield.getMaxTotalConnections()) {
      return next(
        new Error('Server is temporarily at capacity (503). Please retry shortly.'),
      );
    }
    const activeBan = ipBanStore.getActiveBan(clientIp);
    if (activeBan) {
      const durationNote =
        activeBan.expiresAt === null
          ? 'permanently banned'
          : `temporarily banned until ${new Date(activeBan.expiresAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`;
      return next(
        new Error(
          `Access suspended: your network is ${durationNote} due to ${activeBan.reason}.`,
        ),
      );
    }
    const currentCount = activeConnectionsByIp.get(clientIp) ?? 0;
    const effectivePerIpCap = highShield.getEffectiveMaxConnectionsPerIp();
    if (clientIp !== 'unknown' && currentCount >= effectivePerIpCap) {
      highShield.recordSignal('ws_upgrade_burst');
      return next(
        new Error(
          highShield.isEnabled()
            ? 'High-Shield Mode active: too many active tabs from your network.'
            : 'Too many active connections from your network. Please close unused tabs.',
        ),
      );
    }
    ipBySocketId.set(socket.id, clientIp);
    activeConnectionsByIp.set(clientIp, currentCount + 1);
    return next();
  });

  // Strict security headers & Content-Security-Policy across all routes
  app.use((req, res, next) => {
    const isApiRoute = req.path.startsWith('/api');
    const allowPreviewIframe = isPreviewIframeHost(
      req.headers.host,
      req.headers['x-forwarded-host'],
    );
    const headers = buildSecurityHeaders({
      isApiRoute,
      allowPreviewIframe,
      enableAdsense: Boolean(ADSENSE_PUBLISHER_ID),
    });
    for (const [key, val] of Object.entries(headers)) {
      if (val) res.setHeader(key, val);
    }
    next();
  });

  // Dynamic IAB /ads.txt endpoint (serves publisher line when ADSENSE_PUBLISHER_ID is set, clean 404 when unset)
  app.get('/ads.txt', (_req, res) => {
    if (!ADS_TXT_BODY) {
      res.setHeader('Cache-Control', 'no-cache');
      res.status(404).type('text/plain; charset=utf-8').send('Not found\n');
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.status(200).send(ADS_TXT_BODY);
  });

  // Lightweight rolling HTTP/API latency instrumentation (zero PII, O(1) ring buffer)
  app.use((req, res, next) => {
    if (req.path.startsWith('/api') || req.path === '/health') {
      const startedAt = performance.now();
      res.on('finish', () => {
        httpLatencyBuffer.record(performance.now() - startedAt);
      });
    }
    next();
  });

  // Global connection circuit breaker for public /api/* under extreme flood (503 graceful shed)
  app.use('/api', (req, res, next) => {
    if (
      !req.path.startsWith('/admin') &&
      req.path !== '/health' &&
      io.engine.clientsCount >= highShield.getMaxTotalConnections()
    ) {
      res.setHeader('Retry-After', '5');
      res.status(503).json({
        error: 'Server is currently at peak capacity. Please retry in a few seconds.',
      });
      return;
    }
    next();
  });

  const standardJsonParser = express.json({ limit: MAX_JSON_BODY_SIZE });
  const adminResultSheetJsonParser = express.json({ limit: '2mb' });

  app.use((req, res, next) => {
    if (
      req.method === 'POST' &&
      (req.path === '/api/admin/bteb-results' ||
        req.path === '/api/admin/bteb-results/batch')
    ) {
      // Rate-limit & authenticate BEFORE accepting a larger result sheet payload to block unauthenticated memory floods
      const clientIp = extractClientIp(req.headers, req.socket.remoteAddress);
      const isBatchRoute = req.path === '/api/admin/bteb-results/batch';
      const auth = adminAuth.authenticateHeaders(req.headers);
      if (!auth.ok) {
        if (clientIp !== 'unknown' && !allowWithShield(adminApiLimiter, clientIp)) {
          res.setHeader('Cache-Control', 'no-store, max-age=0');
          res.setHeader('Pragma', 'no-cache');
          res.setHeader('Retry-After', '10');
          res.status(429).json({ error: 'Too many admin API requests.' });
          return;
        }
        res.setHeader('Cache-Control', 'no-store, max-age=0');
        res.setHeader('Pragma', 'no-cache');
        res.status(auth.status).json({ error: auth.error });
        return;
      }
      const limiter = isBatchRoute ? adminBtebBatchLimiter : adminApiLimiter;
      if (clientIp !== 'unknown' && !allowWithShield(limiter, clientIp)) {
        res.setHeader('Cache-Control', 'no-store, max-age=0');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Retry-After', isBatchRoute ? '6' : '10');
        res.status(429).json({
          error: 'Upload rate limit reached briefly. Waiting automatically before next batch.',
        });
        return;
      }
      adminResultSheetJsonParser(req, res, next);
      return;
    }
    standardJsonParser(req, res, next);
  });
  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction,
    ) => {
      if (
        err &&
        typeof err === 'object' &&
        'type' in err &&
        (err as { type?: unknown }).type === 'entity.parse.failed'
      ) {
        highShield.recordSignal('malformed_payload');
        res.status(400).json({ error: 'Invalid JSON payload' });
        return;
      }
      if (
        err &&
        typeof err === 'object' &&
        'status' in err &&
        (err as { status?: unknown }).status === 413
      ) {
        highShield.recordSignal('malformed_payload');
        res.status(413).json({ error: 'Payload too large' });
        return;
      }
      next(err);
    },
  );

  // Subscribe to cross-node IP ban broadcasts when running horizontally via Redis
  const unsubscribeBanPubSub = await stateAdapter.subscribe(
    'ban_broadcast',
    (payloadJson: string) => {
      try {
        const msg = JSON.parse(payloadJson) as {
          nodeId?: string;
          ip?: string;
          reason?: string;
          expiresAt?: number | null;
          source?: 'auto_report' | 'strike_limit' | 'admin';
        };
        if (!msg.ip || msg.nodeId === NODE_ID) return;
        const durationMs =
          msg.expiresAt === null || typeof msg.expiresAt !== 'number'
            ? null
            : Math.max(60_000, msg.expiresAt - Date.now());
        ipBanStore.banIp(
          msg.ip,
          durationMs,
          msg.reason ?? 'Cross-node moderation ban',
          msg.source ?? 'admin',
        );
        disconnectBannedIp(
          msg.ip,
          msg.reason ?? 'Policy violation',
          msg.expiresAt ?? null,
        );
      } catch {
        // Ignore malformed pub/sub payloads
      }
    },
  );

  // Subscribe to cross-node High-Shield Mode broadcasts when running horizontally via Redis
  const unsubscribeShieldPubSub = await stateAdapter.subscribe(
    'shield_mode_broadcast',
    (payloadJson: string) => {
      try {
        const msg = JSON.parse(payloadJson) as {
          nodeId?: string;
          enabled?: boolean;
          mode?: string;
        };
        if (msg.nodeId === NODE_ID) return;
        if (msg.mode === 'auto') {
          highShield.resumeAuto();
          return;
        }
        if (typeof msg.enabled === 'boolean') {
          highShield.setEnabled(msg.enabled);
        }
      } catch {
        // Ignore malformed payloads
      }
    },
  );

  // Enforce no-cache on all /api/* routes by default
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-cache');
    next();
  });

  function getCampusPulsePayload() {
    const activeDepartments: MatchPreferences['department'][] = [];
    const activeInstitutes: string[] = [];
    const divisionSamples: DivisionActivitySample[] = [];
    const campusActivityCounts: Record<string, number> = {};
    for (const [sockId, prefs] of lastPrefsBySocketId.entries()) {
      if (io.sockets.sockets.has(sockId)) {
        activeDepartments.push(prefs.department);
        activeInstitutes.push(prefs.institute);
        divisionSamples.push({
          institute: prefs.institute,
          division: prefs.division,
        });
        if (prefs.institute && prefs.institute !== ANY_INSTITUTE) {
          campusActivityCounts[prefs.institute] =
            (campusActivityCounts[prefs.institute] ?? 0) + 1;
        }
      }
    }
    void stateAdapter
      .setCampusActivity(NODE_ID, campusActivityCounts, 30_000)
      .catch(() => {});
    void stateAdapter
      .setCounter('online_count', io.engine.clientsCount)
      .catch(() => {});

    const activeBansCount = ipBanStore.listActiveBans().length;
    let activeCooldownsCount = 0;
    const now = Date.now();
    for (const s of safetyBySocketId.values()) {
      if (s.cooldownUntil !== null && s.cooldownUntil > now) {
        activeCooldownsCount += 1;
      }
    }

    const pulse = computeCampusPulse(
      activeDepartments,
      io.engine.clientsCount,
      4,
      activeInstitutes,
      5,
      INSTITUTE_PRIVACY_THRESHOLD,
    );
    return {
      ...pulse,
      safetyStats: safetyTransparency.getSummary(
        activeBansCount + activeCooldownsCount,
        now,
      ),
      championship: campusChampionship.getSnapshot(
        activeInstitutes,
        activeDepartments,
        now,
      ),
      showdown: campusShowdown.getSnapshot(
        activeInstitutes,
        activeDepartments,
        now,
      ),
      divisionPulse: computeDivisionPulse(divisionSamples),
      recentActivity: activityTicker.getSnapshot(8, now),
    };
  }

  // 3-second Coalesced Broadcast Scheduler (pre-serializes once per tick + 64KB backpressure guard)
  const broadcastCoalescer = new BroadcastCoalescer({
    intervalMs: BROADCAST_COALESCE_INTERVAL_MS,
    backpressureLimitBytes: WS_BACKPRESSURE_LIMIT_BYTES,
    getSockets: () => {
      const list: {
        id: string;
        connected: boolean;
        getBufferedAmount: () => number;
        emit: (event: string, payload: unknown) => void;
      }[] = [];
      for (const sock of io.sockets.sockets.values()) {
        list.push({
          id: sock.id,
          connected: sock.connected,
          getBufferedAmount: () =>
            getSocketBufferedAmount(
              sock as unknown as Parameters<typeof getSocketBufferedAmount>[0],
            ),
          emit: (event: string, payload: unknown) => {
            sock.emit(event, payload);
          },
        });
      }
      return list;
    },
  });

  broadcastCoalescer.registerChannel('online', {
    event: 'stats:online',
    buildPayload: () => ({ onlineCount: io.engine.clientsCount }),
  });

  broadcastCoalescer.registerChannel('campus_pulse', {
    event: 'stats:campus_pulse',
    buildPayload: () => getCampusPulsePayload(),
  });

  broadcastCoalescer.registerChannel('vibes', {
    event: 'vibes:list',
    buildPayload: () => campusVibeStore.getActive(),
  });

  broadcastCoalescer.registerChannel('poll', {
    event: 'poll:update',
    buildPayload: () => dailyPollStore.getPublicSnapshot(),
  });

  broadcastCoalescer.registerChannel('confessions', {
    event: 'confessions:list',
    buildPayload: () => confessionStore.getPublicList(),
  });

  broadcastCoalescer.registerChannel('tong_stats', {
    event: 'tong:stats',
    buildPayload: () => tongManager.getTopicCounts(),
  });

  broadcastCoalescer.start();

  function broadcastCampusPulse(_immediate = false) {
    broadcastCoalescer.markDirty('campus_pulse');
  }

  function broadcastOnlineCount() {
    broadcastCoalescer.markDirty('online');
    broadcastCoalescer.markDirty('campus_pulse');
  }

  function getHealthTelemetry() {
    const coalescerMetrics = broadcastCoalescer.getMetrics();
    let activeE2eeRooms = 0;
    let activeP2pRooms = 0;
    for (const room of roomsById.values()) {
      let validKeys = 0;
      for (const entry of Object.values(room.e2eePublicKeys)) {
        if (entry && entry !== 'unsupported') validKeys += 1;
      }
      if (validKeys >= 2) activeE2eeRooms += 1;
      if (room.p2pActive) activeP2pRooms += 1;
    }
    const autoShield = highShield.getSnapshot();
    return buildServerHealthTelemetry({
      activeConnections: io.engine.clientsCount,
      activeRooms: roomsById.size,
      activeE2eeRooms,
      activeP2pRooms,
      activeTongTables: tongManager.activeTableCount(),
      tongUsers: tongManager.activeMemberCount(),
      waitingQueueDepth: matchmaker.size(),
      eventLoopLagMs: eventLoopLagMonitor.getLagMs(),
      httpLatencyMs: httpLatencyBuffer.getPercentiles(),
      wsLatencyMs: wsLatencyBuffer.getPercentiles(),
      stateAdapter: stateAdapter.mode,
      backpressureSkipped: coalescerMetrics.socketsSkippedBackpressure,
      maxConnectionsPerIp: highShield.getEffectiveMaxConnectionsPerIp(),
      maxTotalConnections: highShield.getMaxTotalConnections(),
      highShieldMode: autoShield.enabled,
      highShieldActivatedAt: autoShield.activatedAt,
      autoShield,
    });
  }

  // 30-second ping/pong zombie-connection reaper
  const zombieReaperInterval = setInterval(() => {
    const now = Date.now();
    for (const [sockId, lastSeenAt] of lastPongBySocketId.entries()) {
      const sock = io.sockets.sockets.get(sockId);
      if (!sock || !sock.connected) {
        lastPongBySocketId.delete(sockId);
        continue;
      }
      if (now - lastSeenAt >= WS_ZOMBIE_TIMEOUT_MS) {
        lastPongBySocketId.delete(sockId);
        sock.disconnect(true);
      }
    }
  }, WS_ZOMBIE_REAPER_INTERVAL_MS);
  zombieReaperInterval.unref();

  // Comprehensive periodic TTL garbage collection for 24/7 operation on a 2GB VPS
  function runServerGarbageCollection() {
    const now = Date.now();
    const isConnected = (sockId: string) => io.sockets.sockets.has(sockId);

    // 1. Prune IP & per-socket rate limiters
    ipMessageLimiter.prune(now);
    ipQueueLimiter.prune(now);
    ipVibeLimiter.prune(now);
    wsHandshakeLimiter.prune(now);
    apiGeneralLimiter.prune(now);
    pollApiLimiter.prune(now);
    adminApiLimiter.prune(now);
    adminLoginLimiter.prune(now);
    transparencyApiLimiter.prune(now);
    btebResultApiLimiter.prune(now);
    adminBtebBatchLimiter.prune(now);
    btebBatchManager.prune(now);
    for (const limiter of allSocketLimiters) {
      limiter.prune(now);
    }

    // 2. Prune expired bans, report trackers, admin sessions, block pairs, vibes, championship & report logs
    ipBanStore.prune(now);
    abuseReportTracker.prune(now);
    adminAuth.prune(now);
    blockedPairs.prune(now);
    campusVibeStore.prune(now);
    campusChampionship.pruneExpiredLogs(now);
    campusShowdown.pruneExpiredLogs(now);
    while (reportsStore.length > 0 && now - reportsStore[0].createdAt >= REPORT_TTL_MS) {
      reportsStore.shift();
    }

    // 3. Prune expired or orphaned direct invites
    for (const [id, invite] of directInvitesById.entries()) {
      if (
        now - invite.createdAt >= DIRECT_INVITE_TTL_MS ||
        !isConnected(invite.fromSocketId) ||
        !isConnected(invite.toSocketId)
      ) {
        directInvitesById.delete(id);
      }
    }

    // 4. Prune orphaned queue entries & timers
    matchmaker.pruneStale(isConnected, now);
    for (const [sockId, timer] of fallbackTimersBySocket.entries()) {
      if (!isConnected(sockId) || !matchmaker.has(sockId)) {
        clearTimeout(timer);
        fallbackTimersBySocket.delete(sockId);
      }
    }

    // 5. Prune stale/expired rooms
    for (const [roomId, room] of roomsById.entries()) {
      const [sockA, sockB] = room.participants;
      if (
        !isConnected(sockA) ||
        !isConnected(sockB) ||
        now - room.createdAt >= MAX_ROOM_AGE_MS
      ) {
        roomsById.delete(roomId);
        clearRoomGameTimers(room);
        room.game = null;
        room.pomodoro = null;
        room.strokes = [];
        room.chemistryPoints = 0;
        room.lastSpeakerSocketId = null;
        room.revealRequests.clear();
        room.friendRequests.clear();
        room.usedIcebreakers.clear();
        room.voiceOptIn.clear();
        room.activeVoiceTransferBySocket = {};
        room.e2eePublicKeys = {};
        room.e2eeVibeEnvelopes = {};
        room.codepad = null;
        room.logicLab = null;
        room.messages.clear();
        roomBySocketId.delete(sockA);
        roomBySocketId.delete(sockB);
        if (isConnected(sockA)) {
          io.to(sockA).emit('chat:ended', { roomId, reason: 'stranger_left' });
        }
        if (isConnected(sockB)) {
          io.to(sockB).emit('chat:ended', { roomId, reason: 'stranger_left' });
        }
      }
    }

    // 6. Prune stale per-socket Maps (safety, turnstile, token buckets, prefs, watchlist, tokens, epoch, heartbeats)
    messageTokenBucket.prune(now);
    stateAdapter.prune(now);
    if (confessionStore.prune(now) > 0) {
      broadcastCoalescer.markDirty('confessions');
    }
    if (tongManager.prune(isConnected, now) > 0) {
      broadcastCoalescer.markDirty('tong_stats');
    }
    confessionReactLimiter.prune(now);
    confessionReportLimiter.prune(now);
    confessionApiLimiter.prune(now);
    schematicRateLimiter.prune(now);
    for (const [sockId, state] of safetyBySocketId.entries()) {
      if (state.cooldownUntil !== null && now >= state.cooldownUntil) {
        state.strikes = 0;
        state.cooldownUntil = null;
      }
      if (!isConnected(sockId)) safetyBySocketId.delete(sockId);
    }
    for (const [sockId, verifiedAt] of verifiedTurnstileBySocketId.entries()) {
      if (!isConnected(sockId) || now - verifiedAt >= TURNSTILE_VERIFIED_TTL_MS) {
        verifiedTurnstileBySocketId.delete(sockId);
      }
    }
    for (const sockId of lastPongBySocketId.keys()) {
      if (!isConnected(sockId)) lastPongBySocketId.delete(sockId);
    }
    for (const sockId of lastPrefsBySocketId.keys()) {
      if (!isConnected(sockId)) lastPrefsBySocketId.delete(sockId);
    }
    for (const sockId of friendWatchlistBySocketId.keys()) {
      if (!isConnected(sockId)) friendWatchlistBySocketId.delete(sockId);
    }
    for (const sockId of queueRequestEpochBySocketId.keys()) {
      if (!isConnected(sockId)) queueRequestEpochBySocketId.delete(sockId);
    }
    for (const sockId of tokenBySocketId.keys()) {
      if (!isConnected(sockId)) tokenBySocketId.delete(sockId);
    }
    for (const [token, set] of socketIdsByToken.entries()) {
      for (const sockId of set) {
        if (!isConnected(sockId)) set.delete(sockId);
      }
      if (set.size === 0) socketIdsByToken.delete(token);
    }

    // 7. Reconcile activeConnectionsByIp against live sockets to prevent lockout drift
    const liveIpCounts = new Map<string, number>();
    for (const [sockId, ip] of ipBySocketId.entries()) {
      if (!isConnected(sockId)) {
        ipBySocketId.delete(sockId);
        continue;
      }
      liveIpCounts.set(ip, (liveIpCounts.get(ip) ?? 0) + 1);
    }
    activeConnectionsByIp.clear();
    for (const [ip, count] of liveIpCounts.entries()) {
      activeConnectionsByIp.set(ip, count);
    }

    // 8. Auto-rotate Daily National Polytechnic Poll at 00:00 Bangladesh Time (UTC+6)
    if (dailyPollStore.ensureCurrentDay(now)) {
      broadcastCoalescer.markDirty('poll');
    }

    // 9. Evaluate autonomous Auto-Shield recovery / extension on idle intervals
    highShield.evaluate(now);
  }

  const gcInterval = setInterval(runServerGarbageCollection, GC_INTERVAL_MS);
  gcInterval.unref();

  function clearRoomGameTimers(room: EphemeralRoom) {
    if (room.triviaAdvanceTimer) {
      clearTimeout(room.triviaAdvanceTimer);
      room.triviaAdvanceTimer = null;
    }
    if (room.typingFinishTimer) {
      clearTimeout(room.typingFinishTimer);
      room.typingFinishTimer = null;
    }
    if (room.rpsAdvanceTimer) {
      clearTimeout(room.rpsAdvanceTimer);
      room.rpsAdvanceTimer = null;
    }
    if (room.reflexGoTimer) {
      clearTimeout(room.reflexGoTimer);
      room.reflexGoTimer = null;
    }
    if (room.reflexSecondTapTimer) {
      clearTimeout(room.reflexSecondTapTimer);
      room.reflexSecondTapTimer = null;
    }
    if (room.reflexNextRoundTimer) {
      clearTimeout(room.reflexNextRoundTimer);
      room.reflexNextRoundTimer = null;
    }
    if (room.pictionaryTimer) {
      clearTimeout(room.pictionaryTimer);
      room.pictionaryTimer = null;
    }
    if (room.vivaQuestionTimer) {
      clearTimeout(room.vivaQuestionTimer);
      room.vivaQuestionTimer = null;
    }
    if (room.vivaRevealTimer) {
      clearTimeout(room.vivaRevealTimer);
      room.vivaRevealTimer = null;
    }
    if (room.pomodoroTimer) {
      clearTimeout(room.pomodoroTimer);
      room.pomodoroTimer = null;
    }
  }

  function emitRoomPomodoroState(room: EphemeralRoom) {
    const [sockA, sockB] = room.participants;
    const now = Date.now();
    io.to(sockA).emit(
      'pomodoro:state',
      serializePomodoroForSocket(room.pomodoro, sockA, now),
    );
    io.to(sockB).emit(
      'pomodoro:state',
      serializePomodoroForSocket(room.pomodoro, sockB, now),
    );
  }

  function clearRoomPomodoroTimer(room: EphemeralRoom) {
    if (room.pomodoroTimer) {
      clearTimeout(room.pomodoroTimer);
      room.pomodoroTimer = null;
    }
  }

  function schedulePomodoroTimer(roomId: string) {
    const room = roomsById.get(roomId);
    if (!room || !room.pomodoro) return;
    clearRoomPomodoroTimer(room);

    const delayMs = Math.max(250, room.pomodoro.endsAt - Date.now());
    room.pomodoroTimer = setTimeout(() => {
      const activeRoom = roomsById.get(roomId);
      if (!activeRoom || !activeRoom.pomodoro) return;
      activeRoom.pomodoroTimer = null;

      if (activeRoom.pomodoro.phase === 'focus') {
        const sprintRound = activeRoom.pomodoro.cycle;
        activeRoom.pomodoro = transitionPomodoroToBreak(
          activeRoom.pomodoro,
          Date.now(),
          POMODORO_BREAK_MS,
        );
        emitRoomPomodoroState(activeRoom);
        bumpRoomChemistry(activeRoom, 8);
        const [sA, sB] = activeRoom.participants;
        awardShowdownForSocket(
          sA,
          'study_sprint',
          `sprint:${activeRoom.id}:${sprintRound}:${sA}`,
        );
        awardShowdownForSocket(
          sB,
          'study_sprint',
          `sprint:${activeRoom.id}:${sprintRound}:${sB}`,
        );
        schedulePomodoroTimer(roomId);
      } else {
        activeRoom.pomodoro = null;
        emitRoomPomodoroState(activeRoom);
      }
    }, delayMs);
    room.pomodoroTimer.unref();
  }

  function emitRoomGameState(room: EphemeralRoom) {
    const [sockA, sockB] = room.participants;
    if (!room.game) {
      io.to(sockA).emit('game:state', null);
      io.to(sockB).emit('game:state', null);
      return;
    }
    if (room.game.type === 'tictactoe') {
      io.to(sockA).emit(
        'game:state',
        serializeTicTacToeForSocket(room.game, sockA, sockB),
      );
      io.to(sockB).emit(
        'game:state',
        serializeTicTacToeForSocket(room.game, sockB, sockA),
      );
    } else if (room.game.type === 'trivia') {
      io.to(sockA).emit(
        'game:state',
        serializeTriviaForSocket(room.game, sockA, sockB),
      );
      io.to(sockB).emit(
        'game:state',
        serializeTriviaForSocket(room.game, sockB, sockA),
      );
    } else if (room.game.type === 'typing') {
      io.to(sockA).emit(
        'game:state',
        serializeTypingForSocket(room.game, sockA, sockB),
      );
      io.to(sockB).emit(
        'game:state',
        serializeTypingForSocket(room.game, sockB, sockA),
      );
    } else if (room.game.type === 'truth_or_dare') {
      io.to(sockA).emit(
        'game:state',
        serializeTruthOrDareForSocket(room.game, sockA, sockB),
      );
      io.to(sockB).emit(
        'game:state',
        serializeTruthOrDareForSocket(room.game, sockB, sockA),
      );
    } else if (room.game.type === 'vibe_check') {
      io.to(sockA).emit(
        'game:state',
        serializeVibeCheckForSocket(room.game, sockA, sockB),
      );
      io.to(sockB).emit(
        'game:state',
        serializeVibeCheckForSocket(room.game, sockB, sockA),
      );
    } else if (room.game.type === 'rps') {
      io.to(sockA).emit(
        'game:state',
        serializeRpsForSocket(room.game, sockA, sockB),
      );
      io.to(sockB).emit(
        'game:state',
        serializeRpsForSocket(room.game, sockB, sockA),
      );
    } else if (room.game.type === 'reflex') {
      io.to(sockA).emit(
        'game:state',
        serializeReflexForSocket(room.game, sockA, sockB),
      );
      io.to(sockB).emit(
        'game:state',
        serializeReflexForSocket(room.game, sockB, sockA),
      );
    } else if (room.game.type === 'pictionary') {
      io.to(sockA).emit(
        'game:state',
        serializePictionaryForSocket(room.game, sockA),
      );
      io.to(sockB).emit(
        'game:state',
        serializePictionaryForSocket(room.game, sockB),
      );
    } else if (room.game.type === 'hangman') {
      io.to(sockA).emit(
        'game:state',
        serializeHangmanForSocket(room.game, sockA),
      );
      io.to(sockB).emit(
        'game:state',
        serializeHangmanForSocket(room.game, sockB),
      );
    } else if (room.game.type === 'viva') {
      io.to(sockA).emit(
        'game:state',
        serializeVivaDuelForSocket(room.game, sockA, sockB),
      );
      io.to(sockB).emit(
        'game:state',
        serializeVivaDuelForSocket(room.game, sockB, sockA),
      );
    } else {
      io.to(sockA).emit(
        'game:state',
        serializeWyrForSocket(room.game, sockA, sockB),
      );
      io.to(sockB).emit(
        'game:state',
        serializeWyrForSocket(room.game, sockB, sockA),
      );
    }
  }

  function schedulePictionaryTimer(roomId: string, durationMs = PICTIONARY_ROUND_DURATION_MS) {
    const room = roomsById.get(roomId);
    if (!room) return;
    if (room.pictionaryTimer) {
      clearTimeout(room.pictionaryTimer);
      room.pictionaryTimer = null;
    }
    room.pictionaryTimer = setTimeout(() => {
      const activeRoom = roomsById.get(roomId);
      if (!activeRoom || !activeRoom.game || activeRoom.game.type !== 'pictionary') {
        return;
      }
      activeRoom.pictionaryTimer = null;
      const outcome = finalizePictionaryTimeout(activeRoom.game);
      if (outcome.changed) {
        emitRoomGameState(activeRoom);
      }
    }, durationMs);
  }

  function scheduleTypingFinishTimer(roomId: string, durationMs: number) {
    const room = roomsById.get(roomId);
    if (!room) return;
    if (room.typingFinishTimer) {
      clearTimeout(room.typingFinishTimer);
      room.typingFinishTimer = null;
    }
    room.typingFinishTimer = setTimeout(() => {
      const activeRoom = roomsById.get(roomId);
      if (!activeRoom || !activeRoom.game || activeRoom.game.type !== 'typing') {
        return;
      }
      activeRoom.typingFinishTimer = null;
      if (!activeRoom.game.finished) {
        activeRoom.game = finalizeTypingSprint(
          activeRoom.game,
          activeRoom.participants,
        );
        emitRoomGameState(activeRoom);
        bumpRoomChemistry(activeRoom, 8);
        if (activeRoom.game.winnerSocketId) {
          awardChampionshipForSocket(
            activeRoom.game.winnerSocketId,
            'arcade_win',
            `typing:${activeRoom.id}:${activeRoom.game.round}`,
          );
        }
      }
    }, durationMs);
  }

  function scheduleReflexGoTimer(roomId: string, delayMs: number) {
    const room = roomsById.get(roomId);
    if (!room) return;
    if (room.reflexGoTimer) {
      clearTimeout(room.reflexGoTimer);
      room.reflexGoTimer = null;
    }
    room.reflexGoTimer = setTimeout(() => {
      const activeRoom = roomsById.get(roomId);
      if (!activeRoom || !activeRoom.game || activeRoom.game.type !== 'reflex') {
        return;
      }
      activeRoom.reflexGoTimer = null;
      if (activeRoom.game.phase !== 'waiting') return;
      activeRoom.game = triggerReflexGo(activeRoom.game, Date.now());
      emitRoomGameState(activeRoom);
    }, delayMs);
  }

  function scheduleReflexNextRoundTimer(roomId: string, delayMs = 3200) {
    const room = roomsById.get(roomId);
    if (!room) return;
    if (room.reflexNextRoundTimer) {
      clearTimeout(room.reflexNextRoundTimer);
      room.reflexNextRoundTimer = null;
    }
    room.reflexNextRoundTimer = setTimeout(() => {
      const activeRoom = roomsById.get(roomId);
      if (!activeRoom || !activeRoom.game || activeRoom.game.type !== 'reflex') {
        return;
      }
      activeRoom.reflexNextRoundTimer = null;
      if (activeRoom.game.phase !== 'round_result') return;
      activeRoom.game = advanceReflexRound(
        activeRoom.game,
        activeRoom.participants,
      );
      emitRoomGameState(activeRoom);
      scheduleReflexGoTimer(roomId, activeRoom.game.waitDelayMs);
    }, delayMs);
  }

  function scheduleReflexSecondTapTimer(roomId: string) {
    const room = roomsById.get(roomId);
    if (!room) return;
    if (room.reflexSecondTapTimer) {
      clearTimeout(room.reflexSecondTapTimer);
      room.reflexSecondTapTimer = null;
    }
    room.reflexSecondTapTimer = setTimeout(() => {
      const activeRoom = roomsById.get(roomId);
      if (!activeRoom || !activeRoom.game || activeRoom.game.type !== 'reflex') {
        return;
      }
      activeRoom.reflexSecondTapTimer = null;
      if (activeRoom.game.phase !== 'go') return;
      activeRoom.game = resolveReflexTimeout(
        activeRoom.game,
        activeRoom.participants,
      );
      emitRoomGameState(activeRoom);
      if (activeRoom.game.phase === 'round_result') {
        scheduleReflexNextRoundTimer(roomId);
      } else if (activeRoom.game.phase === 'finished') {
        bumpRoomChemistry(activeRoom, 8);
        if (activeRoom.game.matchWinnerSocketId) {
          awardChampionshipForSocket(
            activeRoom.game.matchWinnerSocketId,
            'arcade_win',
            `reflex:${activeRoom.id}:${activeRoom.game.matchNumber}`,
          );
        }
      }
    }, REFLEX_SECOND_TAP_TIMEOUT_MS);
  }

  function isSocketNonAbusive(socketId: string, now = Date.now()): boolean {
    const safety = safetyBySocketId.get(socketId);
    if (!safety) return true;
    if (safety.strikes > 0) return false;
    if (safety.cooldownUntil !== null && safety.cooldownUntil > now) return false;
    return true;
  }

  function awardShowdownForSocket(
    socketId: string,
    reason: ShowdownAwardReason,
    dedupeKey?: string,
    overrideInstitute?: string | null,
  ) {
    const now = Date.now();
    if (!isSocketNonAbusive(socketId, now)) return null;
    const ipKey = ipBySocketId.get(socketId) ?? socketId;
    const roomId = roomBySocketId.get(socketId);
    const room = roomId ? roomsById.get(roomId) : undefined;
    const prefs =
      room?.prefsBySocket[socketId] ?? lastPrefsBySocketId.get(socketId);

    const institute =
      overrideInstitute &&
      overrideInstitute.trim() &&
      overrideInstitute.trim() !== ANY_INSTITUTE
        ? overrideInstitute.trim().slice(0, 120)
        : prefs?.institute;
    const department = prefs?.department;

    const result = campusShowdown.awardPoints({
      sessionKey: ipKey,
      reason,
      department,
      institute,
      dedupeKey,
      nowMs: now,
    });
    if (result.awarded) {
      if (stateAdapter.mode === 'redis') {
        campusShowdown.replicateAwardToAdapter(stateAdapter, result);
      }
      broadcastCampusPulse(false);
    }
    return result;
  }

  function awardChampionshipForSocket(
    socketId: string,
    reason: ChampionshipAwardReason,
    dedupeKey?: string,
    overrideInstitute?: string | null,
  ) {
    const ipKey = ipBySocketId.get(socketId) ?? socketId;
    const roomId = roomBySocketId.get(socketId);
    const room = roomId ? roomsById.get(roomId) : undefined;
    const prefs =
      room?.prefsBySocket[socketId] ?? lastPrefsBySocketId.get(socketId);

    const institute =
      overrideInstitute &&
      overrideInstitute.trim() &&
      overrideInstitute.trim() !== ANY_INSTITUTE
        ? overrideInstitute.trim().slice(0, 120)
        : prefs?.institute;
    const department = prefs?.department;

    const result = campusChampionship.awardPoints({
      ipKey,
      reason,
      institute,
      department,
      dedupeKey,
      nowMs: Date.now(),
    });
    if (result.awarded) {
      broadcastCampusPulse(false);
    }
    if (reason === 'arcade_win') {
      sponsorMetricsTracker.recordArcadeDuel(
        dedupeKey ?? `arcade:${socketId}:${Date.now()}`,
      );
      awardShowdownForSocket(
        socketId,
        'arcade_win',
        dedupeKey ? `sd:${dedupeKey}` : undefined,
        overrideInstitute,
      );
    }
    return result;
  }

  function maybeAwardPeacefulChatChampionship(room: EphemeralRoom) {
    const now = Date.now();
    const elapsed = now - room.createdAt;
    const [sockA, sockB] = room.participants;
    const countA = room.sentCountsBySocket[sockA] ?? 0;
    const countB = room.sentCountsBySocket[sockB] ?? 0;

    // Live Campus Showdown: peaceful non-abusive chat lasting >= 60s
    if (
      !room.showdownChatAwarded &&
      elapsed >= SHOWDOWN_PEACEFUL_CHAT_MIN_MS &&
      countA >= SHOWDOWN_PEACEFUL_CHAT_MIN_MESSAGES_EACH &&
      countB >= SHOWDOWN_PEACEFUL_CHAT_MIN_MESSAGES_EACH
    ) {
      room.showdownChatAwarded = true;
      sponsorMetricsTracker.recordPeacefulChat(room.id, now);
      awardShowdownForSocket(
        sockA,
        'peaceful_chat_60s',
        `sd_chat60:${room.id}:${sockA}`,
      );
      awardShowdownForSocket(
        sockB,
        'peaceful_chat_60s',
        `sd_chat60:${room.id}:${sockB}`,
      );
    }

    if (room.championshipChatAwarded) return;
    if (elapsed < PEACEFUL_CHAT_MIN_DURATION_MS) return;
    if (
      countA < PEACEFUL_CHAT_MIN_MESSAGES_EACH ||
      countB < PEACEFUL_CHAT_MIN_MESSAGES_EACH
    ) {
      return;
    }
    room.championshipChatAwarded = true;
    awardChampionshipForSocket(sockA, 'peaceful_chat_2m', `chat2m:${room.id}:${sockA}`);
    awardChampionshipForSocket(sockB, 'peaceful_chat_2m', `chat2m:${room.id}:${sockB}`);
  }

  function scheduleVivaRevealTimer(roomId: string) {
    const room = roomsById.get(roomId);
    if (!room) return;
    if (room.vivaRevealTimer) {
      clearTimeout(room.vivaRevealTimer);
      room.vivaRevealTimer = null;
    }
    room.vivaRevealTimer = setTimeout(() => {
      const activeRoom = roomsById.get(roomId);
      if (!activeRoom || !activeRoom.game || activeRoom.game.type !== 'viva') {
        return;
      }
      activeRoom.vivaRevealTimer = null;
      if (activeRoom.game.phase !== 'reveal') return;
      const completedQuestionIdx = activeRoom.game.currentIndex;
      const completedMatchNumber = activeRoom.game.matchNumber;
      const [vivaA, vivaB] = activeRoom.participants;
      awardShowdownForSocket(
        vivaA,
        'viva_duel',
        `viva_round:${activeRoom.id}:${completedMatchNumber}:${completedQuestionIdx}:${vivaA}`,
      );
      awardShowdownForSocket(
        vivaB,
        'viva_duel',
        `viva_round:${activeRoom.id}:${completedMatchNumber}:${completedQuestionIdx}:${vivaB}`,
      );
      const advanced = advanceVivaQuestion(
        activeRoom.game,
        activeRoom.participants,
        Date.now(),
      );
      activeRoom.game = advanced.state;
      emitRoomGameState(activeRoom);
      if (advanced.finishedNow) {
        bumpRoomChemistry(activeRoom, 10);
        if (activeRoom.game.winnerSocketId) {
          awardChampionshipForSocket(
            activeRoom.game.winnerSocketId,
            'arcade_win',
            `viva:${activeRoom.id}:${activeRoom.game.matchNumber}`,
          );
          const winnerPrefs = activeRoom.prefsBySocket[activeRoom.game.winnerSocketId];
          activityTicker.recordVivaLead(winnerPrefs?.department);
          broadcastCampusPulse();
        } else {
          activityTicker.recordVivaLead(null);
          broadcastCampusPulse();
        }
      } else {
        scheduleVivaQuestionTimer(roomId);
      }
    }, VIVA_REVEAL_DURATION_MS);
  }

  function scheduleVivaQuestionTimer(roomId: string) {
    const room = roomsById.get(roomId);
    if (!room) return;
    if (room.vivaQuestionTimer) {
      clearTimeout(room.vivaQuestionTimer);
      room.vivaQuestionTimer = null;
    }
    room.vivaQuestionTimer = setTimeout(() => {
      const activeRoom = roomsById.get(roomId);
      if (!activeRoom || !activeRoom.game || activeRoom.game.type !== 'viva') {
        return;
      }
      activeRoom.vivaQuestionTimer = null;
      const timedOut = resolveVivaQuestionTimeout(activeRoom.game);
      if (timedOut.changed) {
        activeRoom.game = timedOut.state;
        emitRoomGameState(activeRoom);
        scheduleVivaRevealTimer(roomId);
      }
    }, VIVA_QUESTION_DURATION_MS);
  }

  function bumpRoomChemistry(room: EphemeralRoom, delta: number) {
    if (delta <= 0) return;
    room.chemistryPoints = Math.min(100, room.chemistryPoints + delta);
    const state = computeChemistryState(room.chemistryPoints);
    const [sockA, sockB] = room.participants;
    io.to(sockA).emit('chat:chemistry', state);
    io.to(sockB).emit('chat:chemistry', state);
  }

  function finalizeMatch(
    roomId: string,
    socketA: string,
    socketB: string,
    prefsA: MatchPreferences,
    prefsB: MatchPreferences,
    infoForA: unknown,
    infoForB: unknown,
    isDirectChat = false,
  ): boolean {
    clearFallbackTimer(socketA);
    clearFallbackTimer(socketB);
    matchmaker.remove(socketA);
    matchmaker.remove(socketB);

    const sockAConnected = io.sockets.sockets.has(socketA);
    const sockBConnected = io.sockets.sockets.has(socketB);
    if (!sockAConnected || !sockBConnected) {
      // Never create an orphan room if one participant dropped mid-match
      if (!isDirectChat) {
        if (sockAConnected) {
          matchmaker.enqueue(
            socketA,
            prefsA,
            Date.now(),
            getTokenForSocket(socketA),
            isPairBlocked,
          );
          io.to(socketA).emit('queue:waiting', { preferences: prefsA });
        } else if (sockBConnected) {
          matchmaker.enqueue(
            socketB,
            prefsB,
            Date.now(),
            getTokenForSocket(socketB),
            isPairBlocked,
          );
          io.to(socketB).emit('queue:waiting', { preferences: prefsB });
        }
      }
      return false;
    }

    // Ensure neither socket is still linked to a previous room
    teardownRoomForSocket(socketA, 'stranger_left');
    teardownRoomForSocket(socketB, 'stranger_left');

    const room: EphemeralRoom = {
      id: roomId,
      isDirectChat,
      participants: [socketA, socketB],
      prefsBySocket: {
        [socketA]: prefsA,
        [socketB]: prefsB,
      },
      sentCountsBySocket: {
        [socketA]: 0,
        [socketB]: 0,
      },
      friendRequests: new Set(),
      friendsLinked: isDirectChat,
      revealRequests: new Set(),
      campusRevealed: false,
      usedIcebreakers: new Set(),
      lastIcebreakerAt: 0,
      game: null,
      triviaAdvanceTimer: null,
      typingFinishTimer: null,
      rpsAdvanceTimer: null,
      reflexGoTimer: null,
      reflexSecondTapTimer: null,
      reflexNextRoundTimer: null,
      pictionaryTimer: null,
      vivaQuestionTimer: null,
      vivaRevealTimer: null,
      pomodoro: null,
      pomodoroTimer: null,
      championshipChatAwarded: false,
      showdownChatAwarded: false,
      strokes: [],
      chemistryPoints: 0,
      lastSpeakerSocketId: null,
      lastSketchChemistryAt: 0,
      lastSeenBySocket: {
        [socketA]: null,
        [socketB]: null,
      },
      e2eePublicKeys: {},
      e2eeVibeEnvelopes: {},
      p2pActive: false,
      voiceOptIn: new Set(),
      activeVoiceTransferBySocket: {},
      codepad: null,
      logicLab: null,
      messages: new Map(),
      createdAt: Date.now(),
    };

    roomsById.set(roomId, room);
    roomBySocketId.set(socketA, roomId);
    roomBySocketId.set(socketB, roomId);

    const initialChemistry = computeChemistryState(0);
    io.to(socketA).emit(
      'chat:matched',
      isPlainObject(infoForA) ? { ...infoForA, rtcInitiator: true } : infoForA,
    );
    io.to(socketB).emit(
      'chat:matched',
      isPlainObject(infoForB) ? { ...infoForB, rtcInitiator: false } : infoForB,
    );
    io.to(socketA).emit('chat:counts', { you: 0, stranger: 0 });
    io.to(socketB).emit('chat:counts', { you: 0, stranger: 0 });
    io.to(socketA).emit('chat:chemistry', initialChemistry);
    io.to(socketB).emit('chat:chemistry', initialChemistry);
    activityTicker.recordMatch({
      instituteA: prefsA.institute,
      instituteB: prefsB.institute,
      departmentA: prefsA.department,
      departmentB: prefsB.department,
      studyMode: prefsA.chatMode === 'study' || prefsB.chatMode === 'study',
    });
    broadcastCampusPulse();
    return true;
  }

  function teardownRoomForSocket(
    socketId: string,
    reason: 'stranger_left' | 'reported' | 'blocked',
  ) {
    const roomId = roomBySocketId.get(socketId);
    if (!roomId) return;

    const room = roomsById.get(roomId);
    roomsById.delete(roomId);

    if (!room) {
      roomBySocketId.delete(socketId);
      return;
    }

    if (reason === 'stranger_left') {
      maybeAwardPeacefulChatChampionship(room);
    }

    const peerId = getPeerSocketId(room, socketId);
    roomBySocketId.delete(socketId);
    roomBySocketId.delete(peerId);

    // Ephemeral cleanup: messages, reveal state, and all game/pomodoro timers are immediately discarded
    clearRoomGameTimers(room);
    room.game = null;
    room.pomodoro = null;
    room.strokes = [];
    room.chemistryPoints = 0;
    room.lastSpeakerSocketId = null;
    room.revealRequests.clear();
    room.friendRequests.clear();
    room.usedIcebreakers.clear();
    room.voiceOptIn.clear();
    room.activeVoiceTransferBySocket = {};
    room.e2eePublicKeys = {};
    room.e2eeVibeEnvelopes = {};
    room.codepad = null;
    room.logicLab = null;
    room.messages.clear();

    const peerSocket = io.sockets.sockets.get(peerId);
    if (peerSocket) {
      peerSocket.emit('chat:ended', { roomId, reason });
    }
  }

  function leaveTongForSocket(socketId: string) {
    const left = tongManager.leaveTable(socketId);
    if (!left) return;
    const seatMeta = TONG_SEAT_STYLES[left.departedSeat];
    const now = Date.now();
    for (const [peerSockId, snap] of left.remainingSnapshots.entries()) {
      io.to(peerSockId).emit('tong:state', snap);
      io.to(peerSockId).emit('tong:message', {
        id: `tong_sys_leave_${now}_${left.departedSeat}`,
        seat: 0,
        isYou: false,
        isSystem: true,
        text: `${seatMeta.badgeTextEn} left the table.`,
        timestamp: now,
      });
    }
    broadcastCoalescer.markDirty('tong_stats');
  }

  function disconnectBannedIp(
    targetIp: string,
    reason: string,
    expiresAt: number | null,
  ) {
    if (!targetIp || targetIp === 'unknown') return;
    const socketsToDisconnect: string[] = [];
    for (const [sockId, ip] of ipBySocketId.entries()) {
      if (ip === targetIp) {
        socketsToDisconnect.push(sockId);
      }
    }
    for (const sockId of socketsToDisconnect) {
      bumpQueueEpoch(sockId);
      clearFallbackTimer(sockId);
      matchmaker.remove(sockId);
      teardownRoomForSocket(sockId, 'reported');
      leaveTongForSocket(sockId);
      const liveSocket = io.sockets.sockets.get(sockId);
      if (liveSocket) {
        liveSocket.emit('chat:banned', {
          reason,
          expiresAt,
          permanent: expiresAt === null,
        });
        liveSocket.disconnect(true);
      }
    }
  }

  function registerSocketIdentity(socketId: string, token: string) {
    const prevToken = tokenBySocketId.get(socketId);
    if (prevToken && prevToken !== token) {
      const prevSet = socketIdsByToken.get(prevToken);
      if (prevSet) {
        prevSet.delete(socketId);
        if (prevSet.size === 0) socketIdsByToken.delete(prevToken);
      }
      notifyWatchersOfToken(io, prevToken);
    }

    tokenBySocketId.set(socketId, token);
    let set = socketIdsByToken.get(token);
    if (!set) {
      set = new Set();
      socketIdsByToken.set(token, set);
    }
    set.add(socketId);
    notifyWatchersOfToken(io, token);
  }

  io.on('connection', (socket) => {
    lastPongBySocketId.set(socket.id, Date.now());
    socket.conn.on('heartbeat', () => {
      lastPongBySocketId.set(socket.id, Date.now());
    });
    socket.conn.on('packet', () => {
      lastPongBySocketId.set(socket.id, Date.now());
    });

    // Immediate unicast state hydration for the newly connected socket
    socket.emit('stats:online', { onlineCount: io.engine.clientsCount });
    socket.emit('stats:campus_pulse', getCampusPulsePayload());
    socket.emit('vibes:list', campusVibeStore.getActive());
    socket.emit('confessions:list', confessionStore.getPublicList());
    socket.emit('tong:stats', tongManager.getTopicCounts());
    socket.emit(
      'poll:state',
      dailyPollStore.getSnapshot(tokenBySocketId.get(socket.id) ?? socket.id),
    );
    // Coalesce global fanout to other connected clients on the 3s scheduler
    broadcastOnlineCount();

    socket.on('stats:request', () => {
      if (!statsRequestLimiter.allow(socket.id)) return;
      socket.emit('stats:online', { onlineCount: io.engine.clientsCount });
      socket.emit('stats:campus_pulse', getCampusPulsePayload());
      socket.emit('vibes:list', campusVibeStore.getActive());
      socket.emit('confessions:list', confessionStore.getPublicList());
      socket.emit('tong:stats', tongManager.getTopicCounts());
      socket.emit(
        'poll:state',
        dailyPollStore.getSnapshot(tokenBySocketId.get(socket.id) ?? socket.id),
      );
    });

    socket.on('engine:ping', (ack?: unknown) => {
      if (typeof ack !== 'function') return;
      if (!enginePingLimiter.allow(socket.id)) return;
      try {
        ack({
          ok: true,
          highShieldMode: highShield.isEnabled(),
        });
      } catch {
        // Ignore malformed client ack callbacks
      }
    });

    socket.on('vibes:request', () => {
      if (!statsRequestLimiter.allow(socket.id)) return;
      socket.emit('vibes:list', campusVibeStore.getActive());
    });

    socket.on('confessions:request', () => {
      if (!statsRequestLimiter.allow(socket.id)) return;
      socket.emit('confessions:list', confessionStore.getPublicList());
    });

    socket.on('poll:vote', (payload: unknown) => {
      if (!pollVoteLimiter.allow(socket.id) || !isPlainObject(payload)) return;
      const clientIp = ipBySocketId.get(socket.id) ?? 'unknown';
      const now = Date.now();
      const activeBan = ipBanStore.getActiveBan(clientIp, now);
      if (activeBan) {
        disconnectBannedIp(clientIp, activeBan.reason, activeBan.expiresAt);
        return;
      }

      const pollId =
        typeof payload.pollId === 'string' ? payload.pollId.trim() : '';
      const optionId =
        typeof payload.optionId === 'string' ? payload.optionId.trim() : '';
      if (!pollId || !optionId || pollId.length > 64 || optionId.length > 64) {
        return;
      }

      const voterKey = tokenBySocketId.get(socket.id) ?? socket.id;
      const result = dailyPollStore.castVote({
        voterKey,
        ip: clientIp === 'unknown' ? undefined : clientIp,
        pollId,
        optionId,
        nowMs: now,
      });

      if (!result.ok) {
        socket.emit('poll:state', result.snapshot);
        socket.emit('poll:error', { message: result.message });
        return;
      }

      socket.emit('poll:state', result.snapshot);
      void stateAdapter
        .incrementPollOption(result.snapshot.dateKey, pollId, optionId)
        .catch(() => {});
      broadcastCoalescer.markDirty('poll');
    });

    socket.on('vibes:post', (payload: unknown) => {
      if (!vibePostBurstLimiter.allow(socket.id) || !isPlainObject(payload)) {
        return;
      }
      const clientIp = ipBySocketId.get(socket.id) ?? 'unknown';
      const now = Date.now();
      const activeBan = ipBanStore.getActiveBan(clientIp, now);
      if (activeBan) {
        disconnectBannedIp(clientIp, activeBan.reason, activeBan.expiresAt);
        return;
      }
      const existingCooldown = campusVibeStore.getCooldownRemainingMs(
        socket.id,
        now,
      );
      if (existingCooldown > 0) {
        socket.emit('vibes:error', {
          message: `You can drop another campus vibe in ${Math.ceil(existingCooldown / 1000)}s.`,
          cooldownRemainingMs: existingCooldown,
        });
        return;
      }
      if (clientIp !== 'unknown' && !ipVibeLimiter.allow(clientIp, now)) {
        socket.emit('vibes:error', {
          message: 'Too many campus vibes from your network right now. Please wait a minute.',
        });
        return;
      }
      const validation = validateVibeText(payload.text);
      if (!validation.ok) {
        socket.emit('vibes:error', { message: validation.error });
        return;
      }
      const filtered = filterMessageWithServerRules(validation.text);
      if (filtered.triggered) {
        safetyTransparency.recordMessageAutoBlocked(now);
        broadcastCampusPulse(false);
        socket.emit('vibes:error', {
          message:
            'Phone numbers, links, and abusive words are not allowed in Campus Vibes.',
        });
        return;
      }
      const prefs = lastPrefsBySocketId.get(socket.id);
      const deptShort =
        prefs && prefs.department !== 'Any Department'
          ? getShortDepartmentName(prefs.department)
          : null;
      const result = campusVibeStore.addVibe(
        socket.id,
        filtered.sanitizedText,
        deptShort,
        now,
      );
      if (!result.ok) {
        socket.emit('vibes:error', {
          message: `You can drop another campus vibe in ${Math.ceil(result.cooldownRemainingMs / 1000)}s.`,
          cooldownRemainingMs: result.cooldownRemainingMs,
        });
        return;
      }
      const activeVibes = campusVibeStore.getActive(now);
      socket.emit('vibes:posted', {
        vibe: result.vibe,
        cooldownMs: 3 * 60 * 1000,
      });
      socket.emit('vibes:list', activeVibes);
      broadcastCoalescer.markDirty('vibes');
    });

    // 24-Hour Ephemeral Campus Confessions Wall handlers
    socket.on('confessions:post', async (payload: unknown) => {
      if (!isPlainObject(payload)) {
        socket.emit('confessions:error', {
          message: 'Please write your campus confession first.',
        });
        return;
      }

      const clientIp = ipBySocketId.get(socket.id) ?? 'unknown';
      const now = Date.now();

      // 1. Block banned IPs
      const activeBan = ipBanStore.getActiveBan(clientIp, now);
      if (activeBan) {
        disconnectBannedIp(clientIp, activeBan.reason, activeBan.expiresAt);
        return;
      }

      // 2. Block users currently under a safety strike cooldown
      const safetyState = safetyBySocketId.get(socket.id);
      if (safetyState?.cooldownUntil && safetyState.cooldownUntil > now) {
        const secs = Math.ceil((safetyState.cooldownUntil - now) / 1000);
        socket.emit('confessions:error', {
          message: `You cannot post confessions during an active safety cooldown (${secs}s remaining).`,
          cooldownRemainingMs: safetyState.cooldownUntil - now,
        });
        return;
      }

      // 2b. Optional Cloudflare Turnstile verification (active when TURNSTILE_SECRET_KEY is configured)
      if (TURNSTILE_SECRET_KEY) {
        const verifiedAt = verifiedTurnstileBySocketId.get(socket.id) ?? 0;
        const hasFreshVerification = now - verifiedAt < TURNSTILE_VERIFIED_TTL_MS;
        const incomingToken = payload.turnstileToken;
        const hasIncoming =
          typeof incomingToken === 'string' && incomingToken.trim().length > 0;

        if (hasIncoming || !hasFreshVerification) {
          const check = await verifyTurnstileToken(
            incomingToken,
            TURNSTILE_SECRET_KEY,
            clientIp,
          );
          if (!check.ok) {
            socket.emit('confessions:error', {
              message:
                check.error ??
                'Please complete the human verification check to post a confession.',
              requiresTurnstile: true,
            });
            return;
          }
          verifiedTurnstileBySocketId.set(socket.id, now);
        }
        if (!socket.connected) return;
      }

      // 3. Enforce 1 confession per 10 minutes per IP before heavy validation
      const ipCooldown = confessionStore.getIpCooldownRemainingMs(clientIp, now);
      if (ipCooldown > 0) {
        const mins = Math.ceil(ipCooldown / 60_000);
        socket.emit('confessions:error', {
          message: `You can post another confession in ${mins} minute${mins === 1 ? '' : 's'} (1 post per 10 min limit).`,
          cooldownRemainingMs: ipCooldown,
        });
        return;
      }

      // 4. Validate length (15-280), category, institute, optional department
      const validation = validateConfessionInput({
        text: payload.text,
        institute: payload.institute,
        department: payload.department,
        category: payload.category,
      });
      if (!validation.ok) {
        socket.emit('confessions:error', { message: validation.error });
        return;
      }

      // 5. Strict anti-harassment, sexual-content, phone-number, social-handle, and URL filter
      const filtered = filterMessageWithServerRules(validation.text);
      if (filtered.triggered || filtered.flaggedBlur) {
        safetyTransparency.recordMessageAutoBlocked(now);
        broadcastCampusPulse(false);
        socket.emit('confessions:error', {
          message:
            'Rejected by Safety Shield: phone numbers, links, social handles, sexual content, and abusive words are not allowed in Campus Confessions.',
        });
        return;
      }

      const created = confessionStore.addConfession({
        posterIp: clientIp,
        text: validation.text,
        institute: validation.institute,
        department: validation.department,
        category: validation.category,
        now,
      });

      if (!created.ok) {
        const mins = Math.ceil(created.cooldownRemainingMs / 60_000);
        socket.emit('confessions:error', {
          message: `You can post another confession in ${mins} minute${mins === 1 ? '' : 's'}.`,
          cooldownRemainingMs: created.cooldownRemainingMs,
        });
        return;
      }

      const publicList = confessionStore.getPublicList(now);
      socket.emit('confessions:posted', {
        confession: created.confession,
        cooldownMs: CONFESSION_IP_COOLDOWN_MS,
      });
      socket.emit('confessions:list', publicList);
      broadcastCoalescer.markDirty('confessions');
      activityTicker.recordConfessionPosted(validation.category, now);
      broadcastCampusPulse();
    });

    socket.on('confessions:react', (payload: unknown) => {
      if (!isPlainObject(payload)) return;
      const clientIp = ipBySocketId.get(socket.id) ?? 'unknown';
      const now = Date.now();
      const activeBan = ipBanStore.getActiveBan(clientIp, now);
      if (activeBan) {
        disconnectBannedIp(clientIp, activeBan.reason, activeBan.expiresAt);
        return;
      }
      if (!confessionReactLimiter.allow(clientIp !== 'unknown' ? clientIp : socket.id, now)) {
        return;
      }

      const confessionId =
        typeof payload.confessionId === 'string' ? payload.confessionId.trim() : '';
      if (!confessionId || !isValidConfessionReaction(payload.reaction)) {
        return;
      }

      const voterKey =
        tokenBySocketId.get(socket.id) ??
        (clientIp !== 'unknown' ? `ip:${clientIp}` : socket.id);

      const res = confessionStore.react({
        confessionId,
        reaction: payload.reaction,
        voterKey,
        now,
      });
      if (!res.ok) return;

      socket.emit('confessions:list', confessionStore.getPublicList(now));
      if (!res.alreadyReacted) {
        broadcastCoalescer.markDirty('confessions');
      }
    });

    socket.on('confessions:report', (payload: unknown) => {
      if (!isPlainObject(payload)) return;
      const clientIp = ipBySocketId.get(socket.id) ?? 'unknown';
      const now = Date.now();
      const activeBan = ipBanStore.getActiveBan(clientIp, now);
      if (activeBan) {
        disconnectBannedIp(clientIp, activeBan.reason, activeBan.expiresAt);
        return;
      }
      if (!confessionReportLimiter.allow(clientIp !== 'unknown' ? clientIp : socket.id, now)) {
        return;
      }

      const confessionId =
        typeof payload.confessionId === 'string' ? payload.confessionId.trim() : '';
      if (!confessionId) return;

      const isLoopback =
        clientIp === '127.0.0.1' || clientIp === '::1' || clientIp === 'unknown';
      const reporterKey = isLoopback
        ? `sess:${tokenBySocketId.get(socket.id) ?? socket.id}`
        : `ip:${clientIp}`;

      const result = confessionStore.report({
        confessionId,
        reporterKey,
        now,
      });
      if (!result.ok) return;

      socket.emit('confessions:reported', {
        confessionId,
        autoHidden: result.autoHidden,
        alreadyReported: result.alreadyReported,
      });
      if (result.autoHidden) {
        socket.emit('confessions:list', confessionStore.getPublicList(now));
        broadcastCoalescer.markDirty('confessions');
      }
    });

    // 4-Student Anonymous "টং আড্ডা (Tong Adda)" Micro-Group Table handlers
    const handleTongJoinOrSwitch = async (
      rawPayload: unknown,
      isSwitch: boolean,
    ) => {
      if (!isPlainObject(rawPayload)) return;
      const clientIp = ipBySocketId.get(socket.id) ?? 'unknown';
      const now = Date.now();
      const activeBan = ipBanStore.getActiveBan(clientIp, now);
      if (activeBan) {
        disconnectBannedIp(clientIp, activeBan.reason, activeBan.expiresAt);
        return;
      }
      if (!allowWithShield(tongJoinLimiter, socket.id, now)) {
        socket.emit('tong:error', {
          message: 'Switching tables too fast. Please wait a few seconds.',
        });
        return;
      }

      const topic: TongTopicId = isValidTongTopic(rawPayload.topic)
        ? rawPayload.topic
        : 'general';

      // Optional Cloudflare Turnstile verification
      if (TURNSTILE_SECRET_KEY) {
        const verifiedAt = verifiedTurnstileBySocketId.get(socket.id) ?? 0;
        const hasFreshVerification = now - verifiedAt < TURNSTILE_VERIFIED_TTL_MS;
        const incomingToken = rawPayload.turnstileToken;
        const hasIncoming =
          typeof incomingToken === 'string' && incomingToken.trim().length > 0;
        if (hasIncoming || !hasFreshVerification) {
          const check = await verifyTurnstileToken(
            incomingToken,
            TURNSTILE_SECRET_KEY,
            clientIp,
          );
          if (!check.ok) {
            socket.emit('tong:error', {
              message:
                check.error ??
                'Please complete the human verification check to join Tong Adda.',
              requiresTurnstile: true,
            });
            return;
          }
          verifiedTurnstileBySocketId.set(socket.id, now);
        }
        if (!socket.connected) return;
      }

      // Cleanly exit any 1-on-1 queue or room before sitting at a Tong Adda table
      bumpQueueEpoch(socket.id);
      clearFallbackTimer(socket.id);
      matchmaker.remove(socket.id);
      teardownRoomForSocket(socket.id, 'stranger_left');

      const prefs = sanitizePreferences(
        'preferences' in rawPayload
          ? rawPayload.preferences
          : lastPrefsBySocketId.get(socket.id),
      );
      lastPrefsBySocketId.set(socket.id, prefs);

      const isLoopback =
        clientIp === '127.0.0.1' || clientIp === '::1' || clientIp === 'unknown';
      const cooldownKey = isLoopback
        ? `sess:${tokenBySocketId.get(socket.id) ?? socket.id}`
        : `ip:${clientIp}`;

      const currentContext = tongManager.getMemberContext(socket.id);
      const result = tongManager.joinTable({
        socketId: socket.id,
        cooldownKey,
        topic,
        institute: prefs.institute,
        department: prefs.department,
        excludeTableId: isSwitch ? currentContext?.tableId ?? null : null,
        now,
      });

      if (!result.ok) {
        socket.emit('tong:error', {
          message: result.error,
          cooldownRemainingMs: result.cooldownRemainingMs,
        });
        return;
      }

      // Notify former tablemates if switching from another table
      if (result.previousTable && !result.previousTable.deleted) {
        const oldSeatMeta = TONG_SEAT_STYLES[result.previousTable.departedSeat];
        for (const [peerSockId, snap] of result.previousTable.remainingSnapshots.entries()) {
          io.to(peerSockId).emit('tong:state', snap);
          io.to(peerSockId).emit('tong:message', {
            id: `tong_sys_switch_${now}_${result.previousTable.departedSeat}`,
            seat: 0,
            isYou: false,
            isSystem: true,
            text: `${oldSeatMeta.badgeTextEn} switched tables.`,
            timestamp: now,
          });
        }
      }

      // Emit updated snapshot to all seats at the joined table
      const joinedMeta = TONG_SEAT_STYLES[result.mySeat];
      for (const [memberSockId, snap] of result.memberSnapshots.entries()) {
        io.to(memberSockId).emit('tong:state', snap);
        if (memberSockId !== socket.id) {
          io.to(memberSockId).emit('tong:message', {
            id: `tong_sys_join_${now}_${result.mySeat}`,
            seat: 0,
            isYou: false,
            isSystem: true,
            text: `${joinedMeta.badgeTextEn} joined the table.`,
            timestamp: now,
          });
        }
      }

      broadcastCoalescer.markDirty('tong_stats');
    };

    socket.on('tong:join', (payload: unknown) => {
      void handleTongJoinOrSwitch(payload, false);
    });

    socket.on('tong:switch', (payload: unknown) => {
      void handleTongJoinOrSwitch(payload, true);
    });

    socket.on('tong:leave', () => {
      leaveTongForSocket(socket.id);
    });

    socket.on('tong:typing', (payload: unknown) => {
      if (!isPlainObject(payload) || !typingLimiter.allow(socket.id)) return;
      const ctx = tongManager.getMemberContext(socket.id);
      if (!ctx) return;
      const isTyping = Boolean(payload.isTyping);
      for (const peerSockId of ctx.recipientSocketIds) {
        if (peerSockId !== socket.id) {
          io.to(peerSockId).emit('tong:typing', {
            tableId: ctx.tableId,
            seat: ctx.seat,
            isTyping,
          });
        }
      }
    });

    socket.on('tong:message', (payload: unknown) => {
      const wsStartedAt = performance.now();
      if (!isPlainObject(payload)) {
        highShield.recordSignal('malformed_payload');
        return;
      }
      const ctx = tongManager.getMemberContext(socket.id);
      if (!ctx) return;

      const now = Date.now();
      const clientIp = ipBySocketId.get(socket.id) ?? 'unknown';
      const activeBan = ipBanStore.getActiveBan(clientIp, now);
      if (activeBan) {
        disconnectBannedIp(clientIp, activeBan.reason, activeBan.expiresAt);
        return;
      }

      const safetyState = getSafetyState(socket.id, now);
      if (safetyState.cooldownUntil !== null && now < safetyState.cooldownUntil) {
        const cooldownPayload: SafetyWarningPayload = {
          message: SAFETY_WARNING_MESSAGE,
          strikes: safetyState.strikes,
          maxStrikes: STRIKE_LIMIT,
          cooldownUntil: safetyState.cooldownUntil,
          action: 'cooldown',
        };
        socket.emit('tong:safety_warning', cooldownPayload);
        return;
      }

      if (
        !checkRateLimit(socket.id, now) ||
        (clientIp !== 'unknown' && !allowWithShield(ipMessageLimiter, clientIp, now))
      ) {
        socket.emit('tong:error', {
          message: 'You are sending messages too fast. Please wait a moment.',
        });
        return;
      }

      const validation = validateMessageText(payload.text);
      if (!validation.ok) {
        socket.emit('tong:error', { message: validation.error });
        return;
      }

      const filtered = filterMessageWithServerRules(validation.text);

      if (filtered.flaggedBlur) {
        safetyTransparency.recordMessageAutoBlurred(now);
        broadcastCampusPulse(false);
      }

      if (filtered.triggered) {
        safetyTransparency.recordMessageAutoBlocked(now);
        broadcastCampusPulse(false);

        const escalation = evaluateStrikeEscalation(safetyState.strikes, now);
        safetyState.strikes = escalation.strikes;
        safetyState.cooldownUntil = escalation.cooldownUntil;

        const warningPayload: SafetyWarningPayload = {
          message: SAFETY_WARNING_MESSAGE,
          strikes: escalation.strikes,
          maxStrikes: STRIKE_LIMIT,
          cooldownUntil: escalation.cooldownUntil,
          action: escalation.action,
          bannedUntil: escalation.banDurationMs
            ? now + escalation.banDurationMs
            : null,
        };
        socket.emit('tong:safety_warning', warningPayload);

        if (escalation.action === 'ip_ban' && clientIp !== 'unknown') {
          const banRecord = ipBanStore.banIp(
            clientIp,
            escalation.banDurationMs,
            '3 automated harassment/safety strikes in Tong Adda (30-minute auto-ban)',
            'strike_limit',
            now,
          );
          if (banRecord) {
            void stateAdapter.setIpBan(banRecord).catch(() => {});
            disconnectBannedIp(
              banRecord.ip,
              banRecord.reason,
              banRecord.expiresAt,
            );
          }
          return;
        }
        return;
      }

      const messageId = `tm_${now}_${Math.random().toString(36).slice(2, 8)}`;
      for (const recipientSockId of ctx.recipientSocketIds) {
        const isSender = recipientSockId === socket.id;
        io.to(recipientSockId).emit('tong:message', {
          id: messageId,
          seat: ctx.seat,
          isYou: isSender,
          text: filtered.sanitizedText,
          timestamp: now,
          flaggedBlur: !isSender && Boolean(filtered.flaggedBlur),
          instituteShort: ctx.instituteShort,
          departmentShort: ctx.departmentShort,
        });
      }
      wsLatencyBuffer.record(performance.now() - wsStartedAt);
    });

    socket.on('tong:vote_kick', (payload: unknown) => {
      if (!isPlainObject(payload)) return;
      const now = Date.now();
      if (!allowWithShield(tongVoteLimiter, socket.id, now)) {
        socket.emit('tong:error', {
          message: 'Please wait a moment before voting again.',
        });
        return;
      }
      if (!isValidTongSeat(payload.targetSeat)) return;

      const res = tongManager.castVoteKick({
        voterSocketId: socket.id,
        targetSeat: payload.targetSeat,
        now,
      });

      if (!res.ok) {
        socket.emit('tong:error', { message: res.error });
        return;
      }

      const seatMeta = TONG_SEAT_STYLES[res.targetSeat];

      if (res.kicked) {
        io.to(res.kickedSocketId).emit('tong:kicked', {
          cooldownUntil: res.cooldownUntil,
          message:
            'You were removed from this Tong Adda table by 2 tablemate votes (5-minute Tong Adda cooldown).',
        });
        for (const [peerSockId, snap] of res.remainingSnapshots.entries()) {
          io.to(peerSockId).emit('tong:state', snap);
          io.to(peerSockId).emit('tong:message', {
            id: `tong_sys_kick_${now}_${res.targetSeat}`,
            seat: 0,
            isYou: false,
            isSystem: true,
            text: `${seatMeta.badgeTextEn} was removed by table vote (2/2).`,
            timestamp: now,
          });
        }
        broadcastCoalescer.markDirty('tong_stats');
      } else {
        for (const [memberSockId, snap] of res.memberSnapshots.entries()) {
          io.to(memberSockId).emit('tong:state', snap);
        }
      }
    });

    socket.on('tong:reaction_burst', (payload: unknown) => {
      if (!reactionLimiter.allow(socket.id) || !isPlainObject(payload)) return;
      if (!isValidBurstEmoji(payload.emoji)) return;
      const ctx = tongManager.getMemberContext(socket.id);
      if (!ctx) return;

      const now = Date.now();
      for (const recipientSockId of ctx.recipientSocketIds) {
        io.to(recipientSockId).emit('tong:reaction_burst', {
          emoji: payload.emoji,
          from: recipientSockId === socket.id ? 'you' : 'seat',
          seat: ctx.seat,
          ts: now,
        });
      }
    });

    socket.on('preferences:update', (rawPayload: unknown) => {
      if (!prefsUpdateLimiter.allow(socket.id)) return;
      const rawPrefs =
        isPlainObject(rawPayload) && 'preferences' in rawPayload
          ? rawPayload.preferences
          : rawPayload;
      const sanitized = sanitizePreferences(rawPrefs);
      lastPrefsBySocketId.set(socket.id, sanitized);
      broadcastCampusPulse(false);
    });

    socket.on('identity:register', (payload: unknown) => {
      if (!identityLimiter.allow(socket.id) || !isPlainObject(payload)) return;
      if (isValidToken(payload.token)) {
        registerSocketIdentity(socket.id, payload.token);
      }
      const watchlist = new Set<string>();
      if (Array.isArray(payload.friendTokens)) {
        const limit = Math.min(payload.friendTokens.length, MAX_WATCHLIST_SCAN);
        for (let i = 0; i < limit; i++) {
          const ft = payload.friendTokens[i];
          if (isValidToken(ft)) {
            watchlist.add(ft);
            if (watchlist.size >= MAX_WATCHLIST_SIZE) break;
          }
        }
      }
      friendWatchlistBySocketId.set(socket.id, watchlist);
      emitFriendStatuses(io, socket.id);
      socket.emit(
        'poll:state',
        dailyPollStore.getSnapshot(tokenBySocketId.get(socket.id) ?? socket.id),
      );
    });

    socket.on('friends:watch', (payload: unknown) => {
      if (!identityLimiter.allow(socket.id) || !isPlainObject(payload)) return;
      const watchlist = new Set<string>();
      if (Array.isArray(payload.friendTokens)) {
        const limit = Math.min(payload.friendTokens.length, MAX_WATCHLIST_SCAN);
        for (let i = 0; i < limit; i++) {
          const ft = payload.friendTokens[i];
          if (isValidToken(ft)) {
            watchlist.add(ft);
            if (watchlist.size >= MAX_WATCHLIST_SIZE) break;
          }
        }
      }
      friendWatchlistBySocketId.set(socket.id, watchlist);
      emitFriendStatuses(io, socket.id);
    });

    socket.on('queue:join', async (rawPayload: unknown) => {
      const clientIp = ipBySocketId.get(socket.id) ?? 'unknown';
      const activeBan = ipBanStore.getActiveBan(clientIp);
      if (activeBan) {
        socket.emit('chat:banned', {
          reason: activeBan.reason,
          expiresAt: activeBan.expiresAt,
          permanent: activeBan.expiresAt === null,
        });
        socket.disconnect(true);
        return;
      }

      if (clientIp !== 'unknown' && !allowWithShield(ipQueueLimiter, clientIp)) {
        socket.emit('queue:error', {
          message: 'Too many match requests. Please wait a few seconds and try again.',
        });
        return;
      }

      const epoch = bumpQueueEpoch(socket.id);
      const isWrappedPayload =
        isPlainObject(rawPayload) &&
        ('preferences' in rawPayload || 'turnstileToken' in rawPayload);

      const rawPrefs = isWrappedPayload
        ? (rawPayload as { preferences?: unknown }).preferences
        : rawPayload;
      const turnstileToken = isWrappedPayload
        ? (rawPayload as { turnstileToken?: unknown }).turnstileToken
        : undefined;

      // Optional Cloudflare Turnstile verification (active when TURNSTILE_SECRET_KEY is set)
      if (TURNSTILE_SECRET_KEY) {
        const now = Date.now();
        const verifiedAt = verifiedTurnstileBySocketId.get(socket.id) ?? 0;
        const hasFreshSessionVerification =
          now - verifiedAt < TURNSTILE_VERIFIED_TTL_MS;
        const hasIncomingToken =
          typeof turnstileToken === 'string' && turnstileToken.trim().length > 0;

        if (hasIncomingToken || !hasFreshSessionVerification) {
          const check = await verifyTurnstileToken(
            turnstileToken,
            TURNSTILE_SECRET_KEY,
            clientIp,
          );
          if (!check.ok) {
            socket.emit('queue:error', {
              message:
                check.error ??
                'Please complete the human verification check to start chatting.',
              requiresTurnstile: true,
            });
            return;
          }
          verifiedTurnstileBySocketId.set(socket.id, now);
        }
      }

      // Abort if user canceled, started a newer queue request, or disconnected while Turnstile ran
      if (
        !socket.connected ||
        queueRequestEpochBySocketId.get(socket.id) !== epoch
      ) {
        return;
      }

      clearFallbackTimer(socket.id);
      teardownRoomForSocket(socket.id, 'stranger_left');
      leaveTongForSocket(socket.id);

      const prefs = sanitizePreferences(rawPrefs);
      lastPrefsBySocketId.set(socket.id, prefs);
      broadcastCampusPulse(false);
      const userToken = getTokenForSocket(socket.id);
      const outcome = matchmaker.enqueue(
        socket.id,
        prefs,
        Date.now(),
        userToken,
        isPairBlocked,
      );

      if (outcome.matched) {
        finalizeMatch(
          outcome.roomId,
          outcome.entryA.socketId,
          outcome.entryB.socketId,
          outcome.entryA.prefs,
          outcome.entryB.prefs,
          outcome.infoForA,
          outcome.infoForB,
          false,
        );
        return;
      }

      socket.emit('queue:waiting', { preferences: prefs });

      const fallbackMs =
        prefs.chatMode === 'study' ? STUDY_FALLBACK_MATCH_MS : FALLBACK_MATCH_MS;
      const timer = setTimeout(() => {
        fallbackTimersBySocket.delete(socket.id);
        if (!socket.connected || !matchmaker.has(socket.id)) return;

        const fallbackOutcome = matchmaker.tryMatchWithFallback(
          socket.id,
          Date.now(),
          isPairBlocked,
        );
        if (fallbackOutcome.matched) {
          finalizeMatch(
            fallbackOutcome.roomId,
            fallbackOutcome.entryA.socketId,
            fallbackOutcome.entryB.socketId,
            fallbackOutcome.entryA.prefs,
            fallbackOutcome.entryB.prefs,
            fallbackOutcome.infoForA,
            fallbackOutcome.infoForB,
            false,
          );
        }
      }, fallbackMs);

      fallbackTimersBySocket.set(socket.id, timer);
    });

    socket.on('queue:leave', () => {
      bumpQueueEpoch(socket.id);
      clearFallbackTimer(socket.id);
      matchmaker.remove(socket.id);
    });

    socket.on('chat:e2ee_pubkey', (payload: unknown) => {
      if (!isPlainObject(payload)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room) return;
      if (typeof payload.roomId === 'string' && payload.roomId !== room.id) {
        return;
      }

      const peerId = getPeerSocketId(room, socket.id);

      if (payload.unsupported === true) {
        room.e2eePublicKeys[socket.id] = 'unsupported';
        io.to(peerId).emit('chat:e2ee_pubkey', {
          roomId: room.id,
          unsupported: true,
        });
        return;
      }

      const publicKey = sanitizeEcdhPublicJwk(payload.publicKey);
      if (!publicKey) return;

      room.e2eePublicKeys[socket.id] = publicKey;
      io.to(peerId).emit('chat:e2ee_pubkey', {
        roomId: room.id,
        publicKey,
      });

      // Race-free handshake: if peer already published their key or fallback status, echo it now
      const peerEntry = room.e2eePublicKeys[peerId];
      if (peerEntry === 'unsupported') {
        socket.emit('chat:e2ee_pubkey', {
          roomId: room.id,
          unsupported: true,
        });
      } else if (peerEntry) {
        socket.emit('chat:e2ee_pubkey', {
          roomId: room.id,
          publicKey: peerEntry,
        });
      }
    });

    // Zero-knowledge encrypted relay for on-device Smart Vibe Match tags (strictly bounded opaque AES-256-GCM ciphertext; never logged or stored)
    socket.on('chat:e2ee_vibe', (payload: unknown) => {
      if (!isPlainObject(payload)) {
        highShield.recordSignal('malformed_payload');
        return;
      }
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room) return;
      if (typeof payload.roomId === 'string' && payload.roomId !== room.id) {
        return;
      }
      // Strictly one opaque envelope per peer per room to prevent spam
      if (room.e2eeVibeEnvelopes[socket.id]) return;

      if (
        !isValidEncryptedEnvelope(payload) ||
        payload.ciphertext.length > VIBE_MAX_CIPHERTEXT_B64_LEN
      ) {
        highShield.recordSignal('malformed_payload');
        return;
      }

      const envelope: EncryptedEnvelope = {
        ciphertext: payload.ciphertext,
        iv: payload.iv,
      };
      room.e2eeVibeEnvelopes[socket.id] = envelope;

      const peerId = getPeerSocketId(room, socket.id);
      io.to(peerId).emit('chat:e2ee_vibe', {
        roomId: room.id,
        ciphertext: envelope.ciphertext,
        iv: envelope.iv,
      });

      // Race-free delivery: if peer already sent their encrypted vibe envelope, echo it now
      const peerEnvelope = room.e2eeVibeEnvelopes[peerId];
      if (peerEnvelope) {
        socket.emit('chat:e2ee_vibe', {
          roomId: room.id,
          ciphertext: peerEnvelope.ciphertext,
          iv: peerEnvelope.iv,
        });
      }
    });

    socket.on('chat:message', (payload: unknown) => {
      const wsStartedAt = performance.now();
      if (!isPlainObject(payload)) {
        highShield.recordSignal('malformed_payload');
        return;
      }
        const roomId = roomBySocketId.get(socket.id);
        if (!roomId) return;
        const room = roomsById.get(roomId);
        if (!room) return;

        const now = Date.now();
        const clientIp = ipBySocketId.get(socket.id) ?? 'unknown';
        const activeBan = ipBanStore.getActiveBan(clientIp, now);
        if (activeBan) {
          disconnectBannedIp(clientIp, activeBan.reason, activeBan.expiresAt);
          return;
        }

        const safetyState = getSafetyState(socket.id, now);

        if (safetyState.cooldownUntil !== null && now < safetyState.cooldownUntil) {
          const cooldownPayload: SafetyWarningPayload = {
            message: SAFETY_WARNING_MESSAGE,
            strikes: safetyState.strikes,
            maxStrikes: STRIKE_LIMIT,
            cooldownUntil: safetyState.cooldownUntil,
            action: 'cooldown',
          };
          socket.emit('chat:safety_warning', cooldownPayload);
          return;
        }

        if (
          !checkRateLimit(socket.id, now) ||
          (clientIp !== 'unknown' &&
            !allowWithShield(ipMessageLimiter, clientIp, now))
        ) {
          socket.emit('chat:error', {
            message: 'You are sending messages too fast. Please wait a moment.',
          });
          return;
        }

        // Zero-knowledge E2EE relay path (AES-256-GCM { ciphertext, iv })
        if (payload.encrypted === true) {
          const envelope = {
            ciphertext: payload.ciphertext,
            iv: payload.iv,
          };
          if (!isValidEncryptedEnvelope(envelope)) {
            highShield.recordSignal('malformed_payload', 1, now);
            socket.emit('chat:error', {
              message: 'Invalid encrypted message frame.',
            });
            return;
          }

          // Optional non-PII safety counter increment from client pre-send screening
          if (isPlainObject(payload.safetyMeta)) {
            if (payload.safetyMeta.flaggedBlur === true) {
              safetyTransparency.recordMessageAutoBlurred(now);
            }
            if (payload.safetyMeta.triggered === true) {
              safetyTransparency.recordMessageAutoBlocked(now);
              broadcastCampusPulse(false);
            }
          }

          const peerId = getPeerSocketId(room, socket.id);
          const messageId = isValidEntityId(payload.clientMessageId)
            ? payload.clientMessageId
            : `msg_${now}_${Math.random().toString(36).slice(2, 8)}`;

          if (room.messages.has(messageId)) return;

          let replyTarget: StoredMessage | undefined;
          if (isValidEntityId(payload.replyToId)) {
            replyTarget = room.messages.get(payload.replyToId);
          }

          const stored: StoredMessage = {
            id: messageId,
            senderSocketId: socket.id,
            text: '[End-to-End Encrypted]',
            encrypted: true,
            timestamp: now,
            reactionsBySocket: {},
          };

          room.messages.set(messageId, stored);
          if (room.messages.size > MAX_ROOM_MESSAGES_TRACKED) {
            const oldestKey = room.messages.keys().next().value;
            if (oldestKey) room.messages.delete(oldestKey);
          }

          room.sentCountsBySocket[socket.id] =
            (room.sentCountsBySocket[socket.id] ?? 0) + 1;

          const replyForPeer = replyTarget
            ? {
                id: replyTarget.id,
                sender: (replyTarget.senderSocketId === 'system'
                  ? 'system'
                  : replyTarget.senderSocketId === peerId
                    ? 'you'
                    : 'stranger') as 'you' | 'stranger' | 'system',
                text: '',
              }
            : undefined;

          const peerSocket = io.sockets.sockets.get(peerId);
          const peerDelivered = Boolean(peerSocket && peerSocket.connected);

          if (peerDelivered) {
            io.to(peerId).emit('chat:message', {
              id: stored.id,
              sender: 'stranger',
              text: '',
              encrypted: true,
              ciphertext: envelope.ciphertext,
              iv: envelope.iv,
              timestamp: stored.timestamp,
              replyTo: replyForPeer,
              reactions: {},
            });
          }

          socket.emit('chat:message', {
            id: stored.id,
            sender: 'you',
            text: '',
            encrypted: true,
            timestamp: stored.timestamp,
            reactions: {},
            deliveryStatus: peerDelivered ? 'delivered' : 'sent',
          });

          socket.emit('chat:counts', {
            you: room.sentCountsBySocket[socket.id] ?? 0,
            stranger: room.sentCountsBySocket[peerId] ?? 0,
          });
          io.to(peerId).emit('chat:counts', {
            you: room.sentCountsBySocket[peerId] ?? 0,
            stranger: room.sentCountsBySocket[socket.id] ?? 0,
          });

          const alternatingBonus =
            room.lastSpeakerSocketId && room.lastSpeakerSocketId !== socket.id
              ? 3
              : 0;
          room.lastSpeakerSocketId = socket.id;
          bumpRoomChemistry(room, 6 + alternatingBonus);
          maybeAwardPeacefulChatChampionship(room);
          wsLatencyBuffer.record(performance.now() - wsStartedAt);
          return;
        }

        const validation = validateMessageText(payload?.text);
        if (!validation.ok) {
          socket.emit('chat:error', { message: validation.error });
          return;
        }

        const filtered = filterMessageWithServerRules(validation.text);

        if (filtered.flaggedBlur) {
          safetyTransparency.recordMessageAutoBlurred(now);
        }

        if (filtered.triggered) {
          safetyTransparency.recordMessageAutoBlocked(now);
          broadcastCampusPulse(false);
          const escalation = evaluateStrikeEscalation(safetyState.strikes, now);
          safetyState.strikes = escalation.strikes;

          if (escalation.action === 'cooldown' && escalation.cooldownUntil !== null) {
            safetyState.cooldownUntil = escalation.cooldownUntil;
            io.to(getPeerSocketId(room, socket.id)).emit('chat:typing', {
              isTyping: false,
            });
            const cooldownPayload: SafetyWarningPayload = {
              message: `${SAFETY_WARNING_MESSAGE}. Sending paused for 5 minutes (Strike 2/${STRIKE_LIMIT}).`,
              strikes: escalation.strikes,
              maxStrikes: STRIKE_LIMIT,
              cooldownUntil: escalation.cooldownUntil,
              action: 'cooldown',
            };
            socket.emit('chat:safety_warning', cooldownPayload);
          } else if (
            escalation.action === 'ip_ban' &&
            escalation.banDurationMs !== null
          ) {
            const banRecord = ipBanStore.banIp(
              clientIp,
              escalation.banDurationMs,
              '3rd safety filter strike (repeated policy violations)',
              'strike_limit',
              now,
            );
            if (banRecord) {
              void stateAdapter.setIpBan(banRecord, now).catch(() => {});
              void stateAdapter
                .publish(
                  'ban_broadcast',
                  JSON.stringify({
                    nodeId: NODE_ID,
                    ip: banRecord.ip,
                    reason: banRecord.reason,
                    expiresAt: banRecord.expiresAt,
                    source: banRecord.source,
                  }),
                )
                .catch(() => {});
            }
            const bannedUntil =
              banRecord?.expiresAt ?? now + escalation.banDurationMs;
            const banWarningPayload: SafetyWarningPayload = {
              message:
                '3rd safety strike reached — your network has been banned for 30 minutes.',
              strikes: escalation.strikes,
              maxStrikes: STRIKE_LIMIT,
              cooldownUntil: null,
              action: 'ip_ban',
              bannedUntil,
            };
            socket.emit('chat:safety_warning', banWarningPayload);
            if (clientIp !== 'unknown') {
              disconnectBannedIp(
                clientIp,
                '3rd safety filter strike (30-minute ban)',
                bannedUntil,
              );
            } else {
              teardownRoomForSocket(socket.id, 'reported');
              socket.emit('chat:banned', {
                reason: '3rd safety filter strike (30-minute ban)',
                expiresAt: bannedUntil,
                permanent: false,
              });
              socket.disconnect(true);
            }
            return;
          } else {
            const warningPayload: SafetyWarningPayload = {
              message: SAFETY_WARNING_MESSAGE,
              strikes: escalation.strikes,
              maxStrikes: STRIKE_LIMIT,
              cooldownUntil: null,
              action: 'warning',
            };
            socket.emit('chat:safety_warning', warningPayload);
          }
        }

        const peerId = getPeerSocketId(room, socket.id);
        const messageId = isValidEntityId(payload.clientMessageId)
          ? payload.clientMessageId
          : `msg_${now}_${Math.random().toString(36).slice(2, 8)}`;

        if (room.messages.has(messageId)) return;

        let replyTarget: StoredMessage | undefined;
        if (isValidEntityId(payload.replyToId)) {
          replyTarget = room.messages.get(payload.replyToId);
        }

        const stored: StoredMessage = {
          id: messageId,
          senderSocketId: socket.id,
          text: filtered.sanitizedText,
          timestamp: now,
          reactionsBySocket: {},
        };

        room.messages.set(messageId, stored);
        if (room.messages.size > MAX_ROOM_MESSAGES_TRACKED) {
          const oldestKey = room.messages.keys().next().value;
          if (oldestKey) room.messages.delete(oldestKey);
        }

        // Increment per-participant message count for Mutual Friend unlock
        room.sentCountsBySocket[socket.id] =
          (room.sentCountsBySocket[socket.id] ?? 0) + 1;

        const replyForSender = replyTarget
          ? {
              id: replyTarget.id,
              sender: (replyTarget.senderSocketId === 'system'
                ? 'system'
                : replyTarget.senderSocketId === socket.id
                  ? 'you'
                  : 'stranger') as 'you' | 'stranger' | 'system',
              text: truncateSnippet(replyTarget.text),
            }
          : undefined;

        const replyForPeer = replyTarget
          ? {
              id: replyTarget.id,
              sender: (replyTarget.senderSocketId === 'system'
                ? 'system'
                : replyTarget.senderSocketId === peerId
                  ? 'you'
                  : 'stranger') as 'you' | 'stranger' | 'system',
              text: truncateSnippet(replyTarget.text),
            }
          : undefined;

        const peerSocket = io.sockets.sockets.get(peerId);
        const peerDelivered = Boolean(peerSocket && peerSocket.connected);

        if (peerDelivered) {
          io.to(peerId).emit('chat:message', {
            id: stored.id,
            sender: 'stranger',
            text: stored.text,
            timestamp: stored.timestamp,
            replyTo: replyForPeer,
            reactions: {},
            flaggedBlur: filtered.flaggedBlur || undefined,
            blurReason: filtered.blurReason ?? undefined,
          });
        }

        socket.emit('chat:message', {
          id: stored.id,
          sender: 'you',
          text: stored.text,
          timestamp: stored.timestamp,
          replyTo: replyForSender,
          reactions: {},
          deliveryStatus: peerDelivered ? 'delivered' : 'sent',
        });

        socket.emit('chat:counts', {
          you: room.sentCountsBySocket[socket.id] ?? 0,
          stranger: room.sentCountsBySocket[peerId] ?? 0,
        });
        io.to(peerId).emit('chat:counts', {
          you: room.sentCountsBySocket[peerId] ?? 0,
          stranger: room.sentCountsBySocket[socket.id] ?? 0,
        });

        const alternatingBonus =
          room.lastSpeakerSocketId && room.lastSpeakerSocketId !== socket.id
            ? 3
            : 0;
        room.lastSpeakerSocketId = socket.id;
        bumpRoomChemistry(room, 6 + alternatingBonus);
        maybeAwardPeacefulChatChampionship(room);
        wsLatencyBuffer.record(performance.now() - wsStartedAt);
      },
    );

    socket.on('chat:typing', (payload: unknown) => {
      if (!typingLimiter.allow(socket.id) || !isPlainObject(payload)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room) return;

      const safetyState = getSafetyState(socket.id);
      if (safetyState.cooldownUntil !== null) return;

      const peerId = getPeerSocketId(room, socket.id);
      io.to(peerId).emit('chat:typing', {
        isTyping: Boolean(payload.isTyping),
      });
    });

    // Live Seen Receipts (emitted when receiver's chat tab is visible and focused)
    socket.on('message_seen', (payload: unknown) => {
      if (!seenLimiter.allow(socket.id) || !isPlainObject(payload)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room) return;

      if (!isValidEntityId(payload.lastMessageId)) return;
      const peerId = getPeerSocketId(room, socket.id);
      const targetMsg = room.messages.get(payload.lastMessageId);
      if (!targetMsg || targetMsg.senderSocketId !== peerId) return;
      if (room.lastSeenBySocket[socket.id] === targetMsg.id) return;

      room.lastSeenBySocket[socket.id] = targetMsg.id;
      io.to(peerId).emit('message_seen', {
        upToMessageId: targetMsg.id,
        seenAt: Date.now(),
      });
    });

    socket.on('chat:react', (payload: unknown) => {
      if (!reactionLimiter.allow(socket.id) || !isPlainObject(payload)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room) return;

      if (
        !isValidEntityId(payload.messageId) ||
        !isValidReaction(payload.emoji)
      ) {
        return;
      }

      const msg = room.messages.get(payload.messageId);
      if (!msg) return;

        const addedReaction = msg.reactionsBySocket[socket.id] !== payload.emoji;
        if (!addedReaction) {
          delete msg.reactionsBySocket[socket.id];
        } else {
          msg.reactionsBySocket[socket.id] = payload.emoji;
        }

        const peerId = getPeerSocketId(room, socket.id);

        socket.emit('chat:reaction', {
          messageId: msg.id,
          reactions: {
            you: msg.reactionsBySocket[socket.id],
            stranger: msg.reactionsBySocket[peerId],
          },
        });

        io.to(peerId).emit('chat:reaction', {
          messageId: msg.id,
          reactions: {
            you: msg.reactionsBySocket[peerId],
            stranger: msg.reactionsBySocket[socket.id],
          },
        });

        if (addedReaction) {
          bumpRoomChemistry(room, 4);
        }
      },
    );

    // Mutual "Stay in Touch" Friend Request (unlocked only after 10+ messages each)
    socket.on('friend:request', () => {
      if (!friendActionLimiter.allow(socket.id)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room || room.friendsLinked) return;

      const peerId = getPeerSocketId(room, socket.id);
      const myCount = room.sentCountsBySocket[socket.id] ?? 0;
      const peerCount = room.sentCountsBySocket[peerId] ?? 0;

      if (
        myCount < FRIEND_UNLOCK_THRESHOLD ||
        peerCount < FRIEND_UNLOCK_THRESHOLD
      ) {
        socket.emit('chat:error', {
          message: `Both students need to send at least ${FRIEND_UNLOCK_THRESHOLD} messages each to add as a friend.`,
        });
        return;
      }

      room.friendRequests.add(socket.id);

      if (room.friendRequests.has(peerId)) {
        room.friendsLinked = true;
        const myToken = getTokenForSocket(socket.id);
        const peerToken = getTokenForSocket(peerId);
        const myPrefs = room.prefsBySocket[socket.id] ?? DEFAULT_PREFERENCES;
        const peerPrefs = room.prefsBySocket[peerId] ?? DEFAULT_PREFERENCES;
        const now = Date.now();

        socket.emit('friend:accepted', {
          token: peerToken,
          institute:
            peerPrefs.institute !== ANY_INSTITUTE ? peerPrefs.institute : null,
          department:
            peerPrefs.department !== 'Any Department'
              ? peerPrefs.department
              : null,
          shift: peerPrefs.shift !== 'Any' ? peerPrefs.shift : null,
          addedAt: now,
        });

        io.to(peerId).emit('friend:accepted', {
          token: myToken,
          institute:
            myPrefs.institute !== ANY_INSTITUTE ? myPrefs.institute : null,
          department:
            myPrefs.department !== 'Any Department' ? myPrefs.department : null,
          shift: myPrefs.shift !== 'Any' ? myPrefs.shift : null,
          addedAt: now,
        });
      } else {
        socket.emit('friend:request_sent');
        io.to(peerId).emit('friend:request_received');
      }
    });

    socket.on('friend:decline', () => {
      if (!friendActionLimiter.allow(socket.id)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room) return;

      const peerId = getPeerSocketId(room, socket.id);
      room.friendRequests.delete(peerId);
      io.to(peerId).emit('friend:declined');
    });

    // Private direct chat room invite between saved mutual friends
    socket.on('friend:invite', (payload: unknown) => {
      if (!inviteLimiter.allow(socket.id) || !isPlainObject(payload)) return;
      if (!isValidToken(payload.friendToken)) return;
      const myToken = getTokenForSocket(socket.id);
      if (payload.friendToken === myToken) return;

      if (directInvitesById.size >= MAX_PENDING_INVITES) {
        socket.emit('friend:invite_error', {
          message: 'Direct invites are busy right now. Please try again shortly.',
        });
        return;
      }

      if (isPairBlocked(myToken, payload.friendToken)) {
        socket.emit('friend:invite_error', {
          message: 'Unable to connect with this user right now.',
        });
        return;
      }

      const targetSocketId = getOnlineSocketForToken(payload.friendToken);
      if (!targetSocketId) {
        socket.emit('friend:invite_error', {
          message: 'Your friend is currently offline.',
        });
        return;
      }

      const myPrefs = lastPrefsBySocketId.get(socket.id) ?? DEFAULT_PREFERENCES;
      const inviteId = `inv_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      directInvitesById.set(inviteId, {
        inviteId,
        fromSocketId: socket.id,
        fromToken: myToken,
        toSocketId: targetSocketId,
        toToken: payload.friendToken,
        createdAt: Date.now(),
      });

      const invitePayload: DirectChatInvite = {
        inviteId,
        fromToken: myToken,
        institute:
          myPrefs.institute !== ANY_INSTITUTE ? myPrefs.institute : null,
        department:
          myPrefs.department !== 'Any Department' ? myPrefs.department : null,
        shift: myPrefs.shift !== 'Any' ? myPrefs.shift : null,
      };

      socket.emit('friend:invite_sent', {
        inviteId,
        friendToken: payload.friendToken,
      });
      io.to(targetSocketId).emit('friend:invite_received', invitePayload);
    });

    socket.on('friend:invite_accept', (payload: unknown) => {
      if (!inviteLimiter.allow(socket.id) || !isPlainObject(payload)) return;
      if (!isValidEntityId(payload.inviteId)) return;
      const invite = directInvitesById.get(payload.inviteId);
      if (!invite || invite.toSocketId !== socket.id) return;
      directInvitesById.delete(payload.inviteId);

      if (Date.now() - invite.createdAt >= DIRECT_INVITE_TTL_MS) {
        socket.emit('friend:invite_error', {
          message: 'That invite expired. Ask your friend to send a new one.',
        });
        return;
      }

      if (isPairBlocked(invite.fromToken, invite.toToken)) {
        socket.emit('friend:invite_error', {
          message: 'Unable to connect with this user right now.',
        });
        return;
      }

      const fromSocket = io.sockets.sockets.get(invite.fromSocketId);
      if (!fromSocket || !fromSocket.connected) {
        socket.emit('friend:invite_error', {
          message: 'Your friend went offline.',
        });
        return;
      }

      bumpQueueEpoch(invite.fromSocketId);
      bumpQueueEpoch(socket.id);
      teardownRoomForSocket(invite.fromSocketId, 'stranger_left');
      teardownRoomForSocket(socket.id, 'stranger_left');

      const prefsA =
        lastPrefsBySocketId.get(invite.fromSocketId) ?? DEFAULT_PREFERENCES;
      const prefsB = lastPrefsBySocketId.get(socket.id) ?? DEFAULT_PREFERENCES;
      const roomId = `direct_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      finalizeMatch(
        roomId,
        invite.fromSocketId,
        socket.id,
        prefsA,
        prefsB,
        buildMatchInfo(roomId, prefsA, prefsB, false, true),
        buildMatchInfo(roomId, prefsB, prefsA, false, true),
        true,
      );
    });

    socket.on('friend:invite_decline', (payload: unknown) => {
      if (!inviteLimiter.allow(socket.id) || !isPlainObject(payload)) return;
      if (!isValidEntityId(payload.inviteId)) return;
      const invite = directInvitesById.get(payload.inviteId);
      if (!invite || invite.toSocketId !== socket.id) return;
      directInvitesById.delete(payload.inviteId);
      io.to(invite.fromSocketId).emit('friend:invite_declined', {
        inviteId: invite.inviteId,
        friendToken: invite.toToken,
      });
    });

    // Synchronized Polytechnic Icebreaker Deck (drops prompt card into both chats)
    socket.on('chat:icebreaker', () => {
      if (!icebreakerLimiter.allow(socket.id)) {
        socket.emit('chat:error', {
          message: 'Please wait a moment before drawing another icebreaker.',
        });
        return;
      }
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room) return;

      const now = Date.now();
      if (now - room.lastIcebreakerAt < 1500) {
        socket.emit('chat:error', {
          message: 'Please wait a moment before drawing another icebreaker.',
        });
        return;
      }
      room.lastIcebreakerAt = now;

      const prompt = pickNextIcebreaker(room.usedIcebreakers);
      const messageId = `ib_${now}_${Math.random().toString(36).slice(2, 7)}`;

      room.messages.set(messageId, {
        id: messageId,
        senderSocketId: 'system',
        text: prompt.text,
        timestamp: now,
        reactionsBySocket: {},
      });

      const payload = {
        id: messageId,
        sender: 'system' as const,
        kind: 'icebreaker' as const,
        icebreakerCategory: prompt.category,
        text: prompt.text,
        timestamp: now,
        reactions: {},
      };

      const [sockA, sockB] = room.participants;
      io.to(sockA).emit('chat:message', payload);
      io.to(sockB).emit('chat:message', payload);
      bumpRoomChemistry(room, 4);
    });

    // Double-Blind Mutual Reveal Card (ONLY reveals when BOTH students accept)
    socket.on('reveal:request', () => {
      if (!revealLimiter.allow(socket.id)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room || room.campusRevealed) return;

      const peerId = getPeerSocketId(room, socket.id);
      room.revealRequests.add(socket.id);

      if (room.revealRequests.has(peerId)) {
        room.campusRevealed = true;
        const myPrefs = room.prefsBySocket[socket.id] ?? DEFAULT_PREFERENCES;
        const peerPrefs = room.prefsBySocket[peerId] ?? DEFAULT_PREFERENCES;
        const now = Date.now();

        const forSelf: CampusRevealPayload = {
          you: {
            institute: myPrefs.institute,
            department: myPrefs.department,
            shift: myPrefs.shift,
          },
          stranger: {
            institute: peerPrefs.institute,
            department: peerPrefs.department,
            shift: peerPrefs.shift,
          },
          revealedAt: now,
        };

        const forPeer: CampusRevealPayload = {
          you: forSelf.stranger,
          stranger: forSelf.you,
          revealedAt: now,
        };

        socket.emit('reveal:completed', forSelf);
        io.to(peerId).emit('reveal:completed', forPeer);
        bumpRoomChemistry(room, 12);
      } else {
        socket.emit('reveal:sent');
        io.to(peerId).emit('reveal:requested');
      }
    });

    socket.on('reveal:decline', () => {
      if (!revealLimiter.allow(socket.id)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room || room.campusRevealed) return;

      const peerId = getPeerSocketId(room, socket.id);
      room.revealRequests.delete(peerId);
      room.revealRequests.delete(socket.id);
      io.to(peerId).emit('reveal:declined');
    });

    // Live In-Chat Polytechnic Arcade (11 synchronized games + Blueprint Sketchpad)
    socket.on('game:start', (payload: unknown) => {
      if (!gameActionLimiter.allow(socket.id) || !isPlainObject(payload)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room) return;

      const gameType = payload.gameType;
      if (
        gameType !== 'tictactoe' &&
        gameType !== 'trivia' &&
        gameType !== 'typing' &&
        gameType !== 'truth_or_dare' &&
        gameType !== 'vibe_check' &&
        gameType !== 'rps' &&
        gameType !== 'reflex' &&
        gameType !== 'wyr' &&
        gameType !== 'pictionary' &&
        gameType !== 'hangman' &&
        gameType !== 'viva'
      ) {
        return;
      }

      clearRoomGameTimers(room);

      const [sockA, sockB] = room.participants;
      if (gameType === 'tictactoe') {
        room.game = createTicTacToeGame(
          sockA,
          sockB,
          room.game?.type === 'tictactoe' ? room.game : undefined,
        );
        emitRoomGameState(room);
      } else if (gameType === 'trivia') {
        room.game = createTriviaDuel(
          sockA,
          sockB,
          room.game?.type === 'trivia' ? room.game : undefined,
        );
        emitRoomGameState(room);
      } else if (gameType === 'typing') {
        room.game = createTypingSprint(
          sockA,
          sockB,
          room.game?.type === 'typing' ? room.game : undefined,
        );
        emitRoomGameState(room);
        scheduleTypingFinishTimer(roomId, TYPING_SPRINT_DURATION_MS);
      } else if (gameType === 'truth_or_dare') {
        room.game = createTruthOrDareGame(
          sockA,
          sockB,
          room.game?.type === 'truth_or_dare' ? room.game : undefined,
        );
        emitRoomGameState(room);
      } else if (gameType === 'vibe_check') {
        room.game = createVibeCheckGame(
          sockA,
          sockB,
          room.game?.type === 'vibe_check' ? room.game : undefined,
        );
        emitRoomGameState(room);
      } else if (gameType === 'rps') {
        room.game = createRpsGame(
          sockA,
          sockB,
          room.game?.type === 'rps' ? room.game : undefined,
        );
        emitRoomGameState(room);
      } else if (gameType === 'reflex') {
        const nextReflex = createReflexGame(
          sockA,
          sockB,
          room.game?.type === 'reflex' ? room.game : undefined,
        );
        room.game = nextReflex;
        emitRoomGameState(room);
        scheduleReflexGoTimer(roomId, nextReflex.waitDelayMs);
      } else if (gameType === 'pictionary') {
        const peerId = getPeerSocketId(room, socket.id);
        room.strokes = [];
        io.to(sockA).emit('sketch:cleared');
        io.to(sockB).emit('sketch:cleared');
        room.game = createPictionaryGame(socket.id, peerId, Date.now());
        emitRoomGameState(room);
        schedulePictionaryTimer(roomId, PICTIONARY_ROUND_DURATION_MS);
      } else if (gameType === 'hangman') {
        const peerId = getPeerSocketId(room, socket.id);
        room.game = createHangmanGame(socket.id, peerId);
        emitRoomGameState(room);
      } else if (gameType === 'viva') {
        room.game = createVivaDuelGame(
          sockA,
          sockB,
          room.game?.type === 'viva' ? room.game : undefined,
        );
        emitRoomGameState(room);
      } else {
        room.game = createWyrGame(
          sockA,
          sockB,
          room.game?.type === 'wyr' ? room.game : undefined,
        );
        emitRoomGameState(room);
      }
    });

    socket.on('game:ttt_move', (payload: unknown) => {
      if (!gameActionLimiter.allow(socket.id) || !isPlainObject(payload)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room || !room.game || room.game.type !== 'tictactoe') return;

      const cellIndex =
        typeof payload.cellIndex === 'number' ? payload.cellIndex : -1;
      const peerId = getPeerSocketId(room, socket.id);
      const outcome = applyTicTacToeMove(
        room.game,
        socket.id,
        cellIndex,
        peerId,
      );
      if (!outcome.ok) {
        socket.emit('chat:error', { message: outcome.error });
        return;
      }
      room.game = outcome.state;
      emitRoomGameState(room);
      bumpRoomChemistry(room, 5);
      if (outcome.state.winnerSocketId) {
        awardChampionshipForSocket(
          outcome.state.winnerSocketId,
          'arcade_win',
          `ttt:${room.id}:${outcome.state.round}`,
        );
      }
    });

    socket.on('game:trivia_answer', (payload: unknown) => {
      if (!gameActionLimiter.allow(socket.id) || !isPlainObject(payload)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room || !room.game || room.game.type !== 'trivia') return;

      const optionIndex =
        typeof payload.optionIndex === 'number' ? payload.optionIndex : -1;
      const outcome = applyTriviaAnswer(
        room.game,
        socket.id,
        optionIndex,
        room.participants,
      );
      if (!outcome.ok) return;

      room.game = outcome.state;
      emitRoomGameState(room);
      bumpRoomChemistry(room, 5);

      if (outcome.roundResolved) {
        if (room.triviaAdvanceTimer) clearTimeout(room.triviaAdvanceTimer);
        room.triviaAdvanceTimer = setTimeout(() => {
          const activeRoom = roomsById.get(roomId);
          if (!activeRoom || !activeRoom.game || activeRoom.game.type !== 'trivia') {
            return;
          }
          activeRoom.triviaAdvanceTimer = null;
          activeRoom.game = advanceTriviaQuestion(activeRoom.game);
          emitRoomGameState(activeRoom);
          if (activeRoom.game.finished) {
            const [sA, sB] = activeRoom.participants;
            const scA = activeRoom.game.scoresBySocket[sA] ?? 0;
            const scB = activeRoom.game.scoresBySocket[sB] ?? 0;
            if (scA > scB) {
              awardChampionshipForSocket(sA, 'arcade_win', `trivia:${activeRoom.id}:${activeRoom.game.round}`);
            } else if (scB > scA) {
              awardChampionshipForSocket(sB, 'arcade_win', `trivia:${activeRoom.id}:${activeRoom.game.round}`);
            }
          }
        }, 1600);
      }
    });

    socket.on('game:typing_progress', (payload: unknown) => {
      if (!typingGameLimiter.allow(socket.id) || !isPlainObject(payload)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room || !room.game || room.game.type !== 'typing') return;

      if (typeof payload.typedText !== 'string') return;
      const outcome = applyTypingProgress(
        room.game,
        socket.id,
        payload.typedText,
        room.participants,
      );
      if (!outcome.ok) return;

      room.game = outcome.state;
      emitRoomGameState(room);
      if (outcome.finishedNow) {
        if (room.typingFinishTimer) {
          clearTimeout(room.typingFinishTimer);
          room.typingFinishTimer = null;
        }
        bumpRoomChemistry(room, 8);
        if (outcome.state.winnerSocketId) {
          awardChampionshipForSocket(
            outcome.state.winnerSocketId,
            'arcade_win',
            `typing:${room.id}:${outcome.state.round}`,
          );
        }
      }
    });

    socket.on('game:tod_spin', (payload: unknown) => {
      if (!todSpinLimiter.allow(socket.id) || !gameActionLimiter.allow(socket.id)) {
        return;
      }
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room || !room.game || room.game.type !== 'truth_or_dare') return;

      let choice: TruthOrDareSpinChoice = 'random';
      if (isPlainObject(payload)) {
        if (payload.choice === 'truth' || payload.choice === 'dare') {
          choice = payload.choice;
        }
      }

      const peerId = getPeerSocketId(room, socket.id);
      room.game = spinTruthOrDare(room.game, socket.id, peerId, choice);
      emitRoomGameState(room);
      bumpRoomChemistry(room, 6);
    });

    socket.on('game:vibe_answer', (payload: unknown) => {
      if (!gameActionLimiter.allow(socket.id) || !isPlainObject(payload)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room || !room.game || room.game.type !== 'vibe_check') return;

      const questionIndex =
        typeof payload.questionIndex === 'number' ? payload.questionIndex : -1;
      const pick = payload.pick === 'A' || payload.pick === 'B' ? payload.pick : null;
      if (!pick) return;

      const outcome = applyVibeCheckAnswer(
        room.game,
        socket.id,
        questionIndex,
        pick,
        room.participants,
      );
      if (!outcome.ok) return;

      room.game = outcome.state;
      emitRoomGameState(room);
      if (outcome.revealedNow) {
        bumpRoomChemistry(room, 10);
      }
    });

    socket.on('game:rps_move', (payload: unknown) => {
      if (!gameActionLimiter.allow(socket.id) || !isPlainObject(payload)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room || !room.game || room.game.type !== 'rps') return;

      if (!isValidRpsMove(payload.move)) return;
      const outcome = applyRpsMove(
        room.game,
        socket.id,
        payload.move,
        room.participants,
        Date.now(),
      );
      if (!outcome.ok) return;

      room.game = outcome.state;
      emitRoomGameState(room);

      if (outcome.revealedNow) {
        bumpRoomChemistry(room, outcome.matchFinishedNow ? 10 : 4);
        if (outcome.matchFinishedNow && outcome.state.matchWinnerSocketId) {
          awardChampionshipForSocket(
            outcome.state.matchWinnerSocketId,
            'arcade_win',
            `rps:${room.id}:${outcome.state.matchNumber}`,
          );
        }
        if (!outcome.matchFinishedNow) {
          if (room.rpsAdvanceTimer) clearTimeout(room.rpsAdvanceTimer);
          room.rpsAdvanceTimer = setTimeout(() => {
            const activeRoom = roomsById.get(roomId);
            if (!activeRoom || !activeRoom.game || activeRoom.game.type !== 'rps') {
              return;
            }
            activeRoom.rpsAdvanceTimer = null;
            if (!activeRoom.game.matchFinished && activeRoom.game.reveal) {
              activeRoom.game = advanceRpsRound(
                activeRoom.game,
                activeRoom.participants,
              );
              emitRoomGameState(activeRoom);
            }
          }, 5500);
        }
      }
    });

    socket.on('game:rps_next', () => {
      if (!gameActionLimiter.allow(socket.id)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room || !room.game || room.game.type !== 'rps') return;
      if (room.game.matchFinished || !room.game.reveal) return;

      if (room.rpsAdvanceTimer) {
        clearTimeout(room.rpsAdvanceTimer);
        room.rpsAdvanceTimer = null;
      }
      room.game = advanceRpsRound(room.game, room.participants);
      emitRoomGameState(room);
    });

    socket.on('game:reflex_tap', () => {
      if (!gameActionLimiter.allow(socket.id)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room || !room.game || room.game.type !== 'reflex') return;

      const outcome = applyReflexTap(
        room.game,
        socket.id,
        room.participants,
        Date.now(),
      );
      if (!outcome.ok) return;

      room.game = outcome.state;

      if (outcome.falseStart) {
        if (room.reflexGoTimer) {
          clearTimeout(room.reflexGoTimer);
          room.reflexGoTimer = null;
        }
      }

      if (outcome.firstGoTap) {
        scheduleReflexSecondTapTimer(roomId);
      }

      if (outcome.roundResolved) {
        if (room.reflexSecondTapTimer) {
          clearTimeout(room.reflexSecondTapTimer);
          room.reflexSecondTapTimer = null;
        }
        if (outcome.matchFinishedNow) {
          bumpRoomChemistry(room, 10);
          if (outcome.state.matchWinnerSocketId) {
            awardChampionshipForSocket(
              outcome.state.matchWinnerSocketId,
              'arcade_win',
              `reflex:${room.id}:${outcome.state.matchNumber}`,
            );
          }
        } else {
          bumpRoomChemistry(room, 4);
          scheduleReflexNextRoundTimer(roomId, 3200);
        }
      }

      emitRoomGameState(room);
    });

    socket.on('game:wyr_pick', (payload: unknown) => {
      if (!gameActionLimiter.allow(socket.id) || !isPlainObject(payload)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room || !room.game || room.game.type !== 'wyr') return;

      const pick = payload.pick === 'A' || payload.pick === 'B' ? payload.pick : null;
      if (!pick) return;

      const outcome = applyWyrPick(
        room.game,
        socket.id,
        pick,
        room.participants,
      );
      if (!outcome.ok) return;

      room.game = outcome.state;
      emitRoomGameState(room);
      if (outcome.revealedNow) {
        bumpRoomChemistry(room, 7);
      }
    });

    socket.on('game:wyr_next', () => {
      if (!gameActionLimiter.allow(socket.id)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room || !room.game || room.game.type !== 'wyr') return;

      const [sockA, sockB] = room.participants;
      room.game = createWyrGame(sockA, sockB, room.game);
      emitRoomGameState(room);
    });

    socket.on('game:pictionary_guess', (payload: unknown) => {
      if (!gameActionLimiter.allow(socket.id) || !isPlainObject(payload)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room || !room.game || room.game.type !== 'pictionary') return;

      const rawText = typeof payload.guess === 'string' ? payload.guess.trim() : '';
      if (!rawText) return;

      // Strict anti-harassment / phone / link screening on every Pictionary guess
      const filtered = filterMessageWithServerRules(rawText);
      if (filtered.triggered || filtered.flaggedBlur) {
        safetyTransparency.recordMessageAutoBlocked(Date.now());
        socket.emit('chat:error', {
          message: 'Keep guesses clean — no links, phone numbers, or abusive words.',
        });
        return;
      }

      const outcome = submitPictionaryGuess(room.game, socket.id, rawText, Date.now());
      if (!outcome.ok) {
        if (outcome.error) socket.emit('chat:error', { message: outcome.error });
        return;
      }

      if (outcome.correct) {
        if (room.pictionaryTimer) {
          clearTimeout(room.pictionaryTimer);
          room.pictionaryTimer = null;
        }
        bumpRoomChemistry(room, 10);
        awardChampionshipForSocket(
          socket.id,
          'arcade_win',
          `pictionary:${room.id}:${room.game.round}`,
        );
      }

      emitRoomGameState(room);
    });

    socket.on('game:pictionary_next', () => {
      if (!gameActionLimiter.allow(socket.id)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room || !room.game || room.game.type !== 'pictionary') return;

      clearRoomGameTimers(room);
      room.strokes = [];
      const [sockA, sockB] = room.participants;
      io.to(sockA).emit('sketch:cleared');
      io.to(sockB).emit('sketch:cleared');

      room.game = advancePictionaryRound(room.game, Date.now());
      emitRoomGameState(room);
      schedulePictionaryTimer(roomId, PICTIONARY_ROUND_DURATION_MS);
    });

    socket.on('game:hangman_set_word', (payload: unknown) => {
      if (!gameActionLimiter.allow(socket.id) || !isPlainObject(payload)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room || !room.game || room.game.type !== 'hangman') return;

      const mode = payload.mode === 'custom' ? 'custom' : 'preset';
      if (mode === 'preset') {
        const presetId = typeof payload.presetId === 'string' ? payload.presetId : null;
        const found = presetId
          ? HANGMAN_PRESET_WORDS.find((p) => p.id === presetId)
          : null;
        const chosen = found ?? pickRandomHangmanPreset();
        const outcome = setHangmanWord(
          room.game,
          socket.id,
          chosen.word,
          chosen.hint,
          false,
        );
        if (!outcome.ok) {
          if (outcome.error) socket.emit('chat:error', { message: outcome.error });
          return;
        }
        emitRoomGameState(room);
        return;
      }

      // Custom 4–12 letter word + optional short hint (strictly validated + safety filtered)
      const check = validateHangmanCustomWord(payload.word, payload.hint);
      if (!check.ok) {
        socket.emit('chat:error', { message: check.error });
        return;
      }

      const wordFilter = filterMessageWithServerRules(check.word);
      const hintFilter = check.hint ? filterMessageWithServerRules(check.hint) : null;
      if (
        wordFilter.triggered ||
        wordFilter.flaggedBlur ||
        hintFilter?.triggered ||
        hintFilter?.flaggedBlur
      ) {
        safetyTransparency.recordMessageAutoBlocked(Date.now());
        socket.emit('chat:error', {
          message: 'Please choose a safe campus/tech word without abusive terms or links.',
        });
        return;
      }

      const outcome = setHangmanWord(room.game, socket.id, check.word, check.hint, true);
      if (!outcome.ok) {
        if (outcome.error) socket.emit('chat:error', { message: outcome.error });
        return;
      }
      emitRoomGameState(room);
    });

    socket.on('game:hangman_guess', (payload: unknown) => {
      if (!gameActionLimiter.allow(socket.id) || !isPlainObject(payload)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room || !room.game || room.game.type !== 'hangman') return;

      const outcome = applyHangmanLetter(room.game, socket.id, payload.letter);
      if (!outcome.ok) return;

      if (outcome.finished) {
        bumpRoomChemistry(room, 9);
        const hangmanWinner =
          room.game.phase === 'won'
            ? room.game.guesserSocketId
            : room.game.phase === 'lost'
              ? room.game.setterSocketId
              : null;
        if (hangmanWinner) {
          awardChampionshipForSocket(
            hangmanWinner,
            'arcade_win',
            `hangman:${room.id}:${room.game.round}`,
          );
        }
      }
      emitRoomGameState(room);
    });

    socket.on('game:viva_dept', (payload: unknown) => {
      if (!gameActionLimiter.allow(socket.id) || !isPlainObject(payload)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room || !room.game || room.game.type !== 'viva') return;
      if (!isValidVivaDepartment(payload.department)) return;

      const outcome = pickVivaDepartment(
        room.game,
        socket.id,
        payload.department,
        room.participants,
        Date.now(),
      );
      if (!outcome.ok) return;

      room.game = outcome.state;
      emitRoomGameState(room);
      if (outcome.startedNow) {
        scheduleVivaQuestionTimer(roomId);
      }
    });

    socket.on('game:viva_answer', (payload: unknown) => {
      if (!gameActionLimiter.allow(socket.id) || !isPlainObject(payload)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room || !room.game || room.game.type !== 'viva') return;

      const optionIndex =
        typeof payload.optionIndex === 'number' ? payload.optionIndex : -1;
      const outcome = applyVivaAnswer(
        room.game,
        socket.id,
        optionIndex,
        room.participants,
        Date.now(),
      );
      if (!outcome.ok) return;

      room.game = outcome.state;
      emitRoomGameState(room);
      bumpRoomChemistry(room, 4);

      if (outcome.revealNow) {
        if (room.vivaQuestionTimer) {
          clearTimeout(room.vivaQuestionTimer);
          room.vivaQuestionTimer = null;
        }
        scheduleVivaRevealTimer(roomId);
      }
    });

    socket.on('championship:flex_share', (payload: unknown) => {
      if (!allowWithShield(flexShareLimiter, socket.id)) return;
      const rawInst =
        isPlainObject(payload) && typeof payload.institute === 'string'
          ? payload.institute.trim().slice(0, 120)
          : null;
      awardChampionshipForSocket(socket.id, 'flex_share', undefined, rawInst);
    });

    socket.on('game:rematch', () => {
      if (!gameActionLimiter.allow(socket.id)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room || !room.game) return;

      clearRoomGameTimers(room);

      const [sockA, sockB] = room.participants;
      if (room.game.type === 'tictactoe') {
        room.game = createTicTacToeGame(sockA, sockB, room.game);
        emitRoomGameState(room);
      } else if (room.game.type === 'trivia') {
        room.game = createTriviaDuel(sockA, sockB, room.game);
        emitRoomGameState(room);
      } else if (room.game.type === 'typing') {
        room.game = createTypingSprint(sockA, sockB, room.game);
        emitRoomGameState(room);
        scheduleTypingFinishTimer(roomId, TYPING_SPRINT_DURATION_MS);
      } else if (room.game.type === 'truth_or_dare') {
        room.game = createTruthOrDareGame(sockA, sockB, room.game);
        emitRoomGameState(room);
      } else if (room.game.type === 'vibe_check') {
        room.game = createVibeCheckGame(sockA, sockB, room.game);
        emitRoomGameState(room);
      } else if (room.game.type === 'rps') {
        room.game = createRpsGame(sockA, sockB, room.game);
        emitRoomGameState(room);
      } else if (room.game.type === 'reflex') {
        const nextReflex = createReflexGame(sockA, sockB, room.game);
        room.game = nextReflex;
        emitRoomGameState(room);
        scheduleReflexGoTimer(roomId, nextReflex.waitDelayMs);
      } else if (room.game.type === 'pictionary') {
        room.strokes = [];
        io.to(sockA).emit('sketch:cleared');
        io.to(sockB).emit('sketch:cleared');
        room.game = advancePictionaryRound(room.game, Date.now());
        emitRoomGameState(room);
        schedulePictionaryTimer(roomId, PICTIONARY_ROUND_DURATION_MS);
      } else if (room.game.type === 'hangman') {
        room.game = advanceHangmanRematch(room.game);
        emitRoomGameState(room);
      } else if (room.game.type === 'viva') {
        room.game = createVivaDuelGame(sockA, sockB, room.game);
        emitRoomGameState(room);
      } else {
        room.game = createWyrGame(sockA, sockB, room.game);
        emitRoomGameState(room);
      }
    });

    socket.on('game:close', () => {
      if (!gameActionLimiter.allow(socket.id)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room) return;

      clearRoomGameTimers(room);
      room.game = null;
      emitRoomGameState(room);
    });

    // Optional WebRTC Peer-to-Peer DataChannel Signaling Relay (SDP Offer/Answer + ICE only)
    socket.on('rtc:signal', (payload: unknown) => {
      if (!rtcSignalLimiter.allow(socket.id)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room) return;

      const validated = validateRtcSignalPayload(payload);
      if (!validated) {
        highShield.recordSignal('malformed_payload');
        return;
      }

      if (validated.kind === 'answer') {
        room.p2pActive = true;
      }

      const peerId = getPeerSocketId(room, socket.id);
      io.to(peerId).emit('rtc:signal', validated);
    });

    // Opt-In Ephemeral Walkie-Talkie Mutual Consent (Strictly OFF by default)
    socket.on('voice:opt_in', (payload: unknown) => {
      if (!voiceToggleLimiter.allow(socket.id)) return;
      if (!isPlainObject(payload) || typeof payload.enabled !== 'boolean') {
        highShield.recordSignal('malformed_payload');
        return;
      }
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room) return;

      const updated = applyWalkieOptIn(
        room.participants,
        room.voiceOptIn,
        socket.id,
        payload.enabled,
      );
      if (!updated) return;

      if (!isWalkieMutuallyActive(room.participants, room.voiceOptIn)) {
        room.activeVoiceTransferBySocket = {};
      }

      for (const participantId of room.participants) {
        io.to(participantId).emit('voice:state', updated[participantId]);
      }
    });

    // Strictly size-bounded, rate-limited, zero-storage WebSocket fallback relay for encrypted voice clips
    socket.on('voice:clip_chunk', (payload: unknown) => {
      const wsStartedAt = performance.now();
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room) return;

      // Mutual opt-in MUST be active before relaying any voice clip frames
      if (!isWalkieMutuallyActive(room.participants, room.voiceOptIn)) {
        socket.emit('voice:error', {
          message: 'Both peers must enable Walkie-Talkie before sending voice clips.',
        });
        return;
      }

      const now = Date.now();
      const clientIp = ipBySocketId.get(socket.id) ?? 'unknown';
      const activeBan = ipBanStore.getActiveBan(clientIp, now);
      if (activeBan) {
        disconnectBannedIp(clientIp, activeBan.reason, activeBan.expiresAt);
        return;
      }

      const safetyState = getSafetyState(socket.id, now);
      if (safetyState.cooldownUntil !== null && now < safetyState.cooldownUntil) {
        socket.emit('voice:error', {
          message: 'Voice clips are paused during safety cooldown.',
        });
        return;
      }

      const chunk = validateVoiceClipChunk(payload);
      if (!chunk) {
        highShield.recordSignal('malformed_payload', 1, now);
        socket.emit('voice:error', {
          message: 'Voice clip exceeds size limit or is invalid.',
        });
        return;
      }

      if (chunk.chunkIndex === 0) {
        if (!allowWithShield(voiceClipLimiter, socket.id, now)) {
          socket.emit('voice:error', {
            message: 'Too many voice clips. Please wait a moment before sending another.',
          });
          return;
        }
        room.activeVoiceTransferBySocket[socket.id] = {
          clipId: chunk.clipId,
          totalChunks: chunk.totalChunks,
          seenChunks: new Set([0]),
        };
      } else {
        const activeTransfer = room.activeVoiceTransferBySocket[socket.id];
        if (
          !activeTransfer ||
          activeTransfer.clipId !== chunk.clipId ||
          activeTransfer.totalChunks !== chunk.totalChunks ||
          activeTransfer.seenChunks.has(chunk.chunkIndex)
        ) {
          highShield.recordSignal('malformed_payload', 1, now);
          return;
        }
        activeTransfer.seenChunks.add(chunk.chunkIndex);
      }

      const peerId = getPeerSocketId(room, socket.id);
      io.to(peerId).emit('voice:clip_chunk', chunk);

      const transfer = room.activeVoiceTransferBySocket[socket.id];
      if (transfer && transfer.seenChunks.size >= transfer.totalChunks) {
        room.activeVoiceTransferBySocket[socket.id] = null;
        bumpRoomChemistry(room, 4);
      }

      wsLatencyBuffer.record(performance.now() - wsStartedAt);
    });

    // Live Synchronized Collaborative Codepad (strict 4 KB UTF-8 cap, zero execution)
    socket.on('codepad:open', () => {
      if (!allowWithShield(codepadLimiter, socket.id)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room) return;

      if (room.codepad) {
        socket.emit('codepad:sync', room.codepad);
      }
      const peerId = getPeerSocketId(room, socket.id);
      io.to(peerId).emit('codepad:opened');
    });

    socket.on('codepad:sync', (payload: unknown) => {
      const wsStartedAt = performance.now();
      const now = Date.now();
      if (!allowWithShield(codepadLimiter, socket.id, now)) {
        socket.emit('codepad:error', {
          message: 'Codepad sync rate limit reached — pause a moment.',
        });
        return;
      }
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room) return;

      const validated = validateCodepadPayload(payload);
      if (!validated) {
        highShield.recordSignal('malformed_payload', 1, now);
        socket.emit('codepad:error', {
          message: 'Code snippet exceeds the 4 KB safety limit or is invalid.',
        });
        return;
      }

      const isFirstCodepadEdit = room.codepad === null;
      room.codepad = validated;
      const peerId = getPeerSocketId(room, socket.id);
      io.to(peerId).emit('codepad:sync', validated);
      if (isFirstCodepadEdit) {
        bumpRoomChemistry(room, 4);
      }
      wsLatencyBuffer.record(performance.now() - wsStartedAt);
    });

    // Interactive Digital Logic-Gate Circuit Sandbox (strict 7-gate boolean state sync)
    socket.on('logic:open', () => {
      if (!allowWithShield(logicLabLimiter, socket.id)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room) return;

      if (room.logicLab) {
        socket.emit('logic:sync', room.logicLab);
      }
      const peerId = getPeerSocketId(room, socket.id);
      io.to(peerId).emit('logic:opened');
    });

    socket.on('logic:sync', (payload: unknown) => {
      const wsStartedAt = performance.now();
      const now = Date.now();
      if (!allowWithShield(logicLabLimiter, socket.id, now)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room) return;

      const validated = validateLogicLabPayload(payload);
      if (!validated) {
        highShield.recordSignal('malformed_payload', 1, now);
        return;
      }

      const isFirstLogicToggle = room.logicLab === null;
      room.logicLab = validated;
      const peerId = getPeerSocketId(room, socket.id);
      io.to(peerId).emit('logic:sync', validated);
      if (isFirstLogicToggle) {
        bumpRoomChemistry(room, 4);
      }
      wsLatencyBuffer.record(performance.now() - wsStartedAt);
    });

    // Live Shared Blueprint Sketchpad (normalized vector strokes only, zero images)
    socket.on('sketch:stroke', (payload: unknown) => {
      if (!sketchLimiter.allow(socket.id)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room) return;

      // During Pictionary, only the active Drawer may emit strokes
      if (
        room.game?.type === 'pictionary' &&
        (room.game.phase !== 'drawing' || room.game.drawerSocketId !== socket.id)
      ) {
        return;
      }

      const stroke = validateSketchStroke(payload);
      if (!stroke) return;

      room.strokes.push(stroke);
      if (room.strokes.length > MAX_ROOM_STROKES) {
        room.strokes.shift();
      }

      const peerId = getPeerSocketId(room, socket.id);
      io.to(peerId).emit('sketch:stroke', stroke);

      const now = Date.now();
      if (now - room.lastSketchChemistryAt >= 3000) {
        room.lastSketchChemistryAt = now;
        bumpRoomChemistry(room, 2);
      }
    });

    socket.on('sketch:clear', () => {
      if (!sketchLimiter.allow(socket.id)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room) return;

      if (
        room.game?.type === 'pictionary' &&
        (room.game.phase !== 'drawing' || room.game.drawerSocketId !== socket.id)
      ) {
        return;
      }

      room.strokes = [];
      const [sockA, sockB] = room.participants;
      io.to(sockA).emit('sketch:cleared');
      io.to(sockB).emit('sketch:cleared');
    });

    // Live Collaborative Blueprint Schematic & Chalkboard (WebRTC P2P primary; AES-256-GCM WS fallback)
    socket.on('schematic:delta', (payload: unknown) => {
      const wsStartedAt = performance.now();
      const now = Date.now();
      if (!isPlainObject(payload)) {
        highShield.recordSignal('malformed_payload', 1, now);
        return;
      }
      if (!schematicRateLimiter.allow(socket.id, now, highShield.isEnabled())) {
        return;
      }
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room) return;
      if (typeof payload.roomId === 'string' && payload.roomId !== room.id) {
        return;
      }

      const peerId = getPeerSocketId(room, socket.id);

      if (payload.encrypted === true) {
        if (
          !isValidEncryptedEnvelope(payload) ||
          payload.ciphertext.length > SCHEMATIC_MAX_CIPHERTEXT_B64_LEN
        ) {
          highShield.recordSignal('malformed_payload', 1, now);
          return;
        }
        io.to(peerId).emit('schematic:delta', {
          roomId: room.id,
          encrypted: true,
          ciphertext: payload.ciphertext,
          iv: payload.iv,
        });
      } else {
        const packet = validateSchematicDeltaPacket(payload.packet);
        if (!packet) {
          highShield.recordSignal('malformed_payload', 1, now);
          return;
        }
        io.to(peerId).emit('schematic:delta', {
          roomId: room.id,
          encrypted: false,
          packet,
        });
      }

      if (now - room.lastSketchChemistryAt >= 3000) {
        room.lastSketchChemistryAt = now;
        bumpRoomChemistry(room, 2);
      }
      wsLatencyBuffer.record(performance.now() - wsStartedAt);
    });

    // Animated Polytechnic Vibe Stamps (unlocked via Adda Chemistry Meter)
    socket.on('chat:stamp', (payload: unknown) => {
      if (!stampLimiter.allow(socket.id) || !isPlainObject(payload)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room) return;

      const safetyState = getSafetyState(socket.id);
      if (safetyState.cooldownUntil !== null) return;

      if (!isValidVibeStampId(payload.stampId)) return;

      const chemistry = computeChemistryState(room.chemistryPoints);
      if (!chemistry.stampsUnlocked) {
        socket.emit('chat:error', {
          message: 'Chat a bit more to unlock 1-tap Polytechnic Vibe Stamps!',
        });
        return;
      }

      const stamp = getVibeStamp(payload.stampId);
      const now = Date.now();
      const messageId = `stmp_${now}_${Math.random().toString(36).slice(2, 7)}`;
      const peerId = getPeerSocketId(room, socket.id);

      const stored: StoredMessage = {
        id: messageId,
        senderSocketId: socket.id,
        text: stamp.titleEn,
        timestamp: now,
        reactionsBySocket: {},
      };
      room.messages.set(messageId, stored);
      if (room.messages.size > MAX_ROOM_MESSAGES_TRACKED) {
        const oldestKey = room.messages.keys().next().value;
        if (oldestKey) room.messages.delete(oldestKey);
      }

      const peerSocket = io.sockets.sockets.get(peerId);
      const peerDelivered = Boolean(peerSocket && peerSocket.connected);

      socket.emit('chat:message', {
        id: messageId,
        sender: 'you',
        kind: 'stamp',
        stampId: stamp.id,
        text: stamp.titleEn,
        timestamp: now,
        reactions: {},
        deliveryStatus: peerDelivered ? 'delivered' : 'sent',
      });

      io.to(peerId).emit('chat:message', {
        id: messageId,
        sender: 'stranger',
        kind: 'stamp',
        stampId: stamp.id,
        text: stamp.titleEn,
        timestamp: now,
        reactions: {},
      });

      bumpRoomChemistry(room, 3);

      // Pair Vibe Stamps with a lightweight 60fps floating reaction burst for both peers
      const burstEmoji = mapStampIdToBurstEmoji(stamp.id);
      socket.emit('chat:reaction_burst', {
        emoji: burstEmoji,
        from: 'you',
        ts: now,
      });
      io.to(peerId).emit('chat:reaction_burst', {
        emoji: burstEmoji,
        from: 'stranger',
        ts: now,
      });
    });

    // 60fps GPU-only floating reaction burst relay (1-on-1 room)
    socket.on('chat:reaction_burst', (payload: unknown) => {
      if (!reactionLimiter.allow(socket.id) || !isPlainObject(payload)) return;
      if (!isValidBurstEmoji(payload.emoji)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room) return;

      const peerId = getPeerSocketId(room, socket.id);
      const now = Date.now();
      socket.emit('chat:reaction_burst', {
        emoji: payload.emoji,
        from: 'you',
        ts: now,
      });
      io.to(peerId).emit('chat:reaction_burst', {
        emoji: payload.emoji,
        from: 'stranger',
        ts: now,
      });
    });

    // Synchronized 25/5 Pomodoro Study Sprint (server-authoritative countdown)
    socket.on('pomodoro:start', () => {
      if (!gameActionLimiter.allow(socket.id)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room) return;

      const nextCycle = room.pomodoro ? room.pomodoro.cycle + 1 : 1;
      room.pomodoro = createPomodoroFocus(
        socket.id,
        nextCycle,
        Date.now(),
        POMODORO_FOCUS_MS,
      );
      emitRoomPomodoroState(room);
      schedulePomodoroTimer(roomId);
    });

    socket.on('pomodoro:repeat', () => {
      if (!gameActionLimiter.allow(socket.id)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room) return;

      const nextCycle = (room.pomodoro?.cycle ?? 0) + 1;
      room.pomodoro = createPomodoroFocus(
        socket.id,
        nextCycle,
        Date.now(),
        POMODORO_FOCUS_MS,
      );
      emitRoomPomodoroState(room);
      schedulePomodoroTimer(roomId);
    });

    socket.on('pomodoro:end', () => {
      if (!gameActionLimiter.allow(socket.id)) return;
      const roomId = roomBySocketId.get(socket.id);
      if (!roomId) return;
      const room = roomsById.get(roomId);
      if (!room) return;

      clearRoomPomodoroTimer(room);
      room.pomodoro = null;
      emitRoomPomodoroState(room);
    });

    socket.on('chat:leave', () => {
      bumpQueueEpoch(socket.id);
      clearFallbackTimer(socket.id);
      matchmaker.remove(socket.id);
      teardownRoomForSocket(socket.id, 'stranger_left');
    });

    socket.on('chat:block', () => {
      bumpQueueEpoch(socket.id);
      clearFallbackTimer(socket.id);
      matchmaker.remove(socket.id);
      const roomId = roomBySocketId.get(socket.id);
      if (roomId) {
        const room = roomsById.get(roomId);
        if (room) {
          const peerId = getPeerSocketId(room, socket.id);
          blockPair(getTokenForSocket(socket.id), getTokenForSocket(peerId));
        }
      }
      teardownRoomForSocket(socket.id, 'blocked');
    });

    socket.on('chat:report', (payload: unknown) => {
      bumpQueueEpoch(socket.id);
      clearFallbackTimer(socket.id);
      matchmaker.remove(socket.id);

      const rawReason = isPlainObject(payload) ? payload.reason : undefined;
      const reason: ReportReason = isValidReportReason(rawReason)
        ? rawReason
        : 'Abuse or harassment';

      let autoBannedIp: { ip: string; expiresAt: number } | null = null;

      const roomId = roomBySocketId.get(socket.id);
      if (roomId) {
        const room = roomsById.get(roomId);
        if (room) {
          const peerId = getPeerSocketId(room, socket.id);
          const reporterToken = getTokenForSocket(socket.id);
          const reportedToken = getTokenForSocket(peerId);
          const reportedIp = ipBySocketId.get(peerId) ?? 'unknown';
          const now = Date.now();

          // Block pair from re-matching in this session
          blockPair(reporterToken, reportedToken);

          // Log ONLY the last 20 non-system messages of that chat to the server-side reports store.
          // For E2EE rooms where server memory holds ciphertext placeholders only, accept voluntary
          // decrypted report snippets explicitly submitted by the reporting student.
          if (reportLimiter.allow(socket.id, now)) {
            const roomMsgs = Array.from(room.messages.values())
              .filter((m) => m.senderSocketId !== 'system')
              .slice(-MAX_REPORT_MESSAGES);
            const hasEncryptedMessages = roomMsgs.some((m) => m.encrypted === true);
            const submittedSnippets = isPlainObject(payload)
              ? sanitizeReportSnippets(payload.reportSnippets)
              : [];

            const lastMessages =
              hasEncryptedMessages && submittedSnippets.length > 0
                ? submittedSnippets
                : roomMsgs.map((m) => ({
                    senderRole: (m.senderSocketId === socket.id
                      ? 'reporter'
                      : 'reported') as 'reporter' | 'reported',
                    text: m.text,
                    timestamp: m.timestamp,
                  }));

            reportsStore.push({
              id: `rep_${now}_${Math.random().toString(36).slice(2, 7)}`,
              createdAt: now,
              reason,
              reporterToken,
              reportedToken,
              reportedIp,
              lastMessages,
            });
            if (reportsStore.length > MAX_STORED_REPORTS) {
              reportsStore.shift();
            }

            // 2-Report Auto-IP-Ban: if 2 distinct strangers report the same IP for Abuse/Harassment within 15m -> 2h IP ban
            if (isAbuseAutoBanReason(reason) && reportedIp !== 'unknown') {
              const trackerRes = abuseReportTracker.recordReport(
                reportedIp,
                reporterToken,
                now,
              );
              if (trackerRes.shouldAutoBan) {
                const banRec = ipBanStore.banIp(
                  reportedIp,
                  TWO_REPORT_BAN_MS,
                  '2 distinct harassment reports within 15 minutes (auto-ban)',
                  'auto_report',
                  now,
                );
                if (banRec) {
                  void stateAdapter.setIpBan(banRec, now).catch(() => {});
                  void stateAdapter
                    .publish(
                      'ban_broadcast',
                      JSON.stringify({
                        nodeId: NODE_ID,
                        ip: banRec.ip,
                        reason: banRec.reason,
                        expiresAt: banRec.expiresAt,
                        source: banRec.source,
                      }),
                    )
                    .catch(() => {});
                }
                if (banRec && banRec.expiresAt !== null) {
                  autoBannedIp = { ip: reportedIp, expiresAt: banRec.expiresAt };
                }
              }
            }
          }
        }
      }

      teardownRoomForSocket(socket.id, 'reported');

      if (autoBannedIp) {
        disconnectBannedIp(
          autoBannedIp.ip,
          '2 distinct harassment reports within 15 minutes (2-hour auto-ban)',
          autoBannedIp.expiresAt,
        );
      }
    });

    socket.on('disconnect', () => {
      bumpQueueEpoch(socket.id);
      clearFallbackTimer(socket.id);
      matchmaker.remove(socket.id);
      messageTokenBucket.delete(socket.id);
      lastPongBySocketId.delete(socket.id);
      safetyBySocketId.delete(socket.id);
      friendWatchlistBySocketId.delete(socket.id);
      lastPrefsBySocketId.delete(socket.id);
      verifiedTurnstileBySocketId.delete(socket.id);
      queueRequestEpochBySocketId.delete(socket.id);
      campusVibeStore.removeSocket(socket.id);
      for (const limiter of allSocketLimiters) {
        limiter.delete(socket.id);
      }

      const clientIp = ipBySocketId.get(socket.id);
      if (clientIp) {
        ipBySocketId.delete(socket.id);
        const remaining = (activeConnectionsByIp.get(clientIp) ?? 1) - 1;
        if (remaining <= 0) {
          activeConnectionsByIp.delete(clientIp);
        } else {
          activeConnectionsByIp.set(clientIp, remaining);
        }
      }

      const token = tokenBySocketId.get(socket.id);
      if (token) {
        tokenBySocketId.delete(socket.id);
        const set = socketIdsByToken.get(token);
        if (set) {
          set.delete(socket.id);
          if (set.size === 0) socketIdsByToken.delete(token);
        }
        notifyWatchersOfToken(io, token);
      }

      for (const [id, invite] of directInvitesById.entries()) {
        if (
          invite.fromSocketId === socket.id ||
          invite.toSocketId === socket.id
        ) {
          directInvitesById.delete(id);
        }
      }

      teardownRoomForSocket(socket.id, 'stranger_left');
      leaveTongForSocket(socket.id);
      broadcastOnlineCount();
    });
  });

  // Live server health telemetry endpoint for Nginx / Uptime Kuma / PM2 / Load Balancers
  app.get('/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.json(getHealthTelemetry());
  });

  app.get('/api/health', (req, res) => {
    const clientIp = extractClientIp(req.headers, req.socket.remoteAddress);
    if (clientIp !== 'unknown' && !allowWithShield(apiGeneralLimiter, clientIp)) {
      res.status(429).json({ error: 'Too many requests' });
      return;
    }
    res.setHeader('Cache-Control', 'no-cache');
    res.json({
      ok: true,
      ...getHealthTelemetry(),
      reportsQueued: reportsStore.length,
    });
  });

  app.get('/api/config', (req, res) => {
    const clientIp = extractClientIp(req.headers, req.socket.remoteAddress);
    if (clientIp !== 'unknown' && !allowWithShield(apiGeneralLimiter, clientIp)) {
      res.status(429).json({ error: 'Too many requests' });
      return;
    }
    res.setHeader('Cache-Control', 'no-cache');
    res.json({
      turnstileRequired: Boolean(TURNSTILE_SECRET_KEY),
      highShieldMode: highShield.isEnabled(),
    });
  });

  app.get('/api/poll', (req, res) => {
    const clientIp = extractClientIp(req.headers, req.socket.remoteAddress);
    if (clientIp !== 'unknown' && !allowWithShield(pollApiLimiter, clientIp)) {
      res.status(429).json({ error: 'Too many requests' });
      return;
    }
    res.setHeader('Cache-Control', 'no-cache');
    res.json({ poll: dailyPollStore.getPublicSnapshot() });
  });

  app.get('/api/tong/stats', (req, res) => {
    const clientIp = extractClientIp(req.headers, req.socket.remoteAddress);
    if (clientIp !== 'unknown' && !allowWithShield(apiGeneralLimiter, clientIp)) {
      res.status(429).json({ error: 'Too many requests' });
      return;
    }
    res.setHeader('Cache-Control', 'no-cache');
    res.json(tongManager.getTopicCounts());
  });

  // Public, strictly non-PII live safety & transparency stats
  app.get('/api/transparency', (req, res) => {
    const clientIp = extractClientIp(req.headers, req.socket.remoteAddress);
    if (
      clientIp !== 'unknown' &&
      !allowWithShield(transparencyApiLimiter, clientIp)
    ) {
      res.status(429).json({ error: 'Too many requests' });
      return;
    }
    const now = Date.now();
    const activeBansCount = ipBanStore.listActiveBans(now).length;
    let activeCooldownsCount = 0;
    for (const s of safetyBySocketId.values()) {
      if (s.cooldownUntil !== null && s.cooldownUntil > now) {
        activeCooldownsCount += 1;
      }
    }
    res.setHeader('Cache-Control', 'no-cache');
    res.json(
      safetyTransparency.getSnapshot({
        activeAutomatedShields: activeBansCount + activeCooldownsCount,
        serverUptimeSec: Math.floor(process.uptime()),
        nowMs: now,
      }),
    );
  });

  // Public 24-hour ephemeral Campus Confessions feed (strictly non-PII, no-cache)
  app.get('/api/confessions', (req, res) => {
    const clientIp = extractClientIp(req.headers, req.socket.remoteAddress);
    if (
      clientIp !== 'unknown' &&
      !allowWithShield(confessionApiLimiter, clientIp)
    ) {
      res.status(429).json({ error: 'Too many requests' });
      return;
    }
    res.setHeader('Cache-Control', 'no-cache');
    res.json({ confessions: confessionStore.getPublicList() });
  });

  // Private Admin Moderation API (/api/admin/*)
  // Fails closed with 404 when ADMIN_SECRET is unset; returns 401 on wrong/missing credentials.
  const setAdminNoStore = (res: express.Response) => {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.setHeader('Pragma', 'no-cache');
  };

  const safeDecodeParam = (raw: string | undefined): string | null => {
    if (typeof raw !== 'string') return null;
    try {
      return decodeURIComponent(raw).trim();
    } catch {
      return null;
    }
  };

  app.use('/api/admin', (req, res, next) => {
    // POST /api/admin/bteb-results and /batch already enforce fail-closed auth & rate limiting before JSON parsing
    if (
      req.method === 'POST' &&
      (req.path === '/bteb-results' || req.path === '/bteb-results/batch')
    ) {
      next();
      return;
    }
    const clientIp = extractClientIp(req.headers, req.socket.remoteAddress);
    if (clientIp !== 'unknown' && !allowWithShield(adminApiLimiter, clientIp)) {
      setAdminNoStore(res);
      res.status(429).json({ error: 'Too many admin API requests.' });
      return;
    }
    next();
  });

  app.get('/api/admin/status', (_req, res) => {
    setAdminNoStore(res);
    if (!adminAuth.isConfigured()) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    res.json({ configured: true });
  });

  app.post('/api/admin/login', (req, res) => {
    setAdminNoStore(res);
    if (!adminAuth.isConfigured()) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    const clientIp = extractClientIp(req.headers, req.socket.remoteAddress);
    if (clientIp !== 'unknown' && !adminLoginLimiter.allow(clientIp)) {
      res
        .status(429)
        .json({ error: 'Too many login attempts. Please wait 15 minutes.' });
      return;
    }
    const secret = isPlainObject(req.body) ? req.body.secret : undefined;
    if (!adminAuth.verifySecret(secret)) {
      res.status(401).json({ error: 'Invalid admin password.' });
      return;
    }
    const session = adminAuth.createSession();
    res.json(session);
  });

  app.post('/api/admin/logout', (req, res) => {
    setAdminNoStore(res);
    const auth = adminAuth.authenticateHeaders(req.headers);
    if (!auth.ok) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }
    adminAuth.revokeSession(auth.sessionToken);
    res.json({ ok: true });
  });

  app.get('/api/admin/overview', (req, res) => {
    setAdminNoStore(res);
    const auth = adminAuth.authenticateHeaders(req.headers);
    if (!auth.ok) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }
    const now = Date.now();
    const activeBans = ipBanStore.listActiveBans(now);
    const recentReports = reportsStore
      .slice(-50)
      .reverse()
      .map((r) => ({
        id: r.id,
        createdAt: r.createdAt,
        reason: r.reason,
        reportedIp: r.reportedIp,
        isCurrentlyBanned: ipBanStore.isBanned(r.reportedIp, now),
        lastMessages: r.lastMessages.slice(-MAX_REPORT_MESSAGES),
      }));

    const health = getHealthTelemetry();
    const btebDatasets = btebResultStore.listDatasetSummaries();
    const totalIndexedBtebRolls = btebDatasets.reduce(
      (sum, d) => sum + d.totalRolls,
      0,
    );
    const dailySponsorCounts = sponsorMetricsTracker.getCounts(now);
    const sponsorProof = buildSponsorProofSnapshot({
      dayKey: dailySponsorCounts.dayKey,
      generatedAt: now,
      activeOnlinePulse: io.engine.clientsCount,
      completedPeacefulChatsToday:
        dailySponsorCounts.completedPeacefulChatsToday,
      arcadeDuelsPlayedToday: dailySponsorCounts.arcadeDuelsPlayedToday,
      totalIndexedBtebRolls,
      totalIndexedBtebSheets: btebDatasets.length,
      activeRooms: roomsById.size,
      httpLatencyMs: health.latencyMs?.http,
      wsLatencyMs: health.latencyMs?.ws,
      uptimeSec: Math.floor(process.uptime()),
      autoShield: health.autoShield
        ? {
            mode: health.autoShield.mode,
            enabled: health.autoShield.enabled,
            pressure60s: health.autoShield.pressure.total,
          }
        : undefined,
    });

    res.json({
      stats: {
        onlineUsers: io.engine.clientsCount,
        activeRooms: roomsById.size,
        activeBans: activeBans.length,
        totalReports: reportsStore.length,
        uptimeSec: Math.floor(process.uptime()),
      },
      health,
      sponsorProof,
      bans: activeBans,
      reports: recentReports,
      confessions: confessionStore.getAdminList(now),
    });
  });

  app.post('/api/admin/bans', (req, res) => {
    setAdminNoStore(res);
    const auth = adminAuth.authenticateHeaders(req.headers);
    if (!auth.ok) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }
    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Invalid request body' });
      return;
    }
    const rawIp = typeof req.body.ip === 'string' ? req.body.ip.trim() : '';
    if (!rawIp || net.isIP(rawIp) === 0) {
      res.status(400).json({ error: 'Please provide a valid IPv4 or IPv6 address.' });
      return;
    }
    const duration =
      req.body.duration === 'permanent' ? 'permanent' : '24h';
    const rawReason =
      typeof req.body.reason === 'string' ? req.body.reason.trim() : '';
    const reason =
      rawReason.slice(0, 160) ||
      (duration === 'permanent'
        ? 'Permanent moderation ban'
        : '24-hour moderation ban');

    const record = ipBanStore.banIp(
      rawIp,
      duration === 'permanent' ? null : ADMIN_24H_BAN_MS,
      reason,
      'admin',
    );
    if (!record) {
      res.status(400).json({ error: 'Unable to ban this IP address.' });
      return;
    }
    void stateAdapter.setIpBan(record).catch(() => {});
    void stateAdapter
      .publish(
        'ban_broadcast',
        JSON.stringify({
          nodeId: NODE_ID,
          ip: record.ip,
          reason: record.reason,
          expiresAt: record.expiresAt,
          source: record.source,
        }),
      )
      .catch(() => {});
    disconnectBannedIp(record.ip, record.reason, record.expiresAt);
    res.json({ ok: true, ban: record });
  });

  app.delete('/api/admin/bans/:ip', (req, res) => {
    setAdminNoStore(res);
    const auth = adminAuth.authenticateHeaders(req.headers);
    if (!auth.ok) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }
    const targetIp = safeDecodeParam(req.params.ip);
    if (!targetIp || net.isIP(targetIp) === 0) {
      res.status(400).json({ error: 'Invalid IP address.' });
      return;
    }
    const removed = ipBanStore.unbanIp(targetIp);
    void stateAdapter.deleteIpBan(targetIp).catch(() => {});
    res.json({ ok: true, removed });
  });

  app.delete('/api/admin/confessions/:id', (req, res) => {
    setAdminNoStore(res);
    const auth = adminAuth.authenticateHeaders(req.headers);
    if (!auth.ok) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }
    const targetId = safeDecodeParam(req.params.id);
    if (!targetId || targetId.length > 64) {
      res.status(400).json({ error: 'Invalid confession ID.' });
      return;
    }
    const removed = confessionStore.deleteById(targetId);
    if (removed) {
      broadcastCoalescer.markDirty('confessions');
    }
    res.json({ ok: true, removed });
  });

  // 1-Click "Under Attack / High-Shield Mode" & Autonomous Auto-Shield override
  app.post('/api/admin/shield-mode', (req, res) => {
    setAdminNoStore(res);
    const auth = adminAuth.authenticateHeaders(req.headers);
    if (!auth.ok) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }
    if (!isPlainObject(req.body)) {
      res.status(400).json({
        error: 'Invalid request body: expected boolean "enabled" or mode "auto".',
      });
      return;
    }

    if (req.body.mode === 'auto') {
      const nextState = highShield.resumeAuto();
      void stateAdapter
        .publish(
          'shield_mode_broadcast',
          JSON.stringify({
            nodeId: NODE_ID,
            mode: 'auto',
          }),
        )
        .catch(() => {});
      res.json({
        ok: true,
        highShieldMode: nextState.enabled,
        highShieldActivatedAt: nextState.activatedAt,
        maxConnectionsPerIp: nextState.effectiveMaxConnectionsPerIp,
        maxTotalConnections: highShield.getMaxTotalConnections(),
        autoShield: highShield.getSnapshot(),
      });
      return;
    }

    if (typeof req.body.enabled !== 'boolean') {
      res.status(400).json({
        error: 'Invalid request body: expected boolean "enabled" or mode "auto".',
      });
      return;
    }

    const nextState = highShield.setEnabled(req.body.enabled);
    void stateAdapter
      .publish(
        'shield_mode_broadcast',
        JSON.stringify({
          nodeId: NODE_ID,
          enabled: nextState.enabled,
        }),
      )
      .catch(() => {});
    res.json({
      ok: true,
      highShieldMode: nextState.enabled,
      highShieldActivatedAt: nextState.activatedAt,
      maxConnectionsPerIp: nextState.effectiveMaxConnectionsPerIp,
      maxTotalConnections: highShield.getMaxTotalConnections(),
      autoShield: highShield.getSnapshot(),
    });
  });

  // Public Roll-Based BTEB Result Finder Sheets Metadata (SWR cached + weak ETag)
  const handlePublicBtebSheets = (req: express.Request, res: express.Response) => {
    const clientIp = extractClientIp(req.headers, req.socket.remoteAddress);
    if (clientIp !== 'unknown' && !allowWithShield(btebResultApiLimiter, clientIp)) {
      res.setHeader('Retry-After', '15');
      res.status(429).json({ error: 'Too many requests. Please try again in a moment.' });
      return;
    }
    sendCachedPublicResponse(req, res, {
      contentType: 'application/json; charset=utf-8',
      body: JSON.stringify({
        datasets: btebResultStore.listDatasetSummaries(),
      }),
    });
  };
  app.get('/api/bteb-results/datasets', handlePublicBtebSheets);
  app.get('/api/bteb/sheets', handlePublicBtebSheets);

  app.get('/api/bteb-results', (req, res) => {
    const clientIp = extractClientIp(req.headers, req.socket.remoteAddress);
    if (clientIp !== 'unknown' && !allowWithShield(btebResultApiLimiter, clientIp)) {
      res.setHeader('Retry-After', '15');
      res.status(429).json({
        error: 'Too many result lookups. Please wait a few seconds and try again.',
      });
      return;
    }

    const roll = typeof req.query.roll === 'string' ? req.query.roll.trim() : '';
    const exam = typeof req.query.exam === 'string' ? req.query.exam.trim() : '';
    const regulation =
      typeof req.query.regulation === 'string' ? req.query.regulation.trim() : '';
    const semester = parseBtebSemester(req.query.semester);

    if (!isValidBtebRoll(roll)) {
      res.status(400).json({ error: 'Please enter a valid 6-digit BTEB roll number.' });
      return;
    }
    if (!isValidBtebExam(exam)) {
      res.status(400).json({ error: 'Invalid BTEB exam selection.' });
      return;
    }
    if (!semester) {
      res.status(400).json({ error: 'Invalid semester. Choose between 1st and 8th.' });
      return;
    }
    if (!isValidBtebRegulation(regulation)) {
      res.status(400).json({ error: 'Invalid regulation. Choose 2022, 2016, or 2010.' });
      return;
    }

    const rawVariant =
      typeof req.query.sheetVariant === 'string' ? req.query.sheetVariant.trim() : '';
    const sheetVariant =
      rawVariant && isValidBtebSheetVariant(rawVariant) ? rawVariant : undefined;

    res.setHeader('Cache-Control', 'no-cache');
    const outcome = btebResultStore.lookupResult({
      roll,
      exam,
      semester,
      regulation,
      sheetVariant,
    });
    activityTicker.recordBtebResultLookup(semester);
    broadcastCampusPulse();
    res.json(outcome);
  });

  // Auto-detect roll lookup across ALL published sheets (<10ms O(1) Map lookup per sheet)
  app.get('/api/bteb-results/auto', (req, res) => {
    const clientIp = extractClientIp(req.headers, req.socket.remoteAddress);
    if (clientIp !== 'unknown' && !allowWithShield(btebResultApiLimiter, clientIp)) {
      res.setHeader('Retry-After', '15');
      res.status(429).json({
        error: 'Too many result lookups. Please wait a few seconds and try again.',
      });
      return;
    }

    const roll = typeof req.query.roll === 'string' ? req.query.roll.trim() : '';
    if (!isValidBtebRoll(roll)) {
      res.status(400).json({ error: 'Please enter a valid 6-digit BTEB roll number.' });
      return;
    }

    res.setHeader('Cache-Control', 'no-cache');
    const outcome = btebResultStore.lookupAllSheets(roll);
    if (outcome.status === 'found' && outcome.matches[0]) {
      activityTicker.recordBtebResultLookup(outcome.matches[0].dataset.semester);
      broadcastCampusPulse();
    }
    res.json(outcome);
  });

  // Squad / Batch Result Checker (strictly bounded to max 10 unique 6-digit rolls)
  app.post('/api/bteb-results/batch-check', (req, res) => {
    const clientIp = extractClientIp(req.headers, req.socket.remoteAddress);
    if (clientIp !== 'unknown' && !allowWithShield(btebResultApiLimiter, clientIp)) {
      res.setHeader('Retry-After', '15');
      res.status(429).json({
        error: 'Too many batch checks. Please wait a few seconds and try again.',
      });
      return;
    }
    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Invalid request body.' });
      return;
    }

    let rolls: string[] = [];
    if (Array.isArray(req.body.rolls)) {
      rolls = parseBatchRollsInput(
        req.body.rolls
          .filter((x): x is string => typeof x === 'string')
          .slice(0, BTEB_MAX_BATCH_CHECK_ROLLS * 2)
          .join(' '),
        BTEB_MAX_BATCH_CHECK_ROLLS,
      );
    } else if (typeof req.body.rawRolls === 'string') {
      rolls = parseBatchRollsInput(req.body.rawRolls, BTEB_MAX_BATCH_CHECK_ROLLS);
    }

    if (rolls.length === 0) {
      res.status(400).json({
        error: 'Enter 1 to 10 valid 6-digit BTEB roll numbers.',
      });
      return;
    }

    const useAuto = req.body.autoDetect !== false;
    let filter:
      | {
          exam: Parameters<typeof btebResultStore.lookupResult>[0]['exam'];
          semester: Parameters<typeof btebResultStore.lookupResult>[0]['semester'];
          regulation: Parameters<typeof btebResultStore.lookupResult>[0]['regulation'];
        }
      | undefined;

    if (!useAuto) {
      const exam = req.body.exam;
      const semester = parseBtebSemester(req.body.semester);
      const regulation = req.body.regulation;
      if (!isValidBtebExam(exam) || !semester || !isValidBtebRegulation(regulation)) {
        res.status(400).json({
          error: 'Invalid exam, semester, or regulation filter.',
        });
        return;
      }
      filter = { exam, semester, regulation };
    }

    res.setHeader('Cache-Control', 'no-cache');
    const outcome = btebResultStore.lookupBatchRolls(rolls, filter);
    res.json(outcome);
  });

  // Institute-Wise Result Browser & National Sheet Analytics (zero-PII, IP rate-limited)
  app.get('/api/bteb-results/institutes', (req, res) => {
    const clientIp = extractClientIp(req.headers, req.socket.remoteAddress);
    if (clientIp !== 'unknown' && !allowWithShield(btebResultApiLimiter, clientIp)) {
      res.setHeader('Retry-After', '15');
      res.status(429).json({
        error: 'Too many requests. Please wait a few seconds and try again.',
      });
      return;
    }

    const datasets = btebResultStore.listDatasetSummaries();
    const requestedId =
      typeof req.query.datasetId === 'string' ? req.query.datasetId.trim() : '';
    const query = typeof req.query.q === 'string' ? req.query.q : '';
    const targetId = requestedId || datasets[0]?.id || '';

    if (!targetId) {
      res.setHeader('Cache-Control', 'public, max-age=30');
      res.json({ datasets, analytics: null });
      return;
    }

    if (!isValidDatasetId(targetId)) {
      res.status(400).json({ error: 'Invalid dataset ID.' });
      return;
    }

    const analytics = btebResultStore.getDatasetInstitutes(targetId, query);
    if (!analytics) {
      res.status(404).json({ error: 'Selected BTEB result sheet was not found.' });
      return;
    }

    res.setHeader('Cache-Control', 'public, max-age=30');
    res.json({ datasets, analytics });
  });

  // Bounded Institute Roll Table Pagination (strictly max 100 rolls/page, IP rate-limited)
  app.get('/api/bteb-results/institutes/rolls', (req, res) => {
    const clientIp = extractClientIp(req.headers, req.socket.remoteAddress);
    if (clientIp !== 'unknown' && !allowWithShield(btebResultApiLimiter, clientIp)) {
      res.setHeader('Retry-After', '15');
      res.status(429).json({
        error: 'Too many requests. Please wait a few seconds and try again.',
      });
      return;
    }

    const datasetId =
      typeof req.query.datasetId === 'string' ? req.query.datasetId.trim() : '';
    if (!isValidDatasetId(datasetId)) {
      res.status(400).json({ error: 'Invalid dataset ID.' });
      return;
    }

    const rawIdx = typeof req.query.instIdx === 'string' ? req.query.instIdx.trim() : '';
    if (!/^\d{1,4}$/.test(rawIdx)) {
      res.status(400).json({ error: 'Invalid institute index.' });
      return;
    }
    const instIdx = Number.parseInt(rawIdx, 10);

    const rawPage = typeof req.query.page === 'string' ? Number.parseInt(req.query.page, 10) : 1;
    const rawPageSize =
      typeof req.query.pageSize === 'string'
        ? Number.parseInt(req.query.pageSize, 10)
        : 50;
    const safePageSize = Math.max(
      1,
      Math.min(BTEB_MAX_INSTITUTE_PAGE_SIZE, Number.isFinite(rawPageSize) ? rawPageSize : 50),
    );
    const statusParam =
      typeof req.query.status === 'string' ? req.query.status.trim().toUpperCase() : 'ALL';
    const statusFilter =
      statusParam === 'PASSED' || statusParam === 'REFERRED' ? statusParam : 'all';
    const rollQuery = typeof req.query.q === 'string' ? req.query.q : '';

    const pageResult = btebResultStore.getInstituteRollsPage(datasetId, instIdx, {
      page: Number.isFinite(rawPage) ? rawPage : 1,
      pageSize: safePageSize,
      status: statusFilter,
      rollQuery,
    });

    if (!pageResult) {
      res.status(404).json({ error: 'Institute or result sheet not found.' });
      return;
    }

    res.setHeader('Cache-Control', 'no-cache');
    res.json(pageResult);
  });

  // Point Results / GPA Merit Distribution Explorer (zero-PII, strictly max 100 rolls/page, IP rate-limited)
  app.get('/api/bteb-results/point-results', (req, res) => {
    const clientIp = extractClientIp(req.headers, req.socket.remoteAddress);
    if (clientIp !== 'unknown' && !allowWithShield(btebResultApiLimiter, clientIp)) {
      res.setHeader('Retry-After', '15');
      res.status(429).json({
        error: 'Too many requests. Please wait a few seconds and try again.',
      });
      return;
    }

    const datasets = btebResultStore.listDatasetSummaries();
    const requestedId =
      typeof req.query.datasetId === 'string' ? req.query.datasetId.trim() : '';
    const targetId = requestedId || datasets[0]?.id || '';

    if (!targetId) {
      res.setHeader('Cache-Control', 'public, max-age=30');
      res.json({ datasets, result: null });
      return;
    }

    if (!isValidDatasetId(targetId)) {
      res.status(400).json({ error: 'Invalid dataset ID.' });
      return;
    }

    const compact = btebResultStore.getCompactDataset(targetId);
    if (!compact) {
      res.status(404).json({ error: 'Selected BTEB result sheet was not found.' });
      return;
    }

    let instituteIndex: number | null = null;
    const rawInstIdx =
      typeof req.query.instIdx === 'string' ? req.query.instIdx.trim() : '';
    if (rawInstIdx !== '' && rawInstIdx !== 'all') {
      if (!/^\d{1,4}$/.test(rawInstIdx)) {
        res.status(400).json({ error: 'Invalid institute index.' });
        return;
      }
      instituteIndex = Number.parseInt(rawInstIdx, 10);
    }

    const tier = parseGpaPointTierFilter(req.query.tier);
    const rawPage =
      typeof req.query.page === 'string' ? Number.parseInt(req.query.page, 10) : 1;
    const rawPageSize =
      typeof req.query.pageSize === 'string'
        ? Number.parseInt(req.query.pageSize, 10)
        : 50;
    const safePageSize = Math.max(
      1,
      Math.min(
        BTEB_MAX_POINT_PAGE_SIZE,
        Number.isFinite(rawPageSize) ? rawPageSize : 50,
      ),
    );
    const rollQuery = typeof req.query.q === 'string' ? req.query.q : '';

    const result = computePointDistributionAndPage(compact, {
      instituteIndex,
      tier,
      page: Number.isFinite(rawPage) ? rawPage : 1,
      pageSize: safePageSize,
      rollQuery,
    });

    res.setHeader('Cache-Control', 'public, max-age=30');
    res.json({ datasets, result, pointResults: result });
  });

  // Public BTEB Exam Routine & Official Notice Board (zero PII, SWR cached + weak ETag)
  const handlePublicBtebNotices = (req: express.Request, res: express.Response) => {
    const clientIp = extractClientIp(req.headers, req.socket.remoteAddress);
    if (clientIp !== 'unknown' && !allowWithShield(btebResultApiLimiter, clientIp)) {
      res.setHeader('Retry-After', '15');
      res.status(429).json({ error: 'Too many requests. Please try again in a moment.' });
      return;
    }
    sendCachedPublicResponse(req, res, {
      contentType: 'application/json; charset=utf-8',
      body: JSON.stringify({
        notices: btebNoticesStore.list(),
        officialLinks: DEFAULT_OFFICIAL_BTEB_LINKS,
      }),
    });
  };
  app.get('/api/bteb-notices', handlePublicBtebNotices);
  app.get('/api/bteb/notices', handlePublicBtebNotices);

  // Protected Admin BTEB Result Sheet Management (/api/admin/bteb-results)
  app.get('/api/admin/bteb-results', (req, res) => {
    setAdminNoStore(res);
    const auth = adminAuth.authenticateHeaders(req.headers);
    if (!auth.ok) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }
    res.json({
      datasets: btebResultStore.listDatasetSummaries(),
    });
  });

  // Batched JSON upload for client-side parsed official BTEB PDFs (zero VPS RAM spike)
  app.post('/api/admin/bteb-results/batch', (req, res) => {
    setAdminNoStore(res);
    const auth = adminAuth.authenticateHeaders(req.headers);
    if (!auth.ok) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }
    const validated = validateBtebBatchPayload(req.body);
    if (!validated.ok) {
      highShield.recordSignal('malformed_payload');
      res.status(400).json({ error: validated.error });
      return;
    }

    const result = btebBatchManager.ingestBatch(validated.data, btebResultStore);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    if (!result.committed) {
      res.json({
        ok: true,
        committed: false,
        uploadId: result.uploadId,
        acceptedCount: result.acceptedCount,
        totalStaged: result.totalStaged,
      });
      return;
    }

    const persisted = saveBtebDatasetToDisk(btebResultStore, result.dataset.id);
    res.json({
      ok: true,
      committed: true,
      uploadId: result.uploadId,
      dataset: result.dataset,
      persisted,
    });
  });

  app.post('/api/admin/bteb-results', (req, res) => {
    setAdminNoStore(res);
    const auth = adminAuth.authenticateHeaders(req.headers);
    if (!auth.ok) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }
    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Invalid request body.' });
      return;
    }

    const exam = req.body.exam;
    const regulation = req.body.regulation;
    const semester = parseBtebSemester(req.body.semester);
    const rawVariant = req.body.sheetVariant;
    const rawText = typeof req.body.rawText === 'string' ? req.body.rawText : '';
    const title = typeof req.body.title === 'string' ? req.body.title : undefined;
    const examYear = sanitizeExamYear(req.body.examYear);
    const publishedDate = sanitizePublishedDate(req.body.publishedDate);

    if (!isValidBtebExam(exam)) {
      res.status(400).json({ error: 'Invalid BTEB exam.' });
      return;
    }
    if (!semester) {
      res.status(400).json({ error: 'Invalid semester (1-8 required).' });
      return;
    }
    if (!isValidBtebRegulation(regulation)) {
      res.status(400).json({ error: 'Invalid regulation (2022, 2016, or 2010 required).' });
      return;
    }
    if (rawVariant !== undefined && rawVariant !== '' && !isValidBtebSheetVariant(rawVariant)) {
      res.status(400).json({
        error: 'Invalid sheet variant (regular, irregular, re-result, or scrutiny required).',
      });
      return;
    }
    const sheetVariant = normalizeBtebSheetVariant(rawVariant);

    if (!rawText.trim()) {
      res.status(400).json({ error: 'Result sheet text is empty.' });
      return;
    }
    if (rawText.length > MAX_BTEB_RAW_TEXT_CHARS) {
      res.status(413).json({
        error: `Result sheet exceeds maximum ${Math.round(MAX_BTEB_RAW_TEXT_CHARS / 1000)} KB text limit.`,
      });
      return;
    }

    const parsed = parseBtebResultSheet(rawText);
    if (parsed.totalRolls === 0) {
      res.status(400).json({
        error:
          'No valid BTEB roll entries found. Expected format like "612345 (3.75)" or "612346 {25911(T), 26611(P)}".',
      });
      return;
    }

    const summary = btebResultStore.upsertDataset({
      exam,
      semester,
      regulation,
      sheetVariant,
      examYear,
      publishedDate,
      title,
      parsed,
    });
    const persisted = saveBtebDatasetToDisk(btebResultStore, summary.id);

    res.json({
      ok: true,
      dataset: summary,
      skippedTokens: parsed.skippedTokens,
      truncated: parsed.truncated,
      persisted,
    });
  });

  // Inline Edit Metadata on already-published BTEB sheet without re-uploading the PDF
  app.patch('/api/admin/bteb-results/:datasetId', (req, res) => {
    setAdminNoStore(res);
    const clientIp = extractClientIp(req.headers, req.socket.remoteAddress);
    const auth = adminAuth.authenticateHeaders(req.headers);
    if (!auth.ok) {
      if (clientIp !== 'unknown' && !allowWithShield(adminApiLimiter, clientIp)) {
        res.setHeader('Retry-After', '10');
        res.status(429).json({ error: 'Too many admin API requests.' });
        return;
      }
      res.status(auth.status).json({ error: auth.error });
      return;
    }
    if (clientIp !== 'unknown' && !allowWithShield(adminApiLimiter, clientIp)) {
      res.setHeader('Retry-After', '10');
      res.status(429).json({ error: 'Too many admin API requests.' });
      return;
    }

    const datasetId = safeDecodeParam(req.params.datasetId);
    if (!datasetId || !isValidDatasetId(datasetId)) {
      res.status(400).json({ error: 'Invalid dataset ID.' });
      return;
    }
    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Invalid request body.' });
      return;
    }

    const exam = req.body.exam;
    const regulation = req.body.regulation;
    const semester = parseBtebSemester(req.body.semester);
    const rawVariant = req.body.sheetVariant;

    if (!isValidBtebExam(exam)) {
      res.status(400).json({ error: 'Invalid BTEB exam.' });
      return;
    }
    if (!semester) {
      res.status(400).json({ error: 'Invalid semester (1–8 required).' });
      return;
    }
    if (!isValidBtebRegulation(regulation)) {
      res.status(400).json({ error: 'Invalid regulation (2022, 2016, or 2010 required).' });
      return;
    }
    if (rawVariant !== undefined && rawVariant !== '' && !isValidBtebSheetVariant(rawVariant)) {
      res.status(400).json({
        error: 'Invalid sheet variant (regular, irregular, re-result, or scrutiny required).',
      });
      return;
    }

    const outcome = btebResultStore.updateDatasetMetadata(datasetId, {
      exam,
      semester,
      regulation,
      sheetVariant: normalizeBtebSheetVariant(rawVariant),
      examYear: typeof req.body.examYear === 'string' ? req.body.examYear : undefined,
      publishedDate:
        typeof req.body.publishedDate === 'string' ? req.body.publishedDate : undefined,
      title: typeof req.body.title === 'string' ? req.body.title : undefined,
    });

    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }

    const persisted = rekeyBtebDatasetOnDisk(
      btebResultStore,
      outcome.oldId,
      outcome.newId,
    );

    res.json({
      ok: true,
      oldId: outcome.oldId,
      newId: outcome.newId,
      dataset: outcome.dataset,
      persisted,
    });
  });

  app.delete('/api/admin/bteb-results/:datasetId', (req, res) => {
    setAdminNoStore(res);
    const auth = adminAuth.authenticateHeaders(req.headers);
    if (!auth.ok) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }
    const datasetId = safeDecodeParam(req.params.datasetId);
    if (!datasetId || !isValidDatasetId(datasetId)) {
      res.status(400).json({ error: 'Invalid dataset ID.' });
      return;
    }
    const removed = btebResultStore.deleteDataset(datasetId);
    if (removed) {
      deleteBtebDatasetFromDisk(btebResultStore, datasetId);
    }
    res.json({ ok: true, removed });
  });

  // Protected Fail-Closed Admin BTEB Exam Routine & Notice Board Management
  app.get('/api/admin/bteb-notices', (req, res) => {
    setAdminNoStore(res);
    const auth = adminAuth.authenticateHeaders(req.headers);
    if (!auth.ok) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }
    res.json({
      notices: btebNoticesStore.list(),
    });
  });

  app.post('/api/admin/bteb-notices', (req, res) => {
    setAdminNoStore(res);
    const auth = adminAuth.authenticateHeaders(req.headers);
    if (!auth.ok) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }
    const validated = validateBtebNoticeInput(req.body);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }
    const notice = btebNoticesStore.add(validated.data);
    const persisted = saveBtebNoticesToDisk(btebNoticesStore);
    res.json({ ok: true, notice, persisted });
  });

  app.delete('/api/admin/bteb-notices/:noticeId', (req, res) => {
    setAdminNoStore(res);
    const auth = adminAuth.authenticateHeaders(req.headers);
    if (!auth.ok) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }
    const noticeId = safeDecodeParam(req.params.noticeId);
    if (!noticeId || !isValidNoticeId(noticeId)) {
      res.status(400).json({ error: 'Invalid notice ID.' });
      return;
    }
    const removed = btebNoticesStore.delete(noticeId);
    if (removed) {
      saveBtebNoticesToDisk(btebNoticesStore);
    }
    res.json({ ok: true, removed });
  });

  // Unknown /api/* endpoints always return clean JSON 404 (never SPA HTML)
  app.use('/api', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.status(404).json({ error: 'Not found' });
  });

  // Dynamic XML Sitemap covering /, /toolkit, all 6 dedicated BTEB SEO routes, 127+ Polytechnics, 8 Departments & legal pages
  app.get('/sitemap.xml', (req, res) => {
    sendCachedPublicResponse(req, res, {
      contentType: 'application/xml; charset=utf-8',
      body: buildSitemapXml(PUBLIC_SITE_ORIGIN),
    });
  });

  // Dynamic robots.txt with canonical Sitemap URL, SWR cache & weak ETag (both dev & prod)
  const ROBOTS_TXT_BODY = [
    `# Polytechnic Strangers — ${PUBLIC_SITE_ORIGIN}`,
    'User-agent: *',
    'Allow: /',
    'Allow: /toolkit',
    'Allow: /polytechnic/',
    'Allow: /department/',
    'Disallow: /admin',
    'Disallow: /admin/',
    'Disallow: /api/',
    'Disallow: /socket.io/',
    '',
    `Sitemap: ${PUBLIC_SITE_ORIGIN}/sitemap.xml`,
    '',
  ].join('\n');

  app.get('/robots.txt', (req, res) => {
    sendCachedPublicResponse(req, res, {
      contentType: 'text/plain; charset=utf-8',
      body: ROBOTS_TXT_BODY,
    });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    const devIndexHtmlPath = path.resolve(__dirname, 'index.html');
    app.use(async (req, res, next) => {
      // Static assets and SPA page routes are strictly exempt from HTTP rate limiters
      if (isRateLimitExemptStaticOrPageRoute(req.path)) {
        const acceptHeader = req.headers.accept ?? '';
        const isInternalViteAsset =
          req.path.startsWith('/@') ||
          req.path.startsWith('/src/') ||
          req.path.startsWith('/node_modules/');

        if (
          req.method === 'GET' &&
          !isInternalViteAsset &&
          shouldServeSpaFallback(req.path) &&
          acceptHeader.includes('text/html')
        ) {
          try {
            const rawHtml = fs.readFileSync(devIndexHtmlPath, 'utf8');
            const rendered = renderRouteHtmlWithStatus(
              rawHtml,
              req.path,
              PUBLIC_SITE_ORIGIN,
            );
            const transformed = await vite.transformIndexHtml(
              req.originalUrl,
              rendered.html,
            );
            applyHtmlCacheHeaders(res);
            res
              .status(rendered.status)
              .setHeader('Content-Type', 'text/html; charset=utf-8');
            res.end(transformed);
            return;
          } catch (err) {
            next(err);
            return;
          }
        }

        if (
          req.path === '/manifest.webmanifest' ||
          req.path === '/sw.js'
        ) {
          res.setHeader('Cache-Control', 'no-cache');
        }
      }
      next();
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const assetsPath = path.join(distPath, 'assets');
    const distIndexPath = path.join(distPath, 'index.html');
    let cachedDistIndexHtml: string | null = null;
    try {
      cachedDistIndexHtml = fs.readFileSync(distIndexPath, 'utf8');
    } catch {
      cachedDistIndexHtml = null;
    }

    // Hashed Vite lazy chunks & assets: aggressive 1-year immutable caching (zero rate limiting)
    app.use(
      '/assets',
      express.static(assetsPath, {
        maxAge: '365d',
        immutable: true,
        setHeaders: (res) => {
          applyImmutableAssetCacheHeaders(res);
        },
      }),
    );

    app.get('/sw.js', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Service-Worker-Allowed', '/');
      res.sendFile(path.join(distPath, 'sw.js'));
    });

    app.get('/manifest.webmanifest', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      res.sendFile(path.join(distPath, 'manifest.webmanifest'));
    });

    app.use(
      express.static(distPath, {
        index: false,
        maxAge: '1h',
      }),
    );

    app.get('*', (req, res) => {
      if (!shouldServeSpaFallback(req.path)) {
        res.status(404).end();
        return;
      }
      applyHtmlCacheHeaders(res);
      const baseHtml =
        cachedDistIndexHtml ??
        (() => {
          try {
            return fs.readFileSync(distIndexPath, 'utf8');
          } catch {
            return null;
          }
        })();
      if (baseHtml) {
        const rendered = renderRouteHtmlWithStatus(
          baseHtml,
          req.path,
          PUBLIC_SITE_ORIGIN,
        );
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.status(rendered.status).send(rendered.html);
        return;
      }
      res.sendFile(distIndexPath);
    });
  }

  let shuttingDown = false;
  const shutdown = (signal: NodeJS.Signals) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`Received ${signal}, draining WebSockets and shutting down gracefully...`);

    clearInterval(gcInterval);
    clearInterval(zombieReaperInterval);
    broadcastCoalescer.stop();
    eventLoopLagMonitor.stop();
    for (const timer of fallbackTimersBySocket.values()) {
      clearTimeout(timer);
    }
    fallbackTimersBySocket.clear();
    for (const room of roomsById.values()) {
      clearRoomGameTimers(room);
    }

    const forceExitTimer = setTimeout(() => {
      console.error('Forced shutdown after timeout.');
      process.exit(1);
    }, 10_000);
    forceExitTimer.unref();

    io.close(() => {
      void Promise.allSettled([
        unsubscribeBanPubSub(),
        unsubscribeShieldPubSub(),
      ])
        .finally(() => {
          void stateAdapter
            .close()
            .catch(() => {})
            .finally(() => {
              httpServer.close(() => {
                clearTimeout(forceExitTimer);
                process.exit(0);
              });
            });
        });
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(
      `Polytechnic Strangers server listening on http://0.0.0.0:${PORT} (${IS_PROD ? 'production' : 'development'} · adapter=${stateAdapter.mode} · maxConnPerIp=${MAX_CONNECTIONS_PER_IP})`,
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
