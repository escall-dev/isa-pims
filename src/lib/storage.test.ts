import { describe, expect, it } from 'vitest';
import {
  buildMovStoragePath,
  MOV_MAX_FILE_SIZE_BYTES,
  MOV_SIGNED_URL_EXPIRY_SECONDS,
  sanitizeMovFilename,
  validateMovFile,
} from './storage';

describe('MOV storage validation and path utilities', () => {
  it('accepts PDF, PNG, JPEG, and DOCX within the 10 MB limit', () => {
    const allowed = [
      { name: 'memo.pdf', type: 'application/pdf', size: 1024 },
      { name: 'screen.png', type: 'image/png', size: 2048 },
      { name: 'photo.jpg', type: 'image/jpeg', size: 4096 },
      {
        name: 'report.docx',
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        size: MOV_MAX_FILE_SIZE_BYTES,
      },
    ];

    for (const file of allowed) {
      expect(validateMovFile(file)).toEqual({ ok: true });
    }
  });

  it('rejects unsupported MIME types, empty files, and files above 10 MB', () => {
    expect(
      validateMovFile({ name: 'script.exe', type: 'application/x-msdownload', size: 500 }),
    ).toEqual({
      ok: false,
      error: 'Unsupported file type. Allowed formats: PDF, PNG, JPEG, and DOCX.',
    });

    expect(
      validateMovFile({ name: 'empty.pdf', type: 'application/pdf', size: 0 }),
    ).toEqual({
      ok: false,
      error: 'File cannot be empty.',
    });

    expect(
      validateMovFile({
        name: 'huge.png',
        type: 'image/png',
        size: MOV_MAX_FILE_SIZE_BYTES + 1,
      }),
    ).toEqual({
      ok: false,
      error: 'File exceeds the 10 MB maximum size limit.',
    });
  });

  it('sanitizes filenames safely and strips traversal segments', () => {
    expect(sanitizeMovFilename('../../OPDS Memo (Final) #1.pdf')).toBe(
      'OPDS_Memo_Final_1.pdf',
    );
    expect(sanitizeMovFilename('   ...   ')).toBe('attachment');
    expect(sanitizeMovFilename('C:\\fakepath\\Screenshot 2027-01-01.png')).toBe(
      'Screenshot_2027-01-01.png',
    );
  });

  it('builds user_id/daily_log_id/uuid-sanitized_filename paths', () => {
    const path = buildMovStoragePath(
      'user-123',
      'log-456',
      'My DILG Screenshot (1).png',
      'uuid-789',
    );
    expect(path).toBe('user-123/log-456/uuid-789-My_DILG_Screenshot_1.png');
    expect(MOV_SIGNED_URL_EXPIRY_SECONDS).toBe(300);
  });
});
