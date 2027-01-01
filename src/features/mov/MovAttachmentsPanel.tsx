import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getErrorMessage } from '../../lib/queryClient';
import { queryKeys } from '../../lib/queryKeys';
import {
  createMovSignedUrl,
  formatFileSize,
  isPreviewableImageMime,
  MOV_ACCEPT_ATTRIBUTE,
} from '../../lib/storage';
import type { MovFile } from '../../types/database';
import { deleteMovAttachment, uploadMovAttachment } from './movApi';

interface MovAttachmentItemProps {
  mov: MovFile;
  onDelete: (mov: MovFile) => void;
  isDeleting: boolean;
}

function MovAttachmentItem({
  mov,
  onDelete,
  isDeleting,
}: MovAttachmentItemProps) {
  const isImage = isPreviewableImageMime(mov.mime_type);

  const signedUrlQuery = useQuery({
    queryKey: queryKeys.mov.signedUrl(mov.storage_path),
    queryFn: () => createMovSignedUrl(mov.storage_path),
    staleTime: 240_000, // Refresh before 300s expiry
    gcTime: 270_000,
  });

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-2.5">
      <div className="flex min-w-0 items-center gap-3">
        {isImage && signedUrlQuery.data ? (
          <a
            href={signedUrlQuery.data}
            target="_blank"
            rel="noreferrer"
            className="block h-12 w-12 shrink-0 overflow-hidden rounded border border-slate-200 bg-slate-100"
          >
            <img
              src={signedUrlQuery.data}
              alt={mov.file_name}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          </a>
        ) : (
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded border border-slate-200 bg-slate-100 text-[10px] font-bold text-slate-600 uppercase">
            {mov.mime_type === 'application/pdf'
              ? 'PDF'
              : mov.mime_type.includes('wordprocessingml')
                ? 'DOCX'
                : 'IMG'}
          </div>
        )}

        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-slate-900">
            {mov.file_name}
          </p>
          <p className="text-[11px] text-slate-500">
            {formatFileSize(mov.file_size_bytes)} · Signed URL (5m)
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {signedUrlQuery.data ? (
          <a
            href={signedUrlQuery.data}
            download={mov.file_name}
            target="_blank"
            rel="noreferrer"
            className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Download
          </a>
        ) : (
          <span className="text-[11px] text-slate-400">
            {signedUrlQuery.isError ? 'URL error' : 'Signing...'}
          </span>
        )}
        <button
          type="button"
          disabled={isDeleting}
          onClick={() => onDelete(mov)}
          className="rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-40"
        >
          Remove
        </button>
      </div>
    </li>
  );
}

interface MovAttachmentsPanelProps {
  userId: string;
  dailyLogId: string;
  attachments: MovFile[];
}

export function MovAttachmentsPanel({
  userId,
  dailyLogId,
  attachments,
}: MovAttachmentsPanelProps) {
  const qc = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [panelError, setPanelError] = useState<string | null>(null);

  const uploadMutation = useMutation({
    mutationFn: async (files: File[]) => {
      for (const file of files) {
        await uploadMovAttachment({ userId, dailyLogId, file });
      }
    },
    onSuccess: async () => {
      setPanelError(null);
      await qc.invalidateQueries({ queryKey: queryKeys.logs.all });
    },
    onError: (error) => {
      setPanelError(getErrorMessage(error, 'Failed to upload MOV file.'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteMovAttachment,
    onSuccess: async () => {
      setPanelError(null);
      await qc.invalidateQueries({ queryKey: queryKeys.logs.all });
    },
    onError: (error) => {
      setPanelError(getErrorMessage(error, 'Failed to delete MOV file.'));
    },
  });

  function handleFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) {
      return;
    }
    setPanelError(null);
    uploadMutation.mutate(Array.from(fileList));
  }

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    handleFiles(event.target.files);
    event.target.value = '';
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    handleFiles(event.dataTransfer.files);
  }

  return (
    <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-xs font-semibold text-slate-700">
          MOV Attachments ({attachments.length})
        </p>
        <button
          type="button"
          disabled={uploadMutation.isPending}
          onClick={() => fileInputRef.current?.click()}
          className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
        >
          {uploadMutation.isPending ? 'Uploading...' : 'Add MOV'}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept={MOV_ACCEPT_ATTRIBUTE}
          onChange={handleInputChange}
          className="hidden"
        />
      </div>

      <div
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`rounded-lg border border-dashed px-3 py-2.5 text-center text-xs transition ${
          isDragging
            ? 'border-blue-500 bg-blue-50 text-blue-800'
            : 'border-slate-300 bg-white text-slate-500'
        }`}
      >
        Drag and drop PDF, PNG, JPEG, or DOCX (max 10 MB; screenshots auto-compressed)
      </div>

      {panelError ? (
        <p role="alert" className="mt-2 text-xs text-red-600">
          {panelError}
        </p>
      ) : null}

      {attachments.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {attachments.map((mov) => (
            <MovAttachmentItem
              key={mov.id}
              mov={mov}
              isDeleting={deleteMutation.isPending}
              onDelete={(item) => deleteMutation.mutate(item)}
            />
          ))}
        </ul>
      ) : null}
    </div>
  );
}
