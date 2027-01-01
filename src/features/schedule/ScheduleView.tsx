import { useMemo, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatIsoDate, getTodayIsoDate } from '../../lib/dateUtils';
import { getErrorMessage } from '../../lib/queryClient';
import { queryKeys } from '../../lib/queryKeys';
import { fetchProjectOptions } from '../projects/projectApi';
import { fetchMilestonesWithProjects } from '../timelines/milestoneApi';
import {
  validateCalendarBlockForm,
  type CalendarBlockFieldErrors,
  type CalendarBlockFormRawInput,
} from './calendarBlockSchema';
import {
  detectAgendaConflicts,
  formatLocalTimeLabel,
  toLocalIsoDate,
  toLocalTimeHHMM,
} from './calendarUtils';
import { DesktopSplitCalendar } from './DesktopSplitCalendar';
import { MobileCalendarView } from './MobileCalendarView';
import {
  createManualCalendarBlock,
  deleteCalendarBlock,
  fetchCalendarBlocksInRange,
  fetchGoogleSyncStatus,
  requestGoogleConnectUrl,
  triggerGoogleCalendarSync,
  updateManualCalendarBlock,
  type CalendarBlockWithProject,
} from './scheduleApi';

function makeEmptyBlockForm(dateIso: string): CalendarBlockFormRawInput {
  return {
    title: '',
    date: dateIso,
    start_time_local: '09:00',
    end_time_local: '10:00',
    project_id: '',
  };
}

function getMonthQueryRange(year: number, month: number): {
  rangeStart: string;
  rangeEnd: string;
} {
  const start = new Date(year, month, -7, 0, 0, 0, 0);
  const end = new Date(year, month + 1, 7, 23, 59, 59, 999);
  return {
    rangeStart: start.toISOString(),
    rangeEnd: end.toISOString(),
  };
}

export function DashboardCalendarWidget({
  onOpenFullSchedule,
}: {
  onOpenFullSchedule: () => void;
}) {
  const todayIso = getTodayIsoDate();
  const todayDate = new Date();
  const [selectedDate, setSelectedDate] = useState(todayIso);
  const [viewYear, setViewYear] = useState(todayDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(todayDate.getMonth());
  const [isExpanded, setIsExpanded] = useState(false);

  const { rangeStart, rangeEnd } = useMemo(
    () => getMonthQueryRange(viewYear, viewMonth),
    [viewYear, viewMonth],
  );

  const blocksQuery = useQuery({
    queryKey: queryKeys.schedule.blocks(rangeStart, rangeEnd),
    queryFn: () => fetchCalendarBlocksInRange(rangeStart, rangeEnd),
    enabled: isExpanded,
  });

  const milestonesQuery = useQuery({
    queryKey: queryKeys.milestones.list('all'),
    queryFn: () => fetchMilestonesWithProjects('all'),
    enabled: isExpanded,
  });

  const eventDates = useMemo(() => {
    const dates = new Set<string>();
    for (const block of blocksQuery.data ?? []) {
      dates.add(toLocalIsoDate(block.start_time));
    }
    for (const ms of milestonesQuery.data ?? []) {
      if (ms.due_date) {
        dates.add(ms.due_date);
      }
    }
    return dates;
  }, [blocksQuery.data, milestonesQuery.data]);

  return (
    <section className="hidden rounded-2xl border border-[#E4E4E7] bg-[#FFFFFF] p-4 shadow-xs md:block">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold text-[#09090B]">
            Quick Calendar Overview
          </p>
          <p className="text-[11px] text-[#71717A]">
            Selected: {formatIsoDate(selectedDate)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenFullSchedule}
            className="rounded-lg border border-[#E4E4E7] px-3 py-1.5 text-xs font-semibold text-[#002366] hover:bg-[#EFF6FF]"
          >
            Open Full Schedule
          </button>
          <button
            type="button"
            onClick={() => setIsExpanded((v) => !v)}
            className="rounded-lg bg-[#09090B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800"
          >
            {isExpanded ? 'Hide Calendar' : 'Show Calendar'}
          </button>
        </div>
      </div>

      {isExpanded ? (
        <div className="mt-4">
          <DesktopSplitCalendar
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            viewYear={viewYear}
            viewMonth={viewMonth}
            onChangeMonth={(y, m) => {
              setViewYear(y);
              setViewMonth(m);
            }}
            eventDates={eventDates}
          />
        </div>
      ) : null}
    </section>
  );
}

export function ScheduleView() {
  const qc = useQueryClient();
  const formSectionRef = useRef<HTMLElement | null>(null);
  const todayIso = getTodayIsoDate();
  const todayDate = new Date();

  const [selectedDate, setSelectedDate] = useState(todayIso);
  const [viewYear, setViewYear] = useState(todayDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(todayDate.getMonth());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CalendarBlockFormRawInput>(() =>
    makeEmptyBlockForm(todayIso),
  );
  const [fieldErrors, setFieldErrors] = useState<CalendarBlockFieldErrors>({});
  const [actionError, setActionError] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const { rangeStart, rangeEnd } = useMemo(
    () => getMonthQueryRange(viewYear, viewMonth),
    [viewYear, viewMonth],
  );

  const blocksQuery = useQuery({
    queryKey: queryKeys.schedule.blocks(rangeStart, rangeEnd),
    queryFn: () => fetchCalendarBlocksInRange(rangeStart, rangeEnd),
  });

  const milestonesQuery = useQuery({
    queryKey: queryKeys.milestones.list('all'),
    queryFn: () => fetchMilestonesWithProjects('all'),
  });

  const projectsQuery = useQuery({
    queryKey: queryKeys.projects.options(),
    queryFn: fetchProjectOptions,
  });

  const syncStatusQuery = useQuery({
    queryKey: queryKeys.schedule.syncStatus(),
    queryFn: fetchGoogleSyncStatus,
  });

  const saveMutation = useMutation({
    mutationFn: async (payload: {
      id: string | null;
      raw: CalendarBlockFormRawInput;
    }) => {
      const validation = validateCalendarBlockForm(payload.raw);
      if (!validation.success) {
        setFieldErrors(validation.errors);
        throw new Error('VALIDATION_FAILED');
      }
      setFieldErrors({});
      if (payload.id) {
        return updateManualCalendarBlock(payload.id, validation.data);
      }
      return createManualCalendarBlock(validation.data);
    },
    onSuccess: async () => {
      setActionError(null);
      setEditingId(null);
      setForm(makeEmptyBlockForm(selectedDate));
      await qc.invalidateQueries({ queryKey: queryKeys.schedule.all });
    },
    onError: (error) => {
      if (error instanceof Error && error.message === 'VALIDATION_FAILED') {
        return;
      }
      setActionError(getErrorMessage(error, 'Failed to save focus block.'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteCalendarBlock,
    onSuccess: async () => {
      setActionError(null);
      await qc.invalidateQueries({ queryKey: queryKeys.schedule.all });
    },
    onError: (error) => {
      setActionError(getErrorMessage(error, 'Failed to delete focus block.'));
    },
  });

  const syncMutation = useMutation({
    mutationFn: triggerGoogleCalendarSync,
    onSuccess: async (res) => {
      if (res.error) {
        setSyncNotice(res.error);
      } else {
        setSyncNotice(
          `Synced ${res.syncedCount ?? 0} Google Calendar event(s).`,
        );
      }
      await qc.invalidateQueries({ queryKey: queryKeys.schedule.all });
    },
    onError: (error) => {
      setSyncNotice(getErrorMessage(error, 'Google Calendar sync failed.'));
    },
  });

  const connectMutation = useMutation({
    mutationFn: requestGoogleConnectUrl,
    onSuccess: (res) => {
      if (res.authUrl) {
        window.open(res.authUrl, '_blank', 'noopener,noreferrer');
        setSyncNotice('Opened Google OAuth consent screen in a new tab.');
      } else {
        setSyncNotice(
          res.error ??
            'Google Calendar OAuth is not configured on the server yet.',
        );
      }
    },
    onError: (error) => {
      setSyncNotice(getErrorMessage(error, 'Failed to request Google OAuth URL.'));
    },
  });

  const eventDates = useMemo(() => {
    const dates = new Set<string>();
    for (const block of blocksQuery.data ?? []) {
      dates.add(toLocalIsoDate(block.start_time));
    }
    for (const ms of milestonesQuery.data ?? []) {
      if (ms.due_date) {
        dates.add(ms.due_date);
      }
    }
    return dates;
  }, [blocksQuery.data, milestonesQuery.data]);

  const dayBlocks = useMemo(() => {
    return (blocksQuery.data ?? []).filter(
      (block) => toLocalIsoDate(block.start_time) === selectedDate,
    );
  }, [blocksQuery.data, selectedDate]);

  const dayMilestones = useMemo(() => {
    return (milestonesQuery.data ?? []).filter(
      (ms) => ms.due_date === selectedDate,
    );
  }, [milestonesQuery.data, selectedDate]);

  const conflictIds = useMemo(
    () => detectAgendaConflicts(dayBlocks),
    [dayBlocks],
  );

  function handleSelectDate(isoDate: string) {
    setSelectedDate(isoDate);
    if (!editingId) {
      setForm((prev) => ({ ...prev, date: isoDate }));
    }
  }

  function startEdit(block: CalendarBlockWithProject) {
    if (block.source_type !== 'manual') {
      return;
    }
    setEditingId(block.id);
    setFieldErrors({});
    setActionError(null);
    setForm({
      title: block.title,
      date: toLocalIsoDate(block.start_time),
      start_time_local: toLocalTimeHHMM(block.start_time),
      end_time_local: toLocalTimeHHMM(block.end_time),
      project_id: block.project_id ?? '',
    });
    formSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setActionError(null);
    saveMutation.mutate({ id: editingId, raw: form });
  }

  const syncStatus = syncStatusQuery.data;

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E4E4E7] bg-[#FFFFFF] px-5 py-4 shadow-xs">
        <div>
          <h2 className="text-base font-bold text-[#09090B]">
            Unified Schedule &amp; Calendar
          </h2>
          <p className="text-xs text-[#71717A]">
            {syncStatus?.last_synced_at
              ? `Last Google sync: ${new Date(syncStatus.last_synced_at).toLocaleString()}`
              : syncStatus?.configured === false
                ? 'Google Calendar OAuth secrets not yet configured — manual focus blocks active.'
                : 'Google Calendar not connected yet — connect or manage manual focus blocks.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!syncStatus?.connected ? (
            <button
              type="button"
              disabled={connectMutation.isPending}
              onClick={() => connectMutation.mutate()}
              className="min-h-[44px] rounded-xl border border-[#E4E4E7] bg-[#FFFFFF] px-3.5 text-xs font-semibold text-[#002366] transition hover:bg-[#EFF6FF] disabled:opacity-40"
            >
              {connectMutation.isPending ? 'Connecting...' : 'Connect Google'}
            </button>
          ) : null}
          <button
            type="button"
            disabled={syncMutation.isPending}
            onClick={() => syncMutation.mutate()}
            className="min-h-[44px] rounded-xl bg-[#002366] px-4 text-xs font-semibold text-white transition hover:bg-[#1D4ED8] disabled:opacity-40"
          >
            {syncMutation.isPending ? 'Syncing...' : 'Sync Google Calendar'}
          </button>
        </div>
      </section>

      {syncNotice ? (
        <div
          role="status"
          className="rounded-xl border border-[#1D4ED8]/25 bg-[#EFF6FF] px-4 py-3 text-xs text-[#002366]"
        >
          {syncNotice}
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="xl:col-span-8">
          <DesktopSplitCalendar
            selectedDate={selectedDate}
            onSelectDate={handleSelectDate}
            viewYear={viewYear}
            viewMonth={viewMonth}
            onChangeMonth={(y, m) => {
              setViewYear(y);
              setViewMonth(m);
            }}
            eventDates={eventDates}
          />
          <MobileCalendarView
            selectedDate={selectedDate}
            onSelectDate={handleSelectDate}
            viewYear={viewYear}
            viewMonth={viewMonth}
            onChangeMonth={(y, m) => {
              setViewYear(y);
              setViewMonth(m);
            }}
            eventDates={eventDates}
            dayBlocks={dayBlocks}
            dayMilestones={dayMilestones}
            conflictIds={conflictIds}
            onAddManualBlock={() => {
              setEditingId(null);
              setForm(makeEmptyBlockForm(selectedDate));
              formSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
            }}
            onEditBlock={startEdit}
          />
        </div>

        <aside className="hidden rounded-2xl border border-[#E4E4E7] bg-[#FFFFFF] p-5 shadow-xs md:block xl:col-span-4">
          <div className="mb-4 flex items-center justify-between border-b border-[#E4E4E7] pb-3">
            <div>
              <h3 className="text-sm font-bold text-[#09090B]">Daily Agenda</h3>
              <p className="text-xs text-[#71717A]">{formatIsoDate(selectedDate)}</p>
            </div>
            <span className="rounded-full bg-[#F4F4F5] px-2.5 py-0.5 text-xs font-semibold text-[#09090B]">
              {dayBlocks.length + dayMilestones.length} items
            </span>
          </div>

          {blocksQuery.isLoading ? (
            <p className="text-xs text-[#71717A]">Loading agenda...</p>
          ) : dayBlocks.length === 0 && dayMilestones.length === 0 ? (
            <p className="text-xs text-[#71717A]">
              No meetings, focus blocks, or milestones scheduled for this date.
            </p>
          ) : (
            <ul className="space-y-2.5">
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
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-semibold text-[#09090B]">
                            {block.title}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              isSynced
                                ? 'bg-[#1D4ED8]/15 text-[#002366]'
                                : 'bg-[#F4F4F5] text-[#71717A]'
                            }`}
                          >
                            {isSynced ? 'Google' : 'Focus'}
                          </span>
                          {hasConflict ? (
                            <span className="rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-semibold text-red-700">
                              Overlap
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1 text-[11px] text-[#71717A]">
                          {formatLocalTimeLabel(block.start_time)} –{' '}
                          {formatLocalTimeLabel(block.end_time)}
                        </p>
                        {block.projects ? (
                          <p className="mt-0.5 text-[11px] font-medium text-[#002366]">
                            {block.projects.system_code} · {block.projects.title}
                          </p>
                        ) : null}
                      </div>

                      {!isSynced ? (
                        <div className="flex shrink-0 gap-1">
                          <button
                            type="button"
                            onClick={() => startEdit(block)}
                            className="rounded border border-[#E4E4E7] px-2 py-1 text-[11px] font-medium text-[#09090B] hover:bg-[#F4F4F5]"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={deleteMutation.isPending}
                            onClick={() => deleteMutation.mutate(block.id)}
                            className="rounded border border-red-200 px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50"
                          >
                            Del
                          </button>
                        </div>
                      ) : null}
                    </div>
                  </li>
                );
              })}

              {dayMilestones.map((ms) => (
                <li
                  key={ms.id}
                  className="rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] p-3"
                >
                  <p className="text-[11px] font-semibold text-[#002366]">
                    Milestone · {ms.projects?.system_code ?? 'Project'}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-[#09090B]">
                    {ms.title}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>

      <section
        ref={formSectionRef}
        className="rounded-2xl border border-[#E4E4E7] bg-[#FFFFFF] p-5 shadow-xs"
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-[#09090B]">
              {editingId ? 'Edit Manual Focus Block' : 'Add Manual Focus Block'}
            </h3>
            <p className="text-xs text-[#71717A]">
              Reserve protected engineering time aligned to an OPDS project.
            </p>
          </div>
          {editingId ? (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(makeEmptyBlockForm(selectedDate));
                setFieldErrors({});
              }}
              className="min-h-[44px] rounded-xl border border-[#E4E4E7] px-3 text-xs font-semibold text-[#09090B]"
            >
              Cancel Edit
            </button>
          ) : null}
        </div>

        {actionError ? (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
          >
            {actionError}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} noValidate className="grid gap-4 md:grid-cols-6">
          <div className="md:col-span-2">
            <label htmlFor="cb-title" className="block text-xs font-medium text-[#09090B]">
              Block Title
            </label>
            <input
              id="cb-title"
              type="text"
              value={form.title}
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="e.g., Deep Work — IPCR Report Automation"
              className="mt-1 block w-full rounded-xl border border-[#E4E4E7] px-3 py-2 text-sm text-[#09090B] focus:border-[#1D4ED8] focus:outline-none"
            />
            {fieldErrors.title ? (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.title}</p>
            ) : null}
          </div>

          <div className="md:col-span-1">
            <label htmlFor="cb-date" className="block text-xs font-medium text-[#09090B]">
              Date
            </label>
            <input
              id="cb-date"
              type="date"
              value={form.date}
              onChange={(e) => setForm((prev) => ({ ...prev, date: e.target.value }))}
              className="mt-1 block w-full rounded-xl border border-[#E4E4E7] px-3 py-2 text-sm text-[#09090B] focus:border-[#1D4ED8] focus:outline-none"
            />
            {fieldErrors.date ? (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.date}</p>
            ) : null}
          </div>

          <div className="md:col-span-1">
            <label htmlFor="cb-start" className="block text-xs font-medium text-[#09090B]">
              Start
            </label>
            <input
              id="cb-start"
              type="time"
              value={form.start_time_local}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, start_time_local: e.target.value }))
              }
              className="mt-1 block w-full rounded-xl border border-[#E4E4E7] px-3 py-2 text-sm text-[#09090B] focus:border-[#1D4ED8] focus:outline-none"
            />
            {fieldErrors.start_time_local ? (
              <p className="mt-1 text-xs text-red-600">
                {fieldErrors.start_time_local}
              </p>
            ) : null}
          </div>

          <div className="md:col-span-1">
            <label htmlFor="cb-end" className="block text-xs font-medium text-[#09090B]">
              End
            </label>
            <input
              id="cb-end"
              type="time"
              value={form.end_time_local}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, end_time_local: e.target.value }))
              }
              className="mt-1 block w-full rounded-xl border border-[#E4E4E7] px-3 py-2 text-sm text-[#09090B] focus:border-[#1D4ED8] focus:outline-none"
            />
            {fieldErrors.end_time_local ? (
              <p className="mt-1 text-xs text-red-600">
                {fieldErrors.end_time_local}
              </p>
            ) : null}
          </div>

          <div className="md:col-span-1">
            <label htmlFor="cb-project" className="block text-xs font-medium text-[#09090B]">
              Project
            </label>
            <select
              id="cb-project"
              value={form.project_id}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, project_id: e.target.value }))
              }
              className="mt-1 block w-full rounded-xl border border-[#E4E4E7] bg-[#FFFFFF] px-3 py-2 text-sm text-[#09090B] focus:border-[#1D4ED8] focus:outline-none"
            >
              <option value="">None</option>
              {projectsQuery.data?.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.system_code}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-6">
            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="min-h-[44px] rounded-xl bg-[#09090B] px-5 text-xs font-semibold text-white transition hover:bg-zinc-800 disabled:bg-zinc-300"
            >
              {saveMutation.isPending
                ? 'Saving...'
                : editingId
                  ? 'Update Focus Block'
                  : 'Save Focus Block'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
