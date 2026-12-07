import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BookingForm from '@/imported/app/agendar/booking-form';
import Profile from '@/imported/app/cliente/profile';

const { api } = vi.hoisted(() => ({ api: vi.fn() }));
vi.mock('@/imported/api-client', () => ({ apiFetch: api }));
vi.mock('@/imported/app/cliente/account-access', () => ({ default: () => null }));
vi.mock('@/imported/app/cliente/receipt-upload', () => ({ default: () => null }));

const service = { id: 'cut', name: 'Corte', description: '', duration_min: 30, price_cents: 3500, allow_in_person_payment: 1 };
const bookingDate = '2099-12-09';
const respond = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
let finish: (response: Response) => void;
beforeEach(() => {
  api.mockReset();
  HTMLElement.prototype.scrollIntoView = vi.fn();
  api.mockImplementation(async (path: string) => {
    if (path === '/api/auth/me') return respond({ email: 'fixture@example.com' });
    if (path === '/api/cliente/profile') return respond({ name: 'Cliente teste', phone: '16999990000' });
    if (path === '/api/services') return respond([service]);
    if (path.includes('availability')) return respond({ dates: [bookingDate], times: ['11:00'] });
    if (path === '/api/bookings') return new Promise<Response>(resolve => { finish = resolve; });
    throw new Error('Unexpected fixture call: ' + path);
  });
});
afterEach(() => vi.restoreAllMocks());

describe('mobile booking feedback', () => {
  it('prevents duplicates, announces the pending request and displays success', async () => {
    render(<BookingForm initialServices={[service]} requestedService="cut" requestedDate={bookingDate} requestedTime="11:00" googleId="managed"/>);
    const confirm = await screen.findByRole('button', { name: 'Confirmar agendamento' });
    fireEvent.click(screen.getByRole('checkbox'));
    const form = confirm.closest('form')!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(screen.getByRole('status').textContent).toContain('Confirmando seu agendamento');
    expect(screen.getByRole('button', { name: 'Confirmando…' })).toBeDisabled();
    expect(api.mock.calls.filter(([path]) => path === '/api/bookings')).toHaveLength(1);
    finish(respond({ id: 'fake-booking' }, 201));
    expect(await screen.findByRole('heading', { name: 'Agendamento confirmado' })).toBeInTheDocument();
  });

  it('shows the actual error and restores the ability to try again', async () => {
    render(<BookingForm initialServices={[service]} requestedService="cut" requestedDate={bookingDate} requestedTime="11:00" googleId="managed"/>);
    await screen.findByRole('button', { name: 'Confirmar agendamento' });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar agendamento' }));
    finish(respond({ error: 'Este horário não está mais disponível.' }, 409));
    expect(await screen.findByRole('alert')).toHaveTextContent('Este horário não está mais disponível.');
    expect(screen.getByRole('button', { name: 'Confirmar agendamento' })).toBeEnabled();
  });

  it('reuses the loaded first-login profile and persists only editable fields', async () => {
    const onSaved = vi.fn();
    render(<Profile required initialProfile={{ name: 'Pessoa teste', email: 'fixture@example.com' }} onSaved={onSaved}/>);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Complete seu perfil');
    expect(screen.getByRole('textbox', { name: 'E-mail' })).toHaveAttribute('readonly');
    expect(api).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole('textbox', { name: 'Telefone com DDD' }), { target: { value: '16999990000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar e continuar' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
    expect(api).toHaveBeenCalledWith('/api/cliente/profile', expect.objectContaining({ method: 'PATCH', body: JSON.stringify({ name: 'Pessoa teste', phone: '16999990000' }) }));
  });
});
