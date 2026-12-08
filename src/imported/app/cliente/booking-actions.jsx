import { Button } from '@/components/ui/button';
import { apiFetch as fetch } from '@/imported/api-client';
import { useEffect, useRef, useState } from 'react';
import { useConfirmAction } from '@/imported/app/confirm-action';
import { dayInSalon } from '@/imported/lib/booking';

export default function BookingActions({ id, bookingDate, bookingTime, paymentStatus = '', sub = '', onUpdated, approval = false, initialOpen = false, cancellationOnly = false }) {
    const [open, setOpen] = useState(initialOpen), [date, setDate] = useState(''), [time, setTime] = useState('');
    const [times, setTimes] = useState([]), [message, setMessage] = useState(''), [busy, setBusy] = useState(false);
    const [loading, setLoading] = useState(false), [availabilityError, setAvailabilityError] = useState('');
    const [chatRequired, setChatRequired] = useState(false), [chatAction, setChatAction] = useState('cancel');
    const running = useRef(false), attempt = useRef(null), { confirm, dialog } = useConfirmAction();
    useEffect(() => {
        if (!open || !date) return;
        let active = true;
        setLoading(true); setAvailabilityError('');
        const path = sub ? '/api/admin/chat/bookings' : '/api/cliente/bookings/availability';
        const params = new URLSearchParams({ id, date, ...(sub ? { sub } : {}) });
        void fetch(`${path}?${params}`, { cache: 'no-store' })
            .then(async response => {
                const data = await response.json();
                if (!response.ok || !Array.isArray(data.times)) throw Error(data.error || 'Não foi possível carregar os horários. Escolha a data de novo.');
                if (active) setTimes(data.times.filter(slot => date !== bookingDate || slot !== bookingTime.slice(0,5)));
            }).catch(error => { if (active) setAvailabilityError(error.message); })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, [date, id, open, sub, bookingDate, bookingTime]);
    async function act(action) {
        if (running.current || (action === 'reschedule' && (loading || !date || !times.includes(time)))) return;
        running.current = true;
        setBusy(true); setMessage(''); setChatRequired(false);
        try {
            const cancelling = action === 'cancel';
            const confirmed = await confirm(cancelling ? {
                title: 'Cancelar agendamento?',
                description: sub && paymentStatus === 'PAID' ? 'O horário será liberado. Combine o reembolso diretamente com o cliente.' : 'O horário será liberado para outro cliente. Deseja continuar?',
                confirmLabel: 'Cancelar agendamento', danger: true,
            } : {
                title: approval ? 'Enviar pedido ao profissional?' : 'Confirmar novo horário?',
                description: `De ${bookingDate.split('-').reverse().join('/')} às ${bookingTime} para ${date.split('-').reverse().join('/')} às ${time}.${approval ? ' O horário original fica reservado até a aprovação.' : ''}`,
                confirmLabel: approval ? 'Enviar pedido' : 'Confirmar remarcação',
            });
            if (!confirmed) return;
            const endpoint = sub ? '/api/admin/chat/bookings' : onUpdated ? '/api/chat/bookings' : '/api/cliente/bookings';
            const signature = JSON.stringify([id, action, date, time, bookingDate, bookingTime]);
            if (attempt.current?.signature !== signature) attempt.current = { signature, key: crypto.randomUUID() };
            const r = await fetch(endpoint, { method: 'PATCH', headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ id, action, date, time, expected_date: bookingDate, expected_time: bookingTime.slice(0,5), ...(onUpdated ? { receipt_key: attempt.current.key } : {}), ...(sub ? { sub } : {}) }) });
            const d = await r.json();
            if (!r.ok) {
                if (d.code === 'TIME_LIMIT_REACHED' || d.code === 'CONTACT_TO_CANCEL') { setChatRequired(true); setChatAction(action); }
                throw Error(d.error || 'Falha ao atualizar.');
            }
            if (onUpdated) {
                if (!d.booking?.id) throw Error('Não consegui confirmar a alteração. Confira seus agendamentos antes de tentar novamente.');
                setOpen(false); onUpdated(d, action);
            }
            else if (d.pending) { setOpen(false); setMessage('Pedido enviado. O horário original será mantido até o profissional aprovar. Acompanhe pelo chat.'); }
            else window.location.reload();
        } catch (error) {
            setMessage(error instanceof Error && !/failed to fetch|networkerror|load failed/i.test(error.message) ? error.message : 'Não consegui confirmar a alteração. Confira a agenda antes de tentar novamente.');
        } finally {
            running.current = false;
            setBusy(false);
        }
    }
    return <>{dialog}<div className="booking-actions">
        {!initialOpen && !cancellationOnly && <Button disabled={busy} type="button" onClick={() => setOpen(!open)}>{open ? 'Fechar remarcação' : 'Reagendar'}</Button>}
        {!initialOpen && <Button disabled={busy} type="button" onClick={() => void act('cancel')}>Cancelar agendamento</Button>}
        {open && !cancellationOnly && <div className="stack">
            <label>Nova data<input type="date" min={dayInSalon()} disabled={busy} value={date} onChange={event => { setTimes([]); setTime(''); setAvailabilityError(''); setDate(event.target.value); }}/></label>
            <label>Horários disponíveis<select disabled={busy || loading || !times.length} value={time} onChange={event => setTime(event.target.value)}>
                <option value="">{!date ? 'Escolha a data' : loading ? 'Carregando horários…' : times.length ? 'Selecione o horário' : 'Nenhum horário disponível'}</option>
                {times.map(value => <option key={value} value={value}>{value}</option>)}
            </select></label>
            {availabilityError && <p role="alert">{availabilityError}</p>}
            <Button disabled={!date || !time || busy || loading || !times.includes(time)} type="button" onClick={() => void act('reschedule')}>{approval ? 'Revisar pedido' : 'Confirmar remarcação'}</Button>
        </div>}
        {message && <div className="booking-action-message" role="alert"><p>{message}</p>{chatRequired && !onUpdated && <a className="button outline" href="#chat">{`${chatAction === 'cancel' ? 'Solicitar cancelamento' : 'Solicitar alteração'} no chat · ${bookingDate.split('-').reverse().join('/')} às ${bookingTime}`}</a>}</div>}
    </div></>;
}
