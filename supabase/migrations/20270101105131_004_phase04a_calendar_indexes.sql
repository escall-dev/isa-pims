-- ISA-PIMS Phase 04A Standalone Calendar Index Migration
-- Removes unused Google OAuth token table and ensures composite B-tree index on public.calendar_blocks.

DROP TABLE IF EXISTS public.oauth_tokens;

CREATE INDEX IF NOT EXISTS idx_calendar_blocks_user_time
  ON public.calendar_blocks (user_id, start_time, end_time);
