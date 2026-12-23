import { ANY_INSTITUTE } from './institutes.ts';
import type { BangladeshDivisionId, DivisionPreference } from './divisions.ts';
import type { VoiceClipClientData } from './walkieTalkie.ts';

export const DEPARTMENTS = [
  'Any Department',
  'CST / Computer',
  'Civil',
  'Electrical',
  'Mechanical',
  'Electronics',
  'Power',
  'Architecture',
  'Automobile',
  'RAC',
  'Food',
  'Other',
] as const;

export type Department = (typeof DEPARTMENTS)[number];

export const SHIFTS = ['Any', '1st Shift', '2nd Shift'] as const;

export type Shift = (typeof SHIFTS)[number];

export const INTERESTS = [
  'Coding',
  'Gaming',
  'Adda',
  'Board Exam Prep',
  'Freelancing',
  'Cricket',
  'Music',
  'Robotics',
  'Movies',
  'Memes',
] as const;

export type Interest = (typeof INTERESTS)[number];

export const MATCH_MODES = ['any', 'same_department', 'same_institute'] as const;

export type MatchMode = (typeof MATCH_MODES)[number];

export const CHAT_MODES = ['adda', 'study'] as const;

export type ChatMode = (typeof CHAT_MODES)[number];

export const QUICK_REACTIONS = ['👍', '😂', '❤️', '🔥', '😮', '👏'] as const;

export type QuickReaction = (typeof QUICK_REACTIONS)[number];

export const REPORT_REASONS = [
  'Spam, ads or selling',
  'Bot or AI',
  'Abuse or harassment',
  'Underage or unsafe',
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];

export const MAX_INTERESTS = 5;
export const MAX_MESSAGE_LENGTH = 1000;
export const FALLBACK_MATCH_MS = 5000;
export const STUDY_FALLBACK_MATCH_MS = 8000;
export const FRIEND_UNLOCK_THRESHOLD = 10;
export const MAX_REPORT_MESSAGES = 20;
export const MAX_DAILY_SAVES = 5;
export const SAVED_CHAT_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export interface MatchPreferences {
  chatMode?: ChatMode;
  matchMode: MatchMode;
  institute: string;
  /** Optional regional Bangladesh division filter selected from the 8-Division Pulse Map */
  division?: DivisionPreference;
  department: Department;
  shift: Shift;
  interests: Interest[];
}

export const DEFAULT_PREFERENCES: MatchPreferences = {
  chatMode: 'adda',
  matchMode: 'any',
  institute: ANY_INSTITUTE,
  division: 'any',
  department: 'Any Department',
  shift: 'Any',
  interests: [],
};

export interface MatchInfo {
  roomId: string;
  isDirectChat?: boolean;
  chatMode?: ChatMode;
  strangerInstitute: string | null;
  matchedInstitute: string | null;
  strangerDivision?: BangladeshDivisionId | null;
  matchedDivision?: BangladeshDivisionId | null;
  strangerDepartment: Department | null;
  strangerShift: Shift | null;
  matchedDepartment: Department | null;
  sharedInterests: Interest[];
  isFallbackMatch: boolean;
  fallbackNote: string | null;
  /** Deterministic WebRTC offerer (true) vs answerer (false) to prevent SDP offer glare. */
  rtcInitiator?: boolean;
}

export interface ReplySnippet {
  id: string;
  sender: 'you' | 'stranger' | 'system';
  text: string;
}

export interface MessageReactions {
  you?: QuickReaction;
  stranger?: QuickReaction;
}

export type DeliveryStatus = 'sent' | 'delivered' | 'seen';

export interface ChatMessage {
  id: string;
  sender: 'you' | 'stranger' | 'system';
  kind?: 'text' | 'icebreaker' | 'stamp' | 'voice';
  icebreakerCategory?: string;
  stampId?: string;
  voiceClip?: VoiceClipClientData;
  text: string;
  encrypted?: boolean;
  ciphertext?: string;
  iv?: string;
  timestamp: number;
  replyTo?: ReplySnippet;
  reactions: MessageReactions;
  deliveryStatus?: DeliveryStatus;
  flaggedBlur?: boolean;
  blurReason?: string | null;
}

export interface CampusRevealProfile {
  institute: string;
  department: Department;
  shift: Shift;
}

export interface CampusRevealPayload {
  you: CampusRevealProfile;
  stranger: CampusRevealProfile;
  revealedAt: number;
}

export interface MessageCounts {
  you: number;
  stranger: number;
}

export interface SafetyWarningPayload {
  message: string;
  strikes: number;
  maxStrikes: number;
  cooldownUntil: number | null;
  action?: 'warning' | 'cooldown' | 'ip_ban';
  bannedUntil?: number | null;
}

export interface FriendRecord {
  token: string;
  nickname: string;
  institute: string | null;
  department: string | null;
  shift: string | null;
  addedAt: number;
}

export interface DirectChatInvite {
  inviteId: string;
  fromToken: string;
  institute: string | null;
  department: string | null;
  shift: string | null;
}

export interface SavedChatRecord {
  id: string;
  savedAt: number;
  expiresAt: number;
  title: string;
  contextLine: string | null;
  messages: ChatMessage[];
}

export type AppScreen =
  | 'landing'
  | 'matching'
  | 'chat'
  | 'tong'
  | 'toolkit'
  | 'legal'
  | 'polytechnic'
  | 'department'
  | 'guides'
  | 'not_found';
