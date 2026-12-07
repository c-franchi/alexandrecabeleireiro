import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import Storefront from '@/imported/app/loja/storefront';

const { api } = vi.hoisted(() => ({ api: vi.fn() }));
vi.mock('@/imported/api-client', () => ({ apiFetch: api }));
vi.mock('@/imported/link', () => ({ default: () => null }));
const product = { id: 'gel', name: 'Gel', price_cents: 2500, stock: 2 };
const pixCode = 'example-pix-code-not-for-payment';

beforeEach(() => {
  api.mockReset();
  api.mockImplementation(async (path: string) => new Response(JSON.stringify(path === '/api/store' ? [product] : { id: 'order-id', total_cents: 2500, pix_code: pixCode })));
});
function prepare() {
  render(<Storefront products={[product]} signedIn={false} initialName="Pessoa Teste" initialEmail="teste@example.com" />);
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }));
  fireEvent.change(screen.getByLabelText('WhatsApp / telefone'), { target: { value: '16999990000' } });
  fireEvent.click(screen.getByRole('checkbox'));
}
it('requires a choice and shows no Pix instructions when paying on pickup', async () => {
  prepare();
  expect(screen.getByRole('button', { name: 'Fazer pedido' })).toBeDisabled();
  expect(screen.queryByRole('region', { name: 'Pagamento Pix' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByLabelText('Pagar na retirada'));
  fireEvent.click(screen.getByRole('button', { name: 'Fazer pedido' }));
  expect(await screen.findByText(/O pagamento será feito na retirada/)).toBeVisible();
  expect(JSON.parse(api.mock.calls[0]![1].body).payment_method).toBe('PICKUP');
  // Even an unexpected payment field in a pickup response is ignored.
  expect(screen.queryByDisplayValue(pixCode)).not.toBeInTheDocument();
});
it('shows the QR for the actual order only after explicitly selecting and submitting Pix', async () => {
  prepare();
  fireEvent.click(screen.getByLabelText('Pix agora'));
  expect(screen.queryByRole('region', { name: 'Pagamento Pix' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Comprar e gerar Pix' }));
  expect(await screen.findByDisplayValue(pixCode)).toBeVisible();
  expect(await screen.findByRole('img', { name: 'QR Code Pix para pagamento' })).toBeVisible();
  expect(JSON.parse(api.mock.calls[0]![1].body).payment_method).toBe('PIX');
  fireEvent.click(screen.getByLabelText('Pagar na retirada'));
  expect(screen.queryByDisplayValue(pixCode)).not.toBeInTheDocument();
});
