export const maxAttendanceCents = 10000000;

export function parseAttendanceMoney(value) {
    const raw = String(value ?? '').trim();
    if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(raw)) return null;
    const [whole, decimal = ''] = raw.replace(/\./g, '').split(',');
    const cents = Number(whole) * 100 + Number(decimal.padEnd(2, '0'));
    return Number.isSafeInteger(cents) && cents <= maxAttendanceCents ? cents : null;
}

export function reservedAttendancePrice(booking) {
    return {
        cents: booking.attendance_pricing?.reserved_cents ?? booking.price_cents,
        variable: booking.attendance_pricing?.reserved_variable ?? Boolean(booking.price_variable),
    };
}

export function attendanceValue(booking, input, version) {
    if (booking.status === 'CANCELLED' || booking.completion_id || booking.payment_method !== 'IN_PERSON' || booking.payment_status === 'PAID')
        return { error: 'Este atendimento não permite alterar o valor.', status: 409 };
    const previous = booking.attendance_pricing;
    if ((input.version ?? null) !== (previous?.version ?? null))
        return { error: 'O valor foi alterado em outra tela. Atualize a agenda antes de salvar.', status: 409 };
    const reserved = reservedAttendancePrice(booking);
    // Fixed-price appointments use their original booked amount even if a different
    // amount is supplied. Variable services require an explicit negotiated value.
    const service = reserved.variable ? input.service_cents : reserved.cents;
    const { extra_cents: extra = 0 } = input;
    const note = typeof input.extra_note === 'string' ? input.extra_note.trim() : '';
    if (![service, extra].every(n => Number.isInteger(n) && n >= 0) || service <= 0 || service + extra > maxAttendanceCents)
        return { error: 'Informe valores válidos para o serviço e os extras.', status: 400 };
    if (note.length > 120 || (extra > 0 && !note))
        return { error: 'Descreva o extra em até 120 caracteres.', status: 400 };
    return {
        price_cents: service + extra,
        price_variable: 0,
        attendance_pricing: {
            version,
            reserved_cents: reserved.cents,
            reserved_variable: reserved.variable,
            service_cents: service,
            extra_cents: extra,
            extra_note: extra > 0 ? note : '',
        },
    };
}
