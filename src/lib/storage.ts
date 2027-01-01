import { supabase } from './supabase';

export const MOV_BUCKET = 'mov-vault';
export const MOV_MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB (10485760)
export const MOV_SIGNED_URL_EXPIRY_SECONDS = 300;

export const MOV_ALLOWED_MIME_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
] as const;

export type AllowedMovMimeType = (typeof MOV_ALLOWED_MIME_TYPES)[number];

export const MOV_ACCEPT_ATTRIBUTE =
  '.pdf,.png,.jpg,.jpeg,.docx,application/pdf,image/png,image/jpeg,application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export interface MovFileDescriptor {
  name: string;
  type: string;
  size: number;
}

export type MovFileValidationResult =
  | { ok: true }
  | { ok: false; error: string };

export function isAllowedMovMimeType(mimeType: string): mimeType is AllowedMovMimeType {
  return (MOV_ALLOWED_MIME_TYPES as readonly string[]).includes(mimeType);
}

export function isPreviewableImageMime(mimeType: string): boolean {
  return mimeType === 'image/png' || mimeType === 'image/jpeg';
}

/**
 * Validates client-side MOV MIME type and 10 MB size ceiling before upload.
 */
export function validateMovFile(file: MovFileDescriptor): MovFileValidationResult {
  if (!isAllowedMovMimeType(file.type)) {
    return {
      ok: false,
      error:
        'Unsupported file type. Allowed formats: PDF, PNG, JPEG, and DOCX.',
    };
  }

  if (file.size <= 0) {
    return {
      ok: false,
      error: 'File cannot be empty.',
    };
  }

  if (file.size > MOV_MAX_FILE_SIZE_BYTES) {
    return {
      ok: false,
      error: 'File exceeds the 10 MB maximum size limit.',
    };
  }

  return { ok: true };
}

/**
 * Sanitizes an untrusted filename into a safe storage object segment while preserving extension.
 */
export function sanitizeMovFilename(fileName: string): string {
  const baseName = fileName.split(/[\\/]/).pop() ?? '';
  const cleaned = baseName
    .trim()
    .replace(/\.{2,}/g, '.')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/[_-]+\./g, '.')
    .replace(/^[._-]+|[._-]+$/g, '');

  if (cleaned.length === 0) {
    return 'attachment';
  }
  return cleaned.slice(0, 120);
}

/**
 * Builds the strict path format: user_id/daily_log_id/uuid-sanitized_filename
 */
export function buildMovStoragePath(
  userId: string,
  dailyLogId: string,
  fileName: string,
  objectId: string = crypto.randomUUID(),
): string {
  const safeUser = userId.trim();
  const safeLog = dailyLogId.trim();
  const safeFile = sanitizeMovFilename(fileName);
  return `${safeUser}/${safeLog}/${objectId}-${safeFile}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function requireClient() {
  if (!supabase) {
    throw new Error('Supabase client is not configured.');
  }
  return supabase;
}

export async function uploadMovObject(
  storagePath: string,
  file: File,
): Promise<void> {
  const client = requireClient();
  const { error } = await client.storage
    .from(MOV_BUCKET)
    .upload(storagePath, file, {
      contentType: file.type,
      upsert: false,
    });

  if (error) {
    throw new Error(error.message);
  }
}

export async function createMovSignedUrl(
  storagePath: string,
): Promise<string> {
  const client = requireClient();
  const { data, error } = await client.storage
    .from(MOV_BUCKET)
    .createSignedUrl(storagePath, MOV_SIGNED_URL_EXPIRY_SECONDS);

  if (error || !data?.signedUrl) {
    throw new Error(error?.message ?? 'Failed to generate signed URL.');
  }
  return data.signedUrl;
}

export async function removeMovObjects(storagePaths: string[]): Promise<void> {
  if (storagePaths.length === 0) {
    return;
  }
  const client = requireClient();
  const { error } = await client.storage
    .from(MOV_BUCKET)
    .remove(storagePaths);

  if (error) {
    throw new Error(error.message);
  }
}
