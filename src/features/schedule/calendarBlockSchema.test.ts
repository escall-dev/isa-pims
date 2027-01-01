import { describe, expect, it } from 'vitest';
import { validateCalendarBlockForm } from './calendarBlockSchema';

describe('validateCalendarBlockForm', () => {
  it('accepts valid standalone schedule block with end_time after start_time', () => {
    const result = validateCalendarBlockForm({
      title: '  OPDS Systems Review  ',
      date: '2027-01-15',
      start_time_local: '09:00',
      end_time_local: '10:30',
      project_id: '',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.title).toBe('OPDS Systems Review');
      expect(result.data.project_id).toBeNull();
      expect(new Date(result.data.end_time).getTime()).toBeGreaterThan(
        new Date(result.data.start_time).getTime(),
      );
    }
  });

  it('rejects end_time equal to or before start_time', () => {
    const equal = validateCalendarBlockForm({
      title: 'Zero Length',
      date: '2027-01-15',
      start_time_local: '13:00',
      end_time_local: '13:00',
      project_id: '',
    });
    expect(equal.success).toBe(false);
    if (!equal.success) {
      expect(equal.errors.end_time_local).toBe(
        'End time must be after start time.',
      );
    }

    const reversed = validateCalendarBlockForm({
      title: 'Reversed',
      date: '2027-01-15',
      start_time_local: '16:00',
      end_time_local: '14:30',
      project_id: '',
    });
    expect(reversed.success).toBe(false);
    if (!reversed.success) {
      expect(reversed.errors.end_time_local).toBe(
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
      project_id: 'invalid-uuid',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.title).toBe('Schedule title is required.');
      expect(result.errors.project_id).toBe('Select a valid project.');
    }
  });
});
