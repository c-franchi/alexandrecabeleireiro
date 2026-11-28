import { queryOptions } from '@tanstack/react-query';
import { createIsomorphicFn } from '@tanstack/react-start';
import { getRequestHost } from '@tanstack/react-start/server';
import { publicRequest } from './salon.functions';
import { professionalTarget } from '@/imported/lib/professional-host';
export type ProTarget = { slug?: string; host?: string };
export const currentProTarget = createIsomorphicFn().server((): ProTarget | null => { try { return professionalTarget(getRequestHost()); } catch { return null; } }).client((): ProTarget | null => professionalTarget(window.location.host));
export const proSiteQuery = (t: ProTarget) => queryOptions({
  queryKey: ['pro-site', t.slug || '', t.host || ''],
  queryFn: async () => {
    const q = t.slug ? `slug=${encodeURIComponent(t.slug)}` : `host=${encodeURIComponent(t.host || '')}`;
    const result = await publicRequest({ data: { path: `/api/pro-site?${q}`, method: 'GET' } });
    return result.status === 200 ? (result.body as { professional: { slug: string; name: string; bio: string; whatsapp: string }; services: Array<Record<string, unknown>> }) : null;
  },
  staleTime: 30000,
});
