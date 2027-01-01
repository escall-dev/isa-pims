import { describe, expect, it } from 'vitest';
import {
  buildMonthGrid,
  buildWeekStrip,
  detectAgendaConflicts,
  groupBlocksBy14DayWindow,
} from './calendarUtils';

describe('calendarUtils', () => {
  it('builds a valid 7-column Sun-to-Sat month grid', () => {
    // January 2027 starts on Friday (weekday 5) and has 31 days -> 5 + 31 = 36 -> 42 cells
    const grid = buildMonthGrid(2027, 0);
    expect(grid.length).toBe(42);
    expect(grid[0]?.inCurrentMonth).toBe(false);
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

  it('builds a 7-day Sunday-to-Saturday week strip around an anchor date', () => {
    const strip = buildWeekStrip('2027-01-15'); // Friday
    expect(strip).toHaveLength(7);
    expect(strip[0]?.weekdayShort).toBe('SUN');
    expect(strip[0]?.isoDate).toBe('2027-01-10');
    expect(strip[6]?.weekdayShort).toBe('SAT');
    expect(strip[6]?.isoDate).toBe('2027-01-16');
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

  it('groups calendar blocks cleanly into a 14-day rolling window', () => {
    const startDate = '2027-01-01';
    const blocks = [
      {
        id: 'day1',
        start_time: new Date(2027, 0, 1, 9, 0).toISOString(),
        end_time: new Date(2027, 0, 1, 10, 0).toISOString(),
      },
      {
        id: 'day14',
        start_time: new Date(2027, 0, 14, 14, 0).toISOString(),
        end_time: new Date(2027, 0, 14, 15, 0).toISOString(),
      },
      {
        id: 'day15_out',
        start_time: new Date(2027, 0, 15, 9, 0).toISOString(),
        end_time: new Date(2027, 0, 15, 10, 0).toISOString(),
      },
    ];

    const grouped = groupBlocksBy14DayWindow(blocks, startDate);
    expect(grouped.size).toBe(14);
    expect(grouped.get('2027-01-01')?.map((b) => b.id)).toEqual(['day1']);
    expect(grouped.get('2027-01-14')?.map((b) => b.id)).toEqual(['day14']);
    expect(grouped.has('2027-01-15')).toBe(false);
  });
});
