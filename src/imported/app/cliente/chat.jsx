import { Button } from '@/components/ui/button';
import { useEffect, useRef, useState } from 'react';
import { MessageCircle, Send } from 'lucide-react';
import { activeBookingRequest, bookingIntentKind } from '@/imported/lib/chat-booking';
import { useChat } from '@/imported/app/chat/use-chat';
import ChatBookings from '@/imported/app/chat/chat-bookings';

/** @param {{bookings?: Array<{ id: string, date: string, time: string, status: string, service_name?: string, created_at?: string, payment_status?: string, professional_id?: string }>, updated?: (booking: { id: string, status: string, date: string, time: string }) => void, refresh?: () => void, agendaMessage?: {id: string, created_at: string, sender: string, body: string}, loading?: boolean, error?: string}} props */
export default function ClientChat({ bookings = [], updated, refresh, agendaMessage, loading = false, error = '' }) {
    const { messages, body, edit, status, busy, send, endRef, appendReceipt } = useChat({ path: '/api/chat', sender: 'CLIENT' });
    const [draft, setDraft] = useState(null);
    const request = draft || activeBookingRequest(messages), lastReceipt = useRef(null);
    function startReschedule() { setDraft({draft:true,id:crypto.randomUUID(),created_at:new Date().toISOString()}); }
    function submit(event) {
        if (bookingIntentKind(body)==='reschedule') {
            event.preventDefault();
            startReschedule();
            edit('');
            return;
        }
        void send(event);
    }
    useEffect(() => {
        if (!agendaMessage || agendaMessage.id === lastReceipt.current) return;
        lastReceipt.current = agendaMessage.id;
        appendReceipt(agendaMessage, false);
    }, [agendaMessage, appendReceipt]);
    const receiptId = messages.findLast(message => message.sender === 'SYSTEM')?.id;
    useEffect(() => {
        if (!receiptId || receiptId === lastReceipt.current) return;
        lastReceipt.current = receiptId;
        refresh?.();
    }, [receiptId, refresh]);
    return <section id="chat" className="form-panel client-chat-panel"><header className="chat-conversation-head"><span className="chat-avatar"><MessageCircle size={20}/></span><div><h2>Converse com o profissional</h2><small>Envie uma mensagem sobre seu atendimento</small></div></header>
        <div className="chat-messages whatsapp-chat" aria-live="polite">{messages.length ? messages.map(message => <article key={message.id} className={`chat-bubble ${message.sender === 'SYSTEM' ? 'chat-system' : message.sender === 'OWNER' ? 'incoming' : 'outgoing'}`}> {message.sender === 'SYSTEM' && <strong>Atualização da agenda</strong>}<p>{message.body}</p><time>{message.pending ? 'Enviando…' : new Date(message.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</time></article>) : <div className="chat-empty"><MessageCircle size={27}/><strong>Nenhuma mensagem por enquanto</strong><span>Quando precisar, fale com o estabelecimento por aqui.</span></div>}<div ref={endRef}/></div>
        {request && <ChatBookings key={request.id} request={request} bookings={bookings} dismiss={() => setDraft(null)} updated={result => { if (result.message) lastReceipt.current = result.message.id; appendReceipt(result.message); if (draft && result.message) setDraft(null); updated?.(result.booking); }} loading={loading} error={error}/>}
        {!draft && bookings.some(booking => booking.status !== 'CANCELLED' && (!booking.professional_id || booking.professional_id === '00000000-0000-0000-0000-000000000000') && new Date(`${booking.date}T${booking.time.slice(0,5)}:00-03:00`).getTime() > Date.now()) && <div className="chat-decision-actions"><Button type="button" onClick={startReschedule}>Escolher novo horário</Button></div>}
        <form className="admin-chat-compose" onSubmit={submit}><textarea aria-label="Sua mensagem" placeholder="Digite uma mensagem" value={body} onChange={event => edit(event.target.value)} maxLength={2000} required rows={2} disabled={busy}/><Button className="button" type="submit" aria-label="Enviar mensagem" title={busy ? 'Enviando mensagem' : 'Enviar mensagem'} disabled={busy || !body.trim()}><Send size={19}/></Button></form>{status && <p role="status">{status}</p>}
    </section>;
}
