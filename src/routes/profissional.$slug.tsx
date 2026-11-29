import { createFileRoute } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { proSiteQuery } from '@/lib/professional-queries';
import { salonHead } from '@/lib/page-head';
import ProHome from '@/imported/app/profissional/pro-home';
const search = z.object({ service: z.string().catch(''), date: z.string().catch(''), time: z.string().catch('') });
export const Route = createFileRoute('/profissional/$slug')({staticData: { sitemap: false },
  validateSearch: search,
  loader: ({ context, params }) => context.queryClient.ensureQueryData(proSiteQuery({ slug: params.slug })),
  head: ({ loaderData }) => {
    const head = salonHead(loaderData ? `${loaderData.professional.name} — Agendamento online` : 'Profissional', loaderData ? loaderData.professional.bio || `Agende um horário com ${loaderData.professional.name}.` : 'Página de agendamento do profissional.');
    return loaderData ? head : { ...head, meta: [...head.meta, { name: 'robots', content: 'noindex' }] };
  },
  component: ProPage,
});
function ProPage() { const { slug } = Route.useParams(); const { data } = useSuspenseQuery(proSiteQuery({ slug })); return <ProHome site={data} returnPath={`/profissional/${slug}`} requested={Route.useSearch()} />; }
