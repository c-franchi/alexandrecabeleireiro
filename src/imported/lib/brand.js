import defaults from '../config/brand.json';
import legacyLogo from '../../assets/alexandre-logo-wide.png.asset.json';
import legacyHeroLogo from '../../assets/alexandre-logo-square.png.asset.json';
import legacyIcon192 from '../../assets/pwa/alexandre-192.png.asset.json';
import legacyIcon512 from '../../assets/pwa/alexandre-512.png.asset.json';

export const defaultBrand = defaults;
export const whatsappUrl = brand => brand.whatsapp ? 'https://wa.me/' + brand.whatsapp : '';
export const alexandreIdentity = {
  color: '#08152d',
  favicon: '/brand/alexandre/favicon.png',
  emailLogo: '/brand/alexandre/logo-email.png',
  shareImage: '/brand/alexandre/compartilhamento.jpg',
};

/** @param {{siteUrl?: string, name?: string, logo?: string, heroLogo?: string} | null | undefined} brand */
export function isAlexandreBrand(brand) {
  const siteUrl = brand?.siteUrl;
  if (siteUrl != null && typeof siteUrl !== 'string') return false;
  const configuredUrl = siteUrl?.trim();
  // The settings panel can persist an empty URL. In that case, identify only
  // this salon by the configured name or one of its exact legacy asset paths.
  const knownSalon = brand?.name === defaults.name
    || usesLegacyAsset(brand?.logo, legacyLogo.url)
    || usesLegacyAsset(brand?.heroLogo, legacyHeroLogo.url);
  if (!configuredUrl && !knownSalon) return false;
  try {
    return new URL(configuredUrl || defaults.siteUrl).hostname.replace(/^www\./, '') === 'alexandrecabeleireiro.com.br';
  } catch {
    return false;
  }
}

function usesLegacyAsset(value, path) {
  if (typeof value !== 'string' || !value) return false;
  try { return new URL(value, defaults.siteUrl).pathname === path; }
  catch { return false; }
}

// Stored installation settings may reference the original salon assets. Replace only
// those exact renditions at read time; leave uploaded logos and other settings intact.
export function resolveInstallationBrand(settings = {}) {
  const brand = {...defaults, ...settings.installation_brand, ...settings.barber_profile};
  if (!isAlexandreBrand(brand)) return brand;
  return {
    ...brand,
    siteUrl: brand.siteUrl?.trim() || defaults.siteUrl,
    logo: usesLegacyAsset(brand.logo, legacyLogo.url) ? defaults.logo : brand.logo,
    heroLogo: usesLegacyAsset(brand.heroLogo, legacyHeroLogo.url) ? defaults.heroLogo : brand.heroLogo,
    appIcons: Array.isArray(brand.appIcons) ? brand.appIcons.map((src, i) =>
      usesLegacyAsset(src, legacyIcon192.url) || usesLegacyAsset(src, legacyIcon512.url)
        ? defaults.appIcons[i] || src : src) : brand.appIcons,
  };
}
