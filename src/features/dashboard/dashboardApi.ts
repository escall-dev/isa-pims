import {
  getTodayIsoDate,
  isDocumentOverdue,
  isMilestoneOverdue,
  isMilestoneUpcoming,
} from '../../lib/dateUtils';
import { supabase } from '../../lib/supabase';
import { saveWidgetSnapshot } from '../../lib/widgetSnapshot';
import { calculateOverallIpcrCompletionPct } from '../ipcr/ipcrSchema';

export interface DashboardSummary {
  activeProjectsCount: number;
  upcomingMilestonesCount: number;
  overdueMilestonesCount: number;
  ipcrCompletionPct: number;
  ipcrTargetsCount: number;
  pendingDocumentsCount: number;
  overdueDocumentsCount: number;
}

export async function fetchDashboardSummary(): Promise<DashboardSummary> {
  if (!supabase) {
    throw new Error('Supabase client is not configured.');
  }

  const nowIso = new Date().toISOString();

  const [projectsRes, milestonesRes, ipcrRes, routingRes, blocksRes] =
    await Promise.all([
      supabase.from('projects').select('id, status'),
      supabase.from('project_milestones').select('id, due_date, status'),
      supabase.from('ipcr_targets').select('id, target_count, current_count'),
      supabase.from('document_routing').select('id, due_date, status'),
      supabase
        .from('calendar_blocks')
        .select('id, title, start_time, end_time, projects(system_code)')
        .gte('end_time', nowIso)
        .order('start_time', { ascending: true })
        .limit(10),
    ]);

  if (projectsRes.error) {
    throw new Error(projectsRes.error.message);
  }
  if (milestonesRes.error) {
    throw new Error(milestonesRes.error.message);
  }
  if (ipcrRes.error) {
    throw new Error(ipcrRes.error.message);
  }
  if (routingRes.error) {
    throw new Error(routingRes.error.message);
  }
  if (blocksRes.error) {
    throw new Error(blocksRes.error.message);
  }

  const todayIso = getTodayIsoDate();

  const activeProjectsCount = projectsRes.data.filter(
    (project) => project.status === 'active',
  ).length;

  let upcomingMilestonesCount = 0;
  let overdueMilestonesCount = 0;
  let pendingMilestoneCount = 0;
  for (const milestone of milestonesRes.data) {
    if (milestone.status !== 'completed') {
      pendingMilestoneCount += 1;
    }
    if (isMilestoneOverdue(milestone.due_date, milestone.status, todayIso)) {
      overdueMilestonesCount += 1;
    } else if (
      isMilestoneUpcoming(milestone.due_date, milestone.status, 14, todayIso)
    ) {
      upcomingMilestonesCount += 1;
    }
  }

  const ipcrCompletionPct = calculateOverallIpcrCompletionPct(ipcrRes.data);

  let pendingDocumentsCount = 0;
  let overdueDocumentsCount = 0;
  for (const doc of routingRes.data) {
    if (doc.status !== 'released' && doc.status !== 'archived') {
      pendingDocumentsCount += 1;
    }
    if (isDocumentOverdue(doc.due_date, doc.status, todayIso)) {
      overdueDocumentsCount += 1;
    }
  }

  saveWidgetSnapshot({
    todayDate: todayIso,
    nowIso,
    blocks: blocksRes.data.map((block) => ({
      id: block.id,
      title: block.title,
      start_time: block.start_time,
      end_time: block.end_time,
      project_code: block.projects?.system_code ?? null,
    })),
    overdueRoutingCount: overdueDocumentsCount,
    pendingMilestoneCount,
  });

  return {
    activeProjectsCount,
    upcomingMilestonesCount,
    overdueMilestonesCount,
    ipcrCompletionPct,
    ipcrTargetsCount: ipcrRes.data.length,
    pendingDocumentsCount,
    overdueDocumentsCount,
  };
}
