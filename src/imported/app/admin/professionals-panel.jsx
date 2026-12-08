import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { apiFetch as fetch } from '@/imported/api-client';
import DomainRequest from '@/imported/app/profissional/domain-request';
import { useConfirmAction } from '@/imported/app/confirm-action';
import brandDefaults from '@/imported/config/brand.json';
const mainHost = (() => { try { return new URL(brandDefaults.siteUrl).hostname.replace(/^www\./, ''); } catch { return 'seusite.com.br'; } })();
export default function ProfessionalsPanel({isPlatformAdmin=false}) {
    const [list, setList] = useState([]), [name, setName] = useState(''), [email, setEmail] = useState(''), [slug, setSlug] = useState(''), [message, setMessage] = useState(''), [busy, setBusy] = useState(false);
    const load = () => fetch('/api/admin/professionals', { cache: 'no-store' }).then(r => r.json()).then(d => { if (Array.isArray(d)) setList(d); else if (d.error) setMessage(d.error); });
    useEffect(() => { void load(); }, []);
    async function save(method, body, done) { setBusy(true); setMessage(''); const r = await fetch('/api/admin/professionals', { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); const d = await r.json(); setBusy(false); if (!r.ok) { setMessage(d.error || 'Não foi possível salvar.'); return; } done?.(); if (body.custom_domain !== undefined) setMessage('Domínio atualizado.'); await load(); }
    return <section className="form-panel full pro-admin">
      <h2>Profissionais independentes</h2>
      <p className="muted">Cada profissional tem página própria, serviços, horários, agenda e clientes separados. Você não vê a agenda deles e eles não acessam loja, financeiro nem a sua agenda.</p>
      <form className="stack" onSubmit={e => { e.preventDefault(); void save('POST', { name, invite_email: email, slug }, () => { setName(''); setEmail(''); setSlug(''); setMessage('Profissional cadastrado e ainda inativo. Ative quando ele começar.'); }); }}>
        <div className="admin-form-two"><label>Nome<input required minLength={2} maxLength={80} value={name} onChange={e => setName(e.target.value)} placeholder="Nome do profissional"/></label><label>E-mail de acesso<input type="email" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} placeholder="email@exemplo.com"/></label></div>
        <label>Endereço da página<span className="pro-slug"><input required pattern="[a-z0-9]([a-z0-9-]{0,30}[a-z0-9])?" maxLength={32} value={slug} onChange={e => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))} placeholder="nome"/><span>.{mainHost}</span></span></label>
        <Button type="submit" disabled={busy}>Cadastrar profissional</Button>
      </form>
      {message && <p role="status" className="account-notice">{message}</p>}
      {list.length ? <ul className="pro-admin-list">{list.map(p => <ProfessionalRow key={p.id} pro={p} busy={busy} save={save} isPlatformAdmin={isPlatformAdmin} onRequest={request=>setList(current=>current.map(item=>item.id===p.id?{...item,domainRequest:request}:item))}/>)}</ul> : <p className="muted">Nenhum profissional cadastrado ainda.</p>}
      <p className="muted pro-admin-note">Como o profissional entra: ele cria a conta no site com o mesmo e-mail cadastrado aqui, confirma o e-mail e abre <strong>/minha-agenda</strong>. O endereço padrão continua disponível enquanto o desenvolvedor avalia qualquer pedido de domínio próprio.</p>
    </section>;
}
function ProfessionalRow({pro,busy,save,isPlatformAdmin,onRequest}) {
    const [domain,setDomain]=useState(pro.custom_domain||''),[dnsReady,setDnsReady]=useState(false);
    const {confirm,dialog}=useConfirmAction();
    useEffect(()=>{setDomain(pro.custom_domain||'');setDnsReady(false);},[pro.custom_domain]);
    async function saveDomain(event){
        event.preventDefault();
        const value=domain.trim();
        if(!value&&pro.custom_domain&&!await confirm({title:'Remover domínio próprio?',description:'O endereço personalizado deixará de abrir esta página. O endereço padrão será mantido.',confirmLabel:'Remover domínio',danger:true}))return;
        void save('PATCH',{id:pro.id,custom_domain:value,dns_ready:dnsReady},()=>setDnsReady(false));
    }
    return <li id={`profissional-${pro.id}`}>
      {dialog}
      <div><strong>{pro.name}</strong><span>{pro.invite_email} · {pro.user_id ? 'conta vinculada' : 'aguardando cadastro'}</span><span>{pro.slug}.{mainHost} · <a href={`/profissional/${pro.slug}`} target="_blank" rel="noreferrer">ver página</a></span></div>
      <div className="admin-row-actions"><span className={pro.active?'pro-status on':'pro-status'}>{pro.active?'Ativo':'Inativo'}</span><Button type="button" disabled={busy} onClick={()=>void save('PATCH',{id:pro.id,active:!pro.active})}>{pro.active?'Desativar':'Ativar'}</Button></div>
      <DomainRequest professional={pro} onSaved={onRequest}/>
      {isPlatformAdmin&&<details className="pro-domain-admin">
        <summary>Configurar domínio (desenvolvedor)</summary>
        <form className="stack" onSubmit={saveDomain}>
          <p className="muted">Vincule o domínio na hospedagem e configure o DNS antes de salvar o endereço nesta página.</p>
          {pro.domainRequest&&!pro.domainRequest.resolvedAt&&<div className="pro-domain-summary">Pedido pendente: <strong>{pro.domainRequest.desiredDomain||'domínio não informado'}</strong>{pro.domainRequest.desiredDomain&&<Button type="button" variant="ghost" onClick={()=>{setDomain(pro.domainRequest.desiredDomain);setDnsReady(false);}}>Usar domínio solicitado</Button>}</div>}
          <label>Domínio próprio da página<input value={domain} maxLength={253} autoCapitalize="none" spellCheck={false} onChange={e=>{setDomain(e.target.value);setDnsReady(false);}} placeholder="www.seudominio.com.br"/></label>
          {domain.trim()&&<label className="admin-checkbox"><input type="checkbox" checked={dnsReady} onChange={e=>setDnsReady(e.target.checked)}/>DNS e hospedagem configurados</label>}
          <Button type="submit" variant="outline" disabled={busy||(!domain.trim()&&!pro.custom_domain)||(Boolean(domain.trim())&&!dnsReady)}>Salvar domínio</Button>
        </form>
      </details>}
    </li>;
}
