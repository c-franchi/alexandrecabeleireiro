import { describe, expect, it } from 'vitest';
import { attendanceValue, parseAttendanceMoney } from '@/imported/lib/attendance-pricing';

const booking = { price_cents: 4500, price_variable: 0, payment_method: 'IN_PERSON', payment_status: 'PENDING', status: 'CONFIRMED', attendance_pricing: null };

describe('valor do atendimento', () => {
    it('parses BRL without silently treating a decimal period as thousands', () => {
        expect(['45', '12,5', '1.250,30', '0'].map(parseAttendanceMoney)).toEqual([4500, 1250, 125030, 0]);
        expect(['', '45.50', '-1', '10,000', '1e2', '100000,01'].map(parseAttendanceMoney)).toEqual(Array(6).fill(null));
    });
    it('keeps the quoted amount and combines service and a described extra', () => {
        const change = attendanceValue(booking, { service_cents: 4500, extra_cents: 2000, extra_note: ' Pomada ' }, 'a');
        expect(change).toEqual({ price_cents: 6500, price_variable: 0, attendance_pricing: { version: 'a', reserved_cents: 4500, reserved_variable: false, service_cents: 4500, extra_cents: 2000, extra_note: 'Pomada' } });
        expect(change).not.toHaveProperty('payment_status');
        expect(attendanceValue({ ...booking, ...change }, { service_cents: 4000, version: 'a' }, 'b').attendance_pricing).toMatchObject({ reserved_cents: 4500, extra_cents: 0, extra_note: '' });
        expect(attendanceValue({ ...booking, ...change }, { service_cents: 4000 }, 'b').status).toBe(409);
    });
    it('prioritizes the booked fixed price when no extra was added', () => {
        expect(attendanceValue(booking, { service_cents: 100 }, 'a')).toMatchObject({ price_cents: 4500, attendance_pricing: { service_cents: 4500, extra_cents: 0 } });
        expect(attendanceValue(booking, { service_cents: 9999, extra_cents: 1200, extra_note: 'Barba' }, 'a')).toMatchObject({ price_cents: 5700 });
    });
    it('distinguishes a blank quote from a starting price', () => {
        for (const price_cents of [0, 6000])
            expect(attendanceValue({ ...booking, price_cents, price_variable: 1 }, { service_cents: 8000 }, 'a')).toMatchObject({ price_cents: 8000, price_variable: 0, attendance_pricing: { reserved_cents: price_cents, reserved_variable: true } });
    });
    it('rejects adjustments for prepaid, paid, cancelled and completed appointments', () => {
        for (const patch of [{ payment_method: 'PIX' }, { payment_status: 'PAID' }, { status: 'CANCELLED' }, { completion_id: 'completed' }])
            expect(attendanceValue({ ...booking, ...patch }, { service_cents: 4500 }, 'a').status).toBe(409);
    });
    it('rejects missing descriptions, negative or imprecise amounts, and total overflow', () => {
        for (const input of [{ service_cents: 4500, extra_cents: 20 }, { service_cents: 45.5 }, { service_cents: 0 }, { service_cents: 4500, extra_cents: -1 }, { service_cents: 10000000, extra_cents: 1, extra_note: 'X' }, { service_cents: 4500, extra_cents: 1, extra_note: 'X'.repeat(121) }])
            expect(attendanceValue({ ...booking, price_variable: 1 }, input, 'a').status).toBe(400);
    });
});
