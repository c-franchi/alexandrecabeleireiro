import { Button } from '@/components/ui/button';
import { apiFetch as fetch } from '@/imported/api-client';
'use client';
import { useEffect, useRef, useState } from 'react';
import Link from '@/imported/link';
import { CheckCircle2, ChevronLeft, ChevronRight, Clock3 } from 'lucide-react';
import AccountAccess from '@/imported/app/cliente/account-access';
import ReceiptUpload from '@/imported/app/cliente/receipt-upload';
import ServiceThumbnail from '@/imported/app/service-thumbnail';
import SalonLoading from './salon-loading';
import { durationLabel, servicePriceLabel } from '@/imported/lib/booking';
import { demoOpenDates, demoTimes } from '@/imported/lib/demo-theme';
const salonToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const isDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T12:00:00Z`));
const weekDays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const dateLabel = (value) => new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`));
export default function BookingForm({ initialServices, requestedService, requestedDate, requestedTime, googleId, demoAvailabilityId = '', servicesPath = '/api/services', returnPath = '/agendar', inPersonOnly = false }) {
    const today = salonToday();
    const initialDate = isDate(requestedDate) && requestedDate >= today ? requestedDate : '';
    const initialService = initialServices.find(s => s.id === requestedService);
    const [services, setServices] = useState(initialServices), [service, setService] = useState(initialService?.id || ''), [date, setDate] = useState(initialDate), [time, setTime] = useState(''), [times, setTimes] = useState([]), [month, setMonth] = useState((initialDate || today).slice(0, 7)), [name, setName] = useState(''), [phone, setPhone] = useState(''), [phoneSaved, setPhoneSaved] = useState(false), [message, setMessage] = useState(''), [loading, setLoading] = useState(Boolean(initialService && initialDate)), [submitting, setSubmitting] = useState(false), [bookingId, setBookingId] = useState(''), [pixDeadline, setPixDeadline] = useState(null), [done, setDone] = useState(false), [paymentMethod, setPaymentMethod] = useState(initialService && !initialService.allow_in_person_payment ? 'PIX' : 'IN_PERSON'), [signedIn, setSignedIn] = useState(null), [openDates, setOpenDates] = useState([]), [calendarLoading, setCalendarLoading] = useState(false), [acceptedLegal, setAcceptedLegal] = useState(false), [step, setStep] = useState(initialService ? 'date' : 'service');
    const dateRef = useRef(null), timeRef = useRef(null), detailsRef = useRef(null), submissionRef = useRef(false), successRef = useRef(null);
    useEffect(() => { if (demoAvailabilityId) { setSignedIn(true); return; } fetch('/api/auth/me').then(r => r.json()).then(data => setSignedIn(Boolean(data?.email))).catch(() => setSignedIn(false)); }, []);
    useEffect(() => { if (!signedIn || demoAvailabilityId)
        return; fetch('/api/cliente/profile').then(r => r.json()).then(data => { if (data.name)
        setName(data.name); if (data.phone) {
        setPhone(data.phone);
        setPhoneSaved(true);
    } }).catch(() => { }); }, [signedIn]);
    useEffect(() => { if (demoAvailabilityId) return; fetch(servicesPath).then(r => r.json()).then(data => { if (Array.isArray(data)) {
        setServices(data);
        if (requestedService && data.some((s) => s.id === requestedService)) {
            setService(requestedService);
            setStep('date');
            if (!data.find((s) => s.id === requestedService)?.allow_in_person_payment)
                setPaymentMethod('PIX');
        }
    }
    else if (!initialServices.length)
        setMessage('Não foi possível carregar os serviços.'); }).catch(() => { if (!initialServices.length)
        setMessage('Não foi possível carregar os serviços.'); }); }, [initialServices.length, requestedService]);
    useEffect(() => { if (!service)
        return; if (demoAvailabilityId) { const open = demoOpenDates(month, today); setOpenDates(open); setDate(c => c && c.startsWith(`${month}-`) && !open.includes(c) ? '' : c); setCalendarLoading(false); return; } let active = true; fetch(`/api/availability?service=${encodeURIComponent(service)}&month=${month}`).then(async (r) => { const data = await r.json(); if (!r.ok)
        throw Error(data.error || 'Não foi possível carregar o calendário.'); return data; }).then(data => { if (active) {
        const open = data.dates || [];
        setOpenDates(open);
        setDate(current => current && current.startsWith(`${month}-`) && !open.includes(current) ? '' : current);
        setMessage('');
    } }).catch(error => { if (active)
        setMessage(error instanceof Error ? error.message : 'Não foi possível carregar o calendário.'); }).finally(() => { if (active)
        setCalendarLoading(false); }); return () => { active = false; }; }, [service, month]);
    useEffect(() => { if (!service || !date)
        return; if (demoAvailabilityId) { const t = setTimeout(() => { const available = demoTimes(date); setTimes(available); if (service === requestedService && date === initialDate) { if (requestedTime && available.includes(requestedTime)) { setTime(requestedTime); setStep('details'); } else if (!requestedTime) setStep('time'); } setLoading(false); }, 250); return () => clearTimeout(t); } let active = true; fetch(`/api/availability?service=${encodeURIComponent(service)}&date=${encodeURIComponent(date)}`).then(r => r.json()).then(data => { if (active) {
        const available = data.times || [];
        setTimes(available);
        if (service === requestedService && date === initialDate) {
            if (requestedTime && available.includes(requestedTime)) {
                setTime(requestedTime);
                setStep('details');
            }
            else if (!requestedTime)
                setStep('time');
        }
        setMessage(data.error || '');
    } }).catch(() => { if (active)
        setMessage('Não foi possível consultar os horários.'); }).finally(() => { if (active)
        setLoading(false); }); return () => { active = false; }; }, [service, date, requestedService, requestedTime, initialDate]);
    useEffect(() => { const target = step === 'date' ? dateRef.current : step === 'time' ? timeRef.current : step === 'details' ? detailsRef.current : null; if (!target)
        return; const frame = requestAnimationFrame(() => target.scrollIntoView({ behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })); return () => cancelAnimationFrame(frame); }, [step, service, date]);
    useEffect(() => { if (done) { successRef.current?.focus({ preventScroll: true }); successRef.current?.scrollIntoView({ block: 'center' }); } }, [done]);
    const selected = services.find(s => s.id === service);
    const [year, monthNumber] = month.split('-').map(Number);
    const firstWeekday = new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
    const cells = Array.from({ length: firstWeekday + daysInMonth }, (_, index) => index - firstWeekday + 1);
    const monthTitle = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(year, monthNumber - 1, 1)));
    const maximum = new Date(`${today}T12:00:00Z`);
    maximum.setUTCFullYear(maximum.getUTCFullYear() + 1);
    const maxMonth = maximum.toISOString().slice(0, 7);
    function moveMonth(delta) { setOpenDates([]); setCalendarLoading(true); const target = new Date(Date.UTC(year, monthNumber - 1 + delta, 1)); setMonth(target.toISOString().slice(0, 7)); }
    async function submit(e) {
        e.preventDefault();
        if (submissionRef.current || loading || !acceptedLegal || !service || !date || !time || signedIn !== true) return;
        setMessage('');
        if (demoAvailabilityId) { setDone(true); return; }
        submissionRef.current = true; setSubmitting(true);
        try {
            const response = await fetch('/api/bookings', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ service, date, time, name, phone, payment_method: paymentMethod, acceptedLegal, legalVersion: '2026-09-26' }) });
            const result = await response.json();
            if (!response.ok) throw new Error(result.error || 'Falha ao reservar.');
            setBookingId(result.id || '');
            setPixDeadline(result.expiresAt || null);
            setDone(true);
        } catch (error) {
            setMessage(error instanceof Error ? error.message : 'Falha ao reservar.');
        } finally {
            submissionRef.current = false;
            setSubmitting(false);
        }
    }
    if (done)
        return <div ref={successRef} tabIndex={-1} className="form-panel booking-success"><CheckCircle2 size={54} aria-hidden="true"/><h2>{paymentMethod === 'PIX' ? 'Horário reservado: pague com Pix' : 'Agendamento confirmado'}</h2><p>{selected?.name} · {dateLabel(date)} às {time}</p>{paymentMethod === 'PIX' && bookingId ? <div className="booking-pix"><h3>Pague com Pix</h3><ReceiptUpload id={bookingId} status="AWAITING_PAYMENT" expiresAt={pixDeadline} immediate/></div> : <p>{selected?.price_variable ? 'Valor a combinar após avaliação. Nenhum pagamento foi cobrado na reserva.' : 'Pagamento no atendimento.'}</p>}{demoAvailabilityId ? <><p className="muted">Demonstração: este agendamento é fictício e nada foi salvo.</p><Button className="button" type="button" onClick={() => { setDone(false); setService(''); setDate(''); setTime(''); setStep('service'); }}>Fazer outro teste</Button></> : <a className="button" href="/cliente">Ver meus agendamentos</a>}</div>;
    const afterLogin = `${returnPath}?service=${encodeURIComponent(service)}${date ? `&date=${encodeURIComponent(date)}` : ''}${time ? `&time=${encodeURIComponent(time)}` : ''}`;
    return <div className="form-panel booking-form">
    <section className="booking-step" aria-label="Etapa 1: serviço">
      <Button className="booking-step-trigger" type="button" disabled={submitting} aria-expanded={step === 'service'} onClick={() => setStep('service')}><span className="booking-step-number">1</span><span className="booking-step-name">Serviço</span><span className="booking-step-summary">{selected?.name || 'Escolha o atendimento'}</span><ChevronRight className={step === 'service' ? 'booking-step-chevron open' : 'booking-step-chevron'} size={20}/></Button>
      {step === 'service' && <div className="booking-service-picker" role="group" aria-label="Escolha um serviço"><strong className="field-title">Escolha um serviço</strong><div className="booking-service-list">{services.map(s => <Button type="button" key={s.id} className={`booking-service-option${service === s.id ? ' selected' : ''}`} aria-pressed={service === s.id} onClick={() => { setService(s.id); setDate(''); setTime(''); setTimes([]); setOpenDates([]); setCalendarLoading(true); setStep('date'); setPaymentMethod(s.price_variable ? 'IN_PERSON' : s.allow_in_person_payment ? 'IN_PERSON' : 'PIX'); }}><ServiceThumbnail icon={s.icon} name={s.name} image={s.image}/><span className="booking-service-info"><strong>{s.name}</strong>{s.description && <small>{s.description}</small>}<span className="booking-service-meta"><Clock3 size={16} aria-hidden="true"/> {durationLabel(s.duration_min)} <b>{servicePriceLabel(s)}</b></span></span><ChevronRight className="booking-service-chevron" size={21} aria-hidden="true"/></Button>)}</div></div>}
    </section>
    <section ref={dateRef} className={`booking-step${!service ? ' is-disabled' : ''}`} aria-label="Etapa 2: data">
      <Button className="booking-step-trigger" type="button" disabled={!service || submitting} aria-expanded={step === 'date'} onClick={() => setStep('date')}><span className="booking-step-number">2</span><span className="booking-step-name">Data</span><span className="booking-step-summary">{date ? dateLabel(date) : 'Escolha no calendário'}</span><ChevronRight className={step === 'date' ? 'booking-step-chevron open' : 'booking-step-chevron'} size={20}/></Button>
      {step === 'date' && service && <div className="booking-calendar" aria-label="Escolha a data"><div className="calendar-heading"><strong>Escolha o dia</strong><div><Button type="button" aria-label="Mês anterior" disabled={month <= today.slice(0, 7)} onClick={() => { setDate(''); setTime(''); moveMonth(-1); }}><ChevronLeft size={20}/></Button><span aria-live="polite">{monthTitle}</span><Button type="button" aria-label="Próximo mês" disabled={month >= maxMonth} onClick={() => { setDate(''); setTime(''); moveMonth(1); }}><ChevronRight size={20}/></Button></div></div><div className="calendar-grid">{weekDays.map(day => <span className="calendar-weekday" key={day}>{day}</span>)}{cells.map((day, index) => day > 0 ? <Button type="button" key={index} className={date === `${month}-${String(day).padStart(2, '0')}` ? 'selected' : ''} disabled={calendarLoading || !openDates.includes(`${month}-${String(day).padStart(2, '0')}`)} aria-label={dateLabel(`${month}-${String(day).padStart(2, '0')}`)} aria-pressed={date === `${month}-${String(day).padStart(2, '0')}`} onClick={() => { const next = `${month}-${String(day).padStart(2, '0')}`; if (next !== date) { setDate(next); setTime(''); setTimes([]); setLoading(true); } setStep('time'); }}>{day}</Button> : <span key={index} aria-hidden="true"/>)}</div>{calendarLoading && <SalonLoading message="Consultando dias disponíveis…"/>}</div>}
    </section>
    <section ref={timeRef} className={`booking-step${!date ? ' is-disabled' : ''}`} aria-label="Etapa 3: horário">
      <Button className="booking-step-trigger" type="button" disabled={!date || submitting} aria-expanded={step === 'time'} onClick={() => setStep('time')}><span className="booking-step-number">3</span><span className="booking-step-name">Horário</span><span className="booking-step-summary">{time || 'Escolha um horário disponível'}</span><ChevronRight className={step === 'time' ? 'booking-step-chevron open' : 'booking-step-chevron'} size={20}/></Button>
      {step === 'time' && service && date && <div className="booking-times"><strong className="field-title">Horários disponíveis · {dateLabel(date)}</strong>{loading ? <SalonLoading message="Consultando horários disponíveis…"/> : times.length ? <div className="time-grid">{times.map(t => <Button type="button" aria-pressed={t === time} className={t === time ? 'selected' : ''} onClick={() => { setTime(t); setStep('details'); }} key={t}>{t}</Button>)}</div> : <p className="muted">Nenhum horário disponível nessa data. Escolha outro dia.</p>}</div>}
    </section>
    <section ref={detailsRef} className={`booking-step${!time ? ' is-disabled' : ''}`} aria-label="Etapa 4: confirmação">
      <Button className="booking-step-trigger" type="button" disabled={!time || submitting} aria-expanded={step === 'details'} onClick={() => setStep('details')}><span className="booking-step-number">4</span><span className="booking-step-name">Confirmação</span><span className="booking-step-summary">{time ? `${dateLabel(date)} · ${time}` : 'Selecione um horário primeiro'}</span><ChevronRight className={step === 'details' ? 'booking-step-chevron open' : 'booking-step-chevron'} size={20}/></Button>
      {step === 'details' && service && date && time && (signedIn === false ? <div className="booking-login"><strong>Entre para confirmar o horário</strong><p className="muted">Acesse sua conta ou crie uma para continuar.</p><AccountAccess clientId={googleId} redirectTo={afterLogin} compact/></div> : signedIn === true ? <form className="booking-details" onSubmit={submit}><label>Pagamento{selected?.price_variable ? <span className="variable-price-notice">Valor a combinar após avaliação. Nenhum pagamento é solicitado para reservar.</span> : null}<select disabled={submitting || Boolean(selected?.price_variable)} value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)}>{selected?.allow_in_person_payment !== 0 && <option value="IN_PERSON">No atendimento</option>}{!selected?.price_variable && !inPersonOnly && <option value="PIX">Pix (envio de comprovante)</option>}</select></label>{paymentMethod === 'PIX' && <p className="pix-checkout-notice">Após reservar, pague via Pix e envie o comprovante em até 15 minutos. Sem o comprovante, o horário será liberado.</p>}<label>Nome<input disabled={submitting} required autoComplete="name" value={name} onChange={e => setName(e.target.value)} maxLength={100}/></label>{phoneSaved ? <div className="saved-phone"><span>Telefone: <strong>{phone}</strong></span><Button disabled={submitting} type="button" onClick={() => setPhoneSaved(false)}>Alterar</Button></div> : <label>Telefone<input disabled={submitting} required type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="(16) 99999-9999"/></label>}<label className="legal-acceptance"><input type="checkbox" required disabled={submitting} checked={acceptedLegal} onChange={e => setAcceptedLegal(e.target.checked)}/><span>Li e aceito os <Link href="/termos-de-servico" target="_blank">Termos de Serviço</Link> e estou ciente da <Link href="/politica-de-privacidade" target="_blank">Política de Privacidade</Link>.</span></label><Button disabled={!service || !date || !time || loading || submitting || !acceptedLegal} className="button" type="submit">{submitting ? 'Confirmando…' : 'Confirmar agendamento'}</Button>{submitting && <SalonLoading message="Confirmando seu agendamento…" detail="Aguarde a confirmação. Não é preciso clicar novamente."/>}{message && <p role="alert" className="error">{message}</p>}</form> : <p className="muted" role="status">Verificando acesso...</p>)}
    </section>
    {message && !(step === 'details' && signedIn === true && service && date && time) && <p role="alert" className="error">{message}</p>}
  </div>;
}
