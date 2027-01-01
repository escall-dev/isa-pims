import { removeMovObjects } from '../../lib/storage';
import { supabase } from '../../lib/supabase';
import type { CutoffPeriod, DailyLog, MovFile } from '../../types/database';
import type { DailyLogFormData } from './dailyLogSchema';

export interface DailyLogWithRelations extends DailyLog {
  projects: {
    id: string;
    title: string;
    system_code: string;
  } | null;
  ipcr_targets: {
    id: string;
    semester_label: string;
    mfo_category: string;
    target_description: string;
  } | null;
  mov_files: MovFile[];
}

export interface DailyLogFilters {
  cutoff: CutoffPeriod | 'all';
  fromDate: string;
  toDate: string;
  projectId: string;
  ipcrTargetId: string;
}

const DAILY_LOG_JOIN_COLUMNS =
  'id, user_id, project_id, ipcr_target_id, log_date, raw_note, formal_output, cutoff_period, created_at, updated_at, projects(id, title, system_code), ipcr_targets(id, semester_label, mfo_category, target_description), mov_files(id, user_id, daily_log_id, storage_path, file_name, mime_type, file_size_bytes, created_at)';

const DAILY_LOG_COLUMNS =
  'id, user_id, project_id, ipcr_target_id, log_date, raw_note, formal_output, cutoff_period, created_at, updated_at';

function requireClient() {
  if (!supabase) {
    throw new Error('Supabase client is not configured.');
  }
  return supabase;
}

export async function fetchDailyLogs(
  filters: DailyLogFilters,
): Promise<DailyLogWithRelations[]> {
  const client = requireClient();
  let query = client
    .from('daily_logs')
    .select(DAILY_LOG_JOIN_COLUMNS)
    .order('log_date', { ascending: false })
    .order('created_at', { ascending: false });

  if (filters.cutoff !== 'all') {
    query = query.eq('cutoff_period', filters.cutoff);
  }
  if (filters.fromDate.trim().length > 0) {
    query = query.gte('log_date', filters.fromDate.trim());
  }
  if (filters.toDate.trim().length > 0) {
    query = query.lte('log_date', filters.toDate.trim());
  }
  if (filters.projectId.trim().length > 0) {
    query = query.eq('project_id', filters.projectId.trim());
  }
  if (filters.ipcrTargetId.trim().length > 0) {
    query = query.eq('ipcr_target_id', filters.ipcrTargetId.trim());
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message);
  }
  return data;
}

export async function createDailyLog(
  payload: DailyLogFormData,
): Promise<DailyLog> {
  const client = requireClient();
  const { data, error } = await client
    .from('daily_logs')
    .insert({
      log_date: payload.log_date,
      project_id: payload.project_id,
      ipcr_target_id: payload.ipcr_target_id,
      raw_note: payload.raw_note,
      formal_output: payload.formal_output,
      cutoff_period: payload.cutoff_period,
    })
    .select(DAILY_LOG_COLUMNS)
    .single();

  if (error) {
    throw new Error(error.message);
  }
  return data;
}

export async function updateDailyLog(
  id: string,
  payload: DailyLogFormData,
): Promise<DailyLog> {
  const client = requireClient();
  const { data, error } = await client
    .from('daily_logs')
    .update({
      log_date: payload.log_date,
      project_id: payload.project_id,
      ipcr_target_id: payload.ipcr_target_id,
      raw_note: payload.raw_note,
      formal_output: payload.formal_output,
      cutoff_period: payload.cutoff_period,
    })
    .eq('id', id)
    .select(DAILY_LOG_COLUMNS)
    .single();

  if (error) {
    throw new Error(error.message);
  }
  return data;
}

/**
 * Orphan-safe daily log deletion:
 * 1. Fetch all linked mov_files storage paths.
 * 2. Delete all linked storage objects from mov-vault first.
 * 3. Delete the daily_logs row (cascades mov_files metadata rows).
 */
export async function deleteDailyLogWithMovCleanup(id: string): Promise<void> {
  const client = requireClient();

  const { data: linkedFiles, error: fetchError } = await client
    .from('mov_files')
    .select('storage_path')
    .eq('daily_log_id', id);

  if (fetchError) {
    throw new Error(fetchError.message);
  }

  const paths = linkedFiles.map((item) => item.storage_path);
  if (paths.length > 0) {
    await removeMovObjects(paths);
  }

  const { error: deleteError } = await client
    .from('daily_logs')
    .delete()
    .eq('id', id);

  if (deleteError) {
    throw new Error(deleteError.message);
  }
}
