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
async function decodeRescheduleRequest(item, sub) {
    const match=item?.sender==='OWNER' && requestPattern.exec(item.body);
    if(!match) return null;
    try {
        const signature=Uint8Array.from(match[1].match(/../g), byte=>parseInt(byte,16));
        return await crypto.subtle.verify('HMAC',await signingKey(),signature,payload(item.id,sub,`reschedule:${match[2]}`)) ? JSON.parse(match[2]) : null;
    } catch { return null; }
}
async function plainChatMessage(item, sub) {
    const request=await decodeRescheduleRequest(item,sub);
    if(request) {
        const status={PENDING:'Pedido anterior sem confirmação. Se ainda precisar, escolha um horário novamente.',PROCESSING:'Pedido anterior sem confirmação. Confira a agenda antes de tentar novamente.',CANCELLING:'Confira na agenda se o cancelamento foi concluído.',APPROVED:'Reagendamento aprovado.',DECLINED:'Pedido recusado. O horário original foi mantido.',STALE:'Pedido encerrado porque o horário original mudou.'}[request.status];
        return {...item,sender:'SYSTEM',body:`Pedido de reagendamento: ${request.service}, de ${dateLabel(request.originalDate)} às ${request.originalTime} para ${dateLabel(request.date)} às ${request.time}. ${status||''}`};
    }
    return labelReceipt(item,sub);
}

// The client inbox uses signed, account-scoped records in the existing message storage.
// Its records are intentionally excluded from both chat transcripts and the salon's inbox.
export const clientNoticePattern = '[salon-inbox-v1:%';
const clientNoticeEnvelope = /^\[salon-inbox-v1:([0-9a-f]{64})\]\n([\s\S]+)$/;
const clientNoticeFields = 'id,body,created_at,sender';
async function encodeClientNotice(id, sub, notice) {
    const serialized = JSON.stringify(notice);
    const tag = byteString(await crypto.subtle.sign('HMAC', await signingKey(), payload(id, sub, `client-inbox:${serialized}`)));
    return `[salon-inbox-v1:${tag}]\n${serialized}`;
}
async function decodeClientNotice(item, sub) {
    const match = item?.sender === 'OWNER' && clientNoticeEnvelope.exec(item.body);
    if (!match) return null;
    try {
        const signature = Uint8Array.from(match[1].match(/../g), byte => parseInt(byte,16));
        if (!await crypto.subtle.verify('HMAC', await signingKey(), signature, payload(item.id, sub, `client-inbox:${match[2]}`))) return null;
        return JSON.parse(match[2]);
    } catch { return null; }
}
const noticeView = (item, value) => ({ id:item.id, createdAt:item.created_at, ...value });
export async function recordClientBookingNotice(db, before, booking, kind) {
    if (!booking?.user_sub) return;
    if (kind === 'rescheduled' && booking.date === before?.date && hour(booking.time) === hour(before.time)) return;
    const service = booking.services?.name || 'Atendimento';
    const current = `${dateLabel(booking.date)} às ${hour(booking.time)}`;
    const previous = before && `${dateLabel(before.date)} às ${hour(before.time)}`;
    const title = { confirmed:booking.payment_status==='AWAITING_PAYMENT'?'Solicitação recebida · aguardando Pix':'Agendamento confirmado', rescheduled:'Horário do agendamento alterado', cancelled:'Agendamento cancelado' }[kind];
    if (!title) return;
    const detail = kind === 'rescheduled' ? `${service}: de ${previous} para ${current}.` : `${service}: ${current}.`;
    const notice = {title,detail,bookingId:booking.id,readAt:null};
    const id = crypto.randomUUID();
    const {error} = await db.from('messages').insert({
        id, user_sub:booking.user_sub, sender:'OWNER', created_at:new Date().toISOString(),
        body:await encodeClientNotice(id,booking.user_sub,notice),
    });
    if(error) throw error;
}
function clientInbox(db, sub) {
    return db.from('messages').select(clientNoticeFields).eq('user_sub',sub).eq('sender','OWNER').like('body',clientNoticePattern);
}
export async function getClientBookingNotices(db, sub) {
    const {data,error} = await clientInbox(db,sub).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(50);
    if(error) throw error;
    const items = (await Promise.all((data || []).map(async item => {
        const value = await decodeClientNotice(item,sub);
        return value && noticeView(item,value);
    }))).filter(Boolean);
    return {items,unread:items.filter(item=>!item.readAt).length};
}
export async function markClientBookingNotice(db, sub, id) {
    const lookup = () => clientInbox(db,sub).eq('id',id).maybeSingle();
    const {data,error} = await lookup();
    if(error)throw error;
    const notice = await decodeClientNotice(data,sub);
    if(!notice)return null;
    if(notice.readAt)return noticeView(data,notice);
    const next={...notice,readAt:new Date().toISOString()};
    const body=await encodeClientNotice(id,sub,next);
    const {data:written,error:changed}=await db.from('messages').update({body}).eq('id',id).eq('user_sub',sub).eq('sender','OWNER').eq('body',data.body).select(clientNoticeFields).maybeSingle();
    if(changed)throw changed;
    if(written)return noticeView(written,next);
    const {data:current,error:refreshError}=await lookup();
    if(refreshError)throw refreshError;
    const latest=await decodeClientNotice(current,sub);
    return latest?.readAt ? noticeView(current,latest) : null;
}
