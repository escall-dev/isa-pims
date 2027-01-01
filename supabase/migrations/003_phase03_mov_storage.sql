-- ISA-PIMS Phase 03 MOV Storage Vault & Attachment Immutability Migration

-- 1. Enforce mov_files immutability by removing the UPDATE RLS policy
DROP POLICY IF EXISTS mov_files_update_own ON public.mov_files;

-- 2. Create private mov-vault bucket with 10 MB size ceiling and strict MIME allowlist
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'mov-vault',
  'mov-vault',
  false,
  10485760,
  ARRAY[
    'application/pdf',
    'image/png',
    'image/jpeg',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 3. Strict storage.objects RLS policies scoped to mov-vault and user_id root folder
DROP POLICY IF EXISTS mov_vault_select_own ON storage.objects;
DROP POLICY IF EXISTS mov_vault_insert_own ON storage.objects;
DROP POLICY IF EXISTS mov_vault_delete_own ON storage.objects;

CREATE POLICY mov_vault_select_own ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'mov-vault'
    AND (storage.foldername(name))[1] = (select auth.uid())::text
  );

CREATE POLICY mov_vault_insert_own ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'mov-vault'
    AND (storage.foldername(name))[1] = (select auth.uid())::text
  );

CREATE POLICY mov_vault_delete_own ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'mov-vault'
    AND (storage.foldername(name))[1] = (select auth.uid())::text
  );
