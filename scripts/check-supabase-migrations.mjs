import { readdirSync } from 'node:fs';
import { join } from 'node:path';

const migrationsDir = join(process.cwd(), 'supabase', 'migrations');
const VALID_MIGRATION_RE = /^(\d{14})_[a-zA-Z0-9_]+\.sql$/;

let entries;
try {
  entries = readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort();
} catch {
  // No migrations directory yet
  process.exit(0);
}

const errors = [];
const seenVersions = new Map();

for (const file of entries) {
  const match = VALID_MIGRATION_RE.exec(file);
  if (!match) {
    errors.push(
      `Invalid migration filename: "supabase/migrations/${file}".\n` +
        `  Expected format: <14-digit-UTC-version>_<name>.sql (e.g. 20270101102125_003_phase03_mov_storage.sql).`,
    );
    continue;
  }

  const version = match[1];
  if (seenVersions.has(version)) {
    errors.push(
      `Duplicate migration version "${version}" in "${seenVersions.get(version)}" and "${file}".`,
    );
  } else {
    seenVersions.set(version, file);
  }
}

if (errors.length > 0) {
  console.error('\n[Supabase Migration Guard] Commit blocked to prevent Supabase Preview failure:\n');
  for (const err of errors) {
    console.error(`- ${err}`);
  }
  console.error(
    '\nHow to fix:\n' +
      '  1. If you applied this migration via Supabase MCP `apply_migration`, call `list_migrations`\n' +
      '     to get the exact remote 14-digit `version` and rename the local file to `<version>_<name>.sql`.\n' +
      '  2. Otherwise, generate the file via `npx supabase migration new <name>`.\n',
  );
  process.exit(1);
}

console.log(`[Supabase Migration Guard] OK (${entries.length} migration file(s) validated).`);
