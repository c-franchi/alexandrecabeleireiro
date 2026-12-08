import { Button } from '@/components/ui/button';
import { apiFetch as fetch } from '@/imported/api-client';
'use client';
import { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, ChevronLeft, ChevronDown, Trash2, X } from 'lucide-react';
import PushToggle from '@/imported/app/push-toggle';
import { useConfirmAction } from '@/imported/app/confirm-action';
const dateLabel = (value) => new Date(value).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
export default function NotificationCenter({ isPlatformAdmin = false }) {
    const [feed, setFeed] = useState(null), [allItems, setAllItems] = useState([]), [allMode, setAllMode] = useState(false), [hasMore, setHasMore] = useState(false), [selected, setSelected] = useState(new Set()), [open, setOpen] = useState(false), [to, setTo] = useState(''), [from, setFrom] = useState(''), [message, setMessage] = useState(''), [saving, setSaving] = useState(false), [loadingAll, setLoadingAll] = useState(false), [busy, setBusy] = useState(false);
    const feedRequest = useRef(0), allRequest = useRef(0), readInProgress = useRef(false), settingsLoaded = useRef(false), { confirm, dialog } = useConfirmAction();
    async function load() {
        const request = ++feedRequest.current;
        try {
            const r = await fetch('/api/admin/notifications', { cache: 'no-store' });
            if (!r.ok)
                return;
            const value = await r.json();
            if (request !== feedRequest.current || readInProgress.current)
                return;
            setFeed(value);
            if (isPlatformAdmin && value.settings && !settingsLoaded.current) {
                setTo(value.settings.to);
                setFrom(value.settings.from);
                settingsLoaded.current = true;
            }
        }
        catch { }
    }
    async function loadAllPage(offset, replace = false) {
        const request = ++allRequest.current, feedVersion = feedRequest.current;
        setLoadingAll(true);
        try {
            const r = await fetch(`/api/admin/notifications?all=1&offset=${offset}`, { cache: 'no-store' }), data = await r.json();
            if (!r.ok)
                throw Error(data.error || 'Não foi possível carregar os avisos.');
            if (request !== allRequest.current || readInProgress.current) return;
            setAllItems(current => replace ? data.items : [...current, ...data.items]);
            setHasMore(data.hasMore);
            if (feedVersion === feedRequest.current)
                setFeed(current => current ? { ...current, total: data.total, unread: data.unread, readCount: data.readCount } : data);
        }
        catch (error) {
            if (request === allRequest.current) setMessage(error instanceof Error ? error.message : 'Não foi possível carregar os avisos.');
        }
        finally {
            if (request === allRequest.current) setLoadingAll(false);
        }
    }
    async function showAll() { setMessage(''); setAllMode(true); setSelected(new Set()); setAllItems([]); await loadAllPage(0, true); }
    async function refreshAll() { if (allMode) {
        setAllItems([]);
        setSelected(new Set());
        await loadAllPage(0, true);
    } }
    useEffect(() => { const initial = setTimeout(() => void load(), 0), timer = setInterval(() => void load(), 30000); return () => { clearTimeout(initial); clearInterval(timer); }; }, []);
    async function mark(id = null) {
        if (readInProgress.current) return false;
        readInProgress.current = true;
        ++feedRequest.current;
        ++allRequest.current;
        setLoadingAll(false);
        setBusy(true);
        setMessage('');
        try {
            const r = await fetch('/api/admin/notifications', {
                method: 'PATCH', headers: { 'content-type': 'application/json' },
                body: JSON.stringify(id ? { id } : { all: true }),
            });
            const data = await r.json();
            if (!r.ok || !data.readAt)
                throw Error(data.error || 'Não foi possível salvar a leitura.');
            const markItems = items => items.map(item => (!id || item.id === id) && !item.read_at ? { ...item, read_at: data.readAt } : item);
            setFeed(current => {
                if (!current) return current;
                const items = markItems(current.items), changed = current.items.filter(item => !item.read_at).length - items.filter(item => !item.read_at).length;
                return { ...current, items, unread: Math.max(0, current.unread - changed), readCount: current.readCount + changed };
            });
            setAllItems(markItems);
            if (!id) setMessage('Todos os avisos foram marcados como vistos.');
            return true;
        }
        catch (error) {
            setMessage(error instanceof Error ? error.message : 'Não foi possível salvar a leitura.');
            return false;
        }
        finally {
            // Discard polls started before the write completed; refresh from persisted state.
            ++feedRequest.current;
            ++allRequest.current;
            readInProgress.current = false;
            setBusy(false);
            void load();
        }
    }
    async function openNotice(event, item) {
        if (item.read_at || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        if (await mark(item.id)) window.location.assign(item.link);
    }
    async function deleteSelected() {
        if (!selected.size)
            return;
        const confirmed = await confirm({ title: 'Excluir avisos selecionados?', description: `${selected.size} aviso(s) serão removidos permanentemente. Esta ação não pode ser desfeita.`, confirmLabel: 'Excluir avisos', danger: true });
        if (!confirmed)
            return;
        setBusy(true);
        setMessage('');
        try {
            const ids = [...selected];
            for (let start = 0; start < ids.length; start += 100) {
                const r = await fetch('/api/admin/notifications', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ids: ids.slice(start, start + 100) }) }), data = await r.json();
                if (!r.ok)
                    throw Error(data.error || 'Não foi possível excluir os avisos.');
            }
            setSelected(new Set());
            setMessage('Avisos selecionados excluídos.');
            await load();
            await refreshAll();
        }
        catch (error) {
            setMessage(error instanceof Error ? error.message : 'Não foi possível excluir os avisos.');
        }
        finally {
            setBusy(false);
        }
    }
    async function deleteRead() {
        const confirmed = await confirm({ title: 'Excluir todos os avisos vistos?', description: 'Todos os avisos já marcados como vistos serão removidos. Os avisos não lidos serão mantidos.', confirmLabel: 'Excluir avisos vistos', danger: true });
        if (!confirmed)
            return;
        setBusy(true);
        setMessage('');
        try {
            const r = await fetch('/api/admin/notifications', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ read: true }) }), data = await r.json();
            if (!r.ok)
                throw Error(data.error || 'Não foi possível excluir os avisos vistos.');
            setSelected(new Set());
            setMessage(`${data.deleted || 0} aviso(s) visto(s) excluído(s).`);
            await load();
            await refreshAll();
        }
        catch (error) {
            setMessage(error instanceof Error ? error.message : 'Não foi possível excluir os avisos vistos.');
        }
        finally {
            setBusy(false);
        }
    }
    function toggleSelected(id) { setSelected(current => { const next = new Set(current); if (next.has(id))
        next.delete(id);
    else
        next.add(id); return next; }); }
    function toggleAllLoaded() { setSelected(current => current.size === allItems.length ? new Set() : new Set(allItems.map(item => item.id))); }
    async function save(event) { event.preventDefault(); setSaving(true); setMessage(''); try {
        const r = await fetch('/api/admin/notifications', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ to, from }) });
        const data = await r.json();
        if (!r.ok)
            throw Error(data.error || 'Não foi possível salvar.');
        setMessage('Configuração salva.');
        void load();
    }
    catch (e) {
        setMessage(e instanceof Error ? e.message : 'Não foi possível salvar.');
    }
    finally {
        setSaving(false);
    } }
    const items = allMode ? allItems : feed?.items || [];
    return <div className="admin-notification-wrap">{dialog}<Button className="admin-notification-trigger" type="button" aria-label={`Notificações: ${feed?.unread || 0} não lidas`} aria-expanded={open} onClick={() => setOpen(!open)}><Bell size={21}/>{Boolean(feed?.unread) && <span>{feed.unread}</span>}</Button>{open && <div className={`admin-notification-panel${allMode ? ' all-mode' : ''}`}><div className="admin-notification-head">{allMode ? <Button type="button" className="notification-back" onClick={() => { setAllMode(false); setSelected(new Set()); setMessage(''); }}><ChevronLeft size={18}/> Recentes</Button> : <strong>Avisos da agenda</strong>}<Button type="button" aria-label="Fechar avisos" onClick={() => setOpen(false)}><X size={18}/></Button></div>
  <div className="notification-toolbar">{allMode ? <><span className="notification-total">{feed?.total || 0} aviso(s)</span><Button type="button" onClick={toggleAllLoaded} disabled={!allItems.length}>{selected.size === allItems.length && allItems.length ? 'Desmarcar seleção' : hasMore ? 'Selecionar exibidos' : 'Selecionar todos'}</Button><Button type="button" onClick={() => void mark()} disabled={busy || !feed?.unread}><CheckCheck size={15}/> Marcar todos vistos</Button><Button type="button" onClick={() => void deleteRead()} disabled={busy || !feed?.readCount}><Trash2 size={15}/> Excluir vistos</Button>{selected.size > 0 && <Button type="button" className="notification-delete-selected" onClick={() => void deleteSelected()} disabled={busy}><Trash2 size={15}/> Excluir selecionados ({selected.size})</Button>}</> : <><Button type="button" onClick={() => void showAll()}>Visualizar todos <ChevronDown size={15}/></Button><Button type="button" onClick={() => void mark()} disabled={busy || !feed?.unread}><CheckCheck size={15}/> Marcar todos vistos</Button></>}</div>
  <div className="admin-notification-list">{items.length ? items.map(item => <article key={item.id} className={item.read_at ? '' : 'unread'}>{allMode && <label className="notification-select"><input type="checkbox" checked={selected.has(item.id)} onChange={() => toggleSelected(item.id)}/>Selecionar</label>}<strong>{item.title}</strong><p>{item.body}</p><small>{item.email_status === 'DELIVERED' ? 'E-mail entregue · ' : item.email_status === 'BOUNCED' ? 'E-mail rejeitado · ' : item.email_status === 'FAILED' ? 'Falha no e-mail · ' : ''}{dateLabel(item.created_at)}</small><div><a href={item.link} onClick={event => void openNotice(event, item)}>Abrir no painel</a>{!item.read_at && <Button type="button" disabled={busy} onClick={() => void mark(item.id)}>Marcar como visto</Button>}</div></article>) : <p className="muted">Nenhum aviso ainda.</p>}</div>{allMode && hasMore && <Button type="button" className="notification-load-more" disabled={loadingAll} onClick={() => void loadAllPage(allItems.length)}>{loadingAll ? 'Carregando…' : 'Carregar mais avisos'}</Button>}
  {message && <p className="notification-message" role="status">{message}</p>}<PushToggle owner/>{isPlatformAdmin && <details className="admin-notification-settings"><summary>Receber por e-mail (Resend)</summary><form onSubmit={save}><label>E-mail do profissional<input type="email" required value={to} onChange={e => setTo(e.target.value)} placeholder="profissional@exemplo.com"/></label><label>Remetente verificado<input required value={from} onChange={e => setFrom(e.target.value)} placeholder="Seu negócio <agenda@seudominio.com.br>"/></label><Button type="submit" disabled={saving}>{saving ? 'Salvando…' : 'Salvar avisos por e-mail'}</Button></form><p className="muted">{feed?.apiKeyConfigured ? feed.pendingEmails ? `${feed.pendingEmails} e-mail(s) aguardando envio ou correção da configuração.` : 'Chave de envio configurada.' : 'Falta configurar a chave RESEND_API_KEY no ambiente do site.'}</p><p className="muted">{feed?.webhookConfigured ? 'Webhook de entrega configurado.' : 'Para acompanhar entregas, configure RESEND_WEBHOOK_SECRET e o webhook no Resend.'}</p>{feed?.items.find(item => item.email_error)?.email_error && <p className="error" role="alert">Última tentativa: {feed.items.find(item => item.email_error)?.email_error}</p>}</details>}</div>}</div>;
}
