import {fireEvent,render,screen,waitFor} from '@testing-library/react';
import {beforeEach,expect,it,vi} from 'vitest';
import AttendancePrice from '@/imported/app/admin/attendance-price';
import Report from '@/imported/app/admin/attendance-extras-report';
import {attendanceExtraReport,parseMaterialQuantity} from '@/imported/lib/attendance-extras';
import {validateDraft} from '@/imported/app/admin/attendance-extra-items';

const {api}=vi.hoisted(()=>({api:vi.fn()}));
vi.mock('@/imported/api-client',()=>({apiFetch:api}));
vi.mock('@/imported/app/admin/api-base',()=>({useApiBase:()=>'/api/admin'}));
vi.mock('@/imported/app/site-context',()=>({useSite:()=>({modules:['estoque','insumos','financeiro']})}));
const catalog={products:[{id:'gel',name:'Gel',stock:2,unit_cents:2000},{id:'none',name:'Sem saldo',stock:0,unit_cents:1000}],supplies:[{id:'m',name:'Xampu',unit:'ml',stock_milli:40000}]};
const booking={id:'test-booking',date:'2026-12-09',time:'12:00',name:'Cliente Teste',price_cents:4500,price_variable:0,payment_method:'IN_PERSON',payment_status:'PENDING',status:'CONFIRMED',attendance_pricing:null};
beforeEach(()=>api.mockReset());

it('opens the integrated form, blocks a product above stock, and submits distinct consumption and service lines',async()=>{
 api.mockImplementation(async(path:string)=>Response.json(String(path||'').endsWith('/extras')?catalog:{ok:true}));
 const updated=vi.fn();
 render(<AttendancePrice booking={booking} updated={updated}/>);
 const summary=screen.getByText('Registrar valor final ou extra');
 const details=summary.closest('details')!;
 details.open=true;
 fireEvent(details,new Event('toggle'));
 fireEvent.click(await screen.findByRole('button',{name:'Adicionar produto'}));
 expect(screen.getByRole('option',{name:'Sem saldo · 0 un disponíveis'})).toBeDisabled();
 fireEvent.change(screen.getByLabelText('Produto'),{target:{value:'gel'}});
 fireEvent.change(screen.getByLabelText('Quantidade (un)'),{target:{value:'3'}});
 fireEvent.click(screen.getByRole('button',{name:'Salvar valor'}));
 expect(await screen.findByText('Estoque insuficiente: Gel.')).toBeVisible();
 expect(api.mock.calls.filter(([,o])=>o?.method==='PATCH')).toHaveLength(0);
 fireEvent.change(screen.getByLabelText('Quantidade (un)'),{target:{value:'1'}});
 fireEvent.click(screen.getByRole('button',{name:'Adicionar insumo extra'}));
 fireEvent.change(screen.getByLabelText('Insumo'),{target:{value:'m'}});
 fireEvent.change(screen.getByLabelText('Quantidade (ml)'),{target:{value:'15,5'}});
 fireEvent.click(screen.getByRole('button',{name:'Adicionar serviço avulso'}));
 fireEvent.change(screen.getByLabelText('Descrição do serviço avulso'),{target:{value:'Finalização especial'}});
 fireEvent.change(screen.getByLabelText('Valor do serviço avulso (R$)'),{target:{value:'15,00'}});
 expect(screen.getByText(/80,00/)).toBeVisible();
 fireEvent.click(screen.getByRole('button',{name:'Salvar valor'}));
 await waitFor(()=>expect(updated).toHaveBeenCalledTimes(1));
 const [,options]=api.mock.calls.find(([,o])=>o?.method==='PATCH')!;
 expect(JSON.parse(options.body)).toMatchObject({
    id:'test-booking',action:'attendance-items',service_cents:4500,
    items:[{kind:'product',id:'gel',quantity:1,unit_cents:2000},{kind:'supply',id:'m',quantity:15500},{kind:'service',label:'Finalização especial',cents:1500}],
 });
});
it('preserves access to already allocated quantities but rejects new duplicates',()=>{
 expect(parseMaterialQuantity('1,255')).toBe(1255);
 expect(parseMaterialQuantity('1,2559')).toBeNull();
 const old={items:[{kind:'product',id:'gel',quantity:1,unit_cents:1000,label:'Gel antigo'}]};
 const row={kind:'product',id:'gel',textQty:'3'};
 expect(validateDraft([row],catalog,old)).toMatchObject({cents:3000});
 expect(validateDraft([row,row],catalog,old)).toMatchObject({error:expect.stringContaining('uma única linha')});
});
it('shows a monthly breakdown without treating cancelled advances or consumption-only items as revenue',async()=>{
 const paid={...booking,payment_status:'PAID',attendance_pricing:{items:[
   {kind:'product',id:'gel',label:'Gel',unit:'un',quantity:1,cents:2000,cost_cents:800},
   {kind:'supply',id:'shampoo',label:'Xampu',unit:'ml',quantity:15500,cents:0,cost_cents:250},
   {kind:'service',label:'Finalização especial',quantity:1,cents:1500,cost_cents:0},
 ]}};
 const cancelled={...booking,id:'cancelled',name:'Outro teste',status:'CANCELLED',attendance_pricing:{extra_cents:999,extra_note:'Antigo'}};
 const result=attendanceExtraReport([paid,cancelled]);
 expect(result).toMatchObject({revenue:3500,paid:3500,products:2000,services:1500,cost:1050});
 expect(result.consumption).toHaveLength(2);
 api.mockImplementation(async()=>Response.json(result));
 render(<Report month="2026-12"/>);
 expect(await screen.findByText('Cliente Teste')).toBeVisible();
 expect(screen.getByText('Finalização especial')).toBeVisible();
 expect(screen.getByText(/15,5 ml.*2,50/)).toBeVisible();
 expect(api).toHaveBeenCalledWith('/api/admin/finance/extras?month=2026-12',expect.anything());
});
