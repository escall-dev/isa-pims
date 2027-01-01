import { supabase } from '../../lib/supabase';
import type { MilestoneStatus, ProjectMilestone } from '../../types/database';
import type { MilestoneFormData } from './milestoneSchema';

export interface MilestoneWithProject extends ProjectMilestone {
  projects: {
    id: string;
    title: string;
    system_code: string;
  } | null;
}

const MILESTONE_JOIN_COLUMNS =
  'id, user_id, project_id, title, milestone_type, due_date, completed_at, status, created_at, updated_at, projects(id, title, system_code)';

const MILESTONE_COLUMNS =
  'id, user_id, project_id, title, milestone_type, due_date, completed_at, status, created_at, updated_at';

function requireClient() {
  if (!supabase) {
    throw new Error('Supabase client is not configured.');
  }
  return supabase;
}

export async function fetchMilestonesWithProjects(
  statusFilter: MilestoneStatus | 'all',
): Promise<MilestoneWithProject[]> {
  const client = requireClient();
  let query = client
    .from('project_milestones')
    .select(MILESTONE_JOIN_COLUMNS)
    .order('due_date', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: true });

  if (statusFilter !== 'all') {
    query = query.eq('status', statusFilter);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message);
  }
  return data;
}

export async function createMilestone(
  payload: MilestoneFormData,
): Promise<ProjectMilestone> {
  const client = requireClient();
  const { data, error } = await client
    .from('project_milestones')
    .insert({
      project_id: payload.project_id,
      title: payload.title,
      milestone_type: payload.milestone_type,
      due_date: payload.due_date,
      status: payload.status,
      completed_at: payload.status === 'completed' ? new Date().toISOString() : null,
    })
    .select(MILESTONE_COLUMNS)
    .single();

  if (error) {
    throw new Error(error.message);
  }
  return data;
}

export async function updateMilestone(
  id: string,
  payload: MilestoneFormData,
): Promise<ProjectMilestone> {
  const client = requireClient();
  const { data, error } = await client
    .from('project_milestones')
    .update({
      project_id: payload.project_id,
      title: payload.title,
      milestone_type: payload.milestone_type,
      due_date: payload.due_date,
      status: payload.status,
      completed_at: payload.status === 'completed' ? new Date().toISOString() : null,
    })
    .eq('id', id)
    .select(MILESTONE_COLUMNS)
    .single();

  if (error) {
    throw new Error(error.message);
  }
  return data;
}

export async function deleteMilestone(id: string): Promise<void> {
  const client = requireClient();
  const { error } = await client
    .from('project_milestones')
    .delete()
    .eq('id', id);

  if (error) {
    throw new Error(error.message);
  }
}
