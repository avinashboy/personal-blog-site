// Dates come from the API in UTC (ISO strings) and are shown in the reader's own time zone.

/** "Dec 10" in the given (default: the browser's) time zone. */
export function shortDate(iso: string, timeZone?: string): string {
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZone }).format(new Date(iso));
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** "just now", "5 min ago", "3 h ago", then the date. */
export function timeAgo(iso: string, now: number = Date.now(), timeZone?: string): string {
  const age = now - new Date(iso).getTime();
  if (age < MINUTE) return 'just now';
  if (age < HOUR) return `${Math.floor(age / MINUTE)} min ago`;
  if (age < 24 * HOUR) return `${Math.floor(age / HOUR)} h ago`;
  return shortDate(iso, timeZone);
}

/** "December 3, 2026" in the given (default: the browser's) time zone. */
export function longDate(iso: string, timeZone?: string): string {
  return new Intl.DateTimeFormat('en', { year: 'numeric', month: 'long', day: 'numeric', timeZone }).format(new Date(iso));
}

const DAY = 24 * HOUR;

/** Whole days until a post deleted at `deletedIso` is removed for good `keepDays` later: 30 on the day it is deleted, never below 0. */
export function daysLeft(deletedIso: string, keepDays: number, now: number = Date.now()): number {
  return Math.max(0, Math.ceil((new Date(deletedIso).getTime() + keepDays * DAY - now) / DAY));
}

/** "Dec 10, 2026" in the given (default: the browser's) time zone: staff lists, where rows span years. */
export function dateWithYear(iso: string, timeZone?: string): string {
  return new Intl.DateTimeFormat('en', { year: 'numeric', month: 'short', day: 'numeric', timeZone }).format(new Date(iso));
}
