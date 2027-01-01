import { z } from 'zod';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_24H_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const SCHEDULE_BLOCK_CATEGORIES = [
  'meeting',
  'focus',
  'reminder',
] as const;

export type ScheduleBlockCategory = (typeof SCHEDULE_BLOCK_CATEGORIES)[number];

const optionalUuid = z
  .string()
  .trim()
  .refine(
    (value) =>
      value === '' ||
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        value,
      ),
    'Select a valid project.',
  )
  .transform((value) => (value === '' ? null : value));

export const calendarBlockFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Schedule title is required.')
      .max(160, 'Schedule title must be at most 160 characters.'),
    date: z
      .string()
      .trim()
      .regex(ISO_DATE_RE, 'Enter a valid date (YYYY-MM-DD).'),
    start_time_local: z
      .string()
      .trim()
      .regex(TIME_24H_RE, 'Enter a valid start time (HH:MM).'),
    end_time_local: z
      .string()
      .trim()
      .regex(TIME_24H_RE, 'Enter a valid end time (HH:MM).'),
    project_id: optionalUuid,
  })
  .superRefine((data, ctx) => {
    if (data.end_time_local <= data.start_time_local) {
      ctx.addIssue({
        code: 'custom',
        path: ['end_time_local'],
        message: 'End time must be after start time.',
      });
    }
  })
  .transform((data) => {
    const startLocal = new Date(`${data.date}T${data.start_time_local}:00`);
    const endLocal = new Date(`${data.date}T${data.end_time_local}:00`);
    return {
      title: data.title,
      start_time: startLocal.toISOString(),
      end_time: endLocal.toISOString(),
      project_id: data.project_id,
    };
  });

export type CalendarBlockFormRawInput = {
  title: string;
  date: string;
  start_time_local: string;
  end_time_local: string;
  project_id: string;
};

export type CalendarBlockFormData = z.infer<typeof calendarBlockFormSchema>;

export type CalendarBlockFieldErrors = Partial<
  Record<keyof CalendarBlockFormRawInput, string>
>;

export type CalendarBlockValidationResult =
  | { success: true; data: CalendarBlockFormData }
  | { success: false; errors: CalendarBlockFieldErrors };

export function validateCalendarBlockForm(
  input: CalendarBlockFormRawInput,
): CalendarBlockValidationResult {
  const parsed = calendarBlockFormSchema.safeParse(input);
  if (parsed.success) {
    return { success: true, data: parsed.data };
  }

  const errors: CalendarBlockFieldErrors = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if (typeof field === 'string' && !(field in errors)) {
      errors[field as keyof CalendarBlockFormRawInput] = issue.message;
    }
  }
  return { success: false, errors };
}
