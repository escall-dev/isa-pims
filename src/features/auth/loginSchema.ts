import { z } from 'zod';

export const loginSchema = z.object({
  username: z
    .string()
    .trim()
    .min(1, 'Username is required.')
    .min(3, 'Username must be at least 3 characters.')
    .max(32, 'Username must be at most 32 characters.')
    .regex(
      /^[a-zA-Z0-9._-]+$/,
      'Username may only contain letters, numbers, dots, underscores, and hyphens.',
    ),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters.'),
});

export type LoginFormInput = z.infer<typeof loginSchema>;

export interface LoginFieldErrors {
  username?: string;
  password?: string;
}

export type LoginValidationResult =
  | {
      success: true;
      data: LoginFormInput;
    }
  | {
      success: false;
      errors: LoginFieldErrors;
    };

/**
 * Validates login form inputs using Zod and returns field-level error messages.
 */
export function validateLoginInput(input: LoginFormInput): LoginValidationResult {
  const parsed = loginSchema.safeParse(input);

  if (parsed.success) {
    return {
      success: true,
      data: parsed.data,
    };
  }

  const errors: LoginFieldErrors = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if (field === 'username' && !errors.username) {
      errors.username = issue.message;
    } else if (field === 'password' && !errors.password) {
      errors.password = issue.message;
    }
  }

  return {
    success: false,
    errors,
  };
}
