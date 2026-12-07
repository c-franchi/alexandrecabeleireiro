import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { apiFetch as fetch } from '@/imported/api-client';
import { parseAttendanceMoney, maxAttendanceCents } from '@/imported/lib/attendance-pricing';
import { servicePriceLabel } from '@/imported/lib/booking';
import { useApiBase } from './api-base';

const money = cents => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const inputMoney = cents => (cents / 100).toFixed(2).replace('.', ',');

export function AttendancePriceSummary({ booking }) {
    const saved = booking.attendance_pricing;
    if (!saved) return <span>Valor da reserva: {servicePriceLabel(booking)}</span>;
    return <span>Na reserva: {servicePriceLabel({ price_cents: saved.reserved_cents, price_variable: saved.reserved_variable })} · Valor final: <strong>{money(booking.price_cents)}</strong>{saved.extra_cents > 0 && <> · Extra: {money(saved.extra_cents)} ({saved.extra_note})</>}</span>;
}

export default function AttendancePrice({ booking, updated }) {
    const apiBase = useApiBase();
    const saved = booking.attendance_pricing;
    const enabled = Object.hasOwn(booking, 'attendance_pricing');
    const [service, setService] = useState((saved?.service_cents ?? booking.price_cents) > 0 ? inputMoney(saved?.service_cents ?? booking.price_cents) : '');
    const [extra, setExtra] = useState(saved?.extra_cents ? inputMoney(saved.extra_cents) : '');
    const [note, setNote] = useState(saved?.extra_note || '');
    const [busy, setBusy] = useState(false), [error, setError] = useState('');
    const sending = useRef(false);
    if (booking.payment_method !== 'IN_PERSON' || booking.payment_status === 'PAID' || booking.status === 'CANCELLED' || booking.completion_id) return null;
    if (!enabled && !booking.price_variable) return null;
    const amount = parseAttendanceMoney(service);
    const extraAmount = extra.trim() ? parseAttendanceMoney(extra) : 0;
    const total = amount !== null && extraAmount !== null ? amount + extraAmount : null;
    const estimate = !enabled || (booking.price_variable && !saved);
    async function save(event) {
        event.preventDefault();
        if (sending.current) return;
        if (!amount || total === null || total > maxAttendanceCents || (extraAmount > 0 && !note.trim())) {
            setError('Confira os valores e descreva o extra, se houver.');
            return;
        }
        sending.current = true;
        setBusy(true);
        setError('');
        try {
            const payload = enabled ? { action: 'attendance-value', service_cents: amount, extra_cents: extraAmount, extra_note: note, version: saved?.version ?? null } : { action: 'quote', price_cents: amount };
            const response = await fetch(`${apiBase}/bookings`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: booking.id, ...payload }) });
            const result = await response.json();
            if (!response.ok) throw new Error(result.error || 'Não foi possível salvar o valor.');
            await updated();
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Não foi possível salvar o valor.');
        } finally {
            sending.current = false;
            setBusy(false);
        }
    }
    return <details className="booking-price-editor"><summary>{estimate ? 'Definir valor combinado' : saved ? 'Editar valor final' : 'Registrar valor final ou extra'}</summary>
        <form className="stack" onSubmit={save}>
            <p className="muted">Confirme o valor com o cliente. Salvar não cobra nem confirma pagamento.{enabled && ' Para controlar estoque ou uma venda já paga, use a Loja e não repita o valor aqui.'}</p>
            <label>{enabled ? 'Valor do serviço (R$)' : 'Valor combinado (R$)'}<input required inputMode="decimal" value={service} onChange={e => setService(e.target.value)} placeholder="Ex.: 45,00"/></label>
            {enabled && <><label>Extras (R$)<input inputMode="decimal" value={extra} onChange={e => setExtra(e.target.value)} placeholder="Ex.: 20,00"/></label>{extraAmount > 0 && <label>Descrição do extra<input required maxLength={120} value={note} onChange={e => setNote(e.target.value)} placeholder="Ex.: produto ou serviço adicional"/></label>}</>}
            {total !== null && <p>Total do atendimento: <strong>{money(total)}</strong></p>}
            <Button type="submit" disabled={busy}>{busy ? 'Salvando…' : 'Salvar valor'}</Button>{error && <p role="alert" className="error">{error}</p>}
        </form>
    </details>;
}
