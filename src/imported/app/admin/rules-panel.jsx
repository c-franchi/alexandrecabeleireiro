import { Button } from '@/components/ui/button';
import { apiFetch as fetch } from '@/imported/api-client';
'use client';
import { useEffect, useState } from 'react';
export default function RulesPanel() {
    const [form, setForm] = useState({ minHours: '', maxDays: '', cancelHours: '' }), [message, setMessage] = useState('');
    useEffect(() => { fetch('/api/admin/rules').then(r => r.json()).then(data => { if (Number.isInteger(data?.minHours))
        setForm({ minHours: String(data.minHours), maxDays: String(data.maxDays), cancelHours: String(data.cancelHours) }); }).catch(() => { }); }, []);
    async function save(event) { event.preventDefault(); const rules = { minHours: Number(form.minHours), maxDays: Number(form.maxDays), cancelHours: Number(form.cancelHours) }; const response = await fetch('/api/admin/rules', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(rules) }); const data = await response.json(); setMessage(response.ok ? 'Regras salvas.' : data.error || 'Falha ao salvar.'); }
    return <section className="form-panel"><h2>Regras da agenda</h2><form className="stack" onSubmit={save}><label>Antecedência mínima para agendar (horas)<input type="number" min={0} max={168} required value={form.minHours} onChange={e => setForm({ ...form, minHours: e.target.value })} placeholder="Ex.: 2"/></label><label>Até quantos dias no futuro<input type="number" min={1} max={365} required value={form.maxDays} onChange={e => setForm({ ...form, maxDays: e.target.value })} placeholder="Ex.: 60"/></label><label>Prazo para cancelar ou remarcar (horas antes)<input type="number" min={0} max={168} required value={form.cancelHours} onChange={e => setForm({ ...form, cancelHours: e.target.value })} placeholder="Ex.: 12"/></label><Button type="submit" className="button">Salvar regras</Button></form>{message && <p role="status">{message}</p>}</section>;
}
