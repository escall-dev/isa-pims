# ISA-PIMS Engineering Governance & Locked Standards

## Role & Discipline
- Act as a senior software architect and disciplined engineer.
- Always read `PLAN.md` before modifying any file.
- Execute one approved phase at a time and wait for Lead Software Architect approval before advancing to the next phase.

## Application Identity
- **Short Name:** `ISA-PIMS`
- **Full Name:** `Information System Analyst - Personal Information Management System`
- **Package Slug:** `isa-pims`
- Use this exact identity consistently across package metadata, page titles, UI headers, and documentation.

## Runtime
- **Node.js:** `24.0.0` minimum (`node -v` must be `v24.x` or higher).

## Locked Tech Stack
- **Build & UI:** Vite 8, React, strict TypeScript (`0` `any` types), Tailwind CSS v4 via `@tailwindcss/vite`
- **State & Validation:** TanStack Query, Zod
- **Backend & Storage:** Supabase (PostgreSQL, Auth, Storage, Edge Functions)
- **Local Document & Archive Generation:** `docxtemplater`, `PizZip`, `JSZip`
- **Mobile & Widget:** Capacitor 9.2 Android and `capacitor-home-widgets`

## Security Standards
- Never send DILG memos, task logs, or documents to external AI APIs.
- Run all report phrasing locally using deterministic templates.
- Enforce Row Level Security (RLS) on every PostgreSQL table matching `auth.uid()` to `user_id`.
- Keep service role keys and OAuth secrets out of client bundles and Git.
- Validate all form inputs with Zod.

## UI & PWA Standards
- **Color System:** Monochrome base (`#FFFFFF` cards, `#F4F4F5` background, `#09090B` primary ink and active pills, `#71717A` muted ink, `#E4E4E7` borders) accented with OPDS DILG blue (`#002366` primary navy, `#1D4ED8` active highlights and indicator dots, `#EFF6FF` soft tint for calendar blocks). Avoid loud purples or multi-color pastel schemes.
- **Mobile Navigation:** Fixed floating bottom navigation bar on viewports below `768px` with five slots maximum, a center solid `#09090B` `+` button opening the Quick Log drawer, `44px` minimum tap targets, and `env(safe-area-inset-bottom)` clearance.
- **Standalone Calendar:** Keep all schedule data inside Supabase `public.calendar_blocks` with zero Google OAuth or external calendar dependencies.

## Verification Standards
- Store every schema change under `supabase/migrations/` using the exact 14-digit Supabase version prefix (`YYYYMMDDHHMMSS_<name>.sql`, e.g. `20270101102125_003_phase03_mov_storage.sql`).
  - **CRITICAL (Supabase Preview sync):** If you apply a migration via Supabase MCP `apply_migration`, you MUST immediately call `list_migrations` to read the generated remote `version` and name the local file `<version>_<name>.sql` BEFORE committing. Never commit bare `00X_*.sql` filenames.
  - Run `npm run check:migrations` (also enforced by `.githooks/pre-commit`) before every commit.
- Run typecheck, lint, tests, and production build after every phase.
- Report exact, unedited command outputs and exit codes.
- Never claim verification passed if a command failed or did not run.

## Reporting Standards
- Write `PROJECT_PHASE_XX_COMPLETION_REPORT.md` at the end of every phase containing:
  - Files created, modified, and deleted
  - Database changes and security evidence
  - Exact verification command outputs
  - Issues found and how they were resolved
  - Next phase readiness recommendation
