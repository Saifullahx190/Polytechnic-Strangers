import type {
  ChatMode,
  Department,
  Interest,
  MatchInfo,
  MatchPreferences,
} from './constants.ts';
import {
  getDivisionMeta,
  resolveInstituteDivision,
  type BangladeshDivisionId,
} from './divisions.ts';
import { ANY_INSTITUTE } from './institutes.ts';

export function resolveChatMode(prefs: MatchPreferences): ChatMode {
  return prefs.chatMode === 'study' ? 'study' : 'adda';
}

function resolveEffectiveDivision(
  prefs: MatchPreferences,
): BangladeshDivisionId | null {
  if (prefs.division && prefs.division !== 'any') {
    return prefs.division;
  }
  return resolveInstituteDivision(prefs.institute);
}

function sameInstituteName(a: string, b: string): boolean {
  return (
    a !== ANY_INSTITUTE &&
    b !== ANY_INSTITUTE &&
    a.trim().toLowerCase() === b.trim().toLowerCase()
  );
}

export interface QueueEntry {
  socketId: string;
  userToken: string;
  prefs: MatchPreferences;
  joinedAt: number;
  relaxed: boolean;
}

export interface MatchResult {
  matched: true;
  roomId: string;
  entryA: QueueEntry;
  entryB: QueueEntry;
  infoForA: MatchInfo;
  infoForB: MatchInfo;
}

export type EnqueueOutcome = MatchResult | { matched: false };

export function computeSharedInterests(
  a: readonly Interest[],
  b: readonly Interest[],
): Interest[] {
  if (a.length === 0 || b.length === 0) return [];
  const setB = new Set(b);
  return a.filter((tag) => setB.has(tag));
}

export function hasStrictPreference(prefs: MatchPreferences): boolean {
  return (
    resolveChatMode(prefs) === 'study' ||
    (prefs.matchMode === 'same_institute' &&
      prefs.institute !== ANY_INSTITUTE) ||
    (prefs.matchMode === 'same_department' &&
      prefs.department !== 'Any Department') ||
    Boolean(prefs.division && prefs.division !== 'any') ||
    prefs.shift !== 'Any'
  );
}

function isExactPairCompatible(
  a: MatchPreferences,
  b: MatchPreferences,
): boolean {
  if (resolveChatMode(a) !== resolveChatMode(b)) {
    return false;
  }

  if (a.matchMode === 'same_institute' && a.institute !== ANY_INSTITUTE) {
    if (!sameInstituteName(a.institute, b.institute)) return false;
  }
  if (b.matchMode === 'same_institute' && b.institute !== ANY_INSTITUTE) {
    if (!sameInstituteName(a.institute, b.institute)) return false;
  }

  if (a.matchMode === 'same_department' && a.department !== 'Any Department') {
    if (b.department !== a.department) return false;
  }
  if (b.matchMode === 'same_department' && b.department !== 'Any Department') {
    if (a.department !== b.department) return false;
  }

  if (a.division && a.division !== 'any') {
    const peerDiv = resolveEffectiveDivision(b);
    if (peerDiv !== a.division) return false;
  }
  if (b.division && b.division !== 'any') {
    const peerDiv = resolveEffectiveDivision(a);
    if (peerDiv !== b.division) return false;
  }

  if (a.shift !== 'Any' && b.shift !== 'Any' && a.shift !== b.shift) {
    return false;
  }

  return true;
}

export function arePreferencesCompatible(
  a: MatchPreferences,
  b: MatchPreferences,
  allowRelaxed = false,
): boolean {
  if (allowRelaxed) return true;
  return isExactPairCompatible(a, b);
}

export function scorePair(a: QueueEntry, b: QueueEntry): number {
  let score = 0;

  if (resolveChatMode(a.prefs) === resolveChatMode(b.prefs)) {
    score += 25;
  }

  if (sameInstituteName(a.prefs.institute, b.prefs.institute)) {
    score += 20;
  }

  const divA = resolveEffectiveDivision(a.prefs);
  const divB = resolveEffectiveDivision(b.prefs);
  if (divA && divB && divA === divB) {
    score += 12;
  }

  const shared = computeSharedInterests(a.prefs.interests, b.prefs.interests);
  score += shared.length * 10;

  if (
    a.prefs.department !== 'Any Department' &&
    a.prefs.department === b.prefs.department
  ) {
    score += 6;
  }

  if (a.prefs.shift !== 'Any' && a.prefs.shift === b.prefs.shift) {
    score += 3;
  }

  return score;
}

function buildFallbackNote(
  self: MatchPreferences,
  peer: MatchPreferences,
  isFallback: boolean,
): string | null {
  if (!isFallback) return null;
  if (
    resolveChatMode(self) === 'study' &&
    resolveChatMode(peer) !== 'study'
  ) {
    return 'No Study / DUET peer found in 8s · Matched with an available student';
  }
  if (self.division && self.division !== 'any') {
    const divName = getDivisionMeta(self.division).nameEn;
    return `No ${divName} Division peer in 5s · Matched nationwide`;
  }
  if (
    self.matchMode === 'same_institute' &&
    self.institute !== ANY_INSTITUTE
  ) {
    return 'No same-institute match in 5s · Matched with any student';
  }
  if (
    self.matchMode === 'same_department' &&
    self.department !== 'Any Department'
  ) {
    return 'No same-department match in 5s · Matched with any student';
  }
  return 'No exact match in 5s · Matched with any student';
}

export function buildMatchInfo(
  roomId: string,
  self: MatchPreferences,
  peer: MatchPreferences,
  usedFallback: boolean,
  isDirectChat = false,
): MatchInfo {
  const sharedInterests = computeSharedInterests(
    self.interests,
    peer.interests,
  );
  const matchedDepartment: Department | null =
    self.department !== 'Any Department' && self.department === peer.department
      ? self.department
      : null;
  const matchedInstitute: string | null = sameInstituteName(
    self.institute,
    peer.institute,
  )
    ? self.institute
    : null;
  const selfDivision = resolveEffectiveDivision(self);
  const peerDivision = resolveEffectiveDivision(peer);
  const matchedDivision: BangladeshDivisionId | null =
    selfDivision && peerDivision && selfDivision === peerDivision
      ? selfDivision
      : null;

  const userNeededFallback =
    !isDirectChat &&
    usedFallback &&
    hasStrictPreference(self) &&
    !isExactPairCompatible(self, peer);

  const selfMode = resolveChatMode(self);
  const peerMode = resolveChatMode(peer);

  return {
    roomId,
    isDirectChat,
    chatMode: selfMode === 'study' && peerMode === 'study' ? 'study' : 'adda',
    strangerInstitute: peer.institute !== ANY_INSTITUTE ? peer.institute : null,
    matchedInstitute,
    strangerDivision: peerDivision,
    matchedDivision,
    strangerDepartment:
      peer.department !== 'Any Department' ? peer.department : null,
    strangerShift: peer.shift !== 'Any' ? peer.shift : null,
    matchedDepartment,
    sharedInterests,
    isFallbackMatch: userNeededFallback,
    fallbackNote: buildFallbackNote(self, peer, userNeededFallback),
  };
}

export type BlockCheckFn = (tokenA: string, tokenB: string) => boolean;

export class Matchmaker {
  private queue: QueueEntry[] = [];
  private roomCounter = 0;

  private findBestCandidate(
    incoming: QueueEntry,
    relaxed: boolean,
    isBlocked?: BlockCheckFn,
  ): number {
    let bestIdx = -1;
    let bestScore = -1;

    for (let i = 0; i < this.queue.length; i++) {
      const candidate = this.queue[i];
      if (candidate.socketId === incoming.socketId) continue;
      if (candidate.userToken === incoming.userToken) continue;
      if (isBlocked && isBlocked(incoming.userToken, candidate.userToken)) {
        continue;
      }

      const allowRelaxed = relaxed || candidate.relaxed;
      if (
        !allowRelaxed &&
        !isExactPairCompatible(incoming.prefs, candidate.prefs)
      ) {
        continue;
      }

      const exactBonus = isExactPairCompatible(incoming.prefs, candidate.prefs)
        ? 100
        : 0;
      const score = exactBonus + scorePair(incoming, candidate);
      if (
        bestIdx === -1 ||
        score > bestScore ||
        (score === bestScore && candidate.joinedAt < this.queue[bestIdx].joinedAt)
      ) {
        bestIdx = i;
        bestScore = score;
      }
    }

    return bestIdx;
  }

  enqueue(
    socketId: string,
    prefs: MatchPreferences,
    now = Date.now(),
    userToken = socketId,
    isBlocked?: BlockCheckFn,
  ): EnqueueOutcome {
    this.remove(socketId);

    const incoming: QueueEntry = {
      socketId,
      userToken,
      prefs,
      joinedAt: now,
      relaxed: false,
    };

    const bestIdx = this.findBestCandidate(incoming, false, isBlocked);
    if (bestIdx !== -1) {
      const [partner] = this.queue.splice(bestIdx, 1);
      this.roomCounter += 1;
      const roomId = `room_${now}_${this.roomCounter}`;
      const usedFallback = !isExactPairCompatible(partner.prefs, incoming.prefs);

      return {
        matched: true,
        roomId,
        entryA: partner,
        entryB: incoming,
        infoForA: buildMatchInfo(roomId, partner.prefs, incoming.prefs, usedFallback),
        infoForB: buildMatchInfo(roomId, incoming.prefs, partner.prefs, usedFallback),
      };
    }

    this.queue.push(incoming);
    return { matched: false };
  }

  tryMatchWithFallback(
    socketId: string,
    now = Date.now(),
    isBlocked?: BlockCheckFn,
  ): EnqueueOutcome {
    const selfIdx = this.queue.findIndex((entry) => entry.socketId === socketId);
    if (selfIdx === -1) return { matched: false };

    const [selfEntry] = this.queue.splice(selfIdx, 1);
    selfEntry.relaxed = true;

    const bestIdx = this.findBestCandidate(selfEntry, true, isBlocked);
    if (bestIdx === -1) {
      this.queue.push(selfEntry);
      return { matched: false };
    }

    const [partner] = this.queue.splice(bestIdx, 1);
    this.roomCounter += 1;
    const roomId = `room_${now}_${this.roomCounter}`;
    const usedFallback = !isExactPairCompatible(partner.prefs, selfEntry.prefs);

    return {
      matched: true,
      roomId,
      entryA: partner,
      entryB: selfEntry,
      infoForA: buildMatchInfo(roomId, partner.prefs, selfEntry.prefs, usedFallback),
      infoForB: buildMatchInfo(roomId, selfEntry.prefs, partner.prefs, usedFallback),
    };
  }

  remove(socketId: string): boolean {
    const idx = this.queue.findIndex((entry) => entry.socketId === socketId);
    if (idx === -1) return false;
    this.queue.splice(idx, 1);
    return true;
  }

  size(): number {
    return this.queue.length;
  }

  has(socketId: string): boolean {
    return this.queue.some((entry) => entry.socketId === socketId);
  }

  pruneStale(
    isConnected: (socketId: string) => boolean,
    now = Date.now(),
    maxAgeMs = 30 * 60 * 1000,
  ): number {
    const before = this.queue.length;
    this.queue = this.queue.filter(
      (entry) => isConnected(entry.socketId) && now - entry.joinedAt < maxAgeMs,
    );
    return before - this.queue.length;
  }
}
