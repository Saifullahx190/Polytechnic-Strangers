import { ANY_INSTITUTE } from './institutes.ts';
import type { Department } from './constants.ts';
import { getShortDepartmentName } from './departmentTheme.ts';

export const TONG_MAX_SEATS = 4;
export const TONG_VOTE_KICK_THRESHOLD = 2;
export const TONG_KICK_COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes
export const TONG_MAX_TABLES = 2_500;

export type TongTopicId =
  | 'general'
  | 'cst_coding'
  | 'lab_core'
  | 'duet_career'
  | 'gaming_chill';

export type TongSeatNumber = 1 | 2 | 3 | 4;

export interface TongTopicMeta {
  id: TongTopicId;
  emoji: string;
  labelEn: string;
  labelBn: string;
  shortEn: string;
  shortBn: string;
  descEn: string;
  descBn: string;
}

export const TONG_TOPICS: readonly TongTopicMeta[] = [
  {
    id: 'general',
    emoji: '☕',
    labelEn: 'Cha & Tong Adda',
    labelBn: 'চা ও টং আড্ডা',
    shortEn: 'Tong Adda',
    shortBn: 'টং আড্ডা',
    descEn: 'Late-night campus gossip, hostel stories & chill cha-adda',
    descBn: 'ক্যাম্পাস গল্প, মেস লাইফ আর প্রাণখোলা চা-আড্ডা',
  },
  {
    id: 'cst_coding',
    emoji: '💻',
    labelEn: 'CST & Coding',
    labelBn: 'সিএসটি ও কোডিং',
    shortEn: 'CST & Code',
    shortBn: 'কোডিং',
    descEn: 'Web dev, Python, freelancing, projects & bug fixing',
    descBn: 'ওয়েব ডেভ, পাইথন, ফ্রিল্যান্সিং ও প্রজেক্ট হেল্প',
  },
  {
    id: 'lab_core',
    emoji: '⚡',
    labelEn: 'EEE / Civil / Mech Lab',
    labelBn: 'ইইই / সিভিল / মেক ল্যাব',
    shortEn: 'Core Labs',
    shortBn: 'ল্যাব আড্ডা',
    descEn: 'Circuits, AutoCAD, workshop pain & lab report survival',
    descBn: 'সার্কিট, অটোক্যাড, ওয়ার্কশপ আর ল্যাব রিপোর্ট',
  },
  {
    id: 'duet_career',
    emoji: '🎓',
    labelEn: 'DUET & Career Prep',
    labelBn: 'ডুয়েট ও ক্যারিয়ার',
    shortEn: 'DUET / Job',
    shortBn: 'ডুয়েট প্রস্তুতি',
    descEn: 'DUET admission, BTEB board exams, govt jobs & roadmap',
    descBn: 'ডুয়েট ভর্তি, বোর্ড পরীক্ষা ও চাকরি প্রস্তুতি',
  },
  {
    id: 'gaming_chill',
    emoji: '🎮',
    labelEn: 'Gaming & Chill',
    labelBn: 'গেমিং ও চিল',
    shortEn: 'Gaming',
    shortBn: 'গেমিং',
    descEn: 'PUBG, Free Fire, Valorant, cricket, anime & memes',
    descBn: 'পাবজি, ফ্রি ফায়ার, ক্রিকেট, অ্যানিমে আর মিমস',
  },
] as const;

export interface TongSeatStyle {
  seat: TongSeatNumber;
  colorNameEn: string;
  colorNameBn: string;
  badgeTextEn: string;
  badgeTextBn: string;
  dotClass: string;
  badgeClass: string;
  bubbleAccentBorder: string;
  nameTextClass: string;
}

export const TONG_SEAT_STYLES: Record<TongSeatNumber, TongSeatStyle> = {
  1: {
    seat: 1,
    colorNameEn: 'Cyan',
    colorNameBn: 'সায়ান',
    badgeTextEn: 'Seat 1 • Cyan',
    badgeTextBn: 'সিট ১ • সায়ান',
    dotClass: 'bg-cyan-500 dark:bg-cyan-400',
    badgeClass:
      'border-cyan-500/45 bg-cyan-500/12 text-cyan-800 dark:text-cyan-300',
    bubbleAccentBorder: 'border-cyan-500/35 dark:border-cyan-500/30',
    nameTextClass: 'text-cyan-700 dark:text-cyan-300',
  },
  2: {
    seat: 2,
    colorNameEn: 'Amber',
    colorNameBn: 'অ্যাম্বার',
    badgeTextEn: 'Seat 2 • Amber',
    badgeTextBn: 'সিট ২ • অ্যাম্বার',
    dotClass: 'bg-amber-500 dark:bg-amber-400',
    badgeClass:
      'border-amber-500/45 bg-amber-500/12 text-amber-800 dark:text-amber-300',
    bubbleAccentBorder: 'border-amber-500/35 dark:border-amber-500/30',
    nameTextClass: 'text-amber-700 dark:text-amber-300',
  },
  3: {
    seat: 3,
    colorNameEn: 'Emerald',
    colorNameBn: 'এমারেল্ড',
    badgeTextEn: 'Seat 3 • Emerald',
    badgeTextBn: 'সিট ৩ • এমারেল্ড',
    dotClass: 'bg-emerald-500 dark:bg-emerald-400',
    badgeClass:
      'border-emerald-500/45 bg-emerald-500/12 text-emerald-800 dark:text-emerald-300',
    bubbleAccentBorder: 'border-emerald-500/35 dark:border-emerald-500/30',
    nameTextClass: 'text-emerald-700 dark:text-emerald-300',
  },
  4: {
    seat: 4,
    colorNameEn: 'Violet',
    colorNameBn: 'ভায়োলেট',
    badgeTextEn: 'Seat 4 • Violet',
    badgeTextBn: 'সিট ৪ • ভায়োলেট',
    dotClass: 'bg-violet-500 dark:bg-violet-400',
    badgeClass:
      'border-violet-500/45 bg-violet-500/12 text-violet-800 dark:text-violet-300',
    bubbleAccentBorder: 'border-violet-500/35 dark:border-violet-500/30',
    nameTextClass: 'text-violet-700 dark:text-violet-300',
  },
};

export function isValidTongTopic(value: unknown): value is TongTopicId {
  return (
    typeof value === 'string' &&
    TONG_TOPICS.some((topic) => topic.id === value)
  );
}

export function isValidTongSeat(value: unknown): value is TongSeatNumber {
  return value === 1 || value === 2 || value === 3 || value === 4;
}

export function getTongTopicMeta(topicId: TongTopicId): TongTopicMeta {
  return (
    TONG_TOPICS.find((item) => item.id === topicId) ?? TONG_TOPICS[0]
  );
}

export function formatShortInstituteTag(institute?: string | null): string | null {
  if (!institute || institute === ANY_INSTITUTE) return null;
  const cleaned = institute.trim();
  if (!cleaned) return null;
  return cleaned
    .replace(/\s+Polytechnic Institute$/i, ' PI')
    .replace(/\s+Institute$/i, ' Inst.')
    .slice(0, 28);
}

export interface TongSeatSnapshot {
  seat: TongSeatNumber;
  occupied: boolean;
  isYou: boolean;
  instituteShort: string | null;
  departmentShort: string | null;
  voteKickCount: number;
  youVotedKick: boolean;
}

export interface TongTableSnapshot {
  tableId: string;
  tableCode: string;
  topic: TongTopicId;
  mySeat: TongSeatNumber;
  occupancy: number;
  maxSeats: number;
  seats: TongSeatSnapshot[];
  createdAt: number;
}

export interface TongChatMessage {
  id: string;
  seat: TongSeatNumber | 0; // 0 = system notice
  isYou: boolean;
  isSystem?: boolean;
  text: string;
  timestamp: number;
  flaggedBlur?: boolean;
  instituteShort?: string | null;
  departmentShort?: string | null;
}

export interface TongTopicCountsSnapshot {
  totalActive: number;
  totalTables: number;
  byTopic: Record<TongTopicId, number>;
}

interface TongSeatMember {
  socketId: string;
  cooldownKey: string;
  seat: TongSeatNumber;
  instituteShort: string | null;
  departmentShort: string | null;
  joinedAt: number;
}

interface TongTableInternal {
  id: string;
  code: string;
  topic: TongTopicId;
  createdAt: number;
  membersBySeat: Map<TongSeatNumber, TongSeatMember>;
  votesAgainstSeat: Map<TongSeatNumber, Set<string>>;
}

const ALL_SEATS: readonly TongSeatNumber[] = [1, 2, 3, 4];

/**
 * Pure server-authoritative manager for 4-seat topic-based "টং আড্ডা (Tong Adda)" tables.
 * - Auto-assigns students into open tables (max 4 seats per table) for their chosen topic.
 * - Creates a new table when all tables for that topic are full.
 * - Deletes empty tables immediately to prevent memory leaks.
 * - Enforces democratic 2-vote kick with a 5-minute Tong Adda cooldown.
 */
export class TongAddaManager {
  private readonly tablesById = new Map<string, TongTableInternal>();
  private readonly tableIdBySocket = new Map<string, string>();
  private readonly kickCooldownByKey = new Map<string, number>();
  private readonly maxSeats: number;
  private readonly kickThreshold: number;
  private readonly kickCooldownMs: number;
  private counter = 0;

  constructor(options?: {
    maxSeats?: number;
    kickThreshold?: number;
    kickCooldownMs?: number;
  }) {
    this.maxSeats = options?.maxSeats ?? TONG_MAX_SEATS;
    this.kickThreshold = options?.kickThreshold ?? TONG_VOTE_KICK_THRESHOLD;
    this.kickCooldownMs = options?.kickCooldownMs ?? TONG_KICK_COOLDOWN_MS;
  }

  getCooldownRemainingMs(cooldownKey: string, now = Date.now()): number {
    const key = cooldownKey.trim();
    if (!key) return 0;
    const until = this.kickCooldownByKey.get(key);
    if (until === undefined) return 0;
    const remaining = until - now;
    if (remaining <= 0) {
      this.kickCooldownByKey.delete(key);
      return 0;
    }
    return remaining;
  }

  private setKickCooldown(cooldownKey: string, now: number): number {
    const key = cooldownKey.trim();
    const until = now + this.kickCooldownMs;
    if (key) {
      if (this.kickCooldownByKey.size >= 20_000) {
        const oldest = this.kickCooldownByKey.keys().next().value;
        if (oldest !== undefined) this.kickCooldownByKey.delete(oldest);
      }
      this.kickCooldownByKey.set(key, until);
    }
    return until;
  }

  private buildSnapshotForSocket(
    table: TongTableInternal,
    viewerSocketId: string,
  ): TongTableSnapshot {
    let mySeat: TongSeatNumber = 1;
    for (const member of table.membersBySeat.values()) {
      if (member.socketId === viewerSocketId) {
        mySeat = member.seat;
        break;
      }
    }

    const seats: TongSeatSnapshot[] = ALL_SEATS.map((seatNum) => {
      const member = table.membersBySeat.get(seatNum);
      const voters = table.votesAgainstSeat.get(seatNum);
      if (!member) {
        return {
          seat: seatNum,
          occupied: false,
          isYou: false,
          instituteShort: null,
          departmentShort: null,
          voteKickCount: 0,
          youVotedKick: false,
        };
      }
      return {
        seat: seatNum,
        occupied: true,
        isYou: member.socketId === viewerSocketId,
        instituteShort: member.instituteShort,
        departmentShort: member.departmentShort,
        voteKickCount: voters ? voters.size : 0,
        youVotedKick: voters ? voters.has(viewerSocketId) : false,
      };
    });

    return {
      tableId: table.id,
      tableCode: table.code,
      topic: table.topic,
      mySeat,
      occupancy: table.membersBySeat.size,
      maxSeats: this.maxSeats,
      seats,
      createdAt: table.createdAt,
    };
  }

  private createTable(topic: TongTopicId, now: number): TongTableInternal {
    this.counter += 1;
    const id = `tong_${now}_${this.counter}`;
    const code = `T-${String((this.counter % 899) + 100)}`;
    const table: TongTableInternal = {
      id,
      code,
      topic,
      createdAt: now,
      membersBySeat: new Map(),
      votesAgainstSeat: new Map(),
    };
    this.tablesById.set(id, table);
    return table;
  }

  private findFreeSeat(table: TongTableInternal): TongSeatNumber | null {
    for (const seat of ALL_SEATS) {
      if (!table.membersBySeat.has(seat)) {
        return seat;
      }
    }
    return null;
  }

  private removeMemberFromTable(
    table: TongTableInternal,
    socketId: string,
  ): { seat: TongSeatNumber; deleted: boolean } | null {
    let removedSeat: TongSeatNumber | null = null;
    for (const [seat, member] of table.membersBySeat.entries()) {
      if (member.socketId === socketId) {
        removedSeat = seat;
        table.membersBySeat.delete(seat);
        break;
      }
    }
    this.tableIdBySocket.delete(socketId);
    if (removedSeat === null) return null;

    // Clear votes targeting the departed seat AND votes cast by the departed socket
    table.votesAgainstSeat.delete(removedSeat);
    for (const voters of table.votesAgainstSeat.values()) {
      voters.delete(socketId);
    }

    if (table.membersBySeat.size === 0) {
      this.tablesById.delete(table.id);
      return { seat: removedSeat, deleted: true };
    }
    return { seat: removedSeat, deleted: false };
  }

  joinTable(params: {
    socketId: string;
    cooldownKey: string;
    topic: TongTopicId;
    institute?: string | null;
    department?: Department | null;
    excludeTableId?: string | null;
    now?: number;
  }):
    | {
        ok: true;
        tableId: string;
        topic: TongTopicId;
        mySeat: TongSeatNumber;
        memberSnapshots: Map<string, TongTableSnapshot>;
        previousTable?: {
          tableId: string;
          departedSeat: TongSeatNumber;
          remainingSnapshots: Map<string, TongTableSnapshot>;
          deleted: boolean;
        };
      }
    | {
        ok: false;
        error: string;
        cooldownRemainingMs?: number;
      } {
    const now = params.now ?? Date.now();

    const cooldownRemaining = this.getCooldownRemainingMs(
      params.cooldownKey,
      now,
    );
    if (cooldownRemaining > 0) {
      const mins = Math.ceil(cooldownRemaining / 60_000);
      return {
        ok: false,
        error: `You were vote-kicked from Tong Adda. Please wait ${mins}m before joining another table.`,
        cooldownRemainingMs: cooldownRemaining,
      };
    }

    // Leave existing table cleanly first if already seated
    const prevLeave = this.leaveTable(params.socketId);

    // Find an open table for the chosen topic (prefer fuller tables so students meet faster)
    let chosenTable: TongTableInternal | null = null;
    for (const table of this.tablesById.values()) {
      if (table.topic !== params.topic) continue;
      if (params.excludeTableId && table.id === params.excludeTableId) continue;
      if (table.membersBySeat.size >= this.maxSeats) continue;
      if (
        !chosenTable ||
        table.membersBySeat.size > chosenTable.membersBySeat.size
      ) {
        chosenTable = table;
      }
    }

    if (!chosenTable) {
      if (this.tablesById.size >= TONG_MAX_TABLES) {
        return {
          ok: false,
          error: 'All Tong Adda tables are currently full. Please retry shortly.',
        };
      }
      chosenTable = this.createTable(params.topic, now);
    }

    const freeSeat = this.findFreeSeat(chosenTable);
    if (!freeSeat) {
      chosenTable = this.createTable(params.topic, now);
    }
    const assignedSeat = freeSeat ?? 1;

    const deptShort =
      params.department && params.department !== 'Any Department'
        ? getShortDepartmentName(params.department)
        : null;

    chosenTable.membersBySeat.set(assignedSeat, {
      socketId: params.socketId,
      cooldownKey: params.cooldownKey,
      seat: assignedSeat,
      instituteShort: formatShortInstituteTag(params.institute),
      departmentShort: deptShort,
      joinedAt: now,
    });
    this.tableIdBySocket.set(params.socketId, chosenTable.id);

    const memberSnapshots = new Map<string, TongTableSnapshot>();
    for (const member of chosenTable.membersBySeat.values()) {
      memberSnapshots.set(
        member.socketId,
        this.buildSnapshotForSocket(chosenTable, member.socketId),
      );
    }

    return {
      ok: true,
      tableId: chosenTable.id,
      topic: chosenTable.topic,
      mySeat: assignedSeat,
      memberSnapshots,
      previousTable: prevLeave
        ? {
            tableId: prevLeave.tableId,
            departedSeat: prevLeave.departedSeat,
            remainingSnapshots: prevLeave.remainingSnapshots,
            deleted: prevLeave.deleted,
          }
        : undefined,
    };
  }

  leaveTable(socketId: string): {
    tableId: string;
    topic: TongTopicId;
    departedSeat: TongSeatNumber;
    remainingSnapshots: Map<string, TongTableSnapshot>;
    deleted: boolean;
  } | null {
    const tableId = this.tableIdBySocket.get(socketId);
    if (!tableId) return null;
    const table = this.tablesById.get(tableId);
    if (!table) {
      this.tableIdBySocket.delete(socketId);
      return null;
    }

    const removed = this.removeMemberFromTable(table, socketId);
    if (!removed) return null;

    const remainingSnapshots = new Map<string, TongTableSnapshot>();
    if (!removed.deleted) {
      for (const member of table.membersBySeat.values()) {
        remainingSnapshots.set(
          member.socketId,
          this.buildSnapshotForSocket(table, member.socketId),
        );
      }
    }

    return {
      tableId,
      topic: table.topic,
      departedSeat: removed.seat,
      remainingSnapshots,
      deleted: removed.deleted,
    };
  }

  castVoteKick(params: {
    voterSocketId: string;
    targetSeat: TongSeatNumber;
    now?: number;
  }):
    | {
        ok: true;
        tableId: string;
        targetSeat: TongSeatNumber;
        kicked: false;
        voteCount: number;
        votesNeeded: number;
        alreadyVoted: boolean;
        memberSnapshots: Map<string, TongTableSnapshot>;
      }
    | {
        ok: true;
        tableId: string;
        targetSeat: TongSeatNumber;
        kicked: true;
        kickedSocketId: string;
        cooldownUntil: number;
        remainingSnapshots: Map<string, TongTableSnapshot>;
        deleted: boolean;
      }
    | { ok: false; error: string } {
    const now = params.now ?? Date.now();
    const tableId = this.tableIdBySocket.get(params.voterSocketId);
    if (!tableId) {
      return { ok: false, error: 'You are not seated at a Tong Adda table.' };
    }
    const table = this.tablesById.get(tableId);
    if (!table) {
      return { ok: false, error: 'Table no longer exists.' };
    }

    const targetMember = table.membersBySeat.get(params.targetSeat);
    if (!targetMember) {
      return { ok: false, error: 'That seat is currently empty.' };
    }
    if (targetMember.socketId === params.voterSocketId) {
      return { ok: false, error: 'You cannot vote-kick your own seat.' };
    }

    let voters = table.votesAgainstSeat.get(params.targetSeat);
    if (!voters) {
      voters = new Set();
      table.votesAgainstSeat.set(params.targetSeat, voters);
    }

    const alreadyVoted = voters.has(params.voterSocketId);
    if (!alreadyVoted) {
      voters.add(params.voterSocketId);
    }

    if (voters.size >= this.kickThreshold) {
      const kickedSocketId = targetMember.socketId;
      const cooldownUntil = this.setKickCooldown(targetMember.cooldownKey, now);
      const removed = this.removeMemberFromTable(table, kickedSocketId);
      const remainingSnapshots = new Map<string, TongTableSnapshot>();
      if (removed && !removed.deleted) {
        for (const member of table.membersBySeat.values()) {
          remainingSnapshots.set(
            member.socketId,
            this.buildSnapshotForSocket(table, member.socketId),
          );
        }
      }
      return {
        ok: true,
        tableId,
        targetSeat: params.targetSeat,
        kicked: true,
        kickedSocketId,
        cooldownUntil,
        remainingSnapshots,
        deleted: removed ? removed.deleted : true,
      };
    }

    const memberSnapshots = new Map<string, TongTableSnapshot>();
    for (const member of table.membersBySeat.values()) {
      memberSnapshots.set(
        member.socketId,
        this.buildSnapshotForSocket(table, member.socketId),
      );
    }

    return {
      ok: true,
      tableId,
      targetSeat: params.targetSeat,
      kicked: false,
      voteCount: voters.size,
      votesNeeded: this.kickThreshold,
      alreadyVoted,
      memberSnapshots,
    };
  }

  getMemberContext(socketId: string): {
    tableId: string;
    topic: TongTopicId;
    seat: TongSeatNumber;
    instituteShort: string | null;
    departmentShort: string | null;
    recipientSocketIds: string[];
  } | null {
    const tableId = this.tableIdBySocket.get(socketId);
    if (!tableId) return null;
    const table = this.tablesById.get(tableId);
    if (!table) return null;
    let sender: TongSeatMember | null = null;
    const recipients: string[] = [];
    for (const member of table.membersBySeat.values()) {
      recipients.push(member.socketId);
      if (member.socketId === socketId) {
        sender = member;
      }
    }
    if (!sender) return null;
    return {
      tableId: table.id,
      topic: table.topic,
      seat: sender.seat,
      instituteShort: sender.instituteShort,
      departmentShort: sender.departmentShort,
      recipientSocketIds: recipients,
    };
  }

  getTopicCounts(): TongTopicCountsSnapshot {
    const byTopic: Record<TongTopicId, number> = {
      general: 0,
      cst_coding: 0,
      lab_core: 0,
      duet_career: 0,
      gaming_chill: 0,
    };
    let totalActive = 0;
    for (const table of this.tablesById.values()) {
      const count = table.membersBySeat.size;
      if (count > 0) {
        byTopic[table.topic] += count;
        totalActive += count;
      }
    }
    return {
      totalActive,
      totalTables: this.tablesById.size,
      byTopic,
    };
  }

  prune(isConnected: (socketId: string) => boolean, now = Date.now()): number {
    let removedCount = 0;
    for (const sockId of Array.from(this.tableIdBySocket.keys())) {
      if (!isConnected(sockId)) {
        if (this.leaveTable(sockId)) {
          removedCount += 1;
        }
      }
    }
    for (const [key, until] of this.kickCooldownByKey.entries()) {
      if (now >= until) {
        this.kickCooldownByKey.delete(key);
      }
    }
    return removedCount;
  }

  activeTableCount(): number {
    return this.tablesById.size;
  }

  activeMemberCount(): number {
    return this.tableIdBySocket.size;
  }
}

export type TongMessageGroupPosition = 'single' | 'first' | 'middle' | 'last';

/**
 * Telegram-style message grouping for 4-seat Tong Adda rooms.
 * Groups consecutive messages from the same seat within 3 minutes.
 */
export function computeTongMessageGroupPosition(
  messages: readonly TongChatMessage[],
  index: number,
  windowMs = 3 * 60 * 1000,
): TongMessageGroupPosition {
  const curr = messages[index];
  if (!curr || curr.isSystem || curr.seat === 0) return 'single';

  const prev = index > 0 ? messages[index - 1] : null;
  const next = index < messages.length - 1 ? messages[index + 1] : null;

  const samePrev =
    Boolean(prev) &&
    !prev!.isSystem &&
    prev!.seat === curr.seat &&
    prev!.isYou === curr.isYou &&
    Math.abs(curr.timestamp - prev!.timestamp) <= windowMs;

  const sameNext =
    Boolean(next) &&
    !next!.isSystem &&
    next!.seat === curr.seat &&
    next!.isYou === curr.isYou &&
    Math.abs(next!.timestamp - curr.timestamp) <= windowMs;

  if (samePrev && sameNext) return 'middle';
  if (samePrev) return 'last';
  if (sameNext) return 'first';
  return 'single';
}
