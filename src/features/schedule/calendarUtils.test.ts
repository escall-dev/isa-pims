import { describe, expect, it } from 'vitest';
import {
  buildMonthGrid,
  buildWeekStrip,
  detectAgendaConflicts,
  filterBlocksByDate,
} from './calendarUtils';

describe('calendarUtils', () => {
  it('builds a 7-column Sun-to-Sat month grid', () => {
    const grid = buildMonthGrid(2027, 0);
    expect(grid.length).toBe(42);
    expect(grid[5]).toEqual({
      isoDate: '2027-01-01',
      dayNumber: 1,
      inCurrentMonth: true,
    });
    expect(grid[35]).toEqual({
      isoDate: '2027-01-31',
      dayNumber: 31,
      inCurrentMonth: true,
    });
  });

  it('builds a 7-day Sunday-to-Saturday week strip', () => {
    const strip = buildWeekStrip('2027-01-15');
    expect(strip).toHaveLength(7);
    expect(strip[0]?.weekdayShort).toBe('SUN');
    expect(strip[0]?.isoDate).toBe('2027-01-10');
    expect(strip[6]?.weekdayShort).toBe('SAT');
    expect(strip[6]?.isoDate).toBe('2027-01-16');
  });

  it('filters schedule blocks by local date and sorts chronologically', () => {
    const blocks = [
      {
        id: 'late',
        start_time: new Date(2027, 0, 15, 14, 0).toISOString(),
        end_time: new Date(2027, 0, 15, 15, 0).toISOString(),
      },
      {
        id: 'other-day',
        start_time: new Date(2027, 0, 16, 9, 0).toISOString(),
        end_time: new Date(2027, 0, 16, 10, 0).toISOString(),
      },
      {
        id: 'early',
        start_time: new Date(2027, 0, 15, 9, 0).toISOString(),
        end_time: new Date(2027, 0, 15, 10, 0).toISOString(),
      },
    ];

    const filtered = filterBlocksByDate(blocks, '2027-01-15');
    expect(filtered.map((b) => b.id)).toEqual(['early', 'late']);
  });

  it('detects overlapping intervals while allowing back-to-back blocks', () => {
    const conflicts = detectAgendaConflicts([
      {
        id: 'a',
        start_time: '2027-01-15T09:00:00.000Z',
        end_time: '2027-01-15T10:00:00.000Z',
      },
      {
        id: 'b',
        start_time: '2027-01-15T09:30:00.000Z',
        end_time: '2027-01-15T10:30:00.000Z',
      },
      {
        id: 'c',
        start_time: '2027-01-15T10:30:00.000Z',
        end_time: '2027-01-15T11:30:00.000Z',
      },
    ]);

    expect(conflicts.has('a')).toBe(true);
    expect(conflicts.has('b')).toBe(true);
    expect(conflicts.has('c')).toBe(false);
  });
});
