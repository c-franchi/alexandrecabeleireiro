import { Button } from '@/components/ui/button';
import { apiFetch as fetch } from '@/imported/api-client';
import { useEffect, useState } from 'react';
import ThemePicker from './theme-picker';
import SampleServices from './sample-services';
import { themeFor } from '@/imported/lib/themes';
import { plans, upgradeUrl } from '@/imported/lib/plans';
const days = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
export default function SetupPanel() {
    const [brand, setBrand] = useState(null), [schedule, setSchedule] = useState({}), [plan, setPlan] = useState('agenda'), [message, setMessage] = useState(''), [busy, setBusy] = useState(false), [canManage, setCanManage] = useState(false);
    useEffect(() => { Promise.all(['/api/admin/brand', '/api/admin/settings', '/api/admin/plan'].map(u => fetch(u).then(r => r.json()))).then(([b, s, p]) => { if (b.error || p.error) throw Error(); setBrand(b); setSchedule(s && !s.error ? s : {}); setPlan(p.plan); setCanManage(p.canManagePlan === true); }).catch(() => setMessage('Não foi possível carregar as configurações.')); }, []);
    const field = (key, label, props = {}) => <label>{label}<input value={brand[key] ?? ''} onChange={e => setBrand({ ...brand, [key]: e.target.value })} {...props}/></label>;
    async function put(url, body) { const r = await fetch(url, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); const v = await r.json(); if (!r.ok) throw Error(v.error || 'Falha ao salvar.'); }
    async function save(e) { e.preventDefault(); setBusy(true); setMessage(''); try { await put('/api/admin/brand', { ...brand, whatsapp: String(brand.whatsapp || '').replace(/\D/g, '') }); await put('/api/admin/settings', schedule); if (canManage) await put('/api/admin/plan', { plan }); window.location.reload(); } catch (e) { setMessage(e instanceof Error ? e.message : 'Falha ao salvar.'); setBusy(false); } }
    if (!brand) return <section className="form-panel full"><p role="status">{message || 'Carregando…'}</p></section>;
    return <form className="setup-panel" onSubmit={save}>
      <section className="form-panel full"><h2>1. Dados do negócio</h2><div className="stack">{field('name', 'Nome do negócio', { required: true, maxLength: 100 })}{field('tagline', 'Slogan', { maxLength: 200 })}{field('logo', 'Link da logo (HTTPS) — deixe vazio para usar o nome escrito', { maxLength: 500 })}{field('whatsapp', 'WhatsApp com país e DDD (ex.: 5511999999999)', { inputMode: 'tel', maxLength: 20 })}{field('address', 'Endereço', { maxLength: 300 })}{field('hours', 'Horário exibido no site (ex.: Seg a sex 9h–18h)', { maxLength: 200 })}</div></section>
      <section className="form-panel full"><h2>2. Horários da agenda</h2><div className="stack">{days.map((day, i) => { const range = schedule[String(i)] || null; return <div className="day-row" key={day}><label><input type="checkbox" checked={!!range} onChange={e => setSchedule({ ...schedule, [String(i)]: e.target.checked ? ['09:00', '18:00'] : null })}/>{day}</label>{range && <div className="hours"><input aria-label={`${day} início`} type="time" step="900" value={range[0]} onChange={e => setSchedule({ ...schedule, [String(i)]: [e.target.value, range[1]] })}/><span>até</span><input aria-label={`${day} fim`} type="time" step="900" value={range[1]} onChange={e => setSchedule({ ...schedule, [String(i)]: [range[0], e.target.value] })}/></div>}</div>; })}</div></section>
      <section className="form-panel full"><h2>3. Tema</h2><ThemePicker value={themeFor(brand)} onChange={theme => setBrand({ ...brand, theme })}/><SampleServices /></section>
      <section className="form-panel full"><h2>4. Plano</h2>{canManage ? <label>Plano ativo<select value={plan} onChange={e => setPlan(e.target.value)}>{Object.entries(plans).map(([id, p]) => <option key={id} value={id}>{p.name}</option>)}</select></label> : <><p>Plano contratado: <strong>{plans[plan]?.name}</strong></p><a href={upgradeUrl} target="_blank" rel="noreferrer">Solicitar upgrade</a></>}</section>
      <Button className="button" disabled={busy}>{busy ? 'Salvando…' : 'Salvar configuração inicial'}</Button>{message && <p role="status">{message}</p>}
    </form>;
}
