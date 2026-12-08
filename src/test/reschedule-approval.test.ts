import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {privateDispatch} from '@/lib/salon.server';
import {dayInSalon} from '@/imported/lib/booking';
import {decodeRescheduleRequest} from '@/lib/chat-booking-receipt.server';

type Data=Record<string,unknown>;
const m=vi.hoisted(()=>({from:vi.fn(),rpc:vi.fn(),notify:vi.fn(),notices:vi.fn()}));
vi.mock('@/integrations/supabase/client.server',()=>({supabaseAdmin:{from:m.from,rpc:m.rpc}}));
vi.mock('@/lib/salon-notifications.server',()=>({notifyChat:m.notify,notifyBooking:async()=>{},recordOwnerNotice:m.notices,deliverOwnerNotifications:async()=>{}}));
const MAIN='00000000-0000-0000-0000-000000000000', id='book-1', sub='customer-a';
const key='a2345678-1234-1234-1234-123456789012';
let store:Record<string,Data[]>, later:string, slot:string[];
const req=(path:string,method:string,body:Data,admin=false)=>privateDispatch({path,method,body},{supabase:{
    from:m.from,auth:{getUser:async()=>({data:{user:{id:admin?'admin':sub,email:'test@example.test'}}})},
    rpc:async(name:string)=>({data:name==='has_role'?admin:name==='salon_occupancy'?slot.map(slot=>({slot})):null,error:null})
}});
const reschedule=()=>({id,action:'reschedule',expected_date:dayInSalon(),expected_time:'20:00',date:later,time:'14:00'});
function builder(table:string){
 const records=store[table]||[], filters:Array<(row:Data)=>boolean>=[];
 let mode='', values:Data={};
 const q={
  select:()=>q, eq:(key:string,value:unknown)=>{filters.push(row=>row[key]===value);return q;},
  neq:(key:string,value:unknown)=>{filters.push(row=>row[key]!==value);return q;},
  is:(key:string,value:unknown)=>q.eq(key,value), order:()=>q,limit:()=>q,
  upsert:(item:Data)=>{mode='insert';values=item;return q;},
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
  services:[service],messages:[],profiles:[{id:sub,name:'Cliente Teste',phone:'16999990000'},{id:'admin',name:'Profissional Teste',phone:'16999990000'}],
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
it('submits a pending proposal, moves the calendar only after an admin approves, and prevents approval twice',async()=>{
 const proposal=await req('/api/chat/bookings','PATCH',reschedule());
 expect(proposal).toMatchObject({status:201,body:{pending:true,message:{reschedule:{status:'PENDING'}}}});
 expect(store['bookings']?.[0]).toMatchObject({date:dayInSalon(),time:'20:00'});
 expect(m.rpc).not.toHaveBeenCalled();
 expect(m.notify).toHaveBeenCalledTimes(1);
 const decision={id:proposal.body.message.id,revision:proposal.body.message.reschedule.revision,sub,action:'approve'};
 expect((await req('/api/admin/chat/reschedules','PATCH',decision)).status).toBe(403);
 expect((await req('/api/admin/chat/reschedules','PATCH',{...decision,sub:'someone-else'},true)).status).toBe(404);
 const approved=await req('/api/admin/chat/reschedules','PATCH',decision,true);
 expect(approved).toMatchObject({status:200,body:{booking:{date:later,time:'14:00'},message:{reschedule:{status:'APPROVED'}},receipt:{sender:'SYSTEM'}}});
 expect(m.rpc).toHaveBeenCalledWith('salon_change_booking',expect.objectContaining({_action:'reschedule',_date:later,_time:'14:00'}));
 expect(store['bookings']?.[0]).toMatchObject({date:later,time:'14:00'});
 expect((await req('/api/admin/chat/reschedules','PATCH',decision,true)).status).toBe(200);
 expect(m.rpc).toHaveBeenCalledTimes(1);
});
it('rechecks availability on approval and keeps the original calendar slot when the proposal was taken',async()=>{
 const proposal=await req('/api/chat/bookings','PATCH',reschedule());
 expect(proposal.status).toBe(201);
 slot=['14:00'];
 expect((await req('/api/admin/chat/reschedules','PATCH',{id:proposal.body.message.id,revision:proposal.body.message.reschedule.revision,sub,action:'approve'},true)).status).toBe(409);
 expect(m.rpc).not.toHaveBeenCalled();
 expect(store['bookings']?.[0]).toMatchObject({date:dayInSalon(),time:'20:00'});
 expect(await decodeRescheduleRequest(store['messages']?.[0],sub)).toMatchObject({status:'PENDING'});
});
it('cancels without approval, closes the pending request, and records the ordinary cancellation notice',async()=>{
 const proposal=await req('/api/chat/bookings','PATCH',reschedule());
 expect(proposal.status).toBe(201);
 const result=await req('/api/chat/bookings','PATCH',{id,action:'cancel',expected_date:dayInSalon(),expected_time:'20:00',receipt_key:key});
 expect(result).toMatchObject({status:200,body:{booking:{status:'CANCELLED'},receiptStored:true}});
 expect(m.rpc).toHaveBeenCalledWith('salon_change_booking',expect.objectContaining({_action:'cancel'}));
 expect(m.notices).toHaveBeenCalledWith(expect.any(String),'Agendamento cancelado',expect.any(String));
 expect(await decodeRescheduleRequest(store['messages']?.[0],sub)).toMatchObject({status:'STALE'});
});
it('allows only one approval mutation for a pending request even when two decisions arrive together',async()=>{
 const proposal=await req('/api/chat/bookings','PATCH',reschedule());
 expect(proposal.status).toBe(201);
 const body={id:proposal.body.message.id,revision:proposal.body.message.reschedule.revision,sub,action:'approve'};
 const results=await Promise.all([req('/api/admin/chat/reschedules','PATCH',body,true),req('/api/admin/chat/reschedules','PATCH',body,true)]);
 expect(results.some(result=>result.status===200)).toBe(true);
 expect(m.rpc).toHaveBeenCalledTimes(1);
});
it('a declined proposal keeps the old booking and informs the customer',async()=>{
 const proposal=await req('/api/chat/bookings','PATCH',reschedule());
 expect(proposal.status).toBe(201);
 const result=await req('/api/admin/chat/reschedules','PATCH',{id:proposal.body.message.id,revision:proposal.body.message.reschedule.revision,sub,action:'decline'},true);
 expect(result).toMatchObject({status:200,body:{message:{reschedule:{status:'DECLINED'}}}});
 expect(store['bookings']?.[0]).toMatchObject({date:dayInSalon(),time:'20:00'});
 expect(m.rpc).not.toHaveBeenCalled();
 expect(m.notify).toHaveBeenLastCalledWith(sub,expect.stringContaining(':declined'),'OWNER');
});
it('rejects approval from a stale card after a new proposal replaces a declined one',async()=>{
 const proposal=await req('/api/chat/bookings','PATCH',reschedule());
 const old=proposal.body.message;
 const input={id:old.id,revision:old.reschedule.revision,sub};
 expect((await req('/api/admin/chat/reschedules','PATCH',{...input,action:'decline'},true)).status).toBe(200);
 const next=await req('/api/cliente/bookings','PATCH',{...reschedule(),time:'15:30'});
 expect(next).toMatchObject({status:201,body:{pending:true,message:{reschedule:{time:'15:30'}}}});
 expect((await req('/api/admin/chat/reschedules','PATCH',{...input,action:'approve'},true)).status).toBe(409);
 expect(m.rpc).not.toHaveBeenCalled();
});
