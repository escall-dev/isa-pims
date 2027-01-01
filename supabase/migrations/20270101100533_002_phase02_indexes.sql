-- ISA-PIMS Phase 02 Performance Indexes
-- Composite B-tree indexes for dashboard filters, project milestone timelines, and overdue checks.
-- Note: mov_files RLS policies remain untouched until Phase 03.

CREATE INDEX IF NOT EXISTS idx_document_routing_user_status_due
  ON public.document_routing (user_id, status, due_date);

CREATE INDEX IF NOT EXISTS idx_project_milestones_user_project_due
  ON public.project_milestones (user_id, project_id, due_date);
