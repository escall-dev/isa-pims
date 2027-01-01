import { describe, expect, it } from 'vitest';
import { validateProjectForm } from './projectSchema';

describe('validateProjectForm', () => {
  it('accepts valid project payload and normalizes empty dates to null', () => {
    const result = validateProjectForm({
      title: '  OPDS Document Portal  ',
      system_code: '  OPDS-DP  ',
      status: 'active',
      priority: 'high',
      start_date: '',
      target_end_date: '',
    });

    expect(result).toEqual({
      success: true,
      data: {
        title: 'OPDS Document Portal',
        system_code: 'OPDS-DP',
        status: 'active',
        priority: 'high',
        start_date: null,
        target_end_date: null,
      },
    });
  });

  it('rejects target_end_date earlier than start_date', () => {
    const result = validateProjectForm({
      title: 'IPCR Tracker',
      system_code: 'IPCR-01',
      status: 'planned',
      priority: 'medium',
      start_date: '2027-03-10',
      target_end_date: '2027-03-01',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.target_end_date).toBe(
        'Target end date must be on or after the start date.',
      );
    }
  });

  it('accepts target_end_date equal to start_date', () => {
    const result = validateProjectForm({
      title: 'Same-Day Cutover',
      system_code: 'CUT-01',
      status: 'active',
      priority: 'critical',
      start_date: '2027-03-10',
      target_end_date: '2027-03-10',
    });

    expect(result.success).toBe(true);
  });

  it('rejects blank title and system_code', () => {
    const result = validateProjectForm({
      title: '   ',
      system_code: '',
      status: 'planned',
      priority: 'low',
      start_date: '',
      target_end_date: '',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.title).toBe('Project title is required.');
      expect(result.errors.system_code).toBe('System code is required.');
    }
  });
});
