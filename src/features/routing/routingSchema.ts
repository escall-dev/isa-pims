import { z } from 'zod';
import type { DocumentRoutingStatus, DocumentType } from '../../types/database';

export const DOCUMENT_TYPES: readonly DocumentType[] = [
  'memo',
  'letter',
  'endorsement',
  'report',
  'contract',
  'other',
] as const;

export const DOCUMENT_ROUTING_STATUSES: readonly DocumentRoutingStatus[] = [
  'received',
  'for_action',
  'for_signature',
  'routed',
  'released',
  'archived',
] as const;

const requiredIsoDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date (YYYY-MM-DD).');

const optionalIsoDate = z
  .string()
  .trim()
  .refine(
    (value) => value === '' || /^\d{4}-\d{2}-\d{2}$/.test(value),
    'Use YYYY-MM-DD date format.',
  )
  .transform((value) => (value === '' ? null : value));

const optionalText = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength, `Must be at most ${maxLength} characters.`)
    .transform((value) => (value === '' ? null : value));

export const routingFormSchema = z.object({
  control_number: z
    .string()
    .trim()
    .min(1, 'Control number is required.')
    .max(80, 'Control number must be at most 80 characters.'),
  subject: z
    .string()
    .trim()
    .min(1, 'Subject is required.')
    .max(240, 'Subject must be at most 240 characters.'),
  document_type: z.enum([
    'memo',
    'letter',
    'endorsement',
    'report',
    'contract',
    'other',
  ]),
  date_received: requiredIsoDate,
  due_date: optionalIsoDate,
  pending_signatory: optionalText(120),
  status: z.enum([
    'received',
    'for_action',
    'for_signature',
    'routed',
    'released',
    'archived',
  ]),
  remarks: optionalText(500),
});

export type RoutingFormRawInput = {
  control_number: string;
  subject: string;
  document_type: DocumentType;
  date_received: string;
  due_date: string;
  pending_signatory: string;
  status: DocumentRoutingStatus;
  remarks: string;
};

export type RoutingFormData = z.infer<typeof routingFormSchema>;

export type RoutingFieldErrors = Partial<
  Record<keyof RoutingFormRawInput, string>
>;

export type RoutingValidationResult =
  | { success: true; data: RoutingFormData }
  | { success: false; errors: RoutingFieldErrors };

export function validateRoutingForm(
  input: RoutingFormRawInput,
): RoutingValidationResult {
  const parsed = routingFormSchema.safeParse(input);
  if (parsed.success) {
    return { success: true, data: parsed.data };
  }

  const errors: RoutingFieldErrors = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if (typeof field === 'string' && !(field in errors)) {
      errors[field as keyof RoutingFormRawInput] = issue.message;
    }
  }
  return { success: false, errors };
}
