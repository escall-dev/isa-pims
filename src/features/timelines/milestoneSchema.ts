import { z } from 'zod';
import type { MilestoneStatus, MilestoneType } from '../../types/database';

export const MILESTONE_TYPES: readonly MilestoneType[] = [
  'deliverable',
  'review',
  'deployment',
  'approval',
  'other',
] as const;

export const MILESTONE_STATUSES: readonly MilestoneStatus[] = [
  'pending',
  'in_progress',
  'completed',
  'blocked',
] as const;

const optionalIsoDate = z
  .string()
  .trim()
  .refine(
    (value) => value === '' || /^\d{4}-\d{2}-\d{2}$/.test(value),
    'Use YYYY-MM-DD date format.',
  )
  .transform((value) => (value === '' ? null : value));

export const milestoneFormSchema = z.object({
  project_id: z.string().uuid('Select a valid project.'),
  title: z
    .string()
    .trim()
    .min(1, 'Milestone title is required.')
    .max(160, 'Milestone title must be at most 160 characters.'),
  milestone_type: z.enum([
    'deliverable',
    'review',
    'deployment',
    'approval',
    'other',
  ]),
  due_date: optionalIsoDate,
  status: z.enum(['pending', 'in_progress', 'completed', 'blocked']),
});

export type MilestoneFormRawInput = {
  project_id: string;
  title: string;
  milestone_type: MilestoneType;
  due_date: string;
  status: MilestoneStatus;
};

export type MilestoneFormData = z.infer<typeof milestoneFormSchema>;

export type MilestoneFieldErrors = Partial<
  Record<keyof MilestoneFormRawInput, string>
>;

export type MilestoneValidationResult =
  | { success: true; data: MilestoneFormData }
  | { success: false; errors: MilestoneFieldErrors };

export function validateMilestoneForm(
  input: MilestoneFormRawInput,
): MilestoneValidationResult {
  const parsed = milestoneFormSchema.safeParse(input);
  if (parsed.success) {
    return { success: true, data: parsed.data };
  }

  const errors: MilestoneFieldErrors = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if (typeof field === 'string' && !(field in errors)) {
      errors[field as keyof MilestoneFormRawInput] = issue.message;
    }
  }
  return { success: false, errors };
}
