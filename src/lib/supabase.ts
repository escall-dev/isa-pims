import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../types/database';

export interface SupabaseEnvInput {
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
}

export type SupabaseEnvResult =
  | {
      ok: true;
      url: string;
      anonKey: string;
    }
  | {
      ok: false;
      error: string;
    };

/**
 * Validates public Supabase client environment variables without throwing at import time.
 */
export function parseSupabaseEnv(env: SupabaseEnvInput): SupabaseEnvResult {
  const url = env.VITE_SUPABASE_URL?.trim() ?? '';
  const anonKey = env.VITE_SUPABASE_ANON_KEY?.trim() ?? '';

  if (!url || !anonKey) {
    return {
      ok: false,
      error:
        'Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY. Copy .env.example to .env.local and configure your Supabase project.',
    };
  }

  const isAllowedProtocol =
    url.startsWith('https://') ||
    url.startsWith('http://localhost') ||
    url.startsWith('http://127.0.0.1');

  if (!isAllowedProtocol) {
    return {
      ok: false,
      error:
        'VITE_SUPABASE_URL must start with https:// (or http://localhost / http://127.0.0.1 for local development).',
    };
  }

  if (anonKey.includes('service_role') || anonKey.startsWith('sb_secret_')) {
    return {
      ok: false,
      error:
        'Refusing to initialize client with a secret or service_role key. Use the public anon or publishable key only.',
    };
  }

  return { ok: true, url, anonKey };
}

const envResult = parseSupabaseEnv({
  VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL,
  VITE_SUPABASE_ANON_KEY: import.meta.env.VITE_SUPABASE_ANON_KEY,
});

export const isSupabaseConfigured: boolean = envResult.ok;
export const supabaseConfigError: string | null = envResult.ok
  ? null
  : envResult.error;

export const supabase: SupabaseClient<Database> | null = envResult.ok
  ? createClient<Database>(envResult.url, envResult.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
