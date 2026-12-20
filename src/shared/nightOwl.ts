import { BANGLADESH_UTC_OFFSET_MS } from './dailyPoll.ts';

export const NIGHT_OWL_START_HOUR_BST = 22; // 10:00 PM BST
export const NIGHT_OWL_END_HOUR_BST = 3; // 03:00 AM BST (exclusive: 22:00 - 02:59)

/**
 * Returns the 24-hour clock hour (0..23) in Bangladesh Standard Time (UTC+6),
 * completely independent of the user's or server's local timezone.
 */
export function getBangladeshHour(nowMs = Date.now()): number {
  return new Date(nowMs + BANGLADESH_UTC_OFFSET_MS).getUTCHours();
}

/**
 * Returns true between 10:00 PM (22:00) and 2:59 AM (02:59) Bangladesh Time (UTC+6).
 */
export function isNightOwlWindow(nowMs = Date.now()): boolean {
  const hour = getBangladeshHour(nowMs);
  return hour >= NIGHT_OWL_START_HOUR_BST || hour < NIGHT_OWL_END_HOUR_BST;
}

/**
 * Formats a concise Bangladesh Standard Time label (e.g., "11:45 PM BST").
 */
export function formatBangladeshClock(nowMs = Date.now()): string {
  const bstDate = new Date(nowMs + BANGLADESH_UTC_OFFSET_MS);
  const hour24 = bstDate.getUTCHours();
  const minute = bstDate.getUTCMinutes();
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const paddedMin = String(minute).padStart(2, '0');
  return `${hour12}:${paddedMin} ${period} BST`;
}
