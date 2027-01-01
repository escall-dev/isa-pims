import { useEffect, useState } from 'react';
import { formatIsoDate, getTodayIsoDate } from '../../lib/dateUtils';
import type { MilestoneWithProject } from '../timelines/milestoneApi';
import {
  buildMonthGrid,
  buildWeekStrip,
  computeTimelineGeometry,
  formatLocalTimeLabel,
  TIMELINE_END_HOUR,
  TIMELINE_HOUR_HEIGHT_PX,
  TIMELINE_START_HOUR,
} from './calendarUtils';
import type { CalendarBlockWithProject } from './scheduleApi';

const WEEKDAY_HEADERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const;

interface MobileCalendarViewProps {
  selectedDate: string;
  onSelectDate: (isoDate: string) => void;
  viewYear: number;
  viewMonth: number;
  onChangeMonth: (year: number, month: number) => void;
  eventDates: ReadonlySet<string>;
  dayBlocks: CalendarBlockWithProject[];
  dayMilestones: MilestoneWithProject[];
  conflictIds: ReadonlySet<string>;
  onAddManualBlock: () => void;
  onEditBlock: (block: CalendarBlockWithProject) => void;
}

export function MobileCalendarView({
  selectedDate,
  onSelectDate,
  viewYear,
  viewMonth,
  onChangeMonth,
  eventDates,
  dayBlocks,
  dayMilestones,
  conflictIds,
  onAddManualBlock,
  onEditBlock,
}: MobileCalendarViewProps) {
  const [mode, setMode] = useState<'month' | 'timeline'>('month');
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const todayIso = getTodayIsoDate(now);
  const grid = buildMonthGrid(viewYear, viewMonth);
  const weekStrip = buildWeekStrip(selectedDate);

  const monthHeading = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(viewYear, viewMonth, 1)));

  function goPrevMonth() {
    if (viewMonth === 0) {
      onChangeMonth(viewYear - 1, 11);
    } else {
      onChangeMonth(viewYear, viewMonth - 1);
    }
  }

  function goNextMonth() {
    if (viewMonth === 11) {
      onChangeMonth(viewYear + 1, 0);
    } else {
      onChangeMonth(viewYear, viewMonth + 1);
    }
  }

  const hours: number[] = [];
  for (let h = TIMELINE_START_HOUR; h <= TIMELINE_END_HOUR; h += 1) {
    hours.push(h);
  }

  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const minTimelineMinutes = TIMELINE_START_HOUR * 60;
  const maxTimelineMinutes = TIMELINE_END_HOUR * 60;
  const showCurrentTimeLine =
    selectedDate === todayIso &&
    currentMinutes >= minTimelineMinutes &&
    currentMinutes <= maxTimelineMinutes;
  const currentTimeTopPx =
    ((currentMinutes - minTimelineMinutes) / 60) * TIMELINE_HOUR_HEIGHT_PX;

  return (
    <div className="space-y-4 md:hidden">
      <div className="rounded-2xl border border-[#E4E4E7] bg-[#FFFFFF] p-4 shadow-xs">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-[#71717A] uppercase">
              {formatIsoDate(selectedDate)}
            </p>
            <h3 className="text-sm font-bold text-[#09090B]">{monthHeading}</h3>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMode((m) => (m === 'month' ? 'timeline' : 'month'))}
              className="min-h-[44px] rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] px-3 text-xs font-semibold text-[#002366]"
            >
              {mode === 'month' ? 'Hourly' : 'Month'}
            </button>
            {mode === 'month' ? (
              <>
                <button
                  type="button"
                  onClick={goPrevMonth}
                  aria-label="Previous month"
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#E4E4E7] text-sm font-semibold text-[#09090B]"
                >
                  ‹
                </button>
                <button
                  type="button"
                  onClick={goNextMonth}
                  aria-label="Next month"
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#E4E4E7] text-sm font-semibold text-[#09090B]"
                >
                  ›
                </button>
              </>
            ) : null}
          </div>
        </div>

        {mode === 'month' ? (
          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAY_HEADERS.map((label, idx) => (
              <div
                key={`${label}-${idx}`}
                className="pb-1 text-[11px] font-semibold text-[#71717A]"
              >
                {label}
              </div>
            ))}
            {grid.map((cell) => {
              const isSelected = cell.isoDate === selectedDate;
              const isToday = cell.isoDate === todayIso;
              const hasEvent = eventDates.has(cell.isoDate);

              return (
                <button
                  key={cell.isoDate}
                  type="button"
                  onClick={() => onSelectDate(cell.isoDate)}
                  className="flex min-h-[44px] flex-col items-center justify-center"
                >
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-xs ${
                      isSelected
                        ? 'bg-[#09090B] font-semibold text-white'
                        : isToday
                          ? 'border border-[#002366] font-semibold text-[#002366]'
                          : cell.inCurrentMonth
                            ? 'text-[#09090B]'
                            : 'text-zinc-300'
                    }`}
                  >
                    {cell.dayNumber}
                  </span>
                  <span
                    className={`mt-0.5 h-1 w-1 rounded-full ${
                      hasEvent ? 'bg-[#1D4ED8]' : 'bg-transparent'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-7 gap-1">
              {weekStrip.map((day) => {
                const isSelected = day.isoDate === selectedDate;
                const hasEvent = eventDates.has(day.isoDate);
                return (
                  <button
                    key={day.isoDate}
                    type="button"
                    onClick={() => onSelectDate(day.isoDate)}
                    className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl py-1.5 text-xs ${
                      isSelected
                        ? 'bg-[#09090B] font-semibold text-white'
                        : 'bg-[#F4F4F5] text-[#09090B]'
                    }`}
                  >
                    <span className="text-[10px] opacity-75">{day.weekdayShort}</span>
                    <span className="mt-0.5">{day.dayNumber}</span>
                    <span
                      className={`mt-0.5 h-1 w-1 rounded-full ${
                        hasEvent
                          ? isSelected
                            ? 'bg-blue-400'
                            : 'bg-[#1D4ED8]'
                          : 'bg-transparent'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <div className="relative overflow-y-auto rounded-xl border border-[#E4E4E7] bg-[#FFFFFF] p-2">
              <div
                className="relative"
                style={{
                  height: `${(TIMELINE_END_HOUR - TIMELINE_START_HOUR + 1) * TIMELINE_HOUR_HEIGHT_PX}px`,
                }}
              >
                {hours.map((hour, index) => {
                  const label =
                    hour === 12
                      ? '12 PM'
                      : hour > 12
                        ? `${hour - 12} PM`
                        : `${hour} AM`;
                  return (
                    <div
                      key={hour}
                      className="absolute inset-x-0 flex items-start border-t border-[#E4E4E7]"
                      style={{ top: `${index * TIMELINE_HOUR_HEIGHT_PX}px` }}
                    >
                      <span className="w-12 shrink-0 pt-1 text-[10px] font-medium text-[#71717A]">
                        {label}
                      </span>
                    </div>
                  );
                })}

                {showCurrentTimeLine ? (
                  <div
                    className="pointer-events-none absolute right-0 left-12 z-20 flex items-center"
                    style={{ top: `${currentTimeTopPx}px` }}
                  >
                    <span className="h-2 w-2 rounded-full bg-[#1D4ED8]" />
                    <span className="h-0.5 flex-1 bg-[#1D4ED8]" />
                  </div>
                ) : null}

                {dayBlocks.map((block) => {
                  const { topPx, heightPx } = computeTimelineGeometry(
                    block.start_time,
                    block.end_time,
                  );
                  const isSynced = block.source_type === 'google_calendar';
                  const hasConflict = conflictIds.has(block.id);

                  return (
                    <button
                      key={block.id}
                      type="button"
                      onClick={() => onEditBlock(block)}
                      className={`absolute right-1 left-13 z-10 overflow-hidden rounded-lg border px-2.5 py-1.5 text-left text-xs ${
                        isSynced
                          ? 'border-[#1D4ED8]/30 bg-[#EFF6FF] text-[#002366]'
                          : 'border-[#09090B]/20 bg-[#F4F4F5] text-[#09090B]'
                      } ${hasConflict ? 'ring-1 ring-red-500' : ''}`}
                      style={{
                        top: `${topPx}px`,
                        height: `${Math.max(36, heightPx)}px`,
                      }}
                    >
                      <p className="truncate font-semibold">{block.title}</p>
                      <p className="text-[10px] opacity-75">
                        {formatLocalTimeLabel(block.start_time)} –{' '}
                        {formatLocalTimeLabel(block.end_time)}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {mode === 'month' ? (
        <div className="rounded-2xl border border-[#E4E4E7] bg-[#FFFFFF] p-4 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <h4 className="text-sm font-semibold text-[#09090B]">
              Today&apos;s Tasks &amp; Schedule
            </h4>
            <button
              type="button"
              onClick={onAddManualBlock}
              aria-label="Add manual focus block"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-[#09090B] text-base font-bold text-white"
            >
              +
            </button>
          </div>

          {dayBlocks.length === 0 && dayMilestones.length === 0 ? (
            <p className="text-xs text-[#71717A]">
              No scheduled blocks or milestones for {formatIsoDate(selectedDate)}.
            </p>
          ) : (
            <ul className="space-y-2">
              {dayBlocks.map((block) => {
                const isSynced = block.source_type === 'google_calendar';
                const hasConflict = conflictIds.has(block.id);
                return (
                  <li
                    key={block.id}
                    className={`rounded-xl border p-3 ${
                      isSynced
                        ? 'border-[#1D4ED8]/25 bg-[#EFF6FF]'
                        : 'border-[#E4E4E7] bg-[#FFFFFF]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#09090B]">
                          {block.title}
                        </p>
                        <p className="text-xs text-[#71717A]">
                          {formatLocalTimeLabel(block.start_time)} –{' '}
                          {formatLocalTimeLabel(block.end_time)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {hasConflict ? (
                          <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-semibold text-red-700">
                            Conflict
                          </span>
                        ) : null}
                        {!isSynced ? (
                          <button
                            type="button"
                            onClick={() => onEditBlock(block)}
                            className="min-h-[36px] rounded-lg border border-[#E4E4E7] px-2.5 text-xs font-medium text-[#09090B]"
                          >
                            Edit
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </li>
                );
              })}

              {dayMilestones.map((ms) => (
                <li
                  key={ms.id}
                  className="rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] p-3"
                >
                  <p className="text-xs font-semibold text-[#002366]">
                    Milestone · {ms.projects?.system_code ?? 'Project'}
                  </p>
                  <p className="mt-0.5 text-sm font-medium text-[#09090B]">
                    {ms.title}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
