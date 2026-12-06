import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import StorePanel from '@/imported/app/admin/store-panel';

vi.mock('@/imported/api-client', () => ({
  apiFetch: vi.fn(async () => ({
    ok: true,
    json: async () => ({
      orders: [],
      products: [
        { id: 'with', name: 'Kit cadastrado com foto', price_cents: 1000, stock: 1, active: 1, image_key: null, image_urls: ['/kit.webp'] },
        { id: 'without', name: 'Kit cadastrado sem foto', price_cents: 1000, stock: 1, active: 1, image_urls: [] },
      ],
    }),
  })),
}));
afterEach(cleanup);

it('shows what is saved and uses the same photo URL as the public catalog', async () => {
  render(<StorePanel />);
  const withPhoto = (await screen.findByText('Kit cadastrado com foto')).closest('li')!;
  const withoutPhoto = screen.getByText('Kit cadastrado sem foto').closest('li')!;
  expect(withPhoto.querySelector('img')).toHaveAttribute('src', '/kit.webp');
  expect(within(withoutPhoto).getByText(/Sem foto disponível/)).toBeInTheDocument();
  fireEvent.click(within(withPhoto).getByRole('button', {name: 'Editar'}));
  expect(screen.getByAltText('Foto 1 atual')).toHaveAttribute('src', '/kit.webp');
});

it('warns immediately when an unsupported photo is selected', () => {
  render(<StorePanel />);
  const input = screen.getByLabelText(/Fotos do produto/);
  fireEvent.change(input, { target: { files: [new File(['photo'], 'foto.heic', {type:'image/heic'})] } });
  expect(screen.getByRole('status')).toHaveTextContent('Use JPG, PNG ou WebP.');
});
