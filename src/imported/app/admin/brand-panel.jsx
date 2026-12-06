import { Button } from '@/components/ui/button';
import { apiFetch as fetch } from '@/imported/api-client';
'use client';
import { useEffect, useState } from 'react';
const fields = { name: 'Nome do negócio', tagline: 'Descrição curta', bio: 'Apresentação', logo: 'Link da logo horizontal', heroLogo: 'Link da logo da capa', heroImage: 'Link da imagem de capa', whatsapp: 'WhatsApp (país, DDD e número)', address: 'Endereço', hours: 'Horário de atendimento (texto exibido)', instagram: 'Link do Instagram', facebook: 'Link do Facebook', reviewUrl: 'Link de avaliação do Google (Pedir avaliações)', siteUrl: 'Endereço HTTPS do site' };
export default function BrandPanel() {
    const [brand, setBrand] = useState(null), [message, setMessage] = useState(''), [busy, setBusy] = useState(false);
    useEffect(() => { fetch('/api/admin/brand', { cache: 'no-store' }).then(r => { if (!r.ok)
        throw Error(); return r.json(); }).then(setBrand).catch(() => setMessage('Não foi possível carregar a apresentação.')); }, []);
    async function save(e) { e.preventDefault(); setBusy(true); try {
        const details = { ...brand };
        delete details.theme;
        const r = await fetch('/api/admin/brand', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(details) });
        const v = await r.json();
        if (!r.ok)
            throw Error(v.error);
        window.location.reload();
    }
    catch (e) {
        setMessage(e instanceof Error ? e.message : 'Falha ao salvar.');
        setBusy(false);
    } }
    return <section className="form-panel full"><h2>Apresentação do negócio</h2><p>Edite sua identidade, contatos e apresentação. Serviços e portfólio são editados nos respectivos menus.</p>{brand && <form className="stack" onSubmit={save}>{Object.entries(fields).map(([key, label]) => <label key={key}>{label}{key === 'bio' ? <textarea maxLength={1000} value={brand.bio} onChange={e => setBrand({ ...brand, bio: e.target.value })}/> : <input required={key === 'name'} maxLength={key === 'name' ? 100 : 500} value={brand[key] ?? ''} onChange={e => setBrand({ ...brand, [key]: e.target.value })}/>}</label>)}<label>Anos de experiência<input type="number" min={0} max={90} required value={brand.yearsExperience} onChange={e => setBrand({ ...brand, yearsExperience: Number(e.target.value) })}/></label><p className="muted">Para imagens, use um link HTTPS ou o caminho de uma imagem já disponibilizada no site.</p><Button className="button" disabled={busy}>{busy ? 'Salvando…' : 'Salvar apresentação'}</Button></form>}{message && <p role="status">{message}</p>}</section>;
}
