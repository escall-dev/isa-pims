import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatIsoDate, getTodayIsoDate } from '../../lib/dateUtils';
import { getErrorMessage } from '../../lib/queryClient';
import { queryKeys } from '../../lib/queryKeys';
import type { CutoffPeriod } from '../../types/database';
import { fetchIpcrTargets } from '../ipcr/ipcrApi';
import { MovAttachmentsPanel } from '../mov/MovAttachmentsPanel';
import { fetchProjectOptions } from '../projects/projectApi';
import {
  createDailyLog,
  deleteDailyLogWithMovCleanup,
  fetchDailyLogs,
  updateDailyLog,
  type DailyLogFilters,
  type DailyLogWithRelations,
} from './dailyLogApi';
import {
  deriveCutoffPeriod,
  validateDailyLogForm,
  type DailyLogFieldErrors,
  type DailyLogFormRawInput,
} from './dailyLogSchema';

interface DailyLogsViewProps {
  userId: string;
}

function makeEmptyForm(): DailyLogFormRawInput {
  return {
    log_date: getTodayIsoDate(),
    project_id: '',
    ipcr_target_id: '',
    raw_note: '',
    formal_output: '',
  };
}

export function DailyLogsView({ userId }: DailyLogsViewProps) {
  const qc = useQueryClient();
  const [filters, setFilters] = useState<DailyLogFilters>({
    cutoff: 'all',
    fromDate: '',
    toDate: '',
    projectId: '',
    ipcrTargetId: '',
  });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<DailyLogFormRawInput>(makeEmptyForm);
  const [fieldErrors, setFieldErrors] = useState<DailyLogFieldErrors>({});
  const [mutationError, setMutationError] = useState<string | null>(null);

  const projectsQuery = useQuery({
    queryKey: queryKeys.projects.options(),
    queryFn: fetchProjectOptions,
  });

  const ipcrQuery = useQuery({
    queryKey: queryKeys.ipcr.list(),
    queryFn: fetchIpcrTargets,
  });

  const logsQuery = useQuery({
    queryKey: queryKeys.logs.list(filters),
    queryFn: () => fetchDailyLogs(filters),
  });

  const saveMutation = useMutation({
    mutationFn: async (payload: { id: string | null; raw: DailyLogFormRawInput }) => {
      const validation = validateDailyLogForm(payload.raw);
      if (!validation.success) {
        setFieldErrors(validation.errors);
        throw new Error('VALIDATION_FAILED');
      }
      setFieldErrors({});
      if (payload.id) {
        return updateDailyLog(payload.id, validation.data);
      }
      return createDailyLog(validation.data);
    },
    onSuccess: async () => {
      setMutationError(null);
      setEditingId(null);
      setForm(makeEmptyForm());
      await qc.invalidateQueries({ queryKey: queryKeys.logs.all });
    },
    onError: (error) => {
      if (error instanceof Error && error.message === 'VALIDATION_FAILED') {
        return;
      }
      setMutationError(getErrorMessage(error, 'Failed to save daily log.'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteDailyLogWithMovCleanup,
    onSuccess: async () => {
      setMutationError(null);
      await qc.invalidateQueries({ queryKey: queryKeys.logs.all });
    },
    onError: (error) => {
      setMutationError(
        getErrorMessage(error, 'Failed to delete daily log and MOV attachments.'),
      );
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMutationError(null);
    saveMutation.mutate({ id: editingId, raw: form });
  }

  function startEdit(log: DailyLogWithRelations) {
    setEditingId(log.id);
    setFieldErrors({});
    setMutationError(null);
    setForm({
      log_date: log.log_date,
      project_id: log.project_id ?? '',
      ipcr_target_id: log.ipcr_target_id ?? '',
      raw_note: log.raw_note,
      formal_output: log.formal_output ?? '',
    });
  }

  const derivedCutoff = deriveCutoffPeriod(form.log_date);

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {editingId ? 'Edit Daily Log' : 'New Daily Log'}
            </h2>
            <p className="text-xs text-slate-500">
              Record daily accomplishments linked to projects and IPCR targets, then attach MOV files below.
            </p>
          </div>
          {editingId ? (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(makeEmptyForm());
                setFieldErrors({});
              }}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel Edit
            </button>
          ) : null}
        </div>

        {mutationError ? (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
          >
            {mutationError}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} noValidate className="grid gap-4 md:grid-cols-6">
          <div className="md:col-span-2">
            <label htmlFor="dl-date" className="block text-xs font-medium text-slate-700">
              Log Date ({derivedCutoff === 'first_half' ? '1st Half' : '2nd Half'})
            </label>
            <input
              id="dl-date"
              type="date"
              value={form.log_date}
              onChange={(e) => setForm((prev) => ({ ...prev, log_date: e.target.value }))}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
            {fieldErrors.log_date ? (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.log_date}</p>
            ) : null}
          </div>

          <div className="md:col-span-2">
            <label htmlFor="dl-project" className="block text-xs font-medium text-slate-700">
              Project (Optional)
            </label>
            <select
              id="dl-project"
              value={form.project_id}
              onChange={(e) => setForm((prev) => ({ ...prev, project_id: e.target.value }))}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              <option value="">None</option>
              {projectsQuery.data?.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.system_code} — {project.title}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="dl-ipcr" className="block text-xs font-medium text-slate-700">
              IPCR Target (Optional)
            </label>
            <select
              id="dl-ipcr"
              value={form.ipcr_target_id}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, ipcr_target_id: e.target.value }))
              }
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              <option value="">None</option>
              {ipcrQuery.data?.map((target) => (
                <option key={target.id} value={target.id}>
                  [{target.semester_label}] {target.target_description}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="dl-note" className="block text-xs font-medium text-slate-700">
              Raw Accomplishment Note
            </label>
            <textarea
              id="dl-note"
              rows={3}
              value={form.raw_note}
              onChange={(e) => setForm((prev) => ({ ...prev, raw_note: e.target.value }))}
              placeholder="Concise log of tasks completed today"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
            {fieldErrors.raw_note ? (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.raw_note}</p>
            ) : null}
          </div>

          <div className="md:col-span-3">
            <label htmlFor="dl-formal" className="block text-xs font-medium text-slate-700">
              Formal Output Statement (Optional)
            </label>
            <textarea
              id="dl-formal"
              rows={3}
              value={form.formal_output}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, formal_output: e.target.value }))
              }
              placeholder="Formal accomplishment phrasing for OPDS reports"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="md:col-span-6">
            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:bg-slate-300"
            >
              {saveMutation.isPending
                ? 'Saving...'
                : editingId
                  ? 'Update Daily Log'
                  : 'Save Daily Log'}
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-4 space-y-3 border-b border-slate-100 pb-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Daily Logs &amp; MOV Vault ({logsQuery.data?.length ?? 0})
            </h3>
            <button
              type="button"
              onClick={() =>
                setFilters({
                  cutoff: 'all',
                  fromDate: '',
                  toDate: '',
                  projectId: '',
                  ipcrTargetId: '',
                })
              }
              className="text-xs font-medium text-blue-700 hover:underline"
            >
              Reset Filters
            </button>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            <select
              aria-label="Filter by cutoff period"
              value={filters.cutoff}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  cutoff: e.target.value as CutoffPeriod | 'all',
                }))
              }
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
            >
              <option value="all">All Cutoffs</option>
              <option value="first_half">1st Half (1–15)</option>
              <option value="second_half">2nd Half (16–31)</option>
            </select>

            <input
              type="date"
              aria-label="Filter from date"
              value={filters.fromDate}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, fromDate: e.target.value }))
              }
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-800"
            />

            <input
              type="date"
              aria-label="Filter to date"
              value={filters.toDate}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, toDate: e.target.value }))
              }
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-800"
            />

            <select
              aria-label="Filter by project"
              value={filters.projectId}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, projectId: e.target.value }))
              }
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
            >
              <option value="">All Projects</option>
              {projectsQuery.data?.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.system_code} — {project.title}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by IPCR target"
              value={filters.ipcrTargetId}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, ipcrTargetId: e.target.value }))
              }
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
            >
              <option value="">All IPCR Targets</option>
              {ipcrQuery.data?.map((target) => (
                <option key={target.id} value={target.id}>
                  [{target.semester_label}] {target.target_description}
                </option>
              ))}
            </select>
          </div>
        </div>

        {logsQuery.isLoading ? (
          <p className="text-sm text-slate-500">Loading daily logs...</p>
        ) : logsQuery.isError ? (
          <p className="text-sm text-red-600">
            {getErrorMessage(logsQuery.error, 'Failed to load daily logs.')}
          </p>
        ) : (logsQuery.data?.length ?? 0) === 0 ? (
          <p className="text-sm text-slate-500">
            No daily logs match these filters yet. Use Quick Log or the form above.
          </p>
        ) : (
          <div className="space-y-4">
            {logsQuery.data?.map((log) => (
              <article
                key={log.id}
                className="rounded-xl border border-slate-200 bg-white p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-slate-900">
                        {formatIsoDate(log.log_date)}
                      </span>
                      <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-800">
                        {log.cutoff_period === 'first_half'
                          ? '1st Half (1–15)'
                          : '2nd Half (16–31)'}
                      </span>
                      {log.projects ? (
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                          {log.projects.system_code} · {log.projects.title}
                        </span>
                      ) : null}
                      {log.ipcr_targets ? (
                        <span className="rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                          IPCR: {log.ipcr_targets.mfo_category}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-sm text-slate-900">{log.raw_note}</p>
                    {log.formal_output ? (
                      <p className="text-xs text-slate-600">
                        <span className="font-semibold">Formal Output:</span>{' '}
                        {log.formal_output}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startEdit(log)}
                      className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={deleteMutation.isPending}
                      onClick={() => deleteMutation.mutate(log.id)}
                      className="rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-40"
                    >
                      Delete
                    </button>
                  </div>
                </div>

                <MovAttachmentsPanel
                  userId={userId}
                  dailyLogId={log.id}
                  attachments={log.mov_files}
                />
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
