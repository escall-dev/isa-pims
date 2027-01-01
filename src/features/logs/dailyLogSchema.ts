import { z } from 'zod';
import type { CutoffPeriod } from '../../types/database';

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Auto-derives cutoff_period from an ISO YYYY-MM-DD log_date:
 * Days 1-15 -> 'first_half', Days 16-31 -> 'second_half'.
 */
export function deriveCutoffPeriod(logDate: string): CutoffPeriod {
  const parts = logDate.split('-');
  const day = Number.parseInt(parts[2] ?? '', 10);
  if (!Number.isFinite(day) || day <= 15) {
    return 'first_half';
  }
  return 'second_half';
}

const optionalUuid = z
  .string()
  .trim()
  .refine(
    (value) =>
      value === '' ||
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        value,
      ),
    'Select a valid item.',
  )
  .transform((value) => (value === '' ? null : value));

const optionalText = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength, `Must be at most ${maxLength} characters.`)
    .transform((value) => (value === '' ? null : value));

export const dailyLogFormSchema = z
  .object({
    log_date: z
      .string()
      .trim()
      .regex(ISO_DATE_PATTERN, 'Enter a valid date (YYYY-MM-DD).')
      .refine((value) => {
        const parts = value.split('-').map(Number);
        const year = parts[0];
        const month = parts[1];
        const day = parts[2];
        if (!year || !month || !day) {
          return false;
        }
        const date = new Date(Date.UTC(year, month - 1, day));
        return (
          date.getUTCFullYear() === year &&
          date.getUTCMonth() === month - 1 &&
          date.getUTCDate() === day
        );
      }, 'Enter a valid calendar date.'),
    project_id: optionalUuid,
    ipcr_target_id: optionalUuid,
    raw_note: z
      .string()
      .trim()
      .min(1, 'Accomplishment note is required.')
      .max(2000, 'Accomplishment note must be at most 2000 characters.'),
    formal_output: optionalText(2000),
  })
  .transform((data) => ({
    ...data,
    cutoff_period: deriveCutoffPeriod(data.log_date),
  }));

export type DailyLogFormRawInput = {
  log_date: string;
  project_id: string;
  ipcr_target_id: string;
  raw_note: string;
  formal_output: string;
};

export type DailyLogFormData = z.infer<typeof dailyLogFormSchema>;

export type DailyLogFieldErrors = Partial<
  Record<keyof DailyLogFormRawInput, string>
>;

export type DailyLogValidationResult =
  | { success: true; data: DailyLogFormData }
  | { success: false; errors: DailyLogFieldErrors };

export function validateDailyLogForm(
  input: DailyLogFormRawInput,
): DailyLogValidationResult {
  const parsed = dailyLogFormSchema.safeParse(input);
  if (parsed.success) {
    return { success: true, data: parsed.data };
  }

  const errors: DailyLogFieldErrors = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if (typeof field === 'string' && !(field in errors)) {
      errors[field as keyof DailyLogFormRawInput] = issue.message;
    }
  }
  return { success: false, errors };
}
