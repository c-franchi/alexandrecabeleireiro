import { Button } from '@/components/ui/button';
import { apiFetch } from '@/imported/api-client';
import { useEffect, useMemo, useState } from 'react';
import { Search, Send, MessageCircle } from 'lucide-react';
import { activeBookingRequest } from '@/imported/lib/chat-booking';
import { useChat } from '@/imported/app/chat/use-chat';
import RescheduleDecision from '@/imported/app/chat/reschedule-decision';
import ChatBookings from '@/imported/app/chat/chat-bookings';

export default function AdminChat() {
    const [contacts, setContacts] = useState([]), [selected, setSelected] = useState(''), [query, setQuery] = useState(''), [error, setError] = useState('');
    const filtered = useMemo(() => contacts.filter(contact => `${contact.name} ${contact.email}`.toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR'))), [contacts, query]);
    useEffect(() => {
        let active = true;
        const requested = new URLSearchParams(window.location.search).get('sub') || '';
        void apiFetch('/api/admin/chat').then(async response => {
            const data = await response.json();
            if (!response.ok || !Array.isArray(data)) throw Error(data.error || 'Não foi possível carregar os clientes.');
            if (active) {
                setContacts(data);
                if (requested && data.some(contact => contact.sub === requested)) setSelected(requested);
            }
        }).catch(error => { if (active) setError(error.message); });
        return () => { active = false; };
    }, []);
    const contact = contacts.find(candidate => candidate.sub === selected);
    return <section className="form-panel full"><h2>Mensagens de clientes</h2><div className="admin-chat-layout">
        <aside className="admin-chat-contacts"><label className="chat-search"><Search size={18}/><input type="search" placeholder="Buscar cliente pelo nome" value={query} onChange={event => setQuery(event.target.value)} aria-label="Buscar cliente pelo nome"/></label>
            <div className="admin-chat-contact-list">{filtered.map(contact => <Button type="button" key={contact.sub} className={selected === contact.sub ? 'active' : ''} onClick={() => setSelected(contact.sub)}><span className="chat-avatar">{contact.name.trim().charAt(0).toUpperCase()}</span><span><strong>{contact.name}</strong><small>{contact.email}</small></span></Button>)}{!filtered.length && <p className="muted">Nenhum cliente encontrado.</p>}{error && <p role="alert">{error}</p>}</div>
        </aside>
        <div className="admin-chat-conversation">{contact ? <Conversation key={contact.sub} contact={contact}/> : <div className="chat-empty"><MessageCircle size={30}/><strong>Selecione uma conversa</strong><span>Escolha um cliente na lista para ver as mensagens.</span></div>}</div>
    </div></section>;
}

function Conversation({ contact }) {
    const sub = contact.sub;
    const { messages, body, edit, status, busy, send, endRef, appendReceipt } = useChat({ path: '/api/admin/chat', sub, sender: 'OWNER' });
    const request = activeBookingRequest(messages), requestId = request?.id;
    const [bookings, setBookings] = useState([]), [loading, setLoading] = useState(false), [error, setError] = useState('');
    const [revision, setRevision] = useState(0);
    function updated(result) {
        appendReceipt(result.message);
        appendReceipt(result.receipt);
        if (result.booking) {
            setBookings(current => current.map(booking => booking.id === result.booking.id ? { ...booking, ...result.booking } : booking));
            setRevision(value => value + 1);
        }
    }
    useEffect(() => {
        if (!requestId) return;
        let active = true;
        setError(''); setLoading(true);
        void apiFetch(`/api/admin/chat/bookings?sub=${encodeURIComponent(sub)}`).then(async response => {
            const data = await response.json();
            if (!response.ok || !Array.isArray(data)) throw Error(data.error || 'Não foi possível carregar os agendamentos.');
            if (active) setBookings(data);
        }).catch(error => { if (active) setError(error.message); })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, [sub, requestId, revision]);
    return <><header className="chat-conversation-head"><span className="chat-avatar">{contact.name.trim().charAt(0).toUpperCase()}</span><div><strong>{contact.name}</strong><small>Conversa privada</small></div></header>
        <div className="chat-messages whatsapp-chat" aria-live="polite">{messages.length ? messages.map(message => <article key={message.id} className={`chat-bubble ${message.sender === 'SYSTEM' ? 'chat-system' : message.sender === 'OWNER' ? 'outgoing' : 'incoming'}`}> {message.sender === 'SYSTEM' && <strong>Atualização da agenda</strong>}<p>{message.body}</p><time>{message.pending ? 'Enviando…' : message.created_at ? new Date(message.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : ''}</time>{message.reschedule && <RescheduleDecision message={message} sub={sub} completed={updated}/>}</article>) : <p className="chat-empty"><MessageCircle size={24}/>As mensagens desta conversa aparecerão aqui.</p>}<div ref={endRef}/></div>
        {request && <ChatBookings key={request.id} request={request} bookings={bookings} sub={sub} updated={updated} loading={loading} error={error}/>}
        <form className="admin-chat-compose" onSubmit={send}><textarea aria-label="Resposta" placeholder="Digite uma mensagem" required maxLength={2000} rows={2} value={body} onChange={event => edit(event.target.value)} disabled={busy}/><Button className="button" type="submit" aria-label="Enviar mensagem" title={busy ? 'Enviando mensagem' : 'Enviar mensagem'} disabled={busy || !body.trim()}><Send size={19}/></Button></form>{status && <p role="status">{status}</p>}
    </>;
}
