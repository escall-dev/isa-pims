import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  formatIsoDate,
  getTodayIsoDate,
  isDocumentOverdue,
} from '../../lib/dateUtils';
import { getErrorMessage } from '../../lib/queryClient';
import { queryKeys } from '../../lib/queryKeys';
import type {
  DocumentRouting,
  DocumentRoutingStatus,
  DocumentType,
} from '../../types/database';
import {
  archiveRoutingDocument,
  createRoutingDocument,
  fetchActiveRoutingDocuments,
  fetchArchivedRoutingDocuments,
  updateRoutingDocument,
} from './routingApi';
import {
  DOCUMENT_ROUTING_STATUSES,
  DOCUMENT_TYPES,
  validateRoutingForm,
  type RoutingFieldErrors,
  type RoutingFormRawInput,
} from './routingSchema';

const ARCHIVED_PAGE_SIZE = 5;

function makeEmptyForm(): RoutingFormRawInput {
  return {
    control_number: '',
    subject: '',
    document_type: 'memo',
    date_received: getTodayIsoDate(),
    due_date: '',
    pending_signatory: '',
    status: 'received',
    remarks: '',
  };
}

const STATUS_BADGE: Record<DocumentRoutingStatus, string> = {
  received: 'bg-slate-100 text-slate-700',
  for_action: 'bg-blue-100 text-blue-800',
  for_signature: 'bg-amber-100 text-amber-800',
  routed: 'bg-indigo-100 text-indigo-800',
  released: 'bg-emerald-100 text-emerald-800',
  archived: 'bg-zinc-200 text-zinc-700',
};

export function RoutingView() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<DocumentRoutingStatus | 'all'>('all');
  const [search, setSearch] = useState('');
  const [archivedPage, setArchivedPage] = useState(1);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<RoutingFormRawInput>(makeEmptyForm);
  const [fieldErrors, setFieldErrors] = useState<RoutingFieldErrors>({});
  const [mutationError, setMutationError] = useState<string | null>(null);

  const activeQuery = useQuery({
    queryKey: queryKeys.routing.active(statusFilter, search),
    queryFn: () => fetchActiveRoutingDocuments(statusFilter, search),
  });

  const archivedQuery = useQuery({
    queryKey: queryKeys.routing.archived(search, archivedPage, ARCHIVED_PAGE_SIZE),
    queryFn: () => fetchArchivedRoutingDocuments(search, archivedPage, ARCHIVED_PAGE_SIZE),
  });

  async function invalidateAll() {
    await Promise.all([
      qc.invalidateQueries({ queryKey: queryKeys.routing.all }),
      qc.invalidateQueries({ queryKey: queryKeys.dashboard.summary }),
    ]);
  }

  const saveMutation = useMutation({
    mutationFn: async (payload: { id: string | null; raw: RoutingFormRawInput }) => {
      const validation = validateRoutingForm(payload.raw);
      if (!validation.success) {
        setFieldErrors(validation.errors);
        throw new Error('VALIDATION_FAILED');
      }
      setFieldErrors({});
      if (payload.id) {
        return updateRoutingDocument(payload.id, validation.data);
      }
      return createRoutingDocument(validation.data);
    },
    onSuccess: async () => {
      setMutationError(null);
      setEditingId(null);
      setForm(makeEmptyForm());
      await invalidateAll();
    },
    onError: (error) => {
      if (error instanceof Error && error.message === 'VALIDATION_FAILED') {
        return;
      }
      setMutationError(getErrorMessage(error, 'Failed to save document record.'));
    },
  });

  const archiveMutation = useMutation({
    mutationFn: archiveRoutingDocument,
    onSuccess: async () => {
      setMutationError(null);
      await invalidateAll();
    },
    onError: (error) => {
      setMutationError(getErrorMessage(error, 'Failed to archive document.'));
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMutationError(null);
    saveMutation.mutate({ id: editingId, raw: form });
  }

  function startEdit(doc: DocumentRouting) {
    setEditingId(doc.id);
    setFieldErrors({});
    setMutationError(null);
    setForm({
      control_number: doc.control_number,
      subject: doc.subject,
      document_type: doc.document_type,
      date_received: doc.date_received,
      due_date: doc.due_date ?? '',
      pending_signatory: doc.pending_signatory ?? '',
      status: doc.status,
      remarks: doc.remarks ?? '',
    });
  }

  const todayIso = getTodayIsoDate();
  const totalArchivedPages = Math.max(
    1,
    Math.ceil((archivedQuery.data?.totalCount ?? 0) / ARCHIVED_PAGE_SIZE),
  );

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {editingId ? 'Edit Routed Document' : 'Log Routed Document'}
            </h2>
            <p className="text-xs text-slate-500">
              Track OPDS memos, endorsements, pending signatories, and due dates.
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
            <label htmlFor="doc-ctrl" className="block text-xs font-medium text-slate-700">
              Control Number
            </label>
            <input
              id="doc-ctrl"
              type="text"
              value={form.control_number}
              onChange={(e) => setForm((prev) => ({ ...prev, control_number: e.target.value }))}
              placeholder="OPDS-2027-0001"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
            {fieldErrors.control_number ? (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.control_number}</p>
            ) : null}
          </div>

          <div className="md:col-span-4">
            <label htmlFor="doc-subject" className="block text-xs font-medium text-slate-700">
              Subject
            </label>
            <input
              id="doc-subject"
              type="text"
              value={form.subject}
              onChange={(e) => setForm((prev) => ({ ...prev, subject: e.target.value }))}
              placeholder="Subject of memo, letter, or endorsement"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
            {fieldErrors.subject ? (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.subject}</p>
            ) : null}
          </div>

          <div className="md:col-span-1">
            <label htmlFor="doc-type" className="block text-xs font-medium text-slate-700">
              Type
            </label>
            <select
              id="doc-type"
              value={form.document_type}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, document_type: e.target.value as DocumentType }))
              }
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {DOCUMENT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-1">
            <label htmlFor="doc-status" className="block text-xs font-medium text-slate-700">
              Status
            </label>
            <select
              id="doc-status"
              value={form.status}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  status: e.target.value as DocumentRoutingStatus,
                }))
              }
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {DOCUMENT_ROUTING_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status.replace('_', ' ')}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="doc-received" className="block text-xs font-medium text-slate-700">
              Date Received
            </label>
            <input
              id="doc-received"
              type="date"
              value={form.date_received}
              onChange={(e) => setForm((prev) => ({ ...prev, date_received: e.target.value }))}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
            {fieldErrors.date_received ? (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.date_received}</p>
            ) : null}
          </div>

          <div className="md:col-span-2">
            <label htmlFor="doc-due" className="block text-xs font-medium text-slate-700">
              Due Date
            </label>
            <input
              id="doc-due"
              type="date"
              value={form.due_date}
              onChange={(e) => setForm((prev) => ({ ...prev, due_date: e.target.value }))}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
            {fieldErrors.due_date ? (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.due_date}</p>
            ) : null}
          </div>

          <div className="md:col-span-2">
            <label htmlFor="doc-signatory" className="block text-xs font-medium text-slate-700">
              Pending Signatory
            </label>
            <input
              id="doc-signatory"
              type="text"
              value={form.pending_signatory}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, pending_signatory: e.target.value }))
              }
              placeholder="e.g., Division Chief / Director"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="doc-remarks" className="block text-xs font-medium text-slate-700">
              Remarks
            </label>
            <input
              id="doc-remarks"
              type="text"
              value={form.remarks}
              onChange={(e) => setForm((prev) => ({ ...prev, remarks: e.target.value }))}
              placeholder="Action notes or routing status"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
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
                  ? 'Update Document'
                  : 'Log Document'}
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Active Routing Queue ({activeQuery.data?.length ?? 0})
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setArchivedPage(1);
              }}
              placeholder="Search control no. or subject..."
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />
            <select
              aria-label="Filter routing status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as DocumentRoutingStatus | 'all')
              }
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              <option value="all">All Active Statuses</option>
              {DOCUMENT_ROUTING_STATUSES.filter((s) => s !== 'archived').map((status) => (
                <option key={status} value={status}>
                  {status.replace('_', ' ')}
                </option>
              ))}
            </select>
          </div>
        </div>

        {activeQuery.isLoading ? (
          <p className="text-sm text-slate-500">Loading documents...</p>
        ) : activeQuery.isError ? (
          <p className="text-sm text-red-600">
            {getErrorMessage(activeQuery.error, 'Failed to load routing documents.')}
          </p>
        ) : (activeQuery.data?.length ?? 0) === 0 ? (
          <p className="text-sm text-slate-500">No active documents match your filters.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                <tr>
                  <th className="py-2.5 pr-4">Control No. &amp; Subject</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 pr-4">Signatory</th>
                  <th className="py-2.5 pr-4">Received / Due</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeQuery.data?.map((doc) => {
                  const overdue = isDocumentOverdue(doc.due_date, doc.status, todayIso);
                  return (
                    <tr key={doc.id} className={overdue ? 'bg-red-50/40' : undefined}>
                      <td className="py-3 pr-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-slate-800">
                            {doc.control_number}
                          </span>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
                            {doc.document_type}
                          </span>
                          {overdue ? (
                            <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                              Overdue
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 font-medium text-slate-900">{doc.subject}</p>
                        {doc.remarks ? (
                          <p className="mt-0.5 text-xs text-slate-500">{doc.remarks}</p>
                        ) : null}
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE[doc.status]}`}
                        >
                          {doc.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-700">
                        {doc.pending_signatory ?? '—'}
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-600">
                        <div>In: {formatIsoDate(doc.date_received)}</div>
                        <div className={overdue ? 'font-semibold text-red-700' : undefined}>
                          Due: {formatIsoDate(doc.due_date)}
                        </div>
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex gap-2">
                          <button
                            type="button"
                            onClick={() => startEdit(doc)}
                            className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={archiveMutation.isPending}
                            onClick={() => archiveMutation.mutate(doc.id)}
                            className="rounded-md border border-amber-200 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-50"
                          >
                            Archive
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">
            Archived Documents ({archivedQuery.data?.totalCount ?? 0})
          </h3>
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              disabled={archivedPage <= 1}
              onClick={() => setArchivedPage((p) => Math.max(1, p - 1))}
              className="rounded-md border border-slate-200 px-2.5 py-1 font-medium text-slate-700 disabled:opacity-40"
            >
              Prev
            </button>
            <span className="text-slate-600">
              Page {archivedPage} of {totalArchivedPages}
            </span>
            <button
              type="button"
              disabled={archivedPage >= totalArchivedPages}
              onClick={() => setArchivedPage((p) => Math.min(totalArchivedPages, p + 1))}
              className="rounded-md border border-slate-200 px-2.5 py-1 font-medium text-slate-700 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>

        {archivedQuery.isLoading ? (
          <p className="text-sm text-slate-500">Loading archived documents...</p>
        ) : archivedQuery.isError ? (
          <p className="text-sm text-red-600">
            {getErrorMessage(archivedQuery.error, 'Failed to load archived documents.')}
          </p>
        ) : (archivedQuery.data?.items.length ?? 0) === 0 ? (
          <p className="text-sm text-slate-500">No archived documents found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                <tr>
                  <th className="py-2.5 pr-4">Control No. &amp; Subject</th>
                  <th className="py-2.5 pr-4">Received</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {archivedQuery.data?.items.map((doc) => (
                  <tr key={doc.id}>
                    <td className="py-3 pr-4">
                      <span className="font-mono text-xs font-semibold text-slate-700">
                        {doc.control_number}
                      </span>
                      <p className="text-sm text-slate-800">{doc.subject}</p>
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-600">
                      {formatIsoDate(doc.date_received)}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => startEdit(doc)}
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
