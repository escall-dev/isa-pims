import { supabase } from '../../lib/supabase';
import type {
  DocumentRouting,
  DocumentRoutingStatus,
} from '../../types/database';
import type { RoutingFormData } from './routingSchema';

const ROUTING_COLUMNS =
  'id, user_id, control_number, subject, document_type, date_received, due_date, pending_signatory, status, remarks, created_at, updated_at';

export interface PaginatedRoutingResult {
  items: DocumentRouting[];
  totalCount: number;
}

function requireClient() {
  if (!supabase) {
    throw new Error('Supabase client is not configured.');
  }
  return supabase;
}

/**
 * Strips PostgREST filter syntax characters so search terms cannot break `.or()`.
 */
function sanitizeSearchTerm(raw: string): string {
  return raw.trim().replace(/[(),%]/g, '');
}

export async function fetchActiveRoutingDocuments(
  statusFilter: DocumentRoutingStatus | 'all',
  search: string,
): Promise<DocumentRouting[]> {
  const client = requireClient();
  let query = client
    .from('document_routing')
    .select(ROUTING_COLUMNS)
    .neq('status', 'archived')
    .order('due_date', { ascending: true, nullsFirst: false })
    .order('date_received', { ascending: false });

  if (statusFilter !== 'all' && statusFilter !== 'archived') {
    query = query.eq('status', statusFilter);
  }

  const term = sanitizeSearchTerm(search);
  if (term.length > 0) {
    query = query.or(
      `control_number.ilike.%${term}%,subject.ilike.%${term}%`,
    );
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message);
  }
  return data;
}

export async function fetchArchivedRoutingDocuments(
  search: string,
  page: number,
  pageSize: number,
): Promise<PaginatedRoutingResult> {
  const client = requireClient();
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = client
    .from('document_routing')
    .select(ROUTING_COLUMNS, { count: 'exact' })
    .eq('status', 'archived')
    .order('updated_at', { ascending: false })
    .range(from, to);

  const term = sanitizeSearchTerm(search);
  if (term.length > 0) {
    query = query.or(
      `control_number.ilike.%${term}%,subject.ilike.%${term}%`,
    );
  }

  const { data, error, count } = await query;
  if (error) {
    throw new Error(error.message);
  }

  return {
    items: data,
    totalCount: count ?? 0,
  };
}

export async function createRoutingDocument(
  payload: RoutingFormData,
): Promise<DocumentRouting> {
  const client = requireClient();
  const { data, error } = await client
    .from('document_routing')
    .insert({
      control_number: payload.control_number,
      subject: payload.subject,
      document_type: payload.document_type,
      date_received: payload.date_received,
      due_date: payload.due_date,
      pending_signatory: payload.pending_signatory,
      status: payload.status,
      remarks: payload.remarks,
    })
    .select(ROUTING_COLUMNS)
    .single();

  if (error) {
    throw new Error(error.message);
  }
  return data;
}

export async function updateRoutingDocument(
  id: string,
  payload: RoutingFormData,
): Promise<DocumentRouting> {
  const client = requireClient();
  const { data, error } = await client
    .from('document_routing')
    .update({
      control_number: payload.control_number,
      subject: payload.subject,
      document_type: payload.document_type,
      date_received: payload.date_received,
      due_date: payload.due_date,
      pending_signatory: payload.pending_signatory,
      status: payload.status,
      remarks: payload.remarks,
    })
    .eq('id', id)
    .select(ROUTING_COLUMNS)
    .single();

  if (error) {
    throw new Error(error.message);
  }
  return data;
}

export async function archiveRoutingDocument(
  id: string,
): Promise<DocumentRouting> {
  const client = requireClient();
  const { data, error } = await client
    .from('document_routing')
    .update({ status: 'archived' })
    .eq('id', id)
    .select(ROUTING_COLUMNS)
    .single();

  if (error) {
    throw new Error(error.message);
  }
  return data;
}
