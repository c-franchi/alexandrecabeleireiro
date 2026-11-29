import {createFileRoute} from '@tanstack/react-router';
import {salonHead} from '@/lib/page-head';
import ClientPage from '@/imported/app/cliente/content';
export const Route=createFileRoute('/cliente')({staticData: { sitemap: false },head:()=>salonHead('Área do cliente','Acompanhe seus agendamentos, pagamentos e conversas.'),component:ClientPage});
