import {useEffect,useState} from 'react';
import {Button} from '@/components/ui/button';
import {apiFetch} from '@/imported/api-client';

const endpoint='/api/pro/domain-request';
/** @param {{professional?: {id:string, custom_domain?:string|null, domainRequest?:any}|null, onSaved?: (request:any)=>void}} props */
export default function DomainRequest({professional=null,onSaved}) {
    const team=Boolean(professional);
    const [info,setInfo]=useState(null),[domain,setDomain]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
    const request=team?professional.domainRequest:info?.request;
    const current=team?professional.custom_domain:info?.domain;
    const pending=request&&!request.resolvedAt;
    useEffect(()=>{
        if(team)return;
        let active=true;
        void apiFetch(endpoint,{cache:'no-store'}).then(async response=>{
            const data=await response.json();
            if(!response.ok)throw Error(data.error||'Não foi possível consultar o pedido.');
            if(active)setInfo(data);
        }).catch(error=>{if(active)setMessage(error.message);});
        return ()=>{active=false;};
    },[team]);
    async function requestDomain(event){
        event.preventDefault();if(busy||pending)return;
        setBusy(true);setMessage('');
        try{
            const response=await apiFetch(team?'/api/admin/professionals/domain-request':endpoint,{
                method:'POST',headers:{'content-type':'application/json'},
                body:JSON.stringify({domain,...(team?{id:professional.id}:{})}),
            });
            const data=await response.json();
            if(!response.ok||!data.request)throw Error(data.error||'Não foi possível registrar o pedido.');
            setInfo(previous=>({...previous,request:data.request}));
            setMessage(data.request.emailStatus==='SENT'?'Pedido registrado e aviso enviado ao desenvolvedor.':'Pedido registrado no painel do desenvolvedor. O aviso por e-mail ainda não foi confirmado.');
            onSaved?.(data.request);
        }catch(error){setMessage(error instanceof Error?error.message:'Não foi possível registrar o pedido.');}
        finally{setBusy(false);}
    }
    return <div className="pro-domain-request stack">
        <strong>Domínio próprio</strong>
        <p className="muted">O desenvolvedor é responsável por configurar o domínio. Solicitar não altera nem publica sua página.</p>
        {current&&<p>Domínio cadastrado: <strong>{current}</strong></p>}
        {pending?<p role="status">Aguardando configuração pelo desenvolvedor{request.desiredDomain?`: ${request.desiredDomain}`:'.'}</p>:
            <form className="pro-domain" onSubmit={requestDomain}>
                <label>Domínio desejado (opcional)<input value={domain} maxLength={253} autoCapitalize="none" spellCheck={false} onChange={e=>setDomain(e.target.value)} placeholder="www.seudominio.com.br"/></label>
                <Button type="submit" variant="outline" disabled={busy}>{busy?'Registrando…':'Solicitar domínio ao desenvolvedor'}</Button>
            </form>}
        {message&&<p role="status" className="account-notice">{message}</p>}
    </div>;
}
