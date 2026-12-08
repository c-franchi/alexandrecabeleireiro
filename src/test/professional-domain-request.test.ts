import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {privateDispatch} from '@/lib/salon.server';
import {domainName} from '@/lib/professional-domain.server';
import platform from '@/imported/config/platform.json';

type Data=Record<string,unknown>;
const h=vi.hoisted(()=>({from:vi.fn(),email:vi.fn()}));
vi.mock('@/integrations/supabase/client.server',()=>({supabaseAdmin:{from:h.from}}));
vi.mock('@/lib/salon-notifications.server',()=>({sendEmail:h.email}));
const first='6a89f10f-62f7-417b-ae9f-076150f29511',second='d9fb0a9e-8c60-4adf-a4b1-6eb07ab10764';
const professional={id:first,name:'Talita',slug:'talita',user_id:'pro1',active:true,custom_domain:null};
const other={id:second,name:'Profissional dois',slug:'equipe',user_id:'pro2',active:true,custom_domain:'www.outro.com.br'};
let db:Record<string,Data[]>;
let writes:{table:string, row:Data}[];
function table(tableName:string){
 const items=db[tableName]||[], criteria:Array<(item:Data)=>boolean>=[];
 let operation='',values:Data={};
 const q={
    select:()=>q,order:()=>q,limit:()=>q,
    eq:(key:string,v:unknown)=>{criteria.push(item=>item[key]===v);return q;},
    in:(key:string,v:unknown[])=>{criteria.push(item=>v.includes(item[key]));return q;},
    is:(key:string,v:unknown)=>q.eq(key,v),
    like:(key:string,v:string)=>{criteria.push(item=>String(item[key]).startsWith(v.slice(0,-1)));return q;},
    not:(key:string,_op:string,v:string)=>{criteria.push(item=>!String(item[key]).startsWith(v.slice(0,-1)));return q;},
    lt:()=>q,
    upsert:(v:Data)=>{operation='upsert';values=v;return q;},
    update:(v:Data)=>{operation='update';values=v;return q;},
    maybeSingle:async()=>({data:run()[0]??null,error:null}),
    then:(resolve:(v:object)=>void)=>resolve({data:run(),error:null}),
 };
 function run(){
  if(operation==='upsert'){if(items.some(item=>item['id']===values['id']))return [];writes.push({table:tableName,row:values});items.push({...values});return [values];}
  const result=items.filter(item=>criteria.every(check=>check(item)));
  if(operation==='update')for(const item of result){writes.push({table:tableName,row:values});Object.assign(item,values);}
  return result.map(item=>({...item}));
 }
 return q;
}
function run(path:string,method='GET',body:Data={},as='pro1'){
 const developer=as==='developer', salon=as==='salon';
 const fake={
  auth:{getUser:async()=>({data:{user:{id:as,email:developer?platform.administratorEmail:as+'@example.test',email_confirmed_at:'2026-12-01'}}})},
  from:table,
  rpc:async()=>({data:developer||salon,error:null}),
 };
 return privateDispatch({path,method,body},{supabase:fake});
}
beforeEach(()=>{
 vi.clearAllMocks();writes=[];
 db={
  profiles:['pro1','pro2','developer','salon'].map(id=>({id,name:'Nome Completo',phone:'16999990000'})),
  professionals:[{...professional},{...other}],settings:[{key:'plan',value:'"premium"'}],owner_notifications:[],
 };
 h.from.mockImplementation(table);
 h.email.mockResolvedValue({sent:true,id:'synthetic-provider-id'});
});
afterEach(()=>vi.restoreAllMocks());

it('accepts a host only and protects the main salon and hosted aliases',()=>{
 expect(domainName(' www.Salao-Talita.com.br. ')).toBe('www.salao-talita.com.br');
 for(const invalid of ['https://salao.com.br','salao.com.br/path','www.-salao.com.br','www.google.lovable.app','alexandrecabeleireiro.com.br','pro.alexandrecabeleireiro.com.br','10.0.0.1'])expect(domainName(invalid)).toBeNull();
});
it('lets a professional request their own domain, sends only to the designated developer and leaves the page unchanged',async()=>{
 const result=await run('/api/pro/domain-request','POST',{id:second,domain:'www.talita.com.br'});
 expect(result).toMatchObject({status:200,body:{request:{desiredDomain:'www.talita.com.br',emailStatus:'SENT',resolvedAt:null}}});
 expect(h.email).toHaveBeenCalledWith(platform.administratorEmail,'Novo pedido de domínio próprio',expect.stringContaining('Profissional: Talita'),expect.any(String));
 expect(db['professionals']?.[0]?.['custom_domain']).toBeNull();
 expect(db['professionals']?.[1]?.['custom_domain']).toBe(other.custom_domain);
 expect((await run('/api/pro/domain-request','GET',{},'pro2')).body).toMatchObject({request:null});
 expect((await run('/api/pro/domain-request','POST',{domain:'www.talita.com.br'})).status).toBe(200);
 expect(h.email).toHaveBeenCalledTimes(1);
});
it('stores the request even if email is not configured and excludes it from salon notices',async()=>{
 h.email.mockResolvedValueOnce({sent:false,reason:'sender_not_configured'});
 expect(await run('/api/admin/professionals/domain-request','POST',{id:first},'salon'))
    .toMatchObject({status:200,body:{request:{emailStatus:'FAILED',resolvedAt:null}}});
 expect(await run('/api/admin/notifications','GET',{},'salon')).toMatchObject({body:{items:[],unread:0}});
 expect(await run('/api/admin/professionals','GET',{},'developer')).toMatchObject({body:[expect.objectContaining({id:first,domainRequest:expect.objectContaining({emailStatus:'FAILED'})}),expect.objectContaining({id:second})]});
});
it('blocks both the professional and salon admin from changing the domain, but allows the verified developer after DNS confirmation',async()=>{
 const b={id:first,custom_domain:'www.talita.com.br',dns_ready:true};
 expect((await run('/api/pro/profile','PUT',b)).status).toBe(403);
 expect((await run('/api/admin/professionals','PATCH',b,'salon')).status).toBe(403);
 expect((await run('/api/admin/professionals','PATCH',{...b,dns_ready:false},'developer')).status).toBe(400);
 expect(writes).toHaveLength(0);
 await run('/api/pro/domain-request','POST',{domain:b.custom_domain});
 expect((await run('/api/admin/professionals','PATCH',b,'developer')).status).toBe(200);
 expect(db['professionals']?.[0]?.['custom_domain']).toBe(b.custom_domain);
 expect((await run('/api/pro/domain-request')).body).toMatchObject({domain:b.custom_domain,request:{resolvedAt:expect.any(String)}});
});
