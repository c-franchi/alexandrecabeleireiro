import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import Home from '@/imported/app/home';

const { site } = vi.hoisted(() => ({
  site: {
    services: [],
    products: [
      { id: 'new', name: 'Kit de tratamento', price_cents: 14000, stock: 1, image_key: null,
        image_urls: ['https://media.example/first.webp?token=test', 'https://media.example/second.webp'],
        image_url: 'https://media.example/secondary-field.webp' },
      { id: 'legacy', name: 'Produto antigo', price_cents: 1000, stock: 1, image_key: 'older-file',
        image_urls: [], image_url: '/__l5e/older.webp' },
      { id: 'empty', name: 'Produto sem foto', price_cents: 1000, stock: 1, image_key: null,
        image_urls: [], image_url: null },
    ],
    portfolio: [],
    plan: 'premium',
  },
}));

vi.mock('@tanstack/react-query', () => ({ useSuspenseQuery: () => ({ data: site }) }));
vi.mock('@/lib/salon-queries', () => ({ siteQuery: {} }));
vi.mock('@/imported/app/site-header', () => ({ default: () => null, HomeSectionLink: () => null }));
vi.mock('@/imported/link', () => ({ default: () => null }));

function cards() {
  const page = new DOMParser().parseFromString(renderToStaticMarkup(<Home />), 'text/html');
  return Array.from(page.querySelectorAll('#produtos .home-product-card'));
}

describe('home product photos', () => {
  it('uses the first catalog photo even when the old image key is null', () => {
    const [card] = cards() as [Element, Element, Element];
    const image = card.querySelector('img');
    expect(image?.getAttribute('src')).toBe(site.products[0]!.image_urls[0]!);
    expect(image?.getAttribute('alt')).toBe(site.products[0]!.name);
    expect(card.getAttribute('href')).toBe('/loja');
  });

  it('falls back to the individual photo URL for older catalog responses', () => {
    const [, card] = cards() as [Element, Element, Element];
    expect(card.querySelector('img')?.getAttribute('src')).toBe(site.products[1]!.image_url);
  });

  it('keeps the placeholder for products without a photo', () => {
    const [, , card] = cards() as [Element, Element, Element];
    expect(card.querySelector('img')).toBeNull();
    expect(card.querySelector('.home-product-placeholder')).not.toBeNull();
  });
});

it('shows a readable WhatsApp link in the homepage footer', async () => {
  const { SiteProvider } = await import('@/imported/app/site-context');
  const { defaultBrand } = await import('@/imported/lib/brand');
  const content = renderToStaticMarkup(<SiteProvider brand={{ ...defaultBrand, whatsapp: '5516999990000' }} modules={[]}><Home /></SiteProvider>);
  const doc = new DOMParser().parseFromString(content, 'text/html');
  const link = doc.querySelector('footer .salon-footer-whatsapp');
  expect(link?.textContent).toBe('Fale pelo WhatsApp');
  expect(link?.getAttribute('href')).toBe('https://wa.me/5516999990000');
});

it('renders configured Pix for Alexandre only, and hides it without configuration', async () => {
  const { SiteProvider } = await import('@/imported/app/site-context');
  const { defaultBrand } = await import('@/imported/lib/brand');
  const { configuredSalonPix } = await import('@/lib/salon-pix.server');
  const render = (brand = defaultBrand) => renderToStaticMarkup(<SiteProvider brand={brand} modules={[]}><Home /></SiteProvider>);
  const data = site as typeof site & { salonPix?: ReturnType<typeof configuredSalonPix> };
  try {
    vi.stubEnv('ALEXANDRE_PUBLIC_PIX_KEY', '');
    expect(configuredSalonPix(defaultBrand)).toBeNull();
    expect(render()).not.toContain('Pix do salão');
    vi.stubEnv('ALEXANDRE_PUBLIC_PIX_KEY', 'salon-fixture@example.com');
    data.salonPix = configuredSalonPix(defaultBrand);
    expect(data.salonPix?.code).toContain('salon-fixture@example.com');
    const pix = new DOMParser().parseFromString(render(), 'text/html').querySelector('footer .salon-pix');
    expect(pix?.querySelector('summary')?.textContent).toBe('Pix do salão');
    expect(pix?.querySelector('img')?.getAttribute('src')).toMatch(/^data:image\/svg\+xml,/);
    expect(pix?.textContent).toContain('salon-fixture@example.com');
    expect(render({ ...defaultBrand, siteUrl: 'https://outro-salao.example' })).not.toContain('Pix do salão');
  } finally {
    delete data.salonPix;
    vi.unstubAllEnvs();
  }
});
