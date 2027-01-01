import { z } from 'zod';
import { isDateOnOrAfter } from '../../lib/dateUtils';
import type { ProjectPriority, ProjectStatus } from '../../types/database';

export const PROJECT_STATUSES: readonly ProjectStatus[] = [
  'planned',
  'active',
  'on_hold',
  'completed',
  'archived',
] as const;

export const PROJECT_PRIORITIES: readonly ProjectPriority[] = [
  'low',
  'medium',
  'high',
  'critical',
] as const;

const optionalIsoDate = z
  .string()
  .trim()
  .refine(
    (value) => value === '' || /^\d{4}-\d{2}-\d{2}$/.test(value),
    'Use YYYY-MM-DD date format.',
  )
  .transform((value) => (value === '' ? null : value));

export const projectFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Project title is required.')
      .max(160, 'Project title must be at most 160 characters.'),
    system_code: z
      .string()
      .trim()
      .min(1, 'System code is required.')
      .max(40, 'System code must be at most 40 characters.'),
    status: z.enum(['planned', 'active', 'on_hold', 'completed', 'archived']),
    priority: z.enum(['low', 'medium', 'high', 'critical']),
    start_date: optionalIsoDate,
    target_end_date: optionalIsoDate,
  })
  .superRefine((data, ctx) => {
    if (
      data.start_date &&
      data.target_end_date &&
      !isDateOnOrAfter(data.target_end_date, data.start_date)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['target_end_date'],
        message: 'Target end date must be on or after the start date.',
      });
    }
  });

export type ProjectFormRawInput = {
  title: string;
  system_code: string;
  status: ProjectStatus;
  priority: ProjectPriority;
  start_date: string;
  target_end_date: string;
};

export type ProjectFormData = z.infer<typeof projectFormSchema>;

export type ProjectFieldErrors = Partial<
  Record<keyof ProjectFormRawInput, string>
>;

export type ProjectValidationResult =
  | { success: true; data: ProjectFormData }
  | { success: false; errors: ProjectFieldErrors };

export function validateProjectForm(
  input: ProjectFormRawInput,
): ProjectValidationResult {
  const parsed = projectFormSchema.safeParse(input);
  if (parsed.success) {
    return { success: true, data: parsed.data };
  }

  const errors: ProjectFieldErrors = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if (typeof field === 'string' && !(field in errors)) {
      errors[field as keyof ProjectFormRawInput] = issue.message;
    }
  }
  return { success: false, errors };
}
