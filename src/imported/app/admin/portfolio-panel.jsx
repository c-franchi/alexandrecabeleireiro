import { Button } from '@/components/ui/button';
import { apiFetch as fetch } from '@/imported/api-client';
'use client';
import { useEffect, useState } from 'react';
import { useConfirmAction } from '@/imported/app/confirm-action';
export default function PortfolioPanel() {
    const [items, setItems] = useState([]), [title, setTitle] = useState(''), [category, setCategory] = useState(''), [alt, setAlt] = useState(''), [file, setFile] = useState(null), [message, setMessage] = useState(''), [editing, setEditing] = useState(null), [order, setOrder] = useState('0');
    const { confirm, dialog } = useConfirmAction();
    async function load() { const response = await fetch('/api/admin/portfolio'); const data = await response.json(); if (Array.isArray(data))
        setItems(data); }
    useEffect(() => { void load(); }, []);
    function edit(item) { setEditing(item.id); setTitle(item.title); setCategory(item.category); setAlt(item.alt_text); setOrder(String(item.sort_order)); setFile(null); setMessage(''); }
    function reset() { setEditing(null); setTitle(''); setCategory(''); setAlt(''); setOrder('0'); setFile(null); }
    async function save(event) { event.preventDefault(); if (!editing && !file) {
        setMessage('Selecione uma imagem.');
        return;
    } const response = editing ? await fetch('/api/admin/portfolio', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: editing, title, category, alt_text: alt, sort_order: Number(order) }) }) : await (async () => { const form = new FormData(); form.set('file', file); form.set('title', title); form.set('category', category); form.set('alt', alt); return fetch('/api/admin/portfolio', { method: 'POST', body: form }); })(); const data = await response.json(); setMessage(response.ok ? 'Trabalho salvo.' : data.error || 'Falha ao salvar.'); if (response.ok) {
        reset();
        void load();
    } }
    async function toggle(item) { const response = await fetch('/api/admin/portfolio', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: item.id, active: !item.active }) }); setMessage(response.ok ? 'Visibilidade atualizada.' : 'Falha ao atualizar.'); void load(); }
    async function remove(item) { const confirmed = await confirm({ title: 'Excluir trabalho?', description: `“${item.title}” e a imagem associada serão removidos do portfólio.`, confirmLabel: 'Excluir trabalho', danger: true }); if (!confirmed)
        return; const response = await fetch('/api/admin/portfolio', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: item.id }) }); setMessage(response.ok ? 'Trabalho removido.' : 'Falha ao remover.'); if (response.ok) {
        if (editing === item.id)
            reset();
        void load();
    } }
    return <>{dialog}<section className="form-panel full"><h2>Portfólio</h2><p className="muted">As imagens visíveis aparecem no carrossel da página inicial. Você pode escolher arquivos baixados do Google Drive.</p><form className="stack" onSubmit={save}><h3>{editing ? 'Editar trabalho' : 'Adicionar trabalho'}</h3><label>Título<input required maxLength={100} value={title} onChange={e => setTitle(e.target.value)}/></label><div className="admin-form-two"><label>Categoria<input required maxLength={60} value={category} onChange={e => setCategory(e.target.value)}/></label><label>Ordem de exibição<input type="number" value={order} onChange={e => setOrder(e.target.value)} min={-10000} max={10000}/></label></div><label>Descrição da imagem<input maxLength={200} value={alt} onChange={e => setAlt(e.target.value)}/></label>{!editing && <label>Imagem JPG, PNG ou WebP<input required type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setFile(e.target.files?.[0] || null)}/></label>}<div className="admin-row-actions"><Button className="button" type="submit">{editing ? 'Salvar alterações' : 'Adicionar trabalho'}</Button>{editing && <Button type="button" onClick={reset}>Cancelar edição</Button>}</div></form><ul className="admin-list">{items.map(item => <li key={item.id}><div><strong>{item.title}</strong><p className="muted">{item.category} · ordem {item.sort_order} · {item.active ? 'Visível' : 'Oculto'}</p></div><div className="admin-row-actions"><Button type="button" onClick={() => edit(item)}>Editar</Button><Button type="button" onClick={() => void toggle(item)}>{item.active ? 'Ocultar' : 'Exibir'}</Button><Button type="button" onClick={() => void remove(item)}>Excluir</Button></div></li>)}</ul>{message && <p role="status">{message}</p>}</section></>;
}
