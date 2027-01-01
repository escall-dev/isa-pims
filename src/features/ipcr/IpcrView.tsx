import { useMemo, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getErrorMessage } from '../../lib/queryClient';
import { queryKeys } from '../../lib/queryKeys';
import type { IpcrTarget } from '../../types/database';
import {
  createIpcrTarget,
  deleteIpcrTarget,
  fetchIpcrTargets,
  updateIpcrCurrentCount,
  updateIpcrTarget,
} from './ipcrApi';
import {
  calculateOverallIpcrCompletionPct,
  calculateTargetCompletionPct,
  validateIpcrForm,
  type IpcrFieldErrors,
  type IpcrFormRawInput,
} from './ipcrSchema';

const EMPTY_FORM: IpcrFormRawInput = {
  semester_label: '1st Semester 2027',
  mfo_category: '',
  target_description: '',
  target_count: '1',
  current_count: '0',
};

export function IpcrView() {
  const qc = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<IpcrFormRawInput>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<IpcrFieldErrors>({});
  const [mutationError, setMutationError] = useState<string | null>(null);

  const ipcrQuery = useQuery({
    queryKey: queryKeys.ipcr.list(),
    queryFn: fetchIpcrTargets,
  });

  async function invalidateAll() {
    await Promise.all([
      qc.invalidateQueries({ queryKey: queryKeys.ipcr.all }),
      qc.invalidateQueries({ queryKey: queryKeys.dashboard.summary }),
    ]);
  }

  const saveMutation = useMutation({
    mutationFn: async (payload: { id: string | null; raw: IpcrFormRawInput }) => {
      const validation = validateIpcrForm(payload.raw);
      if (!validation.success) {
        setFieldErrors(validation.errors);
        throw new Error('VALIDATION_FAILED');
      }
      setFieldErrors({});
      if (payload.id) {
        return updateIpcrTarget(payload.id, validation.data);
      }
      return createIpcrTarget(validation.data);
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
      setMutationError(getErrorMessage(error, 'Failed to save IPCR target.'));
    },
  });

  const countMutation = useMutation({
    mutationFn: (payload: { id: string; nextCount: number }) =>
      updateIpcrCurrentCount(payload.id, payload.nextCount),
    onSuccess: async () => {
      setMutationError(null);
      await invalidateAll();
    },
    onError: (error) => {
      setMutationError(getErrorMessage(error, 'Failed to update counter.'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteIpcrTarget,
    onSuccess: async () => {
      setMutationError(null);
      await invalidateAll();
    },
    onError: (error) => {
      setMutationError(getErrorMessage(error, 'Failed to delete IPCR target.'));
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMutationError(null);
    saveMutation.mutate({ id: editingId, raw: form });
  }

  function startEdit(target: IpcrTarget) {
    setEditingId(target.id);
    setFieldErrors({});
    setMutationError(null);
    setForm({
      semester_label: target.semester_label,
      mfo_category: target.mfo_category,
      target_description: target.target_description,
      target_count: String(target.target_count),
      current_count: String(target.current_count),
    });
  }

  const grouped = useMemo(() => {
    const semesters = new Map<string, Map<string, IpcrTarget[]>>();
    for (const item of ipcrQuery.data ?? []) {
      let mfoMap = semesters.get(item.semester_label);
      if (!mfoMap) {
        mfoMap = new Map<string, IpcrTarget[]>();
        semesters.set(item.semester_label, mfoMap);
      }
      const list = mfoMap.get(item.mfo_category) ?? [];
      list.push(item);
      mfoMap.set(item.mfo_category, list);
    }
    return semesters;
  }, [ipcrQuery.data]);

  const totals = useMemo(() => {
    const items = ipcrQuery.data ?? [];
    let totalTarget = 0;
    let totalCurrent = 0;
    for (const item of items) {
      totalTarget += item.target_count;
      totalCurrent += item.current_count;
    }
    return {
      totalTarget,
      totalCurrent,
      overallPct: calculateOverallIpcrCompletionPct(items),
    };
  }, [ipcrQuery.data]);

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {editingId ? 'Edit IPCR Target' : 'New IPCR Target'}
            </h2>
            <p className="text-xs text-slate-500">
              Register semestral MFO targets and monitor accomplishment counts.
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
            <label htmlFor="ipcr-sem" className="block text-xs font-medium text-slate-700">
              Semester Label
            </label>
            <input
              id="ipcr-sem"
              type="text"
              value={form.semester_label}
              onChange={(e) => setForm((prev) => ({ ...prev, semester_label: e.target.value }))}
              placeholder="1st Semester 2027"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
            {fieldErrors.semester_label ? (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.semester_label}</p>
            ) : null}
          </div>

          <div className="md:col-span-2">
            <label htmlFor="ipcr-mfo" className="block text-xs font-medium text-slate-700">
              MFO Category
            </label>
            <input
              id="ipcr-mfo"
              type="text"
              value={form.mfo_category}
              onChange={(e) => setForm((prev) => ({ ...prev, mfo_category: e.target.value }))}
              placeholder="e.g., Core Function — Systems Development"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
            {fieldErrors.mfo_category ? (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.mfo_category}</p>
            ) : null}
          </div>

          <div className="md:col-span-1">
            <label htmlFor="ipcr-target" className="block text-xs font-medium text-slate-700">
              Target Count
            </label>
            <input
              id="ipcr-target"
              type="number"
              min={0}
              step={1}
              value={form.target_count}
              onChange={(e) => setForm((prev) => ({ ...prev, target_count: e.target.value }))}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
            {fieldErrors.target_count ? (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.target_count}</p>
            ) : null}
          </div>

          <div className="md:col-span-1">
            <label htmlFor="ipcr-current" className="block text-xs font-medium text-slate-700">
              Current Count
            </label>
            <input
              id="ipcr-current"
              type="number"
              min={0}
              step={1}
              value={form.current_count}
              onChange={(e) => setForm((prev) => ({ ...prev, current_count: e.target.value }))}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
            {fieldErrors.current_count ? (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.current_count}</p>
            ) : null}
          </div>

          <div className="md:col-span-4">
            <label htmlFor="ipcr-desc" className="block text-xs font-medium text-slate-700">
              Target Description
            </label>
            <input
              id="ipcr-desc"
              type="text"
              value={form.target_description}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, target_description: e.target.value }))
              }
              placeholder="Describe the measurable output / success indicator"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
            {fieldErrors.target_description ? (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.target_description}</p>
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
                  ? 'Update Target'
                  : 'Add IPCR Target'}
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <h3 className="text-sm font-semibold text-slate-900">
            IPCR Targets by Semester &amp; MFO
          </h3>
          <div className="flex items-center gap-4 text-xs text-slate-600">
            <span>
              Total Completed: <strong className="text-slate-900">{totals.totalCurrent}</strong> /{' '}
              <strong className="text-slate-900">{totals.totalTarget}</strong>
            </span>
            <span className="rounded-full bg-blue-50 px-2.5 py-1 font-semibold text-blue-800">
              Weighted Rate: {totals.overallPct}%
            </span>
          </div>
        </div>

        {ipcrQuery.isLoading ? (
          <p className="text-sm text-slate-500">Loading IPCR targets...</p>
        ) : ipcrQuery.isError ? (
          <p className="text-sm text-red-600">
            {getErrorMessage(ipcrQuery.error, 'Failed to load IPCR targets.')}
          </p>
        ) : grouped.size === 0 ? (
          <p className="text-sm text-slate-500">No IPCR targets registered yet.</p>
        ) : (
          <div className="space-y-6">
            {Array.from(grouped.entries()).map(([semester, mfoMap]) => {
              const semItems = Array.from(mfoMap.values()).flat();
              const semPct = calculateOverallIpcrCompletionPct(semItems);

              return (
                <div key={semester} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold tracking-wide text-slate-700 uppercase">
                      {semester}
                    </h4>
                    <span className="text-xs font-medium text-slate-600">
                      Semester Weighted Completion: {semPct}%
                    </span>
                  </div>

                  {Array.from(mfoMap.entries()).map(([mfo, items]) => (
                    <div
                      key={`${semester}-${mfo}`}
                      className="rounded-lg border border-slate-200 bg-slate-50/60 p-4"
                    >
                      <p className="mb-3 text-xs font-semibold text-slate-800">{mfo}</p>
                      <div className="space-y-2.5">
                        {items.map((item) => {
                          const pct = calculateTargetCompletionPct(
                            item.current_count,
                            item.target_count,
                          );
                          const barWidth = Math.min(100, pct);
                          return (
                            <div
                              key={item.id}
                              className="rounded-lg border border-slate-200 bg-white p-3.5"
                            >
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="min-w-0 flex-1">
                                  <p className="text-sm font-medium text-slate-900">
                                    {item.target_description}
                                  </p>
                                  <div className="mt-2 flex items-center gap-3">
                                    <div className="h-2 w-40 overflow-hidden rounded-full bg-slate-100">
                                      <div
                                        className={`h-full rounded-full ${
                                          pct >= 100 ? 'bg-emerald-600' : 'bg-blue-600'
                                        }`}
                                        style={{ width: `${barWidth}%` }}
                                      />
                                    </div>
                                    <span className="text-xs font-semibold text-slate-700">
                                      {item.current_count} / {item.target_count} ({pct}%)
                                    </span>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={
                                      countMutation.isPending || item.current_count <= 0
                                    }
                                    onClick={() =>
                                      countMutation.mutate({
                                        id: item.id,
                                        nextCount: item.current_count - 1,
                                      })
                                    }
                                    className="rounded border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                                  >
                                    -1
                                  </button>
                                  <button
                                    type="button"
                                    disabled={countMutation.isPending}
                                    onClick={() =>
                                      countMutation.mutate({
                                        id: item.id,
                                        nextCount: item.current_count + 1,
                                      })
                                    }
                                    className="rounded border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-800 hover:bg-blue-100"
                                  >
                                    +1
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => startEdit(item)}
                                    className="rounded border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    disabled={deleteMutation.isPending}
                                    onClick={() => deleteMutation.mutate(item.id)}
                                    className="rounded border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                                  >
                                    Delete
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
