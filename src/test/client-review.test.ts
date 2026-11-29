import { describe, expect, it } from 'vitest';
import { serviceDone, reviewLink } from '@/imported/app/cliente/content';
describe('avaliação Google após atendimento', () => {
  const now = new Date('2026-11-29T12:00:00-03:00').getTime();
  it('aparece só para atendimento já passado e não cancelado', () => {
    expect(serviceDone({ date: '2026-11-28', time: '10:00', status: 'CONFIRMED' }, now)).toBe(true);
    expect(serviceDone({ date: '2026-11-30', time: '10:00', status: 'CONFIRMED' }, now)).toBe(false);
    expect(serviceDone({ date: '2026-11-28', time: '10:00', status: 'CANCELLED' }, now)).toBe(false);
  });
  it('usa o link configurado quando existe', () => {
    expect(reviewLink({ reviewUrl: 'https://g.page/r/x/review', name: 'A' })).toBe('https://g.page/r/x/review');
  });
});
