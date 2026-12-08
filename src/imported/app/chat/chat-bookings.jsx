import { useState } from 'react';
import BookingActions from '@/imported/app/cliente/booking-actions';
import { bookingsForRequest } from '@/imported/lib/chat-booking';

const format = booking => `${booking.date.split('-').reverse().join('/')} às ${booking.time.slice(0,5)}`;
export default function ChatBookings({ request, bookings, sub = '', updated, dismiss, loading = false, error = '' }) {
    const [choice, setChoice] = useState(''), [lastChange, setLastChange] = useState('');
    if (!request) return null;
    const proposing = Boolean(request.draft);
    const available = bookingsForRequest(bookings, request).filter(booking => !proposing || !booking.professional_id || booking.professional_id === '00000000-0000-0000-0000-000000000000');
    const chosen = available.find(booking => booking.id === choice) || (available.length === 1 ? available[0] : null);
    return <section className="chat-booking-request" aria-label="Alterar agendamento pelo chat">
        <strong>{proposing ? 'Escolha o novo horário' : 'Cancelar agendamento pelo chat'}</strong>
        <p className="muted">{proposing ? 'A conversa só recebe o pedido ao enviar a data e a hora. O agendamento atual fica reservado até o profissional aprovar.' : sub ? 'O cliente pediu um cancelamento. Confira o horário antes de confirmar.' : 'Escolha qual horário cancelar e confirme. O horário será liberado sem esperar o profissional.'}</p>
        {lastChange && <p role="status">{lastChange}</p>}
        {lastChange ? null : error ? <p role="alert">{error}</p> : loading ? <p role="status">Carregando agendamentos…</p> : !available.length ? <p className="muted">Nenhum agendamento futuro para este pedido.</p> : <>
            {available.length > 1 && <label>Qual agendamento?<select value={chosen?.id || ''} onChange={event => setChoice(event.target.value)}>
                <option value="">Selecione o agendamento</option>
                {available.map(booking => <option key={booking.id} value={booking.id}>{booking.service_name || 'Atendimento'} · {format(booking)}</option>)}
            </select></label>}
            {chosen && <><p><strong>{chosen.service_name || 'Atendimento'}</strong> · {format(chosen)}</p>
                <BookingActions key={chosen.id + chosen.date + chosen.time} id={chosen.id}
                    bookingDate={chosen.date} bookingTime={chosen.time.slice(0,5)} paymentStatus={chosen.payment_status} sub={sub} approval={proposing} initialOpen={proposing} cancellationOnly={!proposing}
                    onUpdated={(result, action) => {
                        if (!result.pending && !result.receiptStored) setLastChange(action === 'cancel'
                            ? 'Agendamento cancelado. Não foi possível registrar a confirmação no chat.'
                            : `Agendamento reagendado para ${format(result.booking)}. Não foi possível registrar a confirmação no chat.`);
                        updated?.(result);
                    }}/>
            </>}
        </>}
        {proposing && <button className="button outline" type="button" onClick={dismiss}>Voltar para a conversa</button>}
    </section>;
}
