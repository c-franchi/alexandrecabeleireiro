import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { apiFetch as fetch } from '@/imported/api-client';
import { useSite } from '@/imported/app/site-context';
import brandDefaults from '@/imported/config/brand.json';
const mainHost = (() => { try { return new URL(brandDefaults.siteUrl).hostname.replace(/^www\./, ''); } catch { return 'seusite.com.br'; } })();
export default function ProfessionalsPanel() {
    const { brand } = useSite();
    const [list, setList] = useState([]), [name, setName] = useState(''), [email, setEmail] = useState(''), [slug, setSlug] = useState(''), [message, setMessage] = useState(''), [busy, setBusy] = useState(false);
    const load = () => fetch('/api/admin/professionals', { cache: 'no-store' }).then(r => r.json()).then(d => { if (Array.isArray(d)) setList(d); else if (d.error) setMessage(d.error); });
    useEffect(() => { void load(); }, []);
    async function save(method, body, done) { setBusy(true); setMessage(''); const r = await fetch('/api/admin/professionals', { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); const d = await r.json(); setBusy(false); if (!r.ok) { setMessage(d.error || 'Não foi possível salvar.'); return; } done?.(); await load(); }
    return <section className="form-panel full pro-admin">
      <h2>Profissionais independentes</h2>
      <p className="muted">Cada profissional tem página própria, serviços, horários, agenda e clientes separados. Você não vê a agenda deles e eles não acessam loja, financeiro nem a sua agenda.</p>
      <form className="stack" onSubmit={e => { e.preventDefault(); void save('POST', { name, invite_email: email, slug }, () => { setName(''); setEmail(''); setSlug(''); setMessage('Profissional cadastrado e ainda inativo. Ative quando ele começar.'); }); }}>
        <div className="admin-form-two"><label>Nome<input required minLength={2} maxLength={80} value={name} onChange={e => setName(e.target.value)} placeholder="Nome do profissional"/></label><label>E-mail de acesso<input type="email" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} placeholder="email@exemplo.com"/></label></div>
        <label>Endereço da página<span className="pro-slug"><input required pattern="[a-z0-9]([a-z0-9-]{0,30}[a-z0-9])?" maxLength={32} value={slug} onChange={e => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))} placeholder="nome"/><span>.{mainHost}</span></span></label>
        <Button type="submit" disabled={busy}>Cadastrar profissional</Button>
      </form>
      {message && <p role="status" className="account-notice">{message}</p>}
      {list.length ? <ul className="pro-admin-list">{list.map(p => <ProfessionalRow key={p.id} pro={p} busy={busy} save={save}/>)}</ul> : <p className="muted">Nenhum profissional cadastrado ainda.</p>}
      <p className="muted pro-admin-note">Como o profissional entra: ele cria a conta no site com o mesmo e-mail cadastrado aqui, confirma o e-mail e abre <strong>/minha-agenda</strong>. O endereço {`nome.${mainHost}`} precisa ser ligado uma vez nas configurações de domínio do projeto. Domínio próprio é um serviço contratado à parte com {brand.name}.</p>
    </section>;
}
function ProfessionalRow({ pro, busy, save }) {
    const [domain, setDomain] = useState(pro.custom_domain || '');
    return <li>
      <div><strong>{pro.name}</strong><span>{pro.invite_email} · {pro.user_id ? 'conta vinculada' : 'aguardando cadastro'}</span><span>{pro.slug}.{mainHost} · <a href={`/profissional/${pro.slug}`} target="_blank" rel="noreferrer">ver página</a></span></div>
      <div className="admin-row-actions"><span className={pro.active ? 'pro-status on' : 'pro-status'}>{pro.active ? 'Ativo' : 'Inativo'}</span><Button type="button" disabled={busy} onClick={() => void save('PATCH', { id: pro.id, active: !pro.active })}>{pro.active ? 'Desativar' : 'Ativar'}</Button></div>
      <form className="pro-domain" onSubmit={e => { e.preventDefault(); void save('PATCH', { id: pro.id, custom_domain: domain }); }}><label>Domínio próprio (opcional, contratado à parte)<input value={domain} maxLength={253} onChange={e => setDomain(e.target.value.toLowerCase().trim())} placeholder="www.dominiodele.com.br"/></label><Button type="submit" variant="outline" disabled={busy}>Salvar domínio</Button></form>
    </li>;
}
