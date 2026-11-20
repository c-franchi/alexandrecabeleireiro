import {createFileRoute} from '@tanstack/react-router';
import {siteQuery} from '@/lib/salon-queries';
import {salonHead,brandName} from '@/lib/page-head';
import Home from '@/imported/app/home';
export const Route=createFileRoute('/')({head:()=>salonHead(`${brandName} — Agendamento online`,'Conheça os serviços do estabelecimento, escolha seu horário e cuide do seu estilo.'),loader:({context})=>context.queryClient.ensureQueryData(siteQuery),component:Home});
