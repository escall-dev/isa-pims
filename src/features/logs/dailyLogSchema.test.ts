import { describe, expect, it } from 'vitest';
import { deriveCutoffPeriod, validateDailyLogForm } from './dailyLogSchema';

describe('deriveCutoffPeriod boundary dates', () => {
  it('maps days 1 and 15 to first_half', () => {
    expect(deriveCutoffPeriod('2027-01-01')).toBe('first_half');
    expect(deriveCutoffPeriod('2027-01-15')).toBe('first_half');
  });

  it('maps days 16, 28, 30, and 31 to second_half', () => {
    expect(deriveCutoffPeriod('2027-01-16')).toBe('second_half');
    expect(deriveCutoffPeriod('2027-02-28')).toBe('second_half');
    expect(deriveCutoffPeriod('2027-04-30')).toBe('second_half');
    expect(deriveCutoffPeriod('2027-01-31')).toBe('second_half');
  });
});

describe('validateDailyLogForm', () => {
  const validProjectId = '11111111-1111-4111-8111-111111111111';
  const validIpcrId = '22222222-2222-4222-8222-222222222222';

  it('validates and derives cutoff_period automatically', () => {
    const result = validateDailyLogForm({
      log_date: '2027-01-16',
      project_id: validProjectId,
      ipcr_target_id: validIpcrId,
      raw_note: '  Deployed OPDS RLS migration and verified logs  ',
      formal_output: '',
    });

    expect(result).toEqual({
      success: true,
      data: {
        log_date: '2027-01-16',
        project_id: validProjectId,
        ipcr_target_id: validIpcrId,
        raw_note: 'Deployed OPDS RLS migration and verified logs',
        formal_output: null,
        cutoff_period: 'second_half',
      },
    });
  });

  it('rejects blank raw_note, invalid calendar dates, and malformed UUIDs', () => {
    const result = validateDailyLogForm({
      log_date: '2027-02-30',
      project_id: 'bad-id',
      ipcr_target_id: '',
      raw_note: '   ',
      formal_output: '',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.log_date).toBe('Enter a valid calendar date.');
      expect(result.errors.project_id).toBe('Select a valid item.');
      expect(result.errors.raw_note).toBe('Accomplishment note is required.');
    }
  });
});
