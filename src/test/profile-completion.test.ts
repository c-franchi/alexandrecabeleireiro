import { describe, expect, it } from 'vitest';
import { profileComplete, validProfilePhone } from '@/imported/lib/profile-completion';

describe('mandatory first-login profile', () => {
  it('requires a phone even when Google supplied a name', () => {
    expect(profileComplete({ name: 'Cliente Teste', phone: '' })).toBe(false);
    expect(profileComplete({ name: 'Cliente Teste' })).toBe(false);
  });
  it('accepts DDD phones and refuses empty, short or nonnumeric phones', () => {
    expect(validProfilePhone('(16) 99999-1234')).toBe(true);
    expect(validProfilePhone('+55 16 99999-1234')).toBe(true);
    for (const phone of ['', '999991234', 'abcdefghijk', '1234567890123456']) expect(validProfilePhone(phone)).toBe(false);
  });
  it('allows continuation only with both name and valid phone', () => {
    expect(profileComplete({ name: 'Cliente Teste', phone: '16999991234' })).toBe(true);
    expect(profileComplete({ name: ' ', phone: '16999991234' })).toBe(false);
  });
});