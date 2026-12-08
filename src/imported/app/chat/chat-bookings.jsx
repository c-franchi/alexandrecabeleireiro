import { useState } from 'react';
import BookingActions from '@/imported/app/cliente/booking-actions';
import { bookingsForRequest } from '@/imported/lib/chat-booking';

const format = booking => `${booking.date.split('-').reverse().join('/')} às ${booking.time.slice(0,5)}`;
export default function ChatBookings({ request, bookings, sub = '', updated, loading = false, error = '' }) {
    const [choice, setChoice] = useState(''), [lastChange, setLastChange] = useState('');
    if (!request) return null;
    const available = bookingsForRequest(bookings, request);
    const chosen = available.find(booking => booking.id === choice) || (available.length === 1 ? available[0] : null);
    return <section className="chat-booking-request" aria-label="Alterar agendamento pelo chat">
        <strong>Precisa alterar um agendamento?</strong>
        <p className="muted">{sub ? 'O cliente pediu uma alteração. Confira qual horário ele quer alterar.' : 'Você pode cancelar ou reagendar por aqui. Nada é alterado sem confirmação.'}</p>
        {lastChange && <p role="status">{lastChange}</p>}
        {lastChange ? null : error ? <p role="alert">{error}</p> : loading ? <p role="status">Carregando agendamentos…</p> : !available.length ? <p className="muted">Nenhum agendamento futuro para este pedido.</p> : <>
            {available.length > 1 && <label>Qual agendamento?<select value={chosen?.id || ''} onChange={event => setChoice(event.target.value)}>
                <option value="">Selecione o agendamento</option>
                {available.map(booking => <option key={booking.id} value={booking.id}>{booking.service_name || 'Atendimento'} · {format(booking)}</option>)}
            </select></label>}
            {chosen && <><p><strong>{chosen.service_name || 'Atendimento'}</strong> · {format(chosen)}</p>
                <BookingActions key={chosen.id + chosen.date + chosen.time} id={chosen.id}
                    bookingDate={chosen.date} bookingTime={chosen.time.slice(0,5)} paymentStatus={chosen.payment_status} sub={sub}
                    onUpdated={(result, action) => {
                        if (!result.receiptStored) setLastChange(action === 'cancel'
                            ? 'Agendamento cancelado. Não foi possível registrar a confirmação no chat.'
                            : `Agendamento reagendado para ${format(result.booking)}. Não foi possível registrar a confirmação no chat.`);
                        updated?.(result);
                    }}/>
            </>}
        </>}
    </section>;
}
