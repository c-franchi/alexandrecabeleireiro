import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {privateDispatch} from '@/lib/salon.server';
import {dayInSalon} from '@/imported/lib/booking';

type Data=Record<string,unknown>;
const m=vi.hoisted(()=>({from:vi.fn(),rpc:vi.fn(),notify:vi.fn(),notices:vi.fn()}));
vi.mock('@/integrations/supabase/client.server',()=>({supabaseAdmin:{from:m.from,rpc:m.rpc}}));
vi.mock('@/lib/salon-notifications.server',()=>({notifyChat:m.notify,notifyBooking:async()=>{},recordOwnerNotice:m.notices,deliverOwnerNotifications:async()=>{}}));
const MAIN='00000000-0000-0000-0000-000000000000', id='book-1', sub='customer-a';
const key='a2345678-1234-1234-1234-123456789012';
let store:Record<string,Data[]>, later:string, slot:string[];
const req=(path:string,method:string,body:Data,admin=false,account=sub)=>privateDispatch({path,method,body},{supabase:{
    from:m.from,auth:{getUser:async()=>({data:{user:{id:admin?'admin':account,email:'test@example.test'}}})},
    rpc:async(name:string)=>({data:name==='has_role'?admin:name==='salon_occupancy'?slot.map(slot=>({slot})):null,error:null})
}});
const reschedule=()=>({id,action:'reschedule',receipt_key:key,expected_date:dayInSalon(),expected_time:'20:00',date:later,time:'14:00'});
function builder(table:string){
 const records=store[table]||[], filters:Array<(row:Data)=>boolean>=[];
 let mode='', values:Data={};
 const q={
  select:()=>q, eq:(key:string,value:unknown)=>{filters.push(row=>row[key]===value);return q;},
  like:(key:string,value:string)=>{filters.push(row=>String(row[key]).startsWith(value.slice(0,-1)));return q;},
  not:(key:string,_op:string,value:string)=>{filters.push(row=>!String(row[key]).startsWith(value.slice(0,-1)));return q;},
  neq:(key:string,value:unknown)=>{filters.push(row=>row[key]!==value);return q;},
  is:(key:string,value:unknown)=>q.eq(key,value), order:()=>q,limit:()=>q,
  upsert:(item:Data)=>{mode='insert';values=item;return q;},
  insert:(item:Data)=>q.upsert(item),
  update:(item:Data)=>{mode='update';values=item;return q;},
  maybeSingle:async()=>({data:run()[0]??null,error:null}),
  then:(resolve:(value:Data)=>void)=>resolve({data:run(),error:null}),
 };
 function run(){
   if(mode==='insert'){if(records.some(row=>row['id']===values['id']))return [];records.push(values);return [values];}
   const result=records.filter(row=>filters.every(filter=>filter(row)));
   if(mode==='update')result.forEach(row=>Object.assign(row,values));
   return result.map(row=>({...row}));
 }
 return q;
}
beforeEach(()=>{
 vi.clearAllMocks();m.notify.mockResolvedValue(undefined);m.notices.mockResolvedValue(undefined);vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY','test-only-signature');vi.useFakeTimers();vi.setSystemTime(new Date('2026-12-08T12:00:00Z'));later='2026-12-09';slot=[];
 const service={id:'svc',name:'Corte',active:1,professional_id:MAIN,duration_min:30};
 store={
  bookings:[{id,user_sub:sub,professional_id:MAIN,service_id:'svc',date:dayInSalon(),time:'20:00',status:'CONFIRMED',payment_status:'PENDING',services:service}],
  services:[service],messages:[],profiles:[{id:sub,name:'Cliente Teste',phone:'16999990000'},{id:'admin',name:'Profissional Teste',phone:'16999990000'},{id:'customer-b',name:'Outro Cliente',phone:'16999990000'}],
  settings:[{key:'plan',value:'"premium"'},{key:'schedule',value:JSON.stringify({'3':['08:00','21:00']})},{key:'booking_rules',value:'{"minHours":0,"maxDays":60,"cancelHours":0}'},{key:'closed_interval',value:'{"enabled":false,"start":"11:30","end":"14:00"}'}],
 };
 m.from.mockImplementation(builder);
 m.rpc.mockImplementation(async(name:string,b:Data)=>{
  if(name==='salon_change_booking'){
   const booking=store['bookings']![0]!;
   if(b['_action']==='cancel')booking['status']='CANCELLED';
   else Object.assign(booking,{date:b['_date'],time:b['_time']});
  }
  return {data:null,error:null};
 });
});
afterEach(()=>{vi.useRealTimers();vi.unstubAllEnvs();});

it('never forwards a text-only reschedule request, including from an older client',async()=>{
 const result=await req('/api/chat','POST',{body:'Queria remarcar meu agendamento',message_id:key});
 expect(result).toMatchObject({status:409,body:{code:'PICK_RESCHEDULE_SLOT'}});
 expect(store['messages']).toHaveLength(0);
 expect(m.notify).not.toHaveBeenCalled();
 expect(m.rpc).not.toHaveBeenCalled();
});
it('moves the booking directly, sends the ordinary notice and leaves a receipt in the conversation',async()=>{
 const result=await req('/api/chat/bookings','PATCH',reschedule());
 expect(result).toMatchObject({status:200,body:{booking:{date:later,time:'14:00'},receiptStored:true,message:{sender:'SYSTEM'}}});
 expect(store['bookings']?.[0]).toMatchObject({date:later,time:'14:00'});
 expect(m.rpc).toHaveBeenCalledWith('salon_change_booking',expect.objectContaining({_action:'reschedule',_date:later,_time:'14:00',_slots:['14:00','14:15']}));
 expect(m.notices).toHaveBeenCalledWith(expect.any(String),'Agendamento remarcado',expect.any(String));
 expect(m.notify).not.toHaveBeenCalled();
 expect((await req('/api/chat','GET',{})).body).toEqual([expect.objectContaining({sender:'SYSTEM',body:expect.stringContaining('para 09/12/2026 às 14:00')})]);
 expect((await req('/api/chat/bookings','PATCH',reschedule())).status).toBe(200);
 expect(m.rpc).toHaveBeenCalledTimes(1);
});
it('keeps the original booking when the chosen time was taken before saving',async()=>{
 slot=['14:00'];
 const result=await req('/api/chat/bookings','PATCH',reschedule());
 expect(result.status).toBe(409);
 expect(store['bookings']?.[0]).toMatchObject({date:dayInSalon(),time:'20:00'});
 expect(store['messages']).toHaveLength(0);
 expect(m.rpc).not.toHaveBeenCalled();
 expect(m.notices).not.toHaveBeenCalled();
});
it('reports conflict if another reservation wins the same slot at the moment of writing',async()=>{
 m.rpc.mockResolvedValueOnce({data:null,error:{code:'23505'}});
 const result=await req('/api/chat/bookings','PATCH',reschedule());
 expect(result).toMatchObject({status:409,body:{error:expect.stringContaining('Seu horário anterior foi mantido')}});
 expect(store['bookings']?.[0]).toMatchObject({date:dayInSalon(),time:'20:00'});
 expect(store['messages']).toHaveLength(0);
});
it('still cancels with the usual notice and no approval workflow',async()=>{
 const result=await req('/api/chat/bookings','PATCH',{id,action:'cancel',expected_date:dayInSalon(),expected_time:'20:00',receipt_key:key});
 expect(result).toMatchObject({status:200,body:{booking:{status:'CANCELLED'},receiptStored:true}});
 expect(m.rpc).toHaveBeenCalledWith('salon_change_booking',expect.objectContaining({_action:'cancel'}));
 expect(m.notices).toHaveBeenCalledWith(expect.any(String),'Agendamento cancelado',expect.any(String));
});
it('never applies a historic approval from a stale app',async()=>{
 const result=await req('/api/admin/chat/reschedules','PATCH',{id,sub,action:'approve'},true);
 expect(result.status).toBe(410);
 expect(m.rpc).not.toHaveBeenCalled();
});

it('records a professional calendar change in the correct client inbox and keeps the notice out of chat',async()=>{
 const edit=await req('/api/admin/bookings','PATCH',{id,action:'edit',service_id:'svc',date:later,time:'14:00',name:'Cliente Teste',phone:'16999990000'},true);
 expect(edit.status).toBe(200);
 const feed=await req('/api/cliente/notifications','GET',{});
 expect(feed).toMatchObject({status:200,body:{unread:1,items:[{title:'Horário do agendamento alterado',detail:'Corte: de 08/12/2026 às 20:00 para 09/12/2026 às 14:00.',bookingId:id,readAt:null}]}});
 const notice=feed.body.items[0];
 expect(await req('/api/cliente/notifications','GET',{},false,'customer-b')).toMatchObject({status:200,body:{items:[],unread:0}});
 expect((await req('/api/cliente/notifications','PATCH',{id:notice.id},false,'customer-b')).status).toBe(404);
 expect((await req('/api/chat','GET',{})).body).toEqual([]);
 expect(await req('/api/cliente/notifications','PATCH',{id:notice.id})).toMatchObject({status:200,body:{item:{readAt:expect.any(String)}}});
 expect(await req('/api/cliente/notifications','GET',{})).toMatchObject({status:200,body:{unread:0,items:[{readAt:expect.any(String)}]}});
});
it('does not create a schedule alert when the professional only edits the name and phone',async()=>{
 const service=store['services']?.[0]!;
 service['id']='svc';
 store['settings']?.push({key:'schedule',value:'{"2":["08:00","21:00"]}'});
 const edit=await req('/api/admin/bookings','PATCH',{id,action:'edit',service_id:'svc',date:dayInSalon(),time:'20:00',name:'Nome corrigido',phone:'16999990000'},true);
 expect(edit.status).toBe(200);
 expect(await req('/api/cliente/notifications','GET',{})).toMatchObject({status:200,body:{unread:0,items:[]}});
});
