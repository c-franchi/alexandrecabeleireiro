import barber192 from '@/assets/pwa/barber-192.png.asset.json';
import barber512 from '@/assets/pwa/barber-512.png.asset.json';
import estetica192 from '@/assets/pwa/estetica-192.png.asset.json';
import estetica512 from '@/assets/pwa/estetica-512.png.asset.json';
import saude192 from '@/assets/pwa/saude-192.png.asset.json';
import saude512 from '@/assets/pwa/saude-512.png.asset.json';
import petshop192 from '@/assets/pwa/petshop-192.png.asset.json';
import petshop512 from '@/assets/pwa/petshop-512.png.asset.json';
import geral192 from '@/assets/pwa/geral-192.png.asset.json';
import geral512 from '@/assets/pwa/geral-512.png.asset.json';
import default192 from '@/assets/imported/pwa-192.png.asset.json';
import default512 from '@/assets/imported/pwa-512.png.asset.json';
import { demoNames } from './demo-admin';
import { isTheme } from './themes';
import { alexandreIdentity, isAlexandreBrand } from './brand';
export const pwaThemes = {
  barber: { color: '#292B2E', icons: [barber192.url, barber512.url] },
  estetica: { color: '#A33F61', icons: [estetica192.url, estetica512.url] },
  saude: { color: '#176339', icons: [saude192.url, saude512.url] },
  petshop: { color: '#064A9F', icons: [petshop192.url, petshop512.url] },
  geral: { color: '#009C9F', icons: [geral192.url, geral512.url] },
};
/** @param {any} brand @param {string|null|undefined} theme */
export function pwaIdentity(brand, theme = null) {
  const palette = pwaThemes[isTheme(theme) ? theme : brand.theme] || pwaThemes.barber;
  const demo = isTheme(theme);
  const name = demo ? demoNames[theme] : brand.name;
  // Custom logos may have arbitrary dimensions; advertise sizes:any instead of claiming 192/512.
  const clientIcons = !demo && brand.appIcons;
  const logo = !demo && brand.logo;
  const icons = clientIcons ? clientIcons.map((src, i) => ({ src, sizes: i === 0 ? '192x192' : '512x512', type: 'image/png', purpose: 'any' })) : logo ? [{ src: logo, sizes: 'any', purpose: 'any' }] : (demo ? palette.icons : [default192.url, default512.url]).map((src, i) => ({ src, sizes: i === 0 ? '192x192' : '512x512', type: 'image/png', purpose: 'any' }));
  const alexandre = !demo && isAlexandreBrand(brand);
  const icon = icons[0].src;
  const favicon = demo ? icon : alexandre ? alexandreIdentity.favicon : '/favicon.png';
  return { name, color: alexandre ? alexandreIdentity.color : palette.color, icons, icon, favicon, manifest: `/api/public/manifest?${demo ? `tema=${theme}` : ''}` };
}
/** @param {any} brand @param {string|null|undefined} theme */
export function buildManifest(brand, theme = null) {
  const identity = pwaIdentity(brand, theme);
  const query = isTheme(theme) ? `&tema=${theme}` : '';
  return {
    id: isTheme(theme) ? `/agendar?tema=${theme}` : '/agendar',
    start_url: `/agendar?source=pwa${query}`, scope: '/', display: 'standalone',
    name: `${identity.name} — Agendamento`, short_name: identity.name,
    description: isTheme(theme) ? 'Demonstração de agendamento e gestão AgendaAÍ Pro' : 'Agendamento online',
    theme_color: identity.color, background_color: identity.color, icons: identity.icons,
    shortcuts: [{ name: 'Agendar horário', url: `/agendar${isTheme(theme) ? `?tema=${theme}` : ''}` }, { name: isTheme(theme) ? 'Painel demonstrativo' : 'Meus horários', url: isTheme(theme) ? `/admin/dashboard?tema=${theme}` : '/cliente' }],
  };
}