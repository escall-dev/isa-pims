import { compressImageForMov } from '../../lib/imageCompression';
import {
  buildMovStoragePath,
  removeMovObjects,
  uploadMovObject,
  validateMovFile,
} from '../../lib/storage';
import { supabase } from '../../lib/supabase';
import type { MovFile } from '../../types/database';

const MOV_COLUMNS =
  'id, user_id, daily_log_id, storage_path, file_name, mime_type, file_size_bytes, created_at';

function requireClient() {
  if (!supabase) {
    throw new Error('Supabase client is not configured.');
  }
  return supabase;
}

export interface UploadMovParams {
  userId: string;
  dailyLogId: string;
  file: File;
}

/**
 * Validates, compresses (PNG/JPEG), uploads to private mov-vault, and inserts mov_files metadata.
 * Rolls back the storage object if metadata insertion fails to prevent orphan objects.
 */
export async function uploadMovAttachment({
  userId,
  dailyLogId,
  file,
}: UploadMovParams): Promise<MovFile> {
  const initialCheck = validateMovFile(file);
  if (!initialCheck.ok) {
    throw new Error(initialCheck.error);
  }

  const preparedFile = await compressImageForMov(file);

  const postCheck = validateMovFile(preparedFile);
  if (!postCheck.ok) {
    throw new Error(postCheck.error);
  }

  const storagePath = buildMovStoragePath(userId, dailyLogId, preparedFile.name);
  await uploadMovObject(storagePath, preparedFile);

  const client = requireClient();
  const { data, error } = await client
    .from('mov_files')
    .insert({
      daily_log_id: dailyLogId,
      storage_path: storagePath,
      file_name: preparedFile.name,
      mime_type: preparedFile.type,
      file_size_bytes: preparedFile.size,
    })
    .select(MOV_COLUMNS)
    .single();

  if (error) {
    await removeMovObjects([storagePath]).catch(() => undefined);
    throw new Error(error.message);
  }

  return data;
}

/**
 * Removes both the storage object from mov-vault and the corresponding mov_files row.
 */
export async function deleteMovAttachment(
  mov: Pick<MovFile, 'id' | 'storage_path'>,
): Promise<void> {
  await removeMovObjects([mov.storage_path]);

  const client = requireClient();
  const { error } = await client
    .from('mov_files')
    .delete()
    .eq('id', mov.id);

  if (error) {
    throw new Error(error.message);
  }
}
