import { Button } from '@/components/ui/button';
import { apiFetch as fetch } from '@/imported/api-client';
'use client';
import { useEffect, useState } from 'react';
export default function Profile() {
    const [name, setName] = useState(''), [email, setEmail] = useState(''), [phone, setPhone] = useState(''), [message, setMessage] = useState('');
    useEffect(() => { fetch('/api/cliente/profile').then(r => r.json()).then(data => { if (!data.error) {
        setName(data.name || '');
        setEmail(data.email || '');
        setPhone(data.phone || '');
    } }).catch(() => { }); }, []);
    async function save(event) { event.preventDefault(); const response = await fetch('/api/cliente/profile', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, phone }) }); const data = await response.json(); setMessage(response.ok ? 'Perfil atualizado.' : data.error || 'Falha ao atualizar.'); }
    return <section className="form-panel"><h2>Meus dados</h2><form className="stack" onSubmit={save}><label>Nome<input required maxLength={100} value={name} onChange={e => setName(e.target.value)}/></label><label>E-mail<input readOnly value={email}/></label><label>Telefone<input type="tel" value={phone} onChange={e => setPhone(e.target.value)}/></label><Button className="button" type="submit">Salvar dados</Button></form>{message && <p role="status">{message}</p>}</section>;
}
