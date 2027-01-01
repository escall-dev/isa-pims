import { describe, expect, it } from 'vitest';
import { validateLoginInput } from './loginSchema';

describe('validateLoginInput', () => {
  it('accepts valid trimmed email and password', () => {
    const result = validateLoginInput({
      email: '  isa3@dilg.gov.ph  ',
      password: 'secret-password',
    });

    expect(result).toEqual({
      success: true,
      data: {
        email: 'isa3@dilg.gov.ph',
        password: 'secret-password',
      },
    });
  });

  it('rejects empty email and short password', () => {
    const result = validateLoginInput({
      email: '   ',
      password: '123',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.email).toBe('Email address is required.');
      expect(result.errors.password).toBe(
        'Password must be at least 6 characters.',
      );
    }
  });

  it('rejects malformed email', () => {
    const result = validateLoginInput({
      email: 'not-an-email',
      password: 'valid-password',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.email).toBe('Enter a valid email address.');
      expect(result.errors.password).toBeUndefined();
    }
  });
});
