import { salonTimeStamp } from './booking';

export function bookingIntentKind(body = '') {
    const text = body.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    for (const sentence of text.split(/[.!?;\n]+/u)) {
        if (/\b(?:nao\s+(?:quero|queria|pretendo|vou|precis[ao]|desejo|gostaria|e para)|nunca|sem|desisti)\b[^,]{0,38}\b(?:cancelar|cancelamento|desmarcar|reagendar|remarcar|reagendamento|remarcacao|mudar|trocar)\b/u.test(sentence)) continue;
        if (/\b(?:cancelar|desmarcar|cancelamento|reagendar|remarcar|reagendamento|remarcacao)\b|\b(?:mudar|trocar|alterar)\b[^,]{0,30}\b(?:horario|data|agendamento|reserva)\b/u.test(sentence)) {
            if (/\b(?:pagamento|pedido|compra|produto|assinatura|conta)\b/u.test(sentence) && !/\b(?:horario|agendamento|reserva|atendimento|corte)\b/u.test(sentence)) continue;
            const requestsNewTime=/\b(?:reagend(?:ar|amento)|remarc(?:ar|acao)|(?:mudar|trocar|alterar)\b[^,]{0,30}\b(?:horario|data|agendamento|reserva))\b/u.test(sentence);
            return requestsNewTime ? 'reschedule' : 'cancel';
        }
    }
    return null;
}
export function bookingIntent(body) { return Boolean(bookingIntentKind(body)); }

export function activeBookingRequest(messages) {
    const requestIndex = messages.findLastIndex(message => message.sender === 'CLIENT');
    const latestClient = messages[requestIndex];
    if (latestClient && messages.slice(requestIndex + 1).some(message => message.sender === 'SYSTEM')) return null;
    return latestClient && !latestClient.pending && bookingIntentKind(latestClient.body)==='cancel' ? latestClient : null;
}

export function bookingsForRequest(bookings, request, time = Date.now()) {
    if (!request) return [];
    const requestedAt = Date.parse(request.created_at);
    return bookings.filter(booking => booking.status !== 'CANCELLED'
        && salonTimeStamp(booking.date, booking.time.slice(0,5)) > time
        && (!booking.created_at || Date.parse(booking.created_at) <= requestedAt))
        .sort((a, b) => salonTimeStamp(a.date, a.time.slice(0,5)) - salonTimeStamp(b.date, b.time.slice(0,5)));
}
