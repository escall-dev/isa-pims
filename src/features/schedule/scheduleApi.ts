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

export interface GoogleSyncStatusResponse {
  configured: boolean;
  connected: boolean;
  last_synced_at: string | null;
  error?: string;
}

export interface GoogleConnectResponse {
  configured: boolean;
  authUrl?: string;
  error?: string;
}

export interface GoogleSyncRunResponse {
  configured: boolean;
  connected: boolean;
  syncedCount?: number;
  removedCount?: number;
  last_synced_at?: string;
  error?: string;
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

export async function createManualCalendarBlock(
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

export async function updateManualCalendarBlock(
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

export async function deleteCalendarBlock(id: string): Promise<void> {
  const client = requireClient();
  const { error } = await client
    .from('calendar_blocks')
    .delete()
    .eq('id', id);

  if (error) {
    throw new Error(error.message);
  }
}

export async function fetchGoogleSyncStatus(): Promise<GoogleSyncStatusResponse> {
  const client = requireClient();
  const { data, error } = await client.functions.invoke<GoogleSyncStatusResponse>(
    'google-calendar-sync',
    { body: { action: 'status' } },
  );

  if (error || !data) {
    return {
      configured: false,
      connected: false,
      last_synced_at: null,
      error: error?.message ?? 'Unable to reach Google Calendar sync function.',
    };
  }
  return data;
}

export async function requestGoogleConnectUrl(): Promise<GoogleConnectResponse> {
  const client = requireClient();
  const { data, error } = await client.functions.invoke<GoogleConnectResponse>(
    'google-calendar-sync',
    { body: { action: 'connect' } },
  );

  if (error || !data) {
    throw new Error(error?.message ?? 'Failed to start Google OAuth flow.');
  }
  return data;
}

export async function triggerGoogleCalendarSync(): Promise<GoogleSyncRunResponse> {
  const client = requireClient();
  const { data, error } = await client.functions.invoke<GoogleSyncRunResponse>(
    'google-calendar-sync',
    { body: { action: 'sync' } },
  );

  if (error || !data) {
    throw new Error(error?.message ?? 'Failed to sync Google Calendar.');
  }
  return data;
}
