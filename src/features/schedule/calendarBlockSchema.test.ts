import { describe, expect, it } from 'vitest';
import { validateCalendarBlockForm } from './calendarBlockSchema';

describe('validateCalendarBlockForm', () => {
  it('accepts valid manual focus block when end_time is after start_time', () => {
    const result = validateCalendarBlockForm({
      title: '  OPDS Architecture Review  ',
      date: '2027-01-15',
      start_time_local: '09:00',
      end_time_local: '10:30',
      project_id: '',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.title).toBe('OPDS Architecture Review');
      expect(result.data.project_id).toBeNull();
      expect(new Date(result.data.end_time).getTime()).toBeGreaterThan(
        new Date(result.data.start_time).getTime(),
      );
    }
  });

  it('rejects end_time equal to or before start_time', () => {
    const equalResult = validateCalendarBlockForm({
      title: 'Invalid Zero Length',
      date: '2027-01-15',
      start_time_local: '14:00',
      end_time_local: '14:00',
      project_id: '',
    });

    expect(equalResult.success).toBe(false);
    if (!equalResult.success) {
      expect(equalResult.errors.end_time_local).toBe(
        'End time must be after start time.',
      );
    }

    const reversedResult = validateCalendarBlockForm({
      title: 'Reversed Times',
      date: '2027-01-15',
      start_time_local: '15:30',
      end_time_local: '14:00',
      project_id: '',
    });

    expect(reversedResult.success).toBe(false);
    if (!reversedResult.success) {
      expect(reversedResult.errors.end_time_local).toBe(
        'End time must be after start time.',
      );
    }
  });

  it('rejects blank title and invalid project UUID', () => {
    const result = validateCalendarBlockForm({
      title: '   ',
      date: '2027-01-15',
      start_time_local: '08:00',
      end_time_local: '09:00',
      project_id: 'not-a-uuid',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.title).toBe('Block title is required.');
      expect(result.errors.project_id).toBe('Select a valid project.');
    }
  });
});
