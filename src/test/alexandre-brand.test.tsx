import {describe, expect, it} from 'vitest';
import {alexandreIdentity, defaultBrand, resolveInstallationBrand} from '@/imported/lib/brand';
import {buildManifest, pwaIdentity} from '@/imported/lib/pwa-identity';
import {renderCommunication} from '@/lib/communication-email';
import legacyLogo from '@/assets/alexandre-logo-wide.png.asset.json';
import legacyHero from '@/assets/alexandre-logo-square.png.asset.json';
import legacy192 from '@/assets/pwa/alexandre-192.png.asset.json';
import legacy512 from '@/assets/pwa/alexandre-512.png.asset.json';

describe('Alexandre navy and silver identity', () => {
  it('resolves the old logo renditions saved in the live settings without changing unrelated fields', () => {
    const settings = {installation_brand: {
      logo: new URL(legacyLogo.url, defaultBrand.siteUrl).href,
      heroLogo: legacyHero.url,
      appIcons: [legacy192.url, legacy512.url],
      reviewUrl: 'https://example.com/avaliar',
    }, barber_profile: {bio: 'Descrição editada'}};
    const brand = resolveInstallationBrand(settings);
    expect(brand).toMatchObject({
      logo: defaultBrand.logo, heroLogo: defaultBrand.heroLogo, appIcons: defaultBrand.appIcons,
      reviewUrl: settings.installation_brand.reviewUrl, bio: settings.barber_profile.bio,
    });
    expect(settings.installation_brand.heroLogo).toBe(legacyHero.url);
  });

  it('preserves a custom logo and does not recolor other installations', () => {
    const custom = {logo: 'https://example.com/logo.png', heroLogo: '', appIcons: ['/custom-192.png', '/custom-512.png']};
    expect(resolveInstallationBrand({installation_brand: custom})).toMatchObject(custom);
    const other = resolveInstallationBrand({installation_brand: {siteUrl: 'https://example.com', logo: legacyLogo.url}});
    expect(other.logo).toBe(legacyLogo.url);
    expect(pwaIdentity(other).color).not.toBe(alexandreIdentity.color);
  });

  it.each(['', '   ', null, undefined])('uses the new identity for a blank saved site URL (%j)', (siteUrl) => {
    const brand = resolveInstallationBrand({installation_brand: {
      siteUrl, logo: legacyLogo.url, heroLogo: legacyHero.url, appIcons: [legacy192.url, legacy512.url],
    }});
    expect(brand).toMatchObject({logo: defaultBrand.logo, heroLogo: defaultBrand.heroLogo, appIcons: defaultBrand.appIcons});
    expect(pwaIdentity(brand)).toMatchObject({color: alexandreIdentity.color, favicon: alexandreIdentity.favicon});
    expect(pwaIdentity(brand, 'barber').color).not.toBe(alexandreIdentity.color);
  });

  it('recognizes the exact legacy logo if the display name was edited and the URL is blank', () => {
    const brand = resolveInstallationBrand({installation_brand: {name: 'Salão Lelo', siteUrl: '', logo: legacyLogo.url}});
    expect(brand.logo).toBe(defaultBrand.logo);
    expect(brand.siteUrl).toBe(defaultBrand.siteUrl);
    expect(pwaIdentity(brand).color).toBe(alexandreIdentity.color);
  });

  it('keeps an unrelated brand with a blank URL and a salon with another explicit domain separate', () => {
    const other = resolveInstallationBrand({installation_brand: {name: 'Clínica Aurora', siteUrl: '', logo: '/custom.png', heroLogo: ''}});
    const explicit = resolveInstallationBrand({installation_brand: {siteUrl: 'https://example.com', logo: legacyLogo.url}});
    expect(pwaIdentity(other).color).not.toBe(alexandreIdentity.color);
    expect(explicit.logo).toBe(legacyLogo.url);
    expect(pwaIdentity(explicit).color).not.toBe(alexandreIdentity.color);
  });

  it('keeps installed app identity and demo branding separate', () => {
    expect(buildManifest(defaultBrand)).toMatchObject({id: '/agendar', start_url: '/agendar?source=pwa', theme_color: alexandreIdentity.color});
    expect(pwaIdentity(defaultBrand).favicon).toBe(alexandreIdentity.favicon);
    expect(pwaIdentity(defaultBrand, 'barber').favicon).not.toBe(alexandreIdentity.favicon);
  });

  it('uses the opaque PNG for booking email and keeps the booking link', async () => {
    const url = new URL('/cliente', defaultBrand.siteUrl).href;
    const notice = {heading: 'Agendamento confirmado', description: 'Tudo certo.', detail: 'Corte', url};
    const {html} = await renderCommunication(resolveInstallationBrand(), notice);
    expect(html).toContain(new URL(alexandreIdentity.emailLogo, url).href);
    expect(html).toContain(url);
  });
});
