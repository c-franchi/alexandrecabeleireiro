import { Button } from '@/components/ui/button';
import { apiFetch as fetch } from '@/imported/api-client';
'use client';
import { useEffect, useState } from 'react';
import { profileComplete } from '@/imported/lib/profile-completion';
export default function Profile({ required = false, onSaved }) {
    const [name, setName] = useState(''), [email, setEmail] = useState(''), [phone, setPhone] = useState(''), [message, setMessage] = useState(''), [loading, setLoading] = useState(true), [busy, setBusy] = useState(false);
    useEffect(() => { fetch('/api/cliente/profile').then(r => r.json()).then(data => { if (!data.error) {
        setName(data.name || '');
        setEmail(data.email || '');
        setPhone(data.phone || '');
    } else setMessage(data.error); }).catch(() => setMessage('Não foi possível carregar seus dados.')).finally(() => setLoading(false)); }, []);
    async function save(event) {
        event.preventDefault();
        if (!profileComplete({ name, phone })) { setMessage('Informe seu nome e um telefone válido com DDD.'); return; }
        setBusy(true); setMessage('');
        try {
            const response = await fetch('/api/cliente/profile', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, phone }) });
            const data = await response.json();
            if (!response.ok) throw Error(data.error || 'Falha ao atualizar.');
            setMessage('Perfil atualizado.');
            await onSaved?.();
        } catch (error) { setMessage(error instanceof Error ? error.message : 'Falha ao atualizar.'); }
        finally { setBusy(false); }
    }
    return <section className="form-panel"><h2>{required ? 'Complete seu perfil' : 'Meus dados'}</h2>{required && <p>Antes de continuar, confirme seu nome e informe um telefone com DDD para contato sobre seus atendimentos.</p>}<form className="stack" onSubmit={save}><label>Nome<input required minLength={2} autoComplete="name" maxLength={100} disabled={loading || busy} value={name} onChange={e => setName(e.target.value)}/></label><label>E-mail<input readOnly value={email}/></label><label>Telefone com DDD<input type="tel" required autoComplete="tel" maxLength={20} placeholder="(16) 99999-9999" disabled={loading || busy} value={phone} onChange={e => setPhone(e.target.value)}/></label><Button className="button" type="submit" disabled={loading || busy}>{loading ? 'Carregando…' : busy ? 'Salvando…' : required ? 'Salvar e continuar' : 'Salvar dados'}</Button></form>{message && <p role="status">{message}</p>}</section>;
}
