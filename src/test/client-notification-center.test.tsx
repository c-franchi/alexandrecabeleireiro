import {fireEvent, render, screen, within} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {expect, it, vi} from 'vitest';
import ClientNotificationCenter from '@/imported/app/cliente/notification-center';

const {api}=vi.hoisted(()=>({api:vi.fn()}));
vi.mock('@/imported/api-client',()=>({apiFetch:api}));
const entry={id:'new-notice',title:'Horário do agendamento alterado',detail:'Corte: de 08/12/2026 às 20:00 para 09/12/2026 às 14:00.',bookingId:'book-1',createdAt:'2026-12-08T12:00:00Z',readAt:null as string|null};

it('shows the customer bell and updates the badge after a server-confirmed read',async()=>{
 let current={...entry};
 api.mockImplementation(async (_path:string,opts?:{method?:string})=>{
    if(opts?.method==='PATCH'){current={...current,readAt:'2026-12-08T12:01:00Z'};return Response.json({item:current});}
    return Response.json({items:[current],unread:current.readAt?0:1});
 });
 const ct=new QueryClient({defaultOptions:{queries:{retry:false}}});
 const onAgendaChange=vi.fn();
 const view=render(<QueryClientProvider client={ct}><ClientNotificationCenter userId="my-account" onAgendaChange={onAgendaChange}/></QueryClientProvider>);
 fireEvent.click(await screen.findByRole('button',{name:'Notificações: 1 não lidas'}));
 const region=screen.getByRole('region',{name:'Notificações dos seus agendamentos'});
 expect(within(region).getByText(entry.detail)).toBeVisible();
 expect(within(region).getByRole('link',{name:'Ver agendamento'})).toHaveAttribute('href','#agendamento-book-1');
 fireEvent.click(within(region).getByRole('button',{name:'Marcar como lida'}));
 expect(await screen.findByRole('button',{name:'Notificações: 0 não lidas'})).toBeVisible();
 expect(within(region).getByText(/ · Lida$/)).toBeVisible();
 expect(onAgendaChange).toHaveBeenCalledTimes(1);
 view.unmount();ct.clear();
});
