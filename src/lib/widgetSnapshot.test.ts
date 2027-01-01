import { describe, expect, it } from 'vitest';
import {
  buildWidgetSnapshot,
  serializeWidgetSnapshot,
  WIDGET_SNAPSHOT_MAX_BYTES,
} from './widgetSnapshot';

describe('widgetSnapshot serializer', () => {
  const nowIso = '2027-01-15T08:00:00.000Z';

  it('caps upcoming blocks at 5, excludes past blocks, and stays strictly under 10 KB', () => {
    const blocks = Array.from({ length: 12 }, (_, idx) => ({
      id: `blk-${idx}`,
      title: `Focus Session ${idx} — ${'A'.repeat(200)}`,
      start_time: new Date(
        Date.parse(nowIso) + (idx - 2) * 3600_000,
      ).toISOString(),
      end_time: new Date(
        Date.parse(nowIso) + (idx - 1) * 3600_000,
      ).toISOString(),
      project_code: 'OPDS-01',
    }));

    const snapshot = buildWidgetSnapshot({
      todayDate: '2027-01-15',
      nowIso,
      blocks,
      overdueRoutingCount: 2,
      pendingMilestoneCount: 4,
    });

    expect(snapshot.upcomingBlocks).toHaveLength(5);
    expect(snapshot.upcomingBlocks[0]?.title.length).toBeLessThanOrEqual(80);
    expect(snapshot.overdueRoutingCount).toBe(2);
    expect(snapshot.pendingMilestoneCount).toBe(4);

    const json = serializeWidgetSnapshot({
      todayDate: '2027-01-15',
      nowIso,
      blocks,
      overdueRoutingCount: 2,
      pendingMilestoneCount: 4,
    });

    const byteSize = new TextEncoder().encode(json).length;
    expect(byteSize).toBeLessThan(WIDGET_SNAPSHOT_MAX_BYTES);
  });

  it('excludes sensitive memo, routing subject, and log text fields from serialized output', () => {
    const json = serializeWidgetSnapshot({
      todayDate: '2027-01-15',
      nowIso,
      blocks: [
        {
          id: 'blk-1',
          title: 'Architecture Review',
          start_time: '2027-01-15T09:00:00.000Z',
          end_time: '2027-01-15T10:00:00.000Z',
          project_code: 'ISA-01',
          remarks: 'CONFIDENTIAL DILG MEMO REMARK',
          subject: 'SECRET ROUTING SUBJECT',
          raw_note: 'PRIVATE DAILY LOG NOTE',
          formal_output: 'INTERNAL FORMAL OUTPUT',
        },
      ],
      overdueRoutingCount: 1,
      pendingMilestoneCount: 3,
    });

    expect(json).not.toContain('CONFIDENTIAL DILG MEMO REMARK');
    expect(json).not.toContain('SECRET ROUTING SUBJECT');
    expect(json).not.toContain('PRIVATE DAILY LOG NOTE');
    expect(json).not.toContain('INTERNAL FORMAL OUTPUT');
    expect(json).not.toContain('"remarks"');
    expect(json).not.toContain('"subject"');
    expect(json).not.toContain('"raw_note"');
    expect(json).not.toContain('"formal_output"');
  });
});
