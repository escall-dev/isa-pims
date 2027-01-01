import { describe, expect, it } from 'vitest';
import { mapGoogleCalendarEvents } from './googleEventMapper';

describe('mapGoogleCalendarEvents', () => {
  const userId = 'user-abc';
  const syncedAt = '2027-01-15T08:00:00.000Z';

  it('maps timed events, all-day events, and cancelled events accurately', () => {
    const result = mapGoogleCalendarEvents(
      [
        {
          id: 'evt-1',
          status: 'confirmed',
          summary: '  OPDS Weekly Sync  ',
          start: { dateTime: '2027-01-15T09:00:00+08:00' },
          end: { dateTime: '2027-01-15T10:00:00+08:00' },
        },
        {
          id: 'evt-allday',
          status: 'confirmed',
          summary: '',
          start: { date: '2027-01-16' },
          end: { date: '2027-01-16' },
        },
        {
          id: 'evt-cancelled',
          status: 'cancelled',
        },
        {
          id: 'evt-invalid',
          status: 'confirmed',
          summary: 'Broken',
          start: { dateTime: '2027-01-15T11:00:00Z' },
          end: { dateTime: '2027-01-15T10:00:00Z' },
        },
      ],
      userId,
      syncedAt,
    );

    expect(result.cancelledIds).toEqual(['evt-cancelled']);
    expect(result.upserts).toHaveLength(2);
    expect(result.upserts[0]).toEqual({
      user_id: userId,
      external_event_id: 'evt-1',
      title: 'OPDS Weekly Sync',
      start_time: '2027-01-15T01:00:00.000Z',
      end_time: '2027-01-15T02:00:00.000Z',
      source_type: 'google_calendar',
      project_id: null,
      synced_at: syncedAt,
    });
    expect(result.upserts[1]?.title).toBe('(Untitled Event)');
    expect(result.upserts[1]?.external_event_id).toBe('evt-allday');
  });
});
