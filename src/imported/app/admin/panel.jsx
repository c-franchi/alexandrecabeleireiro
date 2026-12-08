import { Button } from '@/components/ui/button';
import { apiFetch as fetch } from '@/imported/api-client';
'use client';
import LicensePanel from './license-panel';
import SetupPanel from './setup-panel';
import BrandPanel from './brand-panel';
import { useSite } from '@/imported/app/site-context';
import { useEffect, useRef, useState } from 'react';
import PortfolioPanel from './portfolio-panel';
import AdminChat from './chat-panel';
import RulesPanel from './rules-panel';
import FinancePanel from './finance-panel';
import ServiceEditor from './service-editor';
import { iconChoices } from '@/imported/lib/service-icons';
import ServiceThumbnail from '@/imported/app/service-thumbnail';
import Profile from '@/imported/app/cliente/profile';
import BarberProfilePanel from './barber-profile';
import { parseAttendanceMoney } from '@/imported/lib/attendance-pricing';
import { AttendancePriceSummary } from './attendance-price';
import BookingCalendar from './booking-calendar';
import ProfessionalsPanel from './professionals-panel';
import ManualBooking from './manual-booking';
import { defaultClosedInterval, durationLabel, servicePriceLabel } from '@/imported/lib/booking';
import { useConfirmAction } from '@/imported/app/confirm-action';
import StorePanel from './store-panel';
import InventoryPanel from './inventory-panel';
import SuppliesPanel from './supplies-panel';
import { DeleteCancelledBooking } from './booking-controls';
const days = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const money = (cents) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const groupBlockedPeriods = (items) => { const sorted = [...items].sort((a, b) => a.slot.localeCompare(b.slot)); const groups = []; for (const item of sorted) {
    const last = groups.at(-1);
    const minute = Number(item.slot.slice(0, 2)) * 60 + Number(item.slot.slice(3));
    const endMinute = last ? Number(last.end.slice(0, 2)) * 60 + Number(last.end.slice(3)) : 0;
    if (last && minute === endMinute) {
        last.end = `${String(Math.floor((minute + 15) / 60)).padStart(2, '0')}:${String((minute + 15) % 60).padStart(2, '0')}`;
        last.slots.push(item.slot);
    }
    else
        groups.push({ start: item.slot, end: `${String(Math.floor((minute + 15) / 60)).padStart(2, '0')}:${String((minute + 15) % 60).padStart(2, '0')}`, slots: [item.slot] });
} return groups; };
export default function AdminPanel({ section, administrators = [], isPlatformAdmin = false }) {
    const { modules } = useSite();
    const { confirm, dialog } = useConfirmAction();
    const [services, setServices] = useState([]), [bookings, setBookings] = useState([]), [schedule, setSchedule] = useState({}), [closedInterval, setClosedInterval] = useState(defaultClosedInterval), [name, setName] = useState(''), [duration, setDuration] = useState(''), [price, setPrice] = useState(''), [priceVariable, setPriceVariable] = useState(false), [description, setDescription] = useState(''), [allowInPerson, setAllowInPerson] = useState(true), [icon, setIcon] = useState('scissors'), [message, setMessage] = useState('');
    const [calendarRevision, setCalendarRevision] = useState(0);
    const [ready,setReady]=useState(false);
    const scheduleDirty=useRef(false);
    function editSchedule(index,range){scheduleDirty.current=true;setSchedule(current=>({...current,[index]:range}));}
    const [blockDate, setBlockDate] = useState(''), [editingSlots, setEditingSlots] = useState(null), [blockStart, setBlockStart] = useState('09:00'), [blockEnd, setBlockEnd] = useState('10:00'), [blocked, setBlocked] = useState([]), [pix, setPix] = useState({ key: '', name: '', city: '' });
    async function refresh() { try {
        const [s, b, h] = await Promise.all(['/api/admin/services', '/api/admin/bookings', '/api/admin/settings'].map(p => fetch(p, { cache: 'no-store' }).then(r => r.json())));
        if (Array.isArray(s))
            setServices(s);
        if (Array.isArray(b))
            setBookings(b);
        if (h && typeof h === 'object' && !('error' in h))
            if(!scheduleDirty.current)setSchedule(h);
        setCalendarRevision(value => value + 1);setReady(true);
    }
    catch {
        setMessage('Falha ao carregar o painel.');
    } }
    useEffect(() => { void refresh(); fetch('/api/admin/pix').then(r => r.json()).then(data => { if (data.key !== undefined && data.name !== undefined && data.city !== undefined)
        setPix({ key: data.key, name: data.name, city: data.city }); }).catch(() => { }); fetch('/api/admin/closed-interval', { cache: 'no-store' }).then(r => r.json()).then(value => { if (value && typeof value.enabled === 'boolean')
        setClosedInterval(value); }).catch(() => { }); if (section === 'agenda') {
        const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
        setBlockDate(today);
        void refreshBlocks(today);
    } }, []);
    async function addService(event) { event.preventDefault(); const cents = priceVariable && !price.trim() ? 0 : parseAttendanceMoney(price); const minutes = Number(duration); if ((cents === null) || !Number.isInteger(minutes) || minutes < 15 || minutes > 480 || minutes % 15 !== 0) {
        setMessage('Informe duração em blocos de 15 minutos e preço em reais, por exemplo 35,00.');
        return;
    } const response = await fetch('/api/admin/services', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, icon, description, duration_min: minutes, price_cents: cents, price_variable: priceVariable, allow_in_person_payment: priceVariable ? true : allowInPerson }) }); const data = await response.json(); if (!response.ok) {
        setMessage(data.error || 'Falha ao salvar.');
        return;
    } setName(''); setDescription(''); setDuration(''); setPrice(''); setPriceVariable(false); setAllowInPerson(true); setIcon('scissors'); setMessage('Serviço salvo.'); void refresh(); }
    async function toggleService(item) { const response = await fetch(`/api/admin/services/${item.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ active: !item.active }) }); const data = await response.json(); setMessage(response.ok ? 'Serviço atualizado.' : data.error || 'Falha ao atualizar.'); void refresh(); }
    async function saveSchedule() { const response = await fetch('/api/admin/settings', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(schedule) }); const data = await response.json(); setMessage(response.ok ? 'Horários salvos.' : data.error || 'Falha ao salvar.'); }
    async function saveClosedInterval() { const response = await fetch('/api/admin/closed-interval', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(closedInterval) }); const data = await response.json(); setMessage(response.ok ? 'Intervalo de fechamento salvo.' : data.error || 'Falha ao salvar.'); }
    async function refreshBlocks(date) { if (!date) {
        setBlocked([]);
        return;
    } setBlocked([]); const response = await fetch(`/api/admin/blocks?date=${encodeURIComponent(date)}`); const data = await response.json(); if (Array.isArray(data))
        setBlocked(data); }
    async function addBlock(event) { event.preventDefault(); const response = await fetch('/api/admin/blocks', { method: editingSlots ? 'PUT' : 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ date: blockDate, start: blockStart, end: blockEnd, ...(editingSlots ? { oldSlots: editingSlots } : {}) }) }); const data = await response.json(); setMessage(response.ok ? (editingSlots ? 'Bloqueio atualizado.' : 'Bloqueio salvo. Reservas existentes permanecem válidas.') : data.error || 'Falha ao bloquear.'); if (response.ok) {
        setEditingSlots(null);
        setBlockStart('09:00');
        setBlockEnd('10:00');
    } void refreshBlocks(blockDate); }
    async function removeBlock(slots) { const response = await fetch('/api/admin/blocks', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ date: blockDate, slots }) }); if (response.ok) {
        setEditingSlots(null);
        void refreshBlocks(blockDate);
    } }
    async function savePix(event) { event.preventDefault(); const response = await fetch('/api/admin/pix', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(pix) }); const data = await response.json(); setMessage(response.ok ? 'Dados Pix salvos.' : data.error || 'Falha ao salvar.'); }
    async function reviewPayment(id, status) { const response = await fetch('/api/admin/payments', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, status }) }); const data = await response.json(); setMessage(response.ok ? 'Pagamento atualizado.' : data.error || 'Não foi possível atualizar.'); void refresh(); }
    async function bookingAction(id, action) {
        const target = bookings.find(b => b.id === id);
        if (action === 'cancel') {
            const confirmed = await confirm({ title: 'Cancelar agendamento?', description: target?.payment_status === 'PAID' ? 'Este agendamento está pago. O cancelamento libera o horário. Combine o reembolso diretamente com o cliente.' : 'A reserva será cancelada e o horário ficará disponível para outro cliente.', confirmLabel: 'Cancelar agendamento', danger: true });
            if (!confirmed) return;
        }
        if (action === 'paid') {
            if (!target) return;
            const confirmed = await confirm({ title: 'Confirmar recebimento?', description: `Registre apenas se já recebeu ${money(target.price_cents)}. Esta ação não cobra o cliente.`, confirmLabel: 'Confirmar recebimento' });
            if (!confirmed) return;
        }
        const response = await fetch('/api/admin/bookings', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, action, ...(action === 'paid' ? { expected_cents: target.price_cents, version: target.attendance_pricing?.version ?? null } : {}) }) });
        const data = await response.json();
        setMessage(response.ok ? action === 'paid' ? 'Recebimento registrado.' : 'Reserva atualizada.' : data.error || 'Falha ao atualizar.');
        void refresh();
    }
    const upcoming = bookings.filter(b => b.status !== 'CANCELLED' && b.date >= new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()));
    if(!ready)return <p role="status">Carregando painel…</p>;
    return <div className="admin-grid">{dialog}
 {section === 'inicio' && <SetupPanel />}
 {section === 'assinatura' && <LicensePanel />}
 {section === 'identidade' && <BrandPanel />}
 {section === 'agendar' && <ManualBooking />}
 {section === 'dashboard' && <><div className="admin-summary"><a href="/admin/agenda"><strong>{upcoming.length}</strong><span>Próximos atendimentos</span></a><a href="/admin/servicos"><strong>{services.filter(s => s.active).length}</strong><span>Serviços ativos</span></a>{modules.includes('financeiro') && <a href="/admin/financeiro"><strong>{bookings.filter(b => b.payment_status === 'REVIEW').length}</strong><span>Comprovantes para analisar</span></a>}</div><section className="form-panel full"><h2>Próximos horários</h2>{upcoming.length ? <div className="booking-list">{upcoming.sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time)).slice(0, 10).map(b => <div key={b.id}><strong>{b.date.split('-').reverse().join('/')} às {b.time}</strong><span>{b.service_name} · {b.name}</span></div>)}</div> : <p className="muted">Nenhum atendimento futuro cadastrado.</p>}</section></>}
 {section === 'servicos' && <section className="form-panel full"><h2>Serviços</h2><form className="stack" onSubmit={addService}><label>Nome<input required maxLength={100} value={name} onChange={e => setName(e.target.value)} placeholder="Ex.: atendimento completo"/></label><label>Imagem do serviço<span className="icon-picker-preview"><ServiceThumbnail icon={icon} name={name}/><select value={icon} onChange={e => setIcon(e.target.value)}>{iconChoices.map(choice => <option key={choice.id} value={choice.id}>{choice.label}</option>)}</select></span></label><label>Descrição<textarea maxLength={500} value={description} onChange={e => setDescription(e.target.value)} placeholder="Opcional"/></label><div className="admin-form-two"><label>Duração<select required value={duration} onChange={e => setDuration(e.target.value)}><option value="">Selecione o tempo</option>{Array.from({ length: 32 }, (_, i) => (i + 1) * 15).map(minutes => <option key={minutes} value={minutes}>{durationLabel(minutes)}</option>)}</select></label><label>{priceVariable ? 'Valor inicial (R$), opcional' : 'Valor (R$)'}<input type="text" inputMode="decimal" required={!priceVariable} value={price} onChange={e => setPrice(e.target.value)} placeholder="Ex.: 35,00"/></label></div><label className="admin-checkbox"><input type="checkbox" checked={priceVariable} onChange={e => { setPriceVariable(e.target.checked); if (e.target.checked)
        setAllowInPerson(true); }}/>Preço variável após avaliação</label>{priceVariable && <p className="muted">Sem preço inicial: “A combinar”. Com valor inicial: “A partir de”. Pagamento no atendimento.</p>}<label className="admin-checkbox"><input type="checkbox" disabled={priceVariable} checked={allowInPerson} onChange={e => setAllowInPerson(e.target.checked)}/>Permitir pagamento no atendimento</label><Button className="button" type="submit">Adicionar serviço</Button></form><ul className="admin-list">{services.map(s => <li key={s.id}><div><strong className="service-admin-name"><ServiceThumbnail icon={s.icon} name={s.name}/>{s.name}</strong><p className="muted">{durationLabel(s.duration_min)} · {servicePriceLabel(s)} · {s.active ? 'Ativo' : 'Oculto'} · {s.price_variable ? 'Sem pagamento na reserva' : s.allow_in_person_payment ? 'Pix ou presencial' : 'Somente Pix'}</p></div><div className="admin-row-actions"><ServiceEditor service={s} updated={() => void refresh()}/><Button type="button" onClick={() => void toggleService(s)}>{s.active ? 'Desativar' : 'Ativar'}</Button></div></li>)}</ul></section>}
 {section === 'agenda' && modules.includes('insumos') && <p className="form-panel full"><a className="button outline" href="/admin/insumos">Concluir serviços e registrar consumo de materiais →</a></p>}
 {section === 'agenda' && <><BookingCalendar revision={calendarRevision} onUpdated={() => void refresh()}/><details className="form-panel full admin-history"><summary>Todos os agendamentos · pagamentos e cancelamentos</summary>{bookings.length ? <div className="booking-list">{bookings.map(b => <div key={b.id}><strong>{b.date.split('-').reverse().join('/')} às {b.time}</strong><span>{b.service_name} · {b.name} · {b.phone} · <AttendancePriceSummary booking={b}/></span><span>{b.status === 'CANCELLED' ? 'Cancelado' : b.payment_method === 'MANUAL_PAID' ? 'Pago na reserva' : b.payment_method === 'PIX' ? `Pix: ${b.payment_status === 'AWAITING_PAYMENT' ? 'aguardando pagamento e comprovante' : b.payment_status === 'REVIEW' ? 'comprovante em análise' : b.payment_status === 'PAID' ? 'pago' : b.payment_status === 'REJECTED' ? 'comprovante recusado' : 'pendente'}` : b.payment_status === 'PAID' ? 'Pago no atendimento' : 'Pagamento no atendimento pendente'}</span>{b.receipt_key && b.payment_method === 'PIX' && <div className="admin-row-actions"><Button type="button" onClick={async()=>{const win=window.open('about:blank','_blank');const r=await fetch('/api/receipt-url',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:b.id})});const result=await r.json();if(result.url&&win)win.location.href=result.url;else{win?.close();setMessage(result.error||'Comprovante indisponível.');}}}>Ver comprovante</Button>{b.payment_status !== 'PAID' && b.status !== 'CANCELLED' && <><Button type="button" onClick={() => void reviewPayment(b.id, 'PAID')}>Aprovar pagamento</Button><Button type="button" onClick={() => void reviewPayment(b.id, 'REJECTED')}>Recusar</Button></>}</div>}{b.status === 'CANCELLED' ? <DeleteCancelledBooking id={b.id} paid={b.payment_status === 'PAID'} updated={() => void refresh()}/> : <div className="admin-row-actions">{b.payment_method === 'IN_PERSON' && !b.price_variable && b.payment_status !== 'PAID' && <Button type="button" onClick={() => void bookingAction(b.id, 'paid')}>Marcar pago</Button>}<Button type="button" onClick={() => void bookingAction(b.id, 'cancel')}>Cancelar reserva</Button></div>}</div>)}</div> : <p className="muted">Nenhum agendamento registrado.</p>}</details><section className="form-panel"><h2>Bloquear horário</h2><form className="stack" onSubmit={addBlock}><label>Data<input type="date" required value={blockDate} onChange={e => { setEditingSlots(null); setBlockDate(e.target.value); void refreshBlocks(e.target.value); }}/></label><div className="admin-form-two"><label>Início<input type="time" step="900" required value={blockStart} onChange={e => setBlockStart(e.target.value)}/></label><label>Fim<input type="time" step="900" required value={blockEnd} onChange={e => setBlockEnd(e.target.value)}/></label></div><div className="admin-block-actions"><Button className="button" type="submit">{editingSlots ? 'Salvar alteração' : 'Bloquear intervalo'}</Button>{editingSlots && <Button className="button outline" type="button" onClick={() => { setEditingSlots(null); setBlockStart('09:00'); setBlockEnd('10:00'); }}>Cancelar edição</Button>}</div></form><h3 className="admin-blocked-heading">Bloqueios em {blockDate ? blockDate.split('-').reverse().join('/') : '—'}</h3>{blocked.length ? <ul className="admin-list admin-blocked-list">{groupBlockedPeriods(blocked).map(group => <li key={group.slots[0]}><strong>{group.start}–{group.end}</strong><div className="admin-row-actions"><Button type="button" onClick={() => { setEditingSlots(group.slots); setBlockStart(group.start); setBlockEnd(group.end); document.querySelector('.admin-block-actions')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }}>Editar</Button><Button type="button" onClick={() => void removeBlock(group.slots)}>Liberar</Button></div></li>)}</ul> : <p className="muted admin-blocked-empty">Nenhum horário bloqueado nesta data.</p>}</section></>}
 {section === 'chat' && <AdminChat />}
 {section === 'portfolio' && <PortfolioPanel />}
 {section === 'loja' && <StorePanel />}
 {section === 'estoque' && <InventoryPanel />}
 {section === 'insumos' && <SuppliesPanel />}
 {section === 'financeiro' && <FinancePanel />}
 {section === 'configuracoes' && <><BarberProfilePanel /><section className="form-panel"><h2>Horário de atendimento</h2><p className="muted">Defina dias e horários para abrir a agenda.</p><div className="stack">{days.map((day, index) => { const range = schedule[String(index)] || null; return <div className="day-row" key={day}><label><input type="checkbox" checked={!!range} onChange={e => editSchedule(index,e.target.checked?['09:00','18:00']:null)}/>{day}</label>{range && <div className="hours"><input aria-label={`${day} início`} type="time" step="900" value={range[0]} onChange={e => editSchedule(index,[e.target.value,range[1]])}/><span>até</span><input aria-label={`${day} fim`} type="time" step="900" value={range[1]} onChange={e => editSchedule(index,[range[0],e.target.value])}/></div>}</div>; })}<Button type="button" className="button" onClick={() => void saveSchedule()}>Salvar horários</Button></div></section><section className="form-panel closed-interval-panel"><h2>Intervalo fechado</h2><p className="muted">Durante esse período, os clientes não poderão selecionar horários que coincidam com a pausa.</p><label className="admin-checkbox"><input type="checkbox" checked={closedInterval.enabled} onChange={e => setClosedInterval({ ...closedInterval, enabled: e.target.checked })}/>Ativar intervalo diário</label><div className="admin-form-two closed-interval-fields"><label>Início<input type="time" step="900" value={closedInterval.start} disabled={!closedInterval.enabled} onChange={e => setClosedInterval({ ...closedInterval, start: e.target.value })}/></label><label>Fim<input type="time" step="900" value={closedInterval.end} disabled={!closedInterval.enabled} onChange={e => setClosedInterval({ ...closedInterval, end: e.target.value })}/></label></div><Button type="button" className="button" onClick={() => void saveClosedInterval()}>Salvar intervalo</Button></section><RulesPanel /><section className="form-panel"><h2>Dados para Pix</h2><form className="stack" onSubmit={savePix}><label>Chave Pix<input required value={pix.key} onChange={e => setPix({ ...pix, key: e.target.value })}/></label><label>Nome do recebedor<input required maxLength={25} value={pix.name} onChange={e => setPix({ ...pix, name: e.target.value })}/></label><label>Cidade<input required maxLength={15} value={pix.city} onChange={e => setPix({ ...pix, city: e.target.value })}/></label><Button className="button" type="submit">Salvar Pix</Button></form></section></>}
 {section === 'perfil' && <Profile />}
 {section === 'usuarios' && <ProfessionalsPanel isPlatformAdmin={isPlatformAdmin} />}{section === 'usuarios' && <section className="form-panel full admin-users-panel"><h2>Administradores</h2><p className="muted">Estas contas podem acessar a gestão pelo botão Entrar com Google.</p><ul className="admin-user-list">{administrators.map(email => <li key={email}><span>Administrador</span><strong>{email}</strong></li>)}</ul></section>}
 {message && <p className="admin-message" role="status">{message}</p>}
 </div>;
}
