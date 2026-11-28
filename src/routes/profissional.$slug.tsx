import { createFileRoute } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { proSiteQuery } from '@/lib/professional-queries';
import ProHome from '@/imported/app/profissional/pro-home';
const search = z.object({ service: z.string().catch(''), date: z.string().catch(''), time: z.string().catch('') });
export const Route = createFileRoute('/profissional/$slug')({
  validateSearch: search,
  loader: ({ context, params }) => context.queryClient.ensureQueryData(proSiteQuery({ slug: params.slug })),
  head: ({ loaderData }) => ({ meta: loaderData ? [{ title: `${loaderData.professional.name} — Agendamento online` }, { name: 'description', content: loaderData.professional.bio || `Agende um horário com ${loaderData.professional.name}.` }] : [{ title: 'Profissional' }, { name: 'robots', content: 'noindex' }] }),
  component: ProPage,
});
function ProPage() { const { slug } = Route.useParams(); const { data } = useSuspenseQuery(proSiteQuery({ slug })); return <ProHome site={data} returnPath={`/profissional/${slug}`} requested={Route.useSearch()} />; }
