import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AuthGuard } from './features/auth/AuthGuard';
import { DashboardKpiStrip } from './features/dashboard/DashboardKpiStrip';
import { IpcrView } from './features/ipcr/IpcrView';
import { DailyLogsView } from './features/logs/DailyLogsView';
import { QuickLogDrawer } from './features/logs/QuickLogDrawer';
import { ProjectsView } from './features/projects/ProjectsView';
import { RoutingView } from './features/routing/RoutingView';
import {
  DashboardCalendarWidget,
  ScheduleView,
  StandaloneCalendarWidget,
} from './features/schedule/ScheduleView';
import { TimelinesView } from './features/timelines/TimelinesView';
import { supabase } from './lib/supabase';

type WorkspaceModule =
  | 'schedule'
  | 'projects'
  | 'timelines'
  | 'ipcr'
  | 'routing'
  | 'logs';

const DESKTOP_NAV_ITEMS: readonly {
  id: WorkspaceModule;
  label: string;
  description: string;
}[] = [
  { id: 'schedule', label: 'Schedule', description: 'Built-in calendar & agenda' },
  { id: 'projects', label: 'Project Tracker', description: 'Systems & schedules' },
  { id: 'timelines', label: 'Milestone Timeline', description: 'Chronological deliverables' },
  { id: 'ipcr', label: 'IPCR Targets', description: 'Semestral MFO counters' },
  { id: 'routing', label: 'Document Routing', description: 'Memos & signatories' },
  { id: 'logs', label: 'Daily Logs', description: 'Accomplishments & MOV vault' },
] as const;

const MORE_DRAWER_MODULES: readonly {
  id: WorkspaceModule;
  label: string;
  description: string;
}[] = [
  { id: 'logs', label: 'Daily Logs', description: 'Accomplishments & MOV vault' },
  { id: 'timelines', label: 'Milestone Timeline', description: 'Project deliverables' },
  { id: 'ipcr', label: 'IPCR Targets', description: 'Semestral MFO counters' },
] as const;

function getInitialUrlState(): {
  isWidgetView: boolean;
  initialTab: WorkspaceModule;
  openQuickLog: boolean;
} {
  if (typeof window === 'undefined') {
    return { isWidgetView: false, initialTab: 'schedule', openQuickLog: false };
  }
  const params = new URLSearchParams(window.location.search);
  const view = params.get('view');
  const tab = params.get('tab');
  const action = params.get('action');

  const validTabs: readonly WorkspaceModule[] = [
    'schedule',
    'projects',
    'timelines',
    'ipcr',
    'routing',
    'logs',
  ];
  const initialTab =
    tab && validTabs.includes(tab as WorkspaceModule)
      ? (tab as WorkspaceModule)
      : 'schedule';

  return {
    isWidgetView: view === 'widget',
    initialTab,
    openQuickLog: action === 'quick-log',
  };
}

export function App() {
  const qc = useQueryClient();
  const initial = getInitialUrlState();
  const [activeModule, setActiveModule] = useState<WorkspaceModule>(
    initial.initialTab,
  );
  const [isQuickLogOpen, setIsQuickLogOpen] = useState(initial.openQuickLog);
  const [isMoreOpen, setIsMoreOpen] = useState(false);

  async function handleSignOut() {
    if (!supabase) {
      return;
    }
    setIsQuickLogOpen(false);
    setIsMoreOpen(false);
    await supabase.auth.signOut();
    qc.clear();
  }

  if (initial.isWidgetView) {
    return <AuthGuard>{() => <StandaloneCalendarWidget />}</AuthGuard>;
  }

  const isMoreActive =
    activeModule === 'logs' ||
    activeModule === 'timelines' ||
    activeModule === 'ipcr';

  return (
    <AuthGuard>
      {(session) => {
        const displayName =
          typeof session.user.user_metadata?.username === 'string' &&
          session.user.user_metadata.username.length > 0
            ? session.user.user_metadata.username
            : (session.user.email ?? 'Authenticated User');

        return (
          <div className="min-h-screen bg-[#F4F4F5] text-[#09090B]">
            <header className="border-b border-[#E4E4E7] bg-[#FFFFFF]">
              <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h1 className="text-lg font-bold tracking-tight text-[#09090B]">
                      ISA-PIMS
                    </h1>
                    <span className="hidden rounded bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-semibold tracking-wide text-[#002366] sm:inline-block">
                      OPDS DILG
                    </span>
                  </div>
                  <p className="truncate text-xs text-[#71717A]">
                    Information System Analyst - Personal Information Management
                    System
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsQuickLogOpen(true)}
                    className="hidden min-h-[40px] rounded-xl bg-[#002366] px-3.5 text-xs font-semibold text-white transition hover:bg-[#1D4ED8] md:inline-flex md:items-center"
                  >
                    + Quick Log
                  </button>
                  <span className="hidden rounded-full bg-[#F4F4F5] px-3 py-1 text-xs font-medium text-[#09090B] sm:inline-block">
                    {displayName}
                  </span>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="min-h-[40px] rounded-xl border border-[#E4E4E7] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#09090B] transition hover:bg-[#F4F4F5]"
                  >
                    Sign Out
                  </button>
                </div>
              </div>
            </header>

            <div className="pb-mobile-nav mx-auto flex max-w-7xl gap-6 px-4 py-5 sm:px-6 md:pb-8">
              <aside className="hidden w-60 shrink-0 md:block">
                <nav
                  aria-label="Workspace navigation"
                  className="sticky top-6 space-y-1.5 rounded-2xl border border-[#E4E4E7] bg-[#FFFFFF] p-3 shadow-xs"
                >
                  <p className="px-2.5 pb-1 text-[11px] font-semibold tracking-wider text-[#71717A] uppercase">
                    OPDS Workspace
                  </p>
                  {DESKTOP_NAV_ITEMS.map((item) => {
                    const active = activeModule === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveModule(item.id)}
                        className={`block w-full rounded-xl px-3 py-2.5 text-left transition ${
                          active
                            ? 'bg-[#09090B] text-white'
                            : 'text-[#09090B] hover:bg-[#F4F4F5]'
                        }`}
                      >
                        <span className="block text-sm font-semibold">
                          {item.label}
                        </span>
                        <span
                          className={`block text-[11px] ${
                            active ? 'text-zinc-300' : 'text-[#71717A]'
                          }`}
                        >
                          {item.description}
                        </span>
                      </button>
                    );
                  })}
                </nav>
              </aside>

              <main className="min-w-0 flex-1 space-y-5">
                <DashboardKpiStrip />

                {activeModule !== 'schedule' ? (
                  <DashboardCalendarWidget
                    onOpenFullSchedule={() => setActiveModule('schedule')}
                  />
                ) : null}

                {activeModule === 'schedule' ? <ScheduleView /> : null}
                {activeModule === 'projects' ? <ProjectsView /> : null}
                {activeModule === 'timelines' ? <TimelinesView /> : null}
                {activeModule === 'ipcr' ? <IpcrView /> : null}
                {activeModule === 'routing' ? <RoutingView /> : null}
                {activeModule === 'logs' ? (
                  <DailyLogsView userId={session.user.id} />
                ) : null}
              </main>
            </div>

            {/* Mobile Floating 5-Slot Bottom Navigation Bar (< 768px) */}
            <nav
              aria-label="Mobile bottom navigation"
              className="bottom-safe-bar fixed inset-x-3 z-40 mx-auto flex max-w-md items-center justify-between rounded-2xl border border-[#E4E4E7] bg-[#FFFFFF]/95 px-2 py-1.5 shadow-lg backdrop-blur md:hidden"
            >
              <button
                type="button"
                onClick={() => {
                  setIsMoreOpen(false);
                  setActiveModule('projects');
                }}
                className={`flex min-h-[44px] min-w-[56px] flex-col items-center justify-center rounded-xl px-2 text-[11px] font-semibold ${
                  activeModule === 'projects' ? 'text-[#1D4ED8]' : 'text-[#71717A]'
                }`}
              >
                <span aria-hidden="true" className="text-base leading-none">
                  ▣
                </span>
                <span className="mt-0.5">Projects</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsMoreOpen(false);
                  setActiveModule('schedule');
                }}
                className={`flex min-h-[44px] min-w-[56px] flex-col items-center justify-center rounded-xl px-2 text-[11px] font-semibold ${
                  activeModule === 'schedule' ? 'text-[#1D4ED8]' : 'text-[#71717A]'
                }`}
              >
                <span aria-hidden="true" className="text-base leading-none">
                  ◷
                </span>
                <span className="mt-0.5">Schedule</span>
              </button>

              <button
                type="button"
                aria-label="Quick Log"
                onClick={() => {
                  setIsMoreOpen(false);
                  setIsQuickLogOpen(true);
                }}
                className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-2xl bg-[#09090B] text-xl font-bold text-white shadow-sm transition active:scale-95"
              >
                +
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsMoreOpen(false);
                  setActiveModule('routing');
                }}
                className={`flex min-h-[44px] min-w-[56px] flex-col items-center justify-center rounded-xl px-2 text-[11px] font-semibold ${
                  activeModule === 'routing' ? 'text-[#1D4ED8]' : 'text-[#71717A]'
                }`}
              >
                <span aria-hidden="true" className="text-base leading-none">
                  ⇄
                </span>
                <span className="mt-0.5">Routing</span>
              </button>

              <button
                type="button"
                onClick={() => setIsMoreOpen((v) => !v)}
                className={`flex min-h-[44px] min-w-[56px] flex-col items-center justify-center rounded-xl px-2 text-[11px] font-semibold ${
                  isMoreActive || isMoreOpen ? 'text-[#1D4ED8]' : 'text-[#71717A]'
                }`}
              >
                <span aria-hidden="true" className="text-base leading-none">
                  ⋯
                </span>
                <span className="mt-0.5">More</span>
              </button>
            </nav>

            {isMoreOpen ? (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="More workspace modules"
                className="fixed inset-0 z-50 flex items-end bg-black/40 md:hidden"
                onClick={() => setIsMoreOpen(false)}
              >
                <div
                  className="w-full rounded-t-2xl border-t border-[#E4E4E7] bg-[#FFFFFF] p-5 pb-8"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="text-sm font-bold text-[#09090B]">
                      More Modules
                    </h2>
                    <button
                      type="button"
                      onClick={() => setIsMoreOpen(false)}
                      className="min-h-[44px] rounded-xl border border-[#E4E4E7] px-3 text-xs font-semibold text-[#09090B]"
                    >
                      Close
                    </button>
                  </div>
                  <div className="space-y-2">
                    {MORE_DRAWER_MODULES.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setActiveModule(item.id);
                          setIsMoreOpen(false);
                        }}
                        className={`flex min-h-[48px] w-full flex-col justify-center rounded-xl border px-4 py-2.5 text-left ${
                          activeModule === item.id
                            ? 'border-[#002366] bg-[#EFF6FF] text-[#002366]'
                            : 'border-[#E4E4E7] bg-[#FFFFFF] text-[#09090B]'
                        }`}
                      >
                        <span className="text-sm font-semibold">{item.label}</span>
                        <span className="text-xs text-[#71717A]">
                          {item.description}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}

            <QuickLogDrawer
              isOpen={isQuickLogOpen}
              onClose={() => setIsQuickLogOpen(false)}
              onCreated={() => setActiveModule('logs')}
            />
          </div>
        );
      }}
    </AuthGuard>
  );
}

export default App;
