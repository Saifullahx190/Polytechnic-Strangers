import { ANY_INSTITUTE } from './institutes.ts';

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
export const FRIEND_UNLOCK_THRESHOLD = 10;
export const MAX_REPORT_MESSAGES = 20;
export const MAX_DAILY_SAVES = 5;
export const SAVED_CHAT_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export interface MatchPreferences {
  matchMode: MatchMode;
  institute: string;
  department: Department;
  shift: Shift;
  interests: Interest[];
}

export const DEFAULT_PREFERENCES: MatchPreferences = {
  matchMode: 'any',
  institute: ANY_INSTITUTE,
  department: 'Any Department',
  shift: 'Any',
  interests: [],
};

export interface MatchInfo {
  roomId: string;
  isDirectChat?: boolean;
  strangerInstitute: string | null;
  matchedInstitute: string | null;
  strangerDepartment: Department | null;
  strangerShift: Shift | null;
  matchedDepartment: Department | null;
  sharedInterests: Interest[];
  isFallbackMatch: boolean;
  fallbackNote: string | null;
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

export interface ChatMessage {
  id: string;
  sender: 'you' | 'stranger' | 'system';
  kind?: 'text' | 'icebreaker' | 'stamp';
  icebreakerCategory?: string;
  stampId?: string;
  text: string;
  timestamp: number;
  replyTo?: ReplySnippet;
  reactions: MessageReactions;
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

export type AppScreen = 'landing' | 'matching' | 'chat';
