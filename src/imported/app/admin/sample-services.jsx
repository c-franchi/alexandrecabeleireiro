import { Button } from '@/components/ui/button';
import { apiFetch as fetch } from '@/imported/api-client';
import { useState } from 'react';
import { useSite } from '@/imported/app/site-context';
import { themes, themeFor } from '@/imported/lib/themes';
export default function SampleServices() {
    const { brand } = useSite(), theme = themeFor(brand), [busy, setBusy] = useState(false), [message, setMessage] = useState('');
    async function load() { if (!window.confirm(`Adicionar ${themes[theme].samples.length} serviços de exemplo do tema ${themes[theme].name}? Você poderá editá-los ou desativá-los depois.`)) return; setBusy(true); try { const r = await fetch('/api/admin/services/samples', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ theme }) }); const v = await r.json(); if (!r.ok) throw Error(v.error); window.location.reload(); } catch (e) { setMessage(e instanceof Error ? e.message : 'Falha ao carregar.'); setBusy(false); } }
    return <div className="sample-services"><p className="muted">Comece rápido com serviços prontos para o nicho {themes[theme].name}.</p><Button type="button" className="button outline" disabled={busy} onClick={() => void load()}>{busy ? 'Carregando…' : 'Carregar serviços de exemplo'}</Button>{message && <p role="status">{message}</p>}</div>;
}
