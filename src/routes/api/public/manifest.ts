import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { buildManifest } from '@/imported/lib/pwa-identity';
import { themeFromHost } from '@/imported/lib/demo-theme';
import defaultBrand from '@/imported/config/brand.json';

const query = z.object({ tema: z.enum(['barber', 'estetica', 'saude', 'petshop', 'geral', 'padrao']).optional() });
export const Route = createFileRoute('/api/public/manifest')({staticData: { sitemap: false },
  server: { handlers: { GET: async ({ request }) => {
    const url = new URL(request.url);
    const parsed = query.safeParse(Object.fromEntries(url.searchParams));
    if (!parsed.success) return new Response('Tema inválido', { status: 400 });
    const theme = parsed.data.tema === 'padrao' ? null : parsed.data.tema || themeFromHost(url.hostname);
    let brand = defaultBrand;
    // Only public site identity is used; no account, role or customer data is exposed.
    if (!theme) {
      const { publicDispatch } = await import('@/lib/salon.server.js');
      const result = await publicDispatch({ path: '/api/site', method: 'GET' });
      if (result.status !== 200) return new Response('Identidade indisponível', { status: 503 });
      brand = result.body.brand;
    }
    return new Response(JSON.stringify(buildManifest(brand, theme)), { headers: { 'Content-Type': 'application/manifest+json', 'Cache-Control': 'no-cache' } });
  } } },
});