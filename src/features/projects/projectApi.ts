import { supabase } from '../../lib/supabase';
import type { Project } from '../../types/database';
import type { ProjectFormData } from './projectSchema';

const PROJECT_COLUMNS =
  'id, user_id, title, system_code, status, priority, start_date, target_end_date, created_at, updated_at';

export type ProjectOption = Pick<Project, 'id' | 'title' | 'system_code' | 'status'>;

export interface PaginatedProjectsResult {
  items: Project[];
  totalCount: number;
}

function requireClient() {
  if (!supabase) {
    throw new Error('Supabase client is not configured.');
  }
  return supabase;
}

export async function fetchActiveProjects(): Promise<Project[]> {
  const client = requireClient();
  const { data, error } = await client
    .from('projects')
    .select(PROJECT_COLUMNS)
    .in('status', ['planned', 'active', 'on_hold'])
    .order('updated_at', { ascending: false });

  if (error) {
    throw new Error(error.message);
  }
  return data;
}

export async function fetchProjectHistory(
  page: number,
  pageSize: number,
): Promise<PaginatedProjectsResult> {
  const client = requireClient();
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const { data, error, count } = await client
    .from('projects')
    .select(PROJECT_COLUMNS, { count: 'exact' })
    .in('status', ['completed', 'archived'])
    .order('updated_at', { ascending: false })
    .range(from, to);

  if (error) {
    throw new Error(error.message);
  }

  return {
    items: data,
    totalCount: count ?? 0,
  };
}

export async function fetchProjectOptions(): Promise<ProjectOption[]> {
  const client = requireClient();
  const { data, error } = await client
    .from('projects')
    .select('id, title, system_code, status')
    .neq('status', 'archived')
    .order('title', { ascending: true });

  if (error) {
    throw new Error(error.message);
  }
  return data;
}

export async function createProject(payload: ProjectFormData): Promise<Project> {
  const client = requireClient();
  const { data, error } = await client
    .from('projects')
    .insert({
      title: payload.title,
      system_code: payload.system_code,
      status: payload.status,
      priority: payload.priority,
      start_date: payload.start_date,
      target_end_date: payload.target_end_date,
    })
    .select(PROJECT_COLUMNS)
    .single();

  if (error) {
    throw new Error(error.message);
  }
  return data;
}

export async function updateProject(
  id: string,
  payload: ProjectFormData,
): Promise<Project> {
  const client = requireClient();
  const { data, error } = await client
    .from('projects')
    .update({
      title: payload.title,
      system_code: payload.system_code,
      status: payload.status,
      priority: payload.priority,
      start_date: payload.start_date,
      target_end_date: payload.target_end_date,
    })
    .eq('id', id)
    .select(PROJECT_COLUMNS)
    .single();

  if (error) {
    throw new Error(error.message);
  }
  return data;
}

export async function archiveProject(id: string): Promise<Project> {
  const client = requireClient();
  const { data, error } = await client
    .from('projects')
    .update({ status: 'archived' })
    .eq('id', id)
    .select(PROJECT_COLUMNS)
    .single();

  if (error) {
    throw new Error(error.message);
  }
  return data;
}
