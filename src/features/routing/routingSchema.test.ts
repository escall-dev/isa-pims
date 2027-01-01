import { describe, expect, it } from 'vitest';
import { validateRoutingForm } from './routingSchema';

describe('validateRoutingForm', () => {
  it('accepts valid document routing payload and trims fields', () => {
    const result = validateRoutingForm({
      control_number: '  OPDS-2027-0012  ',
      subject: '  Memorandum on Server Migration  ',
      document_type: 'memo',
      date_received: '2027-01-10',
      due_date: '2027-01-15',
      pending_signatory: '  Director OPDS  ',
      status: 'for_signature',
      remarks: '',
    });

    expect(result).toEqual({
      success: true,
      data: {
        control_number: 'OPDS-2027-0012',
        subject: 'Memorandum on Server Migration',
        document_type: 'memo',
        date_received: '2027-01-10',
        due_date: '2027-01-15',
        pending_signatory: 'Director OPDS',
        status: 'for_signature',
        remarks: null,
      },
    });
  });

  it('rejects missing control_number, subject, and invalid date_received', () => {
    const result = validateRoutingForm({
      control_number: ' ',
      subject: '',
      document_type: 'letter',
      date_received: 'not-a-date',
      due_date: '2027-99',
      pending_signatory: '',
      status: 'received',
      remarks: '',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.control_number).toBe('Control number is required.');
      expect(result.errors.subject).toBe('Subject is required.');
      expect(result.errors.date_received).toBe(
        'Enter a valid date (YYYY-MM-DD).',
      );
      expect(result.errors.due_date).toBe('Use YYYY-MM-DD date format.');
    }
  });
});
