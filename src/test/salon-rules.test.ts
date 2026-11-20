import {describe,it,expect,vi,afterEach} from 'vitest';
import {availableTimes,defaultBookingRules,defaultClosedInterval,occupiedSlotsFor,validBlocks,servicePriceLabel} from '@/imported/lib/booking';
import {parseMoneyCents} from '@/imported/lib/inventory-operations';
describe('Imported salon rules',()=>{
 afterEach(()=>vi.useRealTimers());
 it('preserves 2 hour booking notice, 60 day horizon and 12 hour cancellation notice',()=>{expect(defaultBookingRules).toEqual({minHours:2,maxDays:60,cancelHours:12});});
 it('preserves the 11:30 to 14:00 closed interval',()=>{vi.useFakeTimers();vi.setSystemTime(new Date('2026-11-20T12:00:00Z'));const times=availableTimes('2026-11-21',30,{'6':['09:00','18:00']},new Set());expect(defaultClosedInterval).toEqual({enabled:true,start:'11:30',end:'14:00'});expect(times).toContain('11:00');expect(times).not.toContain('11:15');expect(times).not.toContain('13:45');expect(times).toContain('14:00');});
 it('uses occupied 15 minute blocks and permits unblocked processing intervals',()=>{const blocks=[{start_min:0,duration_min:30,blocked:true},{start_min:30,duration_min:30,blocked:false},{start_min:60,duration_min:30,blocked:true}];expect(validBlocks(blocks,90)).toBe(true);expect(occupiedSlotsFor('09:00',90,blocks)).toEqual(['09:00','09:15','10:00','10:15']);});
 it('preserves quoted-price services',()=>{expect(servicePriceLabel({price_cents:0,price_variable:1})).toBe('Valor a combinar');});
 it('parses both source decimal money formats without multiplying by 100 twice',()=>{expect(parseMoneyCents('35.00')).toBe(3500);expect(parseMoneyCents('1.235,50')).toBe(123550);expect(parseMoneyCents('-1')).toBeNull();});
});
