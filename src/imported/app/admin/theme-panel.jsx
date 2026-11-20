import { Button } from '@/components/ui/button';
import { apiFetch as fetch } from '@/imported/api-client';
import { useEffect, useState } from 'react';
import ThemePicker from './theme-picker';
import { themeFor } from '@/imported/lib/themes';
export default function ThemePanel() {
    const [brand, setBrand] = useState(null), [message, setMessage] = useState(''), [busy, setBusy] = useState(false);
    useEffect(() => { fetch('/api/admin/brand').then(r => r.json()).then(v => { if (v.error) throw Error(v.error); setBrand(v); }).catch(() => setMessage('Não foi possível carregar o tema.')); }, []);
    async function save() { setBusy(true); try { const r = await fetch('/api/admin/brand', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(brand) }); const v = await r.json(); if (!r.ok) throw Error(v.error); window.location.reload(); } catch (e) { setMessage(e instanceof Error ? e.message : 'Falha ao salvar.'); setBusy(false); } }
    return <section className="form-panel full"><h2>Tema do site</h2><p className="muted">Cores, fontes e imagem de destaque. A imagem pode ser trocada em Apresentação.</p>{brand && <><ThemePicker value={themeFor(brand)} onChange={theme => setBrand({ ...brand, theme })}/><Button type="button" className="button" disabled={busy} onClick={() => void save()}>{busy ? 'Salvando…' : 'Aplicar tema'}</Button></>}{message && <p role="status">{message}</p>}</section>;
}
