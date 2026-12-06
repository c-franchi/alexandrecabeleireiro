import { describe, expect, it, vi } from 'vitest';
import platform from '@/imported/config/platform.json';
import { privateDispatch } from '@/lib/salon.server';

vi.mock('@/lib/salon-notifications.server', () => ({}));

function settingsContext(email: string) {
  const saved = vi.fn(async (_row: { key: string; value: string }) => ({ error: null }));
  const settings = [{ key: 'installation_brand', value: JSON.stringify({ name: 'Salão', theme: 'barber' }) }];
  const context = { supabase: {
    auth: { getUser: async () => ({ data: { user: { id: 'test-user', email, email_confirmed_at: '2026-12-06' } } }) },
    rpc: async () => ({ data: true }),
    from: (table: string) => {
      if (table === 'settings') return { select: async () => ({ data: settings }), upsert: saved };
      if (table === 'profiles') return { select: () => ({ eq: () => ({
        maybeSingle: async () => ({ data: { name: 'Administrador do salão', phone: '16999887766' } }),
      }) }) };
      throw Error('Unexpected table in test');
    },
  } };
  return { saved, request: (body: object, path = '/api/admin/brand') =>
    privateDispatch({ path, method: 'PUT', body }, context) };
}

describe('theme setting authorization', () => {
  it('rejects a theme change by a salon admin without writing settings', async () => {
    const { request, saved } = settingsContext('salon@example.test');
    expect(await request({ name: 'Salão', theme: 'estetica' })).toMatchObject({ status: 403 });
    expect(saved).not.toHaveBeenCalled();
  });

  it('preserves the current theme when the salon admin edits normal presentation fields', async () => {
    const { request, saved } = settingsContext('salon@example.test');
    expect(await request({ name: 'Nome atualizado' })).toMatchObject({ status: 200 });
    expect(saved).toHaveBeenCalledWith({ key: 'installation_brand', value: JSON.stringify({ name: 'Nome atualizado', theme: 'barber' }) });
  });

  it('lets the verified platform administrator choose another valid theme', async () => {
    const { request, saved } = settingsContext(platform.administratorEmail);
    expect(await request({ name: 'Salão', theme: 'estetica' })).toMatchObject({ status: 200 });
    expect(saved).toHaveBeenCalledWith({ key: 'installation_brand', value: JSON.stringify({ name: 'Salão', theme: 'estetica' }) });
  });

  it('stores only public profile fields when saving the ordinary salon profile', async () => {
    const { request, saved } = settingsContext('salon@example.test');
    const profile = { name: 'Salão', bio: 'Descrição', yearsExperience: 5 };
    expect(await request({ ...profile, theme: 'estetica' }, '/api/admin/profile')).toMatchObject({ status: 200 });
    expect(saved).toHaveBeenCalledWith({ key: 'barber_profile', value: JSON.stringify(profile) });
  });
});
