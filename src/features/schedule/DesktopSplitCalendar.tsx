import { useEffect, useState } from 'react';
import { getTodayIsoDate } from '../../lib/dateUtils';
import { buildMonthGrid } from './calendarUtils';

const WEEKDAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

interface DesktopSplitCalendarProps {
  selectedDate: string;
  onSelectDate: (isoDate: string) => void;
  viewYear: number;
  viewMonth: number;
  onChangeMonth: (year: number, month: number) => void;
  eventDates: ReadonlySet<string>;
  alwaysVisible?: boolean;
}

export function DesktopSplitCalendar({
  selectedDate,
  onSelectDate,
  viewYear,
  viewMonth,
  onChangeMonth,
  eventDates,
  alwaysVisible = false,
}: DesktopSplitCalendarProps) {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const todayIso = getTodayIsoDate(now);
  const grid = buildMonthGrid(viewYear, viewMonth);

  const weekdayShort = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
  })
    .format(now)
    .toUpperCase();
  const monthShort = new Intl.DateTimeFormat('en-US', {
    month: 'short',
  })
    .format(now)
    .toUpperCase();
  const dayNumeral = String(now.getDate()).padStart(2, '0');
  const liveClock = new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(now);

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

  return (
    <div
      className={`${alwaysVisible ? 'grid sm:grid-cols-12' : 'hidden md:grid md:grid-cols-12'} overflow-hidden rounded-2xl border border-[#E4E4E7] bg-[#FFFFFF] shadow-xs`}
    >
      <div className="flex flex-col justify-between bg-[#09090B] p-6 text-white sm:col-span-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold tracking-[0.2em] text-zinc-400">
            {weekdayShort} | {monthShort}
          </span>
          <span className="h-2 w-2 rounded-full bg-[#1D4ED8]" aria-hidden="true" />
        </div>

        <div className="my-6">
          <p className="text-6xl leading-none font-bold tracking-tight text-white">
            {dayNumeral}
          </p>
          <p className="mt-2 font-mono text-sm tracking-wider text-zinc-300">
            {liveClock}
          </p>
        </div>

        <div className="border-t border-zinc-800 pt-3">
          <span className="inline-block rounded bg-zinc-800 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-zinc-200 uppercase">
            OPDS DILG · ISA III
          </span>
          <div>
            <button
              type="button"
              onClick={() => {
                onSelectDate(todayIso);
                onChangeMonth(now.getFullYear(), now.getMonth());
              }}
              className="mt-2 text-xs font-semibold text-blue-400 transition hover:text-blue-300"
            >
              Jump to Today
            </button>
          </div>
        </div>
      </div>

      <div className="p-5 sm:col-span-8">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#09090B]">{monthHeading}</h3>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={goPrevMonth}
              aria-label="Previous month"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E4E7] text-xs font-semibold text-[#09090B] transition hover:bg-[#F4F4F5]"
            >
              ‹
            </button>
            <button
              type="button"
              onClick={goNextMonth}
              aria-label="Next month"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E4E7] text-xs font-semibold text-[#09090B] transition hover:bg-[#F4F4F5]"
            >
              ›
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center">
          {WEEKDAY_HEADERS.map((label) => (
            <div
              key={label}
              className="pb-1.5 text-[11px] font-semibold tracking-wide text-[#71717A] uppercase"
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
                className={`flex h-10 flex-col items-center justify-center rounded-lg text-xs transition ${
                  isSelected
                    ? 'bg-[#09090B] font-semibold text-white'
                    : isToday
                      ? 'border border-[#002366] font-semibold text-[#002366] hover:bg-[#EFF6FF]'
                      : cell.inCurrentMonth
                        ? 'text-[#09090B] hover:bg-[#F4F4F5]'
                        : 'text-zinc-300 hover:bg-[#F4F4F5]'
                }`}
              >
                <span>{cell.dayNumber}</span>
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
      </div>
    </div>
  );
}
