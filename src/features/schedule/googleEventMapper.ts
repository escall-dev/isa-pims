import type { CalendarBlockInsert } from '../../types/database';

export interface ExternalGoogleDateTime {
  dateTime?: string;
  date?: string;
}

export interface ExternalGoogleEvent {
  id?: string;
  status?: string;
  summary?: string;
  start?: ExternalGoogleDateTime;
  end?: ExternalGoogleDateTime;
}

export interface MappedGoogleEventsResult {
  upserts: CalendarBlockInsert[];
  cancelledIds: string[];
}

function parseGoogleDateBoundary(
  value: ExternalGoogleDateTime | undefined,
  isEnd: boolean,
): string | null {
  if (!value) {
    return null;
  }
  if (value.dateTime) {
    const parsed = new Date(value.dateTime);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
  }
  if (value.date) {
    const suffix = isEnd ? 'T23:59:59.000Z' : 'T00:00:00.000Z';
    const parsed = new Date(`${value.date}${suffix}`);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
  }
  return null;
}

/**
 * Converts external Google Calendar event payloads into typed calendar_blocks rows.
 */
export function mapGoogleCalendarEvents(
  items: readonly ExternalGoogleEvent[],
  userId: string,
  syncedAtIso: string,
): MappedGoogleEventsResult {
  const upserts: CalendarBlockInsert[] = [];
  const cancelledIds: string[] = [];

  for (const item of items) {
    const externalId = item.id?.trim();
    if (!externalId) {
      continue;
    }

    if (item.status === 'cancelled') {
      cancelledIds.push(externalId);
      continue;
    }

    const startTime = parseGoogleDateBoundary(item.start, false);
    const endTime = parseGoogleDateBoundary(item.end, true);
    if (!startTime || !endTime || endTime <= startTime) {
      continue;
    }

    upserts.push({
      user_id: userId,
      external_event_id: externalId,
      title: (item.summary ?? '').trim() || '(Untitled Event)',
      start_time: startTime,
      end_time: endTime,
      source_type: 'google_calendar',
      project_id: null,
      synced_at: syncedAtIso,
    });
  }

  return { upserts, cancelledIds };
}
