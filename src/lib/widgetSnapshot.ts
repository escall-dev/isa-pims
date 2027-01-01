import { getTodayIsoDate } from './dateUtils';

export const WIDGET_SNAPSHOT_STORAGE_KEY = 'isa_pims_widget_snapshot';
export const WIDGET_SNAPSHOT_MAX_BYTES = 10 * 1024; // 10 KB ceiling
export const WIDGET_MAX_UPCOMING_BLOCKS = 5;

export interface WidgetScheduleBlockItem {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  projectCode: string | null;
}

export interface WidgetSnapshot {
  version: 1;
  updatedAt: string;
  todayDate: string;
  upcomingBlocks: WidgetScheduleBlockItem[];
  overdueRoutingCount: number;
  pendingMilestoneCount: number;
}

export interface WidgetSnapshotSourceBlock {
  id: string;
  title: string;
  start_time: string;
  end_time: string;
  project_code?: string | null;
  // Sensitive fields that might exist on wider objects must never leak into the snapshot.
  remarks?: string | null;
  subject?: string | null;
  raw_note?: string | null;
  formal_output?: string | null;
}

export interface WidgetSnapshotInput {
  todayDate?: string;
  nowIso?: string;
  blocks: readonly WidgetSnapshotSourceBlock[];
  overdueRoutingCount: number;
  pendingMilestoneCount: number;
}

function utf8ByteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

function sanitizeShortText(value: string, maxLen: number): string {
  const trimmed = value.trim();
  if (trimmed.length <= maxLen) {
    return trimmed;
  }
  return `${trimmed.slice(0, Math.max(1, maxLen - 1))}…`;
}

/**
 * Builds a strict, privacy-safe widget snapshot under 10 KB with zero sensitive memo/log text.
 * Shared contract for Phase 04A PWA widgets and Phase 06 Capacitor Android homescreen widgets.
 */
export function buildWidgetSnapshot(input: WidgetSnapshotInput): WidgetSnapshot {
  const nowIso = input.nowIso ?? new Date().toISOString();
  const nowMs = new Date(nowIso).getTime();
  const todayDate = input.todayDate ?? getTodayIsoDate(new Date(nowIso));

  const upcomingBlocks: WidgetScheduleBlockItem[] = input.blocks
    .filter((block) => new Date(block.end_time).getTime() >= nowMs)
    .sort(
      (a, b) =>
        new Date(a.start_time).getTime() - new Date(b.start_time).getTime(),
    )
    .slice(0, WIDGET_MAX_UPCOMING_BLOCKS)
    .map((block) => ({
      id: block.id,
      title: sanitizeShortText(block.title, 80),
      startTime: block.start_time,
      endTime: block.end_time,
      projectCode: block.project_code
        ? sanitizeShortText(block.project_code, 24)
        : null,
    }));

  return {
    version: 1,
    updatedAt: nowIso,
    todayDate,
    upcomingBlocks,
    overdueRoutingCount: Math.max(0, Math.trunc(input.overdueRoutingCount)),
    pendingMilestoneCount: Math.max(0, Math.trunc(input.pendingMilestoneCount)),
  };
}

/**
 * Serializes the snapshot and guarantees output size stays strictly under 10 KB.
 */
export function serializeWidgetSnapshot(input: WidgetSnapshotInput): string {
  const snapshot = buildWidgetSnapshot(input);
  let serialized = JSON.stringify(snapshot);

  while (
    utf8ByteLength(serialized) >= WIDGET_SNAPSHOT_MAX_BYTES &&
    snapshot.upcomingBlocks.length > 0
  ) {
    snapshot.upcomingBlocks.pop();
    serialized = JSON.stringify(snapshot);
  }

  return serialized;
}

export function saveWidgetSnapshot(input: WidgetSnapshotInput): WidgetSnapshot {
  const snapshot = buildWidgetSnapshot(input);
  const serialized = serializeWidgetSnapshot(input);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(WIDGET_SNAPSHOT_STORAGE_KEY, serialized);
    } catch {
      // Ignore storage quota / private mode failures cleanly.
    }
  }
  return snapshot;
}

export function readWidgetSnapshot(): WidgetSnapshot | null {
  if (typeof window === 'undefined' || !window.localStorage) {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(WIDGET_SNAPSHOT_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<WidgetSnapshot>;
    if (
      parsed.version !== 1 ||
      typeof parsed.todayDate !== 'string' ||
      !Array.isArray(parsed.upcomingBlocks)
    ) {
      return null;
    }
    return parsed as WidgetSnapshot;
  } catch {
    return null;
  }
}
