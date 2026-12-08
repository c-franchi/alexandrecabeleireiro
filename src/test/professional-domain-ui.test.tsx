import {fireEvent,render,screen,within} from '@testing-library/react';
import {beforeEach,expect,it,vi} from 'vitest';
import ProfessionalsPanel from '@/imported/app/admin/professionals-panel';
import DomainRequest from '@/imported/app/profissional/domain-request';

const {api}=vi.hoisted(()=>({api:vi.fn()}));
vi.mock('@/imported/api-client',()=>({apiFetch:api}));
const pro={id:'6a89f10f-62f7-417b-ae9f-076150f29511',name:'Talita',slug:'talita',invite_email:'talita@example.test',active:true,domainRequest:null,custom_domain:null};
beforeEach(()=>{
 api.mockReset();
 api.mockImplementation(async (path:string, options?:{method?:string})=>Response.json(
  options?.method==='POST'?{request:{desiredDomain:'www.talita.com.br',emailStatus:'FAILED',resolvedAt:null}}
  :path==='/api/admin/professionals'?[pro]:{domain:'',request:null}
 ));
});

it('lets the usual team admin request a domain but not configure or save it',async()=>{
 render(<ProfessionalsPanel/>);
 expect(await screen.findByRole('button',{name:'Solicitar domínio ao desenvolvedor'})).toBeVisible();
 expect(screen.queryByText('Configurar domínio (desenvolvedor)')).not.toBeInTheDocument();
 expect(screen.queryByRole('button',{name:'Salvar domínio'})).not.toBeInTheDocument();
 const row=screen.getByText('Talita').closest('li')!;
 fireEvent.change(within(row).getByLabelText('Domínio desejado (opcional)'),{target:{value:'www.talita.com.br'}});
 fireEvent.click(within(row).getByRole('button',{name:'Solicitar domínio ao desenvolvedor'}));
 expect(await screen.findByText(/pedido registrado no painel do desenvolvedor/i)).toBeVisible();
 expect(screen.getByText(/aguardando configuração pelo desenvolvedor/i)).toBeVisible();
 const [path,opts]=api.mock.calls.find(([,value])=>value?.method==='POST')!;
 expect(path).toBe('/api/admin/professionals/domain-request');
 expect(JSON.parse(opts.body)).toEqual({id:pro.id,domain:'www.talita.com.br'});
});
it('shows the developer-only configuration control with the DNS check',async()=>{
 render(<ProfessionalsPanel isPlatformAdmin/>);
 const toggle=await screen.findByText('Configurar domínio (desenvolvedor)');
 fireEvent.click(toggle);
 fireEvent.change(screen.getByLabelText('Domínio próprio da página'),{target:{value:'www.talita.com.br'}});
 expect(screen.getByRole('button',{name:'Salvar domínio'})).toBeDisabled();
 fireEvent.click(screen.getByLabelText('DNS e hospedagem configurados'));
 expect(screen.getByRole('button',{name:'Salvar domínio'})).toBeEnabled();
});
it('sends the professional profile request without any profile identifier supplied by the browser',async()=>{
 render(<DomainRequest/>);
 fireEvent.change(screen.getByLabelText('Domínio desejado (opcional)'),{target:{value:'www.talita.com.br'}});
 fireEvent.click(screen.getByRole('button',{name:'Solicitar domínio ao desenvolvedor'}));
 expect(await screen.findByText(/aguardando configuração pelo desenvolvedor/i)).toBeVisible();
 const [path,opts]=api.mock.calls.find(([,value])=>value?.method==='POST')!;
 expect(path).toBe('/api/pro/domain-request');
 expect(JSON.parse(opts.body)).toEqual({domain:'www.talita.com.br'});
});
