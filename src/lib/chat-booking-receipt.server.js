const text = new TextEncoder();
const receiptPattern = /\n\n\[salon-receipt-v1:([0-9a-f]{64})\]$/;
export function validReceiptKey(key) {
    return typeof key === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(key);
}
async function signingKey() {
    const secret = process.env['SUPABASE_SERVICE_ROLE_KEY'];
    if (!secret) throw Error('No receipt signing configuration');
    return crypto.subtle.importKey('raw', text.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}
const payload = (key, sub, body) => text.encode(JSON.stringify(['salon-chat-booking-result-v1', key, sub, body]));
function byteString(value) {
    return Array.from(new Uint8Array(value), byte => byte.toString(16).padStart(2, '0')).join('');
}
export async function scopedReceiptKey(key, booking, input) {
    const values = [key, booking.id, booking.user_sub, input.action, input.expected_date, input.expected_time];
    if (input.action === 'reschedule') values.push(input.date, input.time);
    const hash = byteString(await crypto.subtle.digest('SHA-256', text.encode(JSON.stringify(values))));
    return `${hash.slice(0,8)}-${hash.slice(8,12)}-5${hash.slice(13,16)}-a${hash.slice(17,20)}-${hash.slice(20,32)}`;
}
export function bookingView(booking) {
    return { id: booking.id, status: booking.status, date: booking.date, time: booking.time };
}
const dateLabel = date => date.split('-').reverse().join('/');
const hour = value => value.slice(0, 5);
export async function makeBookingReceipt(database, previous, current, action, key) {
    const service = previous.services?.name || 'Atendimento';
    const oldDate = `${dateLabel(previous.date)} às ${hour(previous.time)}`;
    const body = action === 'cancel'
        ? `Agendamento cancelado: ${service}, ${oldDate}. O horário foi liberado.`
        : `Agendamento reagendado: ${service}, de ${oldDate} para ${dateLabel(current.date)} às ${hour(current.time)}.`;
    const tag = byteString(await crypto.subtle.sign('HMAC', await signingKey(), payload(key, previous.user_sub, body)));
    // Store receipts in the existing conversation, never as a message written by the client.
    const item = { id: key, sender: 'OWNER', user_sub: previous.user_sub, body: `${body}\n\n[salon-receipt-v1:${tag}]`, created_at: new Date().toISOString() };
    const { data, error } = await database.from('messages').upsert(item, { onConflict: 'id', ignoreDuplicates: true }).select('id,body,created_at,sender').maybeSingle();
    if (error) throw error;
    const saved = data ? await labelReceipt(data, previous.user_sub) : await readReceipt(database, previous.user_sub, key);
    if (!saved || saved.body !== body) throw Error('Receipt not confirmed');
    return { ...saved, sender: 'SYSTEM' };
}
async function receiptText(item, sub) {
    const parts = item.sender === 'OWNER' && receiptPattern.exec(item.body);
    if (!parts) return null;
    try {
        const body = item.body.slice(0, parts.index);
        const signature = Uint8Array.from(parts[1].match(/../g), byte => parseInt(byte, 16));
        return await crypto.subtle.verify('HMAC', await signingKey(), signature, payload(item.id, sub, body)) ? body : null;
    } catch { return null; }
}
async function labelReceipt(item, sub) {
    const body = await receiptText(item, sub);
    return body ? { ...item, body, sender: 'SYSTEM' } : item;
}
export async function isBookingReceipt(item, sub) { return Boolean(await receiptText(item, sub)); }
export async function readReceipt(database, sub, key) {
    const { data, error } = await database.from('messages').select('id,body,created_at,sender').eq('user_sub', sub).eq('id', key).maybeSingle();
    if (error) throw error;
    const receipt = data && await labelReceipt(data, sub);
    return receipt?.sender === 'SYSTEM' ? receipt : null;
}
export async function labelBookingReceipts(items, sub) {
    return Promise.all(items.map(item => plainChatMessage(item, sub)));
}

const requestPattern = /^\[salon-reschedule-v1:([0-9a-f]{64})\]\n([\s\S]+)$/;
export async function rescheduleRequestId(booking) {
    return scopedReceiptKey('reschedule-request-v1', booking, { action:'reschedule-request', expected_date:booking.date, expected_time:hour(booking.time) });
}
export async function encodeRescheduleRequest(id, sub, request) {
    const serialized=JSON.stringify(request);
    const tag=byteString(await crypto.subtle.sign('HMAC',await signingKey(),payload(id,sub,`reschedule:${serialized}`)));
    return `[salon-reschedule-v1:${tag}]\n${serialized}`;
}
export async function decodeRescheduleRequest(item, sub) {
    const match=item?.sender==='OWNER' && requestPattern.exec(item.body);
    if(!match) return null;
    try {
        const signature=Uint8Array.from(match[1].match(/../g), byte=>parseInt(byte,16));
        return await crypto.subtle.verify('HMAC',await signingKey(),signature,payload(item.id,sub,`reschedule:${match[2]}`)) ? JSON.parse(match[2]) : null;
    } catch { return null; }
}
export async function plainChatMessage(item, sub) {
    const request=await decodeRescheduleRequest(item,sub);
    if(request) {
        const status={PENDING:'Aguardando aprovação do profissional.',PROCESSING:'Aprovação em andamento.',CANCELLING:'Cancelamento em andamento.',APPROVED:'Reagendamento aprovado.',DECLINED:'Pedido recusado. O horário original foi mantido.',STALE:'Pedido encerrado porque o horário original mudou.'}[request.status];
        return {...item,sender:'SYSTEM',body:`Pedido de reagendamento: ${request.service}, de ${dateLabel(request.originalDate)} às ${request.originalTime} para ${dateLabel(request.date)} às ${request.time}. ${status||''}`,reschedule:{status:request.status,date:request.date,time:request.time,revision:request.revision}};
    }
    return labelReceipt(item,sub);
}
