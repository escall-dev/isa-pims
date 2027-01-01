import { addDaysToIsoDate } from '../../lib/dateUtils';

export interface MonthGridCell {
  isoDate: string;
  dayNumber: number;
  inCurrentMonth: boolean;
}

export interface WeekDayItem {
  isoDate: string;
  weekdayShort: string;
  dayNumber: number;
}

export interface TimeBlockInterval {
  id: string;
  start_time: string;
  end_time: string;
}

const WEEKDAY_LABELS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const;

export function toLocalIsoDate(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function toLocalTimeHHMM(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function formatLocalTimeLabel(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

/**
 * Generates a 7-column Sun-to-Sat month grid (35 or 42 cells) for a given year and 0-based monthIndex.
 */
export function buildMonthGrid(year: number, monthIndex: number): MonthGridCell[] {
  const firstOfMonth = new Date(Date.UTC(year, monthIndex, 1));
  const startWeekday = firstOfMonth.getUTCDay(); // 0 = Sun .. 6 = Sat
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const totalCells = startWeekday + daysInMonth > 35 ? 42 : 35;

  const firstIso = `${year}-${String(monthIndex + 1).padStart(2, '0')}-01`;
  const gridStartIso = addDaysToIsoDate(firstIso, -startWeekday);

  const cells: MonthGridCell[] = [];
  for (let i = 0; i < totalCells; i += 1) {
    const isoDate = addDaysToIsoDate(gridStartIso, i);
    const parts = isoDate.split('-').map(Number);
    const cellMonth = (parts[1] ?? 1) - 1;
    const dayNumber = parts[2] ?? 1;
    cells.push({
      isoDate,
      dayNumber,
      inCurrentMonth: cellMonth === monthIndex,
    });
  }
  return cells;
}

/**
 * Builds the 7-day Sun-to-Sat week strip containing anchorIsoDate.
 */
export function buildWeekStrip(anchorIsoDate: string): WeekDayItem[] {
  const parts = anchorIsoDate.split('-').map(Number);
  const year = parts[0] ?? 1970;
  const month = (parts[1] ?? 1) - 1;
  const day = parts[2] ?? 1;
  const anchor = new Date(Date.UTC(year, month, day));
  const sundayIso = addDaysToIsoDate(anchorIsoDate, -anchor.getUTCDay());

  const strip: WeekDayItem[] = [];
  for (let i = 0; i < 7; i += 1) {
    const isoDate = addDaysToIsoDate(sundayIso, i);
    const dayParts = isoDate.split('-').map(Number);
    strip.push({
      isoDate,
      weekdayShort: WEEKDAY_LABELS[i] ?? 'DAY',
      dayNumber: dayParts[2] ?? 1,
    });
  }
  return strip;
}

/**
 * Detects overlapping time blocks and returns the set of conflicting block IDs.
 * Back-to-back blocks (a.end_time === b.start_time) are NOT conflicts.
 */
export function detectAgendaConflicts(
  blocks: readonly TimeBlockInterval[],
): Set<string> {
  const conflicts = new Set<string>();
  const parsed = blocks
    .map((block) => ({
      id: block.id,
      start: new Date(block.start_time).getTime(),
      end: new Date(block.end_time).getTime(),
    }))
    .filter((item) => !Number.isNaN(item.start) && !Number.isNaN(item.end))
    .sort((a, b) => a.start - b.start);

  for (let i = 0; i < parsed.length; i += 1) {
    const current = parsed[i];
    if (!current) {
      continue;
    }
    for (let j = i + 1; j < parsed.length; j += 1) {
      const next = parsed[j];
      if (!next) {
        continue;
      }
      if (next.start < current.end) {
        conflicts.add(current.id);
        conflicts.add(next.id);
      } else {
        break;
      }
    }
  }

  return conflicts;
}

/**
 * Groups calendar blocks by local ISO date across a rolling 14-day window [startIsoDate .. startIsoDate + 13].
 */
export function groupBlocksBy14DayWindow<T extends TimeBlockInterval>(
  blocks: readonly T[],
  startIsoDate: string,
): Map<string, T[]> {
  const endIsoDate = addDaysToIsoDate(startIsoDate, 13);
  const grouped = new Map<string, T[]>();

  for (let i = 0; i < 14; i += 1) {
    grouped.set(addDaysToIsoDate(startIsoDate, i), []);
  }

  for (const block of blocks) {
    const dayKey = toLocalIsoDate(block.start_time);
    if (dayKey >= startIsoDate && dayKey <= endIsoDate) {
      const list = grouped.get(dayKey);
      if (list) {
        list.push(block);
      }
    }
  }

  for (const list of grouped.values()) {
    list.sort(
      (a, b) =>
        new Date(a.start_time).getTime() - new Date(b.start_time).getTime(),
    );
  }

  return grouped;
}

export const TIMELINE_START_HOUR = 6; // 6 AM
export const TIMELINE_END_HOUR = 22; // 10 PM
export const TIMELINE_HOUR_HEIGHT_PX = 56;

export interface TimelineGeometry {
  topPx: number;
  heightPx: number;
}

/**
 * Computes vertical pixel placement on the 6 AM - 10 PM hourly timeline.
 */
export function computeTimelineGeometry(
  startIso: string,
  endIso: string,
): TimelineGeometry {
  const start = new Date(startIso);
  const end = new Date(endIso);
  const startMinutes = start.getHours() * 60 + start.getMinutes();
  const endMinutes = end.getHours() * 60 + end.getMinutes();

  const minBound = TIMELINE_START_HOUR * 60;
  const maxBound = TIMELINE_END_HOUR * 60;

  const clampedStart = Math.max(minBound, Math.min(maxBound - 15, startMinutes));
  const clampedEnd = Math.max(clampedStart + 30, Math.min(maxBound, endMinutes));

  const topPx = ((clampedStart - minBound) / 60) * TIMELINE_HOUR_HEIGHT_PX;
  const heightPx = ((clampedEnd - clampedStart) / 60) * TIMELINE_HOUR_HEIGHT_PX;

  return { topPx, heightPx };
}
