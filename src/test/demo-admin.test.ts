import { describe, it, expect } from 'vitest';
import { createDemoAdmin, demoAdminReducer } from '@/imported/lib/demo-admin';
import { buildManifest } from '@/imported/lib/pwa-identity';
import brand from '@/imported/config/brand.json';

describe('Isolated management demo', () => {
  it('uses pet services and simulated pet customers, not barber services', () => {
    const state = createDemoAdmin('petshop');
    expect(state.services.some((s: {name:string}) => s.name === 'Banho e tosa')).toBe(true);
    expect(state.services.some((s: {name:string}) => s.name === 'Corte masculino')).toBe(false);
    expect(state.bookings[0]?.name).toBe('Ana Souza · Thor');
  });
  it('updates only the current demonstration and resets in a new visit', () => {
    const state = createDemoAdmin('petshop');
    const changed = demoAdminReducer(state, { type: 'booking-status', id: 'booking-1', status: 'Cancelado' });
    expect(changed.bookings[1]?.status).toBe('Cancelado');
    expect(state.bookings[1]?.status).toBe('Confirmado');
    expect(createDemoAdmin('petshop').bookings[1]?.status).toBe('Confirmado');
  });
  it('keeps simulated stock at zero when reducing an empty item', () => {
    let state = createDemoAdmin('petshop');
    for (let i = 0; i < 30; i++) state = demoAdminReducer(state, { type: 'stock', id: 'product-0', delta: -1 });
    expect(state.products[0]?.stock).toBe(0);
  });
});
describe('Personalized home-screen identity', () => {
  it('uses the supplied square icon without changing the installed app destination', () => {
    const manifest = buildManifest(brand);
    expect(manifest.icons.map((icon: {src:string}) => icon.src)).toEqual(brand.appIcons);
    expect(manifest.icons.map((icon: {sizes:string}) => icon.sizes)).toEqual(['192x192', '512x512']);
    expect(manifest.start_url).toBe('/agendar?source=pwa');
  });
  it('keeps the pet theme when launched from its icon', () => {
    const manifest = buildManifest(brand, 'petshop');
    expect(manifest.short_name).toBe('Pet Shop Demo');
    expect(manifest.start_url).toBe('/agendar?source=pwa&tema=petshop');
    expect(manifest.icons[0]?.src).not.toBe(buildManifest(brand, 'barber').icons[0]?.src);
  });
  it('keeps existing client start URL and uses the configured client name and logo', () => {
    const { appIcons, ...otherBrand } = brand;
    const manifest = buildManifest({ ...otherBrand, name: 'Clínica Aurora', logo: '/logo-aurora.png' });
    expect(manifest.id).toBe('/agendar');
    expect(manifest.start_url).toBe('/agendar?source=pwa');
    expect(manifest.short_name).toBe('Clínica Aurora');
    expect(manifest.icons[0]?.src).toBe('/logo-aurora.png');
  });
});