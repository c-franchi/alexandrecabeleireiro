import { Button } from '@/components/ui/button';
import { apiFetch as fetch } from '@/imported/api-client';
'use client';
import { useState } from 'react';
import { parseAttendanceMoney } from '@/imported/lib/attendance-pricing';
import { durationLabel, parseBlocks } from '@/imported/lib/booking';
import { iconChoices, serviceIconFor } from '@/imported/lib/service-icons';
import ServiceThumbnail from '@/imported/app/service-thumbnail';
function divide(duration) { return Array.from({ length: Math.ceil(duration / 30) }, (_, i) => ({ start_min: i * 30, duration_min: Math.min(30, duration - i * 30), blocked: true })); }
export default function ServiceEditor({ service, updated }) {
    const [open, setOpen] = useState(false), [name, setName] = useState(service.name), [icon, setIcon] = useState(serviceIconFor(service.icon, service.name)), [description, setDescription] = useState(service.description || ''), [duration, setDuration] = useState(String(service.duration_min)), [price, setPrice] = useState(service.price_variable && !service.price_cents ? '' : (service.price_cents / 100).toFixed(2).replace('.', ',')), [priceVariable, setPriceVariable] = useState(Boolean(service.price_variable)), [allowInPerson, setAllowInPerson] = useState(Boolean(service.allow_in_person_payment)), [blocks, setBlocks] = useState(parseBlocks(service.interleaved_blocks, service.duration_min)), [message, setMessage] = useState('');
    function changeDuration(value) { setDuration(value); if (blocks)
        setBlocks(null); }
    async function save(event) { event.preventDefault(); const cents = priceVariable && !price.trim() ? 0 : parseAttendanceMoney(price); if (cents === null) {
        setMessage('Valor inválido.');
        return;
    } const response = await fetch(`/api/admin/services/${service.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, icon, description, duration_min: Number(duration), price_cents: cents, price_variable: priceVariable, allow_in_person_payment: priceVariable ? true : allowInPerson, interleaved_blocks: blocks }) }); const data = await response.json(); if (response.ok) {
        setOpen(false);
        setMessage('');
        updated();
    }
    else
        setMessage(data.error || 'Falha ao atualizar.'); }
    return <div><Button type="button" onClick={() => setOpen(!open)}>{open ? 'Fechar' : 'Editar'}</Button>{open && <form className="stack" onSubmit={save}><label>Nome<input required maxLength={100} value={name} onChange={e => setName(e.target.value)}/></label><label>Imagem do serviço<span className="icon-picker-preview"><ServiceThumbnail icon={icon} name={name}/><select value={icon} onChange={e => setIcon(e.target.value)}>{iconChoices.map(choice => <option key={choice.id} value={choice.id}>{choice.label}</option>)}</select></span></label><label>Descrição<textarea maxLength={500} value={description} onChange={e => setDescription(e.target.value)}/></label><label>Duração<select required value={duration} onChange={e => changeDuration(e.target.value)}>{Array.from({ length: 32 }, (_, i) => (i + 1) * 15).map(minutes => <option key={minutes} value={minutes}>{durationLabel(minutes)}</option>)}</select></label><label>{priceVariable ? 'Preço inicial (R$), opcional' : 'Preço (R$)'}<input inputMode="decimal" required={!priceVariable} value={price} onChange={e => setPrice(e.target.value)}/></label><label className="admin-checkbox"><input type="checkbox" checked={priceVariable} onChange={e => { setPriceVariable(e.target.checked); if (e.target.checked)
        setAllowInPerson(true); }}/>Preço variável após avaliação</label>{priceVariable && <p className="muted">Sem preço inicial: “A combinar”. Com valor inicial: “A partir de”. Pagamento no atendimento.</p>}<label className="admin-checkbox"><input type="checkbox" disabled={priceVariable} checked={allowInPerson} onChange={e => setAllowInPerson(e.target.checked)}/>Permitir pagamento no atendimento</label><fieldset className="interleaved"><legend>Períodos de espera</legend><p className="muted">Marque como livre o tempo em que pode atender outra pessoa. A duração total do serviço continua reservada para o cliente.</p><label className="admin-checkbox"><input type="checkbox" checked={!!blocks} onChange={e => setBlocks(e.target.checked && Number(duration) >= 15 ? divide(Number(duration)) : null)}/>Usar blocos intercalados</label>{blocks?.map((block, index) => <label className="admin-checkbox" key={block.start_min}><input type="checkbox" checked={block.blocked} disabled={index === 0} onChange={e => setBlocks(blocks.map((b, i) => i === index ? { ...b, blocked: e.target.checked } : b))}/>{durationLabel(block.start_min)}–{durationLabel(block.start_min + block.duration_min)} · {block.blocked ? 'Ocupado' : 'Livre'}</label>)}</fieldset><Button className="button" type="submit">Salvar serviço</Button>{message && <p role="alert">{message}</p>}</form>}</div>;
}
