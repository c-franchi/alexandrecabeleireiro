import { describe, expect, it } from 'vitest';
import { canUse, canOpenSection, requiredPlanFor, planFrom } from '@/imported/lib/plans';
describe('plan modules', () => {
  it('agenda plan excludes stock, store and finance', () => {
    expect(canUse('agenda', 'agenda')).toBe(true);
    expect(canUse('agenda', 'estoque')).toBe(false);
    expect(canUse('agenda', 'loja')).toBe(false);
    expect(canUse('agenda', 'financeiro')).toBe(false);
  });
  it('gestao adds stock, store and finance but not supplies or team', () => {
    expect(canUse('gestao', 'estoque')).toBe(true);
    expect(canUse('gestao', 'financeiro')).toBe(true);
    expect(canUse('gestao', 'insumos')).toBe(false);
    expect(canOpenSection('gestao', 'usuarios')).toBe(false);
  });
  it('premium unlocks supplies and team', () => {
    expect(canUse('premium', 'insumos')).toBe(true);
    expect(canUse('premium', 'equipe')).toBe(true);
  });
  it('locked sections name the cheapest plan that unlocks them', () => {
    expect(requiredPlanFor('financeiro')).toBe('gestao');
    expect(requiredPlanFor('insumos')).toBe('premium');
  });
  it('reads the plan setting first', () => {
    expect(planFrom({ plan: 'agenda', installation_license: { plan: 'premium' } })).toBe('agenda');
    expect(planFrom({})).toBe('agenda');
    expect(planFrom({ plan: 'gestao' })).toBe('gestao');
    expect(planFrom({ plan: 'nada' })).toBe('agenda');
  });
  it('an unknown plan never unlocks paid modules', () => {
    expect(canUse('nada', 'financeiro')).toBe(false);
    expect(canUse('nada', 'insumos')).toBe(false);
    expect(canUse('nada', 'agenda')).toBe(true);
  });
});
