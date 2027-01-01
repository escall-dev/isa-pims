import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatIsoDate } from '../../lib/dateUtils';
import { getErrorMessage } from '../../lib/queryClient';
import { queryKeys } from '../../lib/queryKeys';
import type { Project, ProjectPriority, ProjectStatus } from '../../types/database';
import {
  archiveProject,
  createProject,
  fetchActiveProjects,
  fetchProjectHistory,
  updateProject,
} from './projectApi';
import {
  PROJECT_PRIORITIES,
  PROJECT_STATUSES,
  validateProjectForm,
  type ProjectFieldErrors,
  type ProjectFormRawInput,
} from './projectSchema';

const HISTORY_PAGE_SIZE = 5;

const EMPTY_FORM: ProjectFormRawInput = {
  title: '',
  system_code: '',
  status: 'planned',
  priority: 'medium',
  start_date: '',
  target_end_date: '',
};

const STATUS_BADGE: Record<ProjectStatus, string> = {
  planned: 'bg-slate-100 text-slate-700',
  active: 'bg-blue-100 text-blue-800',
  on_hold: 'bg-amber-100 text-amber-800',
  completed: 'bg-emerald-100 text-emerald-800',
  archived: 'bg-zinc-200 text-zinc-700',
};

const PRIORITY_BADGE: Record<ProjectPriority, string> = {
  low: 'bg-slate-100 text-slate-600',
  medium: 'bg-sky-100 text-sky-800',
  high: 'bg-orange-100 text-orange-800',
  critical: 'bg-red-100 text-red-800',
};

export function ProjectsView() {
  const qc = useQueryClient();
  const [historyPage, setHistoryPage] = useState(1);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProjectFormRawInput>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<ProjectFieldErrors>({});
  const [mutationError, setMutationError] = useState<string | null>(null);

  const activeQuery = useQuery({
    queryKey: queryKeys.projects.active(),
    queryFn: fetchActiveProjects,
  });

  const historyQuery = useQuery({
    queryKey: queryKeys.projects.history(historyPage, HISTORY_PAGE_SIZE),
    queryFn: () => fetchProjectHistory(historyPage, HISTORY_PAGE_SIZE),
  });

  async function invalidateAll() {
    await Promise.all([
      qc.invalidateQueries({ queryKey: queryKeys.projects.all }),
      qc.invalidateQueries({ queryKey: queryKeys.milestones.all }),
      qc.invalidateQueries({ queryKey: queryKeys.dashboard.summary }),
    ]);
  }

  const saveMutation = useMutation({
    mutationFn: async (payload: { id: string | null; raw: ProjectFormRawInput }) => {
      const validation = validateProjectForm(payload.raw);
      if (!validation.success) {
        setFieldErrors(validation.errors);
        throw new Error('VALIDATION_FAILED');
      }
      setFieldErrors({});
      if (payload.id) {
        return updateProject(payload.id, validation.data);
      }
      return createProject(validation.data);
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
      setMutationError(getErrorMessage(error, 'Failed to save project.'));
    },
  });

  const archiveMutation = useMutation({
    mutationFn: archiveProject,
    onSuccess: async () => {
      setMutationError(null);
      await invalidateAll();
    },
    onError: (error) => {
      setMutationError(getErrorMessage(error, 'Failed to archive project.'));
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMutationError(null);
    saveMutation.mutate({ id: editingId, raw: form });
  }

  function startEdit(project: Project) {
    setEditingId(project.id);
    setFieldErrors({});
    setMutationError(null);
    setForm({
      title: project.title,
      system_code: project.system_code,
      status: project.status,
      priority: project.priority,
      start_date: project.start_date ?? '',
      target_end_date: project.target_end_date ?? '',
    });
  }

  function cancelEdit() {
    setEditingId(null);
    setFieldErrors({});
    setMutationError(null);
    setForm(EMPTY_FORM);
  }

  const totalHistoryPages = Math.max(
    1,
    Math.ceil((historyQuery.data?.totalCount ?? 0) / HISTORY_PAGE_SIZE),
  );

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {editingId ? 'Edit Project' : 'New Project'}
            </h2>
            <p className="text-xs text-slate-500">
              Track OPDS information systems, priorities, and target schedules.
            </p>
          </div>
          {editingId ? (
            <button
              type="button"
              onClick={cancelEdit}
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
          <div className="md:col-span-3">
            <label htmlFor="proj-title" className="block text-xs font-medium text-slate-700">
              Project Title
            </label>
            <input
              id="proj-title"
              type="text"
              value={form.title}
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="e.g., OPDS Document Management Portal"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
            {fieldErrors.title ? (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.title}</p>
            ) : null}
          </div>

          <div className="md:col-span-1">
            <label htmlFor="proj-code" className="block text-xs font-medium text-slate-700">
              System Code
            </label>
            <input
              id="proj-code"
              type="text"
              value={form.system_code}
              onChange={(e) => setForm((prev) => ({ ...prev, system_code: e.target.value }))}
              placeholder="OPDS-01"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
            {fieldErrors.system_code ? (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.system_code}</p>
            ) : null}
          </div>

          <div className="md:col-span-1">
            <label htmlFor="proj-status" className="block text-xs font-medium text-slate-700">
              Status
            </label>
            <select
              id="proj-status"
              value={form.status}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, status: e.target.value as ProjectStatus }))
              }
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {PROJECT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status.replace('_', ' ')}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-1">
            <label htmlFor="proj-priority" className="block text-xs font-medium text-slate-700">
              Priority
            </label>
            <select
              id="proj-priority"
              value={form.priority}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, priority: e.target.value as ProjectPriority }))
              }
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {PROJECT_PRIORITIES.map((priority) => (
                <option key={priority} value={priority}>
                  {priority}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="proj-start" className="block text-xs font-medium text-slate-700">
              Start Date
            </label>
            <input
              id="proj-start"
              type="date"
              value={form.start_date}
              onChange={(e) => setForm((prev) => ({ ...prev, start_date: e.target.value }))}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
            {fieldErrors.start_date ? (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.start_date}</p>
            ) : null}
          </div>

          <div className="md:col-span-2">
            <label htmlFor="proj-end" className="block text-xs font-medium text-slate-700">
              Target End Date
            </label>
            <input
              id="proj-end"
              type="date"
              value={form.target_end_date}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, target_end_date: e.target.value }))
              }
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
            {fieldErrors.target_end_date ? (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.target_end_date}</p>
            ) : null}
          </div>

          <div className="flex items-end md:col-span-2">
            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:bg-slate-300"
            >
              {saveMutation.isPending
                ? 'Saving...'
                : editingId
                  ? 'Update Project'
                  : 'Create Project'}
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">
            Active &amp; Planned Projects ({activeQuery.data?.length ?? 0})
          </h3>
        </div>

        {activeQuery.isLoading ? (
          <p className="text-sm text-slate-500">Loading projects...</p>
        ) : activeQuery.isError ? (
          <p className="text-sm text-red-600">
            {getErrorMessage(activeQuery.error, 'Failed to load active projects.')}
          </p>
        ) : (activeQuery.data?.length ?? 0) === 0 ? (
          <p className="text-sm text-slate-500">
            No active or planned projects yet. Create your first project above.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                <tr>
                  <th className="py-2.5 pr-4">System</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 pr-4">Priority</th>
                  <th className="py-2.5 pr-4">Schedule</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeQuery.data?.map((project) => (
                  <tr key={project.id}>
                    <td className="py-3 pr-4">
                      <p className="font-medium text-slate-900">{project.title}</p>
                      <p className="text-xs text-slate-500">{project.system_code}</p>
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE[project.status]}`}
                      >
                        {project.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${PRIORITY_BADGE[project.priority]}`}
                      >
                        {project.priority}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-600">
                      {formatIsoDate(project.start_date)} →{' '}
                      {formatIsoDate(project.target_end_date)}
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex gap-2">
                        <button
                          type="button"
                          onClick={() => startEdit(project)}
                          className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={archiveMutation.isPending}
                          onClick={() => archiveMutation.mutate(project.id)}
                          className="rounded-md border border-amber-200 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-50"
                        >
                          Archive
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">
            Completed &amp; Archived Projects ({historyQuery.data?.totalCount ?? 0})
          </h3>
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              disabled={historyPage <= 1}
              onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
              className="rounded-md border border-slate-200 px-2.5 py-1 font-medium text-slate-700 disabled:opacity-40"
            >
              Prev
            </button>
            <span className="text-slate-600">
              Page {historyPage} of {totalHistoryPages}
            </span>
            <button
              type="button"
              disabled={historyPage >= totalHistoryPages}
              onClick={() => setHistoryPage((p) => Math.min(totalHistoryPages, p + 1))}
              className="rounded-md border border-slate-200 px-2.5 py-1 font-medium text-slate-700 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>

        {historyQuery.isLoading ? (
          <p className="text-sm text-slate-500">Loading project history...</p>
        ) : historyQuery.isError ? (
          <p className="text-sm text-red-600">
            {getErrorMessage(historyQuery.error, 'Failed to load completed/archived projects.')}
          </p>
        ) : (historyQuery.data?.items.length ?? 0) === 0 ? (
          <p className="text-sm text-slate-500">No completed or archived projects yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                <tr>
                  <th className="py-2.5 pr-4">System</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 pr-4">Schedule</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {historyQuery.data?.items.map((project) => (
                  <tr key={project.id}>
                    <td className="py-3 pr-4">
                      <p className="font-medium text-slate-800">{project.title}</p>
                      <p className="text-xs text-slate-500">{project.system_code}</p>
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE[project.status]}`}
                      >
                        {project.status}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-600">
                      {formatIsoDate(project.start_date)} →{' '}
                      {formatIsoDate(project.target_end_date)}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => startEdit(project)}
                        className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Edit / Restore
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
