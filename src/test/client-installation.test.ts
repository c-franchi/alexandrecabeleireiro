import {afterEach, describe, expect, it, vi} from 'vitest';
import installation from '@/imported/config/installation.json';
import brand from '@/imported/config/brand.json';
import {availableTimes, servicePriceLabel, occupiedSlotsFor} from '@/imported/lib/booking';
import {canManagePlan} from '@/lib/platform-policy';

describe('client installation', () => {
  afterEach(() => vi.useRealTimers());
  const schedule: Record<string, [string, string] | null> = {};
  for (const [day, range] of Object.entries(installation.schedule)) {
    if (range === null) schedule[day] = null;
    else if (range[0] && range[1]) schedule[day] = [range[0], range[1]];
  }
  const expected = [
    ['Corte Masculino',4500,45,0], ['Corte Feminino',6000,45,0],
    ['Corte e Escova',9000,60,1], ['Escova',6000,60,1],
    ['Aplicação de Coloração (mão de obra sem escova)',6000,60,0],
    ['Coloração sem Escova',0,60,1], ['Progressiva',0,180,1],
    ['Selante ou Botox',0,150,1], ['Luzes',0,210,1],
  ];
  for (const [name,price,duration,variable] of expected) {
    it(`configures ${name}`, () => {
      expect(installation.services.find(s => s.name === name)).toMatchObject({price_cents:price,duration_min:duration,price_variable:variable,active:1});
    });
  }
  it('starts on Agenda', () => expect(installation.plan).toBe('agenda'));
  it('presents 26 years of experience', () => expect(brand.yearsExperience).toBe(26));
  it('opens Monday through Saturday 08:00 to 19:00, without a midday closure', () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date('2026-11-28T04:30:00Z'));
    for (const date of ['2026-11-30','2026-12-01','2026-12-02','2026-12-03','2026-12-04','2026-12-05']) {
      const times = availableTimes(date,45,schedule,new Set(),undefined,null,installation.closed_interval);
      expect(times[0]).toBe('08:00'); expect(times.at(-1)).toBe('18:15'); expect(times).toContain('12:00');
      expect(times[1]).toBe('08:15');
    }
  });
  it('closes Sunday', () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date('2026-11-28T04:30:00Z'));
    expect(availableTimes('2026-11-29',45,schedule,new Set(),undefined,null,installation.closed_interval)).toEqual([]);
  });
  it('blocks every 15-minute slot of a long service', () => {
    expect(occupiedSlotsFor('08:00',210)).toHaveLength(14);
    expect(occupiedSlotsFor('08:00',210).at(-1)).toBe('11:15');
  });
  it('preserves the evaluated starting price without treating it as fixed', () => {
    expect(servicePriceLabel({price_cents:9000,price_variable:1})).toMatch(/^A partir de .*90,00$/);
    expect(servicePriceLabel({price_cents:6000,price_variable:1})).toMatch(/^A partir de .*60,00$/);
  });
  it('only a verified platform manager can change plans', () => {
    expect(canManagePlan({email:'neifranchi@gmail.com',email_confirmed_at:'2026-11-28'},true)).toBe(true);
    expect(canManagePlan({email:'alexmouramark03@gmail.com',email_confirmed_at:'2026-11-28'},true)).toBe(false);
    expect(canManagePlan({email:'neifranchi@gmail.com'},true)).toBe(false);
    expect(canManagePlan({email:'neifranchi@gmail.com',email_confirmed_at:'2026-11-28'},false)).toBe(false);
    expect(canManagePlan(null,true)).toBe(false);
  });
});