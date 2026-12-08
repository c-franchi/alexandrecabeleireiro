import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useConfirmAction } from '@/imported/app/confirm-action';
import { apiFetch } from '@/imported/api-client';

export default function RescheduleDecision({ message, sub, completed }) {
    const [busy, setBusy] = useState(false), [error, setError] = useState('');
    const running = useRef(false), { confirm, dialog } = useConfirmAction();
    if (!['PENDING','PROCESSING'].includes(message.reschedule?.status)) return null;
    async function decide(action) {
        if (running.current) return;
        running.current = true;
        setBusy(true); setError('');
        const approve=action==='approve';
        try {
            if (!await confirm({
                title: approve ? 'Aprovar reagendamento?' : 'Recusar reagendamento?',
                description: approve ? `Reservar ${message.reschedule.date.split('-').reverse().join('/')} às ${message.reschedule.time} e liberar o horário anterior?` : 'O horário original será mantido.',
                confirmLabel: approve ? 'Aprovar' : 'Recusar',
            })) return;
            const response=await apiFetch('/api/admin/chat/reschedules',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({id:message.id,revision:message.reschedule.revision,sub,action})});
            const result=await response.json();
            if (!response.ok) throw Error(result.error||'Não foi possível concluir. Confira o pedido antes de repetir.');
            if (result.requestStatusSaved===false) setError('Agenda atualizada. O estado do pedido ainda está sendo confirmado.');
            completed(result);
        } catch (failure) {
            setError(failure instanceof Error ? failure.message : 'Não foi possível concluir.');
        } finally { running.current=false; setBusy(false); }
    }
    return <>{dialog}<div className="chat-decision-actions">
        <Button type="button" disabled={busy} onClick={() => void decide('approve')}>Aprovar reagendamento</Button>
        <Button type="button" disabled={busy} onClick={() => void decide('decline')}>Recusar</Button>
        {busy && <p role="status">Validando o horário…</p>}
        {error && <p role="alert">{error}</p>}
    </div></>;
}
