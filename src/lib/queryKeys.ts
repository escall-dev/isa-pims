export const queryKeys = {
  projects: {
    all: ['projects'] as const,
    active: () => [...queryKeys.projects.all, 'active'] as const,
    history: (page: number, pageSize: number) =>
      [...queryKeys.projects.all, 'history', page, pageSize] as const,
    options: () => [...queryKeys.projects.all, 'options'] as const,
  },
  milestones: {
    all: ['milestones'] as const,
    list: (statusFilter: string) =>
      [...queryKeys.milestones.all, 'list', statusFilter] as const,
  },
  ipcr: {
    all: ['ipcr'] as const,
    list: () => [...queryKeys.ipcr.all, 'list'] as const,
  },
  routing: {
    all: ['routing'] as const,
    active: (statusFilter: string, search: string) =>
      [...queryKeys.routing.all, 'active', statusFilter, search] as const,
    archived: (search: string, page: number, pageSize: number) =>
      [...queryKeys.routing.all, 'archived', search, page, pageSize] as const,
  },
  logs: {
    all: ['logs'] as const,
    list: (filters: {
      cutoff: string;
      fromDate: string;
      toDate: string;
      projectId: string;
      ipcrTargetId: string;
    }) => [...queryKeys.logs.all, 'list', filters] as const,
  },
  mov: {
    signedUrl: (storagePath: string) => ['mov', 'signedUrl', storagePath] as const,
  },
  schedule: {
    all: ['schedule'] as const,
    blocks: (rangeStart: string, rangeEnd: string) =>
      [...queryKeys.schedule.all, 'blocks', rangeStart, rangeEnd] as const,
    syncStatus: () => [...queryKeys.schedule.all, 'syncStatus'] as const,
  },
  dashboard: {
    summary: ['dashboard', 'summary'] as const,
  },
};
