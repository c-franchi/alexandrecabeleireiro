import {createFileRoute} from '@tanstack/react-router';
import {useSuspenseQuery} from '@tanstack/react-query';
import {z} from 'zod';
import {siteQuery} from '@/lib/salon-queries';
import {salonHead} from '@/lib/page-head';
import BrandLogo from '@/imported/app/site-context';
import BookingForm from '@/imported/app/agendar/booking-form';
const search=z.object({service:z.string().catch(''),date:z.string().catch(''),time:z.string().catch('')});
export const Route=createFileRoute('/agendar')({validateSearch:search,head:()=>salonHead('Agendar horário','Escolha o serviço, a data e um horário disponível com Eric Zambonini.'),loader:({context})=>context.queryClient.ensureQueryData(siteQuery),component:BookingPage});
function BookingPage(){const {data}=useSuspenseQuery(siteQuery),requested=Route.useSearch();return <main className="booking-page"><header className="mini-header wrap client-topbar"><a href="/" className="client-brand" aria-label="Página inicial"><BrandLogo/></a><nav aria-label="Navegação do agendamento"><a href="/">Página inicial</a><a href="/cliente">Área do cliente</a></nav></header><div className="wrap booking-layout"><div><p className="eyebrow">AGENDAMENTO</p><h1>Reserve seu horário</h1><p>Escolha o serviço, o dia e um horário disponível.</p></div><BookingForm initialServices={data.services} requestedService={requested.service} requestedDate={requested.date} requestedTime={requested.time} googleId="managed"/></div></main>;}
