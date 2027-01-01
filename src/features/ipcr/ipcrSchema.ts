import { z } from 'zod';

const nonNegativeInteger = z
  .string()
  .trim()
  .refine((val) => /^\d+$/.test(val), 'Enter a non-negative whole number.')
  .transform((val) => Number.parseInt(val, 10))
  .refine((num) => Number.isSafeInteger(num) && num >= 0, 'Must be 0 or greater.');

export const ipcrFormSchema = z.object({
  semester_label: z
    .string()
    .trim()
    .min(1, 'Semester label is required.')
    .max(60, 'Semester label must be at most 60 characters.'),
  mfo_category: z
    .string()
    .trim()
    .min(1, 'MFO category is required.')
    .max(120, 'MFO category must be at most 120 characters.'),
  target_description: z
    .string()
    .trim()
    .min(1, 'Target description is required.')
    .max(400, 'Target description must be at most 400 characters.'),
  target_count: nonNegativeInteger,
  current_count: nonNegativeInteger,
});

export type IpcrFormRawInput = {
  semester_label: string;
  mfo_category: string;
  target_description: string;
  target_count: string;
  current_count: string;
};

export type IpcrFormData = z.infer<typeof ipcrFormSchema>;

export type IpcrFieldErrors = Partial<Record<keyof IpcrFormRawInput, string>>;

export type IpcrValidationResult =
  | { success: true; data: IpcrFormData }
  | { success: false; errors: IpcrFieldErrors };

export function validateIpcrForm(
  input: IpcrFormRawInput,
): IpcrValidationResult {
  const parsed = ipcrFormSchema.safeParse(input);
  if (parsed.success) {
    return { success: true, data: parsed.data };
  }

  const errors: IpcrFieldErrors = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if (typeof field === 'string' && !(field in errors)) {
      errors[field as keyof IpcrFormRawInput] = issue.message;
    }
  }
  return { success: false, errors };
}

/**
 * Individual target completion percentage (actual, uncapped, 1 decimal place).
 * Returns 0 when target_count <= 0 to avoid division by zero.
 */
export function calculateTargetCompletionPct(
  currentCount: number,
  targetCount: number,
): number {
  if (targetCount <= 0 || currentCount <= 0) {
    return 0;
  }
  return Math.round((currentCount / targetCount) * 1000) / 10;
}

/**
 * Overall weighted IPCR completion rate: sum(min(current, target)) / sum(target),
 * capped at 100% per target so over-achievement on one target does not mask unfinished targets.
 */
export function calculateOverallIpcrCompletionPct(
  targets: readonly { current_count: number; target_count: number }[],
): number {
  let totalTarget = 0;
  let cappedCompleted = 0;

  for (const item of targets) {
    if (item.target_count > 0) {
      totalTarget += item.target_count;
      cappedCompleted += Math.min(Math.max(0, item.current_count), item.target_count);
    }
  }

  if (totalTarget === 0) {
    return 0;
  }
  return Math.round((cappedCompleted / totalTarget) * 1000) / 10;
}
