import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { apiFetch as fetch } from '@/imported/api-client';
import AccountAccess from '@/imported/app/cliente/account-access';
import BookingCalendar from '@/imported/app/admin/booking-calendar';
import { ApiBase } from '@/imported/app/admin/api-base';
import DomainRequest from './domain-request';
import { durationLabel, servicePriceLabel } from '@/imported/lib/booking';
const days = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const slots = Array.from({ length: 96 }, (_, i) => `${String(Math.floor(i / 4)).padStart(2, '0')}:${String((i % 4) * 15).padStart(2, '0')}`);
const json = (method, body) => ({ method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
export default function ProPanel() {
    const [session, setSession] = useState(undefined), [tab, setTab] = useState('agenda');
    useEffect(() => { fetch('/api/auth/me').then(r => r.json()).then(me => me?.email ? fetch('/api/session').then(r => r.json()).then(setSession) : setSession(null)).catch(() => setSession(null)); }, []);
    if (session === undefined) return <main className="booking-page pro-page"><div className="wrap"><p role="status">Carregando...</p></div></main>;
    if (!session) return <main className="booking-page pro-page"><div className="wrap booking-layout"><div><p className="eyebrow">ÁREA DO PROFISSIONAL</p><h1>Minha agenda</h1><p>Entre com o e-mail que o salão cadastrou para você.</p></div><AccountAccess clientId="managed" redirectTo="/minha-agenda"/></div></main>;
    if (!session.professional) return <main className="booking-page pro-page"><div className="wrap"><p className="eyebrow">ÁREA DO PROFISSIONAL</p><h1>Acesso não liberado</h1><p>Esta conta ({session.user?.email}) não está cadastrada como profissional ativo. Fale com o salão para liberar seu acesso.</p><a className="account-home" href="/">Voltar à página inicial</a></div></main>;
    const pro = session.professional;
    return <main className="booking-page pro-page"><div className="wrap">
      <p className="eyebrow">ÁREA DO PROFISSIONAL</p><h1>{pro.name}</h1>
      <nav className="pro-tabs" aria-label="Seções">{[['agenda', 'Agenda'], ['servicos', 'Serviços'], ['perfil', 'Página e horários']].map(([id, label]) => <Button key={id} type="button" variant={tab === id ? 'default' : 'outline'} aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</Button>)}<a className="account-home" href={`/profissional/${pro.slug}`} target="_blank" rel="noreferrer">Ver minha página</a></nav>
      {tab === 'agenda' && <ApiBase.Provider value="/api/pro"><BookingCalendar revision={0}/></ApiBase.Provider>}
      {tab === 'servicos' && <ProServices/>}
      {tab === 'perfil' && <ProProfile/>}
    </div></main>;
}
function ProServices() {
    const [list, setList] = useState([]), [name, setName] = useState(''), [duration, setDuration] = useState(''), [price, setPrice] = useState(''), [variable, setVariable] = useState(false), [msg, setMsg] = useState('');
    const load = () => fetch('/api/pro/services', { cache: 'no-store' }).then(r => r.json()).then(d => Array.isArray(d) && setList(d));
    useEffect(() => { void load(); }, []);
    async function add(e) { e.preventDefault(); const cents = Math.round(Number(price.replace(',', '.')) * 100); const r = await fetch('/api/pro/services', json('POST', { name, duration_min: Number(duration), price_cents: variable ? 0 : cents, price_variable: variable })); const d = await r.json(); if (!r.ok) { setMsg(d.error); return; } setName(''); setDuration(''); setPrice(''); setVariable(false); setMsg('Serviço adicionado.'); await load(); }
    async function toggle(s) { await fetch('/api/pro/services', json('PATCH', { id: s.id, active: !s.active })); await load(); }
    return <section className="form-panel full"><h2>Meus serviços</h2>
      <form className="stack" onSubmit={add}><label>Nome<input required maxLength={100} value={name} onChange={e => setName(e.target.value)} placeholder="Ex.: Corte masculino"/></label>
        <div className="admin-form-two"><label>Duração<select required value={duration} onChange={e => setDuration(e.target.value)}><option value="">Selecione</option>{Array.from({ length: 32 }, (_, i) => (i + 1) * 15).map(m => <option key={m} value={m}>{durationLabel(m)}</option>)}</select></label><label>Valor (R$)<input inputMode="decimal" required={!variable} disabled={variable} value={price} onChange={e => setPrice(e.target.value)} placeholder="Ex.: 45,00"/></label></div>
        <label className="admin-checkbox"><input type="checkbox" checked={variable} onChange={e => setVariable(e.target.checked)}/>Valor a combinar após avaliação</label>
        <Button type="submit">Adicionar serviço</Button></form>
      {msg && <p role="status" className="account-notice">{msg}</p>}
      <div className="booking-list">{list.map(s => <div key={s.id}><strong>{s.name}</strong><span>{durationLabel(s.duration_min)} · {servicePriceLabel(s)} · {s.active ? 'visível' : 'oculto'}</span><div className="admin-row-actions"><Button type="button" variant="outline" onClick={() => void toggle(s)}>{s.active ? 'Ocultar' : 'Mostrar'}</Button></div></div>)}</div>
    </section>;
}
function ProProfile() {
    const [p, setP] = useState(null), [msg, setMsg] = useState('');
    useEffect(() => { fetch('/api/pro/profile').then(r => r.json()).then(setP); }, []);
    if (!p) return <p role="status">Carregando...</p>;
    const setDay = (d, v) => setP({ ...p, schedule: { ...p.schedule, [d]: v } });
    async function save(e) { e.preventDefault(); const r = await fetch('/api/pro/profile', json('PUT', { name: p.name, bio: p.bio, whatsapp: p.whatsapp, schedule: p.schedule })); const d = await r.json(); setMsg(r.ok ? 'Salvo.' : d.error); }
    return <section className="form-panel full stack"><form className="stack" onSubmit={save}><h2>Minha página e horários</h2>
      <label>Nome exibido<input required minLength={2} maxLength={80} value={p.name} onChange={e => setP({ ...p, name: e.target.value })}/></label>
      <label>Breve apresentação<textarea maxLength={600} value={p.bio} onChange={e => setP({ ...p, bio: e.target.value })} placeholder="Conte em poucas linhas sua experiência e especialidades."/></label>
      <label>WhatsApp (só números, com 55 e DDD)<input inputMode="numeric" maxLength={15} value={p.whatsapp} onChange={e => setP({ ...p, whatsapp: e.target.value.replace(/\D/g, '') })} placeholder="5516999999999"/></label>
      <fieldset className="pro-hours"><legend>Horário de atendimento</legend>{days.map((label, d) => { const range = p.schedule?.[d]; return <div key={d} className="pro-hour-row"><label className="admin-checkbox"><input type="checkbox" checked={Boolean(range)} onChange={e => setDay(d, e.target.checked ? ['09:00', '18:00'] : null)}/>{label}</label>{range ? <><select aria-label={`${label} início`} value={range[0]} onChange={e => setDay(d, [e.target.value, range[1]])}>{slots.map(s => <option key={s}>{s}</option>)}</select><select aria-label={`${label} fim`} value={range[1]} onChange={e => setDay(d, [range[0], e.target.value])}>{slots.map(s => <option key={s}>{s}</option>)}</select></> : <span className="muted">Fechado</span>}</div>; })}</fieldset>
      <Button type="submit">Salvar</Button>{msg && <p role="status" className="account-notice">{msg}</p>}
    </form><DomainRequest/></section>;
}
