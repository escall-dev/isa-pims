import { useQuery } from '@tanstack/react-query';
import { getErrorMessage } from '../../lib/queryClient';
import { queryKeys } from '../../lib/queryKeys';
import { fetchDashboardSummary } from './dashboardApi';

export function DashboardKpiStrip() {
  const summaryQuery = useQuery({
    queryKey: queryKeys.dashboard.summary,
    queryFn: fetchDashboardSummary,
  });

  if (summaryQuery.isError) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
      >
        {getErrorMessage(summaryQuery.error, 'Failed to load KPI summary.')}
      </div>
    );
  }

  const data = summaryQuery.data;
  const loading = summaryQuery.isLoading;

  return (
    <section
      aria-label="Workspace KPI Summary"
      className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
    >
      <div className="rounded-2xl border border-[#E4E4E7] bg-[#FFFFFF] p-4 shadow-xs">
        <p className="text-xs font-medium text-[#71717A]">Active Projects</p>
        <p className="mt-1.5 text-2xl font-bold text-[#09090B]">
          {loading ? '—' : data?.activeProjectsCount ?? 0}
        </p>
        <p className="mt-1 text-xs text-[#71717A]">Currently in active status</p>
      </div>

      <div className="rounded-2xl border border-[#E4E4E7] bg-[#FFFFFF] p-4 shadow-xs">
        <p className="text-xs font-medium text-[#71717A]">
          Milestones (14d / Overdue)
        </p>
        <div className="mt-1.5 flex items-baseline gap-2">
          <p className="text-2xl font-bold text-[#09090B]">
            {loading
              ? '—'
              : (data?.upcomingMilestonesCount ?? 0) +
                (data?.overdueMilestonesCount ?? 0)}
          </p>
          {!loading && (data?.overdueMilestonesCount ?? 0) > 0 ? (
            <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700">
              {data?.overdueMilestonesCount} overdue
            </span>
          ) : null}
        </div>
        <p className="mt-1 text-xs text-[#71717A]">
          {loading
            ? 'Loading...'
            : `${data?.upcomingMilestonesCount ?? 0} upcoming in 14 days`}
        </p>
      </div>

      <div className="rounded-2xl border border-[#E4E4E7] bg-[#FFFFFF] p-4 shadow-xs">
        <p className="text-xs font-medium text-[#71717A]">
          Overall IPCR Completion
        </p>
        <p className="mt-1.5 text-2xl font-bold text-[#002366]">
          {loading ? '—' : `${data?.ipcrCompletionPct ?? 0}%`}
        </p>
        <p className="mt-1 text-xs text-[#71717A]">
          {loading
            ? 'Loading...'
            : `Across ${data?.ipcrTargetsCount ?? 0} registered targets`}
        </p>
      </div>

      <div className="rounded-2xl border border-[#E4E4E7] bg-[#FFFFFF] p-4 shadow-xs">
        <p className="text-xs font-medium text-[#71717A]">
          Routing Queue (Pending / Overdue)
        </p>
        <div className="mt-1.5 flex items-baseline gap-2">
          <p className="text-2xl font-bold text-[#09090B]">
            {loading ? '—' : data?.pendingDocumentsCount ?? 0}
          </p>
          {!loading && (data?.overdueDocumentsCount ?? 0) > 0 ? (
            <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700">
              {data?.overdueDocumentsCount} overdue
            </span>
          ) : null}
        </div>
        <p className="mt-1 text-xs text-[#71717A]">
          Documents awaiting action or release
        </p>
      </div>
    </section>
  );
}
