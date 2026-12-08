import {act,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import NotificationCenter from '@/imported/app/admin/notification-center';
import {privateDispatch} from '@/lib/salon.server';

const mocks=vi.hoisted(()=>({api:vi.fn(),from:vi.fn()}));
vi.mock('@/imported/api-client',()=>({apiFetch:mocks.api}));
vi.mock('@/integrations/supabase/client.server',()=>({supabaseAdmin:{from:mocks.from}}));
vi.mock('@/imported/app/push-toggle',()=>({default:()=>null}));

const entry={id:'chat:m1',kind:'CHAT',title:'Nova mensagem de cliente',body:'Abra o chat',created_at:'2026-12-08T00:00:00.000Z',link:'/admin/chat?sub=test-customer',read_at:null as string|null};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status});
const feed=(readAt:string|null)=>reply({items:[{...entry,read_at:readAt}],unread:readAt?0:1,readCount:readAt?1:0,total:1,hasMore:false});
const at='2026-12-08T00:40:00.000Z';

beforeEach(()=>{mocks.api.mockReset();mocks.from.mockReset();});
afterEach(()=>{vi.useRealTimers();vi.unstubAllEnvs();});

it('keeps an acknowledged notification seen when the next poll finishes before an older one',async()=>{
 vi.useFakeTimers();
 let getCount=0;
 let resume!: (value:Response)=>void;
 mocks.api.mockImplementation(async (_url:string,options?:{method?:string})=>{
   if(options?.method==='PATCH')return reply({ok:true,readAt:at,updated:1});
   if(++getCount===2)return new Promise<Response>(resolve=>{resume=resolve;});
   return feed(getCount===1?null:at);
 });
 render(<NotificationCenter/>);
 await act(async()=>{await vi.advanceTimersByTimeAsync(1);});
 fireEvent.click(screen.getByRole('button',{name:'Notificações: 1 não lidas'}));
 await act(async()=>{await vi.advanceTimersByTimeAsync(30000);});
 await act(async()=>fireEvent.click(screen.getByRole('button',{name:'Marcar como visto'})));
 expect(screen.getByRole('button',{name:'Notificações: 0 não lidas'})).toBeVisible();
 await act(async()=>resume(feed(null)));
 expect(screen.getByRole('button',{name:'Notificações: 0 não lidas'})).toBeVisible();
 expect(screen.queryByRole('button',{name:'Marcar como visto'})).not.toBeInTheDocument();
});

it('does not show a notification as seen when persistence is unconfirmed',async()=>{
 mocks.api.mockImplementation(async (_url:string,options?:{method?:string})=>options?.method==='PATCH'?reply({ok:true}):feed(null));
 render(<NotificationCenter/>);
 fireEvent.click(await screen.findByRole('button',{name:'Notificações: 1 não lidas'}));
 fireEvent.click(screen.getByRole('button',{name:'Marcar como visto'}));
 expect(await screen.findByText('Não foi possível salvar a leitura.')).toBeVisible();
 expect(screen.getByRole('button',{name:'Notificações: 1 não lidas'})).toBeVisible();
});

function run(role:boolean,body:object,method='PATCH',path='/api/admin/notifications'){
 const db={
  auth:{getUser:async()=>({data:{user:{id:'salon-user',email:'test@example.test'}}})},
  rpc:async()=>({data:role}),
  from:(table:string)=>{
   if(table==='profiles'){const profile={select:()=>profile,eq:()=>profile,maybeSingle:async()=>({data:{name:'Pessoa Teste',phone:'16999990000'}})};return profile;}
   return mocks.from(table);
  },
 };
 return privateDispatch({path,method,body},{supabase:db});
}
function inbox(){
 const store=[{...entry},{...entry,id:'chat:m2',read_at:at}];
 const update=vi.fn<(values:{read_at:string},options:{count:string})=>void>();
 mocks.from.mockImplementation((table:string)=>{
   if(table!=='owner_notifications')throw Error('wrong table');
   let items=store, readAt='';
   const query={
     update: (values:{read_at:string},options:{count:string})=>{update(values,options);readAt=values.read_at;return query;},
     is:(field:string)=>{if(field==='read_at')items=items.filter(row=>!row.read_at);return query;},
     eq:(_field:string,id:string)=>{items=items.filter(row=>row.id===id);return query;},
     select:()=>query,not:()=>query,
     maybeSingle:async()=>({data:items[0]||null}),
     then:(resolve:(value:object)=>void)=>{items.forEach(item=>item.read_at=readAt);resolve({count:items.length,error:null});},
   };
   return query;
 });
 return {store,update};
}
it('persists reads once, preserves the original timestamp, and reports a missing notice',async()=>{
 const {store,update}=inbox();
 expect(await run(true,{id:entry.id})).toMatchObject({status:200,body:{updated:1,readAt:expect.any(String)}});
 const saved=store[0]?.read_at;
 expect(saved).toBeTruthy();
 expect(await run(true,{id:entry.id})).toMatchObject({status:200,body:{updated:0,readAt:saved}});
 expect(await run(true,{id:'invalid'})).toMatchObject({status:404});
 expect(await run(true,{all:'true'})).toMatchObject({status:400});
 expect(update).toHaveBeenCalledWith(expect.objectContaining({read_at:saved}),{count:'exact'});
 expect(store[1]?.read_at).toBe(at);
});
it('does not let a client mark the shared salon inbox',async()=>{
 const {update}=inbox();
 expect((await run(false,{all:true})).status).toBe(403);
 expect(update).not.toHaveBeenCalled();
});

it('reports whether browser push is registered to the authenticated account without exposing another device registration',async()=>{
 vi.stubEnv('VAPID_PUBLIC_KEY','test-public');
 vi.stubEnv('VAPID_PRIVATE_KEY','test-private');
 vi.stubEnv('VAPID_SUBJECT','mailto:example@example.test');
 const endpoint='https://fcm.googleapis.com/fcm/send/private-fixture';
 let owner='different-user';
 const applied=vi.fn();
 mocks.from.mockImplementation((table:string)=>{
   if(table!=='push_subscriptions')throw Error('wrong table');
   const query={
     select:()=>query,
     eq:(field:string,value:string)=>{applied(field,value);return query;},
     maybeSingle:async()=>({data:owner==='salon-user'?{endpoint}:null}),
   };
   return query;
 });
 expect(await run(true,{endpoint},'POST','/api/push/status')).toEqual({status:200,body:{configured:true,registered:false,publicKey:'test-public'}});
 expect(applied).toHaveBeenCalledWith('endpoint',endpoint);
 expect(applied).toHaveBeenCalledWith('user_sub','salon-user');
 owner='salon-user';
 expect(await run(true,{endpoint},'POST','/api/push/status')).toMatchObject({body:{registered:true}});
 vi.stubEnv('VAPID_PRIVATE_KEY','');
 expect(await run(true,{endpoint},'POST','/api/push/status')).toEqual({status:200,body:{configured:false,registered:false}});
});
