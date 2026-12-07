import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import AttendancePrice, { AttendancePriceSummary } from '@/imported/app/admin/attendance-price';

const { api } = vi.hoisted(() => ({ api: vi.fn() }));
vi.mock('@/imported/api-client', () => ({ apiFetch: api }));
vi.mock('@/imported/app/admin/api-base', () => ({ useApiBase: () => '/api/admin' }));
const pending = { id: 'a', price_cents: 4500, price_variable: 0, payment_method: 'IN_PERSON', payment_status: 'PENDING', status: 'CONFIRMED', attendance_pricing: null };
const response = (status: number, data: object) => new Response(JSON.stringify(data), { status });
beforeEach(() => api.mockReset());

it('submits a described extra separately and shows the total before confirmation', async () => {
  const updated = vi.fn();
  api.mockResolvedValue(response(200, {}));
  render(<AttendancePrice booking={pending} updated={updated}/>);
  fireEvent.click(screen.getByText('Registrar valor final ou extra'));
  expect(screen.queryByLabelText('Extras (R$)')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Valor combinado (R$)')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Adicionar extra' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Extras (R$)' }), { target: { value: '20,00' } });
  fireEvent.change(screen.getByRole('textbox', { name: 'Descrição do extra' }), { target: { value: 'Pomada' } });
  expect(screen.getByText(/65,00/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Salvar valor' }));
  await waitFor(() => expect(updated).toHaveBeenCalledOnce());
  expect(api.mock.calls[0]![0]).toBe('/api/admin/bookings');
  expect(JSON.parse(api.mock.calls[0]![1].body)).toEqual({ id: 'a', action: 'attendance-value', service_cents: 4500, extra_cents: 2000, extra_note: 'Pomada', version: null });
});

it('keeps the original starting price visible and hides the editor after payment', () => {
  const paid = { ...pending, price_cents: 6500, payment_status: 'PAID', attendance_pricing: { reserved_cents: 4500, reserved_variable: true, version: 'v', service_cents: 4500, extra_cents: 2000, extra_note: 'Pomada' } };
  render(<><AttendancePriceSummary booking={paid}/><AttendancePrice booking={paid} updated={vi.fn()}/></>);
  expect(screen.getByText(/Na reserva: A partir de.*45,00/)).toBeInTheDocument();
  expect(screen.getByText(/65,00/)).toBeInTheDocument();
  expect(screen.queryByText('Editar valor final')).not.toBeInTheDocument();
});

it('preserves the legacy quote when the optional column is not available', async () => {
  const { attendance_pricing: _absent, ...legacy } = pending;
  api.mockResolvedValue(response(200, {}));
  render(<AttendancePrice booking={{ ...legacy, price_cents: 0, price_variable: 1 }} updated={vi.fn()}/>);
  fireEvent.click(screen.getByText('Definir valor combinado'));
  expect(screen.queryByLabelText('Extras (R$)')).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Valor combinado (R$)'), { target: { value: '90,00' } });
  fireEvent.click(screen.getByRole('button', { name: 'Salvar valor' }));
  await waitFor(() => expect(api).toHaveBeenCalledOnce());
  expect(JSON.parse(api.mock.calls[0]![1].body)).toEqual({ id: 'a', action: 'quote', price_cents: 9000 });
});

it('shows a starting price without copying it into the negotiated price field', () => {
  render(<AttendancePrice booking={{ ...pending, price_variable: 1, price_cents: 6000 }} updated={vi.fn()}/>);
  fireEvent.click(screen.getByText('Definir valor combinado'));
  expect(screen.getByText(/60,00/)).toBeVisible();
  expect(screen.getByLabelText('Valor combinado (R$)')).toHaveValue('');
  expect(screen.queryByText('Total do atendimento:')).not.toBeInTheDocument();
});
