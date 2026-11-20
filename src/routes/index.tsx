import {createFileRoute} from '@tanstack/react-router';
import {siteQuery} from '@/lib/salon-queries';
import {salonHead} from '@/lib/page-head';
import Home from '@/imported/app/home';
export const Route=createFileRoute('/')({head:()=>salonHead('Eric Zambonini — Beleza masculina e feminina','Conheça os serviços de Eric Zambonini, escolha seu horário e cuide do seu estilo.'),loader:({context})=>context.queryClient.ensureQueryData(siteQuery),component:Home});
