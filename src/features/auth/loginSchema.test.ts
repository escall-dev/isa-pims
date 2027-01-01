import { describe, expect, it } from 'vitest';
import { validateLoginInput } from './loginSchema';

describe('validateLoginInput', () => {
  it('accepts valid trimmed username and password', () => {
    const result = validateLoginInput({
      username: '  isa_analyst  ',
      password: 'secret-password',
    });

    expect(result).toEqual({
      success: true,
      data: {
        username: 'isa_analyst',
        password: 'secret-password',
      },
    });
  });

  it('rejects empty username and short password', () => {
    const result = validateLoginInput({
      username: '   ',
      password: '123',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.username).toBe('Username is required.');
      expect(result.errors.password).toBe(
        'Password must be at least 6 characters.',
      );
    }
  });

  it('rejects username with spaces or invalid characters', () => {
    const result = validateLoginInput({
      username: 'bad user@name',
      password: 'valid-password',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.username).toBe(
        'Username may only contain letters, numbers, dots, underscores, and hyphens.',
      );
      expect(result.errors.password).toBeUndefined();
    }
  });
});
