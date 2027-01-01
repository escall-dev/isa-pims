-- ISA-PIMS Phase 04 OAuth Tokens & Calendar Agenda Index Migration

CREATE TABLE public.oauth_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  provider text NOT NULL DEFAULT 'google_calendar' CHECK (provider IN ('google_calendar')),
  access_token text NOT NULL,
  refresh_token text,
  token_expires_at timestamptz,
  sync_token text,
  last_synced_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE TRIGGER trg_oauth_tokens_updated_at
  BEFORE UPDATE ON public.oauth_tokens
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Enable RLS with ZERO client policies for anon or authenticated roles.
-- Only Supabase Edge Functions using the service role key may read or write OAuth tokens.
ALTER TABLE public.oauth_tokens ENABLE ROW LEVEL SECURITY;

-- Composite B-tree index on calendar_blocks to speed up daily agenda queries
CREATE INDEX IF NOT EXISTS idx_calendar_blocks_user_time
  ON public.calendar_blocks (user_id, start_time, end_time);
