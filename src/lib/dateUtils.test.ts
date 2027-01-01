import { describe, expect, it } from 'vitest';
import {
  addDaysToIsoDate,
  isDateOnOrAfter,
  isDocumentOverdue,
  isMilestoneOverdue,
  isMilestoneUpcoming,
} from './dateUtils';

describe('dateUtils', () => {
  const today = '2027-01-15';

  it('adds days accurately across month boundaries', () => {
    expect(addDaysToIsoDate('2027-01-25', 10)).toBe('2027-02-04');
  });

  it('compares ISO dates correctly', () => {
    expect(isDateOnOrAfter('2027-01-15', '2027-01-15')).toBe(true);
    expect(isDateOnOrAfter('2027-01-16', '2027-01-15')).toBe(true);
    expect(isDateOnOrAfter('2027-01-14', '2027-01-15')).toBe(false);
  });

  describe('isMilestoneOverdue', () => {
    it('flags incomplete milestones with due_date before today', () => {
      expect(isMilestoneOverdue('2027-01-14', 'pending', today)).toBe(true);
      expect(isMilestoneOverdue('2027-01-10', 'in_progress', today)).toBe(true);
      expect(isMilestoneOverdue('2027-01-01', 'blocked', today)).toBe(true);
    });

    it('does not flag completed, today, future, or undated milestones', () => {
      expect(isMilestoneOverdue('2027-01-01', 'completed', today)).toBe(false);
      expect(isMilestoneOverdue('2027-01-15', 'pending', today)).toBe(false);
      expect(isMilestoneOverdue('2027-01-20', 'pending', today)).toBe(false);
      expect(isMilestoneOverdue(null, 'pending', today)).toBe(false);
    });
  });

  describe('isMilestoneUpcoming', () => {
    it('flags incomplete milestones due within the lookahead window', () => {
      expect(isMilestoneUpcoming('2027-01-15', 'pending', 14, today)).toBe(true);
      expect(isMilestoneUpcoming('2027-01-29', 'in_progress', 14, today)).toBe(true);
      expect(isMilestoneUpcoming('2027-01-30', 'pending', 14, today)).toBe(false);
      expect(isMilestoneUpcoming('2027-01-14', 'pending', 14, today)).toBe(false);
      expect(isMilestoneUpcoming('2027-01-20', 'completed', 14, today)).toBe(false);
    });
  });

  describe('isDocumentOverdue', () => {
    it('flags unarchived/unreleased documents with due_date before today', () => {
      expect(isDocumentOverdue('2027-01-14', 'received', today)).toBe(true);
      expect(isDocumentOverdue('2027-01-14', 'for_action', today)).toBe(true);
      expect(isDocumentOverdue('2027-01-14', 'for_signature', today)).toBe(true);
      expect(isDocumentOverdue('2027-01-14', 'routed', today)).toBe(true);
    });

    it('does not flag released, archived, today, future, or undated documents', () => {
      expect(isDocumentOverdue('2027-01-10', 'released', today)).toBe(false);
      expect(isDocumentOverdue('2027-01-10', 'archived', today)).toBe(false);
      expect(isDocumentOverdue('2027-01-15', 'for_action', today)).toBe(false);
      expect(isDocumentOverdue('2027-01-20', 'for_signature', today)).toBe(false);
      expect(isDocumentOverdue(null, 'for_action', today)).toBe(false);
    });
  });
});
