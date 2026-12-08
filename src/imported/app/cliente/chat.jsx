import { Button } from '@/components/ui/button';
import { useEffect, useRef } from 'react';
import { MessageCircle, Send } from 'lucide-react';
import { activeBookingRequest } from '@/imported/lib/chat-booking';
import { useChat } from '@/imported/app/chat/use-chat';
import ChatBookings from '@/imported/app/chat/chat-bookings';

/** @param {{bookings?: Array<{ id: string, date: string, time: string, status: string, service_name?: string, created_at?: string, payment_status?: string }>, updated?: (booking: { id: string, status: string, date: string, time: string }) => void, refresh?: () => void, loading?: boolean, error?: string}} props */
export default function ClientChat({ bookings = [], updated, refresh, loading = false, error = '' }) {
    const { messages, body, edit, status, busy, send, endRef, appendReceipt } = useChat({ path: '/api/chat', sender: 'CLIENT' });
    const request = activeBookingRequest(messages), lastReceipt = useRef(null);
    const receiptId = messages.findLast(message => message.sender === 'SYSTEM')?.id;
    useEffect(() => {
        if (!receiptId || receiptId === lastReceipt.current) return;
        lastReceipt.current = receiptId;
        refresh?.();
    }, [receiptId, refresh]);
    return <section id="chat" className="form-panel client-chat-panel"><header className="chat-conversation-head"><span className="chat-avatar"><MessageCircle size={20}/></span><div><h2>Converse com o profissional</h2><small>Envie uma mensagem sobre seu atendimento</small></div></header>
        <div className="chat-messages whatsapp-chat" aria-live="polite">{messages.length ? messages.map(message => <article key={message.id} className={`chat-bubble ${message.sender === 'SYSTEM' ? 'chat-system' : message.sender === 'OWNER' ? 'incoming' : 'outgoing'}`}> {message.sender === 'SYSTEM' && <strong>Atualização da agenda</strong>}<p>{message.body}</p><time>{message.pending ? 'Enviando…' : new Date(message.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</time></article>) : <div className="chat-empty"><MessageCircle size={27}/><strong>Nenhuma mensagem por enquanto</strong><span>Quando precisar, fale com o estabelecimento por aqui.</span></div>}<div ref={endRef}/></div>
        {request && <ChatBookings key={request.id} request={request} bookings={bookings} updated={result => { if (result.message) lastReceipt.current = result.message.id; appendReceipt(result.message); updated?.(result.booking); }} loading={loading} error={error}/>}
        <form className="admin-chat-compose" onSubmit={send}><textarea aria-label="Sua mensagem" placeholder="Digite uma mensagem" value={body} onChange={event => edit(event.target.value)} maxLength={2000} required rows={2} disabled={busy}/><Button className="button" type="submit" aria-label="Enviar mensagem" title={busy ? 'Enviando mensagem' : 'Enviar mensagem'} disabled={busy || !body.trim()}><Send size={19}/></Button></form>{status && <p role="status">{status}</p>}
    </section>;
}
