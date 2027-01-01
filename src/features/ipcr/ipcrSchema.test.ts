import { describe, expect, it } from 'vitest';
import {
  calculateOverallIpcrCompletionPct,
  calculateTargetCompletionPct,
  validateIpcrForm,
} from './ipcrSchema';

describe('validateIpcrForm', () => {
  it('parses valid non-negative integers and trims text fields', () => {
    const result = validateIpcrForm({
      semester_label: '  1st Semester 2027  ',
      mfo_category: '  Core Functions  ',
      target_description: '  Systems maintained with 99% uptime  ',
      target_count: '12',
      current_count: '6',
    });

    expect(result).toEqual({
      success: true,
      data: {
        semester_label: '1st Semester 2027',
        mfo_category: 'Core Functions',
        target_description: 'Systems maintained with 99% uptime',
        target_count: 12,
        current_count: 6,
      },
    });
  });

  it('rejects negative numbers, decimals, and blank fields', () => {
    const result = validateIpcrForm({
      semester_label: '',
      mfo_category: ' ',
      target_description: '',
      target_count: '-5',
      current_count: '2.5',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.semester_label).toBe('Semester label is required.');
      expect(result.errors.mfo_category).toBe('MFO category is required.');
      expect(result.errors.target_description).toBe(
        'Target description is required.',
      );
      expect(result.errors.target_count).toBe(
        'Enter a non-negative whole number.',
      );
      expect(result.errors.current_count).toBe(
        'Enter a non-negative whole number.',
      );
    }
  });
});

describe('IPCR completion math', () => {
  it('handles zero target_count safely without NaN or Infinity', () => {
    expect(calculateTargetCompletionPct(5, 0)).toBe(0);
    expect(calculateTargetCompletionPct(0, 0)).toBe(0);
    expect(calculateOverallIpcrCompletionPct([])).toBe(0);
    expect(
      calculateOverallIpcrCompletionPct([{ current_count: 4, target_count: 0 }]),
    ).toBe(0);
  });

  it('returns uncapped percentage for individual targets exceeding target_count', () => {
    expect(calculateTargetCompletionPct(12, 10)).toBe(120);
    expect(calculateTargetCompletionPct(3, 8)).toBe(37.5);
  });

  it('caps per-target contribution in weighted overall IPCR completion rate', () => {
    const rate = calculateOverallIpcrCompletionPct([
      { current_count: 15, target_count: 10 }, // capped at 10/10
      { current_count: 0, target_count: 10 }, // 0/10
    ]);
    expect(rate).toBe(50);
  });
});
