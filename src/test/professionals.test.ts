import { describe, expect, it } from 'vitest';
import { professionalTarget } from '@/imported/lib/professional-host';
describe('professional page address', () => {
  it('maps a subdomain of the main site to that professional', () => { expect(professionalTarget('joao.alexandrecabeleireiro.com.br')).toEqual({ slug: 'joao' }); });
  it('keeps the salon on its own domain and www', () => { expect(professionalTarget('alexandrecabeleireiro.com.br')).toBeNull(); expect(professionalTarget('www.alexandrecabeleireiro.com.br')).toBeNull(); });
  it('treats a separate domain as a possible own domain', () => { expect(professionalTarget('www.joaobarber.com.br')).toEqual({ host: 'www.joaobarber.com.br' }); });
  it('never treats preview hosts as a professional', () => { expect(professionalTarget('alexandrecabeleireiro.lovable.app')).toBeNull(); expect(professionalTarget('alexandrecabeleireiro.workers.dev')).toBeNull(); expect(professionalTarget('alexandrecabeleireiro.pages.dev')).toBeNull(); expect(professionalTarget('localhost:8080')).toBeNull(); });
});
