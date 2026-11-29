import { createFileRoute } from '@tanstack/react-router';
import { salonHead } from '@/lib/page-head';
import ProPanel from '@/imported/app/profissional/pro-panel';
export const Route = createFileRoute('/minha-agenda')({staticData: { sitemap: false }, head: () => ({ ...salonHead('Área do profissional', 'Agenda, serviços e horários do profissional.'), meta: [...salonHead('Área do profissional', 'Agenda do profissional.').meta, { name: 'robots', content: 'noindex' }] }), component: ProPanel });
