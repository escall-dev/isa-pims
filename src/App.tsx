import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AuthGuard } from './features/auth/AuthGuard';
import { DashboardKpiStrip } from './features/dashboard/DashboardKpiStrip';
import { IpcrView } from './features/ipcr/IpcrView';
import { DailyLogsView } from './features/logs/DailyLogsView';
import { QuickLogDrawer } from './features/logs/QuickLogDrawer';
import { ProjectsView } from './features/projects/ProjectsView';
import { RoutingView } from './features/routing/RoutingView';
import { TimelinesView } from './features/timelines/TimelinesView';
import { supabase } from './lib/supabase';

type WorkspaceModule = 'projects' | 'timelines' | 'ipcr' | 'routing' | 'logs';

const NAV_ITEMS: readonly { id: WorkspaceModule; label: string; description: string }[] = [
  { id: 'projects', label: 'Project Tracker', description: 'Systems & schedules' },
  { id: 'timelines', label: 'Milestone Timeline', description: 'Chronological deliverables' },
  { id: 'ipcr', label: 'IPCR Targets', description: 'Semestral MFO counters' },
  { id: 'routing', label: 'Document Routing', description: 'Memos & signatories' },
  { id: 'logs', label: 'Daily Logs', description: 'Accomplishments & MOV vault' },
] as const;

export function App() {
  const qc = useQueryClient();
  const [activeModule, setActiveModule] = useState<WorkspaceModule>('projects');
  const [isQuickLogOpen, setIsQuickLogOpen] = useState(false);

  async function handleSignOut() {
    if (!supabase) {
      return;
    }
    setIsQuickLogOpen(false);
    await supabase.auth.signOut();
    qc.clear();
  }

  return (
    <AuthGuard>
      {(session) => {
        const displayName =
          typeof session.user.user_metadata?.username === 'string' &&
          session.user.user_metadata.username.length > 0
            ? session.user.user_metadata.username
            : (session.user.email ?? 'Authenticated User');

        return (
          <div className="min-h-screen bg-slate-50 text-slate-900">
            <header className="border-b border-slate-200 bg-white">
              <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
                <div>
                  <h1 className="text-lg font-bold tracking-tight text-slate-900">
                    ISA-PIMS
                  </h1>
                  <p className="text-xs text-slate-600">
                    Information System Analyst - Personal Information Management
                    System
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsQuickLogOpen(true)}
                    className="rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-800"
                  >
                    + Quick Log
                  </button>
                  <span className="hidden rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700 sm:inline-block">
                    {displayName}
                  </span>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                  >
                    Sign Out
                  </button>
                </div>
              </div>

              <nav
                aria-label="Mobile workspace navigation"
                className="flex gap-1.5 overflow-x-auto border-t border-slate-100 px-4 py-2 lg:hidden"
              >
                {NAV_ITEMS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveModule(item.id)}
                    className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      activeModule === item.id
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </nav>
            </header>

            <div className="mx-auto flex max-w-7xl gap-6 px-4 py-6 sm:px-6">
              <aside className="hidden w-60 shrink-0 lg:block">
                <nav
                  aria-label="Workspace navigation"
                  className="sticky top-6 space-y-1.5 rounded-xl border border-slate-200 bg-white p-3 shadow-xs"
                >
                  <p className="px-2.5 pb-1 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                    OPDS Workspace
                  </p>
                  {NAV_ITEMS.map((item) => {
                    const active = activeModule === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveModule(item.id)}
                        className={`block w-full rounded-lg px-3 py-2.5 text-left transition ${
                          active
                            ? 'bg-slate-900 text-white'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <span className="block text-sm font-semibold">
                          {item.label}
                        </span>
                        <span
                          className={`block text-[11px] ${
                            active ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          {item.description}
                        </span>
                      </button>
                    );
                  })}
                </nav>
              </aside>

              <main className="min-w-0 flex-1 space-y-6">
                <DashboardKpiStrip />

                {activeModule === 'projects' ? <ProjectsView /> : null}
                {activeModule === 'timelines' ? <TimelinesView /> : null}
                {activeModule === 'ipcr' ? <IpcrView /> : null}
                {activeModule === 'routing' ? <RoutingView /> : null}
                {activeModule === 'logs' ? (
                  <DailyLogsView userId={session.user.id} />
                ) : null}
              </main>
            </div>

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
