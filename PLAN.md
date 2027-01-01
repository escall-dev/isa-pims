# ISA-PIMS — Master Project Plan

- **Project Name:** ISA-PIMS (Information System Analyst - Personal Information Management System)
- **Package Slug:** `isa-pims`
- **Project Scope:** Single-user personal workspace for an ISA III at OPDS DILG covering projects, timelines, IPCR tracking, document routing, daily logs, MOV storage, standalone built-in calendar and PWA widgets, local Word accomplishment report automation, and an Android homescreen widget.

---

## Schema Contract (`supabase/migrations/001_initial_schema.sql`)

All tables enforce `user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE` and strict Row Level Security (`SELECT`, `INSERT`, `UPDATE`, `DELETE` restricted to `(select auth.uid()) = user_id` for `authenticated`).

1. **`projects`**
   - `id`, `user_id`, `title`, `system_code`, `status`, `priority`, `start_date`, `target_end_date`, `created_at`, `updated_at`
2. **`project_milestones`**
   - `id`, `user_id`, `project_id` (`REFERENCES projects(id) ON DELETE CASCADE`), `title`, `milestone_type`, `due_date`, `completed_at`, `status`, `created_at`, `updated_at`
3. **`ipcr_targets`**
   - `id`, `user_id`, `semester_label`, `mfo_category`, `target_description`, `target_count`, `current_count`, `created_at`, `updated_at`
4. **`daily_logs`**
   - `id`, `user_id`, `project_id` (`REFERENCES projects(id) ON DELETE SET NULL`), `ipcr_target_id` (`REFERENCES ipcr_targets(id) ON DELETE SET NULL`), `log_date`, `raw_note`, `formal_output`, `cutoff_period`, `created_at`, `updated_at`
5. **`mov_files`**
   - `id`, `user_id`, `daily_log_id` (`REFERENCES daily_logs(id) ON DELETE CASCADE`), `storage_path`, `file_name`, `mime_type`, `file_size_bytes`, `created_at`
6. **`document_routing`**
   - `id`, `user_id`, `control_number`, `subject`, `document_type`, `date_received`, `due_date`, `pending_signatory`, `status`, `remarks`, `created_at`, `updated_at`
7. **`calendar_blocks`**
   - `id`, `user_id`, `external_event_id`, `title`, `start_time`, `end_time`, `source_type`, `project_id` (`REFERENCES projects(id) ON DELETE SET NULL`), `synced_at`, `created_at`, `updated_at`

### Indexes
- B-tree indexes on `user_id` across all 7 tables
- B-tree indexes on `project_id` (`project_milestones`, `daily_logs`, `calendar_blocks`), `ipcr_target_id` (`daily_logs`), and `daily_log_id` (`mov_files`)
- B-tree indexes on `log_date` (`daily_logs`)
- B-tree indexes on `status` (`projects`, `project_milestones`, `document_routing`)
- B-tree indexes on `due_date` (`project_milestones`, `document_routing`)
- Partial unique B-tree index on `calendar_blocks (user_id, external_event_id) WHERE external_event_id IS NOT NULL`

---

## Visual Architecture & Schema Diagrams

- Interactive System Architecture: [isa-pims-architecture.html](docs/diagrams/isa-pims-architecture.html)
- Interactive Physical ERD: [isa-pims-schema-erd.html](docs/diagrams/isa-pims-schema-erd.html)

```mermaid
flowchart LR
  User["ISA III (Single User)"] --> Login["LoginForm.tsx\n(Zod Validation)"]
  Login --> Guard["AuthGuard.tsx\n(Session Listener)"]
  Guard --> Shell["ISA-PIMS Dashboard Shell"]
  Login --> Client["src/lib/supabase.ts\n(Publishable/Anon Key Only)"]
  Guard --> Client
  Client -->|HTTPS Auth + PostgREST| SupaAuth["Supabase Auth\n(Public Signup Disabled)"]
  Client -->|JWT auth.uid()| RLS["PostgreSQL + Strict RLS\n(7 Core Tables)"]
```

```mermaid
erDiagram
  PROJECTS ||--o{ PROJECT_MILESTONES : "has milestones (CASCADE)"
  PROJECTS ||--o{ DAILY_LOGS : "optional link (SET NULL)"
  IPCR_TARGETS ||--o{ DAILY_LOGS : "optional link (SET NULL)"
  DAILY_LOGS ||--o{ MOV_FILES : "has MOV files (CASCADE)"
  PROJECTS ||--o{ CALENDAR_BLOCKS : "optional link (SET NULL)"
```

---

## Phase Roadmap

- **Phase 01 (COMPLETED):** Workspace foundation, strict TypeScript, Tailwind CSS, Supabase Auth shell, and initial SQL schema with RLS.
- **Phase 02 (COMPLETED):** Project tracker, milestone timeline, IPCR target counter, and document routing table.
- **Phase 03 (COMPLETED):** Quick-log drawer and private Supabase Storage MOV vault with client-side image compression.
- **Phase 04A (ACTIVE):** Standalone built-in calendar and schedule, monochrome + OPDS DILG blue theme, 5-slot floating mobile bottom bar, installable PWA shell, and calendar widget snapshot layer.
- **Phase 05 (PENDING):** Local docxtemplater accomplishment report exporter and JSZip MOV bundler.
- **Phase 06 (PENDING):** Capacitor 9 Android build and native homescreen widget via capacitor-home-widgets.
- **Phase 07 (PENDING):** Security audit, JSON backup export, code splitting, Vercel deploy, and signed release APK.
