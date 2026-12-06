import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AdminPage from '@/imported/app/admin/content';

const session = vi.hoisted(() => ({ isPlatformAdmin: false }));
vi.mock('@tanstack/react-query', () => ({
  useQuery: ({ queryKey }: { queryKey: string[] }) =>
    queryKey[0] === 'salon-user'
      ? { data: { id: 'test-user' } }
      : { data: { isAdmin: true, isPlatformAdmin: session.isPlatformAdmin } },
}));
vi.mock('@tanstack/react-start', () => ({ useServerFn: vi.fn() }));
vi.mock('@/lib/salon.functions', () => ({ protectedRequest: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
vi.mock('@/imported/app/admin/notification-center', () => ({ default: () => null }));
vi.mock('@/imported/app/admin/demo-panel', () => ({ default: () => null }));
vi.mock('@/imported/api-client', () => ({
  apiFetch: vi.fn(async (path: string) => ({
    json: async () => {
      if (path === '/api/admin/plan') return { plan: 'premium', canManagePlan: session.isPlatformAdmin };
      if (path === '/api/admin/brand') return { name: 'Salão', theme: 'barber' };
      return {};
    },
  })),
}));

afterEach(cleanup);

describe('theme settings in the real admin panel', () => {
  it.each([false, true])('does not show a theme picker in Configurações (platform admin: %s)', async (master) => {
    session.isPlatformAdmin = master;
    render(<AdminPage section="configuracoes" />);
    expect(await screen.findByRole('heading', { name: 'Horário de atendimento' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Tema do site' })).not.toBeInTheDocument();
    expect(screen.queryByRole('radiogroup', { name: 'Tema do site' })).not.toBeInTheDocument();
  });

  it('hides initial setup from salon admins, including when navigating directly', () => {
    session.isPlatformAdmin = false;
    render(<AdminPage section="inicio" />);
    expect(screen.getByRole('alert')).toHaveTextContent('exclusiva da administração da plataforma');
    expect(screen.queryByRole('link', { name: 'Configuração inicial' })).not.toBeInTheDocument();
    expect(screen.queryByRole('radiogroup', { name: 'Tema do site' })).not.toBeInTheDocument();
  });

  it('keeps the theme picker in initial setup for the platform admin', async () => {
    session.isPlatformAdmin = true;
    render(<AdminPage section="inicio" />);
    expect(screen.getByRole('link', { name: 'Configuração inicial' })).toBeInTheDocument();
    expect(await screen.findByRole('radiogroup', { name: 'Tema do site' })).toBeInTheDocument();
  });
});
