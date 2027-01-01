import { useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../../lib/supabase';
import { LoginForm } from './LoginForm';

interface AuthGuardProps {
  children: (session: Session) => ReactNode;
}

export function AuthGuard({ children }: AuthGuardProps) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(Boolean(supabase));

  useEffect(() => {
    const client = supabase;
    if (!client) {
      return;
    }

    let isMounted = true;

    void client.auth.getSession().then(({ data }) => {
      if (isMounted) {
        setSession(data.session);
        setIsLoading(false);
      }
    });

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, nextSession) => {
      if (isMounted) {
        setSession(nextSession);
        setIsLoading(false);
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  if (!supabase) {
    return <LoginForm />;
  }

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4">
        <div className="text-center">
          <p className="text-sm font-semibold tracking-wide text-slate-700">
            ISA-PIMS
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Verifying active session...
          </p>
        </div>
      </div>
    );
  }

  if (!session) {
    return <LoginForm />;
  }

  return <>{children(session)}</>;
}
