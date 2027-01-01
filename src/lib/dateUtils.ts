import type {
  DocumentRoutingStatus,
  MilestoneStatus,
} from '../types/database';

/**
 * Returns local calendar date in YYYY-MM-DD format for deterministic date comparisons.
 */
export function getTodayIsoDate(referenceDate: Date = new Date()): string {
  const year = referenceDate.getFullYear();
  const month = String(referenceDate.getMonth() + 1).padStart(2, '0');
  const day = String(referenceDate.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Adds a number of days to a YYYY-MM-DD date string and returns YYYY-MM-DD.
 */
export function addDaysToIsoDate(isoDate: string, days: number): string {
  const parts = isoDate.split('-').map(Number);
  const year = parts[0] ?? 1970;
  const month = parts[1] ?? 1;
  const day = parts[2] ?? 1;
  const date = new Date(Date.UTC(year, month - 1, day + days));
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns true when targetDate is on or after startDate (ISO YYYY-MM-DD strings).
 */
export function isDateOnOrAfter(
  targetDate: string,
  startDate: string,
): boolean {
  return targetDate >= startDate;
}

/**
 * A milestone is overdue if it has a due_date strictly before today and is not completed.
 */
export function isMilestoneOverdue(
  dueDate: string | null,
  status: MilestoneStatus,
  todayIso: string = getTodayIsoDate(),
): boolean {
  if (!dueDate || status === 'completed') {
    return false;
  }
  return dueDate < todayIso;
}

/**
 * A milestone is upcoming if it is not completed and due between today and today + windowDays (inclusive).
 */
export function isMilestoneUpcoming(
  dueDate: string | null,
  status: MilestoneStatus,
  windowDays: number = 14,
  todayIso: string = getTodayIsoDate(),
): boolean {
  if (!dueDate || status === 'completed') {
    return false;
  }
  const windowEnd = addDaysToIsoDate(todayIso, windowDays);
  return dueDate >= todayIso && dueDate <= windowEnd;
}

/**
 * A routing document is overdue if due_date is strictly before today while status is neither released nor archived.
 */
export function isDocumentOverdue(
  dueDate: string | null,
  status: DocumentRoutingStatus,
  todayIso: string = getTodayIsoDate(),
): boolean {
  if (!dueDate || status === 'released' || status === 'archived') {
    return false;
  }
  return dueDate < todayIso;
}

/**
 * Formats YYYY-MM-DD into a concise human-readable date label (e.g., "Jan 15, 2027").
 */
export function formatIsoDate(isoDate: string | null): string {
  if (!isoDate) {
    return 'No date';
  }
  const parts = isoDate.split('-').map(Number);
  const year = parts[0];
  const month = parts[1];
  const day = parts[2];
  if (!year || !month || !day) {
    return isoDate;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}
