import {createFileRoute,redirect,Outlet} from '@tanstack/react-router';
import {salonHead} from '@/lib/page-head';
export const Route=createFileRoute('/admin')({head:()=>salonHead('Painel de gestão','Gestão de agendamentos, serviços e clientes de Eric Zambonini.'),beforeLoad:({location})=>{if(location.pathname==='/admin')throw redirect({to:'/admin/$section',params:{section:'agendar'}});},component:Outlet});
