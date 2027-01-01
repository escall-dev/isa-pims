import { AuthGuard } from './features/auth/AuthGuard';
import { supabase } from './lib/supabase';

export function App() {
  async function handleSignOut() {
    if (!supabase) {
      return;
    }
    await supabase.auth.signOut();
  }

  return (
    <AuthGuard>
      {(session) => (
        <div className="min-h-screen bg-slate-50 text-slate-900">
          <header className="border-b border-slate-200 bg-white">
            <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
              <div>
                <h1 className="text-lg font-bold tracking-tight text-slate-900">
                  ISA-PIMS
                </h1>
                <p className="text-xs text-slate-600">
                  Information System Analyst - Personal Information Management
                  System
                </p>
              </div>
              <div className="flex items-center gap-4">
                <span className="text-xs font-medium text-slate-600">
                  {typeof session.user.user_metadata?.username === 'string' &&
                  session.user.user_metadata.username.length > 0
                    ? session.user.user_metadata.username
                    : (session.user.email ?? 'Authenticated User')}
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
          </header>

          <main className="mx-auto max-w-6xl px-6 py-10">
            <section className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <p className="text-xs font-semibold tracking-widest text-blue-700 uppercase">
                Phase 01 · Workspace Foundation
              </p>
              <h2 className="mt-2 text-xl font-semibold text-slate-900">
                Protected ISA-PIMS Shell Ready
              </h2>
              <p className="mx-auto mt-2 max-w-xl text-sm text-slate-600">
                Authentication and Row Level Security schema foundation are
                active. Feature modules from Phases 02 through 07 are queued for
                subsequent approved phases.
              </p>
            </section>
          </main>
        </div>
      )}
    </AuthGuard>
  );
}

export default App;
