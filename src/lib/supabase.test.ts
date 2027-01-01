import { describe, expect, it } from 'vitest';
import { parseSupabaseEnv } from './supabase';

describe('parseSupabaseEnv', () => {
  it('returns error when variables are missing', () => {
    const result = parseSupabaseEnv({});
    expect(result.ok).toBe(false);
  });

  it('rejects non-https non-local URLs', () => {
    const result = parseSupabaseEnv({
      VITE_SUPABASE_URL: 'http://example.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'public-anon-key',
    });
    expect(result.ok).toBe(false);
  });

  it('rejects secret or service_role keys', () => {
    const result = parseSupabaseEnv({
      VITE_SUPABASE_URL: 'https://demo.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'sb_secret_not_allowed',
    });
    expect(result.ok).toBe(false);
  });

  it('accepts valid https URL and publishable key', () => {
    const result = parseSupabaseEnv({
      VITE_SUPABASE_URL: 'https://demo.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'sb_publishable_demo_key',
    });
    expect(result).toEqual({
      ok: true,
      url: 'https://demo.supabase.co',
      anonKey: 'sb_publishable_demo_key',
    });
  });
});
