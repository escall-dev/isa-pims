import { supabase } from '../../lib/supabase';
import type { CalendarBlock } from '../../types/database';
import type { CalendarBlockFormData } from './calendarBlockSchema';

export interface CalendarBlockWithProject extends CalendarBlock {
  projects: {
    id: string;
    title: string;
    system_code: string;
  } | null;
}

const CALENDAR_JOIN_COLUMNS =
  'id, user_id, external_event_id, title, start_time, end_time, source_type, project_id, synced_at, created_at, updated_at, projects(id, title, system_code)';

const CALENDAR_COLUMNS =
  'id, user_id, external_event_id, title, start_time, end_time, source_type, project_id, synced_at, created_at, updated_at';

function requireClient() {
  if (!supabase) {
    throw new Error('Supabase client is not configured.');
  }
  return supabase;
}

export async function fetchCalendarBlocksInRange(
  rangeStartIso: string,
  rangeEndIso: string,
): Promise<CalendarBlockWithProject[]> {
  const client = requireClient();
  const { data, error } = await client
    .from('calendar_blocks')
    .select(CALENDAR_JOIN_COLUMNS)
    .gte('start_time', rangeStartIso)
    .lte('start_time', rangeEndIso)
    .order('start_time', { ascending: true });

  if (error) {
    throw new Error(error.message);
  }
  return data;
}

export async function createScheduleBlock(
  payload: CalendarBlockFormData,
): Promise<CalendarBlock> {
  const client = requireClient();
  const { data, error } = await client
    .from('calendar_blocks')
    .insert({
      title: payload.title,
      start_time: payload.start_time,
      end_time: payload.end_time,
      source_type: 'manual',
      project_id: payload.project_id,
    })
    .select(CALENDAR_COLUMNS)
    .single();

  if (error) {
    throw new Error(error.message);
  }
  return data;
}

export async function updateScheduleBlock(
  id: string,
  payload: CalendarBlockFormData,
): Promise<CalendarBlock> {
  const client = requireClient();
  const { data, error } = await client
    .from('calendar_blocks')
    .update({
      title: payload.title,
      start_time: payload.start_time,
      end_time: payload.end_time,
      project_id: payload.project_id,
    })
    .eq('id', id)
    .select(CALENDAR_COLUMNS)
    .single();

  if (error) {
    throw new Error(error.message);
  }
  return data;
}

export async function deleteScheduleBlock(id: string): Promise<void> {
  const client = requireClient();
  const { error } = await client
    .from('calendar_blocks')
    .delete()
    .eq('id', id);

  if (error) {
    throw new Error(error.message);
  }
}
