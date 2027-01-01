import { useMemo, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  formatIsoDate,
  getTodayIsoDate,
  isMilestoneOverdue,
} from '../../lib/dateUtils';
import { getErrorMessage } from '../../lib/queryClient';
import { queryKeys } from '../../lib/queryKeys';
import type { MilestoneStatus, MilestoneType } from '../../types/database';
import { fetchProjectOptions } from '../projects/projectApi';
import {
  createMilestone,
  deleteMilestone,
  fetchMilestonesWithProjects,
  updateMilestone,
  type MilestoneWithProject,
} from './milestoneApi';
import {
  MILESTONE_STATUSES,
  MILESTONE_TYPES,
  validateMilestoneForm,
  type MilestoneFieldErrors,
  type MilestoneFormRawInput,
} from './milestoneSchema';

const EMPTY_FORM: MilestoneFormRawInput = {
  project_id: '',
  title: '',
  milestone_type: 'deliverable',
  due_date: '',
  status: 'pending',
};

const STATUS_BADGE: Record<MilestoneStatus, string> = {
  pending: 'bg-slate-100 text-slate-700',
  in_progress: 'bg-blue-100 text-blue-800',
  completed: 'bg-emerald-100 text-emerald-800',
  blocked: 'bg-red-100 text-red-800',
};

export function TimelinesView() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<MilestoneStatus | 'all'>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<MilestoneFormRawInput>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<MilestoneFieldErrors>({});
  const [mutationError, setMutationError] = useState<string | null>(null);

  const projectsQuery = useQuery({
    queryKey: queryKeys.projects.options(),
    queryFn: fetchProjectOptions,
  });

  const milestonesQuery = useQuery({
    queryKey: queryKeys.milestones.list(statusFilter),
    queryFn: () => fetchMilestonesWithProjects(statusFilter),
  });

  async function invalidateAll() {
    await Promise.all([
      qc.invalidateQueries({ queryKey: queryKeys.milestones.all }),
      qc.invalidateQueries({ queryKey: queryKeys.dashboard.summary }),
    ]);
  }

  const saveMutation = useMutation({
    mutationFn: async (payload: { id: string | null; raw: MilestoneFormRawInput }) => {
      const validation = validateMilestoneForm(payload.raw);
      if (!validation.success) {
        setFieldErrors(validation.errors);
        throw new Error('VALIDATION_FAILED');
      }
      setFieldErrors({});
      if (payload.id) {
        return updateMilestone(payload.id, validation.data);
      }
      return createMilestone(validation.data);
    },
    onSuccess: async () => {
      setMutationError(null);
      setEditingId(null);
      setForm(EMPTY_FORM);
      await invalidateAll();
    },
    onError: (error) => {
      if (error instanceof Error && error.message === 'VALIDATION_FAILED') {
        return;
      }
      setMutationError(getErrorMessage(error, 'Failed to save milestone.'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteMilestone,
    onSuccess: async () => {
      setMutationError(null);
      await invalidateAll();
    },
    onError: (error) => {
      setMutationError(getErrorMessage(error, 'Failed to delete milestone.'));
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMutationError(null);
    saveMutation.mutate({ id: editingId, raw: form });
  }

  function startEdit(milestone: MilestoneWithProject) {
    setEditingId(milestone.id);
    setFieldErrors({});
    setMutationError(null);
    setForm({
      project_id: milestone.project_id,
      title: milestone.title,
      milestone_type: milestone.milestone_type,
      due_date: milestone.due_date ?? '',
      status: milestone.status,
    });
  }

  const todayIso = getTodayIsoDate();

  const groupedByDate = useMemo(() => {
    const groups = new Map<string, Map<string, MilestoneWithProject[]>>();
    for (const item of milestonesQuery.data ?? []) {
      const dateKey = item.due_date ?? 'Unscheduled';
      const projectLabel = item.projects
        ? `${item.projects.system_code} · ${item.projects.title}`
        : 'Unlinked Project';

      let projectMap = groups.get(dateKey);
      if (!projectMap) {
        projectMap = new Map<string, MilestoneWithProject[]>();
        groups.set(dateKey, projectMap);
      }
      const existing = projectMap.get(projectLabel) ?? [];
      existing.push(item);
      projectMap.set(projectLabel, existing);
    }
    return groups;
  }, [milestonesQuery.data]);

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {editingId ? 'Edit Milestone' : 'New Milestone'}
            </h2>
            <p className="text-xs text-slate-500">
              Schedule project deliverables, reviews, approvals, and deployments.
            </p>
          </div>
          {editingId ? (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(EMPTY_FORM);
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
            <label htmlFor="ms-project" className="block text-xs font-medium text-slate-700">
              Project
            </label>
            <select
              id="ms-project"
              value={form.project_id}
              onChange={(e) => setForm((prev) => ({ ...prev, project_id: e.target.value }))}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              <option value="">Select project...</option>
              {projectsQuery.data?.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.system_code} — {project.title}
                </option>
              ))}
            </select>
            {fieldErrors.project_id ? (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.project_id}</p>
            ) : null}
          </div>

          <div className="md:col-span-2">
            <label htmlFor="ms-title" className="block text-xs font-medium text-slate-700">
              Milestone Title
            </label>
            <input
              id="ms-title"
              type="text"
              value={form.title}
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="e.g., Director Sign-off on SRS"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
            {fieldErrors.title ? (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.title}</p>
            ) : null}
          </div>

          <div className="md:col-span-1">
            <label htmlFor="ms-type" className="block text-xs font-medium text-slate-700">
              Type
            </label>
            <select
              id="ms-type"
              value={form.milestone_type}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  milestone_type: e.target.value as MilestoneType,
                }))
              }
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {MILESTONE_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-1">
            <label htmlFor="ms-status" className="block text-xs font-medium text-slate-700">
              Status
            </label>
            <select
              id="ms-status"
              value={form.status}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, status: e.target.value as MilestoneStatus }))
              }
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {MILESTONE_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status.replace('_', ' ')}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="ms-due" className="block text-xs font-medium text-slate-700">
              Due Date
            </label>
            <input
              id="ms-due"
              type="date"
              value={form.due_date}
              onChange={(e) => setForm((prev) => ({ ...prev, due_date: e.target.value }))}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
            {fieldErrors.due_date ? (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.due_date}</p>
            ) : null}
          </div>

          <div className="flex items-end md:col-span-4">
            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:bg-slate-300"
            >
              {saveMutation.isPending
                ? 'Saving...'
                : editingId
                  ? 'Update Milestone'
                  : 'Add Milestone'}
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Chronological Milestone Timeline
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {(['all', ...MILESTONE_STATUSES] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  statusFilter === status
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {status === 'all' ? 'All' : status.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>

        {milestonesQuery.isLoading ? (
          <p className="text-sm text-slate-500">Loading milestones...</p>
        ) : milestonesQuery.isError ? (
          <p className="text-sm text-red-600">
            {getErrorMessage(milestonesQuery.error, 'Failed to load milestones.')}
          </p>
        ) : groupedByDate.size === 0 ? (
          <p className="text-sm text-slate-500">No milestones match this filter.</p>
        ) : (
          <div className="space-y-6 border-l-2 border-slate-200 pl-5">
            {Array.from(groupedByDate.entries()).map(([dateKey, projectGroups]) => (
              <div key={dateKey} className="relative space-y-3">
                <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-white bg-blue-600" />
                <p className="text-xs font-semibold tracking-wide text-slate-700 uppercase">
                  {dateKey === 'Unscheduled' ? 'Unscheduled' : formatIsoDate(dateKey)}
                </p>

                {Array.from(projectGroups.entries()).map(([projectLabel, items]) => (
                  <div
                    key={`${dateKey}-${projectLabel}`}
                    className="rounded-lg border border-slate-200 bg-slate-50/70 p-4"
                  >
                    <p className="mb-2.5 text-xs font-semibold text-slate-700">
                      {projectLabel}
                    </p>
                    <ul className="space-y-2">
                      {items.map((item) => {
                        const overdue = isMilestoneOverdue(
                          item.due_date,
                          item.status,
                          todayIso,
                        );
                        return (
                          <li
                            key={item.id}
                            className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-white px-3.5 py-2.5 ${
                              overdue ? 'border-red-300 bg-red-50/40' : 'border-slate-200'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-medium text-slate-900">
                                  {item.title}
                                </span>
                                <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                                  {item.milestone_type}
                                </span>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_BADGE[item.status]}`}
                                >
                                  {item.status.replace('_', ' ')}
                                </span>
                                {overdue ? (
                                  <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                                    Overdue
                                  </span>
                                ) : null}
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => startEdit(item)}
                                className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                disabled={deleteMutation.isPending}
                                onClick={() => deleteMutation.mutate(item.id)}
                                className="rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                              >
                                Delete
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
