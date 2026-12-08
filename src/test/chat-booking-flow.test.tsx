import {act,fireEvent,render,screen,within} from '@testing-library/react';
import {beforeEach,expect,it,vi} from 'vitest';
import ClientChat from '@/imported/app/cliente/chat';
import {bookingIntent,bookingsForRequest} from '@/imported/lib/chat-booking';
import {privateDispatch} from '@/lib/salon.server';

const mocks=vi.hoisted(()=>({api:vi.fn(),notify:vi.fn(),rpc:vi.fn()}));
vi.mock('@/imported/api-client',()=>({apiFetch:mocks.api}));
vi.mock('@/lib/salon-notifications.server',()=>({notifyChat:mocks.notify}));
vi.mock('@/integrations/supabase/client.server',()=>({supabaseAdmin:{rpc:mocks.rpc}}));
const booking={id:'b1',service_id:'s1',service_name:'Corte',date:'2099-12-08',time:'15:00',created_at:'2026-12-08T00:00:00Z',status:'CONFIRMED',payment_status:'PENDING'};
const message={id:'m1',sender:'CLIENT',body:'Quero cancelar meu horário',created_at:'2026-12-08T17:30:00Z'};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status});
const cancelled={ok:true,booking:{...booking,id:'b2',status:'CANCELLED'},receiptStored:true,message:{id:'receipt-cancel',sender:'SYSTEM',body:'Agendamento cancelado: Corte, 08/12/2099 às 16:00.',created_at:'2026-12-08T17:31:00Z'}};
const moved={ok:true,booking:{...booking,date:'2099-12-10',time:'09:30'},receiptStored:true,message:{id:'receipt-move',sender:'SYSTEM',body:'Agendamento reagendado para 10/12/2099 às 09:30.',created_at:'2026-12-08T17:31:00Z'}};


beforeEach(()=>{mocks.api.mockReset();mocks.notify.mockReset();mocks.rpc.mockReset();});

it('recognizes scheduling requests in Portuguese, but not negations or product cancellations',()=>{
 for(const s of ['Quero cancelar meu horário','Tem como reagendar?','Queria trocar a data do corte','Como peço o cancelamento do atendimento?'])
    expect(bookingIntent(s)).toBe(true);
 for(const s of ['Não quero cancelar.','Não precisa remarcar!','Quero cancelar a compra','Meu agendamento foi cancelado','Que horas abre?'])
    expect(bookingIntent(s)).toBe(false);
 expect(bookingsForRequest([booking,{...booking,id:'future-new',created_at:'2026-12-09T04:00:00Z'},{...booking,id:'cancelled',status:'CANCELLED'},{...booking,id:'past',date:'2025-01-01'}],message)).toEqual([booking]);
});
it('clears the duplicate draft while saving and enables actions only after actual save',async()=>{
 let finish!: (result:Response)=>void, generatedId='';
 mocks.api.mockImplementation(async (_path:string,opts?:{method?:string,body?:string})=>opts?.method==='POST'?new Promise<Response>(resolve=>{finish=resolve;generatedId=JSON.parse(opts.body!).message_id;}):reply([]));
 render(<ClientChat bookings={[booking]} />);
 const box=screen.getByRole('textbox',{name:'Sua mensagem'});
 fireEvent.change(box,{target:{value:message.body}});
 fireEvent.click(screen.getByRole('button',{name:'Enviar mensagem'}));
 expect(box).toHaveValue('');
 expect(box).toBeDisabled();
 expect(screen.getByText(message.body)).toBeVisible();
 expect(screen.queryByRole('button',{name:'Reagendar'})).not.toBeInTheDocument();
 await act(async()=>finish(reply({ok:true,message:{...message,id:generatedId}})));
 expect(screen.getByText('Mensagem enviada.')).toBeVisible();
 expect(screen.getByRole('button',{name:'Cancelar agendamento'})).toBeVisible();
});
it('restores a failed draft and reuses its id on retry without showing sent',async()=>{
 mocks.api.mockImplementation(async (_path:string,opts?:{method?:string})=>opts?.method==='POST'?reply({error:'Envio não aceito'},409):reply([]));
 render(<ClientChat bookings={[booking]} />);
 const box=screen.getByRole('textbox',{name:'Sua mensagem'}), send=screen.getByRole('button',{name:'Enviar mensagem'});
 fireEvent.change(box,{target:{value:message.body}});
 fireEvent.click(send);
 expect(await screen.findByText('Envio não aceito')).toBeVisible();
 expect(box).toHaveValue(message.body);
 fireEvent.click(send);
 await screen.findByText('Envio não aceito');
 const posts=mocks.api.mock.calls.filter(([,options])=>options?.method==='POST');
 expect(posts).toHaveLength(2);
 expect(JSON.parse(posts[0]![1].body).message_id).toBe(JSON.parse(posts[1]![1].body).message_id);
 expect(screen.queryByText('Mensagem enviada.')).not.toBeInTheDocument();
});
it('does not cancel or pick an appointment automatically when more than one matches',async()=>{
 mocks.api.mockImplementation(async (_path:string,opts?:{method?:string})=>opts?.method==='PATCH'?reply(cancelled):reply([message]));
 const updated=vi.fn();
 render(<ClientChat bookings={[booking,{...booking,id:'b2',time:'16:00'}]} updated={updated}/>);
 const choose=await screen.findByRole('combobox',{name:'Qual agendamento?'});
 expect(choose).toHaveValue('');
 expect(screen.queryByRole('button',{name:'Cancelar agendamento'})).not.toBeInTheDocument();
 fireEvent.change(choose,{target:{value:'b2'}});
 fireEvent.click(screen.getByRole('button',{name:'Cancelar agendamento'}));
 const dialog=await screen.findByRole('alertdialog');
 expect(mocks.api.mock.calls.filter(([,options])=>options?.method==='PATCH')).toHaveLength(0);
 fireEvent.click(within(dialog).getByRole('button',{name:'Cancelar agendamento'}));
 await screen.findByText(cancelled.message.body);
 expect(screen.getByText('Atualização da agenda')).toBeVisible();
 const [,options]=mocks.api.mock.calls.find(([,options])=>options?.method==='PATCH')!;
 expect(JSON.parse(options.body)).toMatchObject({id:'b2',action:'cancel',expected_time:'16:00'});
 expect(updated).toHaveBeenCalledWith(cancelled.booking);
});
it('keeps the reschedule draft private and sends only the selected proposal for approval',async()=>{
 const pending={...moved,booking,pending:true,message:{...moved.message,body:'Pedido enviado. Aguardando aprovação.'}};
 mocks.api.mockImplementation(async (path:string,opts?:{method?:string})=>path.includes('/availability?')?reply({times:['09:30']}):opts?.method==='PATCH'?reply(pending):reply([]));
 const updated=vi.fn();
 render(<ClientChat bookings={[booking]} updated={updated}/>);
 fireEvent.change(screen.getByRole('textbox',{name:'Sua mensagem'}),{target:{value:'Quero reagendar'}});
 fireEvent.click(screen.getByRole('button',{name:'Enviar mensagem'}));
 expect(mocks.api.mock.calls.some(([,o])=>o?.method==='POST')).toBe(false);
 fireEvent.change(await screen.findByLabelText('Nova data'),{target:{value:'2099-12-10'}});
 await screen.findByRole('option',{name:'09:30'});
 fireEvent.change(screen.getByLabelText('Horários disponíveis'),{target:{value:'09:30'}});
 fireEvent.click(screen.getByRole('button',{name:'Revisar pedido'}));
 const dialog=await screen.findByRole('alertdialog',{name:'Enviar pedido ao profissional?'});
 expect(mocks.api.mock.calls.filter(([,options])=>options?.method==='PATCH')).toHaveLength(0);
 fireEvent.click(within(dialog).getByRole('button',{name:'Enviar pedido'}));
 expect(await screen.findByText(pending.message.body)).toBeVisible();
 expect(updated).not.toHaveBeenCalled();
 const [path,options]=mocks.api.mock.calls.find(([,options])=>options?.method==='PATCH')!;
 expect(path).toBe('/api/chat/bookings');
 expect(JSON.parse(options.body)).toMatchObject({action:'reschedule',date:'2099-12-10',time:'09:30'});
});
function dbFor(role=false,bookings:Record<string,unknown>[]=[]){
 const saved={...message,body:'Olá'};
 return {
  auth:{getUser:async()=>({data:{user:{id:'client',email:'test@example.test'}}})},
  rpc:async()=>({data:role}),
  from:(table:string)=>{
   let rows = table==='bookings' ? bookings : [];
   const q={
    select:()=>q, upsert:()=>q,
    eq:(key:string,value:unknown)=>{rows=rows.filter(row=>row[key]===value);return q;},
    neq:(key:string,value:unknown)=>{rows=rows.filter(row=>row[key]!==value);return q;},
    maybeSingle:async()=>({data:table==='profiles'?{name:'Pessoa Teste',phone:'16999990000'}:table==='messages'?saved:rows[0]??null,error:null}),
    then:(resolve:(value:object)=>void)=>resolve({data:table==='settings'?[{key:'plan',value:'"premium"'}]:rows,error:null}),
   };
   return q;
  },
 };
}
it('responds after saving chat without waiting for background delivery on an edge request',async()=>{
 let resolve!: () => void;
 const deferred = new Promise<void>(done=>{resolve=done;});
 mocks.notify.mockReturnValue(deferred);
 const waitUntil=vi.fn<(task:Promise<void>)=>void>();
 try{
  const response=await privateDispatch({path:'/api/chat',method:'POST',body:{body:'Olá',message_id:'m1'}},{supabase:dbFor(),waitUntil});
  expect(response).toMatchObject({status:201,body:{message:{id:'m1',body:'Olá'}}});
  expect(waitUntil).toHaveBeenCalledTimes(1);
  expect(mocks.notify).toHaveBeenCalledWith('client','m1','CLIENT');
 }finally{resolve();}
 await waitUntil.mock.calls[0]?.[0];
});
it('does not allow switching the chat booking to a different client or bypassing admin permissions',async()=>{
 const body={sub:'client',id:'b1',action:'cancel',expected_date:booking.date,expected_time:booking.time,receipt_key:'23456789-abcd-1234-9abc-123456789012'};
 const other={...booking,user_sub:'different',professional_id:'00000000-0000-0000-0000-000000000000'};
 const data={path:'/api/admin/chat/bookings',method:'PATCH',body};
 expect((await privateDispatch(data,{supabase:dbFor(false,[other])})).status).toBe(403);
 expect((await privateDispatch(data,{supabase:dbFor(true,[other])})).status).toBe(404);
 expect((await privateDispatch(data,{supabase:dbFor(true,[{...other,user_sub:'client',professional_id:'other-salon-professional'}])})).status).toBe(404);
 expect(mocks.rpc).not.toHaveBeenCalled();
});

it('recognizes a saved message when the network dropped the send response instead of sending it again',async()=>{
 let stored: typeof message|undefined;
 mocks.api.mockImplementation(async (_path:string,opts?:{method?:string,body?:string})=>{
   if(opts?.method==='POST'){
     const request=JSON.parse(opts.body!);
     stored={...message,id:request.message_id,body:request.body};
     return reply({error:'Failed to fetch'},500);
   }
   return reply(stored?[stored]:[]);
 });
 render(<ClientChat/>);
 fireEvent.change(screen.getByRole('textbox',{name:'Sua mensagem'}),{target:{value:'Mensagem de teste'}});
 fireEvent.click(screen.getByRole('button',{name:'Enviar mensagem'}));
 expect(await screen.findByText('Mensagem enviada.')).toBeVisible();
 expect(screen.getAllByText('Mensagem de teste')).toHaveLength(1);
 expect(mocks.api.mock.calls.filter(([,options])=>options?.method==='POST')).toHaveLength(1);
});
it('keeps the draft and makes a manual retry use the same ID when the network cannot confirm',async()=>{
 mocks.api.mockImplementation(async (_path:string,opts?:{method?:string})=>opts?.method==='POST'?reply({error:'Failed to fetch'},500):reply([]));
 render(<ClientChat/>);
 const box=screen.getByRole('textbox',{name:'Sua mensagem'}), send=screen.getByRole('button',{name:'Enviar mensagem'});
 fireEvent.change(box,{target:{value:'Mensagem sem confirmação'}});
 fireEvent.click(send);
 const status='Não consegui confirmar o envio. Seu texto foi preservado; tente enviar novamente.';
 expect(await screen.findByText(status)).toBeVisible();
 expect(box).toHaveValue('Mensagem sem confirmação');
 expect(screen.queryByText('Failed to fetch')).not.toBeInTheDocument();
 fireEvent.click(send);
 await screen.findByText(status);
 const [first,second]=mocks.api.mock.calls.filter(([,options])=>options?.method==='POST');
 expect(JSON.parse(first![1].body).message_id).toBe(JSON.parse(second![1].body).message_id);
});

it('continues to show the saved receipt after reopening the chat, without reopening the old request',async()=>{
 mocks.api.mockImplementation(async()=>reply([message,moved.message]));
 render(<ClientChat bookings={[booking]}/>);
 expect(await screen.findByText(moved.message.body)).toBeVisible();
 expect(screen.queryByRole('button',{name:'Reagendar'})).not.toBeInTheDocument();
});

it('shows the real agenda result even if the chat receipt could not be saved',async()=>{
 const updated=vi.fn();
 mocks.api.mockImplementation(async (_path:string,opts?:{method?:string})=>opts?.method==='PATCH'?reply({...cancelled,receiptStored:false,message:null}):reply([message]));
 render(<ClientChat bookings={[booking]} updated={updated}/>);
 fireEvent.click(await screen.findByRole('button',{name:'Cancelar agendamento'}));
 fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button',{name:'Cancelar agendamento'}));
 expect(await screen.findByText('Agendamento cancelado. Não foi possível registrar a confirmação no chat.')).toBeVisible();
 expect(updated).toHaveBeenCalledWith(cancelled.booking);
});
