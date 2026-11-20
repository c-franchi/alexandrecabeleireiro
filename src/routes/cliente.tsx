import {createFileRoute} from '@tanstack/react-router';
import {salonHead} from '@/lib/page-head';
import ClientPage from '@/imported/app/cliente/content';
export const Route=createFileRoute('/cliente')({head:()=>salonHead('Área do cliente','Acompanhe seus agendamentos, pagamentos e conversas com Eric Zambonini.'),component:ClientPage});
