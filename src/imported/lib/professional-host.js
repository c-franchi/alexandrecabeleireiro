import brand from '@/imported/config/brand.json';
const mainHost = (() => { try { return new URL(brand.siteUrl).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; } })();
const reserved = new Set(['www', 'demo', 'barber', 'pet', 'estetica', 'saude', 'geral', 'admin', 'api', 'mail']);
const platformHost = (h) => h === 'localhost' || /^\d+\.\d+\.\d+\.\d+$/.test(h) || /(^|\.)(lovable\.app|lovableproject\.com|lovable\.dev|agendaaipro\.com\.br|workers\.dev|pages\.dev)$/.test(h);
// Returns {slug} for <slug>.<main domain>, {host} for a possible own domain, or null for the salon's own site.
export function professionalTarget(rawHost) {
    const host = String(rawHost || '').toLowerCase().replace(/:\d+$/, '');
    if (!host || !mainHost || host === mainHost || host === `www.${mainHost}` || platformHost(host)) return null;
    if (host.endsWith(`.${mainHost}`)) { const label = host.slice(0, -mainHost.length - 1); return !label.includes('.') && !reserved.has(label) ? { slug: label } : null; }
    return { host };
}
