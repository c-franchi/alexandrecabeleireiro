import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SiteProvider } from '@/imported/app/site-context';
import AdminPage from '@/imported/app/admin/content';
import { authViewportScale } from '@/imported/lib/pwa-auth-layout';
import ProfileCompletionGate from '@/imported/app/profile-completion-gate';

const { getUser, apiFetch, request, adminRendered } = vi.hoisted(() => ({
  getUser: vi.fn(), apiFetch: vi.fn(), request: vi.fn(), adminRendered: vi.fn(),
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { getUser } } }));
vi.mock('@/imported/api-client', () => ({ apiFetch }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: () => request }));
vi.mock('@/lib/salon.functions', () => ({ protectedRequest() {} }));
vi.mock('@/imported/app/admin/shell', () => ({ default: () => { adminRendered(); return <p>Admin shell</p>; } }));
vi.mock('@/imported/app/admin/demo-panel', () => ({ default: () => null }));
vi.mock('@/imported/app/cliente/google-login', () => ({ default: () => null }));

const customer = { id: 'customer', email: 'fake@example.com' };
const brand = { name: 'Salão de teste', tagline: 'Agendamentos', logo: '/fake-logo.svg' };
function show(view: React.ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><SiteProvider brand={brand} modules={['agenda']} plan="agenda">{view}</SiteProvider></QueryClientProvider>);
}
beforeEach(() => vi.resetAllMocks());

describe('telas de acesso', () => {
  it('uses only the scissors loader while the profile check is pending', () => {
    getUser.mockReturnValue(new Promise(() => {}));
    show(<ProfileCompletionGate><p>Conteúdo protegido</p></ProfileCompletionGate>);
    expect(screen.getByRole('status')).toHaveTextContent('Carregando…');
    expect(screen.getByRole('status').querySelector('svg')).toBeInTheDocument();
    expect(screen.queryByText(/Verificando|Acesso à conta/)).not.toBeInTheDocument();
  });
  it('compensates a desktop-width layout only for standalone phones', () => {
    const phone = { standalone: true, touch: true, screenWidth: 393, layoutWidth: 980 };
    expect(authViewportScale(phone)).toBeCloseTo(2.49);
    expect(authViewportScale({ ...phone, layoutWidth: 393 })).toBe(1);
    expect(authViewportScale({ ...phone, standalone: false })).toBe(1);
    expect(authViewportScale({ ...phone, screenWidth: 820 })).toBe(1);
  });
  it('keeps a regular customer out of management and offers compact branding and client recovery', async () => {
    getUser.mockResolvedValue({ data: { user: customer } });
    request.mockResolvedValue({ status: 200, body: { isAdmin: false } });
    show(<AdminPage section="agenda"/>);
    expect(await screen.findByRole('heading', { name: 'Acesso restrito à administração' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Ir para Área do Cliente' })).toHaveAttribute('href', '/cliente');
    expect(screen.getByRole('button', { name: 'Trocar de conta' })).toBeVisible();
    expect(screen.getByRole('img')).toHaveAttribute('width', '176');
    expect(screen.queryByRole('tab', { name: 'Criar conta' })).not.toBeInTheDocument();
    expect(adminRendered).not.toHaveBeenCalled();
  });
  it('keeps first-access inputs inside the dedicated mobile frame', async () => {
    getUser.mockResolvedValue({ data: { user: customer } });
    apiFetch.mockResolvedValue(new Response(JSON.stringify({ name: 'Pessoa teste', email: customer.email, phone: '' })));
    show(<ProfileCompletionGate><p>Conteúdo protegido</p></ProfileCompletionGate>);
    expect(await screen.findByRole('heading', { name: 'Complete seu perfil' })).toBeVisible();
    expect(screen.getByRole('main')).toHaveAttribute('data-auth-view', 'profile-required');
    expect(screen.getByRole('img')).toHaveAttribute('height', '44');
    expect(screen.getByRole('textbox', { name: 'Telefone com DDD' })).toHaveAttribute('inputmode', 'tel');
    expect(screen.queryByText('Conteúdo protegido')).not.toBeInTheDocument();
  });
});
