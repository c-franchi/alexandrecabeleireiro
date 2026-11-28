import { Button } from '@/components/ui/button';
import { apiFetch as fetch } from '@/imported/api-client';
import { useEffect, useState } from 'react';
import { plans, moduleLabels, upgradeUrl } from '@/imported/lib/plans';
export default function LicensePanel() {
    const [current, setCurrent] = useState(null), [plan, setPlan] = useState('agenda'), [message, setMessage] = useState(''), [busy, setBusy] = useState(false), [canManage, setCanManage] = useState(false);
    useEffect(() => { fetch('/api/admin/plan').then(r => r.json()).then(v => { if (v.error) throw Error(v.error); setCurrent(v.plan); setPlan(v.plan); setCanManage(v.canManagePlan === true); }).catch(() => setMessage('Não foi possível consultar o plano.')); }, []);
    async function save(e) { e.preventDefault(); setBusy(true); try { const r = await fetch('/api/admin/plan', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ plan }) }); const v = await r.json(); if (!r.ok) throw Error(v.error); window.location.reload(); } catch (e) { setMessage(e instanceof Error ? e.message : 'Falha ao salvar.'); setBusy(false); } }
    return <section className="form-panel full"><h2>Meu plano e ferramentas</h2>{current && <><p>Plano atual: <strong>{plans[current].name}</strong></p><ul>{plans[current].modules.map(m => <li key={m}>{moduleLabels[m]}</li>)}</ul>{canManage && <form className="stack" onSubmit={save}><label>Plano ativo<select value={plan} onChange={e => setPlan(e.target.value)}>{Object.entries(plans).map(([id, p]) => <option key={id} value={id}>{p.name}</option>)}</select></label><p className="muted">Trocar o plano altera o acesso aos módulos e preserva os dados existentes.</p><Button className="button" disabled={busy}>{busy ? 'Salvando…' : 'Aplicar plano'}</Button></form>}<p><a href={upgradeUrl} target="_blank" rel="noreferrer">Solicitar upgrade</a></p></>}{message && <p role="status">{message}</p>}</section>;
}
