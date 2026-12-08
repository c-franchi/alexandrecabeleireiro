import {useEffect, useId, useRef, useState} from 'react';
import {useQuery, useQueryClient} from '@tanstack/react-query';
import {Bell, X} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {apiFetch} from '@/imported/api-client';

const route='/api/cliente/notifications';
const format=new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'});
export const clientInboxKey = userId => ['salon-client-inbox',userId];

export default function ClientNotificationCenter({userId, onAgendaChange}) {
    const [open,setOpen]=useState(false),[message,setMessage]=useState(''),[saving,setSaving]=useState('');
    const panel=useRef(null), trigger=useRef(null), last=useRef(null), id=useId();
    const cache=useQueryClient(), queryKey=clientInboxKey(userId);
    const feed=useQuery({
        queryKey,
        queryFn:async ({signal})=>{
            const response=await apiFetch(route,{signal});
            const data=await response.json();
            if(!response.ok)throw Error(data.error||'Não foi possível carregar as notificações.');
            return data;
        },
        refetchInterval:15000,
        refetchOnWindowFocus:'always',
        retry:1,
    });
    const unread=feed.data?.unread||0, items=feed.data?.items||[];
    const latest=items[0]?.id;
    useEffect(()=>{
        if(!latest||latest===last.current)return;
        last.current=latest;
        onAgendaChange?.();
    },[latest,onAgendaChange]);
    useEffect(()=>{
        if(!open)return;
        const close=event=>{if(panel.current&&!panel.current.contains(event.target))setOpen(false);};
        const keyboard=event=>{if(event.key==='Escape'){setOpen(false);trigger.current?.focus();}};
        document.addEventListener('pointerdown',close);
        document.addEventListener('keydown',keyboard);
        return ()=>{document.removeEventListener('pointerdown',close);document.removeEventListener('keydown',keyboard);};
    },[open]);
    async function mark(item) {
        if(item.readAt||saving)return;
        setSaving(item.id);setMessage('');
        try {
            const response=await apiFetch(route,{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({id:item.id})});
            const data=await response.json();
            if(!response.ok||!data.item?.readAt)throw Error(data.error||'Não foi possível marcar como lida.');
            await cache.cancelQueries({queryKey,exact:true});
            cache.setQueryData(queryKey,current=>{
                if(!current)return current;
                const list=current.items.map(previous=>previous.id===item.id?data.item:previous);
                return {items:list,unread:list.filter(previous=>!previous.readAt).length};
            });
            void cache.invalidateQueries({queryKey,exact:true});
        }catch(error){setMessage(error instanceof Error?error.message:'Não foi possível marcar como lida.');}
        finally{setSaving('');}
    }
    return <div className="client-inbox" ref={panel}>
        <Button ref={trigger} type="button" className="client-inbox-trigger button outline" aria-label={`Notificações: ${unread} não lidas`} aria-expanded={open} aria-controls={id} onClick={()=>{setOpen(!open);if(!open)void feed.refetch();}}>
            <Bell size={20} aria-hidden="true"/>{unread>0&&<span className="client-inbox-badge" aria-hidden="true">{unread}</span>}
        </Button>
        {open&&<section id={id} className="client-inbox-panel" aria-label="Notificações dos seus agendamentos">
            <header><strong>Notificações</strong><Button type="button" size="icon" variant="ghost" aria-label="Fechar notificações" onClick={()=>{setOpen(false);trigger.current?.focus();}}><X size={18}/></Button></header>
            {feed.isPending?<p role="status">Carregando avisos…</p>:feed.isError?<p role="alert">Não foi possível consultar os avisos. <Button type="button" variant="ghost" onClick={()=>void feed.refetch()}>Tentar novamente</Button></p>:null}
            {items.length>0?<ul>{items.map(item=><li key={item.id} className={item.readAt?'':'client-inbox-unread'}>
                <strong>{item.title}</strong><p>{item.detail}</p><small>{format.format(new Date(item.createdAt))}{item.readAt?' · Lida':' · Nova'}</small>
                <div className="client-inbox-links"><a href={`#agendamento-${item.bookingId}`} onClick={()=>void mark(item)}>Ver agendamento</a>
                {!item.readAt&&<Button type="button" variant="ghost" size="sm" disabled={Boolean(saving)} onClick={()=>void mark(item)}>Marcar como lida</Button>}</div>
            </li>)}</ul>:!feed.isPending&&!feed.isError?<p>Você ainda não tem notificações de agendamento.</p>:null}
            {message&&<p role="alert">{message}</p>}
        </section>}
    </div>;
}
