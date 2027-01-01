import { useState, type FormEvent } from 'react';
import { supabase, supabaseConfigError } from '../../lib/supabase';
import {
  validateLoginInput,
  type LoginFieldErrors,
} from './loginSchema';

export function LoginForm() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthError(null);

    const validation = validateLoginInput({ username, password });
    if (!validation.success) {
      setFieldErrors(validation.errors);
      return;
    }

    setFieldErrors({});

    if (!supabase) {
      setAuthError(
        supabaseConfigError ??
          'Supabase client is not configured. Check .env.local.',
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const { data: resolvedEmail, error: lookupError } = await supabase.rpc(
        'resolve_login_email',
        { p_username: validation.data.username },
      );

      if (lookupError || !resolvedEmail) {
        setAuthError('Invalid username or password.');
        return;
      }

      const { error } = await supabase.auth.signInWithPassword({
        email: resolvedEmail,
        password: validation.data.password,
      });

      if (error) {
        setAuthError('Invalid username or password.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-12">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-6 border-b border-slate-100 pb-5">
          <p className="text-xs font-semibold tracking-widest text-blue-700 uppercase">
            OPDS · DILG Workspace
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            ISA-PIMS
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Information System Analyst - Personal Information Management System
          </p>
        </div>

        {supabaseConfigError ? (
          <div
            role="alert"
            className="mb-5 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900"
          >
            <p className="font-semibold">Configuration Required</p>
            <p className="mt-1 text-xs leading-relaxed text-amber-800">
              {supabaseConfigError}
            </p>
          </div>
        ) : null}

        {authError ? (
          <div
            role="alert"
            className="mb-5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800"
          >
            {authError}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="username"
              className="block text-sm font-medium text-slate-700"
            >
              Username
            </label>
            <input
              id="username"
              name="username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              aria-invalid={Boolean(fieldErrors.username)}
              aria-describedby={
                fieldErrors.username ? 'username-error' : undefined
              }
              placeholder="Enter your username"
              className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
            {fieldErrors.username ? (
              <p id="username-error" className="mt-1 text-xs text-red-600">
                {fieldErrors.username}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-sm font-medium text-slate-700"
            >
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={
                fieldErrors.password ? 'password-error' : undefined
              }
              placeholder="Enter your password"
              className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
            {fieldErrors.password ? (
              <p id="password-error" className="mt-1 text-xs text-red-600">
                {fieldErrors.password}
              </p>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={isSubmitting || !supabase}
            className="mt-2 flex w-full items-center justify-center rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {isSubmitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-500">
          Single-user private workspace. Public registration is disabled.
        </p>
      </div>
    </div>
  );
}
