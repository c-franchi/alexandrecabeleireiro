import {afterEach,expect,it,vi} from 'vitest';
import {isBookingReceipt,labelBookingReceipts,makeBookingReceipt,readReceipt,scopedReceiptKey} from '@/lib/chat-booking-receipt.server';

afterEach(()=>vi.unstubAllEnvs());
it('stores a system receipt for this conversation and verifies the saved text on reload',async()=>{
 vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY','unit-test-only-signing-value');
 type Row = {id:string;user_sub:string;sender:string;body:string;created_at:string};
 const records: Row[]=[];
 const db={from:(table:string)=>{
  expect(table).toBe('messages');
  let sub='', id='';
  const query={
   upsert:(item:Row)=>{if(!records.some(row=>row.id===item.id))records.push(item);return query;},
   eq:(field:string,value:string)=>{if(field==='id')id=value;else sub=value;return query;},
   select:()=>query,limit:()=>query,
   maybeSingle:async()=>({data:records.find(item=>!sub||item.user_sub===sub&&item.id===id)}),
  };
  return query;
 }};
 const previous={id:'appointment-1',user_sub:'customer-a',date:'2026-12-10',time:'15:00',services:{name:'Corte'}};
 const input={action:'reschedule',expected_date:previous.date,expected_time:previous.time,date:'2026-12-11',time:'16:30'};
 const nonce='12345678-1234-1234-1234-123456789012';
 const key=await scopedReceiptKey(nonce,previous,input);
 expect(key).not.toBe(await scopedReceiptKey(nonce,{...previous,id:'another-appointment'},input));
 const move=await makeBookingReceipt(db,previous,{date:'2026-12-11',time:'16:30'},'reschedule',key);
 expect(move).toMatchObject({sender:'SYSTEM',body:'Agendamento reagendado: Corte, de 10/12/2026 às 15:00 para 11/12/2026 às 16:30.'});
 expect(records[0]?.sender).toBe('OWNER');
 expect(await isBookingReceipt({...records[0]!,body:records[0]!.body.replace('Corte','Outro serviço')},'customer-a')).toBe(false);
 expect(await isBookingReceipt(records[0]!,'other-customer')).toBe(false);
 expect((await labelBookingReceipts(records,'customer-a'))[0]?.sender).toBe('SYSTEM');
 expect((await readReceipt(db,'customer-a',key))?.id).toBe(move.id);
 expect(await readReceipt(db,'other-customer',key)).toBeNull();
 await makeBookingReceipt(db,previous,{date:'2026-12-11',time:'16:30'},'reschedule',key);
 expect(records).toHaveLength(1);
});
