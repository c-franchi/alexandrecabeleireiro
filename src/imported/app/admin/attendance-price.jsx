import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { apiFetch as fetch } from '@/imported/api-client';
import { parseAttendanceMoney, maxAttendanceCents, reservedAttendancePrice } from '@/imported/lib/attendance-pricing';
import { servicePriceLabel } from '@/imported/lib/booking';
import { useApiBase } from './api-base';
import { useSite } from '@/imported/app/site-context';
import AttendanceExtraItems, {draftItems,validateDraft} from './attendance-extra-items';
import {attendanceQuantityLabel} from '@/imported/lib/attendance-extras';

const money = cents => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const inputMoney = cents => (cents / 100).toFixed(2).replace('.', ',');

export function AttendancePriceSummary({ booking }) {
    const saved = booking.attendance_pricing;
    if (!saved) return <span>Valor da reserva: {servicePriceLabel(booking)}</span>;
    return <span>Na reserva: {servicePriceLabel({ price_cents: saved.reserved_cents, price_variable: saved.reserved_variable })} · Valor final: <strong>{money(booking.price_cents)}</strong>{saved.extra_cents>0&&<> · Extras: {money(saved.extra_cents)}{saved.extra_note?` (${saved.extra_note})`:''}</>}{saved.items?.length>0&&<> · {saved.items.map(item=>item.kind==='service'?`${item.label} (${money(item.cents)})`:`${item.label} · ${attendanceQuantityLabel(item)}`).join('; ')}</>}</span>;
}

export default function AttendancePrice({ booking, updated }) {
    const apiBase = useApiBase(), {modules}=useSite();
    const saved = booking.attendance_pricing;
    const enabled = Object.hasOwn(booking, 'attendance_pricing');
    const reserved = reservedAttendancePrice(booking);
    const [service, setService] = useState(saved?.service_cents > 0 ? inputMoney(saved.service_cents) : '');
    const [addingExtra, setAddingExtra] = useState(Boolean(saved?.extra_cents));
    const [extra, setExtra] = useState(saved?.extra_cents ? inputMoney(saved.extra_cents) : '');
    const [note, setNote] = useState(saved?.extra_note || '');
    const [busy, setBusy] = useState(false), [error, setError] = useState('');
    const sending = useRef(false), attempt=useRef(null);
    const canItemize=apiBase==='/api/admin'&&modules.includes('estoque')&&enabled;
    const [opened,setOpened]=useState(false),[catalog,setCatalog]=useState(null),[catalogError,setCatalogError]=useState(''),[catalogRevision,setCatalogRevision]=useState(0);
    const [lines,setLines]=useState(()=>draftItems(saved));
    useEffect(()=>{
        if(!opened||!canItemize)return;
        let active=true;
        void fetch('/api/admin/bookings/extras',{cache:'no-store'}).then(async response=>{
            const data=await response.json();
            if(!response.ok)throw Error(data.error||'Não foi possível consultar o estoque.');
            if(active){setCatalog({products:data.products||[],supplies:data.supplies||[]});setCatalogError('');}
        }).catch(error=>{if(active)setCatalogError(error.message);});
        return ()=>{active=false;};
    },[opened,canItemize,catalogRevision]);
    if (booking.payment_method !== 'IN_PERSON' || booking.payment_status === 'PAID' || booking.status === 'CANCELLED' || booking.completion_id) return null;
    if (!enabled && !booking.price_variable) return null;
    const amount = reserved.variable ? parseAttendanceMoney(service) : reserved.cents;
    const structured=canItemize&&(Boolean(catalog)||Array.isArray(saved?.items));
    const selection=catalog?validateDraft(lines,catalog,saved):null;
    const extraAmount=structured?(selection?.cents??null):addingExtra?parseAttendanceMoney(extra):0;
    const total = amount !== null && extraAmount !== null ? amount + extraAmount : null;
    const estimate = !enabled || (booking.price_variable && !saved);
    async function save(event) {
        event.preventDefault();
        if (sending.current) return;
        if(structured&&(!selection||selection.error)){setError(selection?.error||'Aguarde o carregamento do estoque.');return;}
        if (!amount || total === null || total > maxAttendanceCents || (!structured&&addingExtra && (!extraAmount || !note.trim()))) {
            setError('Confira os valores e descreva o extra, se houver.');
            return;
        }
        sending.current = true;
        setBusy(true);
        setError('');
        try {
            const signature=JSON.stringify({items:selection?.items,amount,version:saved?.version??null});
            if(structured&&attempt.current?.signature!==signature)attempt.current={signature,version:crypto.randomUUID()};
            const payload = structured?{action:'attendance-items',service_cents:amount,items:selection.items,version:saved?.version??null,next_version:attempt.current.version}:enabled ? { action: 'attendance-value', service_cents: amount, extra_cents: extraAmount, extra_note: addingExtra ? note : '', version: saved?.version ?? null } : { action: 'quote', price_cents: amount };
            const response = await fetch(`${apiBase}/bookings`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: booking.id, ...payload }) });
            const result = await response.json();
            if (!response.ok) { if(structured)setCatalogRevision(value=>value+1); throw new Error(result.error || 'Não foi possível salvar o valor.'); }
            await updated();
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Não foi possível salvar o valor.');
        } finally {
            sending.current = false;
            setBusy(false);
        }
    }
    return <details className="booking-price-editor" onToggle={event=>{if(event.currentTarget.open)setOpened(true);}}> <summary>{estimate ? 'Definir valor combinado' : saved ? 'Editar valor final' : 'Registrar valor final ou extra'}</summary>
        <form className="stack" onSubmit={save}>
            <p className="muted">Confirme o valor com o cliente. Salvar não cobra nem confirma pagamento.{enabled && ' Não repita aqui um produto já vendido separadamente na Loja.'}</p>
            {reserved.variable ? <>{reserved.cents > 0 && <p>Preço inicial: <strong>{money(reserved.cents)}</strong></p>}<label>Valor combinado (R$)<input required inputMode="decimal" value={service} onChange={e => setService(e.target.value)}/></label></> : <p>Valor do serviço na reserva: <strong>{money(reserved.cents)}</strong></p>}
            {canItemize&&opened&&!catalog&&!catalogError&&<p role="status">Consultando estoque…</p>}
            {catalogError&&<p role="status">{catalogError}{!structured&&' O registro simples não dá baixa de estoque.'} <Button type="button" variant="outline" onClick={()=>setCatalogRevision(value=>value+1)}>Atualizar estoque</Button></p>}
            {structured&&catalog&&<AttendanceExtraItems lines={lines} setLines={setLines} catalog={catalog} saved={saved} busy={busy}/>}
            {enabled && !structured && (!canItemize||catalogError) && <>
                <label className="admin-checkbox"><input type="checkbox" checked={addingExtra} onChange={e => setAddingExtra(e.target.checked)}/> Adicionar extra</label>
                {addingExtra && <><label>Extras (R$)<input required inputMode="decimal" value={extra} onChange={e => setExtra(e.target.value)}/></label><label>Descrição do extra<input required maxLength={120} value={note} onChange={e => setNote(e.target.value)} placeholder="Ex.: serviço adicional"/></label></>}
            </>}
            {total !== null && <p>Total do atendimento: <strong>{money(total)}</strong></p>}
            <Button type="submit" disabled={busy||(canItemize&&!catalog&&!catalogError)||(structured&&!catalog)}>{busy ? 'Salvando…' : 'Salvar valor'}</Button>{error && <p role="alert" className="error">{error}</p>}
        </form>
    </details>;
}
