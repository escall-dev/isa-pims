import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getTodayIsoDate } from '../../lib/dateUtils';
import { getErrorMessage } from '../../lib/queryClient';
import { queryKeys } from '../../lib/queryKeys';
import { fetchIpcrTargets } from '../ipcr/ipcrApi';
import { fetchProjectOptions } from '../projects/projectApi';
import { createDailyLog } from './dailyLogApi';
import {
  deriveCutoffPeriod,
  validateDailyLogForm,
  type DailyLogFieldErrors,
  type DailyLogFormRawInput,
} from './dailyLogSchema';

interface QuickLogDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated?: () => void;
}

function makeInitialForm(): DailyLogFormRawInput {
  return {
    log_date: getTodayIsoDate(),
    project_id: '',
    ipcr_target_id: '',
    raw_note: '',
    formal_output: '',
  };
}

export function QuickLogDrawer({
  isOpen,
  onClose,
  onCreated,
}: QuickLogDrawerProps) {
  const qc = useQueryClient();
  const noteRef = useRef<HTMLTextAreaElement | null>(null);
  const [form, setForm] = useState<DailyLogFormRawInput>(makeInitialForm);
  const [fieldErrors, setFieldErrors] = useState<DailyLogFieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  const projectsQuery = useQuery({
    queryKey: queryKeys.projects.options(),
    queryFn: fetchProjectOptions,
    enabled: isOpen,
  });

  const ipcrQuery = useQuery({
    queryKey: queryKeys.ipcr.list(),
    queryFn: fetchIpcrTargets,
    enabled: isOpen,
  });

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    noteRef.current?.focus();

    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const createMutation = useMutation({
    mutationFn: async (raw: DailyLogFormRawInput) => {
      const validation = validateDailyLogForm(raw);
      if (!validation.success) {
        setFieldErrors(validation.errors);
        throw new Error('VALIDATION_FAILED');
      }
      setFieldErrors({});
      return createDailyLog(validation.data);
    },
    onSuccess: async () => {
      setSubmitError(null);
      setForm(makeInitialForm());
      await qc.invalidateQueries({ queryKey: queryKeys.logs.all });
      onCreated?.();
      onClose();
    },
    onError: (error) => {
      if (error instanceof Error && error.message === 'VALIDATION_FAILED') {
        return;
      }
      setSubmitError(getErrorMessage(error, 'Failed to save daily log.'));
    },
  });

  function submitForm() {
    setSubmitError(null);
    createMutation.mutate(form);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    submitForm();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      submitForm();
    }
  }

  if (!isOpen) {
    return null;
  }

  const derivedCutoff = deriveCutoffPeriod(form.log_date);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-log-title"
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40"
    >
      <div className="flex h-full w-full max-w-lg flex-col bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="quick-log-title" className="text-base font-bold text-slate-900">
              Quick Daily Log
            </h2>
            <p className="text-xs text-slate-500">
              Press Ctrl+Enter to save · Esc to close
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Close
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          onKeyDown={handleKeyDown}
          noValidate
          className="flex-1 space-y-4 overflow-y-auto px-6 py-5"
        >
          {submitError ? (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
            >
              {submitError}
            </div>
          ) : null}

          <div className="flex items-end gap-3">
            <div className="flex-1">
              <label htmlFor="ql-date" className="block text-xs font-medium text-slate-700">
                Log Date
              </label>
              <input
                id="ql-date"
                type="date"
                value={form.log_date}
                onChange={(e) => setForm((prev) => ({ ...prev, log_date: e.target.value }))}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
              {fieldErrors.log_date ? (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.log_date}</p>
              ) : null}
            </div>
            <span className="mb-1 rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800">
              {derivedCutoff === 'first_half' ? '1st Half (1–15)' : '2nd Half (16–31)'}
            </span>
          </div>

          <div>
            <label htmlFor="ql-note" className="block text-xs font-medium text-slate-700">
              Raw Accomplishment Note
            </label>
            <textarea
              ref={noteRef}
              id="ql-note"
              rows={4}
              value={form.raw_note}
              onChange={(e) => setForm((prev) => ({ ...prev, raw_note: e.target.value }))}
              placeholder="What did you work on or complete today?"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
            {fieldErrors.raw_note ? (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.raw_note}</p>
            ) : null}
          </div>

          <div>
            <label htmlFor="ql-formal" className="block text-xs font-medium text-slate-700">
              Formal Output Statement (Optional)
            </label>
            <textarea
              id="ql-formal"
              rows={3}
              value={form.formal_output}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, formal_output: e.target.value }))
              }
              placeholder="Formal OPDS accomplishment phrasing (optional)"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="ql-project" className="block text-xs font-medium text-slate-700">
              Linked Project (Optional)
            </label>
            <select
              id="ql-project"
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

          <div>
            <label htmlFor="ql-ipcr" className="block text-xs font-medium text-slate-700">
              Linked IPCR Target (Optional)
            </label>
            <select
              id="ql-ipcr"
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

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:bg-slate-300"
            >
              {createMutation.isPending ? 'Saving...' : 'Save Log'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
