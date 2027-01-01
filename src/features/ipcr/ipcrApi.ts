import { supabase } from '../../lib/supabase';
import type { IpcrTarget } from '../../types/database';
import type { IpcrFormData } from './ipcrSchema';

const IPCR_COLUMNS =
  'id, user_id, semester_label, mfo_category, target_description, target_count, current_count, created_at, updated_at';

function requireClient() {
  if (!supabase) {
    throw new Error('Supabase client is not configured.');
  }
  return supabase;
}

export async function fetchIpcrTargets(): Promise<IpcrTarget[]> {
  const client = requireClient();
  const { data, error } = await client
    .from('ipcr_targets')
    .select(IPCR_COLUMNS)
    .order('semester_label', { ascending: false })
    .order('mfo_category', { ascending: true })
    .order('created_at', { ascending: true });

  if (error) {
    throw new Error(error.message);
  }
  return data;
}

export async function createIpcrTarget(payload: IpcrFormData): Promise<IpcrTarget> {
  const client = requireClient();
  const { data, error } = await client
    .from('ipcr_targets')
    .insert({
      semester_label: payload.semester_label,
      mfo_category: payload.mfo_category,
      target_description: payload.target_description,
      target_count: payload.target_count,
      current_count: payload.current_count,
    })
    .select(IPCR_COLUMNS)
    .single();

  if (error) {
    throw new Error(error.message);
  }
  return data;
}

export async function updateIpcrTarget(
  id: string,
  payload: IpcrFormData,
): Promise<IpcrTarget> {
  const client = requireClient();
  const { data, error } = await client
    .from('ipcr_targets')
    .update({
      semester_label: payload.semester_label,
      mfo_category: payload.mfo_category,
      target_description: payload.target_description,
      target_count: payload.target_count,
      current_count: payload.current_count,
    })
    .eq('id', id)
    .select(IPCR_COLUMNS)
    .single();

  if (error) {
    throw new Error(error.message);
  }
  return data;
}

export async function updateIpcrCurrentCount(
  id: string,
  nextCount: number,
): Promise<IpcrTarget> {
  const client = requireClient();
  const safeCount = Math.max(0, Math.trunc(nextCount));
  const { data, error } = await client
    .from('ipcr_targets')
    .update({ current_count: safeCount })
    .eq('id', id)
    .select(IPCR_COLUMNS)
    .single();

  if (error) {
    throw new Error(error.message);
  }
  return data;
}

export async function deleteIpcrTarget(id: string): Promise<void> {
  const client = requireClient();
  const { error } = await client.from('ipcr_targets').delete().eq('id', id);
  if (error) {
    throw new Error(error.message);
  }
}
