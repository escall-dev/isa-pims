-- ISA-PIMS Initial Schema Migration (Phase 01)
-- Single-user OPDS DILG workspace with strict Row Level Security

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$;

-- 1. Projects
CREATE TABLE public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  system_code text NOT NULL,
  status text NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'active', 'on_hold', 'completed', 'archived')),
  priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'critical')),
  start_date date,
  target_end_date date,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT projects_target_after_start CHECK (
    target_end_date IS NULL OR start_date IS NULL OR target_end_date >= start_date
  )
);

-- 2. Project Milestones
CREATE TABLE public.project_milestones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  title text NOT NULL,
  milestone_type text NOT NULL DEFAULT 'deliverable' CHECK (milestone_type IN ('deliverable', 'review', 'deployment', 'approval', 'other')),
  due_date date,
  completed_at timestamptz,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'blocked')),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- 3. IPCR Targets
CREATE TABLE public.ipcr_targets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  semester_label text NOT NULL,
  mfo_category text NOT NULL,
  target_description text NOT NULL,
  target_count integer NOT NULL DEFAULT 0 CHECK (target_count >= 0),
  current_count integer NOT NULL DEFAULT 0 CHECK (current_count >= 0),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- 4. Daily Logs
CREATE TABLE public.daily_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL,
  ipcr_target_id uuid REFERENCES public.ipcr_targets(id) ON DELETE SET NULL,
  log_date date NOT NULL DEFAULT current_date,
  raw_note text NOT NULL,
  formal_output text,
  cutoff_period text NOT NULL CHECK (cutoff_period IN ('first_half', 'second_half')),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- 5. MOV Files (Immutable attachment metadata)
CREATE TABLE public.mov_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  daily_log_id uuid NOT NULL REFERENCES public.daily_logs(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  file_name text NOT NULL,
  mime_type text NOT NULL,
  file_size_bytes bigint NOT NULL CHECK (file_size_bytes > 0),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- 6. Document Routing
CREATE TABLE public.document_routing (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  control_number text NOT NULL,
  subject text NOT NULL,
  document_type text NOT NULL DEFAULT 'memo' CHECK (document_type IN ('memo', 'letter', 'endorsement', 'report', 'contract', 'other')),
  date_received date NOT NULL DEFAULT current_date,
  due_date date,
  pending_signatory text,
  status text NOT NULL DEFAULT 'received' CHECK (status IN ('received', 'for_action', 'for_signature', 'routed', 'released', 'archived')),
  remarks text,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- 7. Calendar Blocks
CREATE TABLE public.calendar_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  external_event_id text,
  title text NOT NULL,
  start_time timestamptz NOT NULL,
  end_time timestamptz NOT NULL,
  source_type text NOT NULL DEFAULT 'manual' CHECK (source_type IN ('google_calendar', 'manual', 'milestone')),
  project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL,
  synced_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT calendar_blocks_end_after_start CHECK (end_time > start_time)
);

-- updated_at triggers (all 6 mutable tables; mov_files is immutable)
CREATE TRIGGER trg_projects_updated_at
  BEFORE UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_project_milestones_updated_at
  BEFORE UPDATE ON public.project_milestones
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_ipcr_targets_updated_at
  BEFORE UPDATE ON public.ipcr_targets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_daily_logs_updated_at
  BEFORE UPDATE ON public.daily_logs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_document_routing_updated_at
  BEFORE UPDATE ON public.document_routing
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_calendar_blocks_updated_at
  BEFORE UPDATE ON public.calendar_blocks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- B-tree Indexes (user_id across all 7 tables + project_id, log_date, status, due_date, FK indexes)
CREATE INDEX idx_projects_user_id ON public.projects (user_id);
CREATE INDEX idx_projects_status ON public.projects (status);

CREATE INDEX idx_project_milestones_user_id ON public.project_milestones (user_id);
CREATE INDEX idx_project_milestones_project_id ON public.project_milestones (project_id);
CREATE INDEX idx_project_milestones_status ON public.project_milestones (status);
CREATE INDEX idx_project_milestones_due_date ON public.project_milestones (due_date);

CREATE INDEX idx_ipcr_targets_user_id ON public.ipcr_targets (user_id);

CREATE INDEX idx_daily_logs_user_id ON public.daily_logs (user_id);
CREATE INDEX idx_daily_logs_project_id ON public.daily_logs (project_id);
CREATE INDEX idx_daily_logs_ipcr_target_id ON public.daily_logs (ipcr_target_id);
CREATE INDEX idx_daily_logs_log_date ON public.daily_logs (log_date);

CREATE INDEX idx_mov_files_user_id ON public.mov_files (user_id);
CREATE INDEX idx_mov_files_daily_log_id ON public.mov_files (daily_log_id);

CREATE INDEX idx_document_routing_user_id ON public.document_routing (user_id);
CREATE INDEX idx_document_routing_status ON public.document_routing (status);
CREATE INDEX idx_document_routing_due_date ON public.document_routing (due_date);

CREATE INDEX idx_calendar_blocks_user_id ON public.calendar_blocks (user_id);
CREATE INDEX idx_calendar_blocks_project_id ON public.calendar_blocks (project_id);
CREATE UNIQUE INDEX idx_calendar_blocks_user_external_event
  ON public.calendar_blocks (user_id, external_event_id)
  WHERE external_event_id IS NOT NULL;

-- Row Level Security (strict auth.uid() = user_id on all 7 tables)
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ipcr_targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mov_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_routing ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calendar_blocks ENABLE ROW LEVEL SECURITY;

-- projects policies
CREATE POLICY projects_select_own ON public.projects
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY projects_insert_own ON public.projects
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY projects_update_own ON public.projects
  FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY projects_delete_own ON public.projects
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

-- project_milestones policies
CREATE POLICY project_milestones_select_own ON public.project_milestones
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY project_milestones_insert_own ON public.project_milestones
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY project_milestones_update_own ON public.project_milestones
  FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY project_milestones_delete_own ON public.project_milestones
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

-- ipcr_targets policies
CREATE POLICY ipcr_targets_select_own ON public.ipcr_targets
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY ipcr_targets_insert_own ON public.ipcr_targets
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY ipcr_targets_update_own ON public.ipcr_targets
  FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY ipcr_targets_delete_own ON public.ipcr_targets
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

-- daily_logs policies
CREATE POLICY daily_logs_select_own ON public.daily_logs
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY daily_logs_insert_own ON public.daily_logs
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY daily_logs_update_own ON public.daily_logs
  FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY daily_logs_delete_own ON public.daily_logs
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

-- mov_files policies
CREATE POLICY mov_files_select_own ON public.mov_files
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY mov_files_insert_own ON public.mov_files
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY mov_files_update_own ON public.mov_files
  FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY mov_files_delete_own ON public.mov_files
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

-- document_routing policies
CREATE POLICY document_routing_select_own ON public.document_routing
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY document_routing_insert_own ON public.document_routing
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY document_routing_update_own ON public.document_routing
  FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY document_routing_delete_own ON public.document_routing
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

-- calendar_blocks policies
CREATE POLICY calendar_blocks_select_own ON public.calendar_blocks
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY calendar_blocks_insert_own ON public.calendar_blocks
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY calendar_blocks_update_own ON public.calendar_blocks
  FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY calendar_blocks_delete_own ON public.calendar_blocks
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);
