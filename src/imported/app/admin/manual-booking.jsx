import { Button } from '@/components/ui/button';
import { apiFetch as fetch } from '@/imported/api-client';
'use client';
import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import ServicePicker from '@/imported/app/service-picker';
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const weekDays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const dateLabel = (value) => new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`));
export default function ManualBooking() {
    const [services, setServices] = useState([]), [servicesLoading, setServicesLoading] = useState(true), [service, setService] = useState(''), [month, setMonth] = useState(today().slice(0, 7)), [openDates, setOpenDates] = useState([]), [date, setDate] = useState(''), [times, setTimes] = useState([]), [time, setTime] = useState(''), [name, setName] = useState(''), [phone, setPhone] = useState(''), [payment, setPayment] = useState('ON_DAY'), [loading, setLoading] = useState(false), [saving, setSaving] = useState(false), [message, setMessage] = useState(''), [revision, setRevision] = useState(0);
    useEffect(() => { let active = true; fetch('/api/services', { cache: 'no-store' }).then(async (response) => { if (!response.ok)
        throw Error('Não foi possível consultar os serviços.'); return response.json(); }).then(data => { if (!active)
        return; if (Array.isArray(data)) {
        setServices(data);
        if (data.length === 0)
            setMessage('Nenhum serviço ativo foi encontrado. Ative ou cadastre um serviço na área de gestão.');
    }
    else
        setMessage('Não foi possível carregar os serviços.'); }).catch(() => { if (active)
        setMessage('Não foi possível carregar os serviços. Confira sua conexão e tente novamente.'); }).finally(() => { if (active)
        setServicesLoading(false); }); return () => { active = false; }; }, []);
    useEffect(() => { if (!service)
        return; let active = true; fetch(`/api/availability?service=${encodeURIComponent(service)}&month=${month}`, { cache: 'no-store' }).then(async (r) => { const data = await r.json(); if (!r.ok)
        throw Error(data.error || 'Falha ao consultar a agenda.'); return data; }).then(data => { if (active)
        setOpenDates(data.dates || []); }).catch(error => { if (active)
        setMessage(error instanceof Error ? error.message : 'Falha ao consultar a agenda.'); }).finally(() => { if (active)
        setLoading(false); }); return () => { active = false; }; }, [service, month, revision]);
    useEffect(() => { if (!service || !date)
        return; let active = true; fetch(`/api/availability?service=${encodeURIComponent(service)}&date=${date}`, { cache: 'no-store' }).then(async (r) => { const data = await r.json(); if (!r.ok)
        throw Error(data.error || 'Falha ao consultar os horários.'); return data; }).then(data => { if (active)
        setTimes(data.times || []); }).catch(error => { if (active)
        setMessage(error instanceof Error ? error.message : 'Falha ao consultar os horários.'); }).finally(() => { if (active)
        setLoading(false); }); return () => { active = false; }; }, [service, date, revision]);
    const [year, number] = month.split('-').map(Number), first = new Date(Date.UTC(year, number - 1, 1)).getUTCDay(), days = new Date(Date.UTC(year, number, 0)).getUTCDate();
    const title = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(year, number - 1, 1)));
    const max = new Date(`${today()}T12:00:00Z`);
    max.setUTCFullYear(max.getUTCFullYear() + 1);
    function move(delta) { setMonth(new Date(Date.UTC(year, number - 1 + delta, 1)).toISOString().slice(0, 7)); setDate(''); setTime(''); setTimes([]); setOpenDates([]); setLoading(true); }
    async function save(event) { event.preventDefault(); if (!service || !date || !time)
        return; setSaving(true); setMessage(''); try {
        const r = await fetch('/api/admin/manual-bookings', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ service, date, time, name, phone, payment }) });
        const data = await r.json();
        if (!r.ok)
            throw Error(data.error || 'Não foi possível agendar.');
        setMessage(`Horário de ${name.trim()} reservado para ${dateLabel(date)} às ${time}.`);
        setTime('');
        setTimes([]);
        setOpenDates([]);
        setLoading(true);
        setName('');
        setPhone('');
        setRevision(value => value + 1);
    }
    catch (error) {
        setMessage(error instanceof Error ? error.message : 'Não foi possível agendar.');
        setTime('');
        setTimes([]);
        setOpenDates([]);
        setLoading(true);
        setRevision(value => value + 1);
    }
    finally {
        setSaving(false);
    } }
    return <section className="form-panel full manual-booking"><div className="manual-intro"><h2>Agendar cliente</h2><p className="muted">Para pedidos feitos por telefone, mensagem ou pessoalmente.</p></div><form className="stack" onSubmit={save}>
 <div className="service-picker-field"><span className="field-title">Serviço</span><ServicePicker services={services} value={service} disabled={servicesLoading || services.length === 0} placeholder={servicesLoading ? 'Carregando serviços...' : services.length ? 'Selecione um serviço' : 'Nenhum serviço disponível'} onChange={value => { setService(value); setMessage(''); setPayment('ON_DAY'); setDate(''); setTime(''); setOpenDates([]); setTimes([]); setLoading(Boolean(value)); }}/></div>
 {service && <div className="booking-calendar" aria-label="Escolha o dia"><div className="calendar-heading"><strong>Escolha o dia</strong><div><Button type="button" disabled={month <= today().slice(0, 7)} aria-label="Mês anterior" onClick={() => move(-1)}><ChevronLeft size={20}/></Button><span aria-live="polite">{title}</span><Button type="button" disabled={month >= max.toISOString().slice(0, 7)} aria-label="Próximo mês" onClick={() => move(1)}><ChevronRight size={20}/></Button></div></div><div className="calendar-grid">{weekDays.map(day => <span className="calendar-weekday" key={day}>{day}</span>)}{Array.from({ length: first }, (_, i) => <span aria-hidden="true" key={`blank-${i}`}/>)}{Array.from({ length: days }, (_, i) => { const value = `${month}-${String(i + 1).padStart(2, '0')}`; return <Button key={value} type="button" disabled={loading || !openDates.includes(value)} className={date === value ? 'selected' : ''} aria-label={dateLabel(value)} aria-pressed={date === value} onClick={() => { setDate(value); setTime(''); setTimes([]); setLoading(true); }}>{i + 1}</Button>; })}</div>{loading && !date && <p className="muted" role="status">Consultando dias disponíveis...</p>}</div>}
 {date && <div className="booking-times"><strong className="field-title">Horários · {dateLabel(date)}</strong>{loading ? <p className="muted" role="status">Consultando horários...</p> : times.length ? <div className="time-grid">{times.map(slot => <Button key={slot} type="button" className={time === slot ? 'selected' : ''} aria-pressed={time === slot} onClick={() => setTime(slot)}>{slot}</Button>)}</div> : <p className="muted">Não há horário disponível neste dia. Escolha outra data.</p>}</div>}
 {time && <><div className="admin-form-two"><label>Nome do cliente<input required maxLength={100} value={name} onChange={e => setName(e.target.value)} placeholder="Nome completo"/></label><label>Telefone<input required type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="(16) 99999-9999"/></label></div><label>Pagamento<select value={payment} onChange={e => setPayment(e.target.value)}><option value="ON_DAY">No dia do atendimento</option>{!services.find(item => item.id === service)?.price_variable && <option value="PAID_NOW">Já recebido na reserva</option>}</select></label><Button className="button" disabled={saving || loading} type="submit">{saving ? 'Salvando...' : 'Confirmar agendamento'}</Button></>}
 </form>{message && <p className="admin-message" role="status">{message}</p>}</section>;
}
